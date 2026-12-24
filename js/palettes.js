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

/* Color palettes (dtstyle) and backdrop generation */
(function (CDE) {
  'use strict';

  /* The 41 palettes shipped with CDE (cde/programs/palettes/*.dp), loaded from js/cde-data.js.
     A .dp file holds 8 color sets; dtwm, dtsession and the Front Panel use them as:
       1 active window frame       5 main windows and dialogs, workspace 2
       2 inactive window frame     6 menu bars, workspace 3
       3 workspace 1               7 workspace 4
       4 text and list areas       8 Front Panel
     (workspace map { 3, 5, 6, 7 } from DefaultWsColorSetId() in dtwm/WmResource.c) */
  CDE.PALETTES = {};
  Object.keys(CDE.CDE_PALETTES || {}).forEach(function (name) {
    var c = CDE.CDE_PALETTES[name];
    CDE.PALETTES[name] = {
      sets: c, active: c[0], inactive: c[1], text: c[3], main: c[4], menu: c[5], panel: c[7],
      view: c[4], help: '#ffffff', ws: [c[2], c[4], c[5], c[6]]
    };
  });
  if (!CDE.PALETTES.Default) CDE.PALETTES.Default = { sets: [], active: '#eda870', inactive: '#999999', text: '#686f82', main: '#c6b2a8', menu: '#4992a7', panel: '#93abbf', view: '#c6b2a8', help: '#ffffff', ws: ['#8998aa', '#c6b2a8', '#4992a7', '#b7878d'] };

  CDE.wsColors = [];

  function setVars(prefix, s) {
    var st = document.documentElement.style;
    st.setProperty('--' + prefix + '-bg', s.bg);
    st.setProperty('--' + prefix + '-top', s.top);
    st.setProperty('--' + prefix + '-bot', s.bot);
    st.setProperty('--' + prefix + '-fg', s.fg);
    st.setProperty('--' + prefix + '-sel', s.sel);
  }

  CDE.applyPalette = function (name) {
    if (!CDE.PALETTES[name]) name = CDE.PALETTES.Broica ? 'Broica' : 'Default';
    var p = CDE.PALETTES[name];
    var sh = function (c) { return CDE.color.shades(c); };
    setVars('act', sh(p.active, 'active'));
    setVars('ina', sh(p.inactive, 'inactive'));
    setVars('pnl', sh(p.panel, 'panel'));
    setVars('txt', sh(p.text, 'text'));
    setVars('mb', sh(p.menu || p.main, p.menu ? 'menu' : 'main'));
    setVars('view', sh(p.view || p.text, p.view ? 'view' : 'text'));
    setVars('help', sh(p.help || p.text, p.help ? 'help' : 'text'));
    var m = sh(p.main, 'main'), st = document.documentElement.style;
    st.setProperty('--bg', m.bg); st.setProperty('--top', m.top); st.setProperty('--bot', m.bot);
    st.setProperty('--fg', m.fg); st.setProperty('--sel', m.sel);
    CDE.wsColors = p.ws.map(function (c) { return sh(c, 'ws'); });
    CDE.currentPalette = name;
    CDE.emit('palette', name);
  };

  CDE.applyFontSize = function (n) {
    var px = [10, 11, 11.5, 12, 13, 14, 15][CDE.clamp(n, 1, 7) - 1];
    document.documentElement.style.setProperty('--fs', px + 'px');
  };

  /* ---------- Backdrops ----------
     The real CDE backdrops (cde/programs/backdrops), loaded from js/cde-data.js and drawn the way
     dtwm draws them (WmBackdrop.c / WmResource.c):
       .bm bitmaps: 1 bits in the workspace color set's background, 0 bits in its bottom shadow
       .pm pixmaps: the symbolic colors background, foreground, topShadowColor, bottomShadowColor
                    and selectColor come from the workspace color set; every other color is fixed
       NoBackdrop:  plain bottom-shadow color */
  var DATA = CDE.CDE_BACKDROPS || {};
  CDE.BACKDROPS = Object.keys(DATA).filter(function (n) { return n !== 'Background' && n !== 'Foreground'; });

  var cache = {};
  function render(name, set) {
    var b = DATA[name], cv = document.createElement('canvas');
    cv.width = b.w; cv.height = b.h;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(b.w, b.h), px = img.data, i, x, y, k;
    var dyn = { bg: set.bg, fg: set.fg, ts: set.top, bs: set.bot, sel: set.sel };
    function rgba(h) { var c = CDE.color.rgb(h); return [c[0], c[1], c[2], 255]; }
    if (b.t === 'bm') {
      var on = rgba(set.bg), off = rgba(set.bot), stride = Math.ceil(b.w / 8);
      for (y = 0; y < b.h; y++) for (x = 0; x < b.w; x++) {
        var byte = parseInt(b.d.substr((y * stride + (x >> 3)) * 2, 2), 16);
        var c = (byte >> (x & 7)) & 1 ? on : off;          /* XBM: least significant bit first */
        k = (y * b.w + x) * 4; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = 255;
      }
    } else {
      var lut = {};
      Object.keys(b.c).forEach(function (ch) {
        var v = b.c[ch];
        lut[ch] = rgba(v === 'none' ? set.bg : (dyn[v] || v));
      });
      for (i = 0; i < b.d.length; i++) {
        var col = lut[b.d[i]] || lut[Object.keys(lut)[0]];
        k = i * 4; px[k] = col[0]; px[k + 1] = col[1]; px[k + 2] = col[2]; px[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }
  CDE.backdropCss = function (name, base) {
    var set = CDE.color.shades(base), b = DATA[name];
    if (name === 'Foreground') return { backgroundColor: set.bg, backgroundImage: 'none' };
    if (!b || b.t === 'none' || name === 'Background') return { backgroundColor: set.bot, backgroundImage: 'none' };
    var key = name + base;
    if (!cache[key]) cache[key] = render(name, set);
    return { backgroundColor: set.bot, backgroundImage: 'url(' + cache[key] + ')', backgroundSize: b.w + 'px ' + b.h + 'px' };
  };
  CDE.applyBackdrop = function (elm, name, base) {
    var css = CDE.backdropCss(name, base);
    elm.style.backgroundColor = css.backgroundColor;
    elm.style.backgroundImage = css.backgroundImage;
    elm.style.backgroundSize = css.backgroundSize || 'auto';
    elm.style.imageRendering = 'pixelated';
  };
})(window.CDE);
