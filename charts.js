/* charts.js — petits graphiques SVG sans dépendance.
   La source de vérité est le <table> placé dans chaque <figure class="viz"> :
   sans JavaScript on lit le tableau ; avec, on voit le graphique et un bouton permet de revenir au tableau.
   data-chart="hbar" : 1re colonne = catégorie, colonnes suivantes = séries (th[data-skip] = colonne ignorée).
   data-chart="line" : 1re colonne = abscisse numérique, colonnes suivantes = séries. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  var COLORS = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)'];
  var ctx = document.createElement('canvas').getContext('2d');

  function S(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function H(name, cls, text, parent) {
    var e = document.createElement(name);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function textW(text, px, weight) {
    ctx.font = (weight || 400) + ' ' + px + 'px ' + FONT;
    return ctx.measureText(text).width;
  }
  function parseNum(s) {
    var t = String(s).replace(/[  \s]/g, '').replace(',', '.');
    var m = t.match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function decimals(s) {
    var m = String(s).replace(',', '.').match(/\.(\d+)/);
    return m ? m[1].length : 0;
  }
  function fmt(v, d) {
    return v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function niceStep(max, target) {
    var raw = max / target, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), r = raw / p;
    var s = r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10;
    return s * p;
  }
  function wrap2(label, px, maxW) {
    if (textW(label, px) <= maxW) return [label];
    var words = label.split(' '), best = null;
    for (var i = 1; i < words.length; i++) {
      var a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      var w = Math.max(textW(a, px), textW(b, px));
      if (!best || w < best.w) best = { w: w, lines: [a, b] };
    }
    return best ? best.lines : [label];
  }

  function readTable(table) {
    var ths = [].slice.call(table.querySelectorAll('thead th'));
    var keep = [];
    ths.forEach(function (th, i) { if (i > 0 && !th.hasAttribute('data-skip')) keep.push(i); });
    var rows = [].map.call(table.querySelectorAll('tbody tr'), function (tr) {
      var cells = [].map.call(tr.children, function (c) { return c.textContent.trim(); });
      return {
        label: cells[0],
        raw: keep.map(function (i) { return cells[i]; }),
        values: keep.map(function (i) { return parseNum(cells[i]); }),
        em: tr.hasAttribute('data-em'),
        note: tr.getAttribute('data-note') || '',
        group: tr.getAttribute('data-group') || ''
      };
    });
    return {
      xname: ths.length ? ths[0].textContent.trim() : '',
      series: keep.map(function (i) { return ths[i].textContent.trim(); }),
      rows: rows
    };
  }

  function makeTip(plot) {
    var tip = H('div', 'viz-tip', null, plot);
    tip.hidden = true;
    return {
      show: function (head, lines, x, y) {
        tip.textContent = '';
        if (head) H('div', 'viz-tip-head', head, tip);
        lines.forEach(function (l) {
          var row = H('div', 'viz-tip-row', null, tip);
          var key = H('span', 'k', null, row);
          key.style.borderTopColor = l.color;
          H('b', null, l.value, row);
          if (l.label) H('span', 'viz-tip-label', ' ' + l.label, row);
        });
        tip.hidden = false;
        var pw = plot.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
        var left = Math.min(Math.max(x + 12, 4), Math.max(4, pw - tw - 4));
        var top = y - th - 10;
        if (top < 0) top = y + 14;
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
      },
      hide: function () { tip.hidden = true; }
    };
  }

  function legend(plot, series) {
    var lg = H('div', 'viz-legend', null, plot);
    series.forEach(function (name, i) {
      var item = H('span', null, null, lg);
      var sw = H('i', null, null, item);
      sw.style.background = COLORS[i];
      item.appendChild(document.createTextNode(name));
    });
  }

  /* ---------- barres horizontales ---------- */
  function hbar(fig, data, W, plot) {
    var unit = fig.getAttribute('data-unit') || '';
    var nS = data.series.length;
    var narrow = W < 520;
    var dec = 0, maxV = 0, anyEm = false;
    data.rows.forEach(function (r) {
      anyEm = anyEm || r.em;
      r.raw.forEach(function (x) { dec = Math.max(dec, decimals(x)); });
      r.values.forEach(function (v) { if (v > maxV) maxV = v; });
    });
    var forced = parseFloat(fig.getAttribute('data-max'));
    var step = niceStep(forced || maxV, narrow ? 3 : 5);
    var top = forced || Math.ceil(maxV / step - 1e-9) * step;
    var BAR = nS > 1 ? 14 : 16, GAP = 2, PAD = nS > 1 ? 9 : 8;
    var band = nS * BAR + (nS - 1) * GAP + 2 * PAD;
    var labelW = 0;
    data.rows.forEach(function (r) { labelW = Math.max(labelW, textW(r.label, 13)); });
    var gutter = narrow ? 0 : Math.min(Math.ceil(labelW) + 14, Math.floor(W * 0.4));
    var labelLine = narrow ? 18 : 0;
    var direct = nS > 1 && nS <= 4;
    var valW = 0;
    data.rows.forEach(function (r, ri) {
      r.values.forEach(function (v, si) {
        var t = fmt(v, dec) + unit;
        var w = textW(t, 12, 600);
        if (direct && ri === 0) w += textW('  ' + data.series[si], 12);
        valW = Math.max(valW, w);
      });
    });
    var right = Math.ceil(valW) + 12;
    var x0 = gutter, pw = Math.max(40, W - right - x0);
    var groups = 0, prevG = null;
    data.rows.forEach(function (r) { if (r.group && r.group !== prevG) groups++; prevG = r.group; });
    var GH = 24, AX = 24;
    var Hh = data.rows.length * (band + labelLine) + groups * GH + AX + 2;

    if (nS > 1) legend(plot, data.series);
    var svg = S('svg', { viewBox: '0 0 ' + W + ' ' + Hh, width: W, height: Hh, role: 'group', 'aria-label': (fig.querySelector('.viz-title') || {}).textContent || 'Graphique' }, plot);
    var tip = makeTip(plot);
    var plotH = Hh - AX;

    for (var t = 0; t <= top + 1e-9; t += step) {
      var gx = x0 + (t / top) * pw;
      S('line', { x1: gx, x2: gx, y1: 0, y2: plotH, class: t === 0 ? 'v-axis' : 'v-grid' }, svg);
      var tl = S('text', { x: gx, y: plotH + 16, class: 'v-tick', 'text-anchor': t === 0 ? 'start' : 'middle' }, svg);
      tl.textContent = fmt(t, decimals(String(step))) + unit;
    }

    var y = 0;
    prevG = null;
    data.rows.forEach(function (r, ri) {
      if (r.group && r.group !== prevG) {
        var gt = S('text', { x: 0, y: y + 16, class: 'v-group' }, svg);
        gt.textContent = r.group;
        y += GH;
      }
      prevG = r.group;
      if (narrow) {
        var nl = S('text', { x: 0, y: y + 13, class: 'v-label' }, svg);
        nl.textContent = r.label;
      } else {
        var lines = wrap2(r.label, 13, gutter - 14);
        var cy = y + band / 2;
        lines.forEach(function (ln, li) {
          var lt = S('text', { x: gutter - 12, y: cy + 4 + (li - (lines.length - 1) / 2) * 15, class: 'v-label' + (r.em ? ' v-em' : ''), 'text-anchor': 'end' }, svg);
          lt.textContent = ln;
        });
      }
      var by = y + labelLine + PAD;
      r.values.forEach(function (v, si) {
        if (isNaN(v)) return;
        var w = Math.max(1, (v / top) * pw), yy = by + si * (BAR + GAP), rad = Math.min(4, w);
        var color = nS > 1 ? COLORS[si] : (anyEm && !r.em ? 'var(--deemph)' : COLORS[0]);
        var d = 'M' + x0 + ',' + yy + 'h' + (w - rad) + 'a' + rad + ',' + rad + ' 0 0 1 ' + rad + ',' + rad +
          'v' + (BAR - 2 * rad) + 'a' + rad + ',' + rad + ' 0 0 1 ' + (-rad) + ',' + rad + 'h' + (-(w - rad)) + 'z';
        var bar = S('path', { d: d, fill: color, class: 'v-bar' }, svg);
        var vt = S('text', { x: x0 + w + 6, y: yy + BAR / 2 + 4, class: 'v-value' }, svg);
        vt.textContent = fmt(v, dec) + unit;
        if (direct && ri === 0) {
          var sn = S('tspan', { class: 'v-series' }, vt);
          sn.textContent = '  ' + data.series[si];
        }
        var hit = S('rect', {
          x: 0, y: nS > 1 ? yy - GAP / 2 : y, width: W, height: nS > 1 ? BAR + GAP : band + labelLine,
          fill: 'transparent', tabindex: 0, role: 'img', class: 'v-hit',
          'aria-label': r.label + (nS > 1 ? ' — ' + data.series[si] : '') + ' : ' + fmt(v, dec) + unit + (r.note ? '. ' + r.note : '')
        }, svg);
        function show(px, py) {
          bar.classList.add('v-hover');
          var rows = [{ value: fmt(v, dec) + unit, label: nS > 1 ? data.series[si] : '', color: color }];
          tip.show(r.label, r.note ? rows.concat([{ value: '', label: r.note, color: 'transparent' }]) : rows, px, py);
        }
        function hide() { bar.classList.remove('v-hover'); tip.hide(); }
        hit.addEventListener('pointermove', function (ev) {
          var b = plot.getBoundingClientRect();
          show(ev.clientX - b.left, ev.clientY - b.top);
        });
        hit.addEventListener('pointerleave', hide);
        hit.addEventListener('focus', function () {
          var sb = svg.getBoundingClientRect(), b = plot.getBoundingClientRect();
          show(sb.left - b.left + x0 + w, sb.top - b.top + yy);
        });
        hit.addEventListener('blur', hide);
      });
      y += band + labelLine;
    });
  }

  /* ---------- courbes ---------- */
  function line(fig, data, W, plot) {
    var unit = fig.getAttribute('data-unit') || '';
    var yTitle = fig.getAttribute('data-ytitle') || '';
    var xs = data.rows.map(function (r) { return parseNum(r.label); });
    var nS = data.series.length;
    var dec = 0, maxV = 0;
    data.rows.forEach(function (r) {
      r.raw.forEach(function (x) { dec = Math.max(dec, decimals(x)); });
      r.values.forEach(function (v) { if (v > maxV) maxV = v; });
    });
    var forced = parseFloat(fig.getAttribute('data-max'));
    var step = niceStep(forced || maxV, 4);
    var top = forced || Math.ceil(maxV / step - 1e-9) * step;
    var last = data.rows[data.rows.length - 1];
    var endW = 0;
    data.series.forEach(function (s, i) {
      endW = Math.max(endW, textW(fmt(last.values[i], dec) + unit + ' ' + (nS > 1 ? s : ''), 12, 600));
    });
    var narrow = W < 520;
    var M = { l: 40, r: narrow ? 46 : Math.ceil(endW) + 16, t: yTitle ? 26 : 10, b: 40 };
    var Hh = Math.round(Math.max(210, Math.min(300, W * 0.46)));
    var pw = W - M.l - M.r, ph = Hh - M.t - M.b;
    var xmin = xs[0], xmax = xs[xs.length - 1];
    function X(v) { return M.l + (xmax === xmin ? 0 : (v - xmin) / (xmax - xmin)) * pw; }
    function Y(v) { return M.t + ph - (v / top) * ph; }

    if (nS > 1) legend(plot, data.series);
    var svg = S('svg', { viewBox: '0 0 ' + W + ' ' + Hh, width: W, height: Hh, tabindex: 0, role: 'img',
      'aria-label': ((fig.querySelector('.viz-title') || {}).textContent || 'Courbe') + '. Flèches gauche et droite pour lire les valeurs.' }, plot);
    var tip = makeTip(plot);

    if (yTitle) { var yt = S('text', { x: 0, y: 12, class: 'v-tick' }, svg); yt.textContent = yTitle; }
    for (var t = 0; t <= top + 1e-9; t += step) {
      S('line', { x1: M.l, x2: M.l + pw, y1: Y(t), y2: Y(t), class: t === 0 ? 'v-axis' : 'v-grid' }, svg);
      var tl = S('text', { x: M.l - 8, y: Y(t) + 4, class: 'v-tick', 'text-anchor': 'end' }, svg);
      tl.textContent = fmt(t, decimals(String(step))) + unit;
    }
    var every = Math.ceil(xs.length / (narrow ? 6 : 12));
    xs.forEach(function (x, i) {
      if (i % every !== 0 && i !== xs.length - 1) return;
      var xl = S('text', { x: X(x), y: M.t + ph + 16, class: 'v-tick', 'text-anchor': 'middle' }, svg);
      xl.textContent = data.rows[i].label;
    });
    var xt = S('text', { x: M.l + pw / 2, y: Hh - 4, class: 'v-tick', 'text-anchor': 'middle' }, svg);
    xt.textContent = data.xname;

    var ends = [];
    data.series.forEach(function (s, si) {
      var d = '';
      data.rows.forEach(function (r, i) { if (!isNaN(r.values[si])) d += (d ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(r.values[si]).toFixed(1); });
      S('path', { d: d, fill: 'none', stroke: COLORS[si], 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      ends.push({ si: si, y: Y(last.values[si]), v: last.values[si], name: s });
    });
    ends.sort(function (a, b) { return a.y - b.y; });
    var collide = false;
    for (var i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) collide = true;
    ends.forEach(function (e) {
      S('circle', { cx: X(xmax), cy: e.y, r: 4, fill: COLORS[e.si], stroke: 'var(--surface-1)', 'stroke-width': 2 }, svg);
      if (collide) return;
      var et = S('text', { x: X(xmax) + 9, y: e.y + 4, class: 'v-value' }, svg);
      et.textContent = fmt(e.v, dec) + unit;
      if (nS > 1 && !narrow) { var sn = S('tspan', { class: 'v-series' }, et); sn.textContent = ' ' + e.name; }
    });

    var cross = S('line', { y1: M.t, y2: M.t + ph, class: 'v-cross', visibility: 'hidden' }, svg);
    var dots = data.series.map(function (s, si) {
      return S('circle', { r: 4, fill: COLORS[si], stroke: 'var(--surface-1)', 'stroke-width': 2, visibility: 'hidden' }, svg);
    });
    var cur = -1;
    function showAt(i) {
      cur = i;
      var x = X(xs[i]);
      cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
      var minY = Hh;
      var rows = data.series.map(function (s, si) {
        var v = data.rows[i].values[si];
        dots[si].setAttribute('cx', x); dots[si].setAttribute('cy', Y(v)); dots[si].setAttribute('visibility', 'visible');
        minY = Math.min(minY, Y(v));
        return { value: fmt(v, dec) + unit, label: nS > 1 ? s : '', color: COLORS[si] };
      });
      var sb = svg.getBoundingClientRect(), b = plot.getBoundingClientRect();
      tip.show(data.xname + ' ' + data.rows[i].label, rows, sb.left - b.left + x, sb.top - b.top + minY);
    }
    function hide() {
      cur = -1; cross.setAttribute('visibility', 'hidden');
      dots.forEach(function (d) { d.setAttribute('visibility', 'hidden'); });
      tip.hide();
    }
    var over = S('rect', { x: M.l - 6, y: M.t, width: pw + 12, height: ph, fill: 'transparent' }, svg);
    over.addEventListener('pointermove', function (ev) {
      var sb = svg.getBoundingClientRect();
      var px = (ev.clientX - sb.left) * (W / sb.width), best = 0, bd = Infinity;
      xs.forEach(function (x, i) { var dd = Math.abs(X(x) - px); if (dd < bd) { bd = dd; best = i; } });
      showAt(best);
    });
    over.addEventListener('pointerleave', hide);
    svg.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight') { showAt(Math.min(xs.length - 1, cur + 1)); ev.preventDefault(); }
      else if (ev.key === 'ArrowLeft') { showAt(Math.max(0, cur < 0 ? 0 : cur - 1)); ev.preventDefault(); }
      else if (ev.key === 'Escape') hide();
    });
    svg.addEventListener('blur', hide);
  }

  function init(fig) {
    var table = fig.querySelector('table');
    if (!table) return;
    var data = readTable(table);
    var plot = fig.querySelector('.viz-plot');
    if (!plot) { plot = H('div', 'viz-plot'); table.parentNode.insertBefore(plot, table); }
    var tools = H('div', 'viz-tools');
    plot.parentNode.insertBefore(tools, plot);
    var btn = H('button', 'viz-toggle', 'Voir les données', tools);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', function () {
      var on = fig.classList.toggle('viz-show-table');
      btn.textContent = on ? 'Voir le graphique' : 'Voir les données';
      btn.setAttribute('aria-pressed', String(on));
    });
    fig.classList.add('viz-ready');
    var kind = fig.getAttribute('data-chart');
    var lastW = 0;
    function render() {
      var W = Math.floor(plot.clientWidth);
      if (!W || W === lastW) return;
      lastW = W;
      plot.textContent = '';
      (kind === 'line' ? line : hbar)(fig, data, W, plot);
    }
    render();
    if ('ResizeObserver' in window) new ResizeObserver(render).observe(plot);
    else window.addEventListener('resize', render);
  }

  function boot() { [].forEach.call(document.querySelectorAll('figure.viz[data-chart]'), init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
