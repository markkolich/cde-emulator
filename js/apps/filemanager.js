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

/* dtfile: File Manager, Application Manager and Trash Can */
(function (CDE) {
  'use strict';
  var el = CDE.el, fs = CDE.fs;

  /* ---------- Trash ---------- */
  function trashDir() { return CDE.user.home === '/' ? '/.dt/Trash' : CDE.user.home + '/.dt/Trash'; }
  CDE.trash = {
    dir: trashDir,
    put: function (path) {
      var td = trashDir();
      if (!fs.exists(td)) fs.mkdir(td, true);
      var base = fs.basename(path), name = base, i = 1;
      while (fs.exists(td + '/' + name)) name = base + '_' + (i++);
      fs.move(path, td + '/' + name);
      var n = fs.get(td + '/' + name);
      n.orig = path;
      fs.touch(td + '/' + name);
      CDE.emit('trash-change');
    },
    restore: function (name) {
      var p = trashDir() + '/' + name, n = fs.get(p);
      if (!n) return;
      var dst = n.orig || (CDE.user.home + '/' + name);
      if (fs.exists(dst)) throw new Error('An object named\n' + dst + '\nalready exists.');
      if (!fs.isDir(fs.dirname(dst))) fs.mkdir(fs.dirname(dst), true);
      delete n.orig;
      fs.move(p, dst);
      CDE.emit('trash-change');
    },
    shred: function (name) { fs.remove(trashDir() + '/' + name, true); CDE.emit('trash-change'); },
    empty: function () { fs.list(trashDir()).forEach(function (n) { fs.remove(trashDir() + '/' + n, true); }); CDE.emit('trash-change'); },
    count: function () { try { return fs.list(trashDir()).length; } catch (e) { return 0; } }
  };

  /* Open an object the way dtfile's default action would */
  CDE.openPath = function (p, opts) {
    var st = fs.stat(p);
    if (!st) return;
    if (st.type === 'd') { CDE.launch('filemanager', { dir: p }); return; }
    if (st.action) { CDE.launch(st.action); return; }
    var kind = fs.kind(p);
    if (kind === 'exec') {
      CDE.dialog.message({ type: 'info', title: 'File Manager - Open', message: fs.basename(p) + ' is a PA-RISC executable.\n\nTo run it, type its name in a Terminal window.', parent: opts && opts.parent });
      return;
    }
    if (kind === 'image') {
      CDE.dialog.message({ type: 'info', title: 'File Manager - Open', message: 'There is no Image Viewer installed\non this workstation for:\n' + p, parent: opts && opts.parent });
      return;
    }
    CDE.launch('editor', { file: p });
  };

  /* ---------- Drag & drop between views, the Trash and the Printer ---------- */
  function startDrag(view, ev, names) {
    var ghost = null, moved = false;
    CDE.track(ev, {
      move: function (dx, dy, e) {
        if (!moved && Math.abs(dx) + Math.abs(dy) < 6) return;
        if (!moved) {
          moved = true;
          var first = view.dir === '/' ? '/' + names[0] : view.dir + '/' + names[0];
          ghost = el('div', { className: 'drag-ghost', html: CDE.iconSvg(iconFor(first), 32) });
          if (names.length > 1) ghost.appendChild(el('div', { text: names.length + ' items', style: { fontSize: '10px', background: '#ffc', padding: '0 3px', border: '1px solid #000' } }));
          document.getElementById('overlay').appendChild(ghost);
        }
        var p = CDE.toLocal(e.clientX, e.clientY);
        ghost.style.left = (p.x - 16) + 'px'; ghost.style.top = (p.y - 16) + 'px';
        hl(dropTarget(e, ghost));
      },
      up: function (dx, dy, e) {
        if (!moved) return;
        var t = dropTarget(e, ghost);
        hl(null);
        ghost.remove();
        if (t) doDrop(view, names, t);
      }
    });
  }
  var lastHl = null;
  function hl(t) {
    if (lastHl) lastHl.classList.remove('drop-hl');
    lastHl = t && t.el;
    if (lastHl) lastHl.classList.add('drop-hl');
  }
  function dropTarget(e, ghost) {
    ghost.style.display = 'none';
    var under = document.elementFromPoint(e.clientX, e.clientY);
    ghost.style.display = '';
    if (!under) return null;
    var fp = under.closest('[data-drop]');
    if (fp) return { kind: fp.dataset.drop, el: fp };
    var fi = under.closest('.fi');
    if (fi && fi.dataset.path && fs.isDir(fi.dataset.path)) return { kind: 'dir', path: fi.dataset.path, el: fi };
    var iv = under.closest('.iconview');
    if (iv && iv.dataset.dir) return { kind: 'dir', path: iv.dataset.dir, el: null };
    var ed = under.closest('.dtpad-text');
    if (ed) return { kind: 'editor', el: ed };
    return null;
  }
  function doDrop(view, names, t) {
    var paths = names.map(function (n) { return fs.resolve(n, view.dir); });
    try {
      if (t.kind === 'trash') { paths.forEach(function (p) { CDE.trash.put(p); }); return; }
      if (t.kind === 'printer') { CDE.dialog.message({ title: 'Print', message: paths.map(fs.basename).join(', ') + '\n\nrequest id is lp-' + (200 + Math.floor(Math.random() * 700)) + ' (' + paths.length + ' file' + (paths.length > 1 ? 's' : '') + ')' }); return; }
      if (t.kind === 'editor') { if (t.el._open) t.el._open(paths[0]); return; }
      if (t.kind === 'dir') {
        if (t.path === view.dir) return;
        paths.forEach(function (p) { if (p !== t.path) fs.move(p, t.path); });
      }
    } catch (e) {
      CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: e.message });
    }
  }

  function iconFor(p) {
    var k = fs.kind(p);
    if (k === 'action') {
      var a = fs.stat(p).action;
      var m = { terminal: 'terminal', editor: 'editor', filemanager: 'folder', calculator: 'calc', calendar: 'calendar', mail: 'mail', style: 'style', help: 'help', printer: 'printer', trash: 'trash', appmgr: 'appmgr', clock: 'clock', xeyes: 'xeyes', sam: 'sam', glance: 'perf', xload: 'perf', ioscan: 'sam', kmtune: 'sam', swinstall: 'cdrom', iconeditor: 'image', releasenotes: 'text', createaction: 'action' };
      if (a && a.indexOf('help') === 0) return 'help';
      return m[a] || 'action';
    }
    return { home: 'home', folder: 'folder', appgroup: 'appgroup', exec: 'exec', source: 'source', script: 'script', image: 'image', core: 'core', text: 'text' }[k] || 'file';
  }

  /* ---------- The view ---------- */
  function FileView(opts) {
    var self = this;
    this.mode = opts.mode || 'files';      // files | appmgr | trash
    this.base = opts.base || '/';
    this.dir = fs.resolve(opts.dir || (this.mode === 'trash' ? trashDir() : CDE.user.home));
    if (!fs.isDir(this.dir)) this.dir = CDE.user.home;
    this.sel = [];
    this.view = opts.view || (this.mode === 'files' ? 'large' : 'large');
    this.hidden = false;
    this.sortBy = 'name';

    this.pathbar = el('div', { className: 'fm-pathbar' });
    this.pathField = CDE.field('', { onEnter: function (v) { self.go(v.replace(/^[^:]*:/, '')); } });
    this.pathRow = el('div', { className: 'fm-path' }, el('span', { text: CDE.HOST + ':' }), this.pathField);
    this.iv = el('div', { className: 'iconview', tabIndex: 0 });
    this.status = el('div', { className: 'statusbar' });
    var parts = [];
    if (this.mode !== 'trash') parts.push(this.pathbar, el('div', { className: 'sep', style: { margin: '0 4px' } }));
    if (this.mode === 'files') parts.push(this.pathRow);
    parts.push(this.iv, this.status);
    this.el = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0', padding: '0 2px' } }, parts);

    this.iv.addEventListener('pointerdown', function (e) {
      if (e.target === self.iv) { self.select([]); }
      self.iv.focus({ preventScroll: true });
    });
    this.iv.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      var p = CDE.toLocal(e.clientX, e.clientY);
      var fi = e.target.closest('.fi');
      if (fi) { if (self.sel.indexOf(fi.dataset.name) < 0) self.select([fi.dataset.name]); CDE.menu.popup(self.selectedMenu(), p.x, p.y, { title: fi.dataset.name }); }
      else CDE.menu.popup(self.backgroundMenu(), p.x, p.y, { title: self.mode === 'trash' ? 'Trash Can' : 'Folder' });
    });
    this.iv.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'Delete' || (e.key === 'Backspace' && e.metaKey)) { e.preventDefault(); self.trashSelected(); }
      else if (e.key === 'Enter') { e.preventDefault(); self.openSelected(); }
      else if (e.key === 'Backspace' && self.mode !== 'trash') { e.preventDefault(); self.up(); }
      else if ((e.ctrlKey || e.metaKey) && e.key === 'a') { e.preventDefault(); self.select(self.names()); }
      else if (/^Arrow/.test(e.key)) { e.preventDefault(); self.arrow(e.key); }
    });
    this.onFs = function (d) { if (d === self.dir) self.refresh(true); };
    CDE.on('fs-change', this.onFs);
    this.refresh();
  }
  FileView.prototype.destroy = function () { CDE.off('fs-change', this.onFs); };
  FileView.prototype.names = function () {
    var self = this;
    var names;
    try { names = fs.list(this.dir); } catch (e) { names = []; }
    var shown = names.filter(function (n) { return self.hidden || n.charAt(0) !== '.'; });
    this.hiddenCount = names.length - shown.length;
    var d = this.dir;
    var full = function (n) { return d === '/' ? '/' + n : d + '/' + n; };
    shown.sort(function (a, b) {
      var A = fs.stat(full(a)), B = fs.stat(full(b));
      if (self.sortBy === 'size') return B.size - A.size;
      if (self.sortBy === 'date') return B.mtime - A.mtime;
      if (self.sortBy === 'type') return (A.type === B.type ? 0 : A.type === 'd' ? -1 : 1) || a.localeCompare(b);
      return a < b ? -1 : a > b ? 1 : 0;
    });
    return shown;
  };
  FileView.prototype.refresh = function (keepSel) {
    var self = this;
    var names = this.names();
    if (!keepSel) this.sel = [];
    this.sel = this.sel.filter(function (n) { return names.indexOf(n) >= 0; });
    this.iv.className = 'iconview' + (this.view === 'small' ? ' small' : this.view === 'names' ? ' names' : '');
    this.iv.dataset.dir = this.mode === 'trash' ? '' : this.dir;
    this.iv.innerHTML = '';
    names.forEach(function (n) {
      var p = self.dir === '/' ? '/' + n : self.dir + '/' + n;
      var label = n;
      var fi = el('div', { className: 'fi' + (self.sel.indexOf(n) >= 0 ? ' sel' : '') },
        el('div', { className: 'fimg', html: CDE.iconSvg(iconFor(p), self.view === 'small' ? 18 : 34) }),
        el('div', { className: 'fname', text: label }));
      fi.dataset.name = n; fi.dataset.path = p;
      fi.title = '';
      fi.addEventListener('pointerdown', function (e) {
        if (e.button === 2) return;
        e.stopPropagation();
        self.iv.focus({ preventScroll: true });
        if (e.ctrlKey || e.shiftKey || e.metaKey) {
          var s = self.sel.slice(), i = s.indexOf(n);
          if (i >= 0) s.splice(i, 1); else s.push(n);
          self.select(s);
        } else if (self.sel.indexOf(n) < 0) self.select([n]);
        if (self.mode !== 'appmgr' || true) startDrag(self, e, self.sel.slice());
      });
      fi.addEventListener('dblclick', function () { self.open(n); });
      self.iv.appendChild(fi);
    });
    this.updateStatus();
    this.renderPath();
    if (this.onChange) this.onChange();
  };
  FileView.prototype.updateStatus = function () {
    var n = this.iv.children.length;
    var txt = n + ' Item' + (n === 1 ? '' : 's') + ' ' + (this.hiddenCount || 0) + ' Hidden';
    if (this.sel.length) txt = this.sel.length + ' of ' + n + ' Item' + (n === 1 ? '' : 's') + ' selected';
    if (this.sel.length === 1) {
      var st = fs.stat(fs.resolve(this.sel[0], this.dir));
      if (st && st.type !== 'd') txt += '   ' + this.sel[0] + '  ' + st.size + ' bytes  ' + CDE.lsDate(st.mtime);
    }
    this.status.textContent = txt;
  };
  FileView.prototype.renderPath = function () {
    var self = this;
    this.pathbar.innerHTML = '';
    this.pathField.value = this.dir;
    var segs = this.dir.split('/').filter(Boolean);
    var paths = ['/'];
    segs.forEach(function (s, i) { paths.push('/' + segs.slice(0, i + 1).join('/')); });
    if (this.mode === 'appmgr') paths = paths.filter(function (p) { return p.length >= self.base.length; });
    var show = paths.slice(-6);
    show.forEach(function (p, i) {
      var cur = i === show.length - 1;
      var nm = self.mode === 'appmgr' && p === self.base ? 'Applications' : (p === '/' ? '/' : fs.basename(p));
      var pi = el('div', { className: 'pi' + (cur ? ' cur' : ''), html: CDE.iconSvg(cur ? 'folder-open' : (CDE.user && p === CDE.user.home ? 'home' : 'folder'), 26) },
        el('div', { className: 'pl', text: nm }));
      pi.dataset.path = p;
      pi.addEventListener('dblclick', function () { self.go(p); });
      pi.addEventListener('click', function () { if (!cur) self.go(p); });
      self.pathbar.appendChild(pi);
    });
  };
  FileView.prototype.select = function (names) {
    var self = this;
    this.sel = names.slice();
    Array.prototype.forEach.call(this.iv.children, function (fi) { fi.classList.toggle('sel', self.sel.indexOf(fi.dataset.name) >= 0); });
    this.updateStatus();
  };
  FileView.prototype.arrow = function (key) {
    var kids = Array.prototype.slice.call(this.iv.children);
    if (!kids.length) return;
    var i = kids.map(function (k) { return k.dataset.name; }).indexOf(this.sel[this.sel.length - 1]);
    var perRow = Math.max(1, Math.floor(this.iv.clientWidth / (kids[0].offsetWidth || 96)));
    if (this.view === 'names') perRow = 1;
    var d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow }[key];
    var j = i < 0 ? 0 : CDE.clamp(i + d, 0, kids.length - 1);
    this.select([kids[j].dataset.name]);
    kids[j].scrollIntoView({ block: 'nearest' });
  };
  FileView.prototype.go = function (p) {
    p = fs.resolve(p, this.dir);
    if (this.mode === 'appmgr' && p.indexOf(this.base) !== 0) p = this.base;
    if (!fs.isDir(p)) {
      if (fs.exists(p)) { CDE.openPath(p, { parent: this.win }); return; }
      CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: 'The folder\n' + p + '\ndoes not exist.', parent: this.win });
      return;
    }
    this.dir = p;
    this.refresh();
  };
  FileView.prototype.up = function () { if (this.dir !== '/' && this.dir !== this.base) this.go('..'); };
  FileView.prototype.open = function (n) {
    var p = fs.resolve(n, this.dir);
    if (this.mode === 'trash') { this.select([n]); this.restoreSelected(); return; }
    if (fs.isDir(p)) { this.go(p); return; }
    CDE.openPath(p, { parent: this.win });
  };
  FileView.prototype.openSelected = function () { var self = this; this.sel.slice(0, 8).forEach(function (n) { self.open(n); }); };
  FileView.prototype.trashSelected = function () {
    var self = this;
    if (!this.sel.length || this.mode !== 'files') return;
    try { this.sel.forEach(function (n) { CDE.trash.put(fs.resolve(n, self.dir)); }); }
    catch (e) { CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: e.message, parent: this.win }); }
  };
  FileView.prototype.restoreSelected = function () {
    var self = this;
    try { this.sel.forEach(function (n) { CDE.trash.restore(n); }); }
    catch (e) { CDE.dialog.message({ type: 'error', title: 'Trash Can - Error', message: e.message, parent: this.win }); }
    this.refresh();
  };
  FileView.prototype.shredSelected = function () {
    var self = this;
    if (!this.sel.length) return;
    CDE.dialog.message({ type: 'warning', title: 'Trash Can - Shred', message: 'Shredding permanently removes the selected\nobjects from your system.\n\nShred ' + this.sel.length + ' object(s)?', buttons: ['OK', 'Cancel', 'Help'], parent: this.win }).then(function (b) {
      if (b !== 'OK') return;
      self.sel.forEach(function (n) { CDE.trash.shred(n); });
      self.refresh();
    });
  };
  FileView.prototype.rename = function () {
    var self = this;
    if (this.sel.length !== 1 || this.mode !== 'files') return;
    var n = this.sel[0];
    var fi = Array.prototype.filter.call(this.iv.children, function (x) { return x.dataset.name === n; })[0];
    if (!fi) return;
    var lab = fi.querySelector('.fname');
    var inp = el('input', { className: 'rename', value: n, spellcheck: false });
    lab.replaceWith(inp);
    inp.focus(); inp.select();
    var done = false;
    function finish(ok) {
      if (done) return; done = true;
      var v = inp.value.trim();
      if (ok && v && v !== n) {
        if (/\//.test(v)) { CDE.dialog.message({ type: 'error', title: 'File Manager - Rename Error', message: 'A file name cannot contain "/".', parent: self.win }); self.refresh(true); return; }
        if (fs.exists(fs.resolve(v, self.dir))) { CDE.dialog.message({ type: 'error', title: 'File Manager - Rename Error', message: 'An object named "' + v + '" already exists.', parent: self.win }); self.refresh(true); return; }
        fs.move(fs.resolve(n, self.dir), fs.resolve(v, self.dir));
        self.sel = [v];
      }
      self.refresh(true);
    }
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    inp.addEventListener('blur', function () { finish(true); });
    inp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  };
  FileView.prototype.newObject = function (folder) {
    var self = this;
    CDE.dialog.prompt({ title: 'File Manager - New ' + (folder ? 'Folder' : 'File'), message: 'New ' + (folder ? 'Folder' : 'File') + ' Name:', value: folder ? 'NewFolder' : 'NewFile', parent: this.win }).then(function (v) {
      if (!v) return;
      var p = fs.resolve(v, self.dir);
      try { if (folder) fs.mkdir(p); else { if (fs.exists(p)) throw new Error(v + ': File exists'); fs.write(p, ''); } self.sel = [fs.basename(p)]; self.refresh(true); }
      catch (e) { CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: e.message, parent: self.win }); }
    });
  };
  FileView.prototype.copyMove = function (move) {
    var self = this;
    if (!this.sel.length) return;
    CDE.dialog.prompt({ title: 'File Manager - ' + (move ? 'Move' : 'Copy') + ' Object', message: 'Destination Folder:', value: this.dir, parent: this.win }).then(function (v) {
      if (!v) return;
      var dst = fs.resolve(v, self.dir);
      if (!fs.isDir(dst)) { CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: 'The destination folder does not exist:\n' + dst, parent: self.win }); return; }
      try { self.sel.forEach(function (n) { var p = fs.resolve(n, self.dir); if (move) fs.move(p, dst); else fs.copy(p, dst + '/' + (dst === self.dir ? 'Copy_of_' : '') + n); }); }
      catch (e) { CDE.dialog.message({ type: 'error', title: 'File Manager - Error', message: e.message, parent: self.win }); }
      self.refresh();
    });
  };
  FileView.prototype.properties = function () {
    var self = this;
    if (this.sel.length !== 1) return;
    var p = fs.resolve(this.sel[0], this.dir), st = fs.stat(p);
    var mode = st.mode || '-rw-r--r--';
    var grid = el('table', { style: { borderCollapse: 'collapse', margin: '4px 0' } },
      el('tr', null, el('td'), el('td', { text: 'Read', style: { padding: '0 10px' } }), el('td', { text: 'Write', style: { padding: '0 10px' } }), el('td', { text: 'Execute', style: { padding: '0 10px' } })),
      ['Owner', 'Group', 'Other'].map(function (who, i) {
        return el('tr', null, el('td', { text: who + ':' }), [0, 1, 2].map(function (j) {
          var t = CDE.toggle('', mode.charAt(1 + i * 3 + j) !== '-');
          t.input.disabled = true;
          return el('td', { style: { textAlign: 'center' } }, t);
        }));
      }));
    var form = el('div', { className: 'dlg-form', style: { width: '360px' } },
      el('div', { className: 'row' }, CDE.icon(iconFor(p), 36), el('div', { className: 'lbl-b', text: st.type === 'd' ? 'Folder' : 'File' })),
      el('div', { html: '<b>Name:</b> ' + CDE.esc(p) }),
      el('div', { html: '<b>Owner Name:</b> ' + CDE.esc(st.owner || 'root') + ' &nbsp; <b>Group Name:</b> ' + CDE.esc(st.group || 'sys') }),
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Permissions' }), grid),
      el('div', { html: '<b>Size:</b> ' + st.size + ' bytes' }),
      el('div', { html: '<b>Modified:</b> ' + CDE.esc(CDE.unixDate(new Date(st.mtime))) }));
    var dlg;
    var row = el('div', { className: 'btnrow' }, CDE.button('OK', function () { dlg.close(true); }, { dflt: true }), CDE.button('Cancel', function () { dlg.close(true); }), CDE.button('Help', function () { CDE.launch('help', { topic: 'filemanager' }); }));
    dlg = CDE.wm.create({ title: 'File Manager - Properties', icon: 'file', dialog: true, autoSize: true, parent: this.win,
      content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
  };
  FileView.prototype.selectedMenu = function () {
    var self = this, one = this.sel.length === 1, any = this.sel.length > 0;
    if (this.mode === 'trash') return [
      { label: '&Put back', disabled: !any, action: function () { self.restoreSelected(); } },
      { label: '&Shred', disabled: !any, action: function () { self.shredSelected(); } }
    ];
    if (this.mode === 'appmgr') return [
      { label: '&Open', disabled: !any, action: function () { self.openSelected(); } },
      { label: '&Copy to Desktop', disabled: true },
      '-',
      { label: '&Help', action: function () { CDE.launch('help', { topic: 'appmgr' }); } }
    ];
    return [
      { label: '&Open', disabled: !any, action: function () { self.openSelected(); } },
      '-',
      { label: '&Rename...', disabled: !one, action: function () { self.rename(); } },
      { label: '&Copy To...', disabled: !any, action: function () { self.copyMove(false); } },
      { label: '&Move To...', disabled: !any, action: function () { self.copyMove(true); } },
      { label: 'Put in &Trash', disabled: !any, action: function () { self.trashSelected(); } },
      '-',
      { label: '&Properties...', disabled: !one, action: function () { self.properties(); } },
      { label: 'Open in &Text Editor', disabled: !one || this.sel.some(function (n) { return fs.isDir(fs.resolve(n, self.dir)); }), action: function () { CDE.launch('editor', { file: fs.resolve(self.sel[0], self.dir) }); } }
    ];
  };
  FileView.prototype.backgroundMenu = function () {
    var self = this;
    if (this.mode === 'trash') return [
      { label: '&Select All', action: function () { self.select(self.names()); } },
      { label: '&Empty Trash Can', action: function () { self.select(self.names()); self.shredSelected(); } }
    ];
    if (this.mode === 'appmgr') return [
      { label: 'Go &Up', disabled: this.dir === this.base, action: function () { self.up(); } },
      { label: '&Refresh', action: function () { self.refresh(); } }
    ];
    return [
      { label: 'New &Folder...', action: function () { self.newObject(true); } },
      { label: 'New Fi&le...', action: function () { self.newObject(false); } },
      '-',
      { label: 'Go &Up', disabled: this.dir === '/', action: function () { self.up(); } },
      { label: 'Go &Home', action: function () { self.go(CDE.user.home); } },
      { label: 'Open &Terminal', action: function () { CDE.launch('terminal', { cwd: self.dir }); } },
      '-',
      { label: 'Show &Hidden Objects', check: this.hidden, action: function () { self.hidden = !self.hidden; self.refresh(); } },
      { label: '&Refresh', action: function () { self.refresh(); } },
      { label: 'Select &All', action: function () { self.select(self.names()); } }
    ];
  };
  CDE.FileView = FileView;

  /* ---------- Window wrappers ---------- */
  function titleFor(v) {
    if (v.mode === 'trash') return 'Trash Can';
    if (v.mode === 'appmgr') return 'Application Manager' + (v.dir === v.base ? '' : ' - ' + fs.basename(v.dir));
    return 'File Manager - ' + (v.dir === '/' ? '/' : fs.basename(v.dir));
  }
  function viewMenu(v) {
    return function () {
      return [
        { label: 'Open &New View', disabled: v.mode !== 'files', action: function () { CDE.launch('filemanager', { dir: v.dir }); } },
        '-',
        { label: 'By &Name', radio: v.sortBy === 'name', action: function () { v.sortBy = 'name'; v.refresh(true); } },
        { label: 'By &Type', radio: v.sortBy === 'type', action: function () { v.sortBy = 'type'; v.refresh(true); } },
        { label: 'By &Size', radio: v.sortBy === 'size', action: function () { v.sortBy = 'size'; v.refresh(true); } },
        { label: 'By &Date', radio: v.sortBy === 'date', action: function () { v.sortBy = 'date'; v.refresh(true); } },
        '-',
        { label: '&Large Icons', radio: v.view === 'large', action: function () { v.view = 'large'; v.refresh(true); } },
        { label: 'S&mall Icons', radio: v.view === 'small', action: function () { v.view = 'small'; v.refresh(true); } },
        { label: 'Names &Only', radio: v.view === 'names', action: function () { v.view = 'names'; v.refresh(true); } },
        '-',
        { label: 'Show &Hidden Objects', check: v.hidden, disabled: v.mode !== 'files', action: function () { v.hidden = !v.hidden; v.refresh(); } },
        { label: '&Update', action: function () { v.refresh(true); } }
      ];
    };
  }
  function helpMenu(topic, name) {
    return [
      { label: '&Overview', action: function () { CDE.launch('help', { topic: topic }); } },
      { label: '&Table of Contents', action: function () { CDE.launch('help', { topic: 'toc' }); } },
      { label: '&Reference', action: function () { CDE.launch('help', { topic: topic }); } },
      '-',
      { label: '&About ' + name, action: function () { CDE.dialog.message({ title: name, message: name + '\n\nCDE Version 1.4 for HP-UX 11i (emulated)' }); } }
    ];
  }

  function openWindow(v, opts, extra) {
    var win = CDE.wm.create(Object.assign({
      title: titleFor(v), content: v.el, width: opts.w || 560, height: opts.h || 440, x: opts.x, y: opts.y,
      workspaces: opts.ws, minimized: opts.min, minWidth: 260, minHeight: 200,
      onClose: function () { v.destroy(); },
      onFocus: function () { v.iv.focus({ preventScroll: true }); }
    }, extra));
    v.win = win;
    v.onChange = function () {
      win.setTitle(titleFor(v));
      if (v.mode === 'files') win.args = { dir: v.dir };
    };
    v.onChange();
    return win;
  }

  CDE.registerApp('filemanager', {
    launch: function (opts) {
      opts = opts || {};
      var v = new FileView({ dir: opts.dir || (opts.args && opts.args.dir) || CDE.user.home });
      return openWindow(v, opts, {
        icon: 'folder', app: 'filemanager', args: { dir: v.dir }, helpTopic: 'filemanager',
        menubar: [
          { label: '&File', items: function () { return [
            { label: 'New &Folder...', action: function () { v.newObject(true); } },
            { label: 'New Fi&le...', action: function () { v.newObject(false); } },
            '-',
            { label: 'Go &Home', action: function () { v.go(CDE.user.home); } },
            { label: 'Go &Up', disabled: v.dir === '/', action: function () { v.up(); } },
            { label: '&Go To...', action: function () { CDE.dialog.prompt({ title: 'File Manager - Go To', message: 'Destination Folder:', value: v.dir, parent: v.win }).then(function (p) { if (p) v.go(p); }); } },
            { label: 'F&ind...', action: function () { findDialog(v); } },
            '-',
            { label: 'Open &Terminal', action: function () { CDE.launch('terminal', { cwd: v.dir }); } },
            { label: 'Open Floppy', action: function () { CDE.launch('floppy'); } },
            { label: 'Open CD-ROM', action: function () { CDE.launch('cdrom'); } },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { v.win.close(); } }
          ]; } },
          { label: '&Selected', items: function () { return v.selectedMenu().concat(['-',
            { label: 'Select &All', accel: 'Ctrl+/', action: function () { v.select(v.names()); } },
            { label: '&Deselect All', accel: 'Ctrl+\\', action: function () { v.select([]); } }]); } },
          { label: '&View', items: viewMenu(v) },
          { label: '&Help', items: helpMenu('filemanager', 'File Manager') }
        ]
      });
    }
  });

  CDE.registerApp('appmgr', {
    single: true,
    launch: function (opts) {
      opts = opts || {};
      var base = CDE.fs.buildAppManager(CDE.user);
      var v = new FileView({ mode: 'appmgr', base: base, dir: base });
      return openWindow(v, opts, {
        icon: 'appmgr', app: 'appmgr', helpTopic: 'appmgr', width: opts.w || 540, height: opts.h || 400,
        menubar: [
          { label: '&File', items: function () { return [
            { label: 'Go &Up', disabled: v.dir === v.base, action: function () { v.up(); } },
            { label: 'Go &Home', action: function () { v.go(v.base); } },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { v.win.close(); } }
          ]; } },
          { label: '&Selected', items: function () { return v.selectedMenu(); } },
          { label: '&View', items: viewMenu(v) },
          { label: '&Help', items: helpMenu('appmgr', 'Application Manager') }
        ]
      });
    }
  });

  CDE.registerApp('trash', {
    single: true,
    launch: function (opts) {
      opts = opts || {};
      var v = new FileView({ mode: 'trash' });
      var onT = function () { v.refresh(true); };
      CDE.on('trash-change', onT);
      var win = openWindow(v, opts, {
        icon: 'trash', app: 'trash', helpTopic: 'trash', width: opts.w || 460, height: opts.h || 320,
        menubar: [
          { label: '&File', items: function () { return [
            { label: '&Empty Trash Can', disabled: !CDE.trash.count(), action: function () { v.select(v.names()); v.shredSelected(); } },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { v.win.close(); } }
          ]; } },
          { label: '&Selected', items: function () { return v.selectedMenu().concat(['-', { label: 'Select &All', action: function () { v.select(v.names()); } }]); } },
          { label: '&View', items: viewMenu(v) },
          { label: '&Help', items: helpMenu('trash', 'Trash Can') }
        ]
      });
      var oc = win.opts.onClose;
      win.opts.onClose = function () { CDE.off('trash-change', onT); oc(); };
      return win;
    }
  });

  function findDialog(v) {
    var nameF = CDE.field('*', { width: '100%' });
    var dirF = CDE.field(v.dir, { width: '100%' });
    var results = CDE.list([], { onActivate: function (p) { CDE.openPath(p); } });
    results.style.height = '160px';
    var dlg;
    function run() {
      var pat = nameF.value || '*';
      var re = new RegExp('^' + pat.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
      var hits = [], count = 0;
      (function walk(p) {
        if (count++ > 5000 || hits.length > 300) return;
        var n = fs.get(p);
        if (!n) return;
        if (re.test(fs.basename(p)) && p !== dirF.value) hits.push(p);
        if (n.t === 'd') Object.keys(n.c).forEach(function (k) { walk(p === '/' ? '/' + k : p + '/' + k); });
      })(fs.resolve(dirF.value));
      results.setItems(hits.length ? hits : []);
      status.textContent = hits.length + ' object(s) found';
    }
    var status = el('div', { text: ' ' });
    var form = el('div', { className: 'dlg-form', style: { width: '440px' } },
      el('label', { text: 'File or Folder Name:' }), nameF,
      el('label', { text: 'Search Folder:' }), dirF,
      el('label', { text: 'Files Found (by Name):' }), results, status);
    nameF.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    var row = el('div', { className: 'btnrow' },
      CDE.button('Start', run, { dflt: true }),
      CDE.button('Open Folder', function () { var s = results.selected(); if (s) CDE.launch('filemanager', { dir: fs.isDir(s) ? s : fs.dirname(s) }); }),
      CDE.button('Close', function () { dlg.close(true); }),
      CDE.button('Help', function () { CDE.launch('help', { topic: 'filemanager' }); }));
    dlg = CDE.wm.create({ title: 'File Manager - Find', icon: 'find', dialog: true, autoSize: true, parent: v.win,
      content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
    setTimeout(function () { nameF.focus(); nameF.select(); }, 30);
  }
  CDE.registerApp('find', { launch: function () { var v = { dir: CDE.user.home, win: null }; findDialog(v); } });
  CDE.registerApp('floppy', { launch: function () { CDE.dialog.message({ type: 'error', title: 'File Manager - Floppy', message: 'Cannot mount the floppy diskette.\n\nThe HP Visualize C200 has no floppy drive\ninstalled in this configuration.' }); } });
  CDE.registerApp('cdrom', { launch: function () { CDE.dialog.message({ type: 'error', title: 'File Manager - CD-ROM', message: '/usr/sbin/mount: /dev/dsk/c1t2d0: No medium found\n\nPlease insert a CD-ROM into the drive.' }); } });
})(window.CDE);
