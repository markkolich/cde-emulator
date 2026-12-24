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

/* dtcalc - Calculator */
(function (CDE) {
  'use strict';
  var el = CDE.el;

  CDE.registerApp('calculator', {
    launch: function (opts) {
      opts = opts || {};
      var st = {
        entry: '0', fresh: true, tokens: [], mem: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        acc: 2, base: 10, angle: 'deg', notation: 'fix', mode: 'Scientific', error: false, exp: false
      };
      var disp = el('div', { className: 'calc-disp' });
      var ind = el('div', { className: 'calc-ind' });
      var win;

      function num() { return st.base === 10 ? parseFloat(st.entry.replace('e+', 'e')) : parseInt(st.entry, st.base); }
      function fmt(v) {
        if (!isFinite(v)) { st.error = true; return 'Error'; }
        if (st.base !== 10) { v = Math.trunc(v); return (v < 0 ? '-' : '') + Math.abs(v).toString(st.base).toUpperCase(); }
        if (st.notation === 'sci') return v.toExponential(st.acc).replace('e+', 'e');
        if (st.notation === 'eng') {
          if (v === 0) return (0).toFixed(st.acc) + 'e0';
          var e = Math.floor(Math.log10(Math.abs(v)) / 3) * 3;
          return (v / Math.pow(10, e)).toFixed(st.acc) + 'e' + e;
        }
        if (Math.abs(v) >= 1e15) return v.toExponential(st.acc).replace('e+', 'e');
        return v.toFixed(st.acc);
      }
      function show() {
        disp.textContent = st.error ? 'Error' : (st.fresh && !st.exp ? fmt(num()) : st.entry);
        var pending = st.tokens.map(function (t) { return typeof t === 'number' ? fmt(t) : t; }).join(' ');
        ind.innerHTML = '<span>' + CDE.esc(pending.slice(-40)) + '</span><span>' + (st.mem.some(Boolean) ? 'M ' : '') + { 2: 'BIN', 8: 'OCT', 10: 'DEC', 16: 'HEX' }[st.base] + ' ' + st.angle.toUpperCase() + '</span>';
      }
      function setValue(v) { st.entry = st.base === 10 ? String(v) : Math.trunc(v).toString(st.base).toUpperCase(); st.fresh = true; st.exp = false; st.hasEntry = true; if (!isFinite(v)) st.error = true; }
      function digit(d) {
        if (st.error) return;
        if (st.base !== 10 && parseInt(d, 16) >= st.base) { CDE.beep({ duration: 50 }); return; }
        st.hasEntry = true;
        if (st.fresh) { st.entry = d === '.' ? '0.' : d; st.fresh = false; }
        else {
          if (d === '.' && (st.entry.indexOf('.') >= 0 || st.base !== 10 || st.exp)) return;
          st.entry = st.entry === '0' && d !== '.' ? d : st.entry + d;
        }
      }
      function toRad(x) { return st.angle === 'deg' ? x * Math.PI / 180 : st.angle === 'grad' ? x * Math.PI / 200 : x; }
      function fromRad(x) { return st.angle === 'deg' ? x * 180 / Math.PI : st.angle === 'grad' ? x * 200 / Math.PI : x; }
      function fact(n) { if (n < 0 || n !== Math.floor(n) || n > 170) return NaN; var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
      var UNARY = {
        'sin': function (x) { return Math.sin(toRad(x)); }, 'cos': function (x) { return Math.cos(toRad(x)); }, 'tan': function (x) { return Math.tan(toRad(x)); },
        'asin': function (x) { return fromRad(Math.asin(x)); }, 'acos': function (x) { return fromRad(Math.acos(x)); }, 'atan': function (x) { return fromRad(Math.atan(x)); },
        'ln': Math.log, 'log': Math.log10, 'e^x': Math.exp, '10^x': function (x) { return Math.pow(10, x); },
        '1/x': function (x) { return 1 / x; }, 'x^2': function (x) { return x * x; }, 'Sqrt': Math.sqrt, 'Abs': Math.abs,
        'Int': Math.trunc, 'Frac': function (x) { return x - Math.trunc(x); }, '+/-': function (x) { return -x; }, 'n!': fact,
        'Not': function (x) { return ~Math.trunc(x) >>> 0; }
      };
      var PREC = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, 'Or': 1, 'Xor': 1, 'Xnor': 1, 'And': 2, '<': 3, '>': 3, 'y^x': 4 };
      function apply(op, a, b) {
        switch (op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b;
          case '%': return a * b / 100; case 'y^x': return Math.pow(a, b);
          case 'And': return (a & b) >>> 0; case 'Or': return (a | b) >>> 0; case 'Xor': return (a ^ b) >>> 0; case 'Xnor': return ~(a ^ b) >>> 0;
          case '<': return a * Math.pow(2, b); case '>': return Math.floor(a / Math.pow(2, b));
        }
        return NaN;
      }
      function evaluate(tokens) {
        var out = [], ops = [];
        function reduce() { var op = ops.pop(), b = out.pop(), a = out.pop(); out.push(apply(op, a, b)); }
        tokens.forEach(function (t) {
          if (typeof t === 'number') out.push(t);
          else if (t === '(') ops.push(t);
          else if (t === ')') { while (ops.length && ops[ops.length - 1] !== '(') reduce(); ops.pop(); }
          else {
            while (ops.length && ops[ops.length - 1] !== '(' && (PREC[ops[ops.length - 1]] > PREC[t] || (PREC[ops[ops.length - 1]] === PREC[t] && t !== 'y^x'))) reduce();
            ops.push(t);
          }
        });
        while (ops.length) { if (ops[ops.length - 1] === '(') ops.pop(); else reduce(); }
        return out.length ? out[out.length - 1] : 0;
      }
      function lastIsOp() { var t = st.tokens[st.tokens.length - 1]; return t != null && typeof t !== 'number' && t !== ')'; }
      function press(k) {
        CDE.click();
        if (k === 'Clr') { st.entry = '0'; st.fresh = true; st.hasEntry = false; st.tokens = []; st.error = false; st.exp = false; show(); return; }
        if (st.error && k !== 'Clr') { CDE.beep({ duration: 50 }); return; }
        if (/^[0-9A-F.]$/.test(k)) digit(k);
        else if (k === 'Bsp') { if (!st.fresh) { st.entry = st.entry.slice(0, -1) || '0'; if (st.entry === '0') st.fresh = true; } }
        else if (k === 'Exp') { if (st.base === 10 && !st.exp) { if (st.fresh) { st.entry = '1'; } st.entry += 'e'; st.exp = true; st.fresh = false; } }
        else if (UNARY[k]) {
          if (k === '+/-' && st.exp && !st.fresh) { st.entry = st.entry.replace(/e(-?)/, function (m, s) { return s ? 'e' : 'e-'; }); }
          else if (k === '+/-' && !st.fresh) { st.entry = st.entry.charAt(0) === '-' ? st.entry.slice(1) : '-' + st.entry; }
          else setValue(UNARY[k](num()));
        }
        else if (PREC[k]) {
          if (st.hasEntry || !lastIsOp()) st.tokens.push(num());
          else st.tokens.pop();
          st.tokens.push(k);
          if (st.tokens.indexOf('(') < 0) { setValue(evaluate(st.tokens.slice(0, -1))); }
          st.fresh = true; st.exp = false;
          st.hasEntry = false;
        }
        else if (k === '(') { st.tokens.push('('); st.entry = '0'; st.fresh = true; st.hasEntry = false; }
        else if (k === ')') {
          if (st.tokens.indexOf('(') < 0) { CDE.beep({ duration: 50 }); }
          else {
            if (st.hasEntry || lastIsOp()) st.tokens.push(num());
            var start = st.tokens.lastIndexOf('(');
            var sub = evaluate(st.tokens.slice(start + 1));
            st.tokens.splice(start, st.tokens.length - start);
            setValue(sub);
          }
        }
        else if (k === '=') {
          if (st.hasEntry || lastIsOp() || !st.tokens.length) st.tokens.push(num());
          var v = evaluate(st.tokens);
          st.tokens = [];
          setValue(v);
        }
        else if (k === 'Exch') { var cur = num(); var m0 = st.mem[0]; st.mem[0] = cur; setValue(m0); }
        else if (k === 'Store' || k === 'Recall') { memMenu(k); return; }
        else if (k === 'Accuracy') { accMenu(); return; }
        else if (k === 'Constants') { constMenu(); return; }
        else if (k === 'Functions') { funcMenu(); return; }
        else if (k === 'Keys') { CDE.launch('help', { topic: 'calculator' }); return; }
        else if (/^(Ctrm|Ddb|Fv|Pmt|Pv|Rate|Sln|Syd|Term)$/.test(k)) { CDE.dialog.message({ title: 'Calculator - Financial', message: 'Financial function "' + k + '" requires\nregister setup.  Enter values with Store\nfirst (see Help > Keys).', parent: win }); return; }
        show();
      }
      function popupAt(items) {
        var r = CDE.rectLocal(disp);
        CDE.menu.popup(items, r.x + 20, r.bottom + 6);
      }
      function memMenu(k) {
        popupAt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
          return { label: 'Register ' + i + '   ' + fmt(st.mem[i]), action: function () { if (k === 'Store') st.mem[i] = num(); else setValue(st.mem[i]); show(); } };
        }));
      }
      function accMenu() { popupAt([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return { label: i + ' places', radio: st.acc === i, action: function () { st.acc = i; show(); } }; })); }
      function constMenu() {
        var C = [['pi', Math.PI, 'pi'], ['e', Math.E, 'Euler\'s number'], ['c', 299792458, 'speed of light (m/s)'], ['g', 9.80665, 'gravity (m/s^2)'], ['h', 6.62607015e-34, 'Planck'], ['Na', 6.02214076e23, 'Avogadro'], ['sqrt2', Math.SQRT2, 'square root of 2'], ['200MHz', 2e8, 'PA-8200 clock (Hz)']];
        popupAt(C.map(function (c, i) { return { label: i + ': ' + c[0] + '  (' + c[2] + ')', action: function () { setValue(c[1]); show(); } }; }));
      }
      function funcMenu() {
        popupAt(['asin', 'acos', 'atan', 'e^x', '10^x', 'n!', 'Int', 'Frac', 'Abs'].map(function (f) { return { label: f, action: function () { press(f); } }; }));
      }

      var LAYOUTS = {
        Scientific: [['Functions', 'Constants', 'y^x', 'Int', 'Frac'], ['Abs', 'Exp', 'log', 'Store', 'Recall'], ['Exch', '1/x', 'x^2', 'Sqrt', '%']],
        Financial: [['Ctrm', 'Ddb', 'Fv', 'Pmt', 'Pv'], ['Rate', 'Sln', 'Syd', 'Term', 'Clr'], ['Exch', '1/x', 'x^2', 'Sqrt', '%']],
        Logical: [['<', '>', 'And', 'Or', 'Not'], ['Xor', 'Xnor', 'Int', 'Store', 'Recall'], ['Exch', '1/x', 'x^2', 'Sqrt', '%']]
      };
      var COMMON = [['(', ')', 'Bsp', 'Clr', '/'], ['sin', '7', '8', '9', '*'], ['cos', '4', '5', '6', '-'], ['tan', '1', '2', '3', '+'], ['ln', '0', '.', '+/-', '=']];
      var HEXROW = [['D', 'E', 'F', 'Accuracy', 'Keys'], ['A', 'B', 'C', 'Exp', 'Functions']];
      var keysEl = el('div', { className: 'calc-keys' });
      var LABEL = { '/': '\u00f7', '*': '\u00d7', '-': '\u2212', 'y^x': 'y\u02e3', 'x^2': 'x\u00b2', 'Sqrt': '\u221ax', 'e^x': 'e\u02e3' };
      function buildKeys() {
        keysEl.innerHTML = '';
        var rows = (st.base === 16 ? HEXROW.slice(0, 1) : []).concat(LAYOUTS[st.mode]).concat(st.base === 16 ? [HEXROW[1]] : []).concat(COMMON);
        if (st.base === 16) rows = [HEXROW[0], HEXROW[1]].concat(LAYOUTS[st.mode].slice(1)).concat(COMMON);
        rows.forEach(function (r) {
          r.forEach(function (k) {
            var cls = /^[0-9A-F.]$/.test(k) ? ' num' : /^[\/*\-+=]$/.test(k) ? ' op' : '';
            var b = el('button', { className: 'btn' + cls, type: 'button', text: LABEL[k] || k });
            var bad = (/^[0-9A-F]$/.test(k) && parseInt(k, 16) >= st.base) || (st.base !== 10 && (k === '.' || k === 'Exp'));
            if (bad) b.disabled = true;
            b.addEventListener('click', function () { press(k); });
            b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
            keysEl.appendChild(b);
          });
        });
      }
      var modeOpt = CDE.optionMenu(['Scientific', 'Financial', 'Logical'], 'Scientific', function (v) { st.mode = v; buildKeys(); });
      var baseOpt = CDE.optionMenu([{ label: 'Binary', value: 2 }, { label: 'Octal', value: 8 }, { label: 'Decimal', value: 10 }, { label: 'Hexadecimal', value: 16 }], 10, function (v) {
        var cur = num(); st.base = v; setValue(cur); buildKeys(); show();
      });
      var notOpt = CDE.optionMenu([{ label: 'Fixed', value: 'fix' }, { label: 'Scientific', value: 'sci' }, { label: 'Engineering', value: 'eng' }], 'fix', function (v) { st.notation = v; show(); });
      var angOpt = CDE.optionMenu([{ label: 'Degrees', value: 'deg' }, { label: 'Radians', value: 'rad' }, { label: 'Gradients', value: 'grad' }], 'deg', function (v) { st.angle = v; show(); });
      var body = el('div', { className: 'calc' }, disp, ind, el('div', { className: 'calc-opts' }, modeOpt, baseOpt, notOpt, angOpt), keysEl);
      buildKeys();
      show();

      win = CDE.wm.create({
        title: 'Calculator', icon: 'calc', app: 'calculator', helpTopic: 'calculator',
        width: opts.w || 430, height: opts.h || 520, x: opts.x, y: opts.y, workspaces: opts.ws, minimized: opts.min, minWidth: 360, minHeight: 440,
        menubar: [
          { label: '&Options', items: [
            { label: '&Basic Mode', action: function () { modeOpt.setValue('Scientific'); st.mode = 'Scientific'; buildKeys(); } },
            { label: '&Display Accuracy...', action: accMenu },
            { label: '&Memory Registers...', action: function () {
              CDE.dialog.message({ title: 'Calculator - Memory Registers', message: st.mem.map(function (m, i) { return 'Register ' + i + ':  ' + fmt(m); }).join('\n'), parent: win });
            } },
            '-',
            { label: '&Reset', action: function () { st.mem = st.mem.map(function () { return 0; }); press('Clr'); } }
          ] },
          { label: '&Help', items: [
            { label: '&Overview', action: function () { CDE.launch('help', { topic: 'calculator' }); } },
            { label: '&About Calculator', action: function () { CDE.dialog.message({ title: 'Calculator', message: 'dtcalc\n\nCDE Version 1.4 for HP-UX 11i\n(emulated)', parent: win }); } }
          ] }
        ],
        content: body,
        onKey: function (e) {
          if (e.ctrlKey || e.metaKey) return false;
          var k = e.key;
          var map = { Enter: '=', '=': '=', Backspace: 'Bsp', Escape: 'Clr', Delete: 'Clr', '^': 'y^x', 'x': '*', 'X': '*' };
          if (map[k]) { press(map[k]); return true; }
          if (/^[0-9.+\-*\/%()]$/.test(k)) { press(k); return true; }
          if (/^[a-fA-F]$/.test(k) && st.base === 16) { press(k.toUpperCase()); return true; }
          return false;
        }
      });
      return win;
    }
  });
})(window.CDE);
