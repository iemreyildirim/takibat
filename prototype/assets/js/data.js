/* ==========================================================================
   Takibat prototip — data.js
   Deterministik demo verisi (seed). Tarihler "bugün"e göre görelidir:
   son ~90 günün geçmişi gerçekçi örüntülerle üretilir (istikrarlı / zayıf
   üyeler, zor görevler, hafta sonu düşüşü, zorunlu seriler, mazeretli günler).

   VERİ MODELİ (gerçek uygulamaya yol gösterir):
   state = {
     v, welcomed, theme, currentUserId,
     users:    { [uid]: { id, name, nickname, color, createdAt, prefs } },
     groups:   { [gid]: { id, name, emoji, tint, description, code, adminId,
                          isPersonal, archived, pinnedMsgId, createdAt,
                          settings: { membersSeeEachOther, retroEdit, discoverable,
                                      membersSeeCode, allowExcuse, chatOpen } } },
     members:  [ { groupId, userId, identity:'real'|'nick', nickname, joinedAt, lastReadAt } ],
     tasks:    { [tid]: { id, groupId, title, desc, emoji, target,
                          schedule:{ type:'daily'|'weekdays'|'custom', days:[0..6] },
                          createdAt, archivedAt, order } },
     checks:   { [uid]: { [dateKey]: { [tid]: 1 } } },
     notes:    { [uid]: { [dateKey]: { [tid]: 'not' } } },
     excused:  { [gid]: { [uid]: { [dateKey]: 'mazeret notu' } } },
     messages: [ { id, groupId, userId, text, ts } ],
     requests: [ { id, groupId, userId, message, identity, nickname, ts, status } ],
     notifs:   [ { id, uid, type, text, gid, ts, read, reqId } ]
   }
   ========================================================================== */
