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

/* The CDE Front Panel */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var root = null, fp = null, subEl = null, subFor = null, minimized = false, iconEl = null;
  var pos = null;
  var timers = [];

  function home() { CDE.launch('filemanager', { dir: CDE.user.home }); }
  var CONTROLS = [
    { id: 'clock', icon: 'clock', label: 'Clock', action: function () { CDE.launch('clock'); } },
    { id: 'calendar', icon: 'calendar', label: 'Calendar', action: function () { CDE.launch('calendar'); } },
    { id: 'home', icon: 'home', label: 'Home Folder', action: home, sub: { title: 'Folders', items: [
      { icon: 'home', label: 'Home Folder', action: home },
      { icon: 'folder', label: 'Root Folder', action: function () { CDE.launch('filemanager', { dir: '/' }); } },
      { icon: 'floppy', label: 'Open Floppy', action: function () { CDE.launch('floppy'); } },
      { icon: 'cdrom', label: 'Open CD-ROM', action: function () { CDE.launch('cdrom'); } },
      { icon: 'find', label: 'Find File', action: function () { CDE.launch('find'); } }
    ] } },
    { id: 'editor', icon: 'editor', label: 'Text Editor', action: function () { CDE.launch('editor'); }, sub: { title: 'Personal Applications', items: [
      { icon: 'editor', label: 'Text Editor', action: function () { CDE.launch('editor'); } },
      { icon: 'terminal', label: 'Terminal', action: function () { CDE.launch('terminal'); } },
      { icon: 'clock', label: 'Xclock', action: function () { CDE.launch('clock'); } },
      { icon: 'xeyes', label: 'Xeyes', action: function () { CDE.launch('xeyes'); } },
      { icon: 'perf', label: 'Xload', action: function () { CDE.launch('xload'); } },
      { icon: 'image', label: 'Icon Editor', action: function () { CDE.launch('iconeditor'); } }
    ] } },
    { id: 'mail', icon: 'mail', label: 'Mailer', action: function () { CDE.launch('mail'); }, sub: { title: 'Mail', items: [
      { icon: 'mail', label: 'Mailer', action: function () { CDE.launch('mail'); } },
      { icon: 'editor', label: 'New Message', action: function () { CDE.launch('compose'); } }
    ] } },
    'switch',
    { id: 'printer', icon: 'printer', label: 'Default Printer', drop: 'printer', action: function () { CDE.launch('printer'); }, sub: { title: 'Personal Printers', items: [
      { icon: 'printer', label: 'Default (lp)', action: function () { CDE.launch('printer'); } },
      { icon: 'printer', label: 'Print Manager', action: function () { CDE.launch('printer'); } }
    ] } },
    { id: 'style', icon: 'style', label: 'Style Manager', action: function () { CDE.launch('style'); }, sub: { title: 'Tools', items: [
      { icon: 'style', label: 'Desktop Style', action: function () { CDE.launch('style'); } },
      { icon: 'calc', label: 'Calculator', action: function () { CDE.launch('calculator'); } },
      { icon: 'find', label: 'Find File', action: function () { CDE.launch('find'); } },
      { icon: 'sam', label: 'System Admin (SAM)', action: function () { CDE.launch('sam'); } }
    ] } },
    { id: 'appmgr', icon: 'appmgr', label: 'Application Manager', action: function () { CDE.launch('appmgr'); }, sub: { title: 'Applications', items: [
      { icon: 'appmgr', label: 'Application Manager', action: function () { CDE.launch('appmgr'); } },
      { icon: 'calc', label: 'Calculator', action: function () { CDE.launch('calculator'); } },
      { icon: 'calendar', label: 'Calendar', action: function () { CDE.launch('calendar'); } },
      { icon: 'terminal', label: 'Terminal', action: function () { CDE.launch('terminal'); } }
    ] } },
    { id: 'help', icon: 'help', label: 'Help Manager', action: function () { CDE.launch('help', { topic: 'toc' }); }, sub: { title: 'Help', items: [
      { icon: 'help', label: 'Help Manager', action: function () { CDE.launch('help', { topic: 'toc' }); } },
      { icon: 'help', label: 'Desktop Introduction', action: function () { CDE.launch('help', { topic: 'intro' }); } },
      { icon: 'help', label: 'Front Panel Help', action: function () { CDE.launch('help', { topic: 'frontpanel' }); } },
      { icon: 'info', label: 'About the C200', action: function () { CDE.launch('help', { topic: 'c200' }); } },
      { icon: 'info', label: 'About This Emulator', action: function () { CDE.launch('help', { topic: 'emulator' }); } }
    ] } },
    { id: 'trash', icon: 'trash', label: 'Trash Can', drop: 'trash', action: function () { CDE.launch('trash'); } }
  ];

  function pressable(node, fn) {
    node.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.stopPropagation();
      node.classList.add('down');
      CDE.track(e, { up: function (dx, dy, e2) {
        node.classList.remove('down');
        var r = node.getBoundingClientRect();
        if (e2.clientX >= r.left && e2.clientX <= r.right && e2.clientY >= r.top && e2.clientY <= r.bottom) { CDE.click(); fn(); }
      } });
    });
  }

  function closeSub() {
    if (subEl) { subEl.remove(); subEl = null; }
    if (subFor) { subFor.classList.remove('open'); subFor = null; }
  }
  function openSub(ctl, arrow, col) {
    if (subFor === arrow) { closeSub(); return; }
    closeSub();
    var s = el('div', { className: 'fp-sub' });
    var mb = el('div', { className: 'tbtn wmenu' }, el('i'));
    mb.addEventListener('pointerdown', function (e) { e.stopPropagation(); closeSub(); });
    s.appendChild(el('div', { className: 'tbar' }, mb, el('div', { className: 'ttl', text: ctl.sub.title })));
    var inst = el('div', { className: 'sub-item sub-install', html: CDE.iconSvg('file', 24) }, el('span', { text: 'Install Icon' }));
    s.appendChild(inst);
    ctl.sub.items.forEach(function (it) {
      var row = el('div', { className: 'sub-item', html: CDE.iconSvg(it.icon, 28) }, el('span', { text: it.label }));
      pressable(row, function () { closeSub(); it.action(); });
      s.appendChild(row);
    });
    root.appendChild(s);
    var r = CDE.rectLocal(col), fr = CDE.rectLocal(fp);
    var x = r.x + r.w / 2 - s.offsetWidth / 2;
    x = CDE.clamp(x, 0, CDE.screenSize().w - s.offsetWidth);
    var y = fr.y - s.offsetHeight;
    if (y < 0) y = fr.bottom;
    s.style.left = x + 'px'; s.style.top = y + 'px';
    subEl = s; subFor = arrow;
    arrow.classList.add('open');
  }

  function buildSwitch() {
    var sw = el('div', { className: 'fp-switch' });
    var lock = el('div', { className: 'sw-lock', html: CDE.iconSvg('fp-lock', 34) });
    var busy = el('div', { className: 'busy' }, el('div', { className: 'busy-lamp' }));
    var exit = el('div', { className: 'sw-exit', html: CDE.iconSvg('fp-exit', 36) });
    pressable(lock, function () { CDE.session.lock(); });
    pressable(exit, function () { CDE.session.logout(); });
    CDE.tooltip(lock, 'Lock Screen');
    CDE.tooltip(exit, 'Log out');
    var left = el('div', { className: 'sw-side' }, lock, el('div', { className: 'sw-blank' }));
    var right = el('div', { className: 'sw-side' }, busy, exit);
    var grid = el('div', { className: 'sw-grid' });
    CDE.settings.wsNames.forEach(function (n, i) {
      var b = el('div', { className: 'wsbtn', text: n });
      b.dataset.ws = i;
      b.addEventListener('pointerdown', function (e) {
        if (e.button === 2) {
          e.stopPropagation();
          var p = CDE.toLocal(e.clientX, e.clientY);
          CDE.menu.popup([
            { label: '&Add Workspace', disabled: true },
            { label: '&Delete', disabled: true },
            { label: '&Rename', action: function () { rename(b, i); } },
            '-',
            { label: '&Help', action: function () { CDE.launch('help', { topic: 'workspaces' }); } }
          ], p.x, p.y, { title: 'Workspace ' + CDE.settings.wsNames[i] });
          return;
        }
        if (e.button !== 0) return;
        e.stopPropagation();
        CDE.click();
        CDE.wm.setWorkspace(i);
      });
      b.addEventListener('dblclick', function () { rename(b, i); });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      grid.appendChild(b);
    });
    sw.appendChild(left); sw.appendChild(grid); sw.appendChild(right);
    return sw;
  }
  function rename(b, i) {
    var inp = el('input', { value: CDE.settings.wsNames[i], maxLength: 12 });
    b.textContent = ''; b.appendChild(inp);
    inp.focus(); inp.select();
    var done = false;
    function fin() {
      if (done) return; done = true;
      var v = inp.value.trim() || CDE.settings.wsNames[i];
      CDE.settings.wsNames[i] = v; CDE.saveSettings();
      b.textContent = v;
      updateIconLabel();
    }
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') fin(); if (e.key === 'Escape') { inp.value = CDE.settings.wsNames[i]; fin(); } });
    inp.addEventListener('blur', fin);
    inp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  }

  function colorWs() {
    if (!fp) return;
    Array.prototype.forEach.call(fp.querySelectorAll('.wsbtn'), function (b) {
      var c = CDE.wsColors[+b.dataset.ws];
      if (!c) return;
      b.style.setProperty('--wb', c.bg); b.style.setProperty('--wt', c.top); b.style.setProperty('--wd', c.bot); b.style.setProperty('--wf', c.fg);
      b.classList.toggle('cur', +b.dataset.ws === CDE.wm.ws);
    });
  }

  function handle(side) {
    var h = el('div', { className: 'fp-handle' });
    var btn = el('div', { className: 'fp-hbtn ' + (side === 'left' ? 'wmenu' : 'min') }, el('i'));
    var grip = el('div', { className: 'fp-grip' });
    h.appendChild(btn); h.appendChild(grip);
    if (side === 'left') {
      btn.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        btn.classList.add('down');
        var r = CDE.rectLocal(btn);
        var m = CDE.menu.popup([
          { label: '&Restore', disabled: true },
          { label: '&Move', action: function () {} , disabled: true },
          { label: 'Mi&nimize', action: minimize },
          { label: '&Lower', disabled: true },
          '-',
          { label: 'Re&fresh', action: function () { CDE.wm.refresh(); } },
          { label: '&Help', action: function () { CDE.launch('help', { topic: 'frontpanel' }); } }
        ], r.x, r.y, { onClose: function () { btn.classList.remove('down'); } });
        m.style.top = Math.max(0, r.y - m.offsetHeight) + 'px';
      });
    } else {
      pressable(btn, minimize);
      CDE.tooltip(btn, 'Minimize Front Panel');
    }
    grip.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.stopPropagation();
      closeSub();
      var x0 = parseFloat(fp.style.left), y0 = parseFloat(fp.style.top);
      CDE.screenEl().classList.add('moving');
      CDE.track(e, {
        move: function (dx, dy) { place(x0 + dx, y0 + dy); },
        up: function () { CDE.screenEl().classList.remove('moving'); pos = [parseFloat(fp.style.left), parseFloat(fp.style.top)]; CDE.store.set('fpPos', pos); }
      });
    });
    return h;
  }

  function place(x, y) {
    var S = CDE.screenSize();
    var w = fp.offsetWidth, h = fp.offsetHeight;
    if (x == null) { x = (S.w - w) / 2; y = S.h - h; }
    x = CDE.clamp(x, 0, Math.max(0, S.w - w));
    y = CDE.clamp(y, 0, Math.max(0, S.h - h));
    fp.style.left = Math.round(x) + 'px';
    fp.style.top = Math.round(y) + 'px';
  }

  function minimize() {
    closeSub();
    minimized = true;
    fp.style.display = 'none';
    iconEl = el('div', { className: 'dicon' }, el('div', { className: 'img', html: CDE.iconSvg('appmgr', 40) }), el('div', {}, el('span', { className: 'lbl' })));
    updateIconLabel();
    var S = CDE.screenSize();
    iconEl.style.left = (S.w / 2 - 42) + 'px'; iconEl.style.top = (S.h - 100) + 'px';
    var last = 0;
    iconEl.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      iconEl.classList.add('sel');
      var now = Date.now();
      if (now - last < CDE.settings.dblclick) { restore(); return; }
      last = now;
      var p = CDE.toLocal(e.clientX, e.clientY);
      CDE.menu.popup([{ label: '&Restore', action: restore }], p.x, Math.max(0, p.y - 40));
    });
    document.getElementById('icons').appendChild(iconEl);
    CDE.emit('fp-change');
  }
  function updateIconLabel() { if (iconEl) iconEl.querySelector('.lbl').textContent = CDE.settings.wsNames[CDE.wm.ws]; }
  function restore() {
    minimized = false;
    if (iconEl) { iconEl.remove(); iconEl = null; }
    fp.style.display = '';
    CDE.emit('fp-change');
  }

  function tickClock() {
    if (!fp) return;
    var c = fp.querySelector('[data-id=clock]'), d = fp.querySelector('[data-id=calendar]');
    if (c) c.innerHTML = CDE.iconSvg('fp-clock', 48);
    if (d) d.innerHTML = CDE.iconSvg('fp-calendar', 48);
  }
  function updateMail() {
    if (!fp || !CDE.mail) return;
    var m = fp.querySelector('[data-id=mail]');
    if (m) m.innerHTML = CDE.iconSvg(CDE.mail.unread() ? 'fp-mail-new' : 'fp-mail', 48);
  }
  function updateTrash() {
    if (!fp) return;
    var t = fp.querySelector('[data-id=trash]');
    if (t) t.innerHTML = CDE.iconSvg(CDE.trash && CDE.trash.count() ? 'fp-trash-full' : 'fp-trash', 48);
  }
  var busyT = null;
  function setBusy(on) {
    if (!fp) return;
    var lamp = fp.querySelector('.busy-lamp');
    clearInterval(busyT);
    if (on) { var s = false; busyT = setInterval(function () { s = !s; lamp.classList.toggle('on', s); }, 140); }
    else lamp.classList.remove('on');
  }

  var listeners = {
    palette: colorWs,
    workspace: function () { colorWs(); updateIconLabel(); },
    'mail-change': updateMail,
    'trash-change': updateTrash,
    'fs-change': function (d) { if (CDE.trash && d === CDE.trash.dir()) updateTrash(); },
    busy: setBusy,
    'screen-resize': function () { if (fp) { if (pos) place(pos[0], pos[1]); else place(); } }
  };

  CDE.fp = {
    build: function () {
      CDE.fp.destroy();
      root = document.getElementById('frontpanel');
      fp = el('div', { id: 'fp', style: { position: 'absolute' } });
      fp.appendChild(handle('left'));
      var main = el('div', { className: 'fp-main' });
      CONTROLS.forEach(function (c) {
        if (c === 'switch') { main.appendChild(buildSwitch()); return; }
        var col = el('div', { className: 'fpc' });
        var arrow = el('div', { className: 'fp-arrow' + (c.sub ? '' : ' blank') });
        var ctl = el('div', { className: 'fp-ctl', html: CDE.iconSvg('fp-' + c.icon, 48) });
        ctl.dataset.id = c.id;
        if (c.drop) ctl.dataset.drop = c.drop;
        if (c.sub) arrow.addEventListener('pointerdown', function (e) { if (e.button !== 0) return; e.stopPropagation(); CDE.click(); openSub(c, arrow, col); });
        pressable(ctl, function () { closeSub(); c.action(); });
        CDE.tooltip(ctl, c.id === 'calendar' ? function () { return CDE.unixDate().slice(0, 10) + ' ' + new Date().getFullYear(); } : c.id === 'clock' ? function () { return new Date().toLocaleTimeString(); } : c.label);
        ctl.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        col.appendChild(arrow); col.appendChild(ctl);
        main.appendChild(col);
      });
      fp.appendChild(main);
      fp.appendChild(handle('right'));
      fp.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      root.appendChild(fp);
      minimized = false;
      pos = CDE.store.get('fpPos', null);
      if (pos) place(pos[0], pos[1]); else place();
      tickClock(); colorWs(); updateMail(); updateTrash();
      timers.push(setInterval(tickClock, 15000));
      Object.keys(listeners).forEach(function (k) { CDE.on(k, listeners[k]); });
      document.addEventListener('pointerdown', outside, true);
    },
    destroy: function () {
      closeSub();
      timers.forEach(clearInterval); timers = [];
      Object.keys(listeners).forEach(function (k) { CDE.off(k, listeners[k]); });
      document.removeEventListener('pointerdown', outside, true);
      if (fp) fp.remove();
      if (iconEl) iconEl.remove();
      fp = null; iconEl = null; minimized = false;
    },
    visible: function () { return !!fp && !minimized; },
    height: function () { return fp && !minimized ? fp.offsetHeight : 0; },
    toggle: function () { if (!fp) return; if (minimized) restore(); else minimize(); },
    resetPosition: function () { pos = null; CDE.store.del('fpPos'); if (fp) place(); }
  };
  function outside(e) { if (subEl && !subEl.contains(e.target) && !(subFor && subFor.contains(e.target))) closeSub(); }
})(window.CDE);
