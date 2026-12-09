/* ==========================================================================
   Takibat prototip — charts.js
   Elle yazılmış SVG/HTML grafikler (kütüphane yok):
   ring · heatmap ("yaşam takvimi") · line (trend) · bars · podium · matrix
   ========================================================================== */
(function (T) {
  'use strict';
  var C = T.Charts = {};
  var gid = 0;

  /* ---------- İlerleme halkası ----------
     o: { pct, size, stroke, key, color, inner(html), label } */
  C.ring = function (o) {
    var size = o.size || 120, sw = o.stroke || 10;
    var r = (size - sw) / 2, circ = 2 * Math.PI * r;
    var pct = o.pct == null ? 0 : o.pct;
    var prev = o.key && T.ui.rings[o.key] != null ? T.ui.rings[o.key] : 0;
    var start = circ * (1 - prev / 100), target = circ * (1 - pct / 100);
    return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="' + T.esc(o.label || ('%' + pct)) + '">' +
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      '<circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + sw + '" fill="none"/>' +
      '<circle class="ring-bar' + (pct >= 100 ? ' full' : '') + '" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + sw + '" fill="none"' +
      (o.color ? ' style="stroke:' + o.color + '"' : '') +
      ' stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + start.toFixed(2) + '" data-ring="' + (o.key || '') + '" data-pct="' + pct + '" data-off="' + target.toFixed(2) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg><div class="ring-center">' + (o.inner || '') + '</div></div>';
  };
  /* Render sonrası: halkaları hedef değere kaydır */
  C.animate = function (root) {
    /* Mürekkep dolumu: önceki değerden yeni değere yükselir */
    T.$$('[data-fill]', root).forEach(function (el) {
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        el.style.height = el.getAttribute('data-fill') + '%';
        T.ui.rings[el.getAttribute('data-fill-key')] = +el.getAttribute('data-fill');
      }); });
    });
    var els = T.$$('[data-ring]', root);
    if (!els.length) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        els.forEach(function (el) {
          el.style.strokeDashoffset = el.getAttribute('data-off');
          var k = el.getAttribute('data-ring');
          if (k) T.ui.rings[k] = +el.getAttribute('data-pct');
        });
      });
    });
  };

  /* ---------- Isı haritası (GitHub benzeri, Pzt–Paz satırları) ----------
     fn(dk) → {done,total,excused}; o: { weeks, width, action, ctx } */
  C.level = function (d) {
    if (!d || d.excused) return 'x';
    if (!d.total) return 'n';
    var p = d.done / d.total;
    if (p === 0) return 0;
    if (p < 0.34) return 1;
    if (p < 0.67) return 2;
    if (p < 1) return 3;
    return 4;
  };
  /* Seri kilometre taşları: art arda tam günlerin her 7.'si ✦ ile işaretlenir.
     Nötr (plansız/mazeretli) günler seriyi bozmaz. Bugün henüz bitmediyse sayılmaz. */
  C.milestones = function (fn, from, to) {
    var out = {}, run = 0, k = from;
    while (k <= to) {
      var d = fn(k);
      if (d.total && d.done === d.total) { run++; if (run % 7 === 0) out[k] = run; }
      else if (d.total && k !== T.today()) run = 0;
      k = T.addDays(k, 1);
    }
    return out;
  };
  function tipFor(dk, v) {
    var t = T.fmtShort(dk) + ' ' + T.WD_SHORT[T.wd(dk)] + ' · ';
    if (v.excused) return t + 'Mazeretli gün';
    if (!v.total) return t + 'Görev yok';
    var s = '%' + T.pct(v.done, v.total) + ' (' + v.done + '/' + v.total + ')';
    return t + (dk === T.today() && v.done < v.total ? 'Bugün · devam ediyor · ' + s : s);
  }
  C.legend = function () {
    return '<div class="hm-legend"><span>Az</span><i class="hm-sw hm-0"></i><i class="hm-sw hm-1"></i><i class="hm-sw hm-2"></i><i class="hm-sw hm-3"></i><i class="hm-sw hm-4"></i><span>Tam gün</span>' +
      '<span class="lg-item"><i class="hm-sw hm-ms">✦</i>7 günlük seri</span><span class="lg-item"><i class="hm-sw hm-x-sw"></i>Mazeretli</span><span class="lg-item"><i class="hm-sw hm-wait-sw"></i>Bugün</span></div>';
  };

  /* Haftalık şerit (13+ hafta, GitHub benzeri, Pzt–Paz satırları) */
  C.heatmap = function (fn, o) {
    o = o || {};
    var weeks = o.weeks || 13, gap = 3, labelW = 24, top = 16;
    var width = o.width || 326;
    var cs = Math.min(24, Math.floor((width - labelW - weeks * gap) / weeks));
    var today = T.today();
    var start = T.addDays(today, -T.wd(today) - 7 * (weeks - 1));
    var ms = C.milestones(fn, start, today);
    var W = labelW + weeks * (cs + gap), H = top + 7 * (cs + gap);
    var out = [], lastMonth = -1;
    for (var w = 0; w < weeks; w++) {
      var wk = T.addDays(start, w * 7);
      var mo = T.parse(wk).getMonth();
      var x = labelW + w * (cs + gap);
      if (mo !== lastMonth && (w < weeks - 1)) {
        out.push('<text class="hm-label" x="' + x + '" y="10">' + T.MONTHS_SHORT[mo] + '</text>');
        lastMonth = mo;
      }
      for (var d = 0; d < 7; d++) {
        var dk = T.addDays(start, w * 7 + d);
        if (dk > today) continue;
        var v = fn(dk);
        var lvl = C.level(v);
        var y = top + d * (cs + gap);
        var wait = dk === today && v.total && v.done < v.total && !v.excused;
        var tip = tipFor(dk, v);
        out.push('<rect class="hm hm-' + lvl + (dk === today ? ' hm-today' : '') + (wait ? ' hm-wait' : '') + '" x="' + x + '" y="' + y + '" width="' + cs + '" height="' + cs +
          '" rx="' + Math.round(cs * 0.28) + '" style="animation-delay:' + (w * 22) + 'ms" data-action="hm" data-tip="' + T.esc(tip) + '" tabindex="-1"><title>' + T.esc(tip) + '</title></rect>');
        if (ms[dk]) out.push('<text class="hm-star" x="' + (x + cs / 2) + '" y="' + (y + cs * 0.68) + '" text-anchor="middle" font-size="' + Math.round(cs * 0.55) + '">✦</text>');
        if (lvl === 'x') out.push('<path class="hm-x" d="M' + (x + cs * 0.3) + ' ' + (y + cs * 0.7) + 'L' + (x + cs * 0.7) + ' ' + (y + cs * 0.3) + '"/>');
      }
    }
    [0, 2, 4, 6].forEach(function (d) {
      out.push('<text class="hm-label" x="0" y="' + (top + d * (cs + gap) + cs * 0.7) + '">' + T.WD_2[d] + '</text>');
    });
    return '<div class="heatmap"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:' + W + 'px" role="img" aria-label="Isı haritası: son ' + weeks + ' hafta">' + out.join('') + '</svg>' + C.legend() + '</div>';
  };

  /* Ay takvimi (kısa dönemler): Pzt hizalı 7 sütun, büyük hücreler, gün numaraları.
     o: { keys (dönem), ctx } — dönem dışı günler soluk gösterilir. */
  C.calendar = function (fn, o) {
    var today = T.today();
    var first = o.keys[0];
    var from = first < today ? first : today;
    /* en az 5 hafta göster, takvim gibi dursun */
    var start = T.addDays(from, -T.wd(from));
    var end = T.addDays(today, 6 - T.wd(today));
    if (T.diff(end, start) + 1 < 35) start = T.addDays(end, -34);
    var ms = C.milestones(fn, T.addDays(start, -60), today);
    var m1 = T.parse(start).getMonth(), m2 = T.parse(today).getMonth();
    var title = m1 === m2 ? T.MONTHS[m2] + ' ' + T.parse(today).getFullYear() : T.MONTHS[m1] + ' – ' + T.MONTHS[m2] + ' ' + T.parse(today).getFullYear();
    var cells = [], i = 0, k = start;
    while (k <= end) {
      var d = T.parse(k);
      var inPeriod = (k >= first && k <= today) || k === today;
      if (k > today) {
        cells.push('<span class="cal-c cal-future" aria-hidden="true"><b>' + d.getDate() + '</b></span>');
      } else {
        var v = fn(k);
        var lvl = C.level(v);
        var wait = k === today && v.total && v.done < v.total && !v.excused;
        var tip = tipFor(k, v);
        cells.push('<button type="button" class="cal-c ' + (inPeriod ? 'hm-' + lvl : 'cal-out') + (k === today ? ' cal-today' : '') + (wait ? ' cal-wait' : '') + (d.getDate() === 1 ? ' cal-first' : '') +
          '" style="animation-delay:' + (Math.floor(i / 7) * 45 + (i % 7) * 12) + 'ms" data-action="hm" data-tip="' + T.esc(tip) + '" aria-label="' + T.esc(tip) + '">' +
          '<b>' + (d.getDate() === 1 ? T.MONTHS_SHORT[d.getMonth()] + ' ' : '') + d.getDate() + '</b>' + (ms[k] && inPeriod ? '<i class="cal-star" aria-hidden="true">✦</i>' : '') + (lvl === 'x' && inPeriod ? '<i class="cal-x" aria-hidden="true"></i>' : '') + '</button>');
      }
      k = T.addDays(k, 1); i++;
    }
    return '<div class="cal"><p class="cal-title">' + title + '</p><div class="cal-grid">' +
      T.WD_2.map(function (w, j) { return '<span class="cal-h' + (j >= 5 ? ' we' : '') + '">' + w + '</span>'; }).join('') +
      cells.join('') + '</div>' + C.legend() + '</div>';
  };

  /* ---------- Trend (çizgi + alan) ----------
     o: { keys, series:[{vals:[pct|null], color, label, dash, area}], h } */
  C.line = function (o) {
    var W = 330, H = o.h || 170, pl = 30, pr = 10, pt = 12, pb = 26;
    var n = o.keys.length;
    var X = function (i) { return pl + (n === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)); };
    var Y = function (v) { return pt + (1 - v / 100) * (H - pt - pb); };
    var id = 'lg' + (++gid);
    var out = [];
    [0, 50, 100].forEach(function (v) {
      out.push('<line class="ln-grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>');
      out.push('<text class="ln-label" x="' + (pl - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">%' + v + '</text>');
    });
    [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, j) {
      if (j === 1 && (i === 0 || i === n - 1)) return;
      out.push('<text class="ln-label" x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="' + (j === 0 ? 'start' : j === 2 ? 'end' : 'middle') + '">' + T.fmtShort(o.keys[i]) + '</text>');
    });
    o.series.forEach(function (s, si) {
      /* null değerler çizgiyi böler */
      var segs = [], cur = [];
      s.vals.forEach(function (v, i) {
        if (v == null) { if (cur.length) segs.push(cur); cur = []; }
        else cur.push([X(i), Y(v)]);
      });
      if (cur.length) segs.push(cur);
      if (s.area) {
        out.push('<defs><linearGradient id="' + id + si + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + s.color + '" stop-opacity=".28"/><stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient></defs>');
      }
      segs.forEach(function (pts) {
        var d = smooth(pts, pt, H - pb);
        if (s.area && pts.length > 1) {
          out.push('<path class="ln-area" d="' + d + ' L' + pts[pts.length - 1][0] + ' ' + (H - pb) + ' L' + pts[0][0] + ' ' + (H - pb) + 'Z" fill="url(#' + id + si + ')"/>');
        }
        out.push('<path class="ln-path" d="' + d + '" stroke="' + s.color + '" pathLength="1"' + (s.dash ? ' stroke-dasharray="0.012 0.012" style="animation:none"' : '') + '/>');
      });
      var last = segs.length ? segs[segs.length - 1] : null;
      if (last && !s.dash) {
        var p = last[last.length - 1];
        out.push('<circle class="ln-dot" cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="' + s.color + '"/>');
      }
    });
    var legend = o.series.length > 1 ? '<div class="ln-legend">' + o.series.map(function (s) {
      return '<span><i style="background:' + s.color + (s.dash ? ';opacity:.6' : '') + '"></i>' + T.esc(s.label) + '</span>';
    }).join('') + '</div>' : '';
    return '<div class="linechart"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="Günlük tamamlama trendi">' + out.join('') + '</svg>' + legend + '</div>';
  };
  /* Catmull-Rom → Bezier, kontrol noktaları grafikte kalacak şekilde sınırlandırılır */
  function smooth(p, ymin, ymax) {
    if (p.length === 1) return 'M' + p[0][0] + ' ' + p[0][1] + ' l0.1 0';
    var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
    for (var i = 0; i < p.length - 1; i++) {
      var p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = T.clamp(p1[1] + (p2[1] - p0[1]) / 6, ymin, ymax);
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = T.clamp(p2[1] - (p3[1] - p1[1]) / 6, ymin, ymax);
      d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  /* Hareketli ortalama (90 günlük trendi okunur kılmak için) */
  C.rolling = function (vals, w) {
    return vals.map(function (v, i) {
      var s = 0, n = 0;
      for (var j = Math.max(0, i - w + 1); j <= i; j++) if (vals[j] != null) { s += vals[j]; n++; }
      return n ? Math.round(s / n) : null;
    });
  };

  /* ---------- Yatay çubuklar ----------
     items: [{ label, emoji, pct, sub, color, tone:'weak'|'best', attrs }] */
  C.bars = function (items) {
    return '<ul class="bars">' + items.map(function (it, i) {
      var tag = it.attrs ? 'button type="button" ' + it.attrs : 'div';
      var end = it.attrs ? 'button' : 'div';
      return '<li style="animation-delay:' + (i * 50) + 'ms"><' + tag + ' class="bar-row ' + (it.tone || '') + '">' +
        '<span class="bar-head"><span class="bar-label">' + (it.emoji ? '<span class="emo" aria-hidden="true">' + it.emoji + '</span>' : '') + T.esc(it.label) + '</span>' +
        '<span class="bar-pct">%' + it.pct + '</span></span>' +
        '<span class="bar-track"><span class="bar-fill" style="--w:' + it.pct + '%;' + (it.color ? 'background:' + it.color : '') + '"></span></span>' +
        (it.sub ? '<span class="bar-sub">' + it.sub + '</span>' : '') +
        '</' + end + '></li>';
    }).join('') + '</ul>';
  };

  /* ---------- Podyum + sıralama ----------
     list: [{ persona, pct, streak }] (sıralı) */
  C.podium = function (list, gidCtx) {
    var top = [list[1], list[0], list[2]];
    var h = [74, 100, 58], place = [2, 1, 3];
    var pod = '<div class="podium">' + top.map(function (x, i) {
      if (!x) return '<div class="pod pod-empty"></div>';
      return '<button type="button" class="pod pod-' + place[i] + '" data-action="member" data-gid="' + gidCtx + '" data-uid="' + x.persona.id + '">' +
        '<span class="pod-av">' + T.UI.avatar(x.persona, place[i] === 1 ? 54 : 44) + (place[i] === 1 ? '<span class="pod-crown">' + T.icon('crown', 16) + '</span>' : '') + '</span>' +
        '<span class="pod-name">' + T.esc(T.Q.shortName(x.persona)) + '</span>' + (x.persona.isMe ? '<span class="me-pill">Sen</span>' : x.persona.left ? '<span class="me-pill left">ayrıldı</span>' : '') +
        '<span class="pod-block" style="height:' + h[i] + 'px"><span class="pod-num">' + place[i] + '</span><span class="pod-pct">%' + x.pct + '</span></span>' +
        '</button>';
    }).join('') + '</div>';
    var rest = list.slice(3).map(function (x, i) {
      return '<li><button type="button" class="rank-row" data-action="member" data-gid="' + gidCtx + '" data-uid="' + x.persona.id + '">' +
        '<span class="rank-n">' + (i + 4) + '</span>' + T.UI.avatar(x.persona, 34) +
        '<span class="rank-name">' + T.esc(x.persona.name) + (x.persona.isMe ? ' <span class="me-pill">Sen</span>' : x.persona.left ? ' <span class="me-pill left">ayrıldı</span>' : '') + '</span>' +
        '<span class="rank-streak">' + T.icon('flame', 14) + x.streak + '</span>' +
        '<span class="rank-pct">%' + x.pct + '</span></button></li>';
    }).join('');
    return pod + (rest ? '<ol class="ranks">' + rest + '</ol>' : '');
  };

  /* ---------- Yönetici matrisi: üye × gün ----------
     o: { gid, keys, rows:[{persona, cells:[{dk,done,total,excused}]}] } */
  /* Matrisi en güncel güne kaydır; yapışkan ad sütununun altında yarım kalan
     sütun olmasın diye kaydırmayı tam sütun sınırına hizala. */
  C.alignMatrix = function (wrap) {
    var table = T.$('table', wrap), corner = T.$('.mx-corner', wrap);
    if (!table || !corner) return;
    table.style.marginRight = '';
    wrap.scrollLeft = wrap.scrollWidth;
    var max = wrap.scrollLeft, sw = corner.offsetWidth;
    var ths = T.$$('thead th:not(.mx-corner)', wrap);
    for (var i = 0; i < ths.length; i++) {
      var left = ths[i].offsetLeft - max;
      if (left < sw && left + ths[i].offsetWidth > sw) {
        var target = ths[i].offsetLeft + ths[i].offsetWidth + 2 - sw;
        if (target > max) table.style.marginRight = (target - max) + 'px';
        wrap.scrollLeft = target;
        break;
      }
    }
  };
  C.matrix = function (o) {
    var today = T.today();
    var head = '<tr><th class="mx-corner" scope="col">Üye</th>' + o.keys.map(function (dk) {
      var t = dk === today;
      return '<th scope="col" class="' + (t ? 'mx-today' : '') + (T.isWeekend(dk) ? ' mx-we' : '') + '"><span>' + (t ? 'Bugün' : T.WD_2[T.wd(dk)]) + '</span><b>' + T.parse(dk).getDate() + '</b></th>';
    }).join('') + '</tr>';
    var body = o.rows.map(function (r) {
      return '<tr><th scope="row"><button type="button" class="mx-who" data-action="member" data-gid="' + o.gid + '" data-uid="' + r.persona.id + '">' +
        T.UI.avatar(r.persona, 26) + '<span>' + T.esc(T.Q.shortName(r.persona)) + (r.persona.left ? '<small>ayrıldı</small>' : '') + '</span></button></th>' +
        r.cells.map(function (c) {
          var cls, txt, state;
          if (c.excused) { cls = 'mx-exc'; txt = 'İ'; state = 'mazeretli'; }
          else if (!c.total) { cls = 'mx-none'; txt = '·'; state = 'görev yok'; }
          else if (c.done === c.total) { cls = 'mx-full'; txt = '✓'; state = 'tamam'; }
          else if (c.dk === today) { cls = 'mx-wait'; txt = c.done + '/' + c.total; state = 'bekliyor, ' + c.done + '/' + c.total; }
          else if (c.done === 0) { cls = 'mx-zero'; txt = '✗'; state = 'yapılmadı'; }
          else { cls = 'mx-part'; txt = c.done + '/' + c.total; state = 'kısmen, ' + c.done + '/' + c.total; }
          var label = r.persona.name + ', ' + T.fmtShort(c.dk) + ': ' + state;
          return '<td><button type="button" class="mx-cell ' + cls + (c.hasNote ? ' mx-note' : '') + '" data-action="mxcell" data-gid="' + o.gid + '" data-uid="' + r.persona.id + '" data-dk="' + c.dk + '" aria-label="' + T.esc(label) + '">' + txt + '</button></td>';
        }).join('') + '</tr>';
    }).join('');
    return '<div class="matrix-wrap" data-scroll-end><table class="matrix"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<div class="mx-legend"><span><i class="mx-full">✓</i>Tamam</span><span><i class="mx-part">2/4</i>Kısmen</span><span><i class="mx-zero">✗</i>Yapılmadı</span><span><i class="mx-wait">1/4</i>Bugün · bekliyor</span><span><i class="mx-exc">İ</i>Mazeretli</span><span><i class="mx-note-i"></i>Not var</span></div>';
  };
})(window.T);
