/* ==========================================================================
   Takibat prototip — views/common.js
   Ekranlar arası paylaşılan parçalar: başlık, tarih şeridi, görev satırı,
   bildirim zili.
   ========================================================================== */
(function (T) {
  'use strict';
  var V = T.V = {};
  var Q = T.Q, UI = T.UI;

  /* Ana sekme başlığı */
  V.top = function (o) {
    return '<header class="top">' +
      '<p class="eyebrow">' + (o.eyebrow || '') + '</p>' +
      '<div class="top-row"><h1 class="display">' + o.title + '</h1>' +
      '<div class="top-actions">' + (o.actions || '') + V.bell() + '</div></div>' +
      (o.sub ? '<p class="top-sub">' + o.sub + '</p>' : '') +
      '</header>';
  };
  /* Alt sayfa başlığı (geri butonlu) */
  V.subTop = function (o) {
    return '<header class="subtop">' +
      '<a class="icon-btn back" href="' + (o.back || '#/today') + '" aria-label="Geri">' + T.icon('back', 22) + '</a>' +
      '<h1>' + o.title + '</h1>' +
      '<div class="subtop-actions">' + (o.actions || '') + '</div></header>';
  };

  V.bell = function () {
    var n = Q.unreadNotifs(Q.meId());
    return '<a class="icon-btn bell" href="#/notifs" aria-label="Bildirimler' + (n ? ', ' + n + ' okunmamış' : '') + '">' + T.icon('bell', 22) +
      (n ? '<span class="dot-count">' + (n > 9 ? '9+' : n) + '</span>' : '') + '</a>';
  };

  /* Tarih şeridi: son 30 gün; fn(dk) → {done,total,excused} (nokta için) */
  V.dateStrip = function (fn, sel) {
    var days = T.days(30);
    return '<div class="datestrip" role="listbox" aria-label="Gün seç" data-strip>' + days.map(function (dk) {
      var d = fn(dk);
      var lvl = T.Charts.level(d);
      var on = dk === sel;
      var t = dk === T.today();
      return '<button type="button" role="option" aria-selected="' + on + '" class="ds-day' + (on ? ' on' : '') + (t ? ' today' : '') + '" data-action="pickDate" data-dk="' + dk + '" aria-label="' + T.esc(T.fmtLong(dk)) + '">' +
        '<span class="ds-wd">' + (t ? 'Bugün' : T.WD_SHORT[T.wd(dk)]) + '</span>' +
        '<span class="ds-n">' + T.parse(dk).getDate() + '</span>' +
        '<span class="ds-dot lv-' + lvl + '"></span></button>';
    }).join('') + '</div>';
  };
  /* Tarih şeridini seçili güne kaydır (render sonrası) */
  V.scrollStrip = function (root) {
    T.$$('[data-strip]', root).forEach(function (s) {
      var on = T.$('.ds-day.on', s) || s.lastElementChild;
      if (on) s.scrollLeft = on.offsetLeft - s.clientWidth + on.offsetWidth + 16;
    });
  };
  V.pastBanner = function (dk) {
    if (dk === T.today()) return '';
    return '<div class="past-banner">' + T.icon('calendar', 16) + '<span><b>' + T.esc(T.fmtLong(dk)) + '</b> görüntüleniyor</span>' +
      '<button type="button" class="link" data-action="pickDate" data-dk="' + T.today() + '">Bugüne dön</button></div>';
  };

  /* Görev satırı
     o: { others:bool (kaç üye yaptı), admin:bool (düzenle), compact } */
  V.taskRow = function (t, gid, dk, uid, o) {
    o = o || {};
    var g = Q.group(gid);
    var done = Q.isDone(uid, t.id, dk);
    var w = Q.editWindow(gid, dk);
    var exc = Q.isExcused(gid, uid, dk);
    var locked = !w.ok || exc;
    var reason = exc ? 'Bu gün mazeretli olarak işaretli' : w.reason;
    var note = Q.note(uid, t.id, dk);
    var just = T.ui.just === t.id + '|' + dk;
    var meta = [];
    if (t.target) meta.push('Hedef: ' + T.esc(t.target));
    if (t.schedule && t.schedule.type !== 'daily') meta.push(T.icon('repeat', 12) + T.scheduleLabel(t.schedule));
    var others = '';
    if (o.others && Q.canSeeOthers(gid, uid)) {
      var ms = Q.membersOf(gid, true).filter(function (m) { return Q.activeOn(m, dk) && !Q.isExcused(gid, m.userId, dk); });
      var n = ms.filter(function (m) { return Q.isDone(m.userId, t.id, dk); }).length;
      var avs = ms.filter(function (m) { return Q.isDone(m.userId, t.id, dk); }).slice(0, 3).map(function (m) { return UI.avatar(Q.persona(gid, m.userId), 22); }).join('');
      others = '<button type="button" class="others" data-action="taskDrill" data-gid="' + gid + '" data-tid="' + t.id + '" aria-label="' + n + ' / ' + ms.length + ' üye yaptı, ayrıntı">' +
        '<span class="av-stack">' + avs + '</span><span>' + n + '/' + ms.length + '</span></button>';
    }
    return '<li class="task' + (done ? ' done' : '') + (locked ? ' locked' : '') + '" data-tid="' + t.id + '">' +
      '<button type="button" class="check' + (done ? ' on' : '') + (just ? ' just' : '') + '" data-action="toggle" data-gid="' + gid + '" data-tid="' + t.id + '" data-dk="' + dk + '"' +
      ' aria-pressed="' + done + '" aria-label="' + T.esc(t.title) + (done ? ' — yapıldı' : ' — yapılmadı') + (locked ? ' (kilitli)' : '') + '"' +
      (locked ? ' aria-disabled="true" title="' + T.esc(reason) + '"' : '') + '>' +
      (locked && !done ? T.icon('lock', 18, 'lock-ic') :
        '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle class="ck-bg" cx="18" cy="18" r="16"/><circle class="ck-ring" cx="18" cy="18" r="16" pathLength="1"/><path class="ck-mark" d="M11 18.5l4.6 4.6L25.5 13" pathLength="1"/></svg>') +
      '</button>' +
      '<div class="task-body">' +
      '<p class="task-title"><span class="emo" aria-hidden="true">' + t.emoji + '</span><span>' + T.esc(t.title) + '</span></p>' +
      (meta.length ? '<p class="task-meta">' + meta.join(' · ') + '</p>' : '') +
      (t.desc && o.showDesc ? '<p class="task-desc">' + T.esc(t.desc) + '</p>' : '') +
      (done ? (note ? '<button type="button" class="task-note" data-action="note" data-gid="' + gid + '" data-tid="' + t.id + '" data-dk="' + dk + '"' + (locked ? ' disabled' : '') + '>' + T.icon('note', 13) + '<span>' + T.esc(note) + '</span></button>' :
        (!locked ? '<button type="button" class="add-note" data-action="note" data-gid="' + gid + '" data-tid="' + t.id + '" data-dk="' + dk + '">+ Not ekle</button>' : '')) : '') +
      '</div>' + others +
      (o.admin ? '<button type="button" class="icon-btn sm" data-action="editTask" data-gid="' + gid + '" data-tid="' + t.id + '" aria-label="' + T.esc(t.title) + ' görevini düzenle">' + T.icon('edit', 17) + '</button>' : '') +
      '</li>';
  };

  /* Kilitli gün bandı — gün başına bir kez (görevlerin altında tekrar etmez) */
  V.lockBanner = function (gid, dk) {
    var w = Q.editWindow(gid, dk);
    if (w.ok) return '';
    return '<p class="lock-banner">' + T.icon('lock', 15) + '<span>' + T.esc(w.reason) + '</span></p>';
  };

  /* Mazeretli gün şeridi */
  V.excuseBanner = function (gid, uid, dk) {
    var note = Q.excuse(gid, uid, dk);
    if (note === null) return '';
    var w = Q.editWindow(gid, dk);
    return '<div class="excuse-banner">' + T.icon('pause', 18) + '<div><b>Mazeretli gün</b><span>' + T.esc(note || 'Not eklenmedi') + ' · Bu gün yüzdene ve serine dahil edilmez.</span></div>' +
      (w.ok ? '<button type="button" class="link" data-action="unexcuse" data-gid="' + gid + '" data-dk="' + dk + '">Kaldır</button>' : '') + '</div>';
  };

  /* Seri alevi: seri büyüdükçe büyür */
  V.flame = function (n, label) {
    var sc = (1 + Math.min(n, 40) / 40 * 0.7).toFixed(2);
    return '<span class="flame' + (n ? ' lit' : '') + '" style="--s:' + sc + '">' + T.icon('flame', 22) + '</span>' +
      '<span class="streak-n">' + n + '</span><span class="streak-l">' + (label || 'gün seri') + '</span>';
  };
})(window.T);
