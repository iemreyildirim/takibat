/* ==========================================================================
   Takibat prototip — views/today.js  ·  "Bugün" ana ekranı
   Selamlama, günlük halka + seri, tarih şeridi, kaynağa göre gruplanmış
   görev kartları (Kişisel alan + gruplar). İşaretleme her yerde güncellenir.
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, St = T.Stats, UI = T.UI, V = T.V;

  function greeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 11) return 'Günaydın';
    if (h >= 11 && h < 17) return 'İyi günler';
    if (h >= 17 && h < 22) return 'İyi akşamlar';
    return 'İyi geceler';
  }

  /* "Defterin bu hafta": son 7 gün; her gün tamamlandıkça hücre mürekkeple dolar */
  function inkWeek(uid, sel) {
    var keys = T.days(7);
    var perfect = 0;
    var cells = keys.map(function (k) {
      var d = St.dayAll(uid, k);
      var pct = d.total ? Math.round(d.done / d.total * 100) : 0;
      var full = d.total && d.done === d.total;
      if (full) perfect++;
      var prev = T.ui.rings['iw-' + k];
      var isT = k === T.today();
      var tip = T.fmtShort(k) + ': ' + (d.excused ? 'mazeretli' : d.total ? d.done + '/' + d.total + ' görev' : 'görev yok');
      return '<button type="button" class="iw-day' + (full ? ' full' : '') + (d.excused ? ' exc' : '') + (!d.total && !d.excused ? ' none' : '') + (isT ? ' today' : '') + (k === sel ? ' sel' : '') +
        '" data-action="pickDate" data-dk="' + k + '" aria-label="' + T.esc(tip) + '">' +
        '<span class="iw-cell"><i data-fill="' + pct + '" data-fill-key="iw-' + k + '" style="height:' + (prev != null ? prev : 0) + '%"></i>' + (full ? '<b aria-hidden="true">✦</b>' : '') + '</span>' +
        '<span class="iw-l">' + (isT ? 'Bugün' : T.WD_2[T.wd(k)]) + '</span></button>';
    }).join('');
    return '<div class="ink-week"><div class="iw-head"><span>Defterin · son 7 gün</span><b>' + perfect + '/7 tam gün</b></div><div class="iw-row">' + cells + '</div></div>';
  }

  T.Views.today = {
    tab: 'today',
    render: function () {
      var u = Q.me(), uid = u.id, dk = T.ui.date;
      var groups = Q.groupsOf(uid);
      var all = St.dayAll(uid, dk);
      var pct = T.pct(all.done, all.total);
      var streak = St.userStreak(null, uid).current;
      var remaining = all.total - all.done;
      var isToday = dk === T.today();
      var msg;
      if (all.excused) msg = 'Bu gün mazeretli. Dinlenmek de rutinin parçası 🌿';
      else if (!all.total) msg = 'Bu gün için planlı görevin yok.';
      else if (remaining === 0) msg = (isToday ? 'Bugünü tamamladın!' : 'Bu gün tamam!') + ' Defterine bir gün daha işlendi ✦';
      else if (all.done === 0) msg = 'Küçük bir adımla başla. ' + remaining + ' görev seni bekliyor.';
      else msg = remaining + ' görev kaldı — güzel gidiyorsun.';

      var first = u.name.split(' ')[0];
      var html = V.top({
        eyebrow: T.esc(T.fmtLong(T.today())),
        title: greeting() + ',<br><em>' + T.esc(first) + '</em>'
      });

      /* İlk kullanım: hiç görev yoksa halka yerine davetkâr boş durum */
      var hasAnyTasks = groups.some(function (g) { return Q.activeTasks(g.id).length > 0; });
      if (!hasAnyTasks) {
        return html + '<section class="card first-run">' +
          '<div class="first-art" aria-hidden="true"><svg viewBox="0 0 160 120"><rect x="28" y="14" width="104" height="92" rx="14" class="e-paper"/>' +
          '<g class="first-cells">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<rect x="' + (40 + i * 12) + '" y="34" width="9" height="9" rx="3"/>'; }).join('') +
          [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<rect x="' + (40 + i * 12) + '" y="48" width="9" height="9" rx="3"/>'; }).join('') + '</g>' +
          '<path d="M44 76h56M44 88h38" class="e-line"/><circle cx="118" cy="92" r="16" class="e-acc"/><path d="M111 92l5 5 9-9" class="e-check"/></svg></div>' +
          '<p class="eyebrow">Defterin hazır</p><h2 class="display">İlk sayfanı birlikte açalım</h2>' +
          '<p>Kendine küçük bir günlük görev ekle ya da arkadaşlarının grubuna katıl. İşaretlediğin her gün takvimine mürekkeple işlenir.</p>' +
          '<div class="btn-col"><button type="button" class="btn primary wide" data-action="addTask" data-gid="p_' + uid + '">' + T.icon('plus', 18) + 'Görev ekle</button>' +
          '<button type="button" class="btn ghost wide" data-action="joinSheet">' + T.icon('key', 18) + 'Gruba katıl</button>' +
          '<a class="link" href="#/groups/discover">' + T.icon('compass', 16) + 'Grupları keşfet</a></div></section>';
      }

      /* Özet kartı: halka + seri */
      html += '<section class="card hero-today" aria-label="Günün özeti">' +
        T.Charts.ring({
          pct: pct || 0, size: 138, stroke: 12, key: 'today-' + dk,
          label: 'Günün tamamlanma oranı yüzde ' + (pct || 0),
          inner: '<span class="big-num"><small>%</small>' + (pct == null ? '–' : pct) + '</span><span class="ring-sub">' + all.done + ' / ' + all.total + ' görev</span>'
        }) +
        '<div class="hero-side">' +
        '<div class="streak" aria-label="' + streak + ' günlük seri">' + V.flame(streak) + '</div>' +
        '<p class="hero-msg">' + msg + '</p>' +
        '<button type="button" class="chip-btn" data-action="excuseSheet" data-dk="' + dk + '">' + T.icon('pause', 15) + 'Mazeretli gün</button>' +
        '</div>' + inkWeek(uid, dk) + '</section>';

      html += V.dateStrip(function (k) { return St.dayAll(uid, k); }, dk);
      html += V.pastBanner(dk);

      /* Kaynağa göre görev grupları */
      var sections = [], idle = [];
      groups.forEach(function (g) {
        var tasks = Q.applicable(g.id, uid, dk);
        if (!tasks.length) { idle.push(g); return; }
        var d = St.day(g.id, uid, dk);
        var admin = g.adminId === uid;
        var m = Q.mem(g.id, uid);
        var pin = !g.isPersonal && Q.pinned(g.id);
        sections.push('<section class="tgroup" style="' + UI.tint(g.tint) + '">' +
          '<header class="tgroup-head"><a class="tgroup-link" href="#/group/' + g.id + '/tasks">' +
          '<span class="tg-emoji" aria-hidden="true">' + g.emoji + '</span><span class="tg-name">' + T.esc(g.name) + '</span>' + T.icon('chev', 16) + '</a>' +
          '<span class="tg-meta">' + (g.isPersonal ? '<span class="badge">' + T.icon('lock', 12) + 'Yalnızca sen</span>' : UI.role(admin)) +
          (m && m.identity === 'nick' ? UI.nickBadge() : '') +
          '<span class="tg-count">' + (d.excused ? 'İzinli' : d.done + '/' + d.total) + '</span></span></header>' +
          (pin && isToday ? '<a class="pin-mini" href="#/group/' + g.id + '/chat">' + T.icon('megaphone', 14) + '<span>' + T.esc(pin.text) + '</span></a>' : '') +
          V.excuseBanner(g.id, uid, dk) + V.lockBanner(g.id, dk) +
          '<ul class="tasks">' + tasks.map(function (t) { return V.taskRow(t, g.id, dk, uid); }).join('') + '</ul>' +
          '</section>');
      });

      if (!sections.length) {
        html += UI.empty('tasks', 'Bu gün için görev yok', 'Kişisel alanına bir görev ekleyebilir ya da bir gruba katılabilirsin.',
          '<div class="btn-row"><button type="button" class="btn primary" data-action="addTask" data-gid="p_' + uid + '">' + T.icon('plus', 18) + 'Görev ekle</button>' +
          '<button type="button" class="btn ghost" data-action="joinSheet">Kodla katıl</button></div>');
      } else {
        html += '<div class="stagger">' + sections.join('') + '</div>';
      }
      if (idle.length && sections.length) {
        html += '<p class="idle-note">' + T.icon('info', 15) + '<span>Bu gün planlı görevi olmayan: ' + idle.map(function (g) { return T.esc(g.name); }).join(', ') + '</span></p>';
      }
      html += '<div class="bottom-actions"><button type="button" class="btn ghost wide" data-action="addTask" data-gid="p_' + uid + '">' + T.icon('plus', 18) + 'Kişisel görev ekle</button></div>';
      return html;
    },
    mount: function (root) { V.scrollStrip(root); }
  };
})(window.T);
