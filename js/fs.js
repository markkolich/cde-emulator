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

/* A small persistent virtual file system with an HP-UX 11.11 flavoured layout */
(function (CDE) {
  'use strict';
  var FS_VERSION = 3;
  var root = null;
  var saveT = null;
  var NOW = Date.now();
  var OLD = new Date(2000, 11, 4, 10, 22).getTime(); // 11.11 install date flavour

  function D(children, opts) { return Object.assign({ t: 'd', c: children || {}, m: OLD, mode: 'drwxr-xr-x', o: 'root', g: 'sys' }, opts || {}); }
  function F(data, opts) { return Object.assign({ t: 'f', d: data || '', m: OLD, mode: '-rw-r--r--', o: 'root', g: 'sys' }, opts || {}); }
  function X(opts) { return Object.assign({ t: 'f', d: '', b: true, m: OLD, mode: '-r-xr-xr-x', o: 'bin', g: 'bin', size: 20000 + Math.floor(Math.random() * 400000) }, opts || {}); }
  function bins(names, extra) { var o = {}; names.split(/\s+/).forEach(function (n) { if (n) o[n] = X(extra && extra[n]); }); return o; }

  function seed() {
    var usrbin = bins('awk banner basename bdf cal cat cc chmod chown cksum clear cmp comm cp cpio crontab csh cut date dc dd df diff dirname du echo ed egrep env expr false fgrep file find finger ftp getconf grep groups head hostname id kill ksh last ld ll ln lp lpstat ls mail mailx make man mkdir model more mv netstat nm nohup od passwd paste pg ping ps pwd rcp rlogin rm rmdir rsh sed sh sleep sort strings stty su sum swapinfo tail tar tee telnet test time touch tr true tty uname uniq uptime vi view w wc what whereis which who whoami write xargs');
    var dtbin = bins('dtterm dtpad dtfile dtcalc dtcm dtstyle dthelpview dtmail dtaction dtsession dtwm dtlogin dtappgather dtexec dticon dtprintinfo dtscreen dtsearchpath dtspcd dtksh', {
      dtterm: { a: 'terminal' }, dtpad: { a: 'editor' }, dtfile: { a: 'filemanager' }, dtcalc: { a: 'calculator' }, dtcm: { a: 'calendar' },
      dtstyle: { a: 'style' }, dthelpview: { a: 'help' }, dtmail: { a: 'mail' }, dtprintinfo: { a: 'printer' }
    });
    var x11 = bins('xclock xeyes xterm xload xhost xset xrdb xlsfonts xwininfo xdpyinfo xsetroot', { xclock: { a: 'clock' }, xeyes: { a: 'xeyes' }, xterm: { a: 'terminal' } });
    var sbin = bins('init rc shutdown reboot mount umount fsck ioscan lanscan ifconfig route swapon vgdisplay lvdisplay pvdisplay insf mksf getty sh');
    return D({
      '.profile': F('# @(#)B.11.11_LR\n# Default (example of) super-user\'s .profile file\n\nPATH=/usr/sbin:$PATH:/sbin:/home/root\nexport PATH\n\nif [ ! "$VUE" ]; then\n   set -u\n   stty erase "^H" kill "^U" intr "^C" eof "^D" susp "^Z"\n   stty hupcl ixon ixoff\n   tabs\n   echo\n   echo "Value of TERM has been set to \\"$TERM\\". "\n   export TERM\n   EDITOR=vi\n   export EDITOR\nfi\n'),
      bin: D(usrbin, { note: 'link' }),
      dev: D({
        console: F('', { mode: 'crw--w--w-' }), 'null': F('', { mode: 'crw-rw-rw-' }), tty: F('', { mode: 'crw-rw-rw-' }), kmem: F('', { mode: 'crw-r-----' }),
        dsk: D({ c0t6d0: F('', { mode: 'brw-r-----' }), c1t2d0: F('', { mode: 'brw-r-----' }) }),
        rdsk: D({ c0t6d0: F('', { mode: 'crw-r-----' }), c1t2d0: F('', { mode: 'crw-r-----' }) }),
        vg00: D({ group: F('', { mode: 'crw-r-----' }), lvol1: F('', { mode: 'brw-r-----' }), lvol2: F('', { mode: 'brw-r-----' }), lvol3: F('', { mode: 'brw-r-----' }) }),
        lan0: F('', { mode: 'crw-rw-rw-' }), crt0: F('', { mode: 'crw-rw-rw-' }), ps2kbd: F('', { mode: 'crw-rw-rw-' }), ps2mouse: F('', { mode: 'crw-rw-rw-' })
      }),
      etc: D({
        passwd: F('root:1Qx8bC3QdP7k.:0:3::/:/sbin/sh\ndaemon:*:1:5::/:/sbin/sh\nbin:*:2:2::/usr/bin:/sbin/sh\nsys:*:3:3::/:\nadm:*:4:4::/var/adm:/sbin/sh\nuucp:*:5:3::/var/spool/uucppublic:/usr/lbin/uucp/uucico\nlp:*:9:7::/var/spool/lp:/sbin/sh\nnuucp:*:11:11::/var/spool/uucppublic:/usr/lbin/uucp/uucico\nhpdb:*:27:1:ALLBASE:/:/sbin/sh\nwww:*:30:1::/:\nnobody:*:-2:-2::/:\n'),
        group: F('root::0:root\nother::1:root,hpdb\nbin::2:root,bin\nsys::3:root,uucp\nadm::4:root,adm\ndaemon::5:root,daemon\nmail::6:root\nlp::7:root,lp\ntty::10:\nnuucp::11:nuucp\nusers::20:root\nnogroup:*:-2:\n'),
        hosts: F('# @(#)B.11.11_LRhosts $Revision: 1.9.214.1 $\n#\n# The form for each entry is:\n# <internet address>    <official hostname> <aliases>\n#\n127.0.0.1       localhost       loopback\n192.168.1.20    c200.localdomain c200\n192.168.1.1     gateway\n192.168.1.30    j5600\n192.168.1.31    b2000\n'),
        motd: F('\n\n                    HP-UX 11i (B.11.11)\n\n   Welcome to c200, an HP Visualize C200 workstation.\n\n   Please remember to log out of the desktop when you leave.\n\n'),
        issue: F('\nGenericSysName [HP Release B.11.11] (see /etc/issue)\n'),
        fstab: F('/dev/vg00/lvol3 / vxfs delaylog 0 1\n/dev/vg00/lvol1 /stand hfs defaults 0 1\n/dev/vg00/lvol4 /tmp vxfs delaylog 0 2\n/dev/vg00/lvol5 /home vxfs delaylog 0 2\n/dev/vg00/lvol6 /opt vxfs delaylog 0 2\n/dev/vg00/lvol7 /usr vxfs delaylog 0 2\n/dev/vg00/lvol8 /var vxfs delaylog 0 2\n'),
        inittab: F('init:3:initdefault:\nioin::sysinit:/sbin/ioinitrc >/dev/console 2>&1\ntape::sysinit:/sbin/mtinit > /dev/console 2>&1\nmuxi::sysinit:/sbin/dasetup </dev/console >/dev/console 2>&1 # mux init\nstty::sysinit:/sbin/stty 9600 clocal icanon echo opost onlcr ixon icrnl ignpar </dev/systty\nbrc1::bootwait:/sbin/bcheckrc </dev/console >/dev/console 2>&1 # fsck, etc.\nlink::wait:/sbin/sh -c "/sbin/rm -f /dev/syscon; \\\n                      /sbin/ln /dev/systty /dev/syscon" >/dev/console 2>&1\ncprt::bootwait:/sbin/cat /etc/copyright >/dev/syscon           # legal req\nsqnc::wait:/sbin/rc </dev/console >/dev/console 2>&1        # system init\ncons:123456:respawn:/usr/sbin/getty console console             # system console\n'),
        profile: F('# @(#)B.11.11_LR\n\n# Default (example of) system-wide profile file (/usr/bin/sh initialization).\n\n   trap "" 1 2 3\n   PATH=/usr/bin:/usr/ccs/bin:/usr/contrib/bin\n   MANPATH=/usr/share/man:/usr/contrib/man:/usr/local/man\n   if [ ! -d /usr/sbin ]\n   then\n      PATH=$PATH:/sbin\n   fi\n   export PATH MANPATH\n   if [ -r /etc/TIMEZONE ]\n   then\n      . /etc/TIMEZONE\n   else\n      TZ=MST7MDT\n      export TZ\n   fi\n   trap 1 2 3\n'),
        shells: F('/sbin/sh\n/usr/bin/sh\n/usr/bin/rsh\n/usr/bin/ksh\n/usr/bin/rksh\n/usr/bin/csh\n/usr/bin/keysh\n/usr/dt/bin/dtksh\n'),
        'resolv.conf': F('domain localdomain\nnameserver 192.168.1.1\n'),
        'rc.config.d': D({
          netconf: F('HOSTNAME="c200"\nOPERATING_SYSTEM=HP-UX\nLOOPBACK_ADDRESS=127.0.0.1\n\nINTERFACE_NAME[0]=lan0\nIP_ADDRESS[0]=192.168.1.20\nSUBNET_MASK[0]=255.255.255.0\nBROADCAST_ADDRESS[0]=""\nINTERFACE_STATE[0]=""\nDHCP_ENABLE[0]=0\n\nROUTE_DESTINATION[0]=default\nROUTE_MASK[0]=""\nROUTE_GATEWAY[0]=192.168.1.1\nROUTE_COUNT[0]=1\n'),
          desktop: F('# Desktop configuration\n\nDESKTOP="CDE"\n'),
          nddconf: F('# nddconf\n')
        }),
        dt: D({ config: D({ 'Xconfig': F('Dtlogin.errorLogFile: /var/dt/Xerrors\nDtlogin*language: C\n') }), appconfig: D({}) }),
        copyright: F('                          RESTRICTED RIGHTS LEGEND\n\n Use, duplication, or disclosure by the U.S. Government is subject to\n restrictions as set forth in sub-paragraph (c)(1)(ii) of the Rights in\n Technical Data and Computer Software clause in DFARS 252.227-7013.\n\n\n                          Hewlett-Packard Company\n                          3000 Hanover Street\n                          Palo Alto, CA 94304 U.S.A.\n\n Rights for non-DOD U.S. Government Departments and Agencies are as set\n forth in FAR 52.227-19(c)(1,2).\n')
      }),
      home: D({}),
      'lost+found': D({}, { mode: 'drwxr-xr-x' }),
      opt: D({
        graphics: D({ OpenGL: D({ contrib: D({}), lib: D({}) }), common: D({}) }),
        hpnp: D({ bin: D(bins('hppi jetadmin')) }),
        perl: D({ bin: D(bins('perl perl5.00503')) }),
        netscape: D({ netscape: X() }),
        ifor: D({}), langtools: D({}), audio: D({ bin: D(bins('AudioCP send_sound')) })
      }),
      sbin: D(sbin),
      stand: D({
        vmunix: X({ size: 21452016, mode: '-rwxr-xr-x', o: 'root', g: 'sys' }),
        'vmunix.prev': X({ size: 21430952, mode: '-rwxr-xr-x', o: 'root', g: 'sys' }),
        system: F('*\n* Drivers/Subsystems\n*\nDlkm\nGSCtoPCI\nPCItoPCI\nasio0\nbtlan\ncdfs\nc720\nCentIf\ndiag2\nhpstreams\nklog\nlan2\nlasi\nnfs_client\nnfs_core\nps2\nsad\nsctl\nsdisk\nsio\nstape\ntun\nuipc\nvxadv\nvxbase\nwsio\n\n* Tunable parameters\nmaxuprc\t\t200\nmaxusers\t64\nnproc\t\t1024\n'),
        bootconf: F('l /dev/dsk/c0t6d0\n'),
        kernrel: F('B.11.11\n'),
        ioconfig: X({ size: 2324 })
      }),
      tmp: D({}, { mode: 'drwxrwxrwt' }),
      usr: D({
        bin: D(usrbin),
        sbin: D(bins('sam swinstall swlist swremove kmtune kmsystem mk_kernel useradd userdel groupadd lpadmin lpsched inetd syslogd cron sendmail named nfsd swapinfo ioscan lanadmin', { sam: { a: 'sam' } })),
        dt: D({
          bin: D(dtbin),
          'app-defaults': D({ C: D({ Dtterm: F('*saveLines: 4s\n*mapOnOutput: false\n'), Dtpad: F('*statusLine: True\n') }) }),
          config: D({ 'sys.dtwmrc': F('###\n#\n# DEFAULT CDE DTWM Window Manager Resource Description File\n#\n###\n\nMenu DtRootMenu\n{\n    "Workspace Menu"\tf.title\n    "Programs"\t\tf.menu  ProgramsMenu\n    no-label\t\tf.separator\n    "Shuffle Up"\t\tf.circle_up\n    "Shuffle Down"\tf.circle_down\n    "Refresh"\t\tf.refresh\n    "Minimize/Restore Front Panel"\tf.toggle_frontpanel\n    no-label\t\tf.separator\n    "Restart Workspace Manager..."\tf.restart\n    no-label\t\tf.separator\n    "Log out..."\t\tf.action ExitSession\n}\n'), 'sys.sessions': F('dtsession\n') }),
          lib: D({}), share: D({ backdrops: D({}), palettes: D({}) })
        }),
        lib: D({ 'libc.2': X(), 'libc.sl': X(), 'libm.2': X(), 'libX11.3': X(), 'libXm.2': X(), 'libXt.3': X(), 'libGL.1': X(), X11R6: D({}) }),
        bin_X11: D(x11),
        contrib: D({ bin: D({ X11: D(x11) }), man: D({}) }),
        local: D({ bin: D({}), lib: D({}), src: D({}) }),
        include: D({ 'stdio.h': F('/* stdio.h */\n'), 'stdlib.h': F('/* stdlib.h */\n'), 'unistd.h': F('/* unistd.h */\n'), X11: D({}), Xm: D({}) }),
        share: D({ man: D({ man1: D({}), man1m: D({}), man4: D({}) }), lib: D({}) }),
        ccs: D({ bin: D(bins('make ld as nm strip ar lorder')) }),
        newconfig: D({})
      }),
      var: D({
        adm: D({
          syslog: D({ 'syslog.log': F(syslogText()), 'OLDsyslog.log': F('') }),
          crash: D({}), sw: D({ 'swagent.log': F('') }),
          wtmp: X({ size: 4416, mode: '-rw-rw-r--', o: 'adm', g: 'adm' }), sulog: F('SU 12/04 10:31 + console root-root\n', { mode: '-rw-------' }),
          cron: D({ log: F('! *** cron started ***   pid = 1219 ' + CDE.unixDate(new Date(OLD)) + '\n') })
        }),
        mail: D({}, { mode: 'drwxrwxrwx', g: 'mail' }),
        spool: D({ lp: D({ request: D({}) }), cron: D({ crontabs: D({ root: F('0 3 * * * /usr/sbin/cleanup -c\n') }) }) }),
        tmp: D({}, { mode: 'drwxrwxrwt' }),
        opt: D({}),
        dt: D({ Xerrors: F('XFree86 Version... just kidding.\nX Window System Version 6.2 (HP)\n'), appconfig: D({ appmanager: D({}) }), 'Xpid': F('1832\n') })
      })
    }, { mode: 'drwxr-xr-x' });
  }

  function syslogText() {
    var d = new Date();
    var ts = CDE.MON[d.getMonth()] + ' ' + CDE.pad(d.getDate(), 2, ' ');
    return [
      ts + ' 09:00:01 c200 syslogd: restart',
      ts + ' 09:00:01 c200 vmunix: 0 sba',
      ts + ' 09:00:01 c200 vmunix: 8 ccio',
      ts + ' 09:00:01 c200 vmunix: 10/0 lba',
      ts + ' 09:00:01 c200 vmunix: 10/0/12/0 btlan',
      ts + ' 09:00:01 c200 vmunix: 10/16 gsc_to_lasi',
      ts + ' 09:00:01 c200 vmunix: 10/16/0 c720',
      ts + ' 09:00:01 c200 vmunix: 10/16/0.6.0 sdisk',
      ts + ' 09:00:01 c200 vmunix: 10/16/1 lasi',
      ts + ' 09:00:01 c200 vmunix: 10/16/1/1 asio0',
      ts + ' 09:00:01 c200 vmunix: 10/16/1/7 ps2',
      ts + ' 09:00:01 c200 vmunix: 10/1/0 graph3',
      ts + ' 09:00:01 c200 vmunix: 32 processor',
      ts + ' 09:00:01 c200 vmunix: 49 memory',
      ts + ' 09:00:01 c200 vmunix: System Console is on the Built-In Serial Interface',
      ts + ' 09:00:01 c200 vmunix: Logical volume 64, 0x3 configured as ROOT',
      ts + ' 09:00:01 c200 vmunix: Logical volume 64, 0x2 configured as SWAP',
      ts + ' 09:00:01 c200 vmunix: Logical volume 64, 0x2 configured as DUMP',
      ts + ' 09:00:01 c200 vmunix:     Swap device table:  (start & size given in 512-byte blocks)',
      ts + ' 09:00:01 c200 vmunix:         entry 0 - major is 64, minor is 0x2; start = 0, size = 1048576',
      ts + ' 09:00:01 c200 vmunix: Starting the STREAMS daemons-phase 1',
      ts + ' 09:00:01 c200 vmunix: Create STCP device files',
      ts + ' 09:00:02 c200 vmunix: btlan: Initializing 10/100BASE-TX card at 10/0/12/0....',
      ts + ' 09:00:04 c200 inetd[811]: Reading configuration',
      ts + ' 09:00:05 c200 cron[1219]: ! *** cron started ***',
      ts + ' 09:00:07 c200 /usr/dt/bin/dtlogin[1832]: dtlogin started',
      ''
    ].join('\n');
  }

  function load() {
    var saved = CDE.store.get('fs', null);
    if (saved && saved.v === FS_VERSION && saved.root) root = saved.root;
    else { root = seed(); save(true); }
  }
  function save(now) {
    clearTimeout(saveT);
    var doit = function () { CDE.store.set('fs', { v: FS_VERSION, root: root }); };
    if (now) doit(); else saveT = setTimeout(doit, 300);
  }

  function split(p) { return p.split('/').filter(function (s) { return s.length; }); }
  function resolve(p, cwd) {
    p = p == null ? '' : String(p);
    var home = (CDE.user && CDE.user.home) || '/';
    if (p === '~' || p.indexOf('~/') === 0) p = home + p.slice(1);
    if (p.charAt(0) !== '/') p = (cwd || home) + '/' + p;
    var out = [];
    split(p).forEach(function (s) {
      if (s === '.') return;
      if (s === '..') out.pop(); else out.push(s);
    });
    return '/' + out.join('/');
  }
  function get(p) {
    if (!root) load();
    var n = root;
    var parts = split(p);
    for (var i = 0; i < parts.length; i++) {
      if (!n || n.t !== 'd') return null;
      n = n.c[parts[i]];
    }
    return n || null;
  }
  function parentOf(p) {
    var parts = split(p);
    var name = parts.pop();
    return { dir: get('/' + parts.join('/')), name: name, dirPath: '/' + parts.join('/') };
  }
  function err(msg) { var e = new Error(msg); e.fs = true; return e; }
  function owner() { return (CDE.user && CDE.user.name) || 'root'; }
  function size(n) {
    if (!n) return 0;
    if (n.t === 'd') return 96 + Object.keys(n.c).length * 24;
    if (n.size != null && n.b) return n.size;
    return (n.d || '').length;
  }

  var fs = {
    resolve: resolve,
    get: get,
    exists: function (p) { return !!get(p); },
    isDir: function (p) { var n = get(p); return !!n && n.t === 'd'; },
    list: function (p) {
      var n = get(p);
      if (!n) throw err(p + ': No such file or directory');
      if (n.t !== 'd') throw err(p + ': Not a directory');
      return Object.keys(n.c).sort();
    },
    read: function (p) {
      var n = get(p);
      if (!n) throw err(p + ': No such file or directory');
      if (n.t === 'd') throw err(p + ': Is a directory');
      return n.d || '';
    },
    write: function (p, data, append) {
      var pp = parentOf(p);
      if (!pp.dir || pp.dir.t !== 'd') throw err(p + ': Cannot create the specified file.');
      var n = pp.dir.c[pp.name];
      if (n && n.t === 'd') throw err(p + ': Is a directory');
      if (n && n.b) throw err(p + ': Text file busy');
      if (!n) n = pp.dir.c[pp.name] = F('', { o: owner(), g: 'users', m: Date.now() });
      n.d = append ? (n.d || '') + data : String(data);
      n.m = Date.now();
      save();
      CDE.emit('fs-change', pp.dirPath);
      return n;
    },
    mkdir: function (p, parents) {
      if (parents) {
        var cur = '';
        split(p).forEach(function (s) { cur += '/' + s; if (!get(cur)) fs.mkdir(cur); });
        return;
      }
      var pp = parentOf(p);
      if (!pp.dir) throw err(p + ': No such file or directory');
      if (pp.dir.c[pp.name]) throw err(p + ': File exists');
      pp.dir.c[pp.name] = D({}, { o: owner(), g: 'users', m: Date.now() });
      save();
      CDE.emit('fs-change', pp.dirPath);
    },
    remove: function (p, recursive) {
      if (p === '/') throw err('/: cannot remove root directory');
      var pp = parentOf(p);
      var n = pp.dir && pp.dir.c[pp.name];
      if (!n) throw err(p + ': No such file or directory');
      if (n.t === 'd' && Object.keys(n.c).length && !recursive) throw err(p + ': Directory not empty');
      delete pp.dir.c[pp.name];
      save();
      CDE.emit('fs-change', pp.dirPath);
    },
    move: function (src, dst) {
      var n = get(src);
      if (!n) throw err(src + ': No such file or directory');
      var d = get(dst);
      if (d && d.t === 'd') dst = resolve(parentOf(src).name, dst);
      if ((dst + '/').indexOf(src + '/') === 0) throw err('cannot move ' + src + ' into itself');
      var pd = parentOf(dst);
      if (!pd.dir || pd.dir.t !== 'd') throw err(dst + ': No such file or directory');
      var ps = parentOf(src);
      delete ps.dir.c[ps.name];
      pd.dir.c[pd.name] = n;
      n.m = Date.now();
      save();
      CDE.emit('fs-change', ps.dirPath);
      CDE.emit('fs-change', pd.dirPath);
      return dst;
    },
    copy: function (src, dst) {
      var n = get(src);
      if (!n) throw err(src + ': No such file or directory');
      var d = get(dst);
      if (d && d.t === 'd') dst = resolve(parentOf(src).name, dst);
      var pd = parentOf(dst);
      if (!pd.dir || pd.dir.t !== 'd') throw err(dst + ': No such file or directory');
      var c = JSON.parse(JSON.stringify(n));
      c.m = Date.now(); c.o = owner();
      pd.dir.c[pd.name] = c;
      save();
      CDE.emit('fs-change', pd.dirPath);
      return dst;
    },
    touch: function (p) {
      var n = get(p);
      if (n) { n.m = Date.now(); save(); return; }
      fs.write(p, '');
    },
    size: size,
    stat: function (p) { var n = get(p); return n ? { type: n.t, size: size(n), mtime: n.m, mode: n.mode, owner: n.o, group: n.g, action: n.a, binary: !!n.b } : null; },
    basename: function (p) { var s = split(p); return s.length ? s[s.length - 1] : '/'; },
    dirname: function (p) { var s = split(p); s.pop(); return '/' + s.join('/'); },
    join: function (a, b) { return resolve(b, a); },

    /* Classify a file for icons & opening */
    kind: function (p) {
      var n = get(p);
      if (!n) return 'file';
      if (n.t === 'd') {
        if (CDE.user && p === CDE.user.home) return 'home';
        if (n.group) return 'appgroup';
        return 'folder';
      }
      if (n.a) return 'action';
      if (n.b) return 'exec';
      var name = fs.basename(p);
      if (/\.(c|h|cc|cpp|f|java)$/.test(name) || name === 'Makefile') return 'source';
      if (/\.(sh|ksh|csh)$/.test(name) || /^#!/.test(n.d || '')) return 'script';
      if (/\.(gif|xpm|xbm|bm|pm|png|jpg)$/.test(name)) return 'image';
      if (name === 'core') return 'core';
      return 'text';
    },

    /* Per-user setup on login */
    ensureHome: function (user) {
      var home = user.home;
      if (home === '/') return;
      if (!get('/home')) fs.mkdir('/home');
      if (!get(home)) {
        fs.mkdir(home);
        var files = {
          '.profile': '# @(#)B.11.11_LR\n\n# Default user .profile file (/usr/bin/sh initialization).\n\n# Set up the terminal:\n\tif [ "$TERM" = "" ]\n\tthen\n\t\teval ` tset -s -Q -m \':?hp\' `\n\telse\n\t\teval ` tset -s -Q `\n\tfi\n\tstty erase "^H" kill "^U" intr "^C" eof "^D"\n\tstty hupcl ixon ixoff\n\ttabs\n\n# Set up the search paths:\n\tPATH=$PATH:.\n\n# Set up the shell environment:\n\tset -u\n\ttrap "echo \'logout\'" 0\n\n# Set up the shell variables:\n\tEDITOR=vi\n\texport EDITOR\n',
          '.dtprofile': '##########################################################################\n#\n#  .dtprofile\n#\n#  user personal environment variables\n#\n#  Common Desktop Environment (CDE)\n#\n##########################################################################\n\nDTSOURCEPROFILE=true\n',
          '.Xdefaults': '! X resources for ' + user.name + '\nDtterm*saveLines: 1000\nDtterm*scrollBar: True\n',
          'README': 'Welcome to your account on c200!\n\nThis HP Visualize C200 runs HP-UX 11i (B.11.11) with the\nCommon Desktop Environment.\n\nThings to try:\n  * Click the Terminal in the Personal Applications subpanel\n    (the arrow above the Text Editor on the Front Panel).\n  * Type "help" in a terminal for the list of commands.\n  * Right-click on the backdrop for the Workspace Menu.\n  * Open the Style Manager to change color palettes and backdrops.\n  * Lock the screen with the padlock, log out with EXIT.\n',
          'notes.txt': 'TODO\n----\n- finish the OpenGL viewer demo for the Visualize-fx board\n- ask the sysadmin about the PHSS patch bundle for 11.11\n- order more 9GB disks for the C200\n- back up /home to DDS-3 tape on Friday\n'
        };
        Object.keys(files).forEach(function (f) { fs.write(home + '/' + f, files[f]); });
        fs.mkdir(home + '/projects');
        fs.write(home + '/projects/hello.c', '#include <stdio.h>\n\nint main(int argc, char *argv[])\n{\n    printf("Hello from PA-RISC!\\n");\n    return 0;\n}\n');
        fs.write(home + '/projects/Makefile', 'CC = cc\nCFLAGS = -Ae +O2 +DA2.0\n\nhello: hello.c\n\t$(CC) $(CFLAGS) -o hello hello.c\n\nclean:\n\trm -f hello *.o\n');
        fs.write(home + '/projects/teapot.c', '/* Spinning teapot for the VISUALIZE-fx */\n#include <GL/gl.h>\n#include <GL/glut.h>\n\nstatic float angle = 0.0;\n\nvoid display(void)\n{\n    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);\n    glPushMatrix();\n    glRotatef(angle, 0.0, 1.0, 0.0);\n    glutSolidTeapot(0.6);\n    glPopMatrix();\n    glutSwapBuffers();\n}\n\nvoid idle(void) { angle += 1.0; glutPostRedisplay(); }\n\nint main(int argc, char **argv)\n{\n    glutInit(&argc, argv);\n    glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGB | GLUT_DEPTH);\n    glutCreateWindow("teapot");\n    glutDisplayFunc(display);\n    glutIdleFunc(idle);\n    glEnable(GL_DEPTH_TEST);\n    glEnable(GL_LIGHTING);\n    glEnable(GL_LIGHT0);\n    glutMainLoop();\n    return 0;\n}\n');
        fs.write(home + '/projects/backup.sh', '#!/usr/bin/sh\n# nightly backup to DDS tape\nfbackup -f /dev/rmt/0m -i /home -v\n');
        fs.mkdir(home + '/Mail');
        fs.mkdir(home + '/.dt');
        fs.mkdir(home + '/.dt/Trash');
        fs.mkdir(home + '/.dt/sessions');
        fs.mkdir(home + '/.dt/types');
        fs.mkdir(home + '/.dt/icons');
        fs.mkdir(home + '/.dt/palettes');
      }
      if (!get(home + '/.dt/Trash')) fs.mkdir(home + '/.dt/Trash', true);
      // chown everything under home to the user
      (function chown(n) { n.o = user.name; n.g = 'users'; if (n.t === 'd') Object.keys(n.c).forEach(function (k) { chown(n.c[k]); }); })(get(home));
      get(home).mode = 'drwxr-xr-x';
      save();
    },

    /* Application Manager tree: /var/dt/appconfig/appmanager/<user>-c200-0 */
    buildAppManager: function (user) {
      var base = '/var/dt/appconfig/appmanager';
      if (!get(base)) fs.mkdir(base, true);
      var dir = base + '/' + user.name + '-' + CDE.HOST + '-0';
      var A = function (a) { return F('', { a: a, mode: '-r-xr-xr-x' }); };
      var groups = {
        Desktop_Apps: { Calculator: 'calculator', Calendar: 'calendar', 'File Manager': 'filemanager', 'Help Viewer': 'help', 'Icon Editor': 'iconeditor', Mailer: 'mail', 'Print Manager': 'printer', 'Style Manager': 'style', Terminal: 'terminal', 'Text Editor': 'editor', 'Trash Can': 'trash', 'Application Manager': 'appmgr', 'Create Action': 'createaction' },
        Desktop_Tools: { Xclock: 'clock', Xeyes: 'xeyes', Xterm: 'terminal', Xload: 'xload', 'Reload Actions': 'reloadactions', 'Reload Apps': 'reloadapps', 'Check Spelling': 'spell', 'Compress File': 'compress' },
        Information: { 'Introducing the Desktop': 'help:intro', 'Front Panel Help': 'help:frontpanel', 'Release Notes': 'releasenotes', 'Emulator Notes': 'help:emulator' },
        System_Admin: { SAM: 'sam', GlancePlus: 'glance', 'Software Install': 'swinstall', 'Kernel Configuration': 'kmtune', 'Peripheral Devices': 'ioscan' }
      };
      var c = {};
      Object.keys(groups).forEach(function (g) {
        var kids = {};
        Object.keys(groups[g]).forEach(function (n) { kids[n] = A(groups[g][n]); });
        c[g] = D(kids, { group: true });
      });
      var pp = parentOf(dir);
      pp.dir.c[pp.name] = D(c);
      save();
      return dir;
    },

    reset: function () { root = seed(); save(true); },
    load: load
  };

  CDE.fs = fs;
  load();
})(window.CDE);
