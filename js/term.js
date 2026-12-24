/*
 * MIT License
 *
 * Copyright (c) 2026 Mark Kolich
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

/* Terminal emulation widget: line discipline, history, completion; hosts a CDE.Shell */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var MAX_NODES = 1500;

  function Term(opts) {
    var self = this;
    opts = opts || {};
    this.opts = opts;
    this.el = el('div', { className: 'term' + (opts.console ? ' console' : ''), tabIndex: 0 });
    this.out = el('span');
    this.line = el('span');
    this.el.appendChild(this.out);
    this.el.appendChild(this.line);
    this.input = '';
    this.pos = 0;
    this.hist = [];
    this.hidx = -1;
    this.busy = false;
    this.reader = null; // pending readLine {resolve, silent, prompt}
    this.promptText = '';
    this.exited = false;
    var io = {
      write: function (s) { self.write(s); },
      clear: function () { self.clear(); },
      exit: function () { self.exited = true; if (opts.onExit) opts.onExit(); },
      cols: function () { return self.cols(); },
      rows: function () { return self.rows(); },
      readLine: function (p, o) { return self.readLine(p, o); }
    };
    this.shell = opts.shell ? opts.shell(io) : new CDE.Shell(io, { user: opts.user, tty: opts.tty });
    if (opts.cwd && CDE.fs.isDir(opts.cwd)) { this.shell.cwd = opts.cwd; this.shell.env.PWD = opts.cwd; }

    this.el.addEventListener('keydown', function (e) { self.key(e); });
    this.el.addEventListener('paste', function (e) {
      var t = (e.clipboardData || window.clipboardData).getData('text');
      e.preventDefault();
      self.paste(t);
    });
    this.el.addEventListener('pointerup', function () {
      var s = window.getSelection();
      if (!s || s.isCollapsed) self.el.focus({ preventScroll: true });
    });
  }
  CDE.Term = Term;

  Term.prototype.charSize = function () {
    if (!this._cs) {
      var probe = el('span', { text: 'MMMMMMMMMM', style: { visibility: 'hidden', position: 'absolute' } });
      this.el.appendChild(probe);
      this._cs = { w: probe.offsetWidth / 10 || 8, h: probe.offsetHeight || 15 };
      probe.remove();
    }
    return this._cs;
  };
  Term.prototype.cols = function () { var cs = this.charSize(); return Math.max(20, Math.floor((this.el.clientWidth - 6) / cs.w)); };
  Term.prototype.rows = function () { var cs = this.charSize(); return Math.max(5, Math.floor((this.el.clientHeight - 4) / cs.h)); };
  Term.prototype.resetMetrics = function () { this._cs = null; };

  Term.prototype.write = function (s) {
    if (!s) return;
    s = String(s).replace(/\r\n/g, '\n').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
    var last = this.out.lastChild;
    if (last && last.nodeType === 3 && last.length < 4000) last.appendData(s);
    else this.out.appendChild(document.createTextNode(s));
    while (this.out.childNodes.length > MAX_NODES) this.out.removeChild(this.out.firstChild);
    this.scroll();
  };
  Term.prototype.clear = function () { this.out.textContent = ''; this.scroll(); };
  Term.prototype.scroll = function () { var e = this.el; requestAnimationFrame(function () { e.scrollTop = e.scrollHeight; }); };

  Term.prototype.render = function () {
    var silent = this.reader && this.reader.silent;
    var txt = silent ? '' : this.input;
    var p = silent ? 0 : this.pos;
    this.line.innerHTML = CDE.esc(this.promptText) + CDE.esc(txt.slice(0, p)) +
      '<span class="cur">' + (p < txt.length ? CDE.esc(txt.charAt(p)) : ' ') + '</span>' + CDE.esc(txt.slice(p + 1));
    this.scroll();
  };
  Term.prototype.showPrompt = function () {
    if (this.exited) return;
    this.promptText = this.shell.prompt();
    this.input = ''; this.pos = 0; this.hidx = -1;
    this.busy = false;
    this.render();
  };
  Term.prototype.start = function (banner) {
    if (banner) this.write(banner);
    this.showPrompt();
  };
  Term.prototype.readLine = function (prompt, o) {
    var self = this;
    return new Promise(function (resolve) {
      self.reader = { resolve: resolve, silent: o && o.silent };
      self.promptText = prompt;
      self.input = ''; self.pos = 0;
      self.render();
    });
  };
  Term.prototype.commit = function () {
    var line = this.input;
    var silent = this.reader && this.reader.silent;
    this.write(this.promptText + (silent ? '' : line) + '\n');
    this.line.innerHTML = '';
    this.input = ''; this.pos = 0;
    if (this.reader) {
      var r = this.reader; this.reader = null; this.promptText = '';
      r.resolve(line);
      return;
    }
    if (line.trim()) this.hist.push(line);
    var self = this;
    this.busy = true;
    this.promptText = '';
    this.render();
    this.line.innerHTML = '';
    Promise.resolve(this.shell.exec(line)).then(function () { self.showPrompt(); }, function (e) { self.write(String(e) + '\n'); self.showPrompt(); });
  };
  Term.prototype.paste = function (t) {
    if (this.busy && !this.reader) return;
    var lines = t.replace(/\r/g, '').split('\n');
    var self = this;
    this.insert(lines[0]);
    if (lines.length > 1) {
      var rest = lines.slice(1);
      this.commit();
      var feed = function () {
        if (!rest.length) return;
        if (self.busy) { setTimeout(feed, 60); return; }
        var l = rest.shift();
        self.insert(l);
        if (rest.length) { self.commit(); setTimeout(feed, 30); }
      };
      setTimeout(feed, 30);
    }
  };
  Term.prototype.insert = function (s) {
    this.input = this.input.slice(0, this.pos) + s + this.input.slice(this.pos);
    this.pos += s.length;
    this.render();
  };

  Term.prototype.key = function (e) {
    if (this.exited) return;
    var k = e.key;
    // let the browser handle copy/paste shortcuts
    if ((e.metaKey || (e.ctrlKey && e.shiftKey)) && /^[cvCV]$/.test(k)) return;
    if (e.metaKey) return;
    if (e.altKey && !e.ctrlKey) return; // reserved for window manager / menus
    CDE.click();
    if (e.ctrlKey && k.toLowerCase() === 'c') {
      e.preventDefault();
      if (this.reader) { var r = this.reader; this.reader = null; this.write(this.promptText + '\n'); r.resolve(''); return; }
      if (this.busy) { this.shell.interrupt(); this.write('^C'); return; }
      this.write(this.promptText + this.input + '\n');
      this.showPrompt();
      return;
    }
    if (this.busy && !this.reader) { e.preventDefault(); return; }
    if (e.ctrlKey) {
      var c = k.toLowerCase();
      e.preventDefault();
      if (c === 'l') { this.clear(); this.render(); }
      else if (c === 'a') { this.pos = 0; this.render(); }
      else if (c === 'e') { this.pos = this.input.length; this.render(); }
      else if (c === 'u') { this.input = this.input.slice(this.pos); this.pos = 0; this.render(); }
      else if (c === 'k') { this.input = this.input.slice(0, this.pos); this.render(); }
      else if (c === 'w') { var b = this.input.slice(0, this.pos).replace(/\S+\s*$/, ''); this.input = b + this.input.slice(this.pos); this.pos = b.length; this.render(); }
      else if (c === 'h') { this.key({ key: 'Backspace', preventDefault: function () {} }); }
      else if (c === 'd') { if (!this.input && !this.reader) { this.write(this.promptText + '\n'); this.input = 'exit'; this.commit(); } }
      return;
    }
    switch (k) {
      case 'Enter': e.preventDefault(); this.commit(); return;
      case 'Backspace':
        e.preventDefault();
        if (this.pos > 0) { this.input = this.input.slice(0, this.pos - 1) + this.input.slice(this.pos); this.pos--; this.render(); }
        return;
      case 'Delete':
        e.preventDefault();
        this.input = this.input.slice(0, this.pos) + this.input.slice(this.pos + 1); this.render(); return;
      case 'ArrowLeft': e.preventDefault(); if (this.pos > 0) { this.pos--; this.render(); } return;
      case 'ArrowRight': e.preventDefault(); if (this.pos < this.input.length) { this.pos++; this.render(); } return;
      case 'Home': e.preventDefault(); this.pos = 0; this.render(); return;
      case 'End': e.preventDefault(); this.pos = this.input.length; this.render(); return;
      case 'ArrowUp':
        e.preventDefault();
        if (this.reader || !this.hist.length) return;
        if (this.hidx < 0) { this.saved = this.input; this.hidx = this.hist.length; }
        if (this.hidx > 0) { this.hidx--; this.input = this.hist[this.hidx]; this.pos = this.input.length; this.render(); }
        return;
      case 'ArrowDown':
        e.preventDefault();
        if (this.reader || this.hidx < 0) return;
        this.hidx++;
        if (this.hidx >= this.hist.length) { this.hidx = -1; this.input = this.saved || ''; }
        else this.input = this.hist[this.hidx];
        this.pos = this.input.length; this.render();
        return;
      case 'Tab':
        e.preventDefault();
        if (this.reader) return;
        var before = this.input.slice(0, this.pos);
        var r2 = this.shell.complete(before);
        if (r2.list.length) { this.write(this.promptText + this.input + '\n' + r2.list.join('  ') + '\n'); }
        if (r2.line !== before) { this.input = r2.line + this.input.slice(this.pos); this.pos = r2.line.length; }
        else if (!r2.list.length) CDE.beep({ duration: 40 });
        this.render();
        return;
      case 'PageUp': e.preventDefault(); this.el.scrollTop -= this.el.clientHeight - 20; return;
      case 'PageDown': e.preventDefault(); this.el.scrollTop += this.el.clientHeight - 20; return;
      case 'Escape': e.preventDefault(); return;
    }
    if (k.length === 1) { e.preventDefault(); this.insert(k); }
  };
  Term.prototype.focus = function () { this.el.focus({ preventScroll: true }); };
})(window.CDE);
