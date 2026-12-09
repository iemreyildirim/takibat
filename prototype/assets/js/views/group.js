/* ==========================================================================
   Takibat prototip — views/group.js  ·  Grup detayı
   Sekmeler: Görevler · Sohbet · Rapor · Üyeler · Ayarlar (yönetici) / Kimliğim (üye)
   Kişisel alan: Görevler · Rapor · Ayarlar
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, St = T.Stats, UI = T.UI, V = T.V;

  function tabsFor(g, uid) {
    if (g.isPersonal) return [['tasks', 'Görevler'], ['report', 'Rapor'], ['settings', 'Ayarlar']];
    var admin = g.adminId === uid;
    return [['tasks', 'Görevler'], ['chat', 'Sohbet'], ['report', 'Rapor'], ['members', 'Üyeler'], admin ? ['settings', 'Ayarlar'] : ['me', 'Kimliğim']];
  }

  /* ---------------- Başlık ---------------- */
  function head(g, uid, tab) {
    var admin = g.adminId === uid;
    var m = Q.mem(g.id, uid);
    var count = Q.membersOf(g.id).length;
    var adminP = Q.persona(g.id, g.adminId, uid);
    var tabs = tabsFor(g, uid);
    var unread = g.isPersonal ? 0 : Q.unread(g.id, uid);
    var reqs = admin ? Q.pendingFor(g.id).length : 0;
    return '<header class="ghero" style="' + UI.tint(g.tint) + '">' +
      '<div class="ghero-bar"><a class="icon-btn back" href="#/groups" aria-label="Gruplara dön">' + T.icon('back', 22) + '</a></div>' +
      '<div class="ghero-main"><span class="ghero-emoji" aria-hidden="true">' + g.emoji + '</span>' +
      '<div><h1 class="display">' + T.esc(g.name) + '</h1>' +
      '<p class="ghero-meta">' + (g.isPersonal ? T.icon('lock', 13) + 'Bu alanı yalnızca sen görürsün' :
        count + ' üye · ' + T.icon('crown', 13) + T.esc(adminP.name) + (adminP.isMe ? ' (sen)' : '')) + '</p>' +
      '</div>' + V.bell() + '</div>' +
      '<div class="ghero-badges">' + (g.isPersonal ? '' : UI.role(admin)) + (m && m.identity === 'nick' ? UI.nickBadge() : '') +
      (Q.canSeeCode(g.id, uid) ? '<button type="button" class="code-chip" data-action="copyCode" data-gid="' + g.id + '" aria-label="Katılım kodunu kopyala: ' + g.code + '">' + T.icon('key', 13) + '<span>' + g.code + '</span>' + T.icon('copy', 13) + '</button>' : '') +
      '</div>' +
      '<nav class="gtabs" role="tablist" aria-label="Grup bölümleri">' + tabs.map(function (t) {
        var badge = t[0] === 'chat' && unread ? '<span class="tab-dot" aria-label="okunmamış"></span>' : (t[0] === 'members' && reqs ? '<span class="tab-count">' + reqs + '</span>' : '');
        return '<a role="tab" aria-selected="' + (t[0] === tab) + '" class="' + (t[0] === tab ? 'on' : '') + '" href="#/group/' + g.id + '/' + t[0] + '">' + t[1] + badge + '</a>';
      }).join('') + '</nav></header>';
  }

  /* ---------------- Görevler ---------------- */
  function tasksTab(g, uid) {
    var dk = T.ui.date;
    var admin = g.adminId === uid;
    var html = '';
    var pin = !g.isPersonal && Q.pinned(g.id);
    if (pin) {
      html += '<a class="announce" href="#/group/' + g.id + '/chat">' + T.icon('megaphone', 18) + '<div><b>Duyuru</b><span>' + T.esc(pin.text) + '</span></div></a>';
    }
    html += '<div class="rule-row">' +
      '<span class="rule-chip" title="Geçmişe dönük işaretleme">' + T.icon('calendar', 14) + 'Geçmiş: ' + Q.retroLabel(g) + '</span>' +
      (g.settings.allowExcuse ? '<button type="button" class="chip-btn" data-action="excuseGroup" data-gid="' + g.id + '" data-dk="' + dk + '">' + T.icon('pause', 14) + 'Mazeretli gün</button>' :
        '<span class="rule-chip muted">' + T.icon('pause', 14) + 'Mazeret kapalı</span>') + '</div>';
    html += V.dateStrip(function (k) { return St.day(g.id, uid, k); }, dk);
    html += V.pastBanner(dk);
    html += V.excuseBanner(g.id, uid, dk);
    html += V.lockBanner(g.id, dk);
    var tasks = Q.applicable(g.id, uid, dk);
    var d = St.day(g.id, uid, dk);
    if (tasks.length) {
      html += '<div class="list-head"><h2>' + T.esc(T.relDay(dk)) + '</h2><span>' + (d.excused ? 'Mazeretli' : d.done + ' / ' + d.total + ' tamam') + '</span></div>';
      html += '<ul class="tasks card-list stagger">' + tasks.map(function (t) {
        return V.taskRow(t, g.id, dk, uid, { others: !g.isPersonal, admin: admin, showDesc: true });
      }).join('') + '</ul>';
    } else {
      html += UI.empty('tasks', 'Bu gün planlı görev yok', admin ? 'Yeni bir görev ekleyerek başlayabilirsin.' : 'Görevlerin tekrar günleri yönetici tarafından belirlenir.', '');
    }
    /* Bu gün planlı olmayan görevler (tekrar kuralı görünür olsun) */
    var off = Q.activeTasks(g.id).filter(function (t) { return t.createdAt <= dk && !T.scheduledOn(t, dk); });
    if (off.length) {
      html += '<div class="offday"><p class="offday-h">' + T.icon('repeat', 14) + 'Bu gün planlı değil</p><ul>' + off.map(function (t) {
        return '<li><span aria-hidden="true">' + t.emoji + '</span>' + T.esc(t.title) + '<em>' + T.scheduleLabel(t.schedule) + '</em>' +
          (admin ? '<button type="button" class="icon-btn sm" data-action="editTask" data-gid="' + g.id + '" data-tid="' + t.id + '" aria-label="Düzenle">' + T.icon('edit', 15) + '</button>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }
    if (!g.isPersonal && !Q.canSeeOthers(g.id, uid)) {
      html += '<p class="privacy-card">' + T.icon('eyeoff', 18) + '<span>Yönetici bu grupta üyelerin birbirinin durumunu görmesini kapattı. Yalnızca kendi durumunu görürsün.</span></p>';
    }
    if (admin) {
      html += '<button type="button" class="btn primary wide" data-action="addTask" data-gid="' + g.id + '">' + T.icon('plus', 18) + 'Görev ekle</button>';
      var arch = Q.archivedTasks(g.id);
      if (arch.length) {
        html += '<details class="archived"><summary>Arşivlenen görevler (' + arch.length + ')</summary><ul>' + arch.map(function (t) {
          return '<li><span aria-hidden="true">' + t.emoji + '</span>' + T.esc(t.title) + '<em>' + T.fmtShort(t.archivedAt) + ' tarihinde arşivlendi · geçmiş korunuyor</em></li>';
        }).join('') + '</ul></details>';
      }
    }
    return html;
  }

  /* ---------------- Sohbet ---------------- */
  function chatTab(g, uid) {
    var msgs = Q.messages(g.id);
    var admin = g.adminId === uid;
    var pin = Q.pinned(g.id);
    var html = '';
    if (pin) {
      var pp = Q.msgPersona(pin, uid);
      html += '<div class="chat-pin">' + T.icon('pin', 16) + '<div><b>Sabitlenmiş duyuru</b><span>' + T.esc(pin.text) + '</span><small>' + T.esc(pp.name) + ' · ' + T.relDay(T.dk(new Date(pin.ts))) + '</small></div>' +
        (admin ? '<button type="button" class="icon-btn sm" data-action="unpin" data-gid="' + g.id + '" aria-label="Sabitlemeyi kaldır">' + T.icon('x', 16) + '</button>' : '') + '</div>';
    }
    var lastDay = '', lastUser = '';
    var list = msgs.map(function (m) {
      var day = T.dk(new Date(m.ts));
      var sep = '';
      if (day !== lastDay) { sep = '<li class="day-sep"><span>' + T.esc(T.relDay(day)) + '</span></li>'; lastDay = day; lastUser = ''; }
      var p = Q.msgPersona(m, uid);
      var mine = m.userId === uid;
      var cont = lastUser === m.userId;
      lastUser = m.userId;
      return sep + '<li class="msg' + (mine ? ' mine' : '') + (cont ? ' cont' : '') + (g.pinnedMsgId === m.id ? ' pinned' : '') + '">' +
        (!mine ? '<span class="msg-av">' + (cont ? '' : UI.avatar(p, 32)) + '</span>' : '') +
        '<button type="button" class="bubble" data-action="msgMenu" data-mid="' + m.id + '" aria-label="Mesaj seçenekleri">' +
        (!mine && !cont ? '<span class="msg-name">' + T.esc(p.name) + (p.isAdmin ? '<span class="badge badge-admin xs">' + T.icon('crown', 11) + 'Yönetici</span>' : '') + (p.nick ? '<span class="nick-ic" title="Gizli kimlik">' + T.icon('mask', 12) + '</span>' : '') + (p.left ? '<span class="left-tag">ayrıldı</span>' : '') + '</span>' : '') +
        '<span class="msg-text">' + T.esc(m.text) + '</span><span class="msg-time">' + (g.pinnedMsgId === m.id ? T.icon('pin', 11) : '') + T.fmtTime(m.ts) + '</span></button></li>';
    }).join('');
    html += '<ol class="chat-list" id="chatList" aria-live="polite">' + (list || '<li>' + UI.empty('chat', 'Sohbet sessiz', 'İlk mesajı sen yaz, gruba merhaba de 👋', '') + '</li>') + '</ol>';
    if (Q.canPost(g.id, uid)) {
      html += '<form class="composer" data-gid="' + g.id + '" autocomplete="off">' +
        (!g.settings.chatOpen ? '<p class="composer-note">' + T.icon('megaphone', 13) + 'Duyuru modu: yalnızca sen yazabilirsin</p>' : '') +
        '<div class="composer-row"><label class="sr-only" for="chatInput">Mesaj</label>' +
        '<textarea id="chatInput" rows="1" maxlength="500" placeholder="Mesaj yaz…"></textarea>' +
        '<button type="submit" class="send-btn" aria-label="Gönder">' + T.icon('send', 20) + '</button></div></form>';
    } else {
      html += '<div class="composer closed">' + T.icon('megaphone', 16) + '<span>Sohbet duyuru modunda — yalnızca yönetici yazabilir.</span></div>';
    }
    return html;
  }

  /* ---------------- Üyeler ---------------- */
  function membersTab(g, uid) {
    var admin = g.adminId === uid;
    var see = Q.canSeeOthers(g.id, uid);
    var dk = T.today();
    var html = '';
    var reqs = admin ? Q.pendingFor(g.id) : [];
    if (admin && reqs.length) {
      html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('inbox', 18) + 'Katılım istekleri</h2><span class="count-pill' + (reqs.length ? ' warm' : '') + '">' + reqs.length + '</span></div>';
      if (reqs.length) {
        html += '<ul class="reqs">' + reqs.map(function (r) {
          var u = Q.user(r.userId);
          var p = { id: u.id, name: r.identity === 'nick' ? r.nickname : u.name, nick: r.identity === 'nick', color: u.color };
          return '<li class="req card">' + '<div class="req-top">' + UI.avatar(p, 42) + '<div><b>' + T.esc(p.name) + '</b>' +
            '<small>' + (p.nick ? 'Takma adla katılmak istiyor · gerçek adı gizli' : 'Gerçek adıyla') + ' · ' + T.relTime(r.ts) + '</small></div></div>' +
            (r.message ? '<p class="req-msg">“' + T.esc(r.message) + '”</p>' : '') +
            '<div class="btn-row"><button type="button" class="btn ghost sm" data-action="answerReq" data-rid="' + r.id + '" data-ok="0">Reddet</button>' +
            '<button type="button" class="btn primary sm" data-action="answerReq" data-rid="' + r.id + '" data-ok="1">' + T.icon('check', 16) + 'Kabul et</button></div></li>';
        }).join('') + '</ul>';
      }
      html += '</section>';
    }
    if (Q.canSeeCode(g.id, uid)) {
      html += '<section class="invite card" style="' + UI.tint(g.tint) + '"><div><p class="eyebrow">Davet kodu</p><p class="code-big sm">' + g.code + '</p>' +
        '<p class="muted-line">Kodu paylaş; kodu bilen herkes katılabilir.</p></div>' +
        '<div class="btn-col"><button type="button" class="btn primary sm" data-action="copyCode" data-gid="' + g.id + '">' + T.icon('copy', 16) + 'Kopyala</button>' +
        '<button type="button" class="btn ghost sm" data-action="shareCode" data-gid="' + g.id + '">' + T.icon('share', 16) + 'Paylaş</button></div></section>';
    }
    if (!see) {
      html += '<p class="privacy-card">' + T.icon('eyeoff', 18) + '<span>Yönetici bu grupta karşılaştırmaları gizledi. Üyelerin durumunu göremezsin; sadece grubun toplam ilerlemesi görünür.</span></p>';
    }
    var members = Q.membersOf(g.id);
    html += '<section class="sec"><div class="sec-head"><h2>Üyeler</h2><span class="count-pill">' + members.length + '</span></div><ul class="mlist">' + members.map(function (m) {
      var p = Q.persona(g.id, m.userId, uid);
      var d = St.day(g.id, m.userId, dk);
      var canView = see || p.isMe;
      var right = canView ? (d.excused ? '<span class="m-status exc">İzinli</span>' : '<span class="m-status"><span class="mini-bar"><span style="width:' + (T.pct(d.done, d.total) || 0) + '%"></span></span>' + d.done + '/' + d.total + '</span>') :
        '<span class="m-status hidden">' + T.icon('lock', 13) + 'Gizli</span>';
      return '<li><button type="button" class="mrow" data-action="member" data-gid="' + g.id + '" data-uid="' + m.userId + '">' + UI.avatar(p, 42) +
        '<span class="mrow-main"><span class="mrow-name">' + T.esc(p.name) + (p.isMe ? ' <em>(sen)</em>' : '') + '</span>' +
        '<span class="mrow-meta">' + (p.isAdmin ? UI.role(true) : '') + (p.nick ? UI.nickBadge() : '') + '<span>Katılım: ' + T.fmtShort(m.joinedAt) + '</span></span></span>' +
        right + '</button></li>';
    }).join('') + '</ul></section>';
    if (admin && !reqs.length) html += '<p class="muted-line">' + T.icon('inbox', 14) + 'Bekleyen katılım isteği yok.</p>';
    return html;
  }

  /* ---------------- Ayarlar (yönetici) ---------------- */
  function settingRow(g, key, title, desc) {
    var on = !!g.settings[key];
    return '<li class="set-row"><div><b>' + title + '</b><small>' + desc + '</small></div>' +
      UI.switch(on, 'data-action="gset" data-gid="' + g.id + '" data-key="' + key + '"', title) + '</li>';
  }
  function identitySection(g, uid) {
    var m = Q.mem(g.id, uid);
    var p = Q.persona(g.id, uid, uid);
    return '<section class="sec"><div class="sec-head"><h2>' + T.icon('mask', 18) + 'Kimliğim</h2></div>' +
      '<div class="card id-card">' + UI.avatar(p, 46) + '<div><b>' + T.esc(p.name) + '</b><small>' + (m.identity === 'nick' ? 'Takma adla görünüyorsun · gerçek adın gizli' : 'Gerçek adınla görünüyorsun') + '</small></div>' +
      '<button type="button" class="btn ghost sm" data-action="identitySheet" data-gid="' + g.id + '">Değiştir</button></div></section>';
  }
  function retroSection(g, editable) {
    return '<section class="sec"><div class="sec-head"><h2>' + T.icon('calendar', 18) + 'Geçmişe dönük işaretleme</h2></div>' +
      '<p class="sec-desc">' + (g.isPersonal ? 'Geçmiş günlerdeki görevlerini ne kadar geriye kadar işaretleyebileceğini seç.' : 'Üyeler geçmiş günleri ne kadar geriye kadar işaretleyebilsin? Pencere dışındaki günler kilitlenir.') + '</p>' +
      '<div class="radio-list" role="radiogroup" aria-label="Geçmişe dönük işaretleme">' + T.RETRO_OPTIONS.map(function (o) {
        var on = g.settings.retroEdit === o.v;
        return '<button type="button" role="radio" aria-checked="' + on + '" class="radio' + (on ? ' on' : '') + '"' + (editable ? ' data-action="gretro" data-gid="' + g.id + '" data-v="' + o.v + '"' : ' disabled') + '><span class="radio-dot"></span>' + o.l + '</button>';
      }).join('') + '</div></section>';
  }
  function settingsTab(g, uid) {
    if (g.isPersonal) {
      return retroSection(g, true) +
        '<p class="privacy-card">' + T.icon('lock', 18) + '<span>Kişisel alanın tamamen özeldir: görevlerini, notlarını ve raporlarını yalnızca sen görürsün.</span></p>';
    }
    var html = identitySection(g, uid);
    html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('edit', 18) + 'Grup bilgileri</h2></div>' +
      '<div class="card info-card" style="' + UI.tint(g.tint) + '"><span class="gcard-emoji">' + g.emoji + '</span><div><b>' + T.esc(g.name) + '</b><small>' + T.esc(g.description || 'Açıklama yok') + '</small></div>' +
      '<button type="button" class="btn ghost sm" data-action="editGroup" data-gid="' + g.id + '">Düzenle</button></div></section>';
    html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('key', 18) + 'Katılım kodu</h2></div>' +
      '<div class="card code-card"><p class="code-big sm">' + g.code + '</p><div class="btn-row">' +
      '<button type="button" class="btn primary sm" data-action="copyCode" data-gid="' + g.id + '">' + T.icon('copy', 16) + 'Kopyala</button>' +
      '<button type="button" class="btn ghost sm" data-action="regenCode" data-gid="' + g.id + '">' + T.icon('refresh', 16) + 'Kodu yenile</button></div></div></section>';
    html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('eye', 18) + 'Gizlilik ve kurallar</h2></div><ul class="card set-list">' +
      settingRow(g, 'membersSeeEachOther', 'Üyeler birbirinin durumunu görebilsin', 'Kapalıyken üyeler yalnızca kendi durumunu ve grubun anonim toplamını görür; sıralama gizlenir.') +
      settingRow(g, 'membersSeeCode', 'Üyeler davet kodunu görebilsin', 'Açıkken üyeler de kodu kopyalayıp paylaşabilir.') +
      settingRow(g, 'discoverable', 'Keşfet’te listelensin', 'Kapalıyken grup yalnızca kodla bulunabilir.') +
      settingRow(g, 'allowExcuse', 'Mazeretli gün izni', 'Üyeler hastalık, seyahat gibi günleri “İzinli” işaretleyebilir; bu günler yüzdeye ve seriye sayılmaz.') +
      settingRow(g, 'chatOpen', 'Sohbet açık', 'Kapalıyken yalnızca yönetici yazabilir (duyuru modu).') +
      '</ul></section>';
    html += retroSection(g, true);
    html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('crown', 18) + 'Yönetim</h2></div><ul class="card set-list">' +
      '<li><button type="button" class="set-btn" data-action="transferSheet" data-gid="' + g.id + '">' + T.icon('swap', 18) + '<span><b>Yöneticiliği devret</b><small>Başka bir üyeyi yönetici yap; sen üye olarak kalırsın.</small></span>' + T.icon('chev', 16) + '</button></li>' +
      '<li><button type="button" class="set-btn danger" data-action="archiveGroup" data-gid="' + g.id + '">' + T.icon('archive', 18) + '<span><b>Grubu arşivle</b><small>Grup listelerden kalkar; üyelerin geçmişi korunur.</small></span>' + T.icon('chev', 16) + '</button></li>' +
      '</ul><p class="muted-line">' + T.icon('info', 13) + 'Yönetici, yöneticiliği devretmeden gruptan ayrılamaz.</p></section>';
    return html;
  }

  /* ---------------- Kimliğim (üye) ---------------- */
  function meTab(g, uid) {
    var s = g.settings;
    var html = identitySection(g, uid);
    html += '<section class="sec"><div class="sec-head"><h2>' + T.icon('info', 18) + 'Grup kuralları</h2></div><ul class="card rules">' +
      '<li>' + T.icon(s.membersSeeEachOther ? 'eye' : 'eyeoff', 17) + '<span>' + (s.membersSeeEachOther ? 'Üyeler birbirinin durumunu görebilir' : 'Karşılaştırmalar gizli — yalnızca kendi durumunu görürsün') + '</span></li>' +
      '<li>' + T.icon('calendar', 17) + '<span>Geçmişe dönük işaretleme: <b>' + Q.retroLabel(g) + '</b></span></li>' +
      '<li>' + T.icon('pause', 17) + '<span>Mazeretli gün ' + (s.allowExcuse ? 'işaretleyebilirsin' : 'kapalı') + '</span></li>' +
      '<li>' + T.icon('chat', 17) + '<span>' + (s.chatOpen ? 'Sohbet herkese açık' : 'Sohbet duyuru modunda') + '</span></li>' +
      '</ul></section>';
    html += '<section class="sec"><ul class="card set-list"><li><button type="button" class="set-btn danger" data-action="leaveGroup" data-gid="' + g.id + '">' + T.icon('logout', 18) +
      '<span><b>Gruptan ayrıl</b><small>Geçmişin korunur; tekrar katılırsan kaldığın yerden devam edersin.</small></span>' + T.icon('chev', 16) + '</button></li></ul></section>';
    return html;
  }

  T.Views.group = {
    hideTabs: true,
    /* Rota koruması: yetkisiz sekme / üyeliği bitmiş grup → doğru adrese yönlendir */
    guard: function (args) {
      var uid = Q.meId();
      var g = Q.group(args[0]);
      if (!g) return { to: '#/groups/mine', msg: 'Grup bulunamadı' };
      if (g.archived) return { to: '#/groups/mine', msg: 'Bu grup arşivlendi' };
      if (!Q.isMember(g.id, uid)) {
        var m = Q.memAny(g.id, uid);
        return { to: '#/groups/mine', msg: m && m.removed ? 'Bu gruptan çıkarıldın' : m ? 'Bu gruptan ayrıldın' : 'Bu grubun üyesi değilsin' };
      }
      var tabs = tabsFor(g, uid).map(function (t) { return t[0]; });
      if (tabs.indexOf(args[1]) < 0) return { to: '#/group/' + g.id + '/tasks' };
      return null;
    },
    cls: function (args) { return args[1] === 'chat' ? 'chat-mode' : ''; },
    render: function (args) {
      var g = Q.group(args[0]);
      var uid = Q.meId();
      if (!g || g.archived || !Q.isMember(g.id, uid)) {
        return V.subTop({ title: 'Grup', back: '#/groups' }) +
          UI.empty('groups', g && g.archived ? 'Bu grup arşivlendi' : 'Bu grubu göremiyorsun', g && !g.archived ? 'Bu grubun üyesi değilsin. Keşfet’ten istek gönderebilir ya da kodla katılabilirsin.' : 'Grup artık aktif değil.',
            '<a class="btn primary" href="#/groups">Gruplara dön</a>');
      }
      var tabs = tabsFor(g, uid).map(function (t) { return t[0]; });
      var tab = tabs.indexOf(args[1]) >= 0 ? args[1] : 'tasks';
      var body;
      if (tab === 'chat') body = chatTab(g, uid);
      else if (tab === 'report') body = T.Reports.periodBar() + T.Reports.group(g.id, uid);
      else if (tab === 'members') body = membersTab(g, uid);
      else if (tab === 'settings') body = settingsTab(g, uid);
      else if (tab === 'me') body = meTab(g, uid);
      else body = tasksTab(g, uid);
      return head(g, uid, tab) + '<div class="gbody gbody-' + tab + '">' + body + '</div>';
    },
    mount: function (root, args) {
      var g = Q.group(args[0]);
      if (!g) return;
      V.scrollStrip(root);
      /* Sekmeler taşıyorsa sağda solma maskesi; etkin sekme görünür olsun */
      var nav = T.$('.gtabs', root);
      if (nav && nav.scrollWidth > nav.clientWidth + 2) {
        nav.classList.add('overflow');
        var on = T.$('a.on', nav);
        if (on && on.offsetLeft + on.offsetWidth > nav.clientWidth - 30) nav.scrollLeft = nav.scrollWidth;
        var upd = function () { nav.classList.toggle('at-end', nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4); };
        nav.addEventListener('scroll', upd, { passive: true });
        upd();
      }
      if (args[1] === 'chat' && Q.isMember(g.id, Q.meId())) {
        /* Okundu işaretle (yeniden çizim tetiklemeden) */
        T.M.markRead(g.id, Q.meId());
        T.Store.save();
        var dot = T.$('.gtabs .tab-dot', root); if (dot) dot.remove();
        var list = T.$('#chatList', root);
        if (list) list.scrollTop = list.scrollHeight;
        var form = T.$('.composer', root);
        if (form && form.tagName === 'FORM') {
          var ta = T.$('textarea', form);
          var send = function () {
            var text = ta.value.trim();
            if (!text) { ta.focus(); return; }
            T.commit(function () { T.M.send(g.id, Q.meId(), text); });
            setTimeout(function () { var t2 = T.$('#chatInput'); if (t2) t2.focus(); }, 30);
          };
          form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
          ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
          ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 110) + 'px'; });
        }
      }
      /* Matris en güncel güne kaysın */
      T.$$('[data-scroll-end]', root).forEach(T.Charts.alignMatrix);
    }
  };
})(window.T);
