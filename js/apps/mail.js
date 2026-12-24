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

/* dtmail - Mailer */
(function (CDE) {
  'use strict';
  var el = CDE.el;

  function key() { return 'mail.' + (CDE.user ? CDE.user.name : 'root'); }
  function rfcDate(d) { return CDE.DAY[d.getDay()] + ', ' + d.getDate() + ' ' + CDE.MON[d.getMonth()] + ' ' + d.getFullYear() + ' ' + CDE.pad(d.getHours()) + ':' + CDE.pad(d.getMinutes()); }
  function seed() {
    var u = CDE.user.name, now = Date.now();
    var ago = function (min) { return rfcDate(new Date(now - min * 60000)); };
    return [
      { id: 1, from: 'root@' + CDE.HOST, to: u, date: ago(60 * 26), subject: 'Welcome to ' + CDE.HOST, read: false, body:
        'Hello ' + u + ',\n\nYour account on ' + CDE.HOST + ' (HP Visualize C200, HP-UX 11i) is ready.\n\n' +
        '  * Your home directory is ' + CDE.user.home + '\n  * Disk quotas are not enabled on /home -- please be reasonable.\n' +
        '  * Back up your work: the DDS-3 tape drive is in the lab cabinet.\n  * The VISUALIZE-fx4 drivers and OpenGL runtime are installed.\n\n' +
        'Please do not power off the workstation. Use "shutdown -h -y 0"\nor ask the system administrator.\n\n-- root\n' },
      { id: 2, from: 'sysadmin@j5600', to: u, date: ago(60 * 5), subject: 'December 2000 patch bundle installed', read: false, body:
        u + ',\n\nI installed the December 2000 Hardware Enablement and Quality Pack\npatch bundles on ' + CDE.HOST + ' last night (swinstall log in\n/var/adm/sw/swagent.log). The system was rebooted at 04:12.\n\n' +
        'Notable patches:\n  PHSS_23440  CDE Applications Periodic Patch\n  PHSS_23519  X/Motif2.1 runtime\n  PHKL_23226  VxFS 3.3 cumulative\n  PHSS_22898  VISUALIZE-fx OpenGL 1.1.6\n\n' +
        'If dtterm or your OpenGL viewer misbehaves, let me know.\n\n-- the sysadmin\n' },
      { id: 3, from: 'Cron Daemon <root@' + CDE.HOST + '>', to: u, date: ago(60 * 3), subject: 'cron: /usr/sbin/cleanup -c', read: true, body:
        'Cron: The previous message is the standard output\n      and standard error of one of your cron commands.\n\n' +
        'cleanup: Removing superseded patch files ... done\ncleanup: 0 patch filesets committed\ncleanup: /var/adm/sw/save is 14822 KB\n' },
      { id: 4, from: 'lab-announce@j5600', to: 'lab', date: ago(42), subject: 'Lab meeting moved to Thursday', read: false, body:
        'All,\n\nThe weekly lab meeting is moved to Thursday at 10am in the\nconference room. Please bring your rendering benchmark numbers\nfrom the C200s and the new J5600.\n\nThanks!\n' }
    ];
  }
  CDE.mail = {
    load: function () { var b = CDE.store.get(key(), null); if (!b) { b = seed(); CDE.store.set(key(), b); } return b; },
    save: function (b) { CDE.store.set(key(), b); CDE.emit('mail-change'); },
    unread: function () { return CDE.mail.load().filter(function (m) { return !m.read; }).length; },
    deliver: function (m) {
      var b = CDE.mail.load();
      m.id = b.reduce(function (x, y) { return Math.max(x, y.id); }, 0) + 1;
      m.date = rfcDate(new Date()); m.read = false;
      b.push(m); CDE.mail.save(b);
      CDE.beep({ duration: 60 });
    }
  };
  CDE.mailbox = function () { return CDE.user ? CDE.mail.load() : []; };

  function isLocal(addr) {
    var a = addr.trim().toLowerCase().replace(/^.*</, '').replace(/>.*$/, '');
    var u = a.split('@')[0], h = a.split('@')[1];
    if (h && h !== CDE.HOST && h !== CDE.DOMAIN && h !== 'localhost') return false;
    return u === CDE.user.name || u === 'root' || CDE.fs.isDir('/home/' + u);
  }
  function compose(opts) {
    opts = opts || {};
    var toF = CDE.field(opts.to || '', { width: '100%' }), subjF = CDE.field(opts.subject || '', { width: '100%' }), ccF = CDE.field('', { width: '100%' });
    var body = el('textarea', { className: 'field', style: { flex: '1', margin: '4px 8px' }, spellcheck: false });
    body.value = opts.body || '';
    var win;
    function send() {
      var to = toF.value.trim();
      if (!to) { CDE.dialog.message({ type: 'error', title: 'Mailer - Send', message: 'Please specify a recipient.', parent: win }); return; }
      var msg = { from: CDE.user.name + '@' + CDE.HOST, to: to, subject: subjF.value || '(no subject)', body: body.value };
      var recips = (to + (ccF.value ? ',' + ccF.value : '')).split(/[,\s]+/).filter(Boolean);
      recips.forEach(function (r) {
        if (isLocal(r)) {
          var u = r.split('@')[0];
          if (u === CDE.user.name) setTimeout(function () { CDE.mail.deliver(Object.assign({}, msg)); }, 1500);
        } else {
          setTimeout(function () {
            CDE.mail.deliver({ from: 'Mail Delivery Subsystem <MAILER-DAEMON@' + CDE.HOST + '>', to: CDE.user.name, subject: 'Returned mail: see transcript for details', body:
              'The original message was received at ' + CDE.unixDate() + '\nfrom ' + CDE.user.name + '@localhost\n\n   ----- The following addresses had permanent fatal errors -----\n<' + r + '>\n\n' +
              '   ----- Transcript of session follows -----\n550 5.1.2 <' + r + '>... Host unknown (Name server: ' + (r.split('@')[1] || r) + ': host not found)\n\n   ----- Original message follows -----\nSubject: ' + msg.subject + '\n\n' + msg.body });
          }, 4000);
        }
      });
      win.close(true);
    }
    var grid = el('div', { className: 'compose-grid' }, el('label', { text: 'To:' }), toF, el('label', { text: 'Subject:' }), subjF, el('label', { text: 'Cc:' }), ccF);
    var btns = el('div', { className: 'ml-btns' }, CDE.button('Send', send), CDE.button('Close', function () { win.close(); }));
    win = CDE.wm.create({
      title: 'New Message', icon: 'mail', width: 560, height: 440, minWidth: 320, minHeight: 240,
      menubar: [
        { label: '&File', items: [{ label: '&Send', action: send }, '-', { label: '&Close', action: function () { win.close(); } }] },
        { label: '&Edit', items: [{ label: '&Select All', action: function () { body.select(); } }] },
        { label: '&Format', items: [{ label: '&Word Wrap', check: true }] },
        { label: '&Help', items: [{ label: '&Overview', action: function () { CDE.launch('help', { topic: 'mail' }); } }] }
      ],
      content: el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, grid, body, btns),
      onCloseRequest: function () {
        if (!body.value.trim()) return true;
        return CDE.dialog.message({ type: 'question', title: 'Mailer', message: 'The message has not been sent.\nDiscard it?', buttons: ['Discard', 'Cancel'], parent: win }).then(function (b) { return b === 'Discard'; });
      }
    });
    setTimeout(function () { (opts.to ? body : toF).focus(); }, 30);
  }

  CDE.registerApp('compose', { launch: compose });
  CDE.registerApp('mail', {
    single: true,
    launch: function (opts) {
      opts = opts || {};
      var box = CDE.mail.load(), sel = -1, win;
      var list = CDE.list([], { onSelect: function (it, i) { showMsg(i); } });
      list.className += ' ml-list';
      var hdr = el('div', { className: 'ml-hdr' });
      var view = el('div', { className: 'ml-body list' });
      function render(keep) {
        box = CDE.mail.load();
        list.setItems(box.map(function (m, i) {
          var from = m.from.replace(/<.*>/, '').trim();
          return { label: '', html: '<span style="width:14px">' + (m.read ? '' : 'N') + '</span><span style="width:170px">' + CDE.esc(from.slice(0, 24)) + '</span><span style="width:150px">' + CDE.esc(m.date.slice(0, 22)) + '</span><span style="flex:1">' + CDE.esc(m.subject) + '</span>' };
        }), keep);
        Array.prototype.forEach.call(list.children, function (c, i) { c.classList.toggle('unread', !box[i].read); });
        if (keep && sel >= 0) list.select(sel, true);
        if (win) win.setTitle('Mailer - Inbox' + (CDE.mail.unread() ? '  (' + CDE.mail.unread() + ' new)' : ''));
      }
      function showMsg(i) {
        sel = i;
        var m = box[i];
        if (!m) { hdr.innerHTML = ''; view.textContent = ''; return; }
        hdr.innerHTML = '<b>From:</b> ' + CDE.esc(m.from) + '<br><b>To:</b> ' + CDE.esc(m.to) + '<br><b>Date:</b> ' + CDE.esc(m.date) + '<br><b>Subject:</b> ' + CDE.esc(m.subject);
        view.textContent = m.body;
        view.scrollTop = 0;
        if (!m.read) { m.read = true; CDE.mail.save(box); render(true); }
      }
      var lastDeleted = null;
      function del() {
        if (sel < 0) return;
        lastDeleted = box.splice(sel, 1)[0];
        CDE.mail.save(box);
        sel = Math.min(sel, box.length - 1);
        render(true);
        if (sel >= 0) showMsg(sel); else showMsg(-1);
      }
      function reply(all) {
        var m = box[sel]; if (!m) return;
        compose({ to: m.from.replace(/^.*<|>.*$/g, ''), subject: /^re:/i.test(m.subject) ? m.subject : 'Re: ' + m.subject, body: '\n\n' + m.from + ' wrote:\n' + m.body.split('\n').map(function (l) { return '> ' + l; }).join('\n') });
      }
      var btns = el('div', { className: 'ml-btns' },
        CDE.button('Delete', del), CDE.button('Next', function () { if (sel < box.length - 1) { list.select(sel + 1); } }),
        CDE.button('Previous', function () { if (sel > 0) list.select(sel - 1); }), CDE.button('Reply to Sender', function () { reply(false); }),
        CDE.button('Print', function () { if (box[sel]) CDE.launch('printer', { file: 'Mail: ' + box[sel].subject, print: true }); }));
      var colhdr = el('div', { style: { display: 'flex', gap: '10px', padding: '4px 10px 0', fontWeight: 'bold', fontSize: '11px' } }, el('span', { style: { width: '14px' } }), el('span', { text: 'Sender', style: { width: '170px' } }), el('span', { text: 'Date and Time', style: { width: '150px' } }), el('span', { text: 'Subject' }));
      var content = el('div', { style: { display: 'flex', flexDirection: 'column', flex: '1', minHeight: '0' } }, colhdr, list, hdr, view, btns);
      win = CDE.wm.create({
        title: 'Mailer - Inbox', icon: 'mail', app: 'mail', helpTopic: 'mail',
        width: opts.w || 680, height: opts.h || 560, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 420, minHeight: 360,
        menubar: [
          { label: '&Mailbox', items: [
            { label: '&Check for New Mail', action: function () { render(true); } },
            { label: '&Open Mailbox...', action: function () { CDE.dialog.message({ title: 'Mailer', message: 'Only the Inbox (/var/mail/' + CDE.user.name + ')\nis available.', parent: win }); } },
            '-',
            { label: '&Close', accel: 'Alt+F4', action: function () { win.close(); } }
          ] },
          { label: 'M&essage', items: [
            { label: '&Save As Text...', action: function () {
              var m = box[sel]; if (!m) return;
              CDE.dialog.file({ mode: 'save', title: 'Mailer - Save As Text', name: 'message.txt', parent: win }).then(function (p) {
                if (p) CDE.fs.write(p, 'From: ' + m.from + '\nDate: ' + m.date + '\nSubject: ' + m.subject + '\n\n' + m.body);
              });
            } },
            { label: '&Print', action: function () { btns.children[4].click(); } },
            '-',
            { label: '&Delete', action: del },
            { label: '&Undelete Last', action: function () { if (lastDeleted) { box.push(lastDeleted); lastDeleted = null; CDE.mail.save(box); render(true); } } }
          ] },
          { label: '&Compose', items: [
            { label: '&New Message', action: function () { compose(); } },
            { label: '&Reply to Sender', action: function () { reply(false); } },
            { label: '&Forward', action: function () { var m = box[sel]; if (m) compose({ subject: 'Fwd: ' + m.subject, body: '\n\n------------- Begin Forwarded Message -------------\n\n' + m.body }); } }
          ] },
          { label: '&Help', items: [{ label: '&Overview', action: function () { CDE.launch('help', { topic: 'mail' }); } }, { label: '&About Mailer', action: function () { CDE.dialog.message({ title: 'Mailer', message: 'dtmail\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }] }
        ],
        content: content,
        onClose: function () { CDE.off('mail-change', onMail); }
      });
      var onMail = function () { render(true); };
      CDE.on('mail-change', onMail);
      render();
      var firstUnread = box.map(function (m) { return m.read; }).indexOf(false);
      list.select(firstUnread >= 0 ? firstUnread : box.length - 1);
      return win;
    }
  });
})(window.CDE);
