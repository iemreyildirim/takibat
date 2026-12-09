/* ==========================================================================
   Takibat prototip — store.js
   - Store: localStorage kalıcılığı, commit → yeniden çizim
   - Q:     sorgular + YETKİ KURALLARI (tek kaynak — tüm ekranlar buradan okur)
   - Stats: yüzde / seri / görev ve üye performansı hesapları
   - M:     durum değiştiren işlemler (mutations) + bildirim üretimi
   ========================================================================== */
(function (T) {
  'use strict';

  var KEY = 'takibat.proto.state';

  /* Kalıcı olmayan arayüz durumu */
  T.ui = {
    date: T.today(),     // Bugün / Görevler ekranında seçili gün
    period: '30',        // Rapor dönemi: '7' | '30' | '90' | 'month'
    heatMode: 'me',      // Grup raporunda ısı haritası: 'me' | 'group'
    rings: {},           // halka animasyonları için önceki değerler
    just: null,          // az önce işaretlenen görev (animasyon için)
    draft: null          // grup oluşturma formu taslağı
  };

  T.Store = {
    load: function () {
      var st = null;
      try {
        var raw = localStorage.getItem(KEY);
        if (raw) st = JSON.parse(raw);
        if (st && st.v !== T.SEED_VERSION) st = null;
      } catch (e) { st = null; }
      T.state = st || T.seedState();
      T.Store.save();
    },
    save: function () {
      try { localStorage.setItem(KEY, JSON.stringify(T.state)); } catch (e) { /* kota / gizli mod */ }
    },
    reset: function () {
      var keep = { theme: T.state.theme };
      T.state = T.seedState();
      T.state.welcomed = true;
      T.state.theme = keep.theme;
      T.ui.date = T.today();
      T.Store.save();
    }
  };

  /* Durumu değiştir, kaydet, ekranı yeniden çiz */
  T.commit = function (fn) {
    fn(T.state);
    T.Store.save();
    if (T.App) T.App.render();
  };

  /* ======================================================================
     Q — sorgular ve yetki kuralları
     ====================================================================== */
  var Q = T.Q = {};
  function S() { return T.state; }

  Q.meId = function () { return S().currentUserId; };
  Q.me = function () { return S().users[S().currentUserId]; };
  Q.user = function (id) { return S().users[id]; };
  Q.group = function (id) { return S().groups[id]; };
  Q.personalOf = function (uid) { return S().groups['p_' + uid]; };

  /* Üyelik kaydı (ayrılmış olsa bile). Ayrılma "yumuşaktır": satır silinmez,
     leftAt yazılır; geri dönüşte aynı satır yeniden etkinleşir ve aradaki
     günler gaps[] ile paydalardan çıkarılır. */
  Q.memAny = function (gid, uid) {
    var list = S().members;
    for (var i = 0; i < list.length; i++) if (list[i].groupId === gid && list[i].userId === uid) return list[i];
    return null;
  };
  /* Etkin üyelik (ayrılmamış) */
  Q.mem = function (gid, uid) {
    var m = Q.memAny(gid, uid);
    return m && !m.leftAt ? m : null;
  };
  /* Üye bu gün grupta mıydı? */
  Q.activeOn = function (m, dk) {
    if (!m || dk < m.joinedAt) return false;
    if (m.leftAt && dk > m.leftAt) return false; /* ayrılma günü dahil */
    return !(m.gaps || []).some(function (g) { return dk >= g.from && dk < g.to; });
  };
  Q.isMember = function (gid, uid) { return !!Q.mem(gid, uid); };
  Q.isAdmin = function (gid, uid) { var g = Q.group(gid); return !!g && g.adminId === uid; };

  /* Kullanıcının grupları: kişisel alan → yönetici olduğu → üye olduğu */
  Q.groupsOf = function (uid) {
    var out = S().members.filter(function (m) { return m.userId === uid && !m.leftAt; })
      .map(function (m) { return Q.group(m.groupId); })
      .filter(function (g) { return g && !g.archived; });
    return out.sort(function (a, b) {
      var ra = a.isPersonal ? 0 : (a.adminId === uid ? 1 : 2);
      var rb = b.isPersonal ? 0 : (b.adminId === uid ? 1 : 2);
      return ra - rb || a.name.localeCompare(b.name, 'tr');
    });
  };
  Q.sharedGroupsOf = function (uid) { return Q.groupsOf(uid).filter(function (g) { return !g.isPersonal; }); };

  /* Grubun etkin üyeleri: yönetici önce */
  Q.membersOf = function (gid, withLeft) {
    var g = Q.group(gid);
    return S().members.filter(function (m) { return m.groupId === gid && (withLeft || !m.leftAt); })
      .sort(function (a, b) {
        return (b.userId === g.adminId) - (a.userId === g.adminId) ||
          Q.persona(gid, a.userId).name.localeCompare(Q.persona(gid, b.userId).name, 'tr');
      });
  };

  /* Görevler */
  Q.allTasks = function (gid) {
    var t = S().tasks;
    return Object.keys(t).map(function (k) { return t[k]; })
      .filter(function (x) { return x.groupId === gid; })
      .sort(function (a, b) { return a.order - b.order; });
  };
  Q.activeTasks = function (gid) { return Q.allTasks(gid).filter(function (t) { return !t.archivedAt; }); };
  Q.archivedTasks = function (gid) { return Q.allTasks(gid).filter(function (t) { return !!t.archivedAt; }); };
  /* O gün geçerli olan görevler: oluşturulmuş, arşivlenmemiş, tekrar kuralına uyan */
  Q.tasksOn = function (gid, dk) {
    return Q.allTasks(gid).filter(function (t) {
      return t.createdAt <= dk && (!t.archivedAt || dk < t.archivedAt) && T.scheduledOn(t, dk);
    });
  };
  /* Üye o gün katılmış mıydı? */
  Q.applicable = function (gid, uid, dk) {
    if (!Q.activeOn(Q.memAny(gid, uid), dk)) return [];
    return Q.tasksOn(gid, dk);
  };

  Q.isDone = function (uid, tid, dk) { var c = S().checks[uid]; return !!(c && c[dk] && c[dk][tid]); };
  Q.note = function (uid, tid, dk) { var n = S().notes[uid]; return (n && n[dk] && n[dk][tid]) || ''; };
  Q.excuse = function (gid, uid, dk) {
    var e = S().excused[gid];
    return e && e[uid] && e[uid][dk] != null ? e[uid][dk] : null;
  };
  Q.isExcused = function (gid, uid, dk) { return Q.excuse(gid, uid, dk) !== null; };

  /* --- YETKİ: başkalarının durumunu görebilir mi? (yönetici her zaman) --- */
  Q.canSeeOthers = function (gid, uid) {
    var g = Q.group(gid);
    if (!g || g.isPersonal) return false;
    return g.adminId === uid || !!g.settings.membersSeeEachOther;
  };
  /* --- YETKİ: davet kodunu görebilir mi? --- */
  Q.canSeeCode = function (gid, uid) {
    var g = Q.group(gid);
    if (!g || g.isPersonal || !Q.isMember(gid, uid)) return false;
    return g.adminId === uid || !!g.settings.membersSeeCode;
  };
  /* --- YETKİ: sohbete yazabilir mi? (kapalıysa sadece yönetici = duyuru modu) --- */
  Q.canPost = function (gid, uid) {
    var g = Q.group(gid);
    if (!g || g.isPersonal || !Q.isMember(gid, uid)) return false;
    return g.adminId === uid || !!g.settings.chatOpen;
  };
  /* --- YETKİ: geçmişe dönük düzenleme penceresi --- */
  Q.lockText = function (g) {
    return g.isPersonal ? 'Bu gün kilitli — geçmiş düzenleme kapalı' : 'Bu gün kilitli — yönetici geçmiş düzenlemeyi kapattı';
  };
  Q.editWindow = function (gid, dk) {
    var g = Q.group(gid);
    var ago = T.diff(T.today(), dk);
    if (ago < 0) return { ok: false, reason: 'Gelecekteki günler işaretlenemez' };
    if (ago === 0) return { ok: true };
    var r = g.settings.retroEdit;
    if (r === 'all') return { ok: true };
    if (r === 'off' || ago > +r) return { ok: false, reason: Q.lockText(g) };
    return { ok: true };
  };
  Q.retroLabel = function (g) {
    var o = T.RETRO_OPTIONS.filter(function (x) { return x.v === g.settings.retroEdit; })[0];
    return o ? o.l : '';
  };

  /* --- Kimlik: gruba göre görünen ad (takma ad varsa gerçek ad ASLA gösterilmez) --- */
  /* TEK KAYNAK: bir kullanıcının bir grupta nasıl görüneceği.
     Takma adla katılmış (ya da katılıp ayrılmış) kişinin gerçek adı ASLA dönmez.
     Grup bağlamı olmayan yerlerde (kendi profilin vb.) gerçek ad kullanılır. */
  Q.persona = function (gid, uid, viewerId) {
    var u = Q.user(uid) || { name: 'Silinmiş kullanıcı', color: 'sand' };
    var m = gid ? Q.memAny(gid, uid) : null;
    var g = gid ? Q.group(gid) : null;
    var nick = !!(m && m.identity === 'nick');
    return {
      id: uid,
      name: nick ? m.nickname : u.name,
      nick: nick,
      color: u.color,
      isAdmin: !!(g && g.adminId === uid && m && !m.leftAt),
      left: !!(m && m.leftAt),
      isMe: uid === (viewerId || Q.meId())
    };
  };
  /* Mesajın gönderildiği andaki kimlik (anlık görüntü) */
  Q.msgPersona = function (msg, viewerId) {
    var p = Q.persona(msg.groupId, msg.userId, viewerId);
    if (msg.as) { p.name = msg.as.name; p.nick = !!msg.as.nick; }
    return p;
  };
  /* Kısa ad (podyum vb.): "Ahmet Y." — takma ad aynen */
  Q.shortName = function (p) {
    if (p.nick) return p.name;
    var parts = p.name.split(/\s+/);
    return parts.length > 1 ? parts[0] + ' ' + parts[parts.length - 1].charAt(0) + '.' : p.name;
  };
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
  T.uniq = uniq;
  /* Grupta bu takma ad kullanılıyor ya da daha önce BAŞKASI tarafından kullanılmış mı?
     (benzersizlik + rezervasyon: eski takma adlar sohbet geçmişinde göründüğü için
     başka bir üye tarafından alınamaz; kişi kendi eski takma adını yeniden kullanabilir) */
  Q.nickTaken = function (gid, nick, exceptUid) {
    var n = T.low(String(nick).trim());
    if (!n) return false;
    return S().members.some(function (m) {
      if (m.groupId !== gid || m.userId === exceptUid) return false;
      var shown = m.identity === 'nick' ? m.nickname : Q.user(m.userId).name; /* ayrılmışlar dahil */
      if (T.low(shown) === n) return true;
      return (m.aliases || []).some(function (a) { return T.low(a) === n; });
    }) || S().messages.some(function (msg) {
      return msg.groupId === gid && msg.userId !== exceptUid && msg.as && msg.as.nick && T.low(msg.as.name) === n;
    }) || S().requests.some(function (r) {
      return r.groupId === gid && r.status === 'pending' && r.userId !== exceptUid && r.identity === 'nick' && T.low(r.nickname) === n;
    });
  };

  /* Sohbet */
  Q.messages = function (gid) {
    return S().messages.filter(function (m) { return m.groupId === gid; }).sort(function (a, b) { return a.ts - b.ts; });
  };
  Q.unread = function (gid, uid) {
    var m = Q.mem(gid, uid);
    if (!m) return 0;
    return S().messages.filter(function (x) { return x.groupId === gid && x.userId !== uid && x.ts > (m.lastReadAt || 0); }).length;
  };
  Q.pinned = function (gid) {
    var g = Q.group(gid);
    if (!g || !g.pinnedMsgId) return null;
    return S().messages.filter(function (m) { return m.id === g.pinnedMsgId; })[0] || null;
  };

  /* Katılım istekleri */
  Q.pendingFor = function (gid) { return S().requests.filter(function (r) { return r.groupId === gid && r.status === 'pending'; }); };
  Q.myRequest = function (gid, uid) { return S().requests.filter(function (r) { return r.groupId === gid && r.userId === uid && r.status === 'pending'; })[0]; };
  Q.adminPending = function (uid) {
    return S().requests.filter(function (r) { var g = Q.group(r.groupId); return r.status === 'pending' && g && g.adminId === uid && !g.archived; });
  };

  /* Bildirimler */
  Q.notifs = function (uid) { return S().notifs.filter(function (n) { return n.uid === uid; }).sort(function (a, b) { return b.ts - a.ts; }); };
  Q.unreadNotifs = function (uid) { return Q.notifs(uid).filter(function (n) { return !n.read; }).length; };

  /* Keşfet: listelenebilir gruplar */
  Q.discoverable = function () {
    var g = S().groups;
    return Object.keys(g).map(function (k) { return g[k]; })
      .filter(function (x) { return !x.isPersonal && !x.archived && x.settings.discoverable; });
  };
  Q.byCode = function (code) {
    var c = T.up(String(code).replace(/\s+/g, ''));
    if (c && c.indexOf('TKB-') !== 0) c = 'TKB-' + c.replace(/^TKB/, '');
    var g = S().groups;
    return Object.keys(g).map(function (k) { return g[k]; }).filter(function (x) { return !x.isPersonal && !x.archived && x.code === c; })[0] || null;
  };

  /* ======================================================================
     Stats — tüm yüzdeler mazeretli günleri ve planlanmamış görevleri hariç tutar
     ====================================================================== */
  var St = T.Stats = {};

  /* Bir üyenin bir gruptaki günü */
  St.day = function (gid, uid, dk) {
    var tasks = Q.applicable(gid, uid, dk);
    if (!tasks.length) return { done: 0, total: 0 };
    if (Q.isExcused(gid, uid, dk)) return { done: 0, total: 0, excused: true };
    var done = 0;
    tasks.forEach(function (t) { if (Q.isDone(uid, t.id, dk)) done++; });
    return { done: done, total: tasks.length };
  };
  /* Kullanıcının tüm gruplarındaki günü (kişisel alan dahil) */
  St.dayAll = function (uid, dk) {
    var r = { done: 0, total: 0, excused: false }, any = false, exc = false;
    Q.groupsOf(uid).forEach(function (g) {
      var d = St.day(g.id, uid, dk);
      if (d.excused) exc = true;
      if (d.total) any = true;
      r.done += d.done; r.total += d.total;
    });
    r.excused = exc && !any;
    return r;
  };
  /* Grup geneli (anonim toplam) */
  St.dayGroup = function (gid, dk) {
    var r = { done: 0, total: 0 };
    S().members.forEach(function (m) {
      if (m.groupId !== gid) return;
      var d = St.day(gid, m.userId, dk);
      r.done += d.done; r.total += d.total;
    });
    return r;
  };

  St.series = function (fn, keys) {
    return keys.map(function (dk) {
      var d = fn(dk);
      return { dk: dk, done: d.done, total: d.total, excused: !!d.excused, pct: T.pct(d.done, d.total) };
    });
  };
  St.sum = function (series) {
    var done = 0, total = 0, perfect = 0, active = 0, excused = 0;
    series.forEach(function (d) {
      if (d.excused) excused++;
      if (!d.total) return;
      active++; done += d.done; total += d.total;
      if (d.done === d.total) perfect++;
    });
    return { done: done, total: total, pct: T.pct(done, total), perfect: perfect, active: active, excused: excused };
  };
  /* Seri: bugün tamamsa sayılır, değilse dünden geriye. Mazeretli/plansız gün seriyi bozmaz. */
  St.streak = function (fn) {
    var today = T.today();
    var cur = 0, d = fn(today);
    if (d.total && d.done === d.total) cur++;
    var k = T.addDays(today, -1);
    for (var i = 0; i < 140; i++) {
      d = fn(k);
      if (d.total && d.done === d.total) cur++;
      else if (!d.total) { /* nötr gün: mazeretli ya da plansız — seriyi bozmaz */ }
      else break;
      k = T.addDays(k, -1);
    }
    /* En iyi seri (son 120 gün) */
    var best = 0, run = 0;
    T.days(120).forEach(function (dk) {
      var x = fn(dk);
      if (x.total && x.done === x.total) { run++; best = Math.max(best, run); }
      else if (!x.total) { /* nötr gün */ }
      else run = 0;
    });
    return { current: cur, best: Math.max(best, cur) };
  };

  St.userStreak = function (gid, uid) {
    return St.streak(gid ? function (dk) { return St.day(gid, uid, dk); } : function (dk) { return St.dayAll(uid, dk); });
  };

  /* Görev performansı (grup geneli ya da belirli üyeler) */
  St.taskPerf = function (gid, keys, uids) {
    var tasks = Q.allTasks(gid);
    var ms = S().members.filter(function (m) { return m.groupId === gid && (!uids || uids.indexOf(m.userId) >= 0); });
    return tasks.map(function (t) {
      var done = 0, total = 0;
      keys.forEach(function (dk) {
        if (!(t.createdAt <= dk && (!t.archivedAt || dk < t.archivedAt) && T.scheduledOn(t, dk))) return;
        ms.forEach(function (m) {
          if (!Q.activeOn(m, dk) || Q.isExcused(gid, m.userId, dk)) return;
          total++;
          if (Q.isDone(m.userId, t.id, dk)) done++;
        });
      });
      return { task: t, done: done, total: total, pct: T.pct(done, total) };
    }).filter(function (x) { return x.total > 0; });
  };
  /* Üye sıralaması */
  St.memberPerf = function (gid, keys) {
    return Q.membersOf(gid, true).map(function (m) {
      var sm = St.sum(St.series(function (dk) { return St.day(gid, m.userId, dk); }, keys));
      return { uid: m.userId, pct: sm.pct, sum: sm, streak: St.userStreak(gid, m.userId).current };
    }).filter(function (x) { return x.pct !== null; })
      .sort(function (a, b) { return b.pct - a.pct || b.streak - a.streak; });
  };
  /* Tek görevde üyelerin istikrarı */
  St.taskMembers = function (gid, tid, keys) {
    return Q.membersOf(gid, true).map(function (m) {
      var p = St.taskPerf(gid, keys, [m.userId]).filter(function (x) { return x.task.id === tid; })[0];
      return { uid: m.userId, pct: p ? p.pct : null, done: p ? p.done : 0, total: p ? p.total : 0 };
    }).filter(function (x) { return x.pct !== null; }).sort(function (a, b) { return b.pct - a.pct; });
  };

  /* Rapor dönemi anahtarları */
  /* Rapor dönemi anahtarları: TAMAMLANMIŞ günler (dün ile biter). Bugün devam
     ettiği için yüzde, trend ve sıralamaya katılmaz. */
  St.periodKeys = function (p) {
    var y = T.addDays(T.today(), -1);
    if (p === 'month') {
      var n = T.parse(T.today()).getDate() - 1;
      return n > 0 ? T.days(n, y) : [T.today()];
    }
    return T.days(+p, y);
  };
  St.periodLabel = function (p) {
    return { '7': 'Son 7 gün', '30': 'Son 30 gün', '90': 'Son 90 gün', month: 'Bu ay' }[p];
  };

  /* Rozetler (Profil) — veriden hesaplanır */
  St.badges = function (uid) {
    var shared = Q.sharedGroupsOf(uid).length;
    var best = St.userStreak(null, uid).best;
    Q.groupsOf(uid).forEach(function (g) { best = Math.max(best, St.userStreak(g.id, uid).best); });
    /* Mükemmel hafta: Pzt–Paz tüm günler tam (nötr günler hariç, en az 5 aktif gün) */
    var perfectWeek = false;
    var start = T.addDays(T.today(), -T.wd(T.today()) - 7 * 12);
    for (var w = 0; w < 12 && !perfectWeek; w++) {
      var ok = true, active = 0;
      for (var d = 0; d < 7; d++) {
        var x = St.dayAll(uid, T.addDays(start, w * 7 + d));
        if (x.total) { active++; if (x.done !== x.total) { ok = false; break; } }
      }
      if (ok && active >= 5) perfectWeek = true;
    }
    return [
      { id: 'first', emoji: '🤝', name: 'İlk grup', desc: 'Bir gruba katıldın', got: shared > 0, prog: Math.min(shared, 1) + '/1' },
      { id: 's7', emoji: '🔥', name: '7 gün seri', desc: '7 gün üst üste tam gün', got: best >= 7, prog: Math.min(best, 7) + '/7' },
      { id: 's30', emoji: '🏆', name: '30 gün seri', desc: '30 gün üst üste tam gün', got: best >= 30, prog: Math.min(best, 30) + '/30' },
      { id: 'week', emoji: '✨', name: 'Mükemmel hafta', desc: 'Bir haftanın tüm günleri tam', got: perfectWeek, prog: perfectWeek ? '1/1' : '0/1' }
    ];
  };

  /* ======================================================================
     M — işlemler (mutations). Tüm yazma işlemleri buradan geçer.
     ====================================================================== */
  var M = T.M = {};

  function notify(uid, type, text, gid, extra) {
    if (!uid) return;
    S().notifs.push(Object.assign({ id: T.uid('n'), uid: uid, type: type, text: text, gid: gid || null, ts: Date.now(), read: false }, extra || {}));
  }
  M.notify = notify;
  function notifyMembers(gid, exceptUid, type, text) {
    Q.membersOf(gid).forEach(function (m) { if (m.userId !== exceptUid) notify(m.userId, type, text, gid); });
  }

  M.setDone = function (uid, tid, dk, val) {
    var c = S().checks[uid] = S().checks[uid] || {};
    c[dk] = c[dk] || {};
    if (val) c[dk][tid] = 1;
    else {
      delete c[dk][tid];
      if (S().notes[uid] && S().notes[uid][dk]) delete S().notes[uid][dk][tid];
    }
  };
  M.setNote = function (uid, tid, dk, text) {
    var n = S().notes[uid] = S().notes[uid] || {};
    n[dk] = n[dk] || {};
    if (text) n[dk][tid] = text; else delete n[dk][tid];
  };
  M.setExcuse = function (gid, uid, dk, note) {
    var e = S().excused[gid] = S().excused[gid] || {};
    e[uid] = e[uid] || {};
    if (note === null) delete e[uid][dk]; else e[uid][dk] = note;
  };

  M.saveTask = function (gid, data, tid) {
    var g = Q.group(gid);
    if (tid) { Object.assign(S().tasks[tid], data); return tid; }
    var max = 0;
    Object.keys(S().tasks).forEach(function (k) { max = Math.max(max, S().tasks[k].order); });
    var id = T.uid('t');
    S().tasks[id] = Object.assign({ id: id, groupId: gid, createdAt: T.today(), archivedAt: null, order: max + 1 }, data);
    if (!g.isPersonal) notifyMembers(gid, g.adminId, 'task', T.ek(g.name, 'e') + ' yeni görev eklendi: ' + data.title);
    return id;
  };
  /* Silme = arşivleme; geçmiş korunur */
  M.archiveTask = function (tid) { S().tasks[tid].archivedAt = T.today(); };

  M.createGroup = function (o) {
    var id = T.uid('g');
    var code;
    do { code = T.genCode(); } while (Q.byCode(code));
    S().groups[id] = {
      id: id, name: o.name, emoji: o.emoji, tint: o.tint, description: o.description, code: code,
      adminId: o.adminId, isPersonal: false, archived: false, pinnedMsgId: null, createdAt: T.today(),
      settings: Object.assign(T.defaultSettings(), o.settings || {})
    };
    S().members.push({ groupId: id, userId: o.adminId, identity: 'real', nickname: '', joinedAt: T.today(), lastReadAt: Date.now() });
    o.tasks.forEach(function (t, i) {
      var tid = T.uid('t');
      S().tasks[tid] = { id: tid, groupId: id, emoji: t.emoji, title: t.title, desc: t.desc || '', target: t.target || '', schedule: t.schedule || { type: 'daily', days: [] }, createdAt: T.today(), archivedAt: null, order: 1000 + i };
    });
    return id;
  };
  M.regenCode = function (gid) {
    var code;
    do { code = T.genCode(); } while (Q.byCode(code));
    Q.group(gid).code = code;
    return code;
  };

  /* Katıl ya da (daha önce ayrıldıysa) aynı üyeliği yeniden etkinleştir */
  M.activate = function (gid, uid, identity, nickname, lastReadAt) {
    var m = Q.memAny(gid, uid);
    if (m && !m.leftAt) return m;
    if (m) {
      var from = T.addDays(m.leftAt, 1); /* ayrılma günü sayıldı; ertesi günden dönüşe kadar boşluk */
      if (from < T.today()) m.gaps = (m.gaps || []).concat([{ from: from, to: T.today() }]);
      if (m.identity === 'nick' && m.nickname) m.aliases = uniq((m.aliases || []).concat([m.nickname]));
      m.leftAt = null; m.removed = false;
      m.identity = identity; m.nickname = identity === 'nick' ? nickname : '';
      if (identity === 'nick' && nickname) m.aliases = uniq((m.aliases || []).concat([nickname]));
      m.lastReadAt = lastReadAt;
      return m;
    }
    m = { groupId: gid, userId: uid, identity: identity, nickname: identity === 'nick' ? nickname : '', joinedAt: T.today(), lastReadAt: lastReadAt, leftAt: null, gaps: [], aliases: identity === 'nick' && nickname ? [nickname] : [] };
    S().members.push(m);
    return m;
  };
  M.join = function (gid, uid, identity, nickname) {
    if (Q.isMember(gid, uid)) return;
    M.activate(gid, uid, identity, nickname, Date.now());
    S().requests.forEach(function (r) { if (r.groupId === gid && r.userId === uid && r.status === 'pending') r.status = 'accepted'; });
    var g = Q.group(gid);
    notify(g.adminId, 'join', Q.persona(gid, uid).name + ' ' + T.ek(g.name, 'e') + ' katıldı.', gid);
  };
  M.request = function (gid, uid, message, identity, nickname) {
    var r = { id: T.uid('r'), groupId: gid, userId: uid, message: message, identity: identity, nickname: identity === 'nick' ? nickname : '', ts: Date.now(), status: 'pending' };
    S().requests.push(r);
    var g = Q.group(gid);
    var shown = identity === 'nick' ? nickname : Q.user(uid).name;
    notify(g.adminId, 'request', shown + ', ' + T.ek(g.name, 'e') + ' katılmak istiyor.', gid, { reqId: r.id });
    return r;
  };
  M.answerRequest = function (rid, accept) {
    var r = S().requests.filter(function (x) { return x.id === rid; })[0];
    if (!r || r.status !== 'pending') return null;
    var g = Q.group(r.groupId);
    if (accept) {
      r.status = 'accepted';
      if (!Q.isMember(r.groupId, r.userId)) M.activate(r.groupId, r.userId, r.identity, r.nickname, 0);
      notify(r.userId, 'accepted', T.ek(g.name, 'e') + ' katılım isteğin kabul edildi. Hoş geldin!', g.id);
    } else {
      r.status = 'rejected';
      notify(r.userId, 'rejected', g.name + ' yöneticisi katılım isteğini şimdilik onaylamadı.', g.id);
    }
    /* İlgili bildirimi okundu yap */
    S().notifs.forEach(function (n) { if (n.reqId === rid) n.read = true; });
    return r;
  };
  M.setIdentity = function (gid, uid, identity, nickname) {
    var m = Q.mem(gid, uid);
    if (m.identity === 'nick' && m.nickname) m.aliases = uniq((m.aliases || []).concat([m.nickname]));
    if (identity === 'nick' && nickname) m.aliases = uniq((m.aliases || []).concat([nickname]));
    m.identity = identity;
    m.nickname = identity === 'nick' ? nickname : '';
  };
  /* Yumuşak ayrılma: geçmiş korunur, bugünden itibaren paydalara girmez */
  M.leave = function (gid, uid, removed) {
    var m = Q.mem(gid, uid);
    if (!m) return;
    m.leftAt = T.today();
    m.removed = !!removed;
    S().requests.forEach(function (r) { if (r.groupId === gid && r.userId === uid && r.status === 'pending') r.status = 'cancelled'; });
  };
  M.removeMember = function (gid, uid) {
    var g = Q.group(gid);
    M.leave(gid, uid, true);
    notify(uid, 'removed', g.name + ' yöneticisi seni gruptan çıkardı.', null);
  };
  M.transferAdmin = function (gid, toUid) {
    var g = Q.group(gid);
    var from = g.adminId;
    g.adminId = toUid;
    notify(toUid, 'admin', g.name + ' grubunun yöneticiliği sana devredildi 👑', gid);
    /* Bekleyen katılım istekleri yeni yöneticiye bildirilir */
    Q.pendingFor(gid).forEach(function (r) {
      var shown = r.identity === 'nick' ? r.nickname : Q.user(r.userId).name;
      notify(toUid, 'request', shown + ', ' + T.ek(g.name, 'e') + ' katılmak istiyor.', gid, { reqId: r.id });
    });
    notifyMembers(gid, toUid, 'admin', g.name + ' · yeni yönetici: ' + Q.persona(gid, toUid).name + ' 👑');
    return from;
  };
  M.archiveGroup = function (gid) {
    var g = Q.group(gid);
    notifyMembers(gid, g.adminId, 'archived', g.name + ' yöneticisi tarafından arşivlendi. Geçmişin raporlarında kalır.');
    g.archived = true;
  };

  M.send = function (gid, uid, text) {
    var p = Q.persona(gid, uid);
    var m = { id: T.uid('m'), groupId: gid, userId: uid, text: text, ts: Date.now(), as: { name: p.name, nick: p.nick } };
    S().messages.push(m);
    var mm = Q.mem(gid, uid);
    if (mm) mm.lastReadAt = m.ts;
    return m;
  };
  M.deleteMsg = function (id) {
    var msg = S().messages.filter(function (m) { return m.id === id; })[0];
    if (!msg) return;
    var g = Q.group(msg.groupId);
    if (g.pinnedMsgId === id) g.pinnedMsgId = null;
    S().messages = S().messages.filter(function (m) { return m.id !== id; });
  };
  M.pin = function (gid, id) {
    var g = Q.group(gid);
    g.pinnedMsgId = id;
    if (id) notifyMembers(gid, g.adminId, 'announce', T.ek(g.name, 'de') + ' yeni duyuru sabitlendi.');
  };
  M.markRead = function (gid, uid) {
    var m = Q.mem(gid, uid);
    if (m) m.lastReadAt = Date.now();
  };

  M.createUser = function (o) {
    var id = T.uid('u');
    S().users[id] = { id: id, name: o.name, nickname: o.nickname || '', color: o.color, createdAt: T.today(), prefs: { reminder: false, reminderTime: '21:00', notif: true } };
    S().groups['p_' + id] = {
      id: 'p_' + id, name: 'Kişisel alan', emoji: '🌿', tint: 'sand', description: '', code: '', adminId: id,
      isPersonal: true, archived: false, pinnedMsgId: null, createdAt: T.today(),
      settings: Object.assign(T.defaultSettings(), { membersSeeEachOther: false, retroEdit: 'all', discoverable: false, chatOpen: false })
    };
    S().members.push({ groupId: 'p_' + id, userId: id, identity: 'real', nickname: '', joinedAt: T.today(), lastReadAt: Date.now() });
    (o.tasks || []).forEach(function (t, i) {
      var tid = T.uid('t');
      S().tasks[tid] = { id: tid, groupId: 'p_' + id, emoji: t.emoji, title: t.title, desc: '', target: '', schedule: { type: 'daily', days: [] }, createdAt: T.today(), archivedAt: null, order: 2000 + i };
    });
    S().notifs.push({ id: T.uid('n'), uid: id, type: 'welcome', text: 'Takibat’a hoş geldin! Kişisel alanın hazır. Bir gruba katılmak için “Gruplar → Kodla katıl”ı dene.', gid: null, ts: Date.now(), read: false });
    S().currentUserId = id;
    return id;
  };
})(window.T);
