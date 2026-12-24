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

/* dtcm - Calendar Manager */
(function (CDE) {
  'use strict';
  var el = CDE.el;

  function key(d) { return d.getFullYear() + '-' + CDE.pad(d.getMonth() + 1) + '-' + CDE.pad(d.getDate()); }
  function storeKey() { return 'appts.' + (CDE.user ? CDE.user.name : 'root'); }
  function load() {
    var a = CDE.store.get(storeKey(), null);
    if (!a) {
      var t = new Date(), a2 = {};
      var d1 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
      var d2 = new Date(d1.getTime() + 2 * 86400000), d3 = new Date(d1.getTime() + 6 * 86400000);
      a2[key(d1)] = [{ start: '10:00', end: '11:00', what: 'Design review - OpenGL viewer' }, { start: '16:00', end: '', what: 'Patch the C200 (PHSS bundle)' }];
      a2[key(d2)] = [{ start: '14:00', end: '15:00', what: 'Order 9GB disks for the lab' }];
      a2[key(d3)] = [{ start: '', end: '', what: 'Back up /home to DDS-3 tape' }];
      CDE.store.set(storeKey(), a2);
      a = a2;
    }
    return a;
  }
  function save(a) { CDE.store.set(storeKey(), a); CDE.emit('appts-change'); }
  function sortAppts(list) { return list.slice().sort(function (x, y) { return (x.start || '00:00').localeCompare(y.start || '00:00'); }); }
  function fmtTime(t) { if (!t) return ''; var h = +t.split(':')[0], m = t.split(':')[1]; return (h % 12 || 12) + ':' + m + (h < 12 ? 'am' : 'pm'); }

  CDE.registerApp('calendar', {
    single: true,
    launch: function (opts) {
      opts = opts || {};
      var appts = load();
      var view = 'month';
      var cur = new Date(); cur.setHours(0, 0, 0, 0);
      var win;
      var titleEl = el('div', { className: 'cm-title' });
      var main = el('div', { style: { flex: '1', display: 'flex', flexDirection: 'column', minHeight: '0' } });
      var viewBtns = {};
      function tbtn(label, fn) { var b = CDE.button(label, fn, { small: true }); return b; }
      var tools = el('div', { className: 'cm-tools' },
        tbtn('Appt', function () { editor(cur); }),
        tbtn('To Do', function () { CDE.dialog.message({ title: 'Calendar : To Do', message: 'No To Do items.', parent: win }); }),
        el('div', { className: 'vsep' }),
        (viewBtns.day = tbtn('Day', function () { setView('day'); })),
        (viewBtns.week = tbtn('Week', function () { setView('week'); })),
        (viewBtns.month = tbtn('Month', function () { setView('month'); })),
        (viewBtns.year = tbtn('Year', function () { setView('year'); })),
        el('div', { className: 'vsep' }),
        tbtn('\u25c0', function () { step(-1); }),
        tbtn('Today', function () { cur = new Date(); cur.setHours(0, 0, 0, 0); render(); }),
        tbtn('\u25b6', function () { step(1); }));
      var body = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, tools, el('div', { className: 'sep', style: { margin: '0 4px' } }), titleEl, main);

      function setView(v) { view = v; render(); }
      function step(d) {
        if (view === 'day') cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + d);
        else if (view === 'week') cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7 * d);
        else if (view === 'month') cur = new Date(cur.getFullYear(), cur.getMonth() + d, Math.min(cur.getDate(), 28));
        else cur = new Date(cur.getFullYear() + d, cur.getMonth(), 1);
        render();
      }
      function isToday(d) { return key(d) === key(new Date()); }
      function render() {
        Object.keys(viewBtns).forEach(function (k) { viewBtns[k].classList.toggle('down', k === view); });
        main.innerHTML = '';
        if (view === 'month') renderMonth();
        else if (view === 'year') renderYear();
        else if (view === 'week') renderWeek();
        else renderDay();
      }
      function renderMonth() {
        titleEl.textContent = CDE.MONTHS[cur.getMonth()] + ' ' + cur.getFullYear();
        var g = el('div', { className: 'cm-month' });
        CDE.DAY.forEach(function (d) { g.appendChild(el('div', { className: 'dow', text: d })); });
        var first = new Date(cur.getFullYear(), cur.getMonth(), 1);
        var start = new Date(first.getTime()); start.setDate(1 - first.getDay());
        var rows = Math.ceil((first.getDay() + new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate()) / 7);
        g.style.gridTemplateRows = '20px repeat(' + rows + ', 1fr)';
        for (var i = 0; i < rows * 7; i++) {
          var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
          var cell = el('div', { className: 'day' + (d.getMonth() !== cur.getMonth() ? ' other' : '') + (isToday(d) ? ' today' : '') + (key(d) === key(cur) ? ' selday' : '') },
            el('div', { className: 'dn', text: d.getDate() }));
          sortAppts(appts[key(d)] || []).forEach(function (a) { cell.appendChild(el('div', { className: 'ap', text: (a.start ? fmtTime(a.start) + ' ' : '') + a.what })); });
          (function (dd) {
            cell.addEventListener('click', function () { cur = dd; render(); });
            cell.addEventListener('dblclick', function () { cur = dd; view = 'day'; render(); });
          })(d);
          g.appendChild(cell);
        }
        main.appendChild(g);
      }
      function mini(y, m) {
        var t = el('table');
        t.appendChild(el('tr', null, CDE.DAY.map(function (d) { return el('td', { text: d.charAt(0) }); })));
        var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), row = el('tr');
        for (var i = 0; i < first; i++) row.appendChild(el('td'));
        for (var d = 1; d <= days; d++) {
          var dt = new Date(y, m, d);
          var td = el('td', { className: isToday(dt) ? 'today' : '', text: d });
          if (appts[key(dt)] && appts[key(dt)].length) td.style.fontWeight = 'bold';
          (function (dd) { td.addEventListener('dblclick', function () { cur = dd; view = 'day'; render(); }); })(dt);
          row.appendChild(td);
          if ((first + d) % 7 === 0) { t.appendChild(row); row = el('tr'); }
        }
        if (row.children.length) t.appendChild(row);
        return t;
      }
      function renderYear() {
        titleEl.textContent = String(cur.getFullYear());
        var g = el('div', { className: 'cm-year' });
        for (var m = 0; m < 12; m++) {
          var box = el('div', { className: 'mini' }, el('div', { className: 'mt', text: CDE.MONTHS[m] }), mini(cur.getFullYear(), m));
          (function (mm) { box.querySelector('.mt').addEventListener('click', function () { cur = new Date(cur.getFullYear(), mm, 1); view = 'month'; render(); }); })(m);
          g.appendChild(box);
        }
        main.appendChild(g);
      }
      function renderWeek() {
        var s = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - cur.getDay());
        var e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
        titleEl.textContent = 'Week of ' + CDE.MON[s.getMonth()] + ' ' + s.getDate() + ' - ' + CDE.MON[e.getMonth()] + ' ' + e.getDate() + ', ' + e.getFullYear();
        var g = el('div', { className: 'cm-week' });
        for (var i = 0; i < 7; i++) {
          var d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
          var col = el('div', { className: 'wd' + (isToday(d) ? ' today' : '') }, el('div', { className: 'wdh', text: CDE.DAY[d.getDay()] + ' ' + d.getDate() }));
          sortAppts(appts[key(d)] || []).forEach(function (a) { col.appendChild(el('div', { text: (a.start ? fmtTime(a.start) + ' ' : '') + a.what, style: { fontSize: '11px', marginBottom: '3px' } })); });
          (function (dd) { col.addEventListener('dblclick', function () { cur = dd; editor(dd); }); })(d);
          g.appendChild(col);
        }
        main.appendChild(g);
      }
      function renderDay() {
        titleEl.textContent = CDE.DAYS[cur.getDay()] + ', ' + CDE.MONTHS[cur.getMonth()] + ' ' + cur.getDate() + ', ' + cur.getFullYear();
        var list = el('div', { className: 'cm-day' });
        var dayAppts = sortAppts(appts[key(cur)] || []);
        var untimed = dayAppts.filter(function (a) { return !a.start; });
        if (untimed.length) list.appendChild(el('div', { className: 'hr' }, el('div', { className: 'h', text: '' }), el('div', { className: 'a', text: untimed.map(function (a) { return a.what; }).join('; ') })));
        for (var h = 7; h <= 21; h++) {
          var hh = CDE.pad(h);
          var items = dayAppts.filter(function (a) { return a.start && a.start.slice(0, 2) === hh; });
          var row = el('div', { className: 'hr' }, el('div', { className: 'h', text: (h % 12 || 12) + (h < 12 ? 'am' : 'pm') }),
            el('div', { className: 'a', text: items.map(function (a) { return fmtTime(a.start) + (a.end ? '-' + fmtTime(a.end) : '') + '  ' + a.what; }).join('   ') }));
          (function (hour) { row.addEventListener('dblclick', function () { editor(cur, CDE.pad(hour) + ':00'); }); })(h);
          list.appendChild(row);
        }
        main.appendChild(list);
      }

      /* Appointment Editor */
      function editor(date, startTime) {
        var d = new Date(date.getTime());
        var dateF = CDE.field((d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear(), { width: '120px' });
        var times = [{ label: 'None', value: '' }];
        for (var h = 6; h <= 22; h++) for (var m = 0; m < 60; m += 30) { var t = CDE.pad(h) + ':' + CDE.pad(m); times.push({ label: fmtTime(t), value: t }); }
        var startO = CDE.optionMenu(times, startTime || '09:00');
        var endO = CDE.optionMenu(times, startTime ? CDE.pad(+startTime.slice(0, 2) + 1) + ':00' : '10:00');
        var what = el('textarea', { className: 'field', rows: 4, style: { width: '100%', fontFamily: 'inherit' } });
        var list = CDE.list([], { onSelect: function (it) { startO.setValue(it.a.start); endO.setValue(it.a.end); what.value = it.a.what; } });
        list.style.height = '110px';
        function parseDate() {
          var m2 = /^(\d+)\/(\d+)\/(\d{4})$/.exec(dateF.value.trim());
          if (!m2) return null;
          return new Date(+m2[3], +m2[1] - 1, +m2[2]);
        }
        function refreshList() {
          var dd = parseDate(); if (!dd) return;
          var arr = appts[key(dd)] || [];
          list.setItems(arr.map(function (a, i) { return { label: (a.start ? fmtTime(a.start) : '      ') + '  ' + a.what.split('\n')[0], a: a, i: i }; }));
        }
        dateF.addEventListener('change', refreshList);
        dateF.addEventListener('keydown', function (e) { if (e.key === 'Enter') refreshList(); });
        function insert() {
          var dd = parseDate();
          if (!dd) { CDE.dialog.message({ type: 'error', title: 'Calendar : Appointment Editor', message: 'Invalid date.  Use mm/dd/yyyy.', parent: dlg }); return; }
          if (!what.value.trim()) { CDE.beep(); return; }
          var k = key(dd);
          (appts[k] = appts[k] || []).push({ start: startO.getValue(), end: endO.getValue(), what: what.value.trim() });
          save(appts); refreshList(); render(); what.value = '';
        }
        function change() {
          var s = list.selected(), dd = parseDate(); if (!s || !dd) return;
          appts[key(dd)][s.i] = { start: startO.getValue(), end: endO.getValue(), what: what.value.trim() };
          save(appts); refreshList(); render();
        }
        function del() {
          var s = list.selected(), dd = parseDate(); if (!s || !dd) return;
          appts[key(dd)].splice(s.i, 1);
          if (!appts[key(dd)].length) delete appts[key(dd)];
          save(appts); refreshList(); render(); what.value = '';
        }
        var form = el('div', { className: 'dlg-form', style: { width: '440px' } },
          el('div', { className: 'row' }, el('label', { text: 'Date:', style: { width: '60px' } }), dateF),
          el('div', { className: 'row' }, el('label', { text: 'Start:', style: { width: '60px' } }), startO, el('label', { text: 'End:' }), endO),
          el('label', { text: 'What:' }), what,
          el('label', { text: 'Appointments for this date:' }), list);
        var dlg;
        var row = el('div', { className: 'btnrow' },
          CDE.button('Insert', insert, { dflt: true }), CDE.button('Change', change), CDE.button('Delete', del),
          CDE.button('Clear', function () { what.value = ''; startO.setValue('09:00'); endO.setValue('10:00'); }),
          CDE.button('Close', function () { dlg.close(true); }), CDE.button('Help', function () { CDE.launch('help', { topic: 'calendar' }); }));
        dlg = CDE.wm.create({ title: 'Calendar : Appointment Editor', icon: 'calendar', dialog: true, autoSize: true, parent: win,
          content: el('div', { style: { display: 'flex', flexDirection: 'column' } }, form, el('div', { className: 'sep', style: { margin: 0 } }), row) });
        refreshList();
        setTimeout(function () { what.focus(); }, 30);
      }

      var onChange = function () { appts = load(); render(); };
      win = CDE.wm.create({
        title: 'Calendar : ' + CDE.user.name + '@' + CDE.HOST, icon: 'calendar', app: 'calendar', helpTopic: 'calendar',
        width: opts.w || 640, height: opts.h || 500, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 420, minHeight: 320,
        menubar: [
          { label: '&File', items: [
            { label: '&Print Current View', action: function () { CDE.launch('printer', { file: 'Calendar ' + titleEl.textContent, print: true }); } },
            { label: '&Options...', action: function () { CDE.dialog.message({ title: 'Calendar : Options', message: 'Editor Defaults: Duration 60 Minutes\nDisplay Settings: Day Boundaries 7am - 9pm\nDefault View: Month', parent: win }); } },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
          ] },
          { label: '&Edit', items: [
            { label: '&Appointment...', action: function () { editor(cur); } },
            { label: '&To Do...', disabled: true }
          ] },
          { label: '&View', items: function () { return [
            { label: '&Day', radio: view === 'day', action: function () { setView('day'); } },
            { label: '&Week', radio: view === 'week', action: function () { setView('week'); } },
            { label: '&Month', radio: view === 'month', action: function () { setView('month'); } },
            { label: '&Year', radio: view === 'year', action: function () { setView('year'); } },
            '-',
            { label: '&Appointment List...', action: function () {
              var lines = Object.keys(appts).sort().map(function (k) { return sortAppts(appts[k]).map(function (a) { return k + '  ' + (a.start ? fmtTime(a.start) : '') + '  ' + a.what; }).join('\n'); }).join('\n');
              CDE.dialog.message({ title: 'Calendar : Appointment List', message: lines || 'No appointments.', parent: win });
            } },
            { label: '&Find...', action: function () {
              CDE.dialog.prompt({ title: 'Calendar : Find', message: 'Find appointments containing:', parent: win }).then(function (q) {
                if (!q) return;
                var hits = [];
                Object.keys(appts).sort().forEach(function (k) { appts[k].forEach(function (a) { if (a.what.toLowerCase().indexOf(q.toLowerCase()) >= 0) hits.push(k + '  ' + a.what); }); });
                CDE.dialog.message({ title: 'Calendar : Find', message: hits.length ? hits.join('\n') : 'No matching appointments.', parent: win });
              });
            } },
            { label: '&Go to Date...', action: function () {
              CDE.dialog.prompt({ title: 'Calendar : Go To', message: 'Date (mm/dd/yyyy):', value: (cur.getMonth() + 1) + '/' + cur.getDate() + '/' + cur.getFullYear(), parent: win }).then(function (v) {
                var m = /^(\d+)\/(\d+)\/(\d{4})$/.exec((v || '').trim()); if (m) { cur = new Date(+m[3], +m[1] - 1, +m[2]); render(); }
              });
            } }
          ]; } },
          { label: '&Browse', items: [
            { label: '&Show Other Calendars...', action: function () { CDE.dialog.message({ type: 'error', title: 'Calendar : Browse', message: 'Unable to access calendar on j5600:\nRPC: Program not registered', parent: win }); } }
          ] },
          { label: '&Help', items: [
            { label: '&Overview', action: function () { CDE.launch('help', { topic: 'calendar' }); } },
            { label: '&About Calendar', action: function () { CDE.dialog.message({ title: 'Calendar', message: 'dtcm\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }
          ] }
        ],
        content: body,
        onClose: function () { CDE.off('appts-change', onChange); }
      });
      render();
      return win;
    }
  });
})(window.CDE);
