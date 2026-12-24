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

/* Motif-ish widgets: menus, menubars, dialogs, option menus, lists, toggles */
(function (CDE) {
  'use strict';
  var el = CDE.el;

  /* ---------------- Popup menus ---------------- */
  var stack = [];       // open menu elements, root first
  var onCloseAll = [];

  function overlay() { return document.getElementById('overlay'); }
  function isOn(v) { return typeof v === 'function' ? v() : !!v; }

  function buildMenu(items, opts) {
    opts = opts || {};
    var m = el('div', { className: 'menu' });
    m._items = [];
    if (opts.title) {
      m.appendChild(el('div', { className: 'mtitle', text: opts.title }));
      m.appendChild(el('div', { className: 'msep2' }));
      m.appendChild(el('div', { className: 'msep2' }));
    }
    var anyCheck = items.some(function (it) { return it && (it.check !== undefined || it.radio !== undefined); });
    items.forEach(function (it) {
      if (!it) return;
      if (it === '-') { m.appendChild(el('div', { className: 'msep' })); return; }
      var mn = CDE.mnemonic(it.label);
      var row = el('div', { className: 'mi' });
      var dis = isOn(it.disabled);
      if (dis) row.classList.add('dis');
      if (anyCheck) {
        var ck = el('span', { className: 'ck' });
        if (it.check !== undefined || it.radio !== undefined) {
          var on = isOn(it.check !== undefined ? it.check : it.radio);
          ck.appendChild(el('span', { className: 'ind' + (on ? ' on' : '') + (it.radio !== undefined ? ' radio' : '') }));
        }
        row.appendChild(ck);
      }
      row.appendChild(el('span', { className: 'lbl', html: mn.html }));
      if (it.accel) row.appendChild(el('span', { className: 'acc', text: it.accel }));
      if (it.items) row.appendChild(el('span', { className: 'casc' }));
      row._it = it; row._key = mn.key; row._dis = dis;
      m._items.push(row);
      row.addEventListener('pointerenter', function () { highlight(m, row); });
      row.addEventListener('pointerup', function (e) { if (e.button === 0 || e.button === 2) activate(m, row); });
      row.addEventListener('click', function () { activate(m, row); });
      m.appendChild(row);
    });
    m.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    m.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return m;
  }

  function closeFrom(level) {
    while (stack.length > level) { var m = stack.pop(); m.remove(); }
  }
  function closeAll() {
    closeFrom(0);
    var cbs = onCloseAll; onCloseAll = [];
    cbs.forEach(function (f) { f(); });
  }

  function highlight(m, row) {
    m._items.forEach(function (r) { r.classList.toggle('hl', r === row); });
    m._hl = row;
    var lvl = stack.indexOf(m);
    clearTimeout(m._subT);
    if (row && row._it.items && !row._dis) {
      m._subT = setTimeout(function () { openSub(m, row); }, 120);
    } else if (lvl >= 0) {
      m._subT = setTimeout(function () { closeFrom(lvl + 1); }, 150);
    }
  }
  function openSub(m, row) {
    var lvl = stack.indexOf(m);
    if (lvl < 0) return;
    if (stack[lvl + 1] && stack[lvl + 1]._parentRow === row) return;
    closeFrom(lvl + 1);
    var r = CDE.rectLocal(row);
    var sub = buildMenu(row._it.items);
    sub._parentRow = row;
    place(sub, r.right - 2, r.y - 3, r.x);
    stack.push(sub);
  }
  function activate(m, row) {
    if (!row || row._dis) return;
    var it = row._it;
    if (it.items) { openSub(m, row); return; }
    closeAll();
    if (it.action) setTimeout(function () { it.action(); }, 0);
  }

  function place(m, x, y, altX) {
    overlay().appendChild(m);
    var S = CDE.screenSize();
    var w = m.offsetWidth, h = m.offsetHeight;
    if (x + w > S.w) x = altX != null ? altX - w + 2 : S.w - w - 2;
    if (y + h > S.h) y = Math.max(2, S.h - h - 2);
    m.style.left = Math.max(0, x) + 'px';
    m.style.top = Math.max(0, y) + 'px';
  }

  function keyNav(e) {
    if (!stack.length) return false;
    var m = stack[stack.length - 1];
    var rows = m._items.filter(function (r) { return !r._dis; });
    var i = rows.indexOf(m._hl);
    if (e.key === 'Escape') { if (stack.length > 1) closeFrom(stack.length - 1); else closeAll(); return true; }
    if (e.key === 'ArrowDown') { highlight(m, rows[(i + 1) % rows.length]); return true; }
    if (e.key === 'ArrowUp') { highlight(m, rows[(i - 1 + rows.length) % rows.length]); return true; }
    if (e.key === 'ArrowRight' && m._hl && m._hl._it.items) { openSub(m, m._hl); var s = stack[stack.length - 1]; highlight(s, s._items[0]); return true; }
    if (e.key === 'ArrowLeft' && stack.length > 1) { closeFrom(stack.length - 1); return true; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      if (CDE.menu._barSwitch) { CDE.menu._barSwitch(e.key === 'ArrowRight' ? 1 : -1); return true; }
    }
    if (e.key === 'Enter' || e.key === ' ') { activate(m, m._hl); return true; }
    var k = e.key.toLowerCase();
    var hit = rows.filter(function (r) { return r._key === k; })[0];
    if (hit) { highlight(m, hit); activate(m, hit); return true; }
    return true;
  }

  document.addEventListener('pointerdown', function (e) {
    if (!stack.length) return;
    var t = e.target;
    if (t && t.closest && (t.closest('.menu') || t.closest('.mbi') || t.closest('.optmenu'))) return;
    closeAll();
  }, true);
  document.addEventListener('keydown', function (e) { if (stack.length && keyNav(e)) { e.preventDefault(); e.stopPropagation(); } }, true);

  CDE.menu = {
    popup: function (items, x, y, opts) {
      closeAll();
      var m = buildMenu(items, opts);
      place(m, x, y);
      stack.push(m);
      if (opts && opts.onClose) onCloseAll.push(opts.onClose);
      if (opts && opts.highlightFirst) highlight(m, m._items[0]);
      return m;
    },
    closeAll: closeAll,
    isOpen: function () { return stack.length > 0; },
    _barSwitch: null
  };

  /* ---------------- Menubar ---------------- */
  CDE.menubar = function (spec) {
    var bar = el('div', { className: 'menubar' });
    var cur = -1;
    var entries = [];
    function open(i, kb) {
      CDE.menu.closeAll();
      var s = entries[i];
      var r = CDE.rectLocal(s.el);
      cur = i;
      entries.forEach(function (x, j) { x.el.classList.toggle('open', j === i); });
      CDE.menu.popup(typeof s.items === 'function' ? s.items() : s.items, r.x, r.bottom, {
        highlightFirst: kb,
        onClose: function () { entries.forEach(function (x) { x.el.classList.remove('open'); }); cur = -1; CDE.menu._barSwitch = null; }
      });
      CDE.menu._barSwitch = function (d) { var n = (i + d + entries.length) % entries.length; open(n, true); };
    }
    spec.forEach(function (s, i) {
      var mn = CDE.mnemonic(s.label);
      var b = el('div', { className: 'mbi' + (/help/i.test(mn.text) ? ' help' : ''), html: mn.html });
      b.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (cur === i) { CDE.menu.closeAll(); return; }
        open(i);
      });
      b.addEventListener('pointerenter', function () { if (cur >= 0 && cur !== i) open(i); });
      entries.push({ el: b, items: s.items, key: mn.key });
      bar.appendChild(b);
    });
    bar.openByKey = function (k) {
      for (var i = 0; i < entries.length; i++) if (entries[i].key === k) { open(i, true); return true; }
      return false;
    };
    bar.openFirst = function () { open(0, true); };
    return bar;
  };

  /* ---------------- Controls ---------------- */
  CDE.button = function (label, fn, opts) {
    opts = opts || {};
    var mn = CDE.mnemonic(label);
    var b = el('button', { className: 'btn' + (opts.dflt ? ' dflt' : '') + (opts.small ? ' small' : ''), html: mn.html, type: 'button' });
    if (opts.title) b.title = opts.title;
    b.addEventListener('click', function (e) { CDE.click(); if (fn) fn(e); });
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    return b;
  };
  CDE.field = function (value, opts) {
    opts = opts || {};
    var f = el('input', { className: 'field', type: opts.password ? 'password' : 'text', value: value || '', spellcheck: false, autocomplete: 'off' });
    if (opts.width) f.style.width = opts.width;
    if (opts.onEnter) f.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); opts.onEnter(f.value); } });
    return f;
  };
  CDE.toggle = function (label, checked, onChange, radioName) {
    var l = el('label', { className: 'tgl' });
    var inp = el('input', { type: radioName ? 'radio' : 'checkbox' });
    if (radioName) inp.name = radioName;
    inp.checked = !!checked;
    inp.addEventListener('change', function () { if (onChange) onChange(inp.checked); });
    l.appendChild(inp);
    l.appendChild(el('span', { className: 'ind' + (radioName ? ' radio' : '') }));
    l.appendChild(el('span', { text: label }));
    l.input = inp;
    return l;
  };
  CDE.optionMenu = function (options, value, onChange) {
    options = options.map(function (o) { return typeof o === 'string' ? { label: o, value: o } : o; });
    var cur = value;
    var lab = el('span');
    var b = el('div', { className: 'optmenu' }, lab, el('span', { className: 'bar' }));
    function set(v) { cur = v; var o = options.filter(function (x) { return x.value === v; })[0]; lab.textContent = o ? o.label : String(v); }
    set(value);
    b.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      var r = CDE.rectLocal(b);
      var idx = Math.max(0, options.map(function (o) { return o.value; }).indexOf(cur));
      var m = CDE.menu.popup(options.map(function (o) {
        return { label: o.label, action: function () { set(o.value); if (onChange) onChange(o.value); } };
      }), r.x, r.y);
      m.style.minWidth = r.w + 'px';
      var row = m._items[idx];
      if (row) m.style.top = Math.max(0, r.y - row.offsetTop) + 'px';
    });
    b.setValue = set;
    b.getValue = function () { return cur; };
    return b;
  };
  /* Simple single-select list */
  CDE.list = function (items, opts) {
    opts = opts || {};
    var box = el('div', { className: 'list', tabIndex: 0 });
    var sel = -1, data = [];
    function render() {
      box.innerHTML = '';
      data.forEach(function (it, i) {
        var label = typeof it === 'string' ? it : it.label;
        var row = el('div', { className: 'li' + (i === sel ? ' sel' : ''), text: label });
        if (it && it.html) row.innerHTML = it.html;
        row.addEventListener('pointerdown', function () { select(i); });
        row.addEventListener('dblclick', function () { if (opts.onActivate) opts.onActivate(data[i], i); });
        box.appendChild(row);
      });
    }
    function select(i, silent) {
      sel = i;
      Array.prototype.forEach.call(box.children, function (c, j) { c.classList.toggle('sel', j === i); });
      var row = box.children[i];
      if (row) {
        if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
        else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
      }
      if (!silent && opts.onSelect && i >= 0) opts.onSelect(data[i], i);
    }
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { select(Math.min(data.length - 1, sel + 1)); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { select(Math.max(0, sel - 1)); e.preventDefault(); }
      else if (e.key === 'Enter' && sel >= 0 && opts.onActivate) { opts.onActivate(data[sel], sel); e.preventDefault(); }
    });
    box.setItems = function (it, keepSel) { data = it.slice(); if (!keepSel) sel = -1; render(); };
    box.select = select;
    box.selected = function () { return sel >= 0 ? data[sel] : null; };
    box.selectedIndex = function () { return sel; };
    box.setItems(items || []);
    return box;
  };

  /* ---------------- Dialogs ---------------- */
  function dialogWindow(opts, content, buttons, onButton) {
    var client = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1' } });
    client.appendChild(content);
    client.appendChild(el('div', { className: 'sep', style: { margin: '0' } }));
    var row = el('div', { className: 'btnrow' });
    var btnEls = buttons.map(function (b, i) {
      var be = CDE.button(b, function () { onButton(b.replace('&', ''), i); }, { dflt: i === (opts.defaultButton || 0) });
      row.appendChild(be);
      return be;
    });
    client.appendChild(row);
    var w = CDE.wm.create({
      title: opts.title || 'Message',
      icon: opts.icon || 'info',
      content: client,
      dialog: true,
      width: opts.width,
      height: opts.height,
      autoSize: !opts.height,
      resizable: !!opts.resizable,
      parent: opts.parent,
      workspaces: opts.parent ? opts.parent.workspaces : null,
      onClose: function () { onButton(null, -1); }
    });
    w.dialogButtons = btnEls;
    return w;
  }

  CDE.dialog = {
    message: function (opts) {
      opts = typeof opts === 'string' ? { message: opts } : opts;
      var type = opts.type || 'info';
      var buttons = opts.buttons || (type === 'question' ? ['OK', 'Cancel', 'Help'] : ['OK']);
      return new Promise(function (resolve) {
        var body = el('div', { className: 'dlg-body' },
          el('div', { className: 'dlg-icon' }, CDE.icon(type, 36)),
          el('div', { className: 'dlg-msg', text: opts.message }));
        var done = false;
        var w = dialogWindow({ title: opts.title || defaultTitle(type), icon: type, parent: opts.parent, width: opts.width, defaultButton: opts.defaultButton }, body, buttons, function (b) {
          if (done) return;
          if (b === 'Help') { CDE.launch('help', { topic: opts.helpTopic || 'dialogs' }); return; }
          done = true;
          w.close(true);
          resolve(b);
        });
        if (type === 'error' || type === 'warning') CDE.beep();
        setTimeout(function () { if (w.dialogButtons[opts.defaultButton || 0]) w.dialogButtons[opts.defaultButton || 0].focus(); }, 30);
      });
    },
    prompt: function (opts) {
      return new Promise(function (resolve) {
        var f = CDE.field(opts.value || '', { width: '100%' });
        if (opts.password) f.type = 'password';
        var form = el('div', { className: 'dlg-form', style: { minWidth: (opts.width || 340) + 'px' } },
          el('label', { text: opts.message || 'Enter a value:' }), f);
        var done = false;
        var w = dialogWindow({ title: opts.title || 'Prompt', icon: 'question', parent: opts.parent }, form, opts.buttons || ['OK', 'Cancel', 'Help'], function (b) {
          if (done) return;
          if (b === 'Help') { CDE.launch('help', { topic: opts.helpTopic || 'dialogs' }); return; }
          done = true;
          w.close(true);
          resolve(b === 'OK' ? f.value : null);
        });
        f.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); if (!done) { done = true; w.close(true); resolve(f.value); } }
          if (e.key === 'Escape') { e.preventDefault(); if (!done) { done = true; w.close(true); resolve(null); } }
        });
        setTimeout(function () { f.focus(); f.select(); }, 30);
      });
    },
    /* Motif XmFileSelectionBox */
    file: function (opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var dir = CDE.fs.resolve(opts.dir || (CDE.user && CDE.user.home) || '/');
        var filter = CDE.field(dir + '/*', { width: '100%' });
        var selField = CDE.field(opts.name ? CDE.fs.resolve(opts.name, dir) : dir + '/', { width: '100%' });
        var folders = CDE.list([], {
          onSelect: function (it) { filter.value = CDE.fs.resolve(it, dir) + '/*'; },
          onActivate: function (it) { dir = CDE.fs.resolve(it, dir); refresh(); }
        });
        var files = CDE.list([], {
          onSelect: function (it) { selField.value = CDE.fs.resolve(it, dir); },
          onActivate: function (it) { selField.value = CDE.fs.resolve(it, dir); finish('OK'); }
        });
        function refresh() {
          var names = [];
          try { names = CDE.fs.list(dir); } catch (e) { names = []; }
          var pat = filter.value.split('/').pop() || '*';
          var re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
          folders.setItems(['.', '..'].concat(names.filter(function (n) { return CDE.fs.isDir(CDE.fs.resolve(n, dir)); })));
          files.setItems(names.filter(function (n) { return !CDE.fs.isDir(CDE.fs.resolve(n, dir)) && n.charAt(0) !== '.' && re.test(n); }));
          filter.value = dir.replace(/\/$/, '') + '/' + pat;
          if (opts.mode !== 'save' || !selField.value || /\/$/.test(selField.value)) selField.value = dir.replace(/\/$/, '') + '/' + (opts.mode === 'save' && opts.name ? CDE.fs.basename(opts.name) : '');
        }
        filter.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { var v = filter.value; dir = CDE.fs.resolve(v.replace(/\/[^/]*\*[^/]*$/, '') || '/'); refresh(); }
        });
        selField.addEventListener('keydown', function (e) { if (e.key === 'Enter') finish('OK'); });
        var form = el('div', { className: 'dlg-form', style: { width: '470px', height: '330px' } },
          el('label', { text: 'Enter path or folder name:' }), filter,
          el('div', { className: 'fsb-cols' },
            el('div', null, el('label', { text: 'Folders' }), folders),
            el('div', null, el('label', { text: 'Files' }), files)),
          el('label', { text: opts.mode === 'save' ? 'Enter a file name:' : 'Enter a file name:' }), selField);
        var done = false;
        var w = dialogWindow({ title: opts.title || (opts.mode === 'save' ? 'Save As' : 'Open a File'), icon: 'folder', parent: opts.parent }, form,
          ['OK', 'Update', 'Cancel', 'Help'], function (b) { finish(b); });
        function finish(b) {
          if (done) return;
          if (b === 'Update') { dir = CDE.fs.resolve(filter.value.replace(/\/[^/]*\*[^/]*$/, '') || '/'); refresh(); return; }
          if (b === 'Help') { CDE.launch('help', { topic: 'dialogs' }); return; }
          var val = selField.value.trim();
          if (b === 'OK') {
            var p = CDE.fs.resolve(val, dir);
            if (CDE.fs.isDir(p)) { dir = p; refresh(); return; }
            if (opts.mode !== 'save' && !CDE.fs.exists(p)) { CDE.dialog.message({ type: 'error', title: 'Error', message: 'File not found:\n' + p, parent: w }); return; }
            done = true; w.close(true); resolve(p);
            return;
          }
          done = true; w.close(true); resolve(null);
        }
        refresh();
        setTimeout(function () { selField.focus(); var v = selField.value; selField.setSelectionRange(v.length, v.length); }, 30);
      });
    }
  };
  function defaultTitle(type) {
    return { info: 'Information', warning: 'Warning', error: 'Error', question: 'Question', working: 'Working' }[type] || 'Message';
  }
})(window.CDE);
