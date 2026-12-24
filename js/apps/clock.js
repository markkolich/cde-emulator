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

/* xclock, xeyes, xload */
(function (CDE) {
  'use strict';
  var el = CDE.el;
  var NS = 'http://www.w3.org/2000/svg';

  CDE.registerApp('clock', {
    launch: function (opts) {
      opts = opts || {};
      var face = el('div', { className: 'clock-face' });
      var digital = false;
      function draw() {
        var d = new Date();
        if (digital) {
          face.innerHTML = '<div style="font-family:var(--mono);font-size:15px;font-weight:bold;padding:6px">' + CDE.esc(CDE.unixDate(d).slice(0, 19)) + '</div>';
          return;
        }
        var s = d.getSeconds(), m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
        var ticks = '';
        for (var i = 0; i < 60; i++) {
          var a = i * 6 * Math.PI / 180, big = i % 5 === 0;
          var r1 = big ? 86 : 92;
          ticks += '<line x1="' + (100 + Math.sin(a) * r1).toFixed(1) + '" y1="' + (100 - Math.cos(a) * r1).toFixed(1) + '" x2="' + (100 + Math.sin(a) * 96).toFixed(1) + '" y2="' + (100 - Math.cos(a) * 96).toFixed(1) + '" stroke="var(--fg)" stroke-width="' + (big ? 4 : 1.5) + '"/>';
        }
        function hand(ang, len, w, back) {
          var a = ang * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), px = -y, py = x;
          return '<polygon points="' + (100 - x * back + px * w).toFixed(1) + ',' + (100 - y * back + py * w).toFixed(1) + ' ' + (100 + x * len).toFixed(1) + ',' + (100 + y * len).toFixed(1) + ' ' + (100 - x * back - px * w).toFixed(1) + ',' + (100 - y * back - py * w).toFixed(1) + '" fill="var(--fg)"/>';
        }
        face.innerHTML = '<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">' + ticks +
          hand(h * 30, 52, 7, 12) + hand(m * 6, 80, 5, 12) +
          '<line x1="100" y1="100" x2="' + (100 + Math.sin(s * 6 * Math.PI / 180) * 84).toFixed(1) + '" y2="' + (100 - Math.cos(s * 6 * Math.PI / 180) * 84).toFixed(1) + '" stroke="var(--fg)" stroke-width="1"/></svg>';
      }
      draw();
      var t = setInterval(draw, 1000);
      face.addEventListener('dblclick', function () { digital = !digital; draw(); });
      return CDE.wm.create({
        title: 'xclock', icon: 'clock', app: 'clock', content: face, width: opts.w || 200, height: opts.h || 220,
        x: opts.x != null ? opts.x : CDE.screenSize().w - 230, y: opts.y != null ? opts.y : 20, workspaces: opts.ws, minimized: opts.min,
        minWidth: 90, minHeight: 90,
        onClose: function () { clearInterval(t); }
      });
    }
  });

  CDE.registerApp('xeyes', {
    launch: function (opts) {
      opts = opts || {};
      var box = el('div', { className: 'eyes' });
      box.innerHTML = '<svg viewBox="0 0 200 140" preserveAspectRatio="none"><ellipse cx="50" cy="70" rx="44" ry="64" fill="var(--txt-bg)" stroke="var(--fg)" stroke-width="9"/><ellipse cx="150" cy="70" rx="44" ry="64" fill="var(--txt-bg)" stroke="var(--fg)" stroke-width="9"/><ellipse class="p1" cx="50" cy="70" rx="11" ry="14" fill="var(--fg)"/><ellipse class="p2" cx="150" cy="70" rx="11" ry="14" fill="var(--fg)"/></svg>';
      var svg = box.firstChild, p1 = svg.querySelector('.p1'), p2 = svg.querySelector('.p2');
      function look(e) {
        var r = svg.getBoundingClientRect();
        if (!r.width) return;
        [[p1, 50], [p2, 150]].forEach(function (pp) {
          var cx = r.left + pp[1] / 200 * r.width, cy = r.top + 70 / 140 * r.height;
          var dx = e.clientX - cx, dy = e.clientY - cy;
          var sx = r.width / 200, sy = r.height / 140;
          var ang = Math.atan2(dy / sy, dx / sx);
          var dist = Math.min(1, Math.hypot(dx / sx, dy / sy) / 30);
          pp[0].setAttribute('cx', (pp[1] + Math.cos(ang) * 24 * dist).toFixed(1));
          pp[0].setAttribute('cy', (70 + Math.sin(ang) * 42 * dist).toFixed(1));
        });
      }
      document.addEventListener('pointermove', look);
      return CDE.wm.create({
        title: 'xeyes', icon: 'xeyes', app: 'xeyes', content: box, width: opts.w || 190, height: opts.h || 150,
        x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 80, minHeight: 70,
        onClose: function () { document.removeEventListener('pointermove', look); }
      });
    }
  });

  CDE.registerApp('xload', {
    launch: function (opts) {
      opts = opts || {};
      var cv = el('canvas', { style: { width: '100%', height: '100%', display: 'block' } });
      var wrap = el('div', { style: { flex: '1', position: 'relative', background: 'var(--txt-bg)' } }, cv,
        el('div', { text: CDE.HOST, style: { position: 'absolute', left: '4px', top: '2px', fontSize: '11px', color: 'var(--txt-fg)' } }));
      var hist = [], load = 0.08;
      function draw() {
        load = Math.max(0.01, Math.min(3, load + (Math.random() - 0.5) * 0.12 + (CDE.screenEl().classList.contains('busy') ? 0.35 : 0) - (load > 0.6 ? 0.05 : 0)));
        hist.push(load);
        var w = cv.width = wrap.clientWidth, h = cv.height = wrap.clientHeight;
        if (hist.length > w) hist.splice(0, hist.length - w);
        var ctx = cv.getContext('2d');
        var styles = getComputedStyle(wrap);
        var fg = styles.getPropertyValue('--txt-fg').trim() || '#000';
        var scaleMax = Math.max(1, Math.ceil(Math.max.apply(null, hist)));
        ctx.fillStyle = fg;
        for (var i = 0; i < hist.length; i++) {
          var v = hist[i] / scaleMax * (h - 2);
          ctx.fillRect(w - hist.length + i, h - v, 1, v);
        }
        ctx.strokeStyle = fg;
        for (var k = 1; k < scaleMax; k++) { var y = Math.round(h - k / scaleMax * h) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      }
      var t = setInterval(draw, 1000);
      var win = CDE.wm.create({
        title: 'xload', icon: 'perf', app: 'xload', content: wrap, width: opts.w || 220, height: opts.h || 140,
        x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 80, minHeight: 60,
        onClose: function () { clearInterval(t); }
      });
      for (var i = 0; i < 60; i++) { load = Math.max(0.02, load + (Math.random() - 0.5) * 0.1); hist.push(load); }
      draw();
      return win;
    }
  });
})(window.CDE);
