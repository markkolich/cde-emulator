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

/* Core utilities and global namespace for the CDE emulator */
window.CDE = window.CDE || {};
(function (CDE) {
  'use strict';

  CDE.HOST = 'c200';
  CDE.DOMAIN = 'c200.localdomain';
  CDE.OSREL = 'B.11.11';
  CDE.MODEL = '9000/780/C200';
  CDE.bootTime = Date.now();
  CDE.user = null;

  /* ---------- DOM helpers ---------- */
  CDE.el = function (tag, props) {
    var e = document.createElement(tag);
    var kids = Array.prototype.slice.call(arguments, 2);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v == null) return;
        if (k === 'class' || k === 'className') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
        else if (k === 'on') Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
        else if (k in e && typeof v !== 'string') e[k] = v;
        else e.setAttribute(k, v);
      });
    }
    kids.forEach(function (c) { append(e, c); });
    return e;
  };
  function append(e, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(e, x); }); return; }
    e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  CDE.h = function (html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  CDE.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  /* "&File" -> F underlined, returns {html, key} */
  CDE.mnemonic = function (label) {
    var i = label.indexOf('&');
    if (i < 0) return { html: CDE.esc(label), key: null, text: label };
    var ch = label.charAt(i + 1);
    return {
      html: CDE.esc(label.slice(0, i)) + '<u class="mn">' + CDE.esc(ch) + '</u>' + CDE.esc(label.slice(i + 2)),
      key: ch.toLowerCase(),
      text: label.replace('&', '')
    };
  };

  /* ---------- Storage ---------- */
  var PREFIX = 'cde-c200.';
  CDE.store = {
    get: function (k, def) {
      try { var v = localStorage.getItem(PREFIX + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* quota */ } },
    del: function (k) { try { localStorage.removeItem(PREFIX + k); } catch (e) {} },
    clearAll: function () {
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); });
      } catch (e) {}
    }
  };

  /* ---------- Color math (Motif style shadow calculation) ---------- */
  function rgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.replace(/(.)/g, '$1$1');
    return [parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16)];
  }
  function hex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      v = Math.max(0, Math.min(255, Math.round(v)));
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }
  function mix(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return hex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
  }
  function lum(h) { var c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  /* Port of Motif's XmCalculateColorRGB (Xm/Color.c), which dtsession uses to derive the
     top shadow, bottom shadow, select and foreground colors of every CDE color set. */
  function brightness(c) {
    var r = c[0], g = c[1], b = c[2];
    var intensity = (r + g + b) / 3, luminosity = 0.30 * r + 0.59 * g + 0.11 * b;
    return (intensity * 75 + luminosity * 25) / 100 / 255;          /* XmINTENSITY_FACTOR 75, XmLUMINOSITY_FACTOR 25 */
  }
  function shades(bg) {
    var c = rgb(bg), B = brightness(c);
    var up = function (f) { return hex(c[0] + f * (255 - c[0]), c[1] + f * (255 - c[1]), c[2] + f * (255 - c[2])); };
    var down = function (f) { return hex(c[0] * (1 - f), c[1] * (1 - f), c[2] * (1 - f)); };
    var top, bot, sel;
    if (B < 0.20) {                 /* XmDEFAULT_DARK_THRESHOLD */
      sel = up(0.15); bot = up(0.30); top = up(0.50);
    } else if (B > 0.93) {          /* XmDEFAULT_LIGHT_THRESHOLD */
      sel = down(0.15); bot = down(0.45); top = down(0.20);
    } else {
      sel = down(0.15); bot = down(0.60 - 0.20 * B); top = up(0.50 + 0.10 * B);
    }
    return { bg: hex(c[0], c[1], c[2]), top: top, bot: bot, sel: sel, fg: B > 0.70 ? '#000000' : '#ffffff' };   /* XmDEFAULT_FOREGROUND_THRESHOLD */
  }
  CDE.color = { rgb: rgb, hex: hex, mix: mix, lum: lum, shades: shades };

  /* ---------- Settings ---------- */
  var DEFAULTS = {
    palette: 'Broica',
    backdrops: ['Toronto', 'Concave', 'Pebbles', 'Crochet'],
    fontSize: 4,
    focus: 'click',
    raiseOnFocus: true,
    showContents: false,
    displayMode: 'fit',
    crt: false,
    saver: { enabled: true, timeout: 10, mode: 'Qix', lock: false, lockTimeout: 30 },
    beep: { volume: 50, tone: 1000, duration: 100 },
    keyclick: 0,
    autoRepeat: true,
    dblclick: 400,
    leftHanded: false,
    logoutConfirm: true,
    resumeSession: true,
    wsNames: ['One', 'Two', 'Three', 'Four']
  };
  CDE.settings = (function () {
    var s = CDE.store.get('settings', {});
    var out = JSON.parse(JSON.stringify(DEFAULTS));
    Object.keys(s).forEach(function (k) {
      if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) Object.assign(out[k], s[k]);
      else out[k] = s[k];
    });
    return out;
  })();
  CDE.saveSettings = function () { CDE.store.set('settings', CDE.settings); };
  CDE.DEFAULT_SETTINGS = DEFAULTS;

  /* ---------- Events ---------- */
  var handlers = {};
  CDE.on = function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); };
  CDE.off = function (ev, fn) { if (handlers[ev]) handlers[ev] = handlers[ev].filter(function (f) { return f !== fn; }); };
  CDE.emit = function (ev, data) { (handlers[ev] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); };

  /* ---------- Audio (XBell) ---------- */
  var actx = null;
  CDE.beep = function (opts) {
    var b = Object.assign({}, CDE.settings.beep, opts || {});
    if (!b.volume) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'square';
      o.frequency.value = b.tone;
      g.gain.value = (b.volume / 100) * 0.12;
      o.connect(g); g.connect(actx.destination);
      o.start();
      o.stop(actx.currentTime + b.duration / 1000);
    } catch (e) { /* audio unavailable */ }
  };
  CDE.click = function () {
    if (!CDE.settings.keyclick) return;
    CDE.beep({ volume: CDE.settings.keyclick / 2, tone: 3000, duration: 4 });
  };

  /* ---------- Screen geometry / scaling ---------- */
  CDE.scale = 1;
  CDE.screenEl = function () { return document.getElementById('screen'); };
  CDE.layoutScreen = function () {
    var scr = CDE.screenEl();
    var W = window.innerWidth, H = window.innerHeight;
    if (CDE.settings.displayMode === 'native') {
      var s = Math.min(W / 1280, H / 1024);
      CDE.scale = s;
      scr.style.width = '1280px';
      scr.style.height = '1024px';
      scr.style.left = Math.round((W - 1280 * s) / 2) + 'px';
      scr.style.top = Math.round((H - 1024 * s) / 2) + 'px';
      scr.style.transform = 'scale(' + s + ')';
    } else {
      CDE.scale = 1;
      scr.style.width = W + 'px';
      scr.style.height = H + 'px';
      scr.style.left = '0px';
      scr.style.top = '0px';
      scr.style.transform = 'none';
    }
    CDE.emit('screen-resize', CDE.screenSize());
  };
  CDE.screenSize = function () {
    var scr = CDE.screenEl();
    return { w: scr.offsetWidth, h: scr.offsetHeight };
  };
  CDE.toLocal = function (cx, cy) {
    var r = CDE.screenEl().getBoundingClientRect();
    return { x: (cx - r.left) / CDE.scale, y: (cy - r.top) / CDE.scale };
  };
  CDE.rectLocal = function (elm) {
    var r = elm.getBoundingClientRect();
    var p = CDE.toLocal(r.left, r.top);
    return { x: p.x, y: p.y, w: r.width / CDE.scale, h: r.height / CDE.scale, right: p.x + r.width / CDE.scale, bottom: p.y + r.height / CDE.scale };
  };

  /* Track a pointer drag. cb.move(dx, dy, ev), cb.up(dx, dy, ev); deltas are in screen-local px */
  CDE.track = function (ev, cb) {
    var sx = ev.clientX, sy = ev.clientY;
    function mv(e) { if (cb.move) cb.move((e.clientX - sx) / CDE.scale, (e.clientY - sy) / CDE.scale, e); }
    function up(e) {
      window.removeEventListener('pointermove', mv, true);
      window.removeEventListener('pointerup', up, true);
      if (cb.up) cb.up((e.clientX - sx) / CDE.scale, (e.clientY - sy) / CDE.scale, e);
    }
    window.addEventListener('pointermove', mv, true);
    window.addEventListener('pointerup', up, true);
  };

  /* ---------- Misc ---------- */
  CDE.wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  CDE.pad = function (n, w, ch) { n = String(n); while (n.length < (w || 2)) n = (ch || '0') + n; return n; };
  CDE.MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  CDE.MON = CDE.MONTHS.map(function (m) { return m.slice(0, 3); });
  CDE.DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  CDE.DAY = CDE.DAYS.map(function (d) { return d.slice(0, 3); });
  /* "Wed Dec 23 14:02:11 EST 2026" like date(1) */
  CDE.unixDate = function (d) {
    d = d || new Date();
    var tz = (function () {
      try { var m = d.toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' '); return m[m.length - 1]; } catch (e) { return 'GMT'; }
    })();
    return CDE.DAY[d.getDay()] + ' ' + CDE.MON[d.getMonth()] + ' ' + CDE.pad(d.getDate(), 2, ' ') + ' ' +
      CDE.pad(d.getHours()) + ':' + CDE.pad(d.getMinutes()) + ':' + CDE.pad(d.getSeconds()) + ' ' + tz + ' ' + d.getFullYear();
  };
  CDE.lsDate = function (t) {
    var d = new Date(t), now = new Date();
    var recent = Math.abs(now - d) < 180 * 86400000;
    return CDE.MON[d.getMonth()] + ' ' + CDE.pad(d.getDate(), 2, ' ') + ' ' +
      (recent ? CDE.pad(d.getHours()) + ':' + CDE.pad(d.getMinutes()) : ' ' + d.getFullYear());
  };
  CDE.uid = (function () { var n = 0; return function (p) { return (p || 'id') + (++n); }; })();
  CDE.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* Busy feedback: hourglass cursor + front panel busy light */
  var busyT = null;
  CDE.busy = function (ms) {
    var scr = CDE.screenEl();
    scr.classList.add('busy');
    CDE.emit('busy', true);
    clearTimeout(busyT);
    busyT = setTimeout(function () { scr.classList.remove('busy'); CDE.emit('busy', false); }, ms || 900);
  };

  /* Tooltips (the front panel shows them on hover in CDE 1.x as "help on item") */
  var tipT = null, tipEl = null;
  CDE.tooltip = function (target, text) {
    target.addEventListener('pointerenter', function () {
      clearTimeout(tipT);
      tipT = setTimeout(function () {
        var r = CDE.rectLocal(target);
        tipEl = CDE.el('div', { className: 'tooltip', text: typeof text === 'function' ? text() : text });
        document.getElementById('overlay').appendChild(tipEl);
        var tw = tipEl.offsetWidth;
        var x = CDE.clamp(r.x + r.w / 2 - tw / 2, 2, CDE.screenSize().w - tw - 2);
        var y = r.y - 22;
        if (y < 2) y = r.bottom + 4;
        tipEl.style.left = x + 'px';
        tipEl.style.top = y + 'px';
      }, 700);
    });
    function hide() { clearTimeout(tipT); if (tipEl) { tipEl.remove(); tipEl = null; } }
    target.addEventListener('pointerleave', hide);
    target.addEventListener('pointerdown', hide);
  };
})(window.CDE);

