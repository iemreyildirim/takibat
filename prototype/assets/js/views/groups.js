/* ==========================================================================
   Takibat prototip — views/groups.js  ·  "Gruplar" (Gruplarım | Keşfet)
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, St = T.Stats, UI = T.UI, V = T.V;

  function myGroups(uid) {
    var groups = Q.groupsOf(uid);
    var pend = Q.adminPending(uid);
    var html = '';
    if (pend.length) {
      html += '<a class="req-banner" href="#/group/' + pend[0].groupId + '/members">' + T.icon('inbox', 20) +
        '<span><b>' + pend.length + ' katılım isteği</b> onayını bekliyor</span>' + T.icon('chev', 18) + '</a>';
    }
    html += '<ul class="gcards stagger">' + groups.map(function (g) {
      var d = St.day(g.id, uid, T.today());
      var pct = T.pct(d.done, d.total);
      var admin = g.adminId === uid;
      var m = Q.mem(g.id, uid);
      var unread = g.isPersonal ? 0 : Q.unread(g.id, uid);
      var reqs = admin ? Q.pendingFor(g.id).length : 0;
      var count = Q.membersOf(g.id).length;
      return '<li><a class="gcard' + (g.isPersonal ? ' personal' : '') + '" href="#/group/' + g.id + '/tasks" style="' + UI.tint(g.tint) + '">' +
        '<span class="gcard-emoji" aria-hidden="true">' + g.emoji + '</span>' +
        '<span class="gcard-main"><span class="gcard-name">' + T.esc(g.name) + '</span>' +
        '<span class="gcard-meta">' + (g.isPersonal ? '<span class="badge">' + T.icon('lock', 12) + 'Yalnızca sen</span>' : UI.role(admin) + '<span>' + count + ' üye</span>') +
        (m && m.identity === 'nick' ? UI.nickBadge() : '') + '</span>' +
        '<span class="gcard-bar" aria-hidden="true"><span style="width:' + (pct || 0) + '%"></span></span>' +
        '<span class="gcard-today">' + (d.excused ? 'Bugün mazeretli' : d.total ? 'Bugün ' + d.done + '/' + d.total + ' · %' + pct : 'Bugün planlı görev yok') + '</span></span>' +
        '<span class="gcard-side">' +
        (unread ? '<span class="pill-dot" aria-label="' + unread + ' okunmamış mesaj">' + T.icon('chat', 13) + unread + '</span>' : '') +
        (reqs ? '<span class="pill-dot warm" aria-label="' + reqs + ' katılım isteği">' + T.icon('inbox', 13) + reqs + '</span>' : '') +
        T.icon('chev', 18) + '</span></a></li>';
    }).join('') + '</ul>';
    if (groups.length < 2) {
      html += UI.empty('groups', 'Henüz bir grupta değilsin', 'Arkadaşlarınla birlikte rutin oluştur ya da bir kodla mevcut bir gruba katıl.', '');
    }
    return html;
  }

  function discover(uid) {
    var list = Q.discoverable().sort(function (a, b) { return a.name.localeCompare(b.name, 'tr'); });
    var html = '<label class="search"><span class="sr-only">Grup ara</span>' + T.icon('search', 18) +
      '<input type="search" id="discoverSearch" placeholder="Grup ara: kitap, yürüyüş, kod…" autocomplete="off"></label>' +
      '<p class="hint">' + T.icon('key', 14) + 'Grupları inceleyebilirsin; katılmak için kod gerekir ya da yöneticiye istek gönderebilirsin.</p>';
    html += '<ul class="dcards stagger" id="discoverList">' + list.map(function (g) {
      var admin = Q.persona(g.id, g.adminId, uid);
      var member = Q.isMember(g.id, uid);
      var req = Q.myRequest(g.id, uid);
      var tasks = Q.activeTasks(g.id);
      var cta;
      if (member) cta = '<a class="btn ghost sm" href="#/group/' + g.id + '/tasks">Üyesin · Aç</a>';
      else if (req) cta = '<span class="badge badge-wait">' + T.icon('clock', 13) + 'İstek gönderildi</span>';
      else cta = '<button type="button" class="btn primary sm" data-action="requestSheet" data-gid="' + g.id + '">Yöneticiye istek gönder</button>' +
        '<button type="button" class="btn ghost sm" data-action="joinSheet">Kodum var</button>';
      return '<li class="dcard" style="' + UI.tint(g.tint) + '" data-search="' + T.esc(T.low(g.name + ' ' + g.description + ' ' + tasks.map(function (t) { return t.title; }).join(' '))) + '">' +
        '<div class="dcard-top"><span class="gcard-emoji" aria-hidden="true">' + g.emoji + '</span><div><h3>' + T.esc(g.name) + '</h3>' +
        '<p class="dcard-meta">' + Q.membersOf(g.id).length + ' üye · Yönetici: ' + (admin.nick ? T.icon('mask', 12) : '') + T.esc(admin.name) + '</p></div></div>' +
        '<p class="dcard-desc">' + T.esc(g.description) + '</p>' +
        '<div class="dcard-tasks">' + tasks.map(function (t) { return '<span class="tchip">' + t.emoji + ' ' + T.esc(t.title) + '</span>'; }).join('') + '</div>' +
        '<div class="dcard-cta">' + cta + '</div></li>';
    }).join('') + '</ul><p class="empty-search" id="discoverEmpty" hidden>Aramana uygun grup bulunamadı.</p>';
    return html;
  }

  T.Views.groups = {
    tab: 'groups',
    render: function (args) {
      var uid = Q.meId();
      var seg = args[0] === 'discover' ? 'discover' : 'mine';
      var html = V.top({ eyebrow: 'Birlikte daha kolay', title: 'Gruplar' });
      html += '<div class="action-pair">' +
        '<a class="btn primary" href="#/create">' + T.icon('plus', 18) + 'Grup oluştur</a>' +
        '<button type="button" class="btn ghost" data-action="joinSheet">' + T.icon('key', 18) + 'Kodla katıl</button></div>';
      html += '<div class="segment big" role="tablist" aria-label="Grup listesi">' +
        '<a role="tab" aria-selected="' + (seg === 'mine') + '" class="' + (seg === 'mine' ? 'on' : '') + '" href="#/groups/mine">Gruplarım</a>' +
        '<a role="tab" aria-selected="' + (seg === 'discover') + '" class="' + (seg === 'discover' ? 'on' : '') + '" href="#/groups/discover">' + T.icon('compass', 16) + 'Keşfet</a></div>';
      html += seg === 'mine' ? myGroups(uid) : discover(uid);
      return html;
    },
    mount: function (root) {
      var inp = T.$('#discoverSearch', root);
      if (!inp) return;
      /* Arama: yeniden çizmeden DOM üzerinde filtrele (odak kaybolmasın) */
      inp.addEventListener('input', function () {
        var q = T.low(inp.value.trim());
        var shown = 0;
        T.$$('#discoverList > li', root).forEach(function (li) {
          var ok = !q || li.dataset.search.indexOf(q) >= 0;
          li.hidden = !ok;
          if (ok) shown++;
        });
        T.$('#discoverEmpty', root).hidden = shown > 0;
      });
    }
  };
})(window.T);
