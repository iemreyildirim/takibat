/* ==========================================================================
   Takibat prototip — views/reports.js  ·  Raporlar
   T.Reports.overall  : kişinin tüm gruplar + kişisel alan genel görünümü
   T.Reports.group    : grup raporu (yetkiye göre: sıralama, matris, detaylar)
   T.Reports.memberSheet / taskSheet / dayCellSheet : detay alt sayfaları

   Rapor kuralları:
   - Dönem istatistikleri TAMAMLANMIŞ günleri kapsar (bugün devam ettiği için
     yüzde/trend/sıralamaya katılmaz; takvim ve matriste "Bekliyor" görünür).
   - "Aksayan" eşik tabanlıdır (sıraya göre değil): bkz. R.isWeak.
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, St = T.Stats, UI = T.UI, V = T.V, C = T.Charts;
  var R = T.Reports = {};

  var INK = 'var(--ink)', SAFFRON = '#E8A33D';

  /* ---------- Aksayan / en iyi kuralı ----------
     Aksayan: en az 5 planlı gün VE (%70 altı YA DA ortalamanın ≥15 puan altında ve %80 altı)
     En çok yapılan: listenin en üstü, %60 ve üzeriyse */
  R.WEAK_MIN = 70;
  R.WEAK_RULE = 'Aksayan: %70 altı ya da ortalamanın 15 puan altı';
  R.mean = function (list) {
    var s = 0, n = 0;
    list.forEach(function (x) { if (x.pct != null) { s += x.pct; n++; } });
    return n ? s / n : 0;
  };
  R.isWeak = function (x, mean) {
    if (x.pct == null || (x.days != null ? x.days : x.total) < 5) return false;
    return x.pct < R.WEAK_MIN || (x.pct <= mean - 15 && x.pct < 80);
  };
  /* Listeye ton ata (sıralı döner) */
  R.tag = function (list, mapper) {
    var mean = R.mean(list);
    var sorted = list.slice().sort(function (a, b) { return b.pct - a.pct; });
    return sorted.map(function (x, i) {
      var it = mapper(x);
      if (i === 0 && sorted.length > 1 && x.pct >= 60) it.tone = 'best';
      if (R.isWeak(x, mean)) it.tone = 'weak';
      return it;
    });
  };
  function ruleLegend() {
    return '<p class="legend-line"><span class="lg best">' + T.icon('trophy', 13) + 'En çok yapılan</span><span class="lg weak">' + T.icon('info', 13) + R.WEAK_RULE + '</span></p>';
  }
  function noWeak(text) {
    return '<p class="good-note">' + T.icon('leaf', 16) + '<span>' + text + '</span></p>';
  }

  R.periodBar = function () {
    return '<div class="period-bar">' + UI.segment([
      { v: '7', l: '7 gün' }, { v: '30', l: '30 gün' }, { v: '90', l: '90 gün' }, { v: 'month', l: 'Bu ay' }
    ], T.ui.period, 'data-action="period"', 'Rapor dönemi') + '</div>';
  };
  function trendVals(series) {
    var v = series.map(function (d) { return d.pct; });
    return series.length > 45 ? C.rolling(v, 7) : series.length > 14 ? C.rolling(v, 3) : v;
  }
  function trendLabel(n) {
    return (n > 45 ? '7 günlük ortalama' : n > 14 ? '3 günlük ortalama' : 'Günlük tamamlama %') + ' · bugün devam ettiği için hariç';
  }
  function card(title, eyebrow, body, o) {
    o = o || {};
    return '<section class="card rcard ' + (o.cls || '') + '"' + (o.style ? ' style="' + o.style + '"' : '') + '><header class="rcard-head"><div>' +
      (eyebrow ? '<p class="eyebrow">' + eyebrow + '</p>' : '') + '<h2>' + title + '</h2></div>' + (o.aside || '') + '</header>' + body + '</section>';
  }
  /* Takvim: kısa dönemlerde ay takvimi, 90 günde 13+ haftalık şerit */
  function calendar(fn, keys, ctx) {
    return T.ui.period === '90' ? C.heatmap(fn, { weeks: 14, ctx: ctx }) : C.calendar(fn, { keys: keys, ctx: ctx });
  }

  /* En iyi hafta (Pzt–Paz, en az 4 aktif gün) */
  function bestWeek(series) {
    var weeks = {};
    series.forEach(function (d) {
      if (!d.total) return;
      var k = T.addDays(d.dk, -T.wd(d.dk));
      var w = weeks[k] = weeks[k] || { start: k, done: 0, total: 0, n: 0 };
      w.done += d.done; w.total += d.total; w.n++;
    });
    var best = null;
    Object.keys(weeks).forEach(function (k) {
      var w = weeks[k];
      if (w.n < 4) return;
      w.pct = T.pct(w.done, w.total);
      if (!best || w.pct > best.pct) best = w;
    });
    return best;
  }
  /* "Mürekkep şeridi": dönemin her günü için küçük bir çubuk */
  function inkStrip(series, bw) {
    var n = series.length, i0 = -1, cnt = 0;
    if (bw) {
      var end = T.addDays(bw.start, 6);
      series.forEach(function (d, i) { if (d.dk >= bw.start && d.dk <= end) { if (i0 < 0) i0 = i; cnt++; } });
    }
    var bracket = i0 >= 0 && cnt < n ? '<span class="bw-br" style="left:' + (i0 / n * 100).toFixed(2) + '%;width:' + (cnt / n * 100).toFixed(2) + '%"><em>en iyi hafta</em></span>' : '';
    return '<div class="ink-strip-wrap' + (bracket ? ' has-br' : '') + '" aria-hidden="true"><div class="ink-strip">' + series.map(function (d, i) {
      var h = d.total ? Math.max(8, d.pct) : 4;
      var cls = d.excused ? 'x' : !d.total ? 'n' : d.done === d.total ? 'full' : '';
      if (i0 >= 0 && i >= i0 && i < i0 + cnt) cls += ' bw';
      return '<i class="' + cls + '" style="height:' + h + '%"></i>';
    }).join('') + '</div>' + bracket + '</div>';
  }

  /* Editoryal başlık bandı */
  function heroBand(o) {
    var bw = bestWeek(o.series);
    var sent = '<em>Bu dönemde ' + o.sum.perfect + ' tam gün.</em> ';
    if (bw) sent += 'En iyi haftan ' + T.fmtShort(bw.start) + ' – ' + T.fmtShort(T.addDays(bw.start, 6)) + ' (%' + bw.pct + ').';
    else sent += 'Biraz daha veri biriktikçe en iyi haftanı burada göreceksin.';
    return '<section class="rband"' + (o.style ? ' style="' + o.style + '"' : '') + '>' +
      '<p class="eyebrow">' + T.esc(St.periodLabel(T.ui.period)) + ' · ' + o.scope + '</p>' +
      '<div class="rband-row"><span class="rband-num">' + '<small>%</small>' + (o.sum.pct == null ? '–' : o.sum.pct) + '</span>' +
      '<span class="rband-lbl">tamamlama<br><b>' + o.sum.done + '/' + o.sum.total + '</b> görev</span></div>' +
      '<p class="rband-sent">' + sent + '</p>' + inkStrip(o.series, bw) +
      (o.note ? '<p class="rband-note">' + o.note + '</p>' : '') + '</section>';
  }
  function statStrip(stats) {
    return '<ul class="rstrip">' + stats.map(function (s) {
      return '<li' + (s.cls ? ' class="' + s.cls + '"' : '') + '><span class="rs-num">' + s.n + '</span><span class="rs-l">' + s.l + '</span></li>';
    }).join('') + '</ul>';
  }
  /* Kapanış: dergi/defter sonu — italik özet + imza ve mühür */
  function closing(text) {
    return '<section class="rclose"><p class="rclose-text">' + text + '</p>' +
      '<div class="rclose-sign"><span class="seal" aria-hidden="true">✦</span><span><b>Takibat defteri</b><small>' + T.esc(T.fmtLong(T.today())) + '</small></span></div></section>';
  }
  function shareBtn() {
    return '<button type="button" class="btn ghost wide" data-action="shareReport">' + T.icon('share', 18) + 'Raporu paylaş / dışa aktar</button>';
  }

  /* ---------------- Genel bakış ---------------- */
  R.overall = function (uid) {
    var keys = St.periodKeys(T.ui.period);
    var fn = function (dk) { return St.dayAll(uid, dk); };
    var series = St.series(fn, keys);
    var sum = St.sum(series);
    var streak = St.userStreak(null, uid);
    var html = heroBand({
      scope: 'Tüm alanların', series: series, sum: sum,
      note: sum.pct >= 80 ? 'Harika bir dönem — defterin neredeyse tamamen mürekkeplenmiş ✦' : sum.pct >= 60 ? 'İstikrarlı gidiyorsun. Küçük dokunuşlarla daha da yükselir.' : 'Her gün yeni bir sayfa. Küçük hedeflerle ritmi geri yakala.'
    });
    html += statStrip([
      { n: V.flame(streak.current, ''), l: 'güncel seri', cls: 'rs-streak' },
      { n: streak.best, l: 'en iyi seri' },
      { n: sum.perfect, l: 'tam gün' },
      { n: sum.excused, l: 'mazeretli gün' }
    ]);
    html += card('Yaşam takvimi', 'Her tam gün sayfaya mürekkep olarak işlenir', calendar(fn, keys, 'me'), { cls: 'rcard-hm' });
    html += card('Günlük trend', trendLabel(keys.length), C.line({ keys: keys, series: [{ vals: trendVals(series), color: INK, area: true, label: 'Sen' }] }), { cls: 'rcard-paper' });
    /* Alanlara göre */
    var groups = Q.groupsOf(uid);
    var gItems = groups.map(function (g) {
      var s = St.sum(St.series(function (dk) { return St.day(g.id, uid, dk); }, keys));
      return { g: g, pct: s.pct };
    }).filter(function (x) { return x.pct !== null; }).sort(function (a, b) { return b.pct - a.pct; });
    html += card('Alanlara göre', 'Kişisel alan ve grupların · dokun, ayrıntıya git', '<ul class="area-rings">' + gItems.map(function (x, i) {
      return '<li style="animation-delay:' + (i * 60) + 'ms"><button type="button" class="area" data-action="goReport" data-gid="' + x.g.id + '" style="' + UI.tint(x.g.tint) + '" aria-label="' + T.esc(x.g.name) + ' yüzde ' + x.pct + '">' +
        C.ring({ pct: x.pct, size: 78, stroke: 7, key: 'ar-' + x.g.id + T.ui.period, color: 'var(--t)', inner: '<span class="ar-num"><small>%</small>' + x.pct + '</span>' }) +
        '<span class="ar-name"><span aria-hidden="true">' + x.g.emoji + '</span> ' + T.esc(x.g.name) + '</span>' +
        '<span class="ar-role">' + (x.g.isPersonal ? 'Yalnızca sen' : (x.g.adminId === uid ? 'Yönetici' : 'Üye')) + '</span></button></li>';
    }).join('') + '</ul>', { cls: 'rcard-areas' });
    /* Görevler: en çok yapılan / aksayan (eşik tabanlı) */
    var perf = [];
    groups.forEach(function (g) { St.taskPerf(g.id, keys, [uid]).forEach(function (p) { p.g = g; perf.push(p); }); });
    perf.sort(function (a, b) { return b.pct - a.pct; });
    var mean = R.mean(perf);
    var weak = perf.filter(function (p) { return R.isWeak(p, mean); }).reverse().slice(0, 3);
    var best = perf.filter(function (p) { return weak.indexOf(p) < 0 && p.pct >= 60; }).slice(0, 3);
    var mk = function (tone) { return function (p) { return { label: p.task.title, emoji: p.task.emoji, pct: p.pct, tone: tone, sub: p.g.name + ' · ' + p.done + '/' + p.total + ' gün', attrs: 'data-action="taskDrill" data-gid="' + p.g.id + '" data-tid="' + p.task.id + '"' }; }; };
    var lowest = perf[perf.length - 1];
    var body = '<h3 class="mini-h best">' + T.icon('trophy', 15) + 'En çok yapılan</h3>' + (best.length ? C.bars(best.map(mk('best'))) : '<p class="muted-line">Henüz yeterli veri yok.</p>') +
      '<h3 class="mini-h weak">' + T.icon('info', 15) + 'Aksayan görevler</h3>' +
      (weak.length ? C.bars(weak.map(mk('weak'))) :
        noWeak('Aksayan görev yok — tüm görevlerin sağlam gidiyor 🌿' + (lowest && perf.length > 1 ? '<br><small>En düşük: ' + lowest.task.emoji + ' ' + T.esc(lowest.task.title) + ' %' + lowest.pct + '</small>' : ''))) +
      '<p class="rule-note">' + T.icon('info', 13) + R.WEAK_RULE + ' (en az 5 planlı gün).</p>';
    html += card('Görevlerin', 'Dönem içinde', body, { cls: 'rcard-plain' });
    var strongest = gItems[0];
    var txt = St.periodLabel(T.ui.period) + ' boyunca <b>' + sum.perfect + ' sayfa</b> tamamen mürekkeplendi' +
      (strongest ? '; en güçlü alanın <b>' + T.esc(strongest.g.name) + '</b> (%' + strongest.pct + ')' : '') + '.' +
      (lowest && perf.length > 1 ? ' En çok emek isteyen görevin <b>' + T.esc(lowest.task.title) + '</b>.' : '') +
      ' ' + (sum.pct >= 80 ? 'Ritmin yerinde; yarın yeni bir sayfa.' : 'Küçük adımlar, uzun defterler yazar.');
    html += closing(txt);
    html += shareBtn();
    return html;
  };

  /* ---------------- Grup raporu ---------------- */
  R.group = function (gid, uid) {
    var g = Q.group(gid);
    var keys = St.periodKeys(T.ui.period);
    var admin = g.adminId === uid;
    var see = Q.canSeeOthers(gid, uid);
    var myFn = function (dk) { return St.day(gid, uid, dk); };
    var mySeries = St.series(myFn, keys);
    var mySum = St.sum(mySeries);
    var myStreak = St.userStreak(gid, uid);
    var grpSeries = g.isPersonal ? null : St.series(function (dk) { return St.dayGroup(gid, dk); }, keys);
    var grpSum = grpSeries ? St.sum(grpSeries) : null;
    var html = heroBand({
      scope: g.isPersonal ? 'Kişisel alan' : T.esc(g.name) + ' · senin performansın', series: mySeries, sum: mySum, style: UI.tint(g.tint) + '--band-accent:var(--t);'
    });
    html += statStrip([
      { n: V.flame(myStreak.current, ''), l: 'güncel seri', cls: 'rs-streak' },
      { n: myStreak.best, l: 'en iyi seri' },
      g.isPersonal ? { n: mySum.perfect, l: 'tam gün' } : { n: '%' + (grpSum.pct == null ? '–' : grpSum.pct), l: 'grup ortalaması', cls: 'rs-group' },
      { n: mySum.excused, l: 'mazeretli gün' }
    ]);

    /* Yaşam takvimi: benim / grup geneli */
    var mode = g.isPersonal ? 'me' : T.ui.heatMode;
    var hmFn = mode === 'group' ? function (dk) { return St.dayGroup(gid, dk); } : myFn;
    var toggle = g.isPersonal ? '' : UI.segment([{ v: 'me', l: 'Benim' }, { v: 'group', l: 'Grup geneli' }], mode, 'data-action="heatMode"', 'Isı haritası kapsamı');
    html += card('Yaşam takvimi', mode === 'group' ? 'Grubun anonim toplamı' : 'Senin günlerin', toggle + calendar(hmFn, keys, mode), { cls: 'rcard-hm' });

    /* Trend */
    var ser = [{ vals: trendVals(mySeries), color: INK, area: true, label: 'Sen' }];
    if (grpSeries) ser.push({ vals: trendVals(grpSeries), color: SAFFRON, dash: true, label: 'Grup ortalaması' });
    html += card('Günlük trend', trendLabel(keys.length), C.line({ keys: keys, series: ser }), { cls: 'rcard-paper' });

    /* Görev performansı (grup geneli anonim toplam ya da kişisel) — eşik tabanlı */
    var perf = g.isPersonal ? St.taskPerf(gid, keys, [uid]) : St.taskPerf(gid, keys);
    perf.forEach(function (p) { p.days = g.isPersonal ? p.total : keys.filter(function (dk) { return p.task.createdAt <= dk && (!p.task.archivedAt || dk < p.task.archivedAt) && T.scheduledOn(p.task, dk); }).length; });
    var items = R.tag(perf, function (p) {
      return {
        label: p.task.title + (p.task.archivedAt ? ' (arşiv)' : ''), emoji: p.task.emoji, pct: p.pct,
        sub: (g.isPersonal ? p.done + '/' + p.total + ' gün' : 'Grup geneli · ' + p.done + '/' + p.total + ' işaretleme') + ' · ' + T.scheduleLabel(p.task.schedule),
        attrs: 'data-action="taskDrill" data-gid="' + gid + '" data-tid="' + p.task.id + '"'
      };
    });
    var anyWeak = items.some(function (i) { return i.tone === 'weak'; });
    html += card('Görev performansı', 'Dokun: kim ne kadar istikrarlı?', ruleLegend() + C.bars(items) +
      (!anyWeak && items.length ? noWeak('Aksayan görev yok — ' + (g.isPersonal ? 'tüm görevlerin' : 'grubun tüm görevleri') + ' eşiğin üzerinde.') : ''), { cls: 'rcard-plain' });

    if (!g.isPersonal) {
      /* Sıralama */
      if (see) {
        var lb = St.memberPerf(gid, keys).map(function (x) { return { persona: Q.persona(gid, x.uid, uid), pct: x.pct, streak: x.streak }; });
        html += card('Sıralama', (admin && !g.settings.membersSeeEachOther ? 'Yalnızca sen görüyorsun (üyelere gizli)' : 'Dönem içi tamamlama'), C.podium(lb, gid), { cls: 'rcard-podium' });
      } else {
        html += card('Sıralama', 'Gizli', '<div class="locked-card">' + T.icon('eyeoff', 28) + '<p><b>Yönetici bu grupta karşılaştırmaları gizledi.</b></p>' +
          '<p>Grubun toplam ilerlemesi: <span class="big-inline">%' + (grpSum.pct == null ? '–' : grpSum.pct) + '</span></p>' +
          '<p class="muted-line">Sen: %' + (mySum.pct == null ? '–' : mySum.pct) + ' · Kendi detayların yukarıda.</p></div>');
      }
      /* Yönetici matrisi (bugün dahil; bugün "Bekliyor") */
      if (admin) {
        var mk = T.days(14);
        var rows = Q.membersOf(gid, true).filter(function (m) { return !m.leftAt || mk.some(function (dk) { return Q.activeOn(m, dk); }); }).map(function (m) {
          return {
            persona: Q.persona(gid, m.userId, uid),
            cells: mk.map(function (dk) {
              var d = St.day(gid, m.userId, dk);
              var n = T.state.notes[m.userId] && T.state.notes[m.userId][dk];
              var hasNote = !!(n && Q.applicable(gid, m.userId, dk).some(function (t) { return n[t.id]; }));
              return { dk: dk, done: d.done, total: d.total, excused: d.excused, hasNote: hasNote };
            })
          };
        });
        html += card('Üye × gün matrisi', 'Yönetici görünümü · son 14 gün · hücreye dokun', C.matrix({ gid: gid, keys: mk, rows: rows }), { cls: 'rcard-ledger' });
      }
    }
    var topTask = perf.slice().sort(function (a, b) { return b.pct - a.pct; })[0];
    html += closing(T.ek(g.name, 'de') + ' ' + St.periodLabel(T.ui.period).toLocaleLowerCase('tr-TR') + ' <b>' + mySum.perfect + ' tam gün</b> biriktirdin' +
      (grpSum && grpSum.pct != null ? '; grubun ortak defteri %' + grpSum.pct + ' dolu' : '') + '.' +
      (topTask ? ' En istikrarlı görev: <b>' + T.esc(topTask.task.title) + '</b>.' : '') + ' Seri ' + myStreak.current + ' günde; devam.');
    html += shareBtn();
    return html;
  };

  /* ---------------- Üye detayı ---------------- */
  R.memberSheet = function (gid, target) {
    var me = Q.meId();
    var g = Q.group(gid);
    var admin = g.adminId === me;
    if (!(target === me || Q.canSeeOthers(gid, me))) {
      UI.toast('Bu grupta üye durumları gizli', { icon: 'eyeoff' });
      return;
    }
    var p = Q.persona(gid, target, me);
    var m = Q.memAny(gid, target);
    var keys = St.periodKeys(T.ui.period);
    var sum = St.sum(St.series(function (dk) { return St.day(gid, target, dk); }, keys));
    var st = St.userStreak(gid, target);
    var perf = St.taskPerf(gid, keys, [target]);
    var items = R.tag(perf, function (x) { return { label: x.task.title, emoji: x.task.emoji, pct: x.pct, sub: x.done + '/' + x.total + ' gün' }; });
    var html = '<div class="mhead">' + UI.avatar(p, 64) + '<div><h3 class="display">' + T.esc(p.name) + (p.isMe ? ' <em>(sen)</em>' : '') + '</h3>' +
      '<p>' + (p.isAdmin ? UI.role(true) : UI.role(false)) + (p.nick ? UI.nickBadge() : '') + (p.left ? '<span class="badge">Ayrıldı</span>' : '') + '</p>' +
      '<small>Katılım: ' + T.fmtLong(m.joinedAt) + (m.leftAt ? ' · Ayrılış: ' + T.fmtLong(m.leftAt) : '') + '</small></div></div>' +
      (p.nick && !p.isMe ? '<p class="privacy-note">' + T.icon('lock', 14) + '<span>Bu üye takma adla katıldı. Gerçek adı yönetici dahil kimseye gösterilmez.</span></p>' : '') +
      '<ul class="mini-stats"><li><b>%' + (sum.pct == null ? '–' : sum.pct) + '</b><span>' + St.periodLabel(T.ui.period) + '</span></li>' +
      '<li><b>' + st.current + '</b><span>güncel seri</span></li><li><b>' + st.best + '</b><span>en iyi seri</span></li><li><b>' + sum.perfect + '</b><span>tam gün</span></li></ul>' +
      '<h4 class="mini-h">Yaşam takvimi · son 13 hafta</h4>' + C.heatmap(function (dk) { return St.day(gid, target, dk); }, { weeks: 13, ctx: 'm:' + target }) +
      '<h4 class="mini-h">Görevlere göre</h4>' + ruleLegend() + C.bars(items) +
      (!items.some(function (i) { return i.tone === 'weak'; }) && items.length ? noWeak('Aksayan görev yok.') : '');
    if (admin && target !== me && !p.left) {
      html += '<div class="mgmt"><h4 class="mini-h">Yönetici işlemleri</h4><div class="btn-row">' +
        '<button type="button" class="btn ghost sm" data-action="transferTo" data-gid="' + gid + '" data-uid="' + target + '">' + T.icon('swap', 16) + 'Yöneticiliği devret</button>' +
        '<button type="button" class="btn danger-ghost sm" data-action="removeMember" data-gid="' + gid + '" data-uid="' + target + '">' + T.icon('userx', 16) + 'Gruptan çıkar</button></div></div>';
    }
    UI.sheet({ title: 'Üye detayı', sub: T.esc(g.name) + ' · ' + St.periodLabel(T.ui.period), html: html, cls: 'tall', onMount: function (pnl) { C.animate(pnl); } });
  };

  /* ---------------- Görev detayı ---------------- */
  R.taskSheet = function (gid, tid) {
    var me = Q.meId();
    var g = Q.group(gid);
    var t = T.state.tasks[tid];
    var keys = St.periodKeys(T.ui.period);
    var all = St.taskPerf(gid, keys).filter(function (x) { return x.task.id === tid; })[0];
    var mine = St.taskPerf(gid, keys, [me]).filter(function (x) { return x.task.id === tid; })[0];
    var html = '<div class="thead" style="' + UI.tint(g.tint) + '"><span class="t-emoji">' + t.emoji + '</span><div><h3 class="display">' + T.esc(t.title) + '</h3>' +
      '<p>' + T.esc(g.name) + ' · ' + T.scheduleLabel(t.schedule) + (t.target ? ' · Hedef: ' + T.esc(t.target) : '') + '</p></div></div>' +
      '<ul class="mini-stats"><li><b>%' + (mine && mine.pct != null ? mine.pct : '–') + '</b><span>sen</span></li>' +
      (g.isPersonal ? '' : '<li><b>%' + (all ? all.pct : '–') + '</b><span>grup geneli</span></li>') +
      '<li><b>' + (mine ? mine.done : 0) + '</b><span>gün yapıldı</span></li></ul>';
    if (!g.isPersonal) {
      if (Q.canSeeOthers(gid, me)) {
        var list = St.taskMembers(gid, tid, keys);
        var items = R.tag(list, function (x) {
          var p = Q.persona(gid, x.uid, me);
          return { label: p.name + (p.isMe ? ' (sen)' : ''), pct: x.pct, sub: x.done + '/' + x.total + ' gün', attrs: 'data-action="member" data-gid="' + gid + '" data-uid="' + x.uid + '"' };
        });
        var strug = items.filter(function (i) { return i.tone === 'weak'; });
        var rest = items.filter(function (i) { return i.tone !== 'weak'; });
        html += '<h4 class="mini-h best">' + T.icon('trophy', 15) + 'En istikrarlı</h4>' + C.bars(rest);
        html += '<h4 class="mini-h weak">' + T.icon('info', 15) + 'Zorlananlar</h4>' + (strug.length ? C.bars(strug) : noWeak('Bu görevde zorlanan üye yok 🌿'));
        html += '<p class="rule-note">' + T.icon('info', 13) + 'Zorlanıyor: %70 altı ya da ortalamanın 15 puan altı.</p>';
      } else {
        html += '<p class="privacy-card">' + T.icon('eyeoff', 18) + '<span>Yönetici karşılaştırmaları gizlediği için üyelerin bu görevdeki durumunu göremezsin. Grup geneli oranı anonimdir.</span></p>';
      }
    }
    UI.sheet({ title: 'Görev detayı', sub: St.periodLabel(T.ui.period) + ' · tamamlanan günler', html: html, cls: 'tall' });
  };

  /* ---------------- Matris hücresi: bir üyenin günü (notlarla) ---------------- */
  R.dayCellSheet = function (gid, target, dk) {
    var me = Q.meId();
    if (!Q.isAdmin(gid, me) && target !== me) return;
    var p = Q.persona(gid, target, me);
    var tasks = Q.applicable(gid, target, dk);
    var exc = Q.excuse(gid, target, dk);
    var isToday = dk === T.today();
    var html = '<div class="mhead sm">' + UI.avatar(p, 44) + '<div><b>' + T.esc(p.name) + '</b><small>' + T.esc(T.fmtLong(dk)) + '</small></div></div>';
    if (isToday && exc === null) html += '<p class="wait-note">' + T.icon('clock', 16) + '<span>Gün devam ediyor — işaretlenmemiş görevler henüz “yapılmadı” sayılmaz.</span></p>';
    if (exc !== null) html += '<div class="excuse-banner">' + T.icon('pause', 18) + '<div><b>Mazeretli gün</b><span>' + T.esc(exc || 'Not eklenmedi') + '</span></div></div>';
    if (!tasks.length) html += '<p class="muted-line">Bu gün için planlı görev yoktu.</p>';
    else html += '<ul class="day-detail">' + tasks.map(function (t) {
      var done = Q.isDone(target, t.id, dk);
      var note = Q.note(target, t.id, dk);
      var cls = done ? 'ok' : isToday ? 'wait' : 'no';
      return '<li class="' + cls + '"><span class="dd-ic">' + (done ? T.icon('check', 16) : isToday ? T.icon('clock', 16) : T.icon('x', 16)) + '</span><div><b>' + t.emoji + ' ' + T.esc(t.title) + '</b>' +
        (!done && isToday ? '<small class="dd-wait">Bekliyor</small>' : '') +
        (note ? '<span class="dd-note">' + T.icon('note', 13) + '“' + T.esc(note) + '”</span>' : '') + '</div></li>';
    }).join('') + '</ul>';
    UI.sheet({ title: 'Gün detayı', html: html });
  };

  /* ---------------- Raporlar ekranı ---------------- */
  T.Views.reports = {
    tab: 'reports',
    guard: function (args) {
      if (!args[0] || args[0] === 'all') return null;
      var ok = Q.groupsOf(Q.meId()).some(function (g) { return g.id === args[0]; });
      return ok ? null : { to: '#/reports/all', msg: 'Bu grubun raporunu göremiyorsun' };
    },
    render: function (args) {
      var uid = Q.meId();
      var groups = Q.groupsOf(uid);
      var scope = args[0] && groups.some(function (g) { return g.id === args[0]; }) ? args[0] : 'all';
      var html = V.top({ eyebrow: 'Dönem değerlendirmesi', title: 'Raporlar' });
      html += '<nav class="scope-chips" aria-label="Rapor kapsamı"><a class="schip' + (scope === 'all' ? ' on' : '') + '" href="#/reports/all">' + T.icon('sparkle', 15) + 'Genel bakış</a>' +
        groups.map(function (g) {
          return '<a class="schip' + (scope === g.id ? ' on' : '') + '" href="#/reports/' + g.id + '" style="' + UI.tint(g.tint) + '"><span aria-hidden="true">' + g.emoji + '</span>' + T.esc(g.name) + '</a>';
        }).join('') + '</nav>';
      html += R.periodBar();
      html += '<div class="stagger">' + (scope === 'all' ? R.overall(uid) : R.group(scope, uid)) + '</div>';
      return html;
    },
    mount: function (root) {
      var on = T.$('.scope-chips .on', root);
      if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 16;
      T.$$('[data-scroll-end]', root).forEach(T.Charts.alignMatrix);
    }
  };
})(window.T);
