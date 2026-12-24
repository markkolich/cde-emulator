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

/* dtwm - the CDE Workspace Manager */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var NWS = 4;

  var wm = CDE.wm = {
    windows: [],
    active: null,
    ws: 0,
    z: 10,
    cascade: 0
  };

  function container() { return document.getElementById('windows'); }
  function iconLayer() { return document.getElementById('icons'); }

  function screenArea() {
    var S = CDE.screenSize();
    var fpH = (CDE.fp && CDE.fp.visible()) ? CDE.fp.height() : 0;
    return { w: S.w, h: S.h - fpH };
  }

  function inWs(win, i) { return win.ws === 'all' || win.ws.indexOf(i) >= 0; }

  function Win(opts) {
    var self = this;
    this.id = CDE.uid('win');
    this.opts = opts;
    this.title = opts.title || '';
    this.iconName = opts.icon || 'exec';
    this.iconTitle = opts.iconTitle || null;
    this.app = opts.app || null;
    this.args = opts.args || null;
    this.minimized = false;
    this.maximized = false;
    this.children = [];
    this.parent = opts.parent || null;
    if (this.parent) this.parent.children.push(this);
    this.ws = opts.workspaces ? (opts.workspaces === 'all' ? 'all' : opts.workspaces.slice()) : [wm.ws];
    this.onKey = opts.onKey || null;
    var dialog = !!opts.dialog;
    var resizable = opts.resizable !== false && !dialog;
    if (opts.resizable === true) resizable = true;
    this.resizable = resizable;

    var e = this.el = el('div', { className: 'win' + (resizable ? '' : ' noresize') + (dialog ? ' dialog' : '') + (opts.className ? ' ' + opts.className : '') });
    if (resizable) ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].forEach(function (d) {
      var h = el('div', { className: 'rh ' + d });
      h.addEventListener('pointerdown', function (ev) { if (ev.button !== 0) return; ev.preventDefault(); self.focus(); startResize(self, d, ev); });
      e.appendChild(h);
    });
    var wi = el('div', { className: 'wi' });
    var tbar = el('div', { className: 'tbar' });
    var mbtn = el('div', { className: 'tbtn wmenu' }, el('i'));
    this.titleEl = el('div', { className: 'ttl', text: this.title });
    tbar.appendChild(mbtn);
    tbar.appendChild(this.titleEl);
    if (!dialog && opts.minimizable !== false) {
      var minb = el('div', { className: 'tbtn min' }, el('i'));
      pressable(minb, function () { self.minimize(); });
      tbar.appendChild(minb);
    }
    if (!dialog && resizable && opts.maximizable !== false) {
      var maxb = el('div', { className: 'tbtn max' }, el('i'));
      pressable(maxb, function () { self.toggleMaximize(); });
      tbar.appendChild(maxb);
    }
    // window menu button: click posts menu, double-click closes
    var lastMenuClick = 0;
    mbtn.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      self.focus();
      var now = Date.now();
      if (now - lastMenuClick < CDE.settings.dblclick) { CDE.menu.closeAll(); self.close(); return; }
      lastMenuClick = now;
      mbtn.classList.add('down');
      var r = CDE.rectLocal(mbtn);
      CDE.menu.popup(windowMenu(self), r.x, r.bottom, { onClose: function () { mbtn.classList.remove('down'); } });
    });
    this.titleEl.addEventListener('pointerdown', function (ev) {
      if (ev.button === 2) return;
      if (ev.button !== 0) return;
      ev.preventDefault();
      self.focus();
      startMove(self, ev);
    });
    this.titleEl.addEventListener('dblclick', function () { if (self.resizable && !dialog) self.toggleMaximize(); });
    this.titleEl.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
      var p = CDE.toLocal(ev.clientX, ev.clientY);
      CDE.menu.popup(windowMenu(self), p.x, p.y);
    });
    wi.appendChild(tbar);
    this.client = el('div', { className: 'client' });
    if (opts.menubar) { this.menubar = CDE.menubar(opts.menubar); this.client.appendChild(this.menubar); }
    if (opts.content) this.client.appendChild(opts.content);
    wi.appendChild(this.client);
    e.appendChild(wi);

    e.addEventListener('pointerdown', function () { self.focus(); }, true);
    e.addEventListener('pointerenter', function () { if (CDE.settings.focus === 'pointer') self.focus(true); });
    e.addEventListener('contextmenu', function (ev) { if (!ev.target.closest('input,textarea,.term')) ev.preventDefault(); });

    container().appendChild(e);

    // geometry
    var A = screenArea();
    var w = opts.width || 480, h = opts.height || 320;
    if (opts.autoSize) {
      e.classList.add('measuring');
      w = e.offsetWidth; h = e.offsetHeight;
      e.classList.remove('measuring');
    }
    w = Math.min(w, A.w); h = Math.min(h, A.h);
    var x = opts.x, y = opts.y;
    if (x == null || y == null) {
      if (this.parent || opts.center) {
        var pr = this.parent && !this.parent.minimized ? this.parent : null;
        x = pr ? pr.x + (pr.w - w) / 2 : (A.w - w) / 2;
        y = pr ? pr.y + Math.min(60, (pr.h - h) / 2) : (A.h - h) / 3;
      } else {
        x = 70 + (wm.cascade % 8) * 28; y = 40 + (wm.cascade % 8) * 26;
        wm.cascade++;
        if (x + w > A.w) x = Math.max(0, A.w - w - 10);
        if (y + h > A.h) y = Math.max(0, A.h - h - 10);
      }
    }
    this.setGeom(Math.round(x), Math.round(y), w, h);
    wm.windows.push(this);
    this.updateVisibility();
    if (opts.minimized) this.minimize(); else this.focus();
    if (opts.maximized) this.maximize();
    CDE.emit('wm-change');
  }

  Win.prototype.setGeom = function (x, y, w, h) {
    var A = CDE.screenSize();
    var minW = this.opts.minWidth || 120, minH = this.opts.minHeight || 60;
    w = Math.max(minW, Math.round(w)); h = Math.max(minH, Math.round(h));
    // keep at least part of the title bar reachable
    x = CDE.clamp(Math.round(x), -w + 60, A.w - 60);
    y = CDE.clamp(Math.round(y), 0, A.h - 30);
    this.x = x; this.y = y; this.w = w; this.h = h;
    var s = this.el.style;
    s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px';
    if (this.opts.onResize) this.opts.onResize(this);
  };
  Win.prototype.setTitle = function (t) {
    this.title = t; this.titleEl.textContent = t;
    if (this.iconEl && !this.iconTitle) this.iconEl.querySelector('.lbl').textContent = t;
  };
  Win.prototype.setIcon = function (name) {
    this.iconName = name;
    if (this.iconEl) this.iconEl.querySelector('.img').innerHTML = CDE.iconSvg(name, 40);
  };
  Win.prototype.isVisible = function () { return !this.minimized && inWs(this, wm.ws); };
  Win.prototype.updateVisibility = function () {
    this.el.style.display = this.isVisible() ? '' : 'none';
    if (this.iconEl) this.iconEl.style.display = (this.minimized && inWs(this, wm.ws)) ? '' : 'none';
  };
  Win.prototype.raise = function () {
    this.el.style.zIndex = ++wm.z;
    this.children.forEach(function (c) { if (!c.minimized) c.raise(); });
  };
  Win.prototype.lower = function () {
    var self = this;
    var min = Infinity;
    wm.windows.forEach(function (w) { if (w !== self) min = Math.min(min, +w.el.style.zIndex || 0); });
    // shift everyone up, put this at the bottom
    wm.windows.forEach(function (w) { if (w !== self) w.el.style.zIndex = (+w.el.style.zIndex || 0) + 1; });
    this.el.style.zIndex = Math.max(1, (min === Infinity ? 1 : min));
    wm.z++;
  };
  Win.prototype.focus = function (noRaise) {
    if (this.closed) return;
    if (wm.active && wm.active !== this) {
      wm.active.el.classList.remove('active');
      if (wm.active.opts.onBlur) wm.active.opts.onBlur(wm.active);
    }
    var was = wm.active === this;
    wm.active = this;
    this.el.classList.add('active');
    if (!noRaise || CDE.settings.raiseOnFocus) { if (!was || +this.el.style.zIndex < wm.z) this.raise(); }
    if (!was && this.opts.onFocus) this.opts.onFocus(this);
  };
  Win.prototype.minimize = function () {
    if (this.minimized) return;
    var self = this;
    this.minimized = true;
    this.children.forEach(function (c) { if (!c.closed) { c.el.style.display = 'none'; } });
    if (!this.iconEl) this.iconEl = makeIcon(this);
    this.updateVisibility();
    if (wm.active === this) { this.el.classList.remove('active'); wm.active = null; focusNext(); }
    layoutIcons();
    CDE.emit('wm-change');
    setTimeout(function () { self.iconEl && self.iconEl.classList.add('sel'); }, 0);
  };
  Win.prototype.restore = function () {
    if (this.minimized) {
      this.minimized = false;
      if (this.iconEl) { this.iconEl.remove(); this.iconEl = null; }
      this.children.forEach(function (c) { if (!c.closed) c.updateVisibility(); });
      this.updateVisibility();
      layoutIcons();
      this.focus();
    } else if (this.maximized) {
      this.unmaximize();
    }
    CDE.emit('wm-change');
  };
  Win.prototype.maximize = function () {
    if (this.maximized) return;
    this.prevGeom = [this.x, this.y, this.w, this.h];
    var A = screenArea();
    this.maximized = true;
    this.el.classList.add('maximized');
    this.setGeom(0, 0, A.w, A.h);
  };
  Win.prototype.unmaximize = function () {
    if (!this.maximized) return;
    this.maximized = false;
    this.el.classList.remove('maximized');
    var g = this.prevGeom || [60, 40, 480, 320];
    this.setGeom(g[0], g[1], g[2], g[3]);
  };
  Win.prototype.toggleMaximize = function () { if (this.maximized) this.unmaximize(); else this.maximize(); };
  Win.prototype.close = function (force) {
    var self = this;
    if (this.closed) return;
    if (!force && this.opts.onCloseRequest) {
      var r = this.opts.onCloseRequest(this);
      if (r === false) return;
      if (r && r.then) { r.then(function (ok) { if (ok !== false) self.close(true); }); return; }
    }
    this.closed = true;
    this.children.slice().forEach(function (c) { c.close(true); });
    if (this.parent) this.parent.children = this.parent.children.filter(function (c) { return c !== self; });
    if (this.opts.onClose && !this._closeNotified) { this._closeNotified = true; try { this.opts.onClose(this); } catch (e) { console.error(e); } }
    this.el.remove();
    if (this.iconEl) { this.iconEl.remove(); this.iconEl = null; }
    wm.windows = wm.windows.filter(function (w) { return w !== self; });
    if (wm.active === this) { wm.active = null; if (this.parent && this.parent.isVisible()) this.parent.focus(); else focusNext(); }
    layoutIcons();
    CDE.emit('wm-change');
  };
  Win.prototype.setWorkspaces = function (ws) {
    this.ws = ws === 'all' ? 'all' : ws.slice().sort();
    this.children.forEach(function (c) { c.ws = ws === 'all' ? 'all' : ws.slice(); c.updateVisibility(); });
    this.updateVisibility();
    if (!this.isVisible() && wm.active === this) { this.el.classList.remove('active'); wm.active = null; focusNext(); }
    layoutIcons();
  };

  function pressable(b, fn) {
    b.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      ev.stopPropagation(); ev.preventDefault();
      b.classList.add('down');
      CDE.track(ev, {
        up: function (dx, dy, e2) {
          b.classList.remove('down');
          var r = b.getBoundingClientRect();
          if (e2.clientX >= r.left && e2.clientX <= r.right && e2.clientY >= r.top && e2.clientY <= r.bottom) fn();
        }
      });
    });
  }

  function focusNext() {
    var vis = wm.windows.filter(function (w) { return w.isVisible() && !w.closed; });
    vis.sort(function (a, b) { return (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0); });
    if (vis[0]) vis[0].focus();
  }
  wm.focusNext = focusNext;

  /* ---------- Move / resize ---------- */
  var feedback = null;
  function showFeedback(text) {
    if (!feedback) { feedback = el('div', { className: 'geom-feedback' }); document.getElementById('overlay').appendChild(feedback); }
    feedback.textContent = text;
    var S = CDE.screenSize();
    feedback.style.left = (S.w / 2 - feedback.offsetWidth / 2) + 'px';
    feedback.style.top = (S.h / 2 - feedback.offsetHeight / 2) + 'px';
  }
  function hideFeedback() { if (feedback) { feedback.remove(); feedback = null; } }

  function startMove(win, ev) {
    if (win.maximized) return;
    var x0 = win.x, y0 = win.y, moved = false;
    var opaque = CDE.settings.showContents;
    var wf = null;
    CDE.track(ev, {
      move: function (dx, dy) {
        if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        if (!moved) {
          moved = true;
          CDE.screenEl().classList.add('moving');
          if (!opaque) { wf = el('div', { className: 'wireframe' }); document.getElementById('overlay').appendChild(wf); }
        }
        var nx = x0 + dx, ny = Math.max(0, y0 + dy);
        if (opaque) win.setGeom(nx, ny, win.w, win.h);
        else { wf.style.left = nx + 'px'; wf.style.top = ny + 'px'; wf.style.width = win.w + 'px'; wf.style.height = win.h + 'px'; }
        showFeedback(Math.round(nx) + ' ' + Math.round(ny));
      },
      up: function (dx, dy) {
        CDE.screenEl().classList.remove('moving');
        hideFeedback();
        if (wf) wf.remove();
        if (moved) win.setGeom(x0 + dx, Math.max(0, y0 + dy), win.w, win.h);
      }
    });
  }
  function startResize(win, dir, ev) {
    if (win.maximized) return;
    var g0 = [win.x, win.y, win.w, win.h];
    var opaque = CDE.settings.showContents;
    var wf = null;
    var minW = win.opts.minWidth || 120, minH = win.opts.minHeight || 60;
    function calc(dx, dy) {
      var x = g0[0], y = g0[1], w = g0[2], h = g0[3];
      if (dir.indexOf('e') >= 0) w = g0[2] + dx;
      if (dir.indexOf('s') >= 0) h = g0[3] + dy;
      if (dir.indexOf('w') >= 0) { w = g0[2] - dx; if (w < minW) w = minW; x = g0[0] + g0[2] - w; }
      if (dir.indexOf('n') >= 0) { h = g0[3] - dy; if (h < minH) h = minH; y = g0[1] + g0[3] - h; }
      return [x, y, Math.max(minW, w), Math.max(minH, h)];
    }
    CDE.track(ev, {
      move: function (dx, dy) {
        var g = calc(dx, dy);
        if (opaque) win.setGeom(g[0], g[1], g[2], g[3]);
        else {
          if (!wf) { wf = el('div', { className: 'wireframe' }); document.getElementById('overlay').appendChild(wf); }
          wf.style.left = g[0] + 'px'; wf.style.top = g[1] + 'px'; wf.style.width = g[2] + 'px'; wf.style.height = g[3] + 'px';
        }
        showFeedback(win.opts.sizeHint ? win.opts.sizeHint(g[2], g[3]) : (Math.round(g[2]) + 'x' + Math.round(g[3])));
      },
      up: function (dx, dy) {
        hideFeedback();
        if (wf) wf.remove();
        var g = calc(dx, dy);
        win.setGeom(g[0], g[1], g[2], g[3]);
      }
    });
  }
  /* Keyboard-free "f.move" / "f.resize" from the window menu: follow the pointer until a click */
  function followPointer(win, mode) {
    var ov = el('div', { style: { position: 'absolute', inset: '0', zIndex: 9400 } });
    document.getElementById('overlay').appendChild(ov);
    CDE.screenEl().classList.add('moving');
    var start = null, g0 = [win.x, win.y, win.w, win.h];
    function mv(e) {
      var p = CDE.toLocal(e.clientX, e.clientY);
      if (!start) start = p;
      var dx = p.x - start.x, dy = p.y - start.y;
      if (mode === 'move') { win.setGeom(g0[0] + dx, g0[1] + dy, g0[2], g0[3]); showFeedback(win.x + ' ' + win.y); }
      else { win.setGeom(g0[0], g0[1], g0[2] + dx, g0[3] + dy); showFeedback(win.w + 'x' + win.h); }
    }
    function done(e) {
      e.preventDefault(); e.stopPropagation();
      ov.remove(); hideFeedback();
      CDE.screenEl().classList.remove('moving');
      ov.removeEventListener('pointermove', mv);
      window.removeEventListener('keydown', key, true);
    }
    function key(e) { if (e.key === 'Escape' || e.key === 'Enter') { if (e.key === 'Escape') win.setGeom(g0[0], g0[1], g0[2], g0[3]); done(e); } }
    ov.addEventListener('pointermove', mv);
    ov.addEventListener('pointerdown', done);
    window.addEventListener('keydown', key, true);
  }

  /* ---------- Window menu ---------- */
  function windowMenu(win) {
    var normal = !win.minimized && !win.maximized;
    var items = [
      { label: '&Restore', accel: 'Alt+F5', disabled: normal, action: function () { win.restore(); } },
      { label: '&Move', accel: 'Alt+F7', disabled: win.maximized, action: function () { if (win.minimized) win.restore(); followPointer(win, 'move'); } },
      { label: '&Size', accel: 'Alt+F8', disabled: !win.resizable || win.maximized || win.minimized, action: function () { followPointer(win, 'size'); } },
      { label: 'Mi&nimize', accel: 'Alt+F9', disabled: win.minimized || !!win.opts.dialog, action: function () { win.minimize(); } },
      { label: 'Ma&ximize', accel: 'Alt+F10', disabled: win.maximized || !win.resizable || !!win.opts.dialog, action: function () { if (win.minimized) win.restore(); win.maximize(); } },
      { label: '&Lower', accel: 'Alt+F3', action: function () { win.lower(); focusNext(); } },
      '-',
      { label: '&Occupy Workspace...', disabled: !!win.parent, action: function () { occupyDialog(win); } },
      { label: 'Occupy &All Workspaces', disabled: !!win.parent, action: function () { win.setWorkspaces('all'); } },
      { label: '&Unoccupy Workspace', disabled: win.ws !== 'all' && win.ws.length < 2, action: function () {
        var ws = win.ws === 'all' ? [0, 1, 2, 3] : win.ws.slice();
        ws = ws.filter(function (i) { return i !== wm.ws; });
        if (ws.length) win.setWorkspaces(ws);
      } },
      '-',
      { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
    ];
    return items;
  }
  wm.windowMenu = windowMenu;

  function occupyDialog(win) {
    var names = CDE.settings.wsNames;
    var cur = win.ws === 'all' ? [0, 1, 2, 3] : win.ws.slice();
    var list = el('div', { className: 'list', style: { height: '100px', padding: '3px' } });
    var toggles = names.map(function (n, i) {
      var t = CDE.toggle(n, cur.indexOf(i) >= 0);
      t.style.display = 'flex';
      list.appendChild(t);
      return t;
    });
    var all = CDE.toggle('All Workspaces', win.ws === 'all');
    var form = el('div', { className: 'dlg-form', style: { width: '280px' } },
      el('div', { text: 'Window: ' + win.title, className: 'lbl-b' }),
      el('label', { text: 'Workspaces:' }), list, all);
    var dlg;
    var row = el('div', { className: 'btnrow' },
      CDE.button('OK', function () {
        if (all.input.checked) win.setWorkspaces('all');
        else {
          var ws = []; toggles.forEach(function (t, i) { if (t.input.checked) ws.push(i); });
          if (ws.length) win.setWorkspaces(ws);
        }
        dlg.close(true);
      }, { dflt: true }),
      CDE.button('Cancel', function () { dlg.close(true); }),
      CDE.button('Help', function () { CDE.launch('help', { topic: 'workspaces' }); }));
    dlg = wm.create({ title: 'Occupy Workspace', icon: 'window', dialog: true, autoSize: true, parent: win,
      content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
  }

  /* ---------- Icons for minimized windows ---------- */
  var iconPos = CDE.store.get('iconPos', {});
  function makeIcon(win) {
    var ic = el('div', { className: 'dicon' },
      el('div', { className: 'img', html: CDE.iconSvg(win.iconName, 40) }),
      el('div', {}, el('span', { className: 'lbl', text: win.iconTitle || win.title })));
    var lastClick = 0;
    ic.addEventListener('pointerdown', function (ev) {
      ev.stopPropagation();
      Array.prototype.forEach.call(iconLayer().querySelectorAll('.dicon.sel'), function (x) { x.classList.remove('sel'); });
      ic.classList.add('sel');
      if (ev.button === 2) {
        var p = CDE.toLocal(ev.clientX, ev.clientY);
        CDE.menu.popup(windowMenu(win), p.x, p.y);
        return;
      }
      var now = Date.now();
      if (now - lastClick < CDE.settings.dblclick) { win.restore(); return; }
      lastClick = now;
      var x0 = parseFloat(ic.style.left), y0 = parseFloat(ic.style.top), moved = false;
      CDE.track(ev, {
        move: function (dx, dy) {
          if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
          moved = true;
          ic.style.left = (x0 + dx) + 'px'; ic.style.top = (y0 + dy) + 'px';
        },
        up: function () {
          if (moved) { win.iconMoved = true; win.iconXY = [parseFloat(ic.style.left), parseFloat(ic.style.top)]; }
          else {
            var r = CDE.rectLocal(ic);
            CDE.menu.popup(windowMenu(win), r.x, Math.max(0, r.y - 250));
          }
        }
      });
    });
    ic.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    iconLayer().appendChild(ic);
    return ic;
  }
  function layoutIcons() {
    var i = 0;
    var A = screenArea();
    var perCol = Math.max(1, Math.floor((A.h - 10) / 92));
    wm.windows.forEach(function (w) {
      if (!w.iconEl || !inWs(w, wm.ws)) return;
      if (w.iconMoved && w.iconXY) { w.iconEl.style.left = w.iconXY[0] + 'px'; w.iconEl.style.top = w.iconXY[1] + 'px'; return; }
      var col = Math.floor(i / perCol), row = i % perCol;
      w.iconEl.style.left = (8 + col * 92) + 'px';
      w.iconEl.style.top = (10 + row * 92) + 'px';
      i++;
    });
  }
  wm.layoutIcons = layoutIcons;

  /* ---------- Workspaces ---------- */
  wm.setWorkspace = function (i) {
    if (i === wm.ws) return;
    CDE.menu.closeAll();
    wm.ws = i;
    wm.windows.forEach(function (w) { w.updateVisibility(); });
    if (wm.active && !wm.active.isVisible()) { wm.active.el.classList.remove('active'); wm.active = null; }
    layoutIcons();
    focusNext();
    CDE.emit('workspace', i);
  };
  wm.inWs = inWs;

  /* ---------- Misc functions (root menu) ---------- */
  wm.shuffle = function (dir) {
    var vis = wm.windows.filter(function (w) { return w.isVisible(); });
    if (vis.length < 2) return;
    vis.sort(function (a, b) { return (+a.el.style.zIndex || 0) - (+b.el.style.zIndex || 0); });
    if (dir > 0) { vis[0].focus(); } // bottom to top
    else { var top = vis[vis.length - 1]; top.lower(); vis[vis.length - 2].focus(true); }
  };
  wm.refresh = function () {
    var f = el('div', { className: 'flash' });
    document.getElementById('overlay').appendChild(f);
    setTimeout(function () { f.remove(); }, 120);
  };
  wm.closeAll = function () { wm.windows.slice().forEach(function (w) { w.close(true); }); wm.cascade = 0; };
  wm.find = function (pred) { return wm.windows.filter(pred); };
  wm.sessionState = function () {
    return wm.windows.filter(function (w) { return w.app && !w.parent && w.opts.restorable !== false; }).map(function (w) {
      var g = w.maximized && w.prevGeom ? w.prevGeom : [w.x, w.y, w.w, w.h];
      return { app: w.app, args: w.args, x: g[0], y: g[1], w: g[2], h: g[3], ws: w.ws, min: w.minimized, max: w.maximized };
    });
  };
  wm.create = function (opts) { return new Win(opts); };

  CDE.on('screen-resize', function () {
    wm.windows.forEach(function (w) {
      if (w.maximized) { var A = screenArea(); w.setGeom(0, 0, A.w, A.h); }
      else w.setGeom(w.x, w.y, w.w, w.h);
    });
    layoutIcons();
  });

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    var w = wm.active;
    if (!w || CDE.menu.isOpen() || !document.getElementById('desktop') || document.getElementById('desktop').hidden) return;
    if (CDE.session && CDE.session.locked) return;
    if (e.altKey && !e.ctrlKey) {
      var k = e.key;
      if (k === 'F4') { e.preventDefault(); w.close(); return; }
      if (k === 'F9') { e.preventDefault(); if (!w.opts.dialog) w.minimize(); return; }
      if (k === 'F10') { e.preventDefault(); if (w.resizable) w.toggleMaximize(); return; }
      if (k === 'F5') { e.preventDefault(); w.restore(); return; }
      if (k === 'F3') { e.preventDefault(); w.lower(); focusNext(); return; }
      if (k === 'F7') { e.preventDefault(); followPointer(w, 'move'); return; }
      if (k === 'F8') { e.preventDefault(); if (w.resizable) followPointer(w, 'size'); return; }
      if (k === ' ') { e.preventDefault(); CDE.menu.popup(windowMenu(w), w.x + 6, w.y + 29); return; }
      if (w.menubar && e.code && /^Key[A-Z]$/.test(e.code)) {
        if (w.menubar.openByKey(e.code.slice(3).toLowerCase())) { e.preventDefault(); return; }
      }
    }
    if (e.key === 'F10' && !e.altKey && w.menubar) { e.preventDefault(); w.menubar.openFirst(); return; }
    if (e.key === 'F1' && !e.altKey) { e.preventDefault(); CDE.launch('help', { topic: (w.opts.helpTopic || 'intro') }); return; }
    if (w.onKey) { if (w.onKey(e) === true) e.preventDefault(); }
  });
})(window.CDE);
