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

/* dtstyle - Style Manager */
(function (CDE) {
  'use strict';
  var el = CDE.el, S = function () { return CDE.settings; };
  var open = {};

  function scale(label, min, max, val, onInput, unit) {
    var v = el('span', { text: val + (unit || ''), style: { width: '50px', textAlign: 'right', flex: 'none' } });
    var r = el('input', { type: 'range', className: 'scale', min: min, max: max, value: val });
    r.addEventListener('input', function () { v.textContent = r.value + (unit || ''); if (onInput) onInput(+r.value); });
    r.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var row = el('div', { className: 'sm-row' }, el('label', { text: label }), r, v);
    row.input = r;
    return row;
  }

  function dialog(key, title, icon, content, buttons) {
    if (open[key] && !open[key].closed) { open[key].restore(); open[key].focus(); return open[key]; }
    var row = el('div', { className: 'btnrow' });
    var w;
    buttons.forEach(function (b, i) {
      row.appendChild(CDE.button(b[0], function () { var r = b[1] && b[1](); if (r !== false && b[2]) w.close(true); }, { dflt: i === 0 }));
    });
    var m = open.main && !open.main.closed && !open.main.minimized ? open.main : null;
    w = CDE.wm.create({
      title: 'Style Manager - ' + title, icon: icon, dialog: true, autoSize: true, parent: open.main,
      x: m ? m.x : null, y: m ? m.y + m.h + 6 : null,
      content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, el('div', { className: 'pad' }, content), el('div', { className: 'sep', style: { margin: 0 } }), row),
      onClose: function () { if (w._cancel) w._cancel(); }
    });
    open[key] = w;
    return w;
  }
  function help(topic) { return ['Help', function () { CDE.launch('help', { topic: topic || 'style' }); return false; }, false]; }

  /* ---------- Color ---------- */
  function colorDialog() {
    var orig = S().palette;
    var names = Object.keys(CDE.PALETTES);
    var sw = el('div', { className: 'sm-swatches' });
    function swatches(n) {
      var p = CDE.PALETTES[n];
      sw.innerHTML = '';
      (p.sets && p.sets.length === 8 ? p.sets : [p.active, p.inactive, p.ws[0], p.text, p.main, p.menu, p.ws[3], p.panel]).forEach(function (c, i) {
        var d = el('div', { style: { background: c } });
        d.title = (i + 1) + ': ' + ['Active window frame', 'Inactive window frame', 'Workspace 1', 'Text and list areas', 'Main windows, workspace 2', 'Menu bars, workspace 3', 'Workspace 4', 'Front Panel'][i];
        sw.appendChild(d);
      });
    }
    var list = CDE.list(names, { onSelect: function (n) { swatches(n); CDE.applyPalette(n); CDE.session.applyBackdrops(); } });
    list.style.width = '150px'; list.style.height = '220px';
    var content = el('div', { className: 'row', style: { alignItems: 'flex-start', gap: '16px' } },
      el('div', { className: 'col' }, el('label', { text: 'Palettes' }), list,
        el('div', { className: 'row' }, CDE.button('Add...', function () { CDE.dialog.message({ title: 'Style Manager - Add Palette', message: 'Palette editing is not available.\nChoose one of the installed palettes.', parent: w }); }, { small: true }),
          CDE.button('Delete...', function () { CDE.dialog.message({ type: 'warning', title: 'Style Manager - Delete Palette', message: 'System palettes cannot be deleted.', parent: w }); }, { small: true }))),
      el('div', { className: 'col' }, el('label', { text: 'Color sets' }), sw,
        el('div', { style: { marginTop: '10px' } }, CDE.button('Modify...', function () { CDE.dialog.message({ title: 'Style Manager - Modify', message: 'Use the palettes list to choose colors.\nThe color mixer is not available in\nthis emulator.', parent: w }); }, { small: true }),
          ' ', CDE.button('Number Of Colors...', function () { CDE.dialog.message({ title: 'Style Manager - Number of Colors', message: 'Number of colors to use: Most Colors (8)\nVISUALIZE-fx4: 24 planes', parent: w }); }, { small: true }))));
    var w = dialog('color', 'Color', 'color', content, [
      ['OK', function () { S().palette = CDE.currentPalette; CDE.saveSettings(); w._cancel = null; }, true],
      ['Cancel', function () { CDE.applyPalette(orig); CDE.session.applyBackdrops(); w._cancel = null; }, true],
      help('style-color')]);
    w._cancel = function () { CDE.applyPalette(orig); CDE.session.applyBackdrops(); };
    list.select(names.indexOf(orig), true);
    swatches(orig);
  }

  /* ---------- Font ---------- */
  function fontDialog() {
    var orig = S().fontSize, cur = orig;
    var prev = el('div', { className: 'sunken', style: { padding: '10px', width: '280px', height: '120px', background: 'var(--txt-bg)', color: 'var(--txt-fg)', overflow: 'hidden' } });
    function upd(n) {
      var px = [10, 11, 11.5, 12, 13, 14, 15][n - 1];
      prev.innerHTML = '<div style="font-size:' + px + 'px"><b>System:</b> AaBbCcDdEe 0123</div><div style="font-size:' + px + 'px;font-family:var(--mono);margin-top:8px">User: AaBbCcDdEe 0123</div><div style="margin-top:8px;font-size:' + (px - 1) + 'px">The quick brown fox jumps over the lazy dog.</div>';
    }
    var list = CDE.list(['1', '2', '3', '4', '5', '6', '7'].map(function (n) { return 'Size ' + n; }), { onSelect: function (it, i) { cur = i + 1; upd(cur); } });
    list.style.width = '100px'; list.style.height = '150px';
    var content = el('div', { className: 'row', style: { alignItems: 'flex-start', gap: '14px' } },
      el('div', { className: 'col' }, el('label', { text: 'Size' }), list), el('div', { className: 'col' }, el('label', { text: 'Preview' }), prev));
    dialog('font', 'Font', 'font', content, [
      ['OK', function () { S().fontSize = cur; CDE.saveSettings(); CDE.applyFontSize(cur); }, true],
      ['Cancel', null, true],
      help('style')]);
    list.select(orig - 1, true); upd(orig);
  }

  /* ---------- Backdrop ---------- */
  function backdropDialog() {
    var ws = CDE.wm.ws;
    var orig = S().backdrops[ws];
    var prev = el('div', { className: 'bd-preview' });
    var names = CDE.BACKDROPS;
    function upd(n) { CDE.applyBackdrop(prev, n, CDE.wsColors[ws].bg); }
    var list = CDE.list(names, { onSelect: function (n) { upd(n); } });
    list.style.width = '150px'; list.style.height = '200px';
    var content = el('div', { className: 'col' },
      el('div', { text: 'Workspace: ' + S().wsNames[ws], className: 'lbl-b' }),
      el('div', { className: 'row', style: { alignItems: 'flex-start', gap: '14px' } }, list, prev));
    function apply() { var n = list.selected() || orig; S().backdrops[ws] = n; CDE.saveSettings(); CDE.session.applyBackdrops(); }
    dialog('backdrop', 'Backdrop', 'backdrop', content, [
      ['OK', apply, true], ['Apply', function () { apply(); return false; }, false], ['Cancel', null, true], help('style')]);
    list.select(Math.max(0, names.indexOf(orig)), true); upd(orig);
  }

  /* ---------- Keyboard ---------- */
  function keyboardDialog() {
    var kc = S().keyclick, ar = S().autoRepeat;
    var t = CDE.toggle('Auto Repeat', ar, function (v) { ar = v; });
    var content = el('div', { style: { width: '340px' } }, scale('Click Volume', 0, 100, kc, function (v) { kc = v; }, '%'), t);
    dialog('keyboard', 'Keyboard', 'keyboard', content, [
      ['OK', function () { S().keyclick = kc; S().autoRepeat = ar; CDE.saveSettings(); }, true],
      ['Cancel', null, true], ['Defaults', function () { kc = 0; ar = true; t.input.checked = true; content.querySelector('input[type=range]').value = 0; return false; }, false], help('style')]);
  }

  /* ---------- Mouse ---------- */
  function mouseDialog() {
    var dbl = S().dblclick, left = S().leftHanded;
    var test = el('div', { className: 'raised2', style: { width: '56px', height: '56px', display: 'flex', alignItems: 'center', justifyContent: 'center' }, html: CDE.iconSvg('mouse', 40) });
    var lastT = 0, on = false;
    test.addEventListener('pointerdown', function () {
      var now = Date.now();
      if (now - lastT < dbl) { on = !on; test.innerHTML = CDE.iconSvg(on ? 'xeyes' : 'mouse', 40); CDE.beep({ duration: 30 }); lastT = 0; } else lastT = now;
    });
    var content = el('div', { style: { width: '400px' } },
      el('div', { className: 'sm-row' }, el('label', { text: 'Handedness:' }), CDE.toggle('Right', !left, function (v) { if (v) left = false; }, 'hand'), CDE.toggle('Left', left, function (v) { if (v) left = true; }, 'hand')),
      el('div', { className: 'sm-row' }, el('label', { text: 'Button 2:' }), CDE.toggle('Transfer', true, null, 'b2'), CDE.toggle('Adjust', false, null, 'b2')),
      el('div', { className: 'row', style: { alignItems: 'center' } }, el('div', { style: { flex: '1' } }, scale('Double-Click (ms)', 100, 1000, dbl, function (v) { dbl = v; })), test),
      el('div', { style: { fontSize: '11px', margin: '0 0 6px 150px' } }, 'Double-click the mouse icon to test.'),
      scale('Acceleration', 1, 10, 2, null), scale('Threshold', 0, 20, 4, null));
    dialog('mouse', 'Mouse', 'mouse', content, [
      ['OK', function () { S().dblclick = dbl; S().leftHanded = left; CDE.saveSettings(); }, true], ['Cancel', null, true], help('style')]);
  }

  /* ---------- Beep ---------- */
  function beepDialog() {
    var b = Object.assign({}, S().beep);
    var content = el('div', { style: { width: '360px' } },
      scale('Volume', 0, 100, b.volume, function (v) { b.volume = v; }, '%'),
      scale('Tone (Hz)', 82, 9000, b.tone, function (v) { b.tone = v; }),
      scale('Duration (ms)', 10, 2500, b.duration, function (v) { b.duration = v; }),
      el('div', { style: { marginTop: '6px' } }, CDE.button('Test', function () { CDE.beep(b); }, { small: true })));
    dialog('beep', 'Beep', 'beep', content, [
      ['OK', function () { S().beep = b; CDE.saveSettings(); }, true], ['Cancel', null, true],
      ['Defaults', function () { b = { volume: 50, tone: 1000, duration: 100 }; var r = content.querySelectorAll('input[type=range]'); r[0].value = 50; r[1].value = 1000; r[2].value = 100; return false; }, false], help('style')]);
  }

  /* ---------- Screen ---------- */
  function screenDialog() {
    var sv = Object.assign({}, S().saver), disp = S().displayMode, crt = S().crt;
    var savers = CDE.el('div');
    var list = CDE.list(['Qix', 'Swarm', 'Starfield', 'Blank'], { onSelect: function (n) { sv.mode = n; } });
    list.style.height = '84px'; list.style.width = '140px';
    var content = el('div', { style: { width: '430px' } },
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Screen Saver' }),
        el('div', { className: 'sm-row' }, el('label', { text: 'Screen Saver:' }), CDE.toggle('On', sv.enabled, function (v) { if (v) sv.enabled = true; }, 'svon'), CDE.toggle('Off', !sv.enabled, function (v) { if (v) sv.enabled = false; }, 'svon')),
        scale('Start Saver (min)', 1, 60, sv.timeout, function (v) { sv.timeout = v; }),
        el('div', { className: 'row', style: { alignItems: 'flex-start' } }, el('label', { text: 'Screen Savers:', style: { width: '150px' } }), list,
          el('div', { style: { marginLeft: '10px' } }, CDE.button('Preview', function () { CDE.session.saver(sv.mode, true); }, { small: true })))),
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Screen Lock' }),
        el('div', { className: 'sm-row' }, el('label', { text: 'Lock with saver:' }), CDE.toggle('On', sv.lock, function (v) { if (v) sv.lock = true; }, 'lkon'), CDE.toggle('Off', !sv.lock, function (v) { if (v) sv.lock = false; }, 'lkon'))),
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Display (emulator)' }),
        el('div', { className: 'sm-row' }, el('label', { text: 'Resolution:' }), CDE.optionMenu([{ label: 'Fit to browser window', value: 'fit' }, { label: '1280x1024 (C200 19" monitor)', value: 'native' }], disp, function (v) { disp = v; })),
        el('div', { className: 'sm-row' }, el('label', { text: 'CRT emulation:' }), CDE.toggle('Scanlines and vignette', crt, function (v) { crt = v; }))));
    dialog('screen', 'Screen', 'screen', content, [
      ['OK', function () {
        S().saver = sv; S().displayMode = disp; S().crt = crt; CDE.saveSettings();
        document.body.classList.toggle('crt', crt);
        CDE.layoutScreen();
        CDE.session.resetIdle();
      }, true], ['Cancel', null, true], help('style-screen')]);
    list.select(['Qix', 'Swarm', 'Starfield', 'Blank'].indexOf(sv.mode), true);
    void savers;
  }

  /* ---------- Window ---------- */
  function windowDialog() {
    var f = S().focus, raise = S().raiseOnFocus, show = S().showContents;
    var content = el('div', { style: { width: '380px' } },
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Window Behavior' }),
        el('div', { className: 'col', style: { gap: '2px' } },
          CDE.toggle('Point In Window To Make Active', f === 'pointer', function (v) { if (v) f = 'pointer'; }, 'focus'),
          CDE.toggle('Click In Window To Make Active', f === 'click', function (v) { if (v) f = 'click'; }, 'focus'),
          el('div', { style: { height: '6px' } }),
          CDE.toggle('Raise Window When Made Active', raise, function (v) { raise = v; }),
          CDE.toggle('Allow Primary Windows On Top', true, null),
          CDE.toggle('Show Contents During Move', show, function (v) { show = v; }))),
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'Window Icons' }),
        el('div', { className: 'col', style: { gap: '2px' } },
          CDE.toggle('Use Icon Box', false, null, 'icb'), CDE.toggle('Place On Workspace', true, null, 'icb'))));
    dialog('window', 'Window', 'window', content, [
      ['OK', function () {
        if (f !== S().focus || raise !== S().raiseOnFocus) CDE.dialog.message({ type: 'info', title: 'Style Manager - Window', message: 'The Workspace Manager will use the new\nwindow behavior immediately.\n\n(A real dtwm would restart here.)' });
        S().focus = f; S().raiseOnFocus = raise; S().showContents = show; CDE.saveSettings();
      }, true], ['Cancel', null, true], help('style')]);
  }

  /* ---------- Startup ---------- */
  function startupDialog() {
    var resume = S().resumeSession, conf = S().logoutConfirm;
    var content = el('div', { style: { width: '380px' } },
      el('div', { className: 'frame-box' }, el('span', { className: 'ftitle', text: 'At Login' }),
        el('div', { className: 'col', style: { gap: '2px' } },
          CDE.toggle('Resume current session', resume, function (v) { if (v) resume = true; }, 'login'),
          CDE.toggle('Return to Home session', !resume, function (v) { if (v) resume = false; }, 'login'),
          CDE.toggle('Ask me at Logout', false, null, 'login'))),
      el('div', { className: 'sm-row' }, el('label', { text: 'Logout Confirmation Dialog:' }), CDE.toggle('On', conf, function (v) { if (v) conf = true; }, 'lc'), CDE.toggle('Off', !conf, function (v) { if (v) conf = false; }, 'lc')),
      el('div', { style: { marginTop: '8px' } }, CDE.button('Set Home Session...', function () {
        CDE.dialog.message({ type: 'question', title: 'Style Manager - Set Home Session', message: 'This will replace your home session with\nthe current session.\n\nSet home session?', buttons: ['OK', 'Cancel'] }).then(function (b) {
          if (b === 'OK') CDE.store.set('home-session.' + CDE.user.name, CDE.wm.sessionState());
        });
      }, { small: true })));
    dialog('startup', 'Startup', 'startup', content, [
      ['OK', function () { S().resumeSession = resume; S().logoutConfirm = conf; CDE.saveSettings(); }, true], ['Cancel', null, true], help('style')]);
  }

  var TOOLS = [
    ['Color', 'color', colorDialog], ['Font', 'font', fontDialog], ['Backdrop', 'backdrop', backdropDialog],
    ['Keyboard', 'keyboard', keyboardDialog], ['Mouse', 'mouse', mouseDialog], ['Beep', 'beep', beepDialog],
    ['Screen', 'screen', screenDialog], ['Window', 'window', windowDialog], ['Startup', 'startup', startupDialog]
  ];

  CDE.registerApp('style', {
    single: true,
    reuse: function (w, opts) { if (opts && opts.panel) openPanel(opts.panel); },
    launch: function (opts) {
      opts = opts || {};
      var bar = el('div', { className: 'sm-bar' });
      TOOLS.forEach(function (t) {
        var b = el('div', { className: 'smb', html: CDE.iconSvg(t[1], 32) }, el('div', { text: t[0] }));
        b.addEventListener('click', function () { CDE.click(); t[2](); });
        bar.appendChild(b);
      });
      var w = CDE.wm.create({
        title: 'Style Manager', icon: 'style', app: 'style', helpTopic: 'style', resizable: false, autoSize: true,
        x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min,
        menubar: [
          { label: '&File', items: [{ label: 'E&xit', accel: 'Alt+F4', action: function () { w.close(); } }] },
          { label: '&Help', items: [
            { label: '&Overview', action: function () { CDE.launch('help', { topic: 'style' }); } },
            { label: '&Tasks', action: function () { CDE.launch('help', { topic: 'style' }); } },
            '-',
            { label: '&About Style Manager', action: function () { CDE.dialog.message({ title: 'Style Manager', message: 'dtstyle\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: w }); } }
          ] }
        ],
        content: bar
      });
      open.main = w;
      if (opts.panel) openPanel(opts.panel);
      return w;
    }
  });
  function openPanel(name) {
    var t = TOOLS.filter(function (x) { return x[1] === name; })[0];
    if (t) t[2]();
  }
})(window.CDE);
