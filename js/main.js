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

/* Power on the C200 */
(function (CDE) {
  'use strict';
  var q = new URLSearchParams(location.search);
  if (q.has('reset')) { CDE.store.clearAll(); location.replace(location.pathname); return; }

  CDE.applyPalette(CDE.settings.palette);
  CDE.applyFontSize(CDE.settings.fontSize);
  document.body.classList.toggle('crt', !!CDE.settings.crt);
  CDE.layoutScreen();
  window.addEventListener('resize', CDE.layoutScreen);
  document.getElementById('screen').addEventListener('contextmenu', function (e) {
    if (!e.target.closest('input,textarea,.term')) e.preventDefault();
  });

  var user = q.get('user');
  if (user && /^[a-z_][a-z0-9_]{0,7}$/.test(user)) {
    CDE.session.startSession(user, '', { fast: true }).then(function () {
      (q.get('open') || '').split(',').filter(Boolean).forEach(function (a) { CDE.launch(a); });
      if (q.get('ws')) CDE.wm.setWorkspace(+q.get('ws'));
    });
  } else if (q.has('fast')) {
    CDE.session.showLogin();
  } else {
    CDE.session.boot();
  }
})(window.CDE);