/* ---------- Application registry & launcher (dtaction) ---------- */
(function (CDE) {
  'use strict';
  CDE.apps = {};
  CDE.registerApp = function (name, def) { CDE.apps[name] = def; };
  CDE.launch = function (name, opts) {
    opts = opts || {};
    if (!name) return null;
    if (name.indexOf(':') > 0) { var parts = name.split(':'); name = parts[0]; opts.topic = parts[1]; }
    var dt = document.getElementById('desktop');
    if (!dt || dt.hidden) return null; // e.g. from the console login: there is no X display
    if (name === 'lock') { CDE.session.lock(); return null; }
    if (name === 'logout') { CDE.session.logout(); return null; }
    var app = CDE.apps[name];
    if (!app) {
      CDE.dialog.message({ type: 'error', title: 'Action Error', message: 'The action "' + name + '" is not available\non this workstation.\n\nCheck the action database or contact\nyour system administrator.' });
      return null;
    }
    if (app.single) {
      var existing = CDE.wm.windows.filter(function (w) { return w.app === name && !w.parent; })[0];
      if (existing) {
        if (!CDE.wm.inWs(existing, CDE.wm.ws)) existing.setWorkspaces(existing.ws === 'all' ? 'all' : existing.ws.concat([CDE.wm.ws]));
        existing.restore(); existing.focus();
        if (app.reuse) app.reuse(existing, opts);
        return existing;
      }
    }
    CDE.busy(app.busy || 700);
    try { return app.launch(opts); } catch (e) { console.error(e); return null; }
  };
})(window.CDE);
