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

/* dtterm */
(function (CDE) {
  'use strict';
  var el = CDE.el;

  CDE.registerApp('terminal', {
    launch: function (opts) {
      opts = opts || {};
      var win;
      var inverse = false;
      var term = new CDE.Term({
        user: CDE.user,
        cwd: opts.cwd,
        onExit: function () { setTimeout(function () { if (win) win.close(true); }, 50); }
      });
      var fontSizes = { Small: [11, 13], Medium: [13, 15], Large: [15, 17], 'Extra Large': [18, 21] };
      function setFont(name) {
        var f = fontSizes[name];
        term.el.style.fontSize = f[0] + 'px';
        term.el.style.lineHeight = f[1] + 'px';
        term.resetMetrics();
        fit(80, 24);
      }
      function fit(cols, rows) {
        var cs = term.charSize();
        var wantW = Math.ceil(cols * cs.w) + 6 + 16 + 4;
        var wantH = rows * cs.h + 4 + 4;
        var dx = wantW - term.el.offsetWidth, dy = wantH - term.el.offsetHeight;
        win.setGeom(win.x, win.y, win.w + dx, win.h + dy);
      }
      var menubar = [
        { label: '&Window', items: [
          { label: '&New', action: function () { CDE.launch('terminal', { cwd: term.shell.cwd }); } },
          '-',
          { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
        ] },
        { label: '&Edit', items: [
          { label: '&Copy', accel: 'Ctrl+Shift+C', action: function () {
            var s = window.getSelection().toString();
            if (s && navigator.clipboard) navigator.clipboard.writeText(s).catch(function () {});
          } },
          { label: '&Paste', accel: 'Ctrl+Shift+V', action: function () {
            if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (t) { term.paste(t); term.focus(); }).catch(function () {});
          } }
        ] },
        { label: '&Options', items: function () {
          return [
            { label: '&Menu Bar', check: true, disabled: true },
            { label: '&Inverse Video', check: inverse, action: function () {
              inverse = !inverse;
              term.el.style.filter = inverse ? 'invert(1)' : '';
            } },
            { label: '&Font Size', items: Object.keys(fontSizes).map(function (n) { return { label: n, action: function () { setFont(n); } }; }) },
            { label: 'Window &Size', items: [
              { label: '80x24', action: function () { fit(80, 24); } },
              { label: '80x40', action: function () { fit(80, 40); } },
              { label: '132x24', action: function () { fit(132, 24); } }
            ] },
            '-',
            { label: '&Reset', items: [
              { label: '&Soft Reset', action: function () { term.showPrompt(); } },
              { label: '&Hard Reset', action: function () { term.clear(); term.showPrompt(); } }
            ] }
          ];
        } },
        { label: '&Help', items: [
          { label: '&Overview', action: function () { CDE.launch('help', { topic: 'terminal' }); } },
          { label: '&Table of Contents', action: function () { CDE.launch('help', { topic: 'toc' }); } },
          { label: '&Tasks', action: function () { CDE.launch('help', { topic: 'terminal' }); } },
          '-',
          { label: '&About Terminal', action: function () { CDE.dialog.message({ title: 'Terminal', message: 'dtterm\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }
        ] }
      ];
      win = CDE.wm.create({
        title: 'Terminal', icon: 'terminal', app: 'terminal', args: { cwd: opts.cwd },
        width: opts.w || 680, height: opts.h || 440, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min,
        menubar: menubar, content: term.el, helpTopic: 'terminal',
        minWidth: 200, minHeight: 120,
        sizeHint: function (w, h) {
          var cs = term.charSize();
          var cols = Math.floor((term.el.clientWidth + (w - win.w) - 6) / cs.w), rows = Math.floor((term.el.clientHeight + (h - win.h) - 4) / cs.h);
          return cols + 'x' + rows;
        },
        onFocus: function () { setTimeout(function () { term.focus(); }, 0); }
      });
      if (!opts.w) fit(80, 24);
      term.start();
      if (opts.run) setTimeout(function () { term.insert(opts.run); term.commit(); }, 250);
      setTimeout(function () { term.focus(); }, 0);
      win.term = term;
      return win;
    }
  });
})(window.CDE);
