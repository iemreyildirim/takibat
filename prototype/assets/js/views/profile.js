/* ==========================================================================
   Takibat prototip — views/profile.js  ·  Profil + Bildirimler
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, St = T.Stats, UI = T.UI, V = T.V, C = T.Charts;

  T.Views.profile = {
    tab: 'profile',
    render: function () {
      var u = Q.me(), uid = u.id;
      var keys30 = St.periodKeys('30');
      var sum = St.sum(St.series(function (dk) { return St.dayAll(uid, dk); }, keys30));
      var st = St.userStreak(null, uid);
      var groups = Q.groupsOf(uid);
      var shared = groups.filter(function (g) { return !g.isPersonal; });
      var adminCount = shared.filter(function (g) { return g.adminId === uid; }).length;

      var html = V.top({ eyebrow: 'Hesabın', title: 'Profil' });
      html += '<section class="card phead">' + UI.userAv(u, 76) +
        '<div><h2 class="display">' + T.esc(u.name) + '</h2>' +
        '<p class="muted-line">' + (u.nickname ? T.icon('mask', 14) + 'Varsayılan takma ad: <b>' + T.esc(u.nickname) + '</b>' : 'Varsayılan takma ad yok') + '</p>' +
        '<p class="muted-line">' + shared.length + ' grup · ' + adminCount + ' grupta yönetici</p></div>' +
        '<button type="button" class="icon-btn" data-action="editProfile" aria-label="Profili düzenle">' + T.icon('edit', 20) + '</button></section>';

      html += '<ul class="stat-grid">' +
        '<li><span class="sg-num">%' + (sum.pct == null ? '–' : sum.pct) + '</span><span class="sg-l">son 30 gün</span></li>' +
        '<li class="sg-streak"><span class="sg-num">' + V.flame(st.current, '') + '</span><span class="sg-l">güncel seri</span></li>' +
        '<li><span class="sg-num">' + st.best + '</span><span class="sg-l">en iyi seri</span></li>' +
        '<li><span class="sg-num">' + sum.perfect + '</span><span class="sg-l">tam gün</span></li></ul>';

      /* Rozetler */
      var badges = St.badges(uid);
      html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('trophy', 18) + 'Rozetler</h2><span class="count-pill">' + badges.filter(function (b) { return b.got; }).length + '/' + badges.length + '</span></div>' +
        '<ul class="badges">' + badges.map(function (b) {
          return '<li class="bdg' + (b.got ? ' got' : '') + '"><span class="bdg-medal" aria-hidden="true">' + b.emoji + '</span><b>' + b.name + '</b><small>' + (b.got ? b.desc : 'İlerleme ' + b.prog) + '</small>' +
            (b.got ? '<span class="sr-only">kazanıldı</span>' : '<span class="sr-only">henüz kazanılmadı</span>') + '</li>';
        }).join('') + '</ul></section>';

      /* Yaşam takvimi */
      html += '<section class="card rcard"><header class="rcard-head"><div><p class="eyebrow">Tüm alanların · son 13 hafta</p><h2>Yaşam takvimin</h2></div>' +
        '<a class="link" href="#/reports/all">Rapor ' + T.icon('chev', 14) + '</a></header>' +
        C.heatmap(function (dk) { return St.dayAll(uid, dk); }, { weeks: 13 }) + '</section>';

      /* Üyelikler */
      html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('users', 18) + 'Üyeliklerim</h2></div><ul class="card memberships">' + groups.map(function (g) {
        var m = Q.mem(g.id, uid);
        var s = St.sum(St.series(function (dk) { return St.day(g.id, uid, dk); }, keys30));
        var ident = g.isPersonal ? 'Yalnızca sen' : (m.identity === 'nick' ? T.icon('mask', 12) + 'Takma ad: ' + T.esc(m.nickname) : 'Gerçek adınla');
        return '<li><a href="#/group/' + g.id + '/' + (g.isPersonal || g.adminId === uid ? 'settings' : 'me') + '" class="ms-row" style="' + UI.tint(g.tint) + '">' +
          '<span class="ms-emoji">' + g.emoji + '</span><span class="ms-main"><b>' + T.esc(g.name) + '</b><small>' + (g.isPersonal ? '' : (g.adminId === uid ? 'Yönetici · ' : 'Üye · ')) + ident + '</small></span>' +
          '<span class="ms-pct">%' + (s.pct == null ? '–' : s.pct) + '</span>' + T.icon('chev', 16) + '</a></li>';
      }).join('') + '</ul></section>';

      /* Uygulama ayarları */
      var pr = u.prefs || {};
      html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('sliders', 18) + 'Uygulama ayarları</h2></div><ul class="card set-list">' +
        '<li class="set-row"><div><b>' + T.icon('bell', 16) + 'Günlük hatırlatıcı</b><small>' + (pr.reminder ? 'Her gün saat ' + pr.reminderTime + ' itibarıyla eksik görevlerini hatırlatırız.' : 'Kapalı') + '</small></div>' +
        UI.switch(pr.reminder, 'data-action="pref" data-key="reminder"', 'Günlük hatırlatıcı') + '</li>' +
        (pr.reminder ? '<li class="set-row sub"><label for="remTime"><b>Hatırlatma saati</b></label><input type="time" id="remTime" class="time-input" value="' + pr.reminderTime + '"></li>' : '') +
        '<li class="set-row"><div><b>' + T.icon('megaphone', 16) + 'Grup bildirimleri</b><small>Duyurular, yeni görevler ve katılım istekleri</small></div>' +
        UI.switch(pr.notif !== false, 'data-action="pref" data-key="notif"', 'Grup bildirimleri') + '</li>' +
        '<li class="set-row"><div><b>' + T.icon('moon', 16) + 'Koyu tema</b><small>Gece okumaları için derin yeşil</small></div>' +
        UI.switch(T.state.theme === 'dark', 'data-action="theme"', 'Koyu tema') + '</li>' +
        '<li><button type="button" class="set-btn" data-action="sim" data-what="Dil seçimi">' + T.icon('globe', 18) + '<span><b>Dil</b><small>Türkçe</small></span>' + T.icon('chev', 16) + '</button></li>' +
        '<li><button type="button" class="set-btn" data-action="sim" data-what="Verilerimi dışa aktar">' + T.icon('share', 18) + '<span><b>Verilerimi dışa aktar</b><small>CSV / PDF</small></span>' + T.icon('chev', 16) + '</button></li>' +
        '<li><button type="button" class="set-btn danger" data-action="sim" data-what="Çıkış">' + T.icon('logout', 18) + '<span><b>Çıkış yap</b></span>' + T.icon('chev', 16) + '</button></li>' +
        '</ul></section>';
      html += '<p class="footnote">Takibat · tıklanabilir prototip v0.3 · Veriler yalnızca bu tarayıcıda saklanır.</p>';
      return html;
    },
    mount: function (root) {
      var ti = T.$('#remTime', root);
      if (ti) ti.addEventListener('change', function () {
        var v = ti.value || '21:00';
        T.commit(function (s) { s.users[s.currentUserId].prefs.reminderTime = v; });
        UI.toast('Hatırlatıcı her gün ' + v + ' için kuruldu (simülasyon)', { icon: 'bell' });
      });
    }
  };

  /* ---------------- Bildirim merkezi ---------------- */
  var ICON = { request: 'inbox', accepted: 'check', rejected: 'x', task: 'plus', announce: 'megaphone', join: 'users', removed: 'userx', admin: 'crown', archived: 'archive', welcome: 'sparkle' };
  T.Views.notifs = {
    hideTabs: true,
    render: function () {
      var uid = Q.meId();
      var list = Q.notifs(uid);
      var html = V.subTop({ title: 'Bildirimler', back: '#/today', actions: list.some(function (n) { return !n.read; }) ? '<button type="button" class="link" data-action="readAll">Tümünü okundu say</button>' : '' });
      /* Canlı hatırlatma: bugün kalan görevler */
      var d = St.dayAll(uid, T.today());
      var left = d.total - d.done;
      if (left > 0) {
        html += '<a class="notif live" href="#/today"><span class="n-ic warm">' + T.icon('clock', 18) + '</span><span class="n-main"><b>Bugün ' + left + ' görevin kaldı</b><small>Günü tamamlamak için birkaç dokunuş yeter.</small></span></a>';
      }
      if (!list.length && left <= 0) return html + UI.empty('bell', 'Bildirim yok', 'Yeni bir şey olduğunda burada göreceksin.', '');
      html += '<ul class="notifs stagger">' + list.map(function (n) {
        var g = n.gid && Q.group(n.gid);
        var req = n.reqId && T.state.requests.filter(function (r) { return r.id === n.reqId; })[0];
        var actions = '';
        if (n.type === 'request' && req && req.status === 'pending' && g && g.adminId === uid) {
          actions = '<div class="btn-row"><button type="button" class="btn ghost sm" data-action="answerReq" data-rid="' + req.id + '" data-ok="0">Reddet</button>' +
            '<button type="button" class="btn primary sm" data-action="answerReq" data-rid="' + req.id + '" data-ok="1">Kabul et</button></div>';
        } else if (n.type === 'request' && req) {
          actions = '<small class="n-state">' + (req.status === 'accepted' ? 'Kabul edildi' : req.status === 'rejected' ? 'Reddedildi' : 'Bekliyor') + '</small>';
        }
        var tab = n.type === 'announce' ? 'chat' : n.type === 'request' ? 'members' : 'tasks';
        var href = g && !g.archived && Q.isMember(g.id, uid) ? '#/group/' + g.id + '/' + tab : (n.type === 'removed' || n.type === 'archived' || n.type === 'rejected') ? '#/groups/mine' : null;
        return '<li class="notif' + (n.read ? '' : ' unread') + '">' +
          '<span class="n-ic"' + (g ? ' style="' + UI.tint(g.tint) + '"' : '') + '>' + T.icon(ICON[n.type] || 'bell', 18) + '</span>' +
          '<div class="n-main">' + (href ? '<a href="' + href + '" data-action="openNotif" data-nid="' + n.id + '">' : '<div>') +
          '<b>' + T.esc(n.text) + '</b><small>' + T.relTime(n.ts) + '</small>' + (href ? '</a>' : '</div>') + actions + '</div></li>';
      }).join('') + '</ul>';
      return html;
    }
  };
})(window.T);