(function (T) {
  'use strict';

  T.SEED_VERSION = 5;

  /* Grup / avatar renk tonları: base (çizgi/seri), soft (zemin), deep (metin) */
  T.TINTS = {
    sage:    { base: '#7FA57A', soft: '#E3ECDD', deep: '#36573A', label: 'Adaçayı' },
    sky:     { base: '#7F9CC2', soft: '#E0E8F3', deep: '#334E72', label: 'Gök' },
    apricot: { base: '#E39A63', soft: '#FBE7D6', deep: '#86451A', label: 'Kayısı' },
    lilac:   { base: '#A48BCB', soft: '#ECE4F6', deep: '#563F7A', label: 'Leylak' },
    rose:    { base: '#D4848D', soft: '#F8E2E4', deep: '#7D343D', label: 'Gül' },
    sand:    { base: '#C4A56F', soft: '#F2EADA', deep: '#69501F', label: 'Kum' }
  };
  T.TINT_KEYS = ['sage', 'sky', 'apricot', 'lilac', 'rose', 'sand'];

  T.TASK_EMOJIS = ['✅', '📚', '🏃', '💧', '🧘', '✍️', '🌅', '💪', '🥗', '💻', '🧠', '🎯', '🚶', '😴', '🙏', '🎨', '🎵', '🌱', '☕', '🍎', '🦷', '📖', '🧹', '💊', '🇬🇧', '📝', '🚭', '🌙'];
  T.GROUP_EMOJIS = ['🌅', '📚', '💪', '💻', '🚶', '🧘', '🙏', '🎯', '🌱', '🎨', '🏠', '👨‍👩‍👧', '🕌', '📖', '🎵', '⚽'];

  T.RETRO_OPTIONS = [
    { v: 'off', l: 'Kapalı' },
    { v: '1', l: 'Son 1 gün' },
    { v: '3', l: 'Son 3 gün' },
    { v: '7', l: 'Son 7 gün' },
    { v: 'all', l: 'Sınırsız' }
  ];

  T.defaultSettings = function () {
    return {
      membersSeeEachOther: true,
      retroEdit: '3',
      discoverable: true,
      membersSeeCode: false,
      allowExcuse: true,
      chatOpen: true
    };
  };

  /* Görev bu gün için planlı mı? (Tekrar kuralı) */
  T.scheduledOn = function (task, dk) {
    var s = task.schedule || { type: 'daily' };
    var w = T.wd(dk);
    if (s.type === 'weekdays') return w < 5;
    if (s.type === 'custom') return (s.days || []).indexOf(w) >= 0;
    return true;
  };
  T.scheduleLabel = function (s) {
    s = s || { type: 'daily' };
    if (s.type === 'weekdays') return 'Hafta içi';
    if (s.type === 'custom') {
      var d = (s.days || []).slice().sort();
      if (!d.length) return 'Gün seçilmedi';
      return d.map(function (i) { return T.WD_SHORT[i]; }).join(' · ');
    }
    return 'Her gün';
  };

  T.seedState = function () {
    var rnd = T.rng(20261209);
    var today = T.today();
    var ago = function (n) { return T.addDays(today, -n); };
    var now = Date.now();

    var s = {
      v: T.SEED_VERSION, welcomed: false, theme: 'light', currentUserId: 'u_ahmet',
      users: {}, groups: {}, members: [], tasks: {}, checks: {}, notes: {}, excused: {},
      messages: [], requests: [], notifs: []
    };

    /* ---------------- Kullanıcılar ----------------
       c: genel istikrar (0-1), trend: dönem boyunca değişim, streak: zorunlu güncel seri */
    var U = [
      { id: 'u_ahmet', name: 'Ahmet Yılmaz', nickname: '', color: 'sage', c: 0.84, trend: 0.04, streak: 12 },
      { id: 'u_zeynep', name: 'Zeynep Kaya', nickname: 'Gece Kuşu', color: 'lilac', c: 0.92, trend: 0, streak: 34 },
      { id: 'u_elif', name: 'Elif Demir', nickname: '', color: 'rose', c: 0.88, trend: 0, streak: 9 },
      { id: 'u_mehmet', name: 'Mehmet Öztürk', nickname: '', color: 'sky', c: 0.66, trend: -0.06, streak: 4 },
      { id: 'u_ayse', name: 'Ayşe Çelik', nickname: '', color: 'apricot', c: 0.78, trend: 0.02, streak: 6 },
      { id: 'u_burak', name: 'Burak Şahin', nickname: 'Kod Baykuşu', color: 'sand', c: 0.42, trend: -0.05, streak: 0 },
      { id: 'u_selin', name: 'Selin Arslan', nickname: '', color: 'sage', c: 0.62, trend: 0.25, streak: 15 },
      { id: 'u_can', name: 'Can Koç', nickname: '', color: 'sky', c: 0.6, trend: 0.05, streak: 3 }
    ];
    U.forEach(function (u) {
      s.users[u.id] = {
        id: u.id, name: u.name, nickname: u.nickname, color: u.color, createdAt: ago(140),
        prefs: { reminder: u.id === 'u_ahmet', reminderTime: '21:00', notif: true }
      };
    });

    /* ---------------- Gruplar ---------------- */
    function group(id, o) {
      var g = {
        id: id, name: o.name, emoji: o.emoji, tint: o.tint, description: o.description || '',
        code: T.genCode(rnd), adminId: o.adminId, isPersonal: !!o.isPersonal, archived: false,
        pinnedMsgId: null, createdAt: o.createdAt || ago(130),
        settings: Object.assign(T.defaultSettings(), o.settings || {})
      };
      s.groups[id] = g;
      return g;
    }
    group('g_sabah', {
      name: 'Sabah Rutini Kulübü', emoji: '🌅', tint: 'apricot', adminId: 'u_ahmet',
      description: 'Güne erken ve sakin başlamak isteyenler için. Erken kalk, biraz yürü, su iç ve günlüğüne iki satır yaz.',
      settings: { membersSeeEachOther: true, retroEdit: '3', membersSeeCode: true }
    });
    group('g_kitap', {
      name: 'Kitap Okuma Halkası', emoji: '📚', tint: 'lilac', adminId: 'u_elif',
      description: 'Her gün 20 sayfa. Okuduklarımızdan not alıp haftada bir sohbet ediyoruz. Karşılaştırma yok, sadece süreklilik.',
      settings: { membersSeeEachOther: false, retroEdit: '1' }
    });
    group('g_ofis', {
      name: 'Ofis Fit Ekibi', emoji: '💪', tint: 'sky', adminId: 'u_mehmet',
      description: 'Masa başında çalışanlar için hareket ve beslenme hedefleri. Hafta içi adım, esneme ve şekersiz gün.',
      settings: { membersSeeEachOther: true, retroEdit: 'off', allowExcuse: false }
    });
    group('g_yazilim', {
      name: 'Yazılım Öğrenme Grubu', emoji: '💻', tint: 'sage', adminId: 'u_ahmet',
      description: 'Her gün bir saat kod, haftada üç algoritma sorusu. Takıldığın yerde sohbette sor.',
      settings: { membersSeeEachOther: true, retroEdit: '7' }
    });
    group('g_aksam', {
      name: 'Akşam Yürüyüşü', emoji: '🚶', tint: 'rose', adminId: 'u_selin',
      description: 'Akşam yemeğinden sonra 30 dakika yürüyüş ve ekransız bir saat. Sakin, baskısız bir grup.',
      settings: { membersSeeEachOther: true, retroEdit: '3' }, createdAt: ago(80)
    });
    /* Keşfet'te listelenmeyen (gizli) grup — sadece kodla katılım */
    group('g_aile', {
      name: 'Yılmaz Ailesi', emoji: '🏠', tint: 'sand', adminId: 'u_ahmet',
      description: 'Ailece ekransız akşam ve birlikte kahvaltı hedefi.',
      settings: { discoverable: false, retroEdit: 'all' }, createdAt: ago(60)
    });
    /* Kişisel alan: her kullanıcı için tek kişilik grup */
    U.forEach(function (u) {
      group('p_' + u.id, {
        name: 'Kişisel alan', emoji: '🌿', tint: 'sand', adminId: u.id, isPersonal: true,
        settings: { membersSeeEachOther: false, retroEdit: 'all', discoverable: false, allowExcuse: true, chatOpen: false }
      });
    });

    /* ---------------- Üyelikler ---------------- */
    function member(gid, uid, o) {
      o = o || {};
      s.members.push({
        groupId: gid, userId: uid, identity: o.nick ? 'nick' : 'real', nickname: o.nick || '',
        joinedAt: o.joinedAt || ago(o.days || 125), lastReadAt: now - 3600e3 * 2,
        leftAt: null, gaps: [], aliases: o.nick ? [o.nick] : []
      });
    }
    U.forEach(function (u) { member('p_' + u.id, u.id, { days: 135 }); });
    member('g_sabah', 'u_ahmet'); member('g_sabah', 'u_zeynep', { nick: 'Gece Kuşu' });
    member('g_sabah', 'u_elif'); member('g_sabah', 'u_ayse'); member('g_sabah', 'u_selin', { days: 100 });
    member('g_kitap', 'u_elif'); member('g_kitap', 'u_ahmet'); member('g_kitap', 'u_zeynep', { nick: 'Gece Kuşu' });
    member('g_kitap', 'u_ayse'); member('g_kitap', 'u_can', { days: 20 });
    member('g_ofis', 'u_mehmet'); member('g_ofis', 'u_elif'); member('g_ofis', 'u_ayse'); member('g_ofis', 'u_burak');
    member('g_yazilim', 'u_ahmet'); member('g_yazilim', 'u_mehmet'); member('g_yazilim', 'u_burak', { nick: 'Kod Baykuşu' });
    member('g_yazilim', 'u_selin', { days: 45 });
    member('g_aksam', 'u_selin', { days: 80 }); member('g_aksam', 'u_ayse', { days: 75 }); member('g_aksam', 'u_can', { days: 50 });
    member('g_aile', 'u_ahmet', { days: 60 });

    /* ---------------- Görevler ---------------- */
    var DIFF = {}; // görev zorluğu (yalnızca seed için)
    var order = 0;
    function task(gid, emoji, title, o) {
      o = o || {};
      var id = 't' + (++order);
      s.tasks[id] = {
        id: id, groupId: gid, emoji: emoji, title: title, desc: o.desc || '', target: o.target || '',
        schedule: o.schedule || { type: 'daily', days: [] },
        createdAt: o.createdAt || ago(130), archivedAt: o.archivedAt || null, order: order
      };
      DIFF[id] = o.diff == null ? 0.9 : o.diff;
      return id;
    }
    var WEEKDAYS = { type: 'weekdays', days: [] };
    task('g_sabah', '🌅', 'Erken kalk', { target: '06:30', desc: 'Alarmı ertelemeden kalk.', diff: 0.62 });
    task('g_sabah', '🚶', '10 dk yürüyüş', { target: '10 dakika', diff: 0.88 });
    task('g_sabah', '💧', '2 bardak su', { desc: 'Kahvaltıdan önce.', diff: 0.98 });
    task('g_sabah', '✍️', 'Günlük yaz', { target: '3 satır', desc: 'Bugün için bir niyet, bir şükür.', diff: 0.72 });
    task('g_kitap', '📖', '20 sayfa oku', { target: '20 sayfa', diff: 0.9 });
    task('g_kitap', '📝', 'Okuduğundan not al', { schedule: { type: 'custom', days: [1, 3, 5] }, createdAt: ago(40), diff: 0.68, desc: 'Salı, Perşembe ve Cumartesi.' });
    task('g_ofis', '👣', '10.000 adım', { schedule: WEEKDAYS, target: '10.000', diff: 0.72 });
    task('g_ofis', '🍎', 'Şekersiz gün', { diff: 0.6 });
    task('g_ofis', '🧘', '5 dk esneme', { schedule: WEEKDAYS, target: '5 dakika', diff: 0.95 });
    task('g_ofis', '🪜', 'Merdiven kullan', { schedule: WEEKDAYS, archivedAt: ago(30), diff: 0.7 });
    task('g_yazilim', '💻', '1 saat kodla', { target: '60 dakika', diff: 0.86 });
    task('g_yazilim', '🧠', '1 LeetCode sorusu', { schedule: { type: 'custom', days: [0, 2, 4] }, diff: 0.55, desc: 'Pazartesi, Çarşamba, Cuma.' });
    task('g_aksam', '🚶', '30 dk yürüyüş', { target: '30 dakika', diff: 0.84, createdAt: ago(80) });
    task('g_aksam', '📵', 'Ekransız 1 saat', { diff: 0.58, createdAt: ago(80) });
    task('g_aile', '🍳', 'Birlikte kahvaltı', { diff: 0.8, createdAt: ago(60), schedule: { type: 'custom', days: [5, 6] } });
    task('g_aile', '📵', 'Ekransız akşam', { diff: 0.7, createdAt: ago(60) });
    /* Kişisel görevler */
    var PERSONAL = {
      u_ahmet: [['🧘', '10 dk meditasyon', 0.8], ['🇬🇧', 'İngilizce 10 kelime', 0.75]],
      u_zeynep: [['🌙', 'Gece 23:30’da yat', 0.7], ['🗓️', 'Yarını planla', 0.9]],
      u_elif: [['🦷', 'Diş ipi', 0.85], ['🙏', 'Şükür listesi', 0.8]],
      u_mehmet: [['🚭', 'Sigarasız gün', 0.6], ['💊', 'Vitamin', 0.95]],
      u_ayse: [['🎨', '15 dk çizim', 0.6], ['🥗', 'Sebze ağırlıklı öğün', 0.8]],
      u_burak: [['😴', '7 saat uyku', 0.5], ['🎵', 'Gitar pratiği', 0.4]],
      u_selin: [['☕', 'Kahveyi 2 ile sınırla', 0.75], ['📖', 'Yatmadan 10 sayfa', 0.7]],
      u_can: [['🏃', 'Şınav 3x10', 0.6], ['💧', '2 litre su', 0.8]]
    };
    Object.keys(PERSONAL).forEach(function (uid) {
      PERSONAL[uid].forEach(function (p) { task('p_' + uid, p[0], p[1], { diff: p[2], createdAt: ago(130) }); });
    });

    /* ---------------- Mazeretli günler ---------------- */
    function excuse(gid, uid, n, note) {
      s.excused[gid] = s.excused[gid] || {};
      s.excused[gid][uid] = s.excused[gid][uid] || {};
      s.excused[gid][uid][ago(n)] = note;
    }
    excuse('g_sabah', 'u_ayse', 18, 'Seyahatteydim');
    excuse('g_sabah', 'u_ayse', 17, 'Seyahatteydim');
    excuse('g_yazilim', 'u_mehmet', 25, 'Hastaydım');
    excuse('g_kitap', 'u_ahmet', 40, 'Bayram ziyareti');
    excuse('g_sabah', 'u_selin', 52, 'Nöbet');

    /* ---------------- Geçmiş işaretlemeleri ---------------- */
    var userMembs = {};
    s.members.forEach(function (m) { (userMembs[m.userId] = userMembs[m.userId] || []).push(m); });
    var tasksByGroup = {};
    Object.keys(s.tasks).forEach(function (id) { var t = s.tasks[id]; (tasksByGroup[t.groupId] = tasksByGroup[t.groupId] || []).push(t); });
    function applicable(gid, dk) {
      return (tasksByGroup[gid] || []).filter(function (t) {
        return t.createdAt <= dk && (!t.archivedAt || dk < t.archivedAt) && T.scheduledOn(t, dk);
      });
    }
    function isExcused(gid, uid, dk) { return !!(s.excused[gid] && s.excused[gid][uid] && s.excused[gid][uid][dk]); }

    var H = 95;
    U.forEach(function (u) {
      s.checks[u.id] = {};
      for (var n = H; n >= 0; n--) {
        var dk = ago(n);
        var progress = 1 - n / H; // 0 → 1 (eskiden bugüne)
        var c = T.clamp(u.c + u.trend * (progress - 0.5) * 2, 0.15, 0.98);
        if (T.isWeekend(dk)) c *= 0.82;
        var forced = n >= 1 && n <= u.streak;                 // zorunlu seri günleri
        var r = rnd();
        var mood = forced ? 'perfect' : (r < c * 0.72 ? 'perfect' : (r < c ? 'good' : 'bad'));
        if (!forced && n === u.streak + 1) mood = 'bad';      // seriyi başlatan "kırık" gün
        var dayChecks = {};
        (userMembs[u.id] || []).forEach(function (m) {
          if (dk < m.joinedAt || isExcused(m.groupId, u.id, dk)) return;
          applicable(m.groupId, dk).forEach(function (t) {
            var d = DIFF[t.id];
            var p;
            if (n === 0) p = 0.35 * d;                         // bugün: kısmen yapılmış
            else if (mood === 'perfect') p = 1;
            else if (mood === 'good') p = 0.45 + 0.5 * d;
            else p = 0.12 + 0.3 * d;
            if (rnd() < p) dayChecks[t.id] = 1;
          });
        });
        /* "bozuk gün" garantisi: en az bir görev eksik olsun */
        if (mood === 'bad' && n > 0) {
          var keys = Object.keys(dayChecks);
          if (keys.length && rnd() < 0.7) delete dayChecks[keys[0]];
        }
        if (Object.keys(dayChecks).length) s.checks[u.id][dk] = dayChecks;
      }
      /* Bugün herkesin en az bir görevi kalsın (tamamlama kutlaması görülebilsin) */
      var td = s.checks[u.id][today];
      if (td) {
        var all = [];
        (userMembs[u.id] || []).forEach(function (m) { applicable(m.groupId, today).forEach(function (t) { all.push(t.id); }); });
        if (all.length && all.every(function (id) { return td[id]; })) delete td[all[0]];
      }
    });

    /* Tamamlama notları */
    function note(uid, n, tid, text) {
      var dk = ago(n);
      if (!(s.checks[uid][dk] && s.checks[uid][dk][tid])) { s.checks[uid][dk] = s.checks[uid][dk] || {}; s.checks[uid][dk][tid] = 1; }
      s.notes[uid] = s.notes[uid] || {};
      s.notes[uid][dk] = s.notes[uid][dk] || {};
      s.notes[uid][dk][tid] = text;
    }
    note('u_ayse', 1, 't5', '45 sayfa okudum, bitirmeme az kaldı');
    note('u_elif', 2, 't5', 'Sabahları Kürk Mantolu Madonna');
    note('u_zeynep', 1, 't1', '06:20 — alarmdan önce!');
    note('u_ahmet', 1, 't11', 'React hook’ları çalıştım');
    note('u_ahmet', 2, 't2', 'Sahilde 25 dk');
    note('u_selin', 3, 't11', 'İlk API’mi yazdım 🎉');

    /* ---------------- Sohbet ---------------- */
    var mid = 0;
    function msg(gid, n, hhmm, uid, text) {
      var d = T.parse(ago(n));
      var p = hhmm.split(':');
      d.setHours(+p[0], +p[1], 0, 0);
      var ts = Math.min(d.getTime(), now - (60 - mid) * 60000);
      /* Gönderen kimliğinin anlık görüntüsü: üye sonradan ayrılsa da takma ad korunur */
      var mm = s.members.filter(function (x) { return x.groupId === gid && x.userId === uid; })[0];
      var nick = !!(mm && mm.identity === 'nick');
      var m = { id: 'm' + (++mid), groupId: gid, userId: uid, text: text, ts: ts, as: { name: nick ? mm.nickname : s.users[uid].name, nick: nick } };
      s.messages.push(m);
      return m;
    }
    msg('g_sabah', 4, '06:41', 'u_ahmet', 'Günaydın ekip! ☀️ Bu hafta erken kalkma hedefini hep birlikte tutturalım.');
    msg('g_sabah', 4, '06:58', 'u_ayse', 'Günaydın! 06:25’te kalktım, yürüyüş de tamam 🚶‍♀️');
    msg('g_sabah', 4, '07:12', 'u_zeynep', 'Ben biraz zorlandım ama su ve günlük tamam.');
    msg('g_sabah', 3, '06:35', 'u_selin', 'Yağmur vardı, yürüyüşü evde yaptım 😄 sayılır mı?');
    msg('g_sabah', 3, '06:44', 'u_ahmet', 'Sayılır tabii, önemli olan hareket etmek 👍');
    var pin = msg('g_sabah', 2, '20:05', 'u_ahmet', '📌 Hatırlatma: Geçmişe dönük işaretleme son 3 gün açık. Unuttuğunuz günleri tamamlayabilirsiniz.');
    s.groups.g_sabah.pinnedMsgId = pin.id;
    msg('g_sabah', 1, '21:15', 'u_elif', 'Akşam günlüğe yazmayı unutmayın, bugün herkes çok iyiydi.');
    msg('g_sabah', 0, '06:50', 'u_ahmet', 'Dün 5 kişiden 4’ü erken kalkmış, harika gidiyoruz!');
    msg('g_sabah', 0, '07:05', 'u_zeynep', 'Gece Kuşu için 06:30 büyük başarı 😅');

    msg('g_kitap', 5, '22:10', 'u_elif', 'Bu ay herkes kendi kitabını seçiyor. Cumartesi kısa bir değerlendirme yapalım mı?');
    msg('g_kitap', 5, '22:31', 'u_ayse', 'Olur! Ben Sait Faik okuyorum.');
    msg('g_kitap', 3, '23:02', 'u_zeynep', 'Gece okumaları en verimlisi 🌙 Bugün 35 sayfa oldu.');
    msg('g_kitap', 2, '19:20', 'u_can', 'Merhaba, yeni katıldım. Not alma görevini nasıl yapıyorsunuz?');
    msg('g_kitap', 2, '19:41', 'u_elif', 'Hoş geldin Can! Telefonda kısa bir not yeterli, görevin yanındaki “Not ekle” ile de yazabilirsin.');
    var pinK = msg('g_kitap', 1, '09:00', 'u_elif', 'Duyuru: Cumartesi 20:00’de çevrim içi kitap sohbeti var 📚');
    s.groups.g_kitap.pinnedMsgId = pinK.id;
    msg('g_kitap', 0, '08:12', 'u_ahmet', 'Sabah metrosunda 20 sayfa bitti ✅');

    msg('g_ofis', 3, '12:30', 'u_mehmet', 'Öğle arası merdiven yarışı? 😄');
    msg('g_ofis', 3, '12:34', 'u_burak', 'Bugün toplantılar yüzünden 4.000 adımdayım…');
    msg('g_ofis', 2, '15:10', 'u_elif', 'Şekersiz gün zor ama kuru meyve iyi geliyor.');
    msg('g_ofis', 1, '17:45', 'u_ayse', '10.000 adım tamam! 🎉');
    msg('g_ofis', 0, '10:02', 'u_mehmet', 'Bu hafta esneme oranımız %90’ın üstünde, tebrikler.');

    msg('g_yazilim', 3, '21:40', 'u_burak', 'Binary search sorusunda takıldım, ipucu olan var mı?');
    msg('g_yazilim', 3, '21:52', 'u_ahmet', 'Sınırları [lo, hi) olarak düşün, hi = mid yaparsın 😉');
    msg('g_yazilim', 2, '22:15', 'u_selin', 'İlk REST API’mi yazdım, çalışıyor!');
    msg('g_yazilim', 1, '20:30', 'u_mehmet', 'Bu akşam 1 saat TypeScript çalışacağım.');
    msg('g_yazilim', 0, '09:15', 'u_ahmet', 'Bugün Çarşamba — LeetCode günü, unutmayın 💻');

    msg('g_aksam', 2, '20:40', 'u_selin', 'Bu akşam sahil yolu, isteyen katılsın 🌇');
    msg('g_aksam', 1, '21:05', 'u_ayse', 'Ekransız saat bana çok iyi geliyor.');
    msg('g_aksam', 0, '08:30', 'u_can', 'Dün 40 dakika yürüdüm 💪');

    msg('g_aile', 1, '19:00', 'u_ahmet', 'Bu akşam ekranlar 21:00’de kapanıyor 🙂');

    /* Ahmet için okunmamış mesaj: Sabah grubunda son okuma eski */
    s.members.forEach(function (m) {
      if (m.userId === 'u_ahmet' && m.groupId === 'g_sabah') m.lastReadAt = now - 86400e3 * 2;
      if (m.userId === 'u_ahmet' && m.groupId === 'g_yazilim') m.lastReadAt = now;
    });

    /* ---------------- Katılım istekleri ---------------- */
    s.requests.push({
      id: 'r1', groupId: 'g_yazilim', userId: 'u_can', identity: 'real', nickname: '',
      message: 'Merhaba, iş yerinde Python öğrenmeye başladım. Düzenli çalışmak için aranıza katılmak isterim.',
      ts: now - 5 * 3600e3, status: 'pending'
    });
    s.requests.push({
      id: 'r2', groupId: 'g_kitap', userId: 'u_burak', identity: 'nick', nickname: 'Sessiz Okur',
      message: 'Okuma alışkanlığı kazanmak istiyorum, takma adla katılabilir miyim?',
      ts: now - 26 * 3600e3, status: 'pending'
    });

    /* ---------------- Bildirimler ---------------- */
    var nid = 0;
    function notif(uid, type, text, gid, h, read, reqId) {
      s.notifs.push({ id: 'n' + (++nid), uid: uid, type: type, text: text, gid: gid, ts: now - h * 3600e3, read: !!read, reqId: reqId || null });
    }
    notif('u_ahmet', 'request', 'Can Koç, Yazılım Öğrenme Grubu’na katılmak istiyor.', 'g_yazilim', 5, false, 'r1');
    notif('u_ahmet', 'announce', 'Kitap Okuma Halkası’nda yeni duyuru: Cumartesi 20:00’de çevrim içi kitap sohbeti.', 'g_kitap', 23, false);
    notif('u_ahmet', 'join', 'Selin Arslan Yazılım Öğrenme Grubu’na katıldı.', 'g_yazilim', 45 * 24, true);
    notif('u_elif', 'request', 'Sessiz Okur, Kitap Okuma Halkası’na katılmak istiyor.', 'g_kitap', 26, false, 'r2');
    notif('u_zeynep', 'announce', 'Sabah Rutini Kulübü’nde yeni duyuru.', 'g_sabah', 48, false);
    notif('u_zeynep', 'task', 'Kitap Okuma Halkası’na yeni görev eklendi: Okuduğundan not al', 'g_kitap', 40 * 24, true);
    notif('u_can', 'accepted', 'Kitap Okuma Halkası’na katılım isteğin kabul edildi. Hoş geldin!', 'g_kitap', 20 * 24, true);
    notif('u_can', 'announce', 'Kitap Okuma Halkası’nda yeni duyuru.', 'g_kitap', 23, false);
    notif('u_selin', 'task', 'Sabah Rutini Kulübü’ne yeni görev eklendi: Günlük yaz', 'g_sabah', 90 * 24, true);
    notif('u_mehmet', 'announce', 'Yazılım Öğrenme Grubu: Bugün LeetCode günü.', 'g_yazilim', 3, false);

    return s;
  };
})(window.T);
