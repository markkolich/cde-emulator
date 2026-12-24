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

/* A POSIX-ish /usr/bin/sh for the emulator: parsing, pipes, redirection and a pile of HP-UX commands */
(function (CDE) {
  'use strict';
  var fs = CDE.fs;

  function Shell(io, opts) {
    opts = opts || {};
    this.io = io;
    var u = opts.user || CDE.user || { name: 'root', home: '/', uid: 0 };
    this.userStack = [];
    this.setUser(u);
    this.cwd = fs.isDir(this.env.HOME) ? this.env.HOME : '/';
    this.env.PWD = this.cwd;
    this.history = [];
    this.status = 0;
    this.intr = false;
    this.tty = opts.tty || '/dev/pts/' + (Shell.nextPty++);
  }
  Shell.nextPty = 1;
  CDE.Shell = Shell;

  Shell.prototype.setUser = function (u) {
    this.user = u;
    this.env = {
      HOME: u.home, USER: u.name, LOGNAME: u.name, PATH: u.uid === 0 ? '/usr/sbin:/usr/bin:/usr/ccs/bin:/usr/contrib/bin:/sbin:/usr/dt/bin:/usr/bin/X11' : '/usr/bin:/usr/ccs/bin:/usr/contrib/bin:/usr/dt/bin:/usr/bin/X11:.',
      SHELL: '/usr/bin/sh', TERM: 'dtterm', DISPLAY: CDE.HOST + ':0', HOST: CDE.HOST, TZ: 'EST5EDT', EDITOR: 'vi', LANG: 'C',
      MANPATH: '/usr/share/man:/usr/contrib/man:/usr/local/man', DTUSERSESSION: u.name + '-' + CDE.HOST + '-0', PWD: this.cwd || u.home
    };
  };
  Shell.prototype.prompt = function () {
    if (this.env.PS1) return this.expandVars(this.env.PS1);
    return CDE.HOST + ':' + this.cwd + (this.user.uid === 0 ? ' # ' : ' $ ');
  };
  Shell.prototype.interrupt = function () { this.intr = true; };

  /* ---------- Tokenizer ---------- */
  Shell.prototype.expandVars = function (s) {
    var env = this.env, self = this;
    return s.replace(/\$(\{(\w+)\}|(\w+)|\?|\$)/g, function (m, a, b, c) {
      if (m === '$?') return String(self.status);
      if (m === '$$') return '2314';
      var k = b || c;
      if (k === 'PWD') return self.cwd;
      return env[k] != null ? env[k] : '';
    });
  };
  Shell.prototype.tokenize = function (line) {
    var toks = [], cur = '', quoted = false, has = false, i = 0, c;
    var self = this;
    function push() { if (has) toks.push({ t: 'w', v: cur, q: quoted }); cur = ''; quoted = false; has = false; }
    while (i < line.length) {
      c = line.charAt(i);
      if (c === '\\' && i + 1 < line.length) { cur += line.charAt(i + 1); has = true; quoted = true; i += 2; continue; }
      if (c === "'") { var j = line.indexOf("'", i + 1); if (j < 0) j = line.length; cur += line.slice(i + 1, j); has = true; quoted = true; i = j + 1; continue; }
      if (c === '"') {
        var k = i + 1, buf = '';
        while (k < line.length && line.charAt(k) !== '"') { if (line.charAt(k) === '\\' && k + 1 < line.length) { buf += line.charAt(k + 1); k += 2; } else buf += line.charAt(k++); }
        cur += self.expandVars(buf); has = true; quoted = true; i = k + 1; continue;
      }
      if (c === '#' && !has) break;
      if (/\s/.test(c)) { push(); i++; continue; }
      var two = line.substr(i, 2);
      if (two === '&&' || two === '||' || two === '>>' || two === '2>') {
        if (two === '2>' && has) { cur += c; has = true; i++; continue; }
        push(); toks.push({ t: 'op', v: two }); i += 2;
        if (two === '2>' && line.charAt(i) === '&') { toks.pop(); toks.push({ t: 'op', v: '2>&' }); i++; }
        continue;
      }
      if (c === '|' || c === ';' || c === '>' || c === '<' || c === '&') { push(); toks.push({ t: 'op', v: c }); i++; continue; }
      if (c === '$') {
        var m = /^\$(\{\w+\}|\w+|\?|\$)/.exec(line.slice(i));
        if (m) { cur += self.expandVars(m[0]); has = true; i += m[0].length; continue; }
      }
      if (c === '~' && !has && (i + 1 >= line.length || /[\/\s]/.test(line.charAt(i + 1)))) { cur += self.env.HOME; has = true; i++; continue; }
      cur += c; has = true; i++;
    }
    push();
    return toks;
  };
  Shell.prototype.glob = function (word) {
    if (!/[*?\[]/.test(word)) return [word];
    var abs = word.charAt(0) === '/';
    var dir = word.indexOf('/') >= 0 ? word.slice(0, word.lastIndexOf('/')) || '/' : '';
    var pat = word.slice(word.lastIndexOf('/') + 1);
    var rdir = fs.resolve(dir || '.', this.cwd);
    var re = new RegExp('^' + pat.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    var names;
    try { names = fs.list(rdir); } catch (e) { return [word]; }
    var hits = names.filter(function (n) { return re.test(n) && (n.charAt(0) !== '.' || pat.charAt(0) === '.'); });
    if (!hits.length) return [word];
    return hits.map(function (n) { return dir ? (dir === '/' && abs ? '/' + n : dir + '/' + n) : n; });
  };

  /* ---------- Execution ---------- */
  Shell.prototype.exec = function (line) {
    var self = this;
    line = line.replace(/\s+$/, '');
    if (!line.trim()) return Promise.resolve();
    if (/^!!$/.test(line.trim()) && this.history.length) { line = this.history[this.history.length - 1]; this.io.write(line + '\n'); }
    this.history.push(line);
    this.intr = false;
    var toks = this.tokenize(line);
    // split into and/or lists
    var lists = [], cur = [], conn = ';';
    toks.forEach(function (t) {
      if (t.t === 'op' && (t.v === ';' || t.v === '&&' || t.v === '||' || t.v === '&')) { lists.push({ conn: conn, toks: cur }); cur = []; conn = t.v === '&' ? ';' : t.v; }
      else cur.push(t);
    });
    lists.push({ conn: conn, toks: cur });
    var p = Promise.resolve();
    lists.forEach(function (l) {
      p = p.then(function () {
        if (!l.toks.length || self.exited) return;
        if (self.intr) return;
        if (l.conn === '&&' && self.status !== 0) return;
        if (l.conn === '||' && self.status === 0) return;
        return self.runPipeline(l.toks);
      });
    });
    return p.catch(function (e) { self.io.write('sh: ' + (e.message || e) + '\n'); self.status = 1; });
  };

  Shell.prototype.runPipeline = function (toks) {
    var self = this;
    var stages = [[]];
    toks.forEach(function (t) { if (t.t === 'op' && t.v === '|') stages.push([]); else stages[stages.length - 1].push(t); });
    var input = null;
    var p = Promise.resolve();
    stages.forEach(function (st, idx) {
      p = p.then(function () {
        var last = idx === stages.length - 1;
        // redirections
        var args = [], outFile = null, append = false, inFile = null, errNull = false;
        for (var i = 0; i < st.length; i++) {
          var t = st[i];
          if (t.t === 'op') {
            var nxt = st[i + 1];
            if (t.v === '2>&') { i++; continue; }
            if (!nxt || nxt.t !== 'w') throw new Error('Syntax error: `' + t.v + '\' unexpected');
            if (t.v === '>' || t.v === '>>') { outFile = fs.resolve(nxt.v, self.cwd); append = t.v === '>>'; }
            else if (t.v === '<') inFile = fs.resolve(nxt.v, self.cwd);
            else if (t.v === '2>') errNull = true;
            i++;
            continue;
          }
          if (!t.q) self.glob(t.v).forEach(function (g) { args.push(g); }); else args.push(t.v);
        }
        if (inFile) { try { input = fs.read(inFile); } catch (e) { self.io.write('sh: ' + inFile + ': Cannot open\n'); self.status = 1; return; } }
        var buf = '';
        var toBuf = !last || outFile;
        var ctx = {
          stdin: input,
          out: function (s) { if (toBuf) buf += s; else self.io.write(s); },
          err: function (s) { if (!errNull) self.io.write(s); },
          piped: !last || !!outFile
        };
        return Promise.resolve(self.runCommand(args, ctx)).then(function (code) {
          self.status = code == null ? 0 : code;
          if (outFile) {
            if (outFile === '/dev/null') { input = ''; return; }
            try { fs.write(outFile, buf, append); } catch (e) { self.io.write('sh: ' + outFile + ': Cannot create the specified file.\n'); self.status = 1; }
            input = '';
          } else input = buf;
        });
      });
    });
    return p;
  };

  Shell.prototype.runCommand = function (args, ctx) {
    if (!args.length) return 0;
    // variable assignments
    var self = this;
    while (args.length && /^[A-Za-z_]\w*=/.test(args[0])) {
      var kv = args.shift(); var eq = kv.indexOf('=');
      self.env[kv.slice(0, eq)] = kv.slice(eq + 1);
    }
    if (!args.length) return 0;
    var name = args[0];
    if (ALIASES[name]) { args = ALIASES[name].concat(args.slice(1)); name = args[0]; }
    if (name.indexOf('/') >= 0) {
      var p = fs.resolve(name, this.cwd);
      var st = fs.stat(p);
      if (!st) { ctx.err('sh: ' + name + ':  not found.\n'); return 127; }
      if (st.type === 'd') { ctx.err('sh: ' + name + ': cannot execute.\n'); return 126; }
      if (st.action) { CDE.launch(st.action, { args: args.slice(1), cwd: this.cwd }); return 0; }
      var base = fs.basename(p);
      if (CMDS[base] && st.binary) name = base;
      else if (st.binary) { ctx.err('sh: ' + name + ': Execute permission denied.\n'); return 126; }
      else if (/x/.test(st.mode) || /\.sh$/.test(base) || /^#!/.test(fs.read(p))) return this.runScript(p, ctx);
      else { ctx.err('sh: ' + name + ': Execute permission denied.\n'); return 126; }
    }
    var fn = CMDS[name];
    if (!fn) { ctx.err('sh: ' + name + ':  not found.\n'); return 127; }
    try {
      return fn.call(this, args.slice(1), ctx, name);
    } catch (e) {
      ctx.err(name + ': ' + (e.message || e) + '\n');
      return 1;
    }
  };
  Shell.prototype.runScript = function (p, ctx) {
    var self = this;
    var lines = fs.read(p).split('\n').filter(function (l) { return l.trim() && !/^\s*#/.test(l); });
    var pr = Promise.resolve();
    lines.forEach(function (l) { pr = pr.then(function () { if (!self.intr) return self.exec(l); }); });
    return pr.then(function () { return self.status; });
  };

  Shell.prototype.complete = function (line) {
    var m = /(\S*)$/.exec(line);
    var word = m[1];
    var isCmd = !/\S\s/.test(line.slice(0, line.length - word.length) + ' ') || line.trim() === word;
    var dir = word.indexOf('/') >= 0 ? word.slice(0, word.lastIndexOf('/') + 1) : '';
    var pre = word.slice(dir.length);
    var cands = [];
    if (isCmd && !dir) cands = Object.keys(CMDS).concat(Object.keys(ALIASES)).filter(function (c) { return c.indexOf(pre) === 0; });
    else {
      var rd = fs.resolve(dir.replace(/^~/, this.env.HOME) || '.', this.cwd);
      try { cands = fs.list(rd).filter(function (n) { return n.indexOf(pre) === 0 && (pre.charAt(0) === '.' || n.charAt(0) !== '.'); }).map(function (n) { return fs.isDir(fs.resolve(n, rd)) ? n + '/' : n; }); } catch (e) { cands = []; }
    }
    cands.sort();
    if (!cands.length) return { line: line, list: [] };
    var common = cands[0];
    cands.forEach(function (c) { while (c.indexOf(common) !== 0) common = common.slice(0, -1); });
    var add = common.slice(pre.length);
    if (cands.length === 1 && !/\/$/.test(cands[0])) add += ' ';
    return { line: line + add, list: cands.length > 1 && !add ? cands : [] };
  };

  /* ---------- helpers ---------- */
  function readInput(sh, args, ctx) {
    if (!args.length) return ctx.stdin || '';
    return args.map(function (a) { return fs.read(fs.resolve(a, sh.cwd)); }).join('');
  }
  function flags(args) {
    var f = {}, rest = [];
    args.forEach(function (a) {
      if (/^-[A-Za-z0-9]+$/.test(a) && rest.length === 0) a.slice(1).split('').forEach(function (c) { f[c] = true; });
      else rest.push(a);
    });
    return { f: f, rest: rest };
  }
  function lpad(s, n) { s = String(s); while (s.length < n) s = ' ' + s; return s; }
  function rpad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function columns(names, width) {
    if (!names.length) return '';
    var w = names.reduce(function (m, n) { return Math.max(m, n.length); }, 0) + 2;
    var cols = Math.max(1, Math.floor(width / w));
    var rows = Math.ceil(names.length / cols);
    var out = '';
    for (var r = 0; r < rows; r++) {
      var line = '';
      for (var c = 0; c < cols; c++) { var n = names[c * rows + r]; if (n != null) line += (c < cols - 1 && names[(c + 1) * rows + r] != null) ? rpad(n, w) : n; }
      out += line + '\n';
    }
    return out;
  }
  function uptimeStr() {
    var d = new Date();
    var up = Math.floor((Date.now() - CDE.bootTime) / 60000) + 3 * 1440 + 192;
    var days = Math.floor(up / 1440), h = Math.floor((up % 1440) / 60), m = up % 60;
    var hr = d.getHours() % 12 || 12;
    var users = CDE.wm ? 1 + CDE.wm.windows.filter(function (w) { return w.app === 'terminal'; }).length : 1;
    return '  ' + hr + ':' + CDE.pad(d.getMinutes()) + (d.getHours() < 12 ? 'am' : 'pm') + '  up ' + days + ' days, ' + lpad(h, 2) + ':' + CDE.pad(m) + ',  ' + users + ' users,  load average: 0.' + CDE.pad(4 + Math.floor(Math.random() * 6)) + ', 0.06, 0.05';
  }
  function sleep(sh, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function tick() { if (sh.intr || Date.now() - t0 >= ms) res(); else setTimeout(tick, 50); })();
    });
  }

  var ALIASES = { ll: ['ls', '-l'], dir: ['ls', '-l'], xterm: ['dtterm'], view: ['vi'], ksh: ['sh'], csh: ['sh'], dtksh: ['sh'], printenv: ['env'], pg: ['more'], logout: ['exit'] };

  var IOSCAN = [
    'Class     I  H/W Path       Driver      S/W State   H/W Type     Description',
    '===========================================================================',
    'root      0                 root        CLAIMED     BUS_NEXUS',
    'bc        0  8              ccio        CLAIMED     BUS_NEXUS    I/O Adapter',
    'graphics  0  8/0/0          graph3      CLAIMED     INTERFACE    Graphics (VISUALIZE-fx4)',
    'bc        1  10             ccio        CLAIMED     BUS_NEXUS    I/O Adapter',
    'ext_bus   0  10/0           c720        CLAIMED     INTERFACE    GSC add-on Fast/Wide SCSI Interface',
    'target    0  10/0.6         tgt         CLAIMED     DEVICE',
    'disk      0  10/0.6.0       sdisk       CLAIMED     DEVICE       SEAGATE ST39173WC',
    'ba        0  10/16          bus_adapter CLAIMED     BUS_NEXUS    Core I/O Adapter',
    'ext_bus   1  10/16/0        CentIf      CLAIMED     INTERFACE    Built-in Parallel Interface',
    'audio     0  10/16/1        audio       CLAIMED     INTERFACE    Built-in Audio',
    'tty       0  10/16/4        asio0       CLAIMED     INTERFACE    Built-in RS-232C',
    'ext_bus   2  10/16/5        c720        CLAIMED     INTERFACE    Built-in SCSI',
    'target    1  10/16/5.2      tgt         CLAIMED     DEVICE',
    'disk      1  10/16/5.2.0    sdisk       CLAIMED     DEVICE       TOSHIBA CD-ROM XM-5701TA',
    'target    2  10/16/5.6      tgt         CLAIMED     DEVICE',
    'disk      2  10/16/5.6.0    sdisk       CLAIMED     DEVICE       SEAGATE ST34572N',
    'lan       0  10/16/6        lan2        CLAIMED     INTERFACE    Built-in LAN',
    'ps2       0  10/16/7        ps2         CLAIMED     INTERFACE    Built-in Keyboard/Mouse',
    'processor 0  32             processor   CLAIMED     PROCESSOR    Processor',
    'memory    0  49             memory      CLAIMED     MEMORY       Memory',
    ''
  ].join('\n');

  var MAN = {
    ls: 'ls(1)\n\nNAME\n     ls, l, ll, lsf, lsr, lsx - list contents of directories\n\nSYNOPSIS\n     ls [-abcdefgilmnopqrstuxACFLR1] [names]\n\nDESCRIPTION\n     For each directory argument, ls lists the contents of the directory.\n     For each file argument, ls repeats its name and any other information\n     requested.  The -l option lists in long format.\n',
    sh: 'sh-posix(1)\n\nNAME\n     sh - shell, the standard/job control shell and command programming\n     language\n\nDESCRIPTION\n     sh is a command programming language that executes commands read\n     from a terminal or a file.  This emulated shell supports pipelines (|),\n     lists (; && ||), redirection (> >> <), variables and filename\n     generation (* ?).\n',
    ioscan: 'ioscan(1M)\n\nNAME\n     ioscan - scan the I/O system\n\nSYNOPSIS\n     /usr/sbin/ioscan [-k|-u] [-d driver|-C class] [-I instance] [-H hw_path]\n          [-f[-n]|-F[-n]] [devfile]\n\nDESCRIPTION\n     ioscan scans system hardware, usable I/O system devices, or kernel I/O\n     system data structures as appropriate, and lists the results.\n',
    bdf: 'bdf(1M)\n\nNAME\n     bdf - report number of free disk blocks (Berkeley version)\n\nSYNOPSIS\n     /usr/bin/bdf [-b] [-i] [-l] [-t type | [filesystem|file] ... ]\n',
    dtterm: 'dtterm(1)\n\nNAME\n     dtterm - emulate a terminal window\n\nDESCRIPTION\n     The dtterm utility provides runtime support of legacy applications\n     written for terminals conforming to ANSI X3.64-1979 and ISO 6429:1992(E).\n',
    shutdown: 'shutdown(1M)\n\nNAME\n     shutdown - terminate all processing\n\nSYNOPSIS\n     /sbin/shutdown [-h|-r] [-y] [grace]\n\nDESCRIPTION\n     The shutdown command is part of the HP-UX system operation procedures.\n     Its primary function is to terminate all currently running processes\n     in an orderly and cautious manner.  -h halts the system, -r reboots it.\n'
  };

  function permDenied(ctx, cmd) { ctx.err(cmd + ': Must be superuser.\n'); return 1; }

  var CMDS = {
    help: function (a, ctx) {
      ctx.out('Commands available in this emulated HP-UX 11.11 shell:\n\n' + columns(Object.keys(CMDS).concat(Object.keys(ALIASES)).sort(), this.io.cols ? this.io.cols() : 80) +
        '\nDesktop clients (dtterm, dtpad, dtfile, dtcalc, dtcm, dtstyle, dtmail, dthelpview, xclock, xeyes)\nopen in new windows.  Pipes, redirection, ; && || and * globbing work.\n');
    },
    echo: function (a, ctx) {
      var nl = true;
      if (a[0] === '-n') { nl = false; a = a.slice(1); }
      var s = a.join(' ');
      if (/\\c/.test(s)) { nl = false; s = s.replace(/\\c.*$/, ''); }
      s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
      ctx.out(s + (nl ? '\n' : ''));
    },
    pwd: function (a, ctx) { ctx.out(this.cwd + '\n'); },
    cd: function (a, ctx) {
      var t = a[0] == null ? this.env.HOME : (a[0] === '-' ? (this.oldpwd || this.cwd) : a[0]);
      var p = fs.resolve(t, this.cwd);
      var n = fs.get(p);
      if (!n) { ctx.err('sh: ' + t + ':  not found.\n'); return 1; }
      if (n.t !== 'd') { ctx.err('sh: ' + t + ': Not a directory.\n'); return 1; }
      this.oldpwd = this.cwd; this.cwd = p; this.env.PWD = p;
      if (a[0] === '-') ctx.out(p + '\n');
    },
    ls: function (args, ctx) {
      var sh = this, o = flags(args), f = o.f;
      var targets = o.rest.length ? o.rest : ['.'];
      var out = '', first = true;
      var files = [], dirs = [];
      targets.forEach(function (t) {
        var p = fs.resolve(t, sh.cwd), n = fs.get(p);
        if (!n) { ctx.err(t + ' not found\n'); return; }
        if (n.t === 'd' && !f.d) dirs.push([t, p]); else files.push([t, p]);
      });
      function fmt(entries) {
        if (f.l || f.n) {
          var tot = 0;
          var lines = entries.map(function (e) {
            var st = fs.stat(e[1]); tot += Math.ceil(st.size / 1024) * 2;
            var name = e[0] + (f.F ? (st.type === 'd' ? '/' : /x/.test(st.mode) ? '*' : '') : '');
            return (st.mode || '-rw-r--r--') + lpad(st.type === 'd' ? 2 : 1, 4) + ' ' + rpad(f.n ? (st.owner === 'root' ? 0 : 101) : (st.owner || 'root'), 10) + ' ' + rpad(f.n ? 20 : (st.group || 'sys'), 8) + lpad(st.size, 9) + ' ' + CDE.lsDate(st.mtime) + ' ' + name;
          });
          return { lines: lines.join('\n') + (lines.length ? '\n' : ''), total: tot };
        }
        var names = entries.map(function (e) { var st = fs.stat(e[1]); return e[0] + (f.F ? (st.type === 'd' ? '/' : /x/.test(st.mode) ? '*' : '') : ''); });
        return { lines: (f['1'] || ctx.piped) ? names.join('\n') + (names.length ? '\n' : '') : columns(names, sh.io.cols ? sh.io.cols() : 80) };
      }
      if (files.length) { out += fmt(files).lines; first = false; }
      dirs.forEach(function (d) {
        var names = fs.list(d[1]).filter(function (n) { return f.a || f.A || n.charAt(0) !== '.'; });
        if (f.a) names = ['.', '..'].concat(names);
        if (f.t) names.sort(function (x, y) { return (fs.stat(fs.resolve(y, d[1])) || {}).mtime - (fs.stat(fs.resolve(x, d[1])) || {}).mtime; });
        if (f.r) names.reverse();
        var r = fmt(names.map(function (n) { return [n, fs.resolve(n, d[1])]; }));
        if (dirs.length + files.length > 1) out += (first ? '' : '\n') + d[0] + ':\n';
        if (f.l || f.n) out += 'total ' + r.total + '\n';
        out += r.lines;
        first = false;
      });
      ctx.out(out);
      return 0;
    },
    cat: function (a, ctx) {
      var sh = this, rc = 0;
      if (!a.length) { ctx.out(ctx.stdin || ''); return 0; }
      a.forEach(function (f) {
        if (f === '-n') return;
        var p = fs.resolve(f, sh.cwd), n = fs.get(p);
        if (!n) { ctx.err('cat: Cannot open ' + f + ': No such file or directory\n'); rc = 2; return; }
        if (n.t === 'd') { ctx.err('cat: Cannot open ' + f + ': Is a directory\n'); rc = 2; return; }
        if (n.b) { ctx.out('\u0002\u0010\u0001\u0007\u0000\u0000\u0000\u0000  ' + '[binary SOM executable for PA-RISC 2.0, ' + fs.size(n) + ' bytes]\n'); return; }
        ctx.out(n.d);
      });
      return rc;
    },
    more: function (a, ctx) { return CMDS.cat.call(this, a, ctx); },
    head: function (a, ctx) {
      var n = 10, rest = [];
      for (var i = 0; i < a.length; i++) { if (a[i] === '-n') n = +a[++i]; else if (/^-\d+$/.test(a[i])) n = +a[i].slice(1); else rest.push(a[i]); }
      var lines = readInput(this, rest, ctx).split('\n'); if (lines[lines.length - 1] === '') lines.pop();
      ctx.out(lines.slice(0, n).join('\n') + (lines.length ? '\n' : ''));
    },
    tail: function (a, ctx) {
      var n = 10, rest = [];
      for (var i = 0; i < a.length; i++) { if (a[i] === '-n') n = +a[++i]; else if (/^-\d+$/.test(a[i])) n = +a[i].slice(1); else if (a[i] !== '-f') rest.push(a[i]); }
      var lines = readInput(this, rest, ctx).split('\n'); if (lines[lines.length - 1] === '') lines.pop();
      ctx.out(lines.slice(-n).join('\n') + (lines.length ? '\n' : ''));
    },
    wc: function (a, ctx) {
      var o = flags(a), s = readInput(this, o.rest, ctx);
      var l = (s.match(/\n/g) || []).length, w = (s.match(/\S+/g) || []).length, c = s.length;
      var any = o.f.l || o.f.w || o.f.c;
      var parts = [];
      if (!any || o.f.l) parts.push(lpad(l, 7)); if (!any || o.f.w) parts.push(lpad(w, 7)); if (!any || o.f.c) parts.push(lpad(c, 7));
      ctx.out(parts.join(' ') + (o.rest.length ? ' ' + o.rest.join(' ') : '') + '\n');
    },
    grep: function (a, ctx) {
      var o = flags(a), f = o.f;
      var pat = o.rest.shift();
      if (pat == null) { ctx.err('usage: grep [-E|-F] [-c|-l|-q] [-bhinsvwx] pattern [file ...]\n'); return 2; }
      var re; try { re = new RegExp(pat, f.i ? 'i' : ''); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f.i ? 'i' : ''); }
      var sh = this, count = 0, outp = '';
      var srcs = o.rest.length ? o.rest : [null];
      srcs.forEach(function (file) {
        var text;
        if (file == null) text = ctx.stdin || '';
        else { try { text = fs.read(fs.resolve(file, sh.cwd)); } catch (e) { ctx.err('grep: can\'t open ' + file + '\n'); return; } }
        text.split('\n').forEach(function (line, i, arr) {
          if (i === arr.length - 1 && line === '') return;
          if (re.test(line) !== !!f.v) { count++; outp += (srcs.length > 1 ? file + ':' : '') + (f.n ? (i + 1) + ':' : '') + line + '\n'; }
        });
      });
      ctx.out(f.c ? count + '\n' : outp);
      return count ? 0 : 1;
    },
    sort: function (a, ctx) {
      var o = flags(a), lines = readInput(this, o.rest, ctx).split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      lines.sort(o.f.n ? function (x, y) { return parseFloat(x) - parseFloat(y); } : undefined);
      if (o.f.r) lines.reverse();
      ctx.out(lines.join('\n') + (lines.length ? '\n' : ''));
    },
    uniq: function (a, ctx) {
      var lines = readInput(this, a, ctx).split('\n'), out = [];
      if (lines[lines.length - 1] === '') lines.pop();
      lines.forEach(function (l) { if (out[out.length - 1] !== l) out.push(l); });
      ctx.out(out.join('\n') + (out.length ? '\n' : ''));
    },
    tee: function (a, ctx) { var sh = this; a.forEach(function (f) { fs.write(fs.resolve(f, sh.cwd), ctx.stdin || ''); }); ctx.out(ctx.stdin || ''); },
    touch: function (a, ctx) { var sh = this; a.forEach(function (f) { try { fs.touch(fs.resolve(f, sh.cwd)); } catch (e) { ctx.err('touch: ' + f + ' cannot create\n'); } }); },
    mkdir: function (a, ctx) {
      var o = flags(a), sh = this, rc = 0;
      o.rest.forEach(function (d) { try { fs.mkdir(fs.resolve(d, sh.cwd), o.f.p); } catch (e) { ctx.err('mkdir: cannot create ' + d + ': ' + e.message.split(': ').pop() + '\n'); rc = 2; } });
      return rc;
    },
    rmdir: function (a, ctx) {
      var sh = this, rc = 0;
      a.forEach(function (d) {
        var p = fs.resolve(d, sh.cwd);
        if (!fs.isDir(p)) { ctx.err('rmdir: ' + d + ': Not a directory\n'); rc = 2; return; }
        try { fs.remove(p, false); } catch (e) { ctx.err('rmdir: ' + d + ': Directory not empty\n'); rc = 2; }
      });
      return rc;
    },
    rm: function (a, ctx) {
      var o = flags(a), sh = this, rc = 0;
      o.rest.forEach(function (f) {
        var p = fs.resolve(f, sh.cwd), n = fs.get(p);
        if (!n) { if (!o.f.f) { ctx.err('rm: ' + f + ' non-existent\n'); rc = 2; } return; }
        if (sh.user.uid !== 0 && (n.o === 'root' || n.o === 'bin')) { ctx.err('rm: ' + f + ' not removed.  Permission denied\n'); rc = 2; return; }
        if (n.t === 'd' && !o.f.r && !o.f.R) { ctx.err('rm: ' + f + ' directory\n'); rc = 2; return; }
        fs.remove(p, true);
      });
      return rc;
    },
    cp: function (a, ctx) {
      var o = flags(a), sh = this;
      if (o.rest.length < 2) { ctx.err('Usage: cp [-f|-i] [-p] [-S] [-e warn|force|ignore] source_file target_file\n'); return 2; }
      var dst = fs.resolve(o.rest.pop(), sh.cwd);
      o.rest.forEach(function (s) {
        var p = fs.resolve(s, sh.cwd);
        if (fs.isDir(p) && !o.f.r && !o.f.R) { ctx.err('cp: ' + s + ': is a directory\n'); return; }
        try { fs.copy(p, dst); } catch (e) { ctx.err('cp: cannot access ' + s + '\n'); }
      });
    },
    mv: function (a, ctx) {
      var o = flags(a), sh = this;
      if (o.rest.length < 2) { ctx.err('Usage: mv [-f] [-i] [-e warn|force|ignore] f1 f2\n'); return 2; }
      var dst = fs.resolve(o.rest.pop(), sh.cwd);
      o.rest.forEach(function (s) { try { fs.move(fs.resolve(s, sh.cwd), dst); } catch (e) { ctx.err('mv: ' + e.message + '\n'); } });
    },
    ln: function (a, ctx) { return CMDS.cp.call(this, a.filter(function (x) { return x !== '-s'; }), ctx); },
    chmod: function (a, ctx) {
      var mode = a[0], sh = this;
      a.slice(1).forEach(function (f) {
        var n = fs.get(fs.resolve(f, sh.cwd));
        if (!n) { ctx.err('chmod: can\'t access ' + f + '\n'); return; }
        var cur = n.mode || '-rw-r--r--';
        if (/^[0-7]{3,4}$/.test(mode)) {
          var s = cur.charAt(0), m = mode.slice(-3);
          for (var i = 0; i < 3; i++) { var d = +m.charAt(i); s += (d & 4 ? 'r' : '-') + (d & 2 ? 'w' : '-') + (d & 1 ? 'x' : '-'); }
          n.mode = s;
        } else if (/\+x/.test(mode)) n.mode = cur.replace(/^(.)(..).(..).(..)./, '$1$2x$3x$4x');
        else if (/-x/.test(mode)) n.mode = cur.replace(/x/g, '-');
        fs.touch(fs.resolve(f, sh.cwd));
      });
    },
    chown: function (a, ctx) { if (this.user.uid !== 0) { ctx.err('chown: can\'t change ownership of ' + (a[1] || '') + ': Not owner\n'); return 1; } },
    find: function (a, ctx) {
      var start = a[0] && a[0].charAt(0) !== '-' ? a[0] : '.';
      var ni = a.indexOf('-name'), pat = ni >= 0 ? a[ni + 1] : null;
      var ti = a.indexOf('-type'), type = ti >= 0 ? a[ti + 1] : null;
      var re = pat ? new RegExp('^' + pat.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$') : null;
      var base = fs.resolve(start, this.cwd), out = '', count = 0;
      (function walk(p, disp) {
        if (count++ > 4000) return;
        var n = fs.get(p);
        if (!n) return;
        var name = fs.basename(p);
        if ((!re || re.test(name)) && (!type || (type === 'd') === (n.t === 'd'))) out += disp + '\n';
        if (n.t === 'd') Object.keys(n.c).sort().forEach(function (k) { walk(p === '/' ? '/' + k : p + '/' + k, disp === '/' ? '/' + k : disp + '/' + k); });
      })(base, start);
      ctx.out(out);
    },
    file: function (a, ctx) {
      var sh = this;
      a.forEach(function (f) {
        var p = fs.resolve(f, sh.cwd), n = fs.get(p), k = fs.kind(p), d;
        if (!n) d = 'cannot open';
        else if (n.t === 'd') d = 'directory';
        else if (n.a) d = 'CDE action';
        else if (n.b) d = 'PA-RISC2.0 shared executable dynamically linked';
        else d = { source: 'c program text', script: 'commands text', text: n.d ? 'ascii text' : 'empty' }[k] || 'data';
        ctx.out(f + ':\t' + d + '\n');
      });
    },
    du: function (a, ctx) {
      var o = flags(a), p = fs.resolve(o.rest[0] || '.', this.cwd);
      var tot = 0;
      (function walk(n) { tot += Math.ceil(fs.size(n) / 512); if (n.t === 'd') Object.keys(n.c).forEach(function (k) { walk(n.c[k]); }); })(fs.get(p) || { t: 'f', d: '' });
      ctx.out(tot + '\t' + (o.rest[0] || '.') + '\n');
    },
    date: function (a, ctx) { ctx.out(CDE.unixDate() + '\n'); },
    cal: function (a, ctx) {
      var d = new Date(), m = a.length === 2 ? +a[0] - 1 : (a.length === 1 ? -1 : d.getMonth()), y = a.length ? +a[a.length - 1] : d.getFullYear();
      function month(mm, yy) {
        var title = CDE.MONTHS[mm] + ' ' + yy;
        var s = lpad(title, Math.floor((20 + title.length) / 2)) + '\n Su Mo Tu We Th Fr Sa\n';
        var first = new Date(yy, mm, 1).getDay(), days = new Date(yy, mm + 1, 0).getDate(), line = '';
        for (var i = 0; i < first; i++) line += '   ';
        for (var dd = 1; dd <= days; dd++) { line += lpad(dd, 3); if ((first + dd) % 7 === 0) { s += line + '\n'; line = ''; } }
        if (line) s += line + '\n';
        return s;
      }
      if (m < 0) { var all = ''; for (var i = 0; i < 12; i++) all += month(i, y) + '\n'; ctx.out(all); }
      else ctx.out(month(m, y));
    },
    uname: function (a, ctx) {
      var f = flags(a).f;
      var parts = { s: 'HP-UX', n: CDE.HOST, r: CDE.OSREL, v: 'U', m: '9000/780', i: '2012345678', l: 'unlimited-user license' };
      if (f.a) { ctx.out([parts.s, parts.n, parts.r, parts.v, parts.m, parts.i, parts.l].join(' ') + '\n'); return; }
      var out = [];
      'snrvmil'.split('').forEach(function (k) { if (f[k]) out.push(parts[k]); });
      ctx.out((out.length ? out.join(' ') : 'HP-UX') + '\n');
    },
    model: function (a, ctx) { ctx.out(CDE.MODEL + '\n'); },
    hostname: function (a, ctx) { ctx.out(CDE.HOST + '\n'); },
    whoami: function (a, ctx) { ctx.out(this.user.name + '\n'); },
    id: function (a, ctx) { var u = this.user; ctx.out('uid=' + u.uid + '(' + u.name + ') gid=' + (u.uid === 0 ? '3(sys)' : '20(users)') + '\n'); },
    groups: function (a, ctx) { ctx.out(this.user.uid === 0 ? 'sys root other bin adm daemon mail lp tty users\n' : 'users\n'); },
    who: function (a, ctx) {
      var u = CDE.user ? CDE.user.name : this.user.name, t = new Date(CDE.loginTime || Date.now());
      var when = CDE.MON[t.getMonth()] + ' ' + CDE.pad(t.getDate(), 2, ' ') + ' ' + CDE.pad(t.getHours()) + ':' + CDE.pad(t.getMinutes());
      if (a.join(' ') === 'am i') { ctx.out(rpad(u, 10) + ' ' + rpad(this.tty.replace('/dev/', ''), 12) + ' ' + when + '\n'); return; }
      var lines = [rpad(u, 10) + ' ' + rpad('console', 12) + ' ' + when];
      if (CDE.wm) CDE.wm.windows.filter(function (w) { return w.app === 'terminal'; }).forEach(function (w, i) { lines.push(rpad(u, 10) + ' ' + rpad('pts/' + (i + 1), 12) + ' ' + when); });
      ctx.out(lines.join('\n') + '\n');
    },
    w: function (a, ctx) {
      ctx.out(uptimeStr() + '\nUser     tty           login@  idle   JCPU   PCPU  what\n');
      var u = CDE.user ? CDE.user.name : this.user.name;
      ctx.out(rpad(u, 8) + ' console       9:00am  1:02                    /usr/dt/bin/dtsession\n' + rpad(u, 8) + ' ' + rpad(this.tty.replace('/dev/', ''), 13) + ' 9:03am                         w\n');
    },
    uptime: function (a, ctx) { ctx.out(uptimeStr() + '\n'); },
    ps: function (a, ctx) {
      var u = CDE.user ? CDE.user.name : 'root';
      var full = a.join('').indexOf('e') >= 0 || a.join('').indexOf('f') >= 0;
      var procs = [
        ['root', 0, 0, '?', '0:01', 'swapper'], ['root', 1, 0, '?', '0:00', 'init'], ['root', 2, 0, '?', '0:00', 'vhand'],
        ['root', 3, 0, '?', '0:12', 'statdaemon'], ['root', 8, 0, '?', '0:00', 'supsched'], ['root', 9, 0, '?', '0:00', 'strmem'],
        ['root', 13, 0, '?', '0:00', 'ttisr'], ['root', 455, 1, '?', '0:00', '/usr/sbin/syncer'], ['root', 610, 1, '?', '0:00', '/usr/sbin/syslogd -D'],
        ['root', 811, 1, '?', '0:00', '/usr/sbin/inetd'], ['root', 1219, 1, '?', '0:00', '/usr/sbin/cron'], ['root', 1504, 1, '?', '0:00', '/usr/sbin/rpcbind'],
        ['root', 1832, 1, '?', '0:00', '/usr/dt/bin/dtlogin -daemon'], ['root', 1840, 1832, '?', '2:17', '/usr/bin/X11/X :0 -ac -sp /usr/dt/config/sysresources'],
        [u, 1911, 1832, '?', '0:01', '/usr/dt/bin/dtsession'], [u, 1934, 1911, '?', '0:04', 'dtwm'], [u, 1936, 1911, '?', '0:00', '/usr/dt/bin/dtfile -session dtVBaaa'],
        [u, 1942, 1, '?', '0:00', '/usr/dt/bin/ttsession -s']
      ];
      if (CDE.wm) CDE.wm.windows.forEach(function (w, i) {
        if (!w.app) return;
        var cmd = { terminal: '/usr/dt/bin/dtterm', editor: '/usr/dt/bin/dtpad', filemanager: '/usr/dt/bin/dtfile', calculator: '/usr/dt/bin/dtcalc', calendar: '/usr/dt/bin/dtcm', style: '/usr/dt/bin/dtstyle', help: '/usr/dt/bin/dthelpview', mail: '/usr/dt/bin/dtmail', clock: '/usr/bin/X11/xclock', xeyes: '/usr/bin/X11/xeyes' }[w.app] || w.app;
        procs.push([u, 2100 + i * 7, 1911, '?', '0:00', cmd]);
        if (w.app === 'terminal') procs.push([u, 2101 + i * 7, 2100 + i * 7, 'pts/' + (i + 1), '0:00', '-sh']);
      });
      procs.push([this.user.name, 2990, 2101, this.tty.replace('/dev/', ''), '0:00', 'ps ' + a.join(' ')]);
      if (full) ctx.out('     UID   PID  PPID  C    STIME TTY       TIME COMMAND\n' + procs.map(function (p) { return lpad(p[0], 8) + lpad(p[1], 6) + lpad(p[2], 6) + '  0  09:00:00 ' + rpad(p[3], 7) + lpad(p[4], 6) + ' ' + p[5]; }).join('\n') + '\n');
      else { var me = this; ctx.out('   PID TTY       TIME COMMAND\n' + procs.filter(function (p) { return p[3] === me.tty.replace('/dev/', ''); }).concat([[u, 2101, 0, me.tty.replace('/dev/', ''), '0:00', 'sh']]).map(function (p) { return lpad(p[1], 6) + ' ' + rpad(p[3], 7) + lpad(p[4], 6) + ' ' + p[5].split(' ')[0]; }).join('\n') + '\n'); }
    },
    kill: function (a, ctx) { if (!a.length) { ctx.err('kill: usage: kill [ -s signal | -p ] [ -a ] pid ...\n'); return 2; } ctx.err('kill: ' + a[a.length - 1] + ': Permission denied.\n'); return 1; },
    bdf: function (a, ctx) {
      ctx.out('Filesystem          kbytes    used   avail %used Mounted on\n' +
        '/dev/vg00/lvol3     204800   74616  122012   38% /\n' +
        '/dev/vg00/lvol1     298928   52848  216184   20% /stand\n' +
        '/dev/vg00/lvol8     614400  233400  357168   40% /var\n' +
        '/dev/vg00/lvol7    1536000 1044936  461040   69% /usr\n' +
        '/dev/vg00/lvol4     204800    2292  189946    1% /tmp\n' +
        '/dev/vg00/lvol6    1048576  517744  498144   51% /opt\n' +
        '/dev/vg00/lvol5    2097152   26640 1941167    1% /home\n');
    },
    df: function (a, ctx) {
      ctx.out('/home              (/dev/vg00/lvol5       ):  3882334 blocks   517587 i-nodes\n' +
        '/opt               (/dev/vg00/lvol6       ):   996288 blocks   132823 i-nodes\n' +
        '/tmp               (/dev/vg00/lvol4       ):   379892 blocks    50640 i-nodes\n' +
        '/usr               (/dev/vg00/lvol7       ):   922080 blocks   122907 i-nodes\n' +
        '/var               (/dev/vg00/lvol8       ):   714336 blocks    95245 i-nodes\n' +
        '/stand             (/dev/vg00/lvol1       ):   432368 blocks    34364 i-nodes\n' +
        '/                  (/dev/vg00/lvol3       ):   244024 blocks    32528 i-nodes\n');
    },
    swapinfo: function (a, ctx) {
      ctx.out('             Kb      Kb      Kb   PCT  START/      Kb\nTYPE      AVAIL    USED    FREE  USED   LIMIT RESERVE  PRI  NAME\n' +
        'dev      524288       0  524288    0%       0       -    1  /dev/vg00/lvol2\nreserve       -   97284  -97284\nmemory   399232  161228  238004   40%\n');
    },
    ioscan: function (a, ctx) {
      if (a.join(' ').indexOf('f') < 0) { ctx.out(IOSCAN.split('\n').map(function (l) { return l.slice(0, 10) + l.slice(13); }).join('\n')); return; }
      ctx.out(IOSCAN);
    },
    lanscan: function (a, ctx) {
      ctx.out('Hardware Station        Crd Hdw   Net-Interface  NM  MAC       HP-DLPI DLPI\nPath     Address        In# State NamePPA        ID  Type      Support Mjr#\n10/16/6  0x080009E4A1C2 0   UP    lan0 snap0     1   ETHER     Yes     119\n');
    },
    ifconfig: function (a, ctx) {
      if (!a.length) { ctx.err('usage: ifconfig interface\n'); return 1; }
      if (a[0] === 'lo0') { ctx.out('lo0: flags=849<UP,LOOPBACK,RUNNING,MULTICAST>\n        inet 127.0.0.1 netmask ff000000\n'); return; }
      if (a[0] !== 'lan0') { ctx.err('ifconfig: no such interface\n'); return 1; }
      ctx.out('lan0: flags=843<UP,BROADCAST,RUNNING,MULTICAST>\n        inet 192.168.1.20 netmask ffffff00 broadcast 192.168.1.255\n');
    },
    netstat: function (a, ctx) {
      var s = a.join('');
      if (s.indexOf('r') >= 0) ctx.out('Routing tables\nDestination           Gateway            Flags   Refs Interface  Pmtu\n127.0.0.1             127.0.0.1          UH        0  lo0       4136\n192.168.1.20          192.168.1.20       UH        0  lan0      4136\n192.168.1.0           192.168.1.20       U         2  lan0      1500\n127.0.0.0             127.0.0.1          U         0  lo0          0\ndefault               192.168.1.1        UG        0  lan0         0\n');
      else ctx.out('Name      Mtu  Network         Address         Ipkts      Ierrs Opkts      Oerrs Coll\nlan0      1500 192.168.1.0     c200            184022     0     91264      0     0\nlo0       4136 127.0.0.0       localhost       3317       0     3317       0     0\n');
    },
    ping: function (a, ctx) {
      var sh = this;
      var host = a.filter(function (x) { return x.charAt(0) !== '-'; })[0];
      if (!host) { ctx.err('usage: ping [-oprv] [-i address] [-t ttl] host [-n count]\n'); return 2; }
      var hosts = { localhost: '127.0.0.1', c200: '192.168.1.20', gateway: '192.168.1.1', j5600: '192.168.1.30', b2000: '192.168.1.31' };
      var ip = hosts[host] || (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null);
      if (!ip) { ctx.err('ping: unknown host ' + host + '\n'); return 1; }
      var ni = a.indexOf('-n'), count = ni >= 0 ? +a[ni + 1] : Infinity;
      ctx.out('PING ' + host + ': 64 byte packets\n');
      var seq = 0, times = [];
      return new Promise(function (res) {
        (function next() {
          if (sh.intr || seq >= count) {
            var mn = Math.min.apply(null, times), mx = Math.max.apply(null, times), av = Math.round(times.reduce(function (s, x) { return s + x; }, 0) / (times.length || 1));
            ctx.out('\n----' + host + ' PING Statistics----\n' + seq + ' packets transmitted, ' + seq + ' packets received, 0% packet loss\nround-trip (ms)  min/avg/max = ' + (times.length ? mn + '/' + av + '/' + mx : '0/0/0') + '\n');
            sh.intr = false;
            return res(0);
          }
          var t = ip === '127.0.0.1' || ip === '192.168.1.20' ? 0 : 1 + Math.floor(Math.random() * 3);
          times.push(t);
          ctx.out('64 bytes from ' + ip + ': icmp_seq=' + seq + '. time=' + t + '. ms\n');
          seq++;
          sleep(sh, 1000).then(next);
        })();
      });
    },
    telnet: function (a, ctx) { if (!a[0]) { ctx.out('telnet> \n'); return 0; } ctx.out('Trying...\n'); var sh = this; return sleep(sh, 1500).then(function () { ctx.err('telnet: Unable to connect to remote host: Connection refused\n'); return 1; }); },
    rlogin: function (a, ctx) { return CMDS.telnet.call(this, a, ctx); },
    ftp: function (a, ctx) { return CMDS.telnet.call(this, a, ctx); },
    ssh: function (a, ctx) { ctx.err('sh: ssh:  not found.\n'); return 127; },
    env: function (a, ctx) { var e = this.env, cwd = this.cwd; ctx.out(Object.keys(e).sort().map(function (k) { return k + '=' + (k === 'PWD' ? cwd : e[k]); }).join('\n') + '\n'); },
    set: function (a, ctx) { return CMDS.env.call(this, a, ctx); },
    export: function (a) { var e = this.env; a.forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) e[kv.slice(0, i)] = kv.slice(i + 1); }); },
    unset: function (a) { var e = this.env; a.forEach(function (k) { delete e[k]; }); },
    history: function (a, ctx) { ctx.out(this.history.map(function (h, i) { return lpad(i + 1, 5) + '\t' + h; }).join('\n') + '\n'); },
    clear: function () { this.io.clear(); },
    reset: function () { this.io.clear(); },
    tput: function (a) { if (a[0] === 'clear') this.io.clear(); },
    exit: function () {
      if (this.userStack.length) { var prev = this.userStack.pop(); this.setUser(prev.user); this.cwd = prev.cwd; this.env.PWD = this.cwd; return 0; }
      this.exited = true;
      this.io.exit();
    },
    true: function () { return 0; },
    false: function () { return 1; },
    sleep: function (a) { return sleep(this, (+a[0] || 0) * 1000).then(function () { return 0; }); },
    tty: function (a, ctx) { ctx.out(this.tty + '\n'); },
    stty: function (a, ctx) { ctx.out('speed 38400 baud; line = 0;\nrows = ' + (this.io.rows ? this.io.rows() : 24) + '; columns = ' + (this.io.cols ? this.io.cols() : 80) + '\nerase = ^H; kill = ^U; intr = ^C; eof = ^D; susp = ^Z\n-parenb -parodd cs8 -cstopb hupcl cread -clocal -loblk -crts\n'); },
    which: function (a, ctx) {
      a.forEach(function (c) {
        var dirs = ['/usr/bin', '/usr/sbin', '/sbin', '/usr/dt/bin', '/usr/bin_X11', '/usr/ccs/bin'];
        var hit = dirs.filter(function (d) { return fs.exists(d + '/' + c); })[0];
        if (hit) ctx.out((hit === '/usr/bin_X11' ? '/usr/bin/X11' : hit) + '/' + c + '\n');
        else if (CMDS[c]) ctx.out('/usr/bin/' + c + '\n');
        else ctx.out('no ' + c + ' in /usr/bin /usr/ccs/bin /usr/contrib/bin /usr/dt/bin /usr/bin/X11\n');
      });
    },
    whereis: function (a, ctx) { CMDS.which.call(this, a, ctx); },
    type: function (a, ctx) { a.forEach(function (c) { ctx.out(c + ' is ' + (ALIASES[c] ? 'an alias for ' + ALIASES[c].join(' ') : CMDS[c] ? '/usr/bin/' + c : 'not found') + '\n'); }); },
    alias: function (a, ctx) {
      if (!a.length) { ctx.out(Object.keys(ALIASES).map(function (k) { return k + "='" + ALIASES[k].join(' ') + "'"; }).join('\n') + '\n'); return; }
      a.forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) ALIASES[kv.slice(0, i)] = kv.slice(i + 1).split(/\s+/); });
    },
    man: function (a, ctx) {
      if (!a.length) { ctx.err('Usage: man [-] [-adfFhkKtTwW] [section] name...\n'); return 1; }
      var p = MAN[a[a.length - 1]];
      if (!p) { ctx.err('No manual entry for ' + a[a.length - 1] + '.\n'); return 1; }
      ctx.out(p + '\n Hewlett-Packard Company            - 1 -   HP-UX Release 11i: November 2000\n');
    },
    what: function (a, ctx) {
      var sh = this;
      a.forEach(function (f) {
        var p = fs.resolve(f, sh.cwd);
        if (!fs.exists(p)) { ctx.err('what: Cannot open ' + f + '\n'); return; }
        ctx.out(f + ':\n');
        if (/vmunix/.test(f)) ctx.out('         $Revision: vmunix:    vw: -proj    selectors: CUPI80_BL2000_1108 -c \'Vw for CUPI80_BL2000_1108 build\' -- cupi80_bl2000_1108 \'CUPI80_BL2000_1108\'  Wed Nov  8 19:05:38 PST 2000 $\n');
        else ctx.out('         ' + fs.basename(p) + ' $Revision: B.11.11_LR 2000/11/08 $\n');
      });
    },
    dmesg: function (a, ctx) { ctx.out((CDE.kernelMessages || 'Dec 23 09:00\n...\n') + '\n'); },
    swlist: function (a, ctx) {
      ctx.out('# Initializing...\n# Contacting target "c200"...\n#\n# Target:  c200:/\n#\n\n#\n# Bundle(s):\n#\n\n' +
        '  B3901BA               B.11.11        HP C/ANSI C Developer\'s Bundle for HP-UX (S800)\n' +
        '  B6268AA               B.11.11.0012   HP-UX 11i Base OS\n' +
        '  B6848BA               1.2.2.0.0      Ignite-UX-11-11\n' +
        '  B8339BA               B.03.00.06     servicecontrol manager Server and Agent Bundle\n' +
        '  CDE-English           B.11.11        English CDE Environment\n' +
        '  FDDI-00               B.11.11.01     PCI FDDI;Supptd HW=A3739A/A3739B;SW=J3626AA\n' +
        '  HPUX11i-OE            B.11.11.0012   HP-UX 11i Operating Environment Component\n' +
        '  HWEnable11i           B.11.11.0012.4 Hardware Enablement Patches for HP-UX 11i, December 2000\n' +
        '  OnlineDiag            B.11.11.01.06  HPUX 11.11 Support Tools Bundle, Dec 2000\n' +
        '  PHSS_23440            1.0            CDE Applications Periodic Patch\n' +
        '  VISUALIZE-fx          B.11.11        HP VISUALIZE fx Graphics Drivers & OpenGL Runtime\n');
    },
    kmtune: function (a, ctx) {
      ctx.out('Parameter             Value\n=============================================\nbufpages              (NBUF*2)\ndbc_max_pct           50\nmaxdsiz               0x10000000\nmaxfiles              60\nmaxssiz               0x800000\nmaxswapchunks         256\nmaxuprc               200\nmaxusers              64\nnfile                 (16*(NPROC+16+MAXUSERS)/10+32+2*(NPTY+NSTRPTY+NSTRTEL))\nnproc                 1024\nshmmax                0x4000000\nswapmem_on            1\n');
    },
    top: function (a, ctx) {
      var d = new Date();
      ctx.out('System: ' + CDE.HOST + '                                    ' + CDE.unixDate(d) + '\nLoad averages: 0.05, 0.06, 0.05\n112 processes: 98 sleeping, 14 running\nCpu states:\nLOAD   USER   NICE    SYS   IDLE  BLOCK  SWAIT   INTR   SSYS\n 0.05   2.0%   0.0%   1.2%  96.8%   0.0%   0.0%   0.0%   0.0%\n\nMemory: 149308K (98208K) real, 201648K (138896K) virtual, 255920K free  Page# 1/4\n\n' +
        'TTY   PID USERNAME PRI NI   SIZE    RES STATE    TIME %WCPU  %CPU COMMAND\n' +
        ' ?   1840 root     154 20 17724K 12300K sleep    2:17  1.42  1.41 X\n' +
        ' ?   1934 ' + rpad(this.user.name, 8) + ' 154 20  5512K  3304K sleep    0:04  0.62  0.61 dtwm\n' +
        ' ?   2100 ' + rpad(this.user.name, 8) + ' 154 20  3984K  2648K sleep    0:00  0.21  0.21 dtterm\n' +
        ' ?      3 root     128 20     0K     0K sleep    0:12  0.05  0.05 statdaemon\n' +
        ' ?   1219 root     154 20   280K   220K sleep    0:00  0.00  0.00 cron\n');
    },
    glance: function (a, ctx) { ctx.err('glance: Unable to open license file /var/opt/perf/gkey\nglance: GlancePlus trial period has expired.\n'); return 1; },
    cc: function (a, ctx) {
      var sh = this;
      var srcs = a.filter(function (x) { return /\.c$/.test(x); });
      a.forEach(function (o) { if (/^(-A|\+O)/.test(o)) ctx.err('(Bundled) cc: warning 480: The ' + o + ' option is available only with the C/ANSI C product; ignored.\n'); });
      if (!srcs.length) { ctx.err('(Bundled) cc: no source files specified\n'); return 1; }
      var bad = false;
      srcs.forEach(function (s) {
        var txt;
        try { txt = fs.read(fs.resolve(s, sh.cwd)); } catch (e) { ctx.err('(Bundled) cc: Can\'t open file ' + s + '\n'); bad = true; return; }
        txt.split('\n').forEach(function (l, i) {
          if (/^\s*\w[\w\s\*]*\(\s*(int|char|void|float|double|struct|long|unsigned|const)\b[^)]*\w[^)]*\)/.test(l)) {
            ctx.err('(Bundled) cc: "' + s + '", line ' + (i + 1) + ': error 1705: Function prototypes are an ANSI feature.\n');
            bad = true;
          }
        });
      });
      if (bad) return 1;
      var oi = a.indexOf('-o');
      var outp = fs.resolve(oi >= 0 ? a[oi + 1] : 'a.out', sh.cwd);
      fs.write(outp, '#!compiled\necho "Hello from PA-RISC!"\n');
      fs.get(outp).mode = '-rwxr-xr-x';
      return 0;
    },
    make: function (a, ctx) {
      var sh = this, mf = fs.resolve('Makefile', sh.cwd);
      if (!fs.exists(mf)) { ctx.err('Make: no description file.  Stop.\n'); return 1; }
      var txt = fs.read(mf), vars = {};
      txt.replace(/^(\w+)\s*=\s*(.*)$/mg, function (m, k, v) { vars[k] = v; });
      var target = a[0] || (/^(\w+):/m.exec(txt) || [])[1];
      var re = new RegExp('^' + target + ':.*\\n((?:\\t.*\\n?)*)', 'm');
      var m = re.exec(txt);
      if (!m) { ctx.err('Make: Don\'t know how to make ' + target + '.  Stop.\n'); return 1; }
      var cmds = m[1].split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return l.trim().replace(/\$\((\w+)\)/g, function (x, k) { return vars[k] || ''; }); });
      var p = Promise.resolve();
      cmds.forEach(function (c) { p = p.then(function () { if (sh.status && sh._makeFail) return; ctx.out('\t' + c + '\n'); return sh.exec(c).then(function () { if (sh.status) { sh._makeFail = true; } }); }); });
      return p.then(function () { var f = sh._makeFail; sh._makeFail = false; if (f) { ctx.err('*** Error exit code 1\n\nStop.\n'); return 1; } return 0; });
    },
    perl: function (a, ctx) { if (a[0] === '-v') ctx.out('\nThis is perl, version 5.005_03 built for PA-RISC2.0\n\nCopyright 1987-1999, Larry Wall\n'); else ctx.err('perl: interactive perl is not available in this emulator\n'); },
    vi: function (a, ctx) {
      ctx.out('vi: no curses support in this dtterm emulation - opening the file in dtpad.\n');
      CDE.launch('editor', { file: a[0] ? fs.resolve(a[0], this.cwd) : null });
    },
    ed: function (a, ctx) { ctx.out('?\n'); return 1; },
    lp: function (a, ctx) { ctx.out('request id is lp-' + (100 + Math.floor(Math.random() * 800)) + ' (' + (a.length || 1) + ' file' + (a.length > 1 ? 's' : '') + ')\n'); },
    lpstat: function (a, ctx) { ctx.out('scheduler is running\nsystem default destination: lp\ndevice for lp: /dev/c1t0d0_lp\n'); },
    finger: function (a, ctx) {
      var u = this.user.name;
      ctx.out('Login name: ' + rpad(u, 25) + 'In real life: ???\nDirectory: ' + rpad(this.env.HOME, 26) + 'Shell: /usr/bin/sh\nOn since ' + CDE.unixDate(new Date(CDE.loginTime || Date.now())) + ' on console\nNo Plan.\n');
    },
    last: function (a, ctx) {
      var u = CDE.user ? CDE.user.name : 'root';
      ctx.out(rpad(u, 9) + 'console      ' + CDE.unixDate(new Date(CDE.loginTime || Date.now())).slice(0, 16) + '   still logged in\nreboot   system boot  ' + CDE.unixDate(new Date(CDE.bootTime)).slice(0, 16) + '\n\nwtmp begins ' + CDE.unixDate(new Date(2000, 11, 4)).slice(0, 16) + '\n');
    },
    mail: function (a, ctx) {
      var box = CDE.mailbox ? CDE.mailbox() : [];
      if (!box.length) { ctx.out('No mail.\n'); return; }
      ctx.out('mailx Revision: 1.0    Type ? for help.\n"/var/mail/' + this.user.name + '": ' + box.length + ' messages ' + box.filter(function (m) { return !m.read; }).length + ' new\n');
      box.forEach(function (m, i) { ctx.out((m.read ? '  ' : '>N') + lpad(i + 1, 3) + ' ' + rpad(m.from.split('@')[0], 16) + ' ' + rpad(m.date.slice(0, 16), 17) + ' "' + m.subject.slice(0, 30) + '"\n'); });
      ctx.out('(Use dtmail - the Mailer on the Front Panel - to read messages.)\n');
    },
    mailx: function (a, ctx) { return CMDS.mail.call(this, a, ctx); },
    passwd: function (a, ctx) {
      var io = this.io, u = this.user.name;
      ctx.out('Changing password for ' + u + '\n');
      return io.readLine('Old password:', { silent: true }).then(function () {
        return io.readLine('New password:', { silent: true });
      }).then(function (np) {
        if ((np || '').length < 6) { ctx.out('The password must contain at least 6 characters.\nToo many failures - try later.\n'); return 1; }
        return io.readLine('Re-enter new password:', { silent: true }).then(function (np2) {
          if (np2 !== np) { ctx.out('They don\'t match; try again.\n'); return 1; }
          if (CDE.user && u === CDE.user.name) CDE.user.password = np;
          ctx.out('Password changed.\n');
          return 0;
        });
      });
    },
    su: function (a, ctx) {
      var sh = this, target = a.filter(function (x) { return x !== '-'; })[0] || 'root';
      if (target !== 'root' && !fs.isDir('/home/' + target)) { ctx.err('su: Unknown id: ' + target + '\n'); return 1; }
      return sh.io.readLine('Password:', { silent: true }).then(function (pw) {
        if (!pw) { ctx.err('su: Sorry\n'); return 1; }
        sh.userStack.push({ user: sh.user, cwd: sh.cwd });
        var u = target === 'root' ? { name: 'root', home: '/', uid: 0 } : { name: target, home: '/home/' + target, uid: 102 };
        var keep = sh.cwd;
        sh.setUser(u);
        sh.cwd = a.indexOf('-') >= 0 ? u.home : keep;
        sh.env.PWD = sh.cwd;
        return 0;
      });
    },
    shutdown: function (a, ctx) {
      if (this.user.uid !== 0) return permDenied(ctx, 'shutdown');
      var reboot = a.indexOf('-r') >= 0;
      var halt = a.indexOf('-h') >= 0;
      if (!reboot && !halt) { ctx.out('\nSHUTDOWN PROGRAM\n' + CDE.unixDate() + '\n\nUsage: shutdown [-h|-r] [-y] [grace]\n(use shutdown -h -y 0 to halt or shutdown -r -y 0 to reboot)\n'); return 1; }
      ctx.out('\nSHUTDOWN PROGRAM\n' + CDE.unixDate() + '\n\nBroadcast Message from root (console) ' + CDE.unixDate().slice(0, 19) + '...\nSYSTEM BEING BROUGHT DOWN NOW ! ! !\n');
      setTimeout(function () { CDE.session.shutdown({ reboot: reboot }); }, 1500);
      return new Promise(function () { /* never returns */ });
    },
    reboot: function (a, ctx) {
      if (this.user.uid !== 0) return permDenied(ctx, 'reboot');
      setTimeout(function () { CDE.session.shutdown({ reboot: a.indexOf('-h') < 0, fast: true }); }, 300);
      return new Promise(function () {});
    },
    halt: function (a, ctx) { return CMDS.reboot.call(this, ['-h'], ctx); },
    sam: function (a, ctx) {
      if (this.user.uid !== 0) { ctx.err('\nYou must be the superuser (root) to run SAM.\nRestricted SAM access can be granted to non-root users through SAM\'s\n"Restricted SAM Builder" (sam -r).\n\n'); return 1; }
      CDE.launch('sam'); ctx.out('Starting the terminal version of sam...\n\nDISPLAY is set - starting the Motif version of SAM instead.\n');
    },
    xsetroot: function (a, ctx) {
      var i = a.indexOf('-solid');
      if (i >= 0 && a[i + 1]) {
        var c = a[i + 1];
        var probe = document.createElement('span'); probe.style.color = c;
        if (!probe.style.color) { ctx.err('xsetroot: unknown color "' + c + '"\n'); return 1; }
        if (CDE.session && CDE.session.setRootColor) CDE.session.setRootColor(c);
      } else if (a.indexOf('-def') >= 0) { if (CDE.session) CDE.session.setRootColor(null); }
      else ctx.err('usage: xsetroot [options]\n  -solid <color>\n  -def\n');
    },
    xhost: function (a, ctx) { ctx.out(a[0] === '+' ? 'access control disabled, clients can connect from any host\n' : 'access control enabled, only authorized clients can connect\n'); },
    xset: function (a, ctx) { if (a[0] === 'q') ctx.out('Keyboard Control:\n  auto repeat:  on    key click percent:  0    LED mask:  00000000\nBell:  ' + CDE.settings.beep.volume + '%  pitch: ' + CDE.settings.beep.tone + ' Hz  duration: ' + CDE.settings.beep.duration + ' ms\nScreen Saver:\n  prefer blanking:  yes    allow exposures:  yes\n  timeout:  ' + (CDE.settings.saver.timeout * 60) + '    cycle:  600\n'); },
    xdpyinfo: function (a, ctx) { var S = CDE.screenSize(); ctx.out('name of display:    ' + CDE.HOST + ':0.0\nversion number:    11.0\nvendor string:    Hewlett-Packard Company\nvendor release number:    6200\nnumber of screens:    1\n\nscreen #0:\n  dimensions:    ' + S.w + 'x' + S.h + ' pixels\n  depths (2):    8, 24\n  root window id:    0x2e\n  depth of root window:    24 planes\n  default visual id:  0x27\n'); },
    xwininfo: function (a, ctx) { ctx.out('\nxwininfo: Please select the window about which you\n          would like information by clicking the\n          mouse in that window.\n\n(not supported in this emulator)\n'); },
    xclock: function () { CDE.launch('clock'); },
    xeyes: function () { CDE.launch('xeyes'); },
    xload: function () { CDE.launch('xload'); },
    dtterm: function () { CDE.launch('terminal', { cwd: this.cwd }); },
    dtpad: function (a) { var f = a.filter(function (x) { return x.charAt(0) !== '-'; })[0]; CDE.launch('editor', { file: f ? fs.resolve(f, this.cwd) : null }); },
    dtfile: function (a) { var d = a.indexOf('-dir'); CDE.launch('filemanager', { dir: d >= 0 ? fs.resolve(a[d + 1], this.cwd) : this.cwd }); },
    dtcalc: function () { CDE.launch('calculator'); },
    dtcm: function () { CDE.launch('calendar'); },
    dtstyle: function () { CDE.launch('style'); },
    dthelpview: function () { CDE.launch('help'); },
    dtmail: function () { CDE.launch('mail'); },
    dtaction: function (a, ctx) {
      var map = { Dtterm: 'terminal', Dtpad: 'editor', Dtfile: 'filemanager', Dtcalc: 'calculator', Dtcm: 'calendar', DtStyle: 'style', Dthelpview: 'help', Dtmail: 'mail', LockDisplay: 'lock', ExitSession: 'logout' };
      if (!map[a[0]]) { ctx.err('dtaction: Unknown action: ' + (a[0] || '') + '\n'); return 1; }
      CDE.launch(map[a[0]]);
    },
    banner: function (a, ctx) { ctx.out(a.join(' ').toUpperCase().split('').join(' ') + '\n'); },
    fortune: function (a, ctx) {
      var f = ['The determined Real Programmer can write FORTRAN programs in any language.', 'Your PA-RISC is ready when you are.', 'A UNIX saleslady, Lenore,\nEnjoys work, but she likes the beach more.\n        She found a good way\n        To combine work and play:\nShe sells C shells by the seashore.', 'Never trust an operating system you don\'t have sources for.', 'Today is a good day to run fsck.'];
      ctx.out(f[Math.floor(Math.random() * f.length)] + '\n');
    }
  };
  CMDS.source = function (a, ctx) {
    if (!a[0]) { ctx.err('sh: .: argument expected\n'); return 1; }
    var p = fs.resolve(a[0], this.cwd);
    if (!fs.exists(p)) { ctx.err('sh: ' + a[0] + ': cannot open\n'); return 1; }
    return this.runScript(p, ctx);
  };
  CMDS['.'] = CMDS.source;
  CDE.shellCommands = CMDS;
})(window.CDE);
