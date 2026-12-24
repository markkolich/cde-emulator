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

/* CDE-style icons, drawn as inline SVG on a 32x32 grid */
(function (CDE) {
  'use strict';
  var K = '#000', W = '#fff', LG = '#d4d4d4', G = '#a8a8a8', DG = '#6c6c6c';
  var TAN = '#d9c27a', TAN_D = '#8a7333', TAN_L = '#fff3c4';

  var page = '<path d="M7 2.5h13l5.5 5.5v21.5H7z" fill="#fff" stroke="#000"/><path d="M20 2.5V8h5.5" fill="#ccc" stroke="#000"/>';
  var folderBack = '<path d="M2.5 8.5h10l2 3h15v17h-27z" fill="' + TAN + '" stroke="#000"/><path d="M3.5 12.5h26" stroke="' + TAN_D + '"/><path d="M3.5 27.5v-18h8.5l2 3h15" fill="none" stroke="' + TAN_L + '"/>';

  var I = {
    folder: folderBack,
    'folder-open': '<path d="M2.5 8.5h10l2 3h15v17h-27z" fill="' + TAN_D + '" stroke="#000"/><path d="M2.5 28.5l4-13h24l-4 13z" fill="' + TAN + '" stroke="#000"/><path d="M7.5 16.5h21" stroke="' + TAN_L + '"/>',
    home: folderBack + '<path d="M10 22l6-6 6 6" fill="none" stroke="#000" stroke-width="1.5"/><path d="M12 21v5h8v-5" fill="#b33" stroke="#000"/><rect x="15" y="23" width="2" height="3" fill="#000"/>',
    'folder-up': folderBack + '<path d="M16 15l-5 5h3v5h4v-5h3z" fill="#fff" stroke="#000"/>',
    appgroup: folderBack + '<path d="M16 15l5 5-5 5-5-5z" fill="#4a78c8" stroke="#000"/><path d="M16 15l-5 5" stroke="#bcd" />',
    file: page,
    text: page + '<path d="M10 12h12M10 15h12M10 18h12M10 21h9M10 24h12" stroke="#555"/>',
    source: page + '<text x="16" y="24" text-anchor="middle" font-family="Courier New,monospace" font-weight="bold" font-size="13" fill="#1a3fa0">C</text><path d="M10 11h8" stroke="#555"/>',
    script: page + '<text x="16" y="22" text-anchor="middle" font-family="Courier New,monospace" font-weight="bold" font-size="10" fill="#0a6a2a">#!sh</text><path d="M10 25h12" stroke="#555"/>',
    binary: page + '<text x="16" y="17" text-anchor="middle" font-family="Courier New,monospace" font-size="7" fill="#333">0101</text><text x="16" y="24" text-anchor="middle" font-family="Courier New,monospace" font-size="7" fill="#333">1100</text>',
    core: page + '<circle cx="16" cy="19" r="6" fill="#333" stroke="#000"/><path d="M19 14l3-3" stroke="#a52"/><path d="M22 10l2-1-1 2z" fill="#fc3"/>',
    image: page + '<rect x="9.5" y="11.5" width="13" height="13" fill="#7ab8e8" stroke="#000"/><path d="M10 24l4-6 3 4 2-2 3 4z" fill="#3a8a3a"/><circle cx="19" cy="15" r="1.8" fill="#fc3"/>',
    exec: '<path d="M16 3l12 13-12 13L4 16z" fill="#9ab" stroke="#000"/><path d="M16 3L4 16" stroke="#fff" stroke-width="1.5"/><path d="M16 8l7.5 8-7.5 8-7.5-8z" fill="#4a78c8" stroke="#000"/><circle cx="16" cy="16" r="2.5" fill="#fd5" stroke="#000"/>',
    action: '<path d="M16 3l12 13-12 13L4 16z" fill="#cba" stroke="#000"/><path d="M16 3L4 16" stroke="#fff" stroke-width="1.5"/><path d="M11 16h10M16 11v10" stroke="#a33" stroke-width="2.5"/>',
    terminal:
      '<rect x="3.5" y="3.5" width="25" height="19" fill="#c9c9c9" stroke="#000"/><rect x="6.5" y="6.5" width="19" height="13" fill="#111" stroke="#555"/>' +
      '<path d="M8 9h7M8 12h10M8 15h4" stroke="#7f7"/><rect x="13" y="14" width="3" height="2" fill="#7f7"/>' +
      '<path d="M11 22.5l-1 3h12l-1-3" fill="#aaa" stroke="#000"/><rect x="3.5" y="25.5" width="25" height="4" fill="#ddd" stroke="#000"/><path d="M6 27.5h20" stroke="#888" stroke-dasharray="1.5 1"/>',
    editor:
      '<path d="M6.5 4.5h17v24h-17z" fill="#fffbe0" stroke="#000"/><path d="M6.5 4.5h17v3h-17z" fill="#d94" stroke="#000"/>' +
      '<path d="M9 11h12M9 14h12M9 17h9M9 20h11M9 23h6" stroke="#668"/>' +
      '<path d="M27 10l2 2-11 11-3 1 1-3z" fill="#fc3" stroke="#000"/><path d="M15 24l1-3 2 2z" fill="#333"/>',
    calc:
      '<rect x="6.5" y="2.5" width="19" height="27" rx="1" fill="#b8b8b0" stroke="#000"/><rect x="8.5" y="4.5" width="15" height="6" fill="#bfd8b0" stroke="#333"/>' +
      '<text x="22" y="9.5" text-anchor="end" font-family="Courier New,monospace" font-size="6" font-weight="bold" fill="#000">3.14</text>' +
      '<g fill="#eee" stroke="#000" stroke-width=".8"><rect x="8.5" y="13" width="3" height="3"/><rect x="13" y="13" width="3" height="3"/><rect x="17.5" y="13" width="3" height="3"/>' +
      '<rect x="8.5" y="17.5" width="3" height="3"/><rect x="13" y="17.5" width="3" height="3"/><rect x="17.5" y="17.5" width="3" height="3"/>' +
      '<rect x="8.5" y="22" width="3" height="3"/><rect x="13" y="22" width="3" height="3"/><rect x="17.5" y="22" width="3" height="3"/></g>' +
      '<rect x="21.5" y="13" width="2.5" height="12" fill="#d66" stroke="#000" stroke-width=".8"/>',
    mail:
      '<path d="M3.5 13.5l12.5-8 12.5 8v15h-25z" fill="#a9b5c6" stroke="#000"/><rect x="7.5" y="9.5" width="17" height="13" fill="#fff" stroke="#000"/>' +
      '<path d="M10 13h12M10 16h12M10 19h8" stroke="#888"/><path d="M3.5 13.5l12.5 9 12.5-9" fill="#c8d2e0" stroke="#000"/><path d="M3.5 28.5l10-8M28.5 28.5l-10-8" stroke="#000"/>',
    'mail-new':
      '<path d="M3.5 13.5l12.5-8 12.5 8v15h-25z" fill="#a9b5c6" stroke="#000"/><rect x="7.5" y="3.5" width="17" height="15" fill="#fff" stroke="#000"/>' +
      '<path d="M10 7h12M10 10h12M10 13h8" stroke="#c22"/><path d="M3.5 13.5l12.5 9 12.5-9" fill="#c8d2e0" stroke="#000"/><path d="M3.5 28.5l10-8M28.5 28.5l-10-8" stroke="#000"/>' +
      '<circle cx="26" cy="6" r="4" fill="#e33" stroke="#000"/><text x="26" y="8.5" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="7" fill="#fff">!</text>',
    printer:
      '<path d="M9.5 2.5h13v9h-13z" fill="#fff" stroke="#000"/><path d="M11.5 5.5h9M11.5 8h9" stroke="#999"/>' +
      '<path d="M3.5 11.5h25v12h-25z" fill="#c4c4bc" stroke="#000"/><path d="M4.5 12.5h23" stroke="#fff"/><rect x="22" y="14" width="4" height="2" fill="#3c3"/>' +
      '<path d="M7.5 20.5h17v9h-17z" fill="#fff" stroke="#000"/><path d="M10 24h12M10 27h9" stroke="#999"/>',
    style:
      '<rect x="2.5" y="4.5" width="27" height="20" fill="#c9c9c9" stroke="#000"/><rect x="5.5" y="7.5" width="21" height="14" fill="#3f6f9f" stroke="#555"/>' +
      '<rect x="7" y="9" width="8" height="6" fill="#b24d7a" stroke="#000" stroke-width=".7"/><rect x="13" y="12" width="9" height="7" fill="#aeb2c3" stroke="#000" stroke-width=".7"/>' +
      '<path d="M11 24.5l-1 3h12l-1-3" fill="#aaa" stroke="#000"/><path d="M8 29.5h16" stroke="#000" stroke-width="1.5"/>' +
      '<path d="M24 2l5 4-6 9-3-2z" fill="#fc3" stroke="#000"/><path d="M20 13l3 2-2 3-2-1z" fill="#c33" stroke="#000"/>',
    help:
      '<path d="M5.5 4.5h17l4 3v21h-21z" fill="#3a6fb8" stroke="#000"/><path d="M8.5 4.5v24" stroke="#1d3d70"/><path d="M22.5 4.5v21l4 3" fill="none" stroke="#000"/>' +
      '<path d="M9.5 6.5h12v18h-12z" fill="#fff" stroke="#000"/>' +
      '<text x="15.5" y="21.5" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-weight="bold" font-size="15" fill="#1a3fa0">?</text>',
    trash:
      '<path d="M7.5 9.5h17l-2 19h-13z" fill="#b8bcc4" stroke="#000"/><path d="M11 12l1 14M16 12v14M21 12l-1 14" stroke="#6a6e76"/>' +
      '<path d="M5.5 6.5h21v3h-21z" fill="#d0d3da" stroke="#000"/><path d="M13.5 6.5v-2h5v2" fill="none" stroke="#000"/>',
    'trash-full':
      '<path d="M7.5 11.5h17l-2 17h-13z" fill="#b8bcc4" stroke="#000"/><path d="M11 14l1 12M16 14v12M21 14l-1 12" stroke="#6a6e76"/>' +
      '<path d="M8 11l3-7 6 2 2-4 6 5-2 4z" fill="#fff" stroke="#000"/><path d="M12 8l4 2M18 6l3 3" stroke="#888"/>' +
      '<path d="M5.5 9.5h21v2.5h-21z" fill="#d0d3da" stroke="#000" transform="rotate(-8 16 10)"/>',
    appmgr:
      '<path d="M3.5 10.5h25v18h-25z" fill="#8c7a5a" stroke="#000"/><path d="M3.5 10.5l4-6h17l4 6" fill="#b29e78" stroke="#000"/>' +
      '<circle cx="10" cy="18" r="3.5" fill="#e33" stroke="#000"/><rect x="14.5" y="14.5" width="6" height="6" fill="#36c" stroke="#000"/>' +
      '<path d="M25 21l-3.5-6-3.5 6z" fill="#fc3" stroke="#000"/><path d="M6 25h20" stroke="#5a4a30" stroke-width="1.5"/>',
    lock:
      '<path d="M10 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#000" stroke-width="4.5"/><path d="M10 14v-4a6 6 0 0 1 12 0v4" fill="none" stroke="#c8c8c8" stroke-width="2.5"/>' +
      '<rect x="6.5" y="13.5" width="19" height="15" fill="#e0b030" stroke="#000"/><path d="M7.5 14.5h17" stroke="#ffe080"/>' +
      '<circle cx="16" cy="20" r="2" fill="#000"/><path d="M16 21v4" stroke="#000" stroke-width="2"/>',
    exit:
      '<rect x="2.5" y="8.5" width="27" height="15" fill="#c33" stroke="#000"/><path d="M3.5 9.5h25" stroke="#f99"/>' +
      '<text x="16" y="20.5" text-anchor="middle" font-family="Arial,Helvetica" font-weight="bold" font-size="10" fill="#fff">EXIT</text>',
    floppy:
      '<path d="M4.5 4.5h21l2 2v21h-23z" fill="#333" stroke="#000"/><rect x="9.5" y="4.5" width="12" height="8" fill="#ccc" stroke="#000"/><rect x="17" y="6" width="2.5" height="5" fill="#333"/>' +
      '<rect x="7.5" y="16.5" width="17" height="11" fill="#fff" stroke="#000"/><path d="M10 20h12M10 23h9" stroke="#33a"/>',
    cdrom:
      '<circle cx="16" cy="16" r="12.5" fill="#d8dde4" stroke="#000"/><circle cx="16" cy="16" r="9" fill="#e8d0f0" opacity=".7"/><circle cx="16" cy="16" r="4" fill="#fff" stroke="#000"/><circle cx="16" cy="16" r="1.5" fill="#000"/><path d="M8 10a10 10 0 0 1 6-4" stroke="#fff" stroke-width="2" fill="none"/>',
    xeyes:
      '<ellipse cx="10" cy="16" rx="7.5" ry="11.5" fill="#fff" stroke="#000" stroke-width="2"/><ellipse cx="22" cy="16" rx="7.5" ry="11.5" fill="#fff" stroke="#000" stroke-width="2"/>' +
      '<circle cx="12" cy="18" r="2.5" fill="#000"/><circle cx="24" cy="18" r="2.5" fill="#000"/>',
    find:
      page + '<circle cx="14" cy="17" r="5.5" fill="#cde" stroke="#000" stroke-width="1.5"/><path d="M18 21l5 5" stroke="#000" stroke-width="3"/>',
    sam:
      '<rect x="3.5" y="12.5" width="25" height="15" fill="#c44" stroke="#000"/><path d="M3.5 12.5l3-4h19l3 4" fill="#e66" stroke="#000"/><path d="M12.5 8.5v-3h7v3" fill="none" stroke="#000" stroke-width="1.5"/>' +
      '<path d="M10 17l4 4-2 2-4-4zM22 16l-8 8" stroke="#000" stroke-width="1.5"/><rect x="18" y="15" width="6" height="2" fill="#ddd" stroke="#000" transform="rotate(-45 21 16)"/>',
    perf:
      '<rect x="3.5" y="4.5" width="25" height="23" fill="#111" stroke="#000"/><path d="M5 26V5" stroke="#555"/><path d="M5 22h3l2-6 3 3 3-10 3 7 2-3 3 4h3" fill="none" stroke="#3f3" stroke-width="1.5"/><path d="M5 15h22" stroke="#333" stroke-dasharray="2 2"/>',
    globe:
      '<circle cx="16" cy="16" r="12.5" fill="#4a8ad0" stroke="#000"/><path d="M8 9c3 1 4 4 3 6s2 3 1 6M18 5c-1 3 2 5 5 4s4 3 3 6M17 22c2-1 4 0 5 3" fill="none" stroke="#2a8a2a" stroke-width="3"/><ellipse cx="16" cy="16" rx="5" ry="12.5" fill="none" stroke="#0005"/><path d="M3.5 16h25" stroke="#0005"/>',
    info: '<circle cx="16" cy="16" r="13" fill="#3a6fb8" stroke="#000"/><circle cx="16" cy="9" r="2.3" fill="#fff"/><path d="M13 13.5h4.5v9.5h2v2h-7v-2h2v-7.5h-1.5z" fill="#fff"/>',
    warning: '<path d="M16 2.5l14 26h-28z" fill="#f2c830" stroke="#000" stroke-width="1.5"/><path d="M14.5 10h3l-.6 10h-1.8z" fill="#000"/><circle cx="16" cy="24" r="1.8" fill="#000"/>',
    error: '<path d="M10.5 2.5h11l8 8v11l-8 8h-11l-8-8v-11z" fill="#c22" stroke="#000"/><path d="M10 10l12 12M22 10l-12 12" stroke="#fff" stroke-width="3.5"/>',
    question: '<circle cx="16" cy="16" r="13" fill="#3c9a5a" stroke="#000"/><text x="16" y="23" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-weight="bold" font-size="20" fill="#fff">?</text>',
    working:
      '<path d="M7.5 2.5h17v3h-2c0 6-5 8-5 10.5s5 4.5 5 10.5h2v3h-17v-3h2c0-6 5-8 5-10.5s-5-4.5-5-10.5h-2z" fill="#eee" stroke="#000"/>' +
      '<path d="M11 6h10c0 4-5 6-5 8s-5-4-5-8zM10.5 26.5c0-3 5.5-6 5.5-6s5.5 3 5.5 6z" fill="#c90"/>',
    color:
      '<path d="M16 3.5c8 0 13 5 13 11 0 4-3 5-6 4s-4 2-2 5-1 5-6 5C8 28.5 3 23 3 16S8 3.5 16 3.5z" fill="#e8d6a8" stroke="#000"/>' +
      '<circle cx="9" cy="14" r="2.5" fill="#d33" stroke="#000"/><circle cx="13" cy="8.5" r="2.5" fill="#fc3" stroke="#000"/><circle cx="20" cy="8.5" r="2.5" fill="#3a3" stroke="#000"/><circle cx="24.5" cy="13" r="2.3" fill="#36c" stroke="#000"/><circle cx="10" cy="21" r="2.5" fill="#a3c" stroke="#000"/>',
    font: '<rect x="2.5" y="4.5" width="27" height="23" fill="#fff" stroke="#000"/><text x="5" y="22" font-family="Georgia,Times New Roman,serif" font-weight="bold" font-size="17" fill="#000">A</text><text x="16" y="22" font-family="Arial,Helvetica" font-size="13" fill="#1a3fa0">a</text><text x="23" y="22" font-family="Courier New,monospace" font-size="9" fill="#a22">a</text>',
    backdrop: '<rect x="2.5" y="4.5" width="27" height="23" fill="#7ab8e8" stroke="#000"/><path d="M3 27l8-11 6 7 4-4 8 8z" fill="#3a7a3a" stroke="#000"/><circle cx="22" cy="11" r="3" fill="#fc3" stroke="#000"/>',
    keyboard:
      '<rect x="1.5" y="9.5" width="29" height="14" fill="#d8d4c8" stroke="#000"/>' +
      '<g fill="#fff" stroke="#000" stroke-width=".7"><rect x="3.5" y="11.5" width="3" height="3"/><rect x="7.5" y="11.5" width="3" height="3"/><rect x="11.5" y="11.5" width="3" height="3"/><rect x="15.5" y="11.5" width="3" height="3"/><rect x="19.5" y="11.5" width="3" height="3"/><rect x="23.5" y="11.5" width="5" height="3"/>' +
      '<rect x="3.5" y="15.5" width="5" height="3"/><rect x="9.5" y="15.5" width="3" height="3"/><rect x="13.5" y="15.5" width="3" height="3"/><rect x="17.5" y="15.5" width="3" height="3"/><rect x="21.5" y="15.5" width="7" height="3"/>' +
      '<rect x="7.5" y="19.5" width="17" height="2.5"/></g>',
    mouse: '<path d="M10.5 9.5a5.5 5.5 0 0 1 11 0v12a5.5 5.5 0 0 1-11 0z" fill="#e8e4d8" stroke="#000"/><path d="M10.5 14.5h11M14 9.5v5M18 9.5v5" stroke="#000"/><path d="M16 4c0-3 6-2 6-4" fill="none" stroke="#000"/>',
    beep: '<path d="M5.5 12.5h5l7-6v19l-7-6h-5z" fill="#c8c8c8" stroke="#000"/><path d="M21 12a5 5 0 0 1 0 8M24 9a9 9 0 0 1 0 14M27 6a13 13 0 0 1 0 20" fill="none" stroke="#000" stroke-width="1.5"/>',
    screen: '<rect x="2.5" y="3.5" width="27" height="20" fill="#c9c9c9" stroke="#000"/><rect x="5.5" y="6.5" width="21" height="14" fill="#000"/><path d="M8 18l5-8 4 6 3-3 4 5" fill="none" stroke="#f3c" stroke-width="1.3"/><path d="M11 23.5l-1 3h12l-1-3" fill="#aaa" stroke="#000"/><path d="M8 28.5h16" stroke="#000" stroke-width="1.5"/>',
    window: '<rect x="2.5" y="4.5" width="27" height="23" fill="#b24d7a" stroke="#000"/><rect x="4.5" y="6.5" width="23" height="4" fill="#d8a6bc" stroke="#59263d"/><rect x="4.5" y="12.5" width="23" height="13" fill="#aeb2c3" stroke="#59263d"/><rect x="5" y="7" width="3" height="3" fill="#59263d"/><rect x="24" y="7" width="3" height="3" fill="#59263d"/>',
    startup: '<rect x="3.5" y="5.5" width="25" height="17" fill="#c9c9c9" stroke="#000"/><rect x="6.5" y="8.5" width="19" height="11" fill="#2a4a7a"/><circle cx="16" cy="14" r="3.5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M16 9.5v4" stroke="#fff" stroke-width="1.5"/><rect x="7.5" y="24.5" width="17" height="4" fill="#aaa" stroke="#000"/>',
    clock: null, // dynamic
    calendar: null // dynamic
  };

  function clockSvg(o) {
    var d = o.date || new Date();
    var h = d.getHours() % 12, m = d.getMinutes();
    var ha = (h + m / 60) * 30 * Math.PI / 180, ma = m * 6 * Math.PI / 180;
    var ticks = '';
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180;
      var r1 = i % 3 === 0 ? 9.5 : 11, r2 = 12.3;
      ticks += '<path d="M' + (16 + Math.sin(a) * r1).toFixed(2) + ' ' + (16 - Math.cos(a) * r1).toFixed(2) + 'L' + (16 + Math.sin(a) * r2).toFixed(2) + ' ' + (16 - Math.cos(a) * r2).toFixed(2) + '" stroke="#000" stroke-width="' + (i % 3 === 0 ? 1.6 : 0.8) + '"/>';
    }
    return '<circle cx="16" cy="16" r="14.5" fill="#c8c8c8" stroke="#000"/><circle cx="16" cy="16" r="13" fill="#fffef6" stroke="#666"/>' + ticks +
      '<path d="M16 16L' + (16 + Math.sin(ha) * 7).toFixed(2) + ' ' + (16 - Math.cos(ha) * 7).toFixed(2) + '" stroke="#000" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M16 16L' + (16 + Math.sin(ma) * 10.5).toFixed(2) + ' ' + (16 - Math.cos(ma) * 10.5).toFixed(2) + '" stroke="#000" stroke-width="1.5" stroke-linecap="round"/>' +
      '<circle cx="16" cy="16" r="1.4" fill="#a22"/>';
  }
  function calendarSvg(o) {
    var d = o.date || new Date();
    return '<rect x="3.5" y="3.5" width="25" height="26" fill="#fff" stroke="#000"/><rect x="3.5" y="3.5" width="25" height="8" fill="#c33" stroke="#000"/>' +
      '<path d="M8 2v4M24 2v4" stroke="#000" stroke-width="2"/>' +
      '<text x="16" y="10.5" text-anchor="middle" font-family="Arial,Helvetica" font-weight="bold" font-size="7" fill="#fff">' + CDE.MON[d.getMonth()].toUpperCase() + '</text>' +
      '<text x="16" y="26" text-anchor="middle" font-family="Arial,Helvetica" font-weight="bold" font-size="14" fill="#000">' + d.getDate() + '</text>';
  }


  /* ---------- Front Panel icons (HP-UX 11i look), 48x48 grid ---------- */
  function checker(x, y, w, h, c1, c2, s) {
    var o = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c1 + '"/>';
    for (var j = 0; j * s < h; j++) for (var i = 0; i * s < w; i++) if ((i + j) % 2) {
      o += '<rect x="' + (x + i * s) + '" y="' + (y + j * s) + '" width="' + Math.min(s, w - i * s) + '" height="' + Math.min(s, h - j * s) + '" fill="' + c2 + '"/>';
    }
    return o;
  }
  /* a grey Motif-ish slab: fill, light top/left edge, dark bottom/right edge */
  function slab(x, y, w, h, fill, lt, dk) {
    return '<rect x="' + (x + .5) + '" y="' + (y + .5) + '" width="' + (w - 1) + '" height="' + (h - 1) + '" fill="' + (fill || '#a8a8a8') + '" stroke="#000"/>' +
      '<path d="M' + (x + 1.5) + ' ' + (y + h - 2) + 'V' + (y + 1.5) + 'H' + (x + w - 2) + '" fill="none" stroke="' + (lt || '#d8d8d8') + '"/>' +
      '<path d="M' + (x + 2) + ' ' + (y + h - 1.5) + 'H' + (x + w - 1.5) + 'V' + (y + 2) + '" fill="none" stroke="' + (dk || '#6c6c6c') + '"/>';
  }
  function label(x, y, c1, c2) {
    return '<rect x="' + (x + .5) + '" y="' + (y + .5) + '" width="15" height="9" fill="#e8e8e8" stroke="#000"/>' +
      checker(x + 2, y + 2, 12, 3, c1, c2, 1.5) + '<rect x="' + (x + 2) + '" y="' + (y + 5) + '" width="12" height="2.5" fill="#111"/>';
  }
  function pencil(x, y, ang, len) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + ang + ')">' +
      '<path d="M0 0L5 -2.4V2.4z" fill="#e8d0a8" stroke="#000" stroke-width=".8"/><path d="M0 0L1.7 -.8V.8z" fill="#000"/>' +
      '<rect x="5" y="-2.4" width="' + len + '" height="4.8" fill="#f2e21e" stroke="#000" stroke-width=".8"/><path d="M5 .2h' + len + '" stroke="#a89810"/>' +
      '<rect x="' + (5 + len) + '" y="-2.4" width="2" height="4.8" fill="#b0b0b0" stroke="#000" stroke-width=".8"/>' +
      '<rect x="' + (7 + len) + '" y="-2.4" width="3" height="4.8" fill="#e040c0" stroke="#000" stroke-width=".8"/></g>';
  }
  var drawerFront = slab(8, 19, 34, 23);
  var FP = {
    'fp-home':
      '<path d="M12 20L32 8.5 39 20z" fill="#cfcfcf" stroke="#000"/><path d="M30 10l5-2.8 2 3.4-5 2.8z" fill="#1e2ee0" stroke="#000" stroke-width=".7"/>' +
      '<path d="M9.5 16.5h31v3h-31z" fill="#d0d0d0" stroke="#000"/>' +
      '<rect x="11" y="17" width="6" height="2" fill="#e01818"/><rect x="18" y="17" width="6" height="2" fill="#e020e0"/><rect x="25" y="17" width="6" height="2" fill="#18c018"/><rect x="32" y="17" width="6" height="2" fill="#18d8e8"/>' +
      drawerFront + label(17, 24, '#e81818', '#f0e020'),
    'fp-editor':
      slab(9, 5, 27, 35, '#e4e4e4', '#ffffff', '#8a8a8a') +
      '<g stroke="#333" stroke-dasharray="3 1 1 1 2 1 4 1"><path d="M13 11h18M13 15h18M13 19h14M13 23h10"/></g>' +
      pencil(24, 21, 42, 17),
    'fp-mail':
      '<rect x="9.5" y="11.5" width="29" height="17" fill="#e4e4e4" stroke="#000"/><rect x="10.5" y="13.5" width="29" height="17" fill="#ececec" stroke="#000"/>' +
      '<rect x="11.5" y="15.5" width="29" height="17" fill="#f4f4f4" stroke="#000"/>' +
      '<path d="M14 19h7M14 21h5" stroke="#444"/>' + checker(33, 18, 6, 4, '#e01818', '#18c018', 1) +
      '<path d="M18 27h10" stroke="#555"/>' +
      '<path d="M4.5 30.5L8.5 25.5h4v5M43.5 30.5l-4-5h-4v5" fill="#c8c8c8" stroke="#000"/>' +
      slab(4, 30, 40, 11, '#b0b0b0') + '<path d="M18 35.5h12" stroke="#555" stroke-width="1.5"/>',
    'fp-mail-new':
      '<rect x="9.5" y="15.5" width="29" height="14" fill="#e4e4e4" stroke="#000"/>' +
      '<g transform="rotate(-8 24 14)"><rect x="10.5" y="3.5" width="29" height="17" fill="#f8f8f8" stroke="#000"/><path d="M10.5 3.5l14.5 9 14.5-9" fill="none" stroke="#000"/>' +
      checker(33, 6, 6, 4, '#e01818', '#18c018', 1) + '</g>' +
      '<path d="M4.5 30.5L8.5 25.5h4v5M43.5 30.5l-4-5h-4v5" fill="#c8c8c8" stroke="#000"/>' +
      slab(4, 30, 40, 11, '#b0b0b0') + '<path d="M18 35.5h12" stroke="#555" stroke-width="1.5"/>',
    'fp-printer':
      '<path d="M15.5 10.5h17v10h-17z" fill="#fff" stroke="#000"/><g stroke="#555" stroke-dasharray="2 1"><path d="M18 13.5h12M18 16h12"/></g>' +
      '<path d="M5.5 23.5L9.5 19.5h29l4 4z" fill="#dadada" stroke="#000"/>' +
      slab(5, 23, 38, 12, '#c4c4c4', '#ececec', '#7a7a7a') + '<path d="M8 27.5h32" stroke="#8a8a8a"/><rect x="37" y="25" width="3" height="1.5" fill="#2c2"/>' +
      '<path d="M9.5 34.5h29v4h-29z" fill="#333" stroke="#000"/><path d="M8.5 37.5h31v3h-31z" fill="#cfcfcf" stroke="#000"/>',
    'fp-style':
      slab(14, 9, 27, 17, '#c0c0c0', '#e6e6e6', '#777') +
      '<rect x="17.5" y="12.5" width="7" height="5" fill="#d4d4d4" stroke="#000"/><path d="M19 15h4" stroke="#000"/><rect x="26.5" y="12.5" width="5" height="5" fill="#d4d4d4" stroke="#000"/>' +
      '<path d="M12 25V19H5" fill="none" stroke="#000"/>' +
      '<path d="M6.5 25.5h11v10a5.5 5.5 0 0 1-11 0z" fill="#cfcfcf" stroke="#000"/><path d="M10 25.5v5M14 25.5v5M6.5 30.5h11" stroke="#555"/>' +
      '<path d="M26 14c0-5 9-7 14.5-5.5 5 1.5 3.5 6.5-1 6.5-3 0-2 3-5 4-4 1.3-8.5-1-8.5-5z" fill="#ececec" stroke="#000"/>' +
      '<circle cx="29" cy="15" r="1.8" fill="#e01818"/><circle cx="32" cy="11.3" r="1.8" fill="#f0e020"/><circle cx="37" cy="10.2" r="1.8" fill="#e020e0"/><circle cx="33.5" cy="16.5" r="1.8" fill="#1e2ee0"/><circle cx="39" cy="13" r="1.6" fill="#18c018"/>' +
      '<g font-family="Georgia,Times New Roman,serif" font-weight="bold" fill="#fff" stroke="#000" stroke-width=".9" paint-order="stroke">' +
      '<text x="18" y="42" font-size="17">T</text><text x="28" y="43" font-size="12">T</text><text x="35.5" y="44" font-size="9">T</text></g>',
    'fp-appmgr':
      '<rect x="11.5" y="8.5" width="4" height="13" fill="#d0d0d0" stroke="#000"/><path d="M11.5 11h2M11.5 13.5h1.5M11.5 16h2M11.5 18.5h1.5" stroke="#000"/>' +
      slab(18, 5, 10, 16, '#a0a0a0') + '<rect x="20" y="7" width="6" height="3" fill="#333"/><g fill="#555"><rect x="20" y="11.5" width="1.5" height="1.5"/><rect x="22.5" y="11.5" width="1.5" height="1.5"/><rect x="25" y="11.5" width="1.5" height="1.5"/><rect x="20" y="14" width="1.5" height="1.5"/><rect x="22.5" y="14" width="1.5" height="1.5"/><rect x="25" y="14" width="1.5" height="1.5"/></g>' +
      pencil(30, 20, -55, 11) +
      drawerFront + label(17, 24, '#18d8e8', '#f0e020'),
    'fp-help':
      slab(6, 13, 6, 29, '#b0b0b0') +
      slab(12, 9, 6, 33, '#909090') + checker(14, 12, 2, 26, '#18d8e8', '#e01818', 1) +
      slab(18, 11, 8, 31, '#6c6c6c', '#9a9a9a', '#3a3a3a') +
      slab(26, 13, 6, 29, '#808080') + checker(28, 16, 2, 22, '#1e2ee0', '#f0e020', 1) +
      slab(32, 11, 7, 31, '#a4a4a4') +
      '<text x="23" y="33" text-anchor="middle" font-family="Arial,Helvetica" font-weight="bold" font-size="19" fill="#fff" stroke="#000" stroke-width="1" paint-order="stroke">?</text>',
    'fp-trash':
      '<path d="M12.5 14.5h23v26h-23z" fill="#a8a8a8" stroke="#000"/><path d="M14 16v23" stroke="#d0d0d0"/><path d="M34 16v24.5" stroke="#6c6c6c"/>' +
      '<path d="M11.5 15.5v-3a3 3 0 0 1 3-3h19a3 3 0 0 1 3 3v3z" fill="#c4c4c4" stroke="#000"/><path d="M13 14v-1.5a1.5 1.5 0 0 1 1.5-1.5h19" fill="none" stroke="#ececec"/>' +
      '<rect x="20.5" y="37.5" width="7" height="3" fill="#222" stroke="#000"/>',
    'fp-trash-full':
      '<path d="M12.5 14.5h23v26h-23z" fill="#a8a8a8" stroke="#000"/><path d="M14 16v23" stroke="#d0d0d0"/><path d="M34 16v24.5" stroke="#6c6c6c"/>' +
      '<path d="M14 15l3-6 6 2 3-5 7 4-1 5z" fill="#fff" stroke="#000"/><path d="M18 11l4 2M26 9l4 3" stroke="#888"/>' +
      '<g transform="rotate(-14 12 15)"><path d="M11.5 15.5v-3a3 3 0 0 1 3-3h19a3 3 0 0 1 3 3v3z" fill="#c4c4c4" stroke="#000"/></g>' +
      '<rect x="20.5" y="37.5" width="7" height="3" fill="#222" stroke="#000"/>',
    'fp-lock':
      '<path d="M17 21v-6a7 7 0 0 1 14 0v6" fill="none" stroke="#000" stroke-width="4"/><path d="M17 21v-6a7 7 0 0 1 14 0v6" fill="none" stroke="#bdbdbd" stroke-width="2"/>' +
      slab(13, 20, 22, 18, '#a8a8a8') + '<path d="M15 24.5h18M15 27.5h18M15 30.5h18M15 33.5h18" stroke="#5a5a5a"/>',
    'fp-exit':
      slab(4, 12, 40, 24, '#a8a8a8') +
      '<g font-family="Lucida Console,Menlo,Courier New,monospace" font-size="15" text-anchor="middle"><text x="25" y="30" fill="#f0f0f0">EXIT</text><text x="24" y="29" fill="#000">EXIT</text></g>'
  };
  function fpClockSvg(o) {
    var d = o.date || new Date(), h = d.getHours() % 12, m = d.getMinutes();
    var ha = (h + m / 60) * 30 * Math.PI / 180, ma = m * 6 * Math.PI / 180, out = '';
    out += '<rect x="3.5" y="3.5" width="41" height="41" rx="5" fill="#8a9eb0" stroke="#4e5a66"/><path d="M4.5 38V9a4.5 4.5 0 0 1 4.5-4.5h29" fill="none" stroke="#e2eaf0" stroke-width="1.5"/>';
    out += '<path d="M14.5 7.5h19l7 7v19l-7 7h-19l-7-7v-19z" fill="#7d91a2" stroke="#5c6c7a"/>';
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6, x = 24 + Math.sin(a) * 15, y = 24 - Math.cos(a) * 15;
      out += i % 3 === 0 ? '<path d="M' + (x - 1.8) + ' ' + y + 'h3.6M' + x + ' ' + (y - 1.8) + 'v3.6" stroke="#fff" stroke-width="1.1"/>' : '<rect x="' + (x - .7) + '" y="' + (y - .7) + '" width="1.4" height="1.4" fill="#fff"/>';
    }
    var hand = function (ang, len, w) {
      var p = 'M24 24L' + (24 + Math.sin(ang) * len).toFixed(2) + ' ' + (24 - Math.cos(ang) * len).toFixed(2);
      return '<path d="' + p + '" stroke="#34404a" stroke-width="' + (w + 1.4) + '" stroke-linecap="round"/><path d="' + p + '" stroke="#eef2f5" stroke-width="' + w + '" stroke-linecap="round"/>';
    };
    return out + hand(ha, 9, 1.6) + hand(ma, 13, 1.2);
  }
  function fpCalendarSvg(o) {
    var d = o.date || new Date();
    return slab(7, 6, 33, 38, '#b4b4b4', '#e4e4e4', '#6c6c6c') +
      '<path d="M32.5 43.5L39.5 36.5V43.5z" fill="#e6e6e6" stroke="#000"/><path d="M33 43l6-6" stroke="#888"/>' +
      '<path d="M12 2.5h2.4v5l-1.2 2-1.2-2z" fill="#d8d8d8" stroke="#000" stroke-width=".8"/><path d="M32 2.5h2.4v5l-1.2 2-1.2-2z" fill="#d8d8d8" stroke="#000" stroke-width=".8"/>' +
      '<g font-family="Lucida Console,Menlo,Courier New,monospace" font-weight="bold" fill="#000">' +
      '<text x="23.5" y="23" text-anchor="middle" font-size="13">' + CDE.MON[d.getMonth()] + '</text>' +
      '<text x="27" y="37" text-anchor="middle" font-size="13">' + d.getDate() + '</text></g>';
  }
  CDE.fpIconNames = Object.keys(FP).concat(['fp-clock', 'fp-calendar']);

  CDE.iconSvg = function (name, size, opts) {
    size = size || 32;
    var body;
    if (name === 'fp-clock' || name === 'fp-calendar' || FP[name]) {
      body = name === 'fp-clock' ? fpClockSvg(opts || {}) : name === 'fp-calendar' ? fpCalendarSvg(opts || {}) : FP[name];
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 48 48" class="icon">' + body + '</svg>';
    }
    if (name === 'clock') body = clockSvg(opts || {});
    else if (name === 'calendar') body = calendarSvg(opts || {});
    else body = I[name] || I.file;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 32 32" class="icon">' + body + '</svg>';
  };
  CDE.icon = function (name, size, opts) {
    var s = document.createElement('span');
    s.style.display = 'inline-flex';
    s.innerHTML = CDE.iconSvg(name, size, opts);
    return s;
  };
  CDE.iconNames = Object.keys(I);
})(window.CDE);
