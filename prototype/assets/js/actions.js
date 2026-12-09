/* ==========================================================================
   Takibat prototip — actions.js
   Tüm tıklama eylemleri (data-action="…") ve alt sayfa (sheet) akışları.
   Olay delegasyonu app.js'te; burada yalnızca T.A[eylem](el, event).
   ========================================================================== */
(function (T) {
  'use strict';
  var Q = T.Q, St = T.Stats, M = T.M, UI = T.UI, R = T.Reports;
  var A = T.A = {};
  function me() { return Q.meId(); }
  function go(h) { if (location.hash === h) T.App.render(); else location.hash = h; }

  /* ================= Görev işaretleme ================= */
  A.toggle = function (el) {
    var gid = el.dataset.gid, tid = el.dataset.tid, dk = el.dataset.dk, uid = me();
    var w = Q.editWindow(gid, dk);
    if (Q.isExcused(gid, uid, dk)) { UI.toast('Bu gün mazeretli işaretli. Önce mazereti kaldır.', { icon: 'pause' }); shake(el); return; }
    if (!w.ok) { UI.toast(w.reason, { icon: 'lock', tone: 'warn' }); shake(el); return; }
    var was = Q.isDone(uid, tid, dk);
    var beforeAll = St.dayAll(uid, dk), beforeG = St.day(gid, uid, dk);
    T.ui.just = was ? null : tid + '|' + dk;
    T.commit(function () { M.setDone(uid, tid, dk, !was); });
    if (was) return;
    var afterAll = St.dayAll(uid, dk), afterG = St.day(gid, uid, dk);
    if (afterAll.total && afterAll.done === afterAll.total && beforeAll.done < beforeAll.total) {
      UI.clearToasts();
      UI.confetti();
      UI.toast(dk === T.today() ? 'Bugünü tamamladın! 🎉' : T.fmtShort(dk) + ' tamamlandı! 🎉', { tone: 'celebrate', ms: 3200 });
    } else if (afterG.total && afterG.done === afterG.total && beforeG.done < beforeG.total) {
      UI.toast(Q.group(gid).name + ' tamam ✨', { icon: 'sparkle' });
    }
  };
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  A.pickDate = function (el) { T.ui.date = el.dataset.dk; T.App.render(); };

  /* ================= Tamamlama notu ================= */
  A.note = function (el) {
    var gid = el.dataset.gid, tid = el.dataset.tid, dk = el.dataset.dk, uid = me();
    var t = T.state.tasks[tid];
    var w = Q.editWindow(gid, dk);
    if (!w.ok || Q.isExcused(gid, uid, dk)) { UI.toast(w.reason || 'Bu gün mazeretli', { icon: 'lock' }); return; }
    var cur = Q.note(uid, tid, dk);
    UI.sheet({
      title: 'Tamamlama notu', sub: t.emoji + ' ' + T.esc(t.title) + ' · ' + T.esc(T.relDay(dk)),
      html: '<form class="form" id="noteForm"><label class="field"><span>Kısa not</span><input type="text" name="note" maxlength="80" value="' + T.esc(cur) + '" placeholder="ör. 45 sayfa okudum" autofocus></label>' +
        '<p class="hint">' + T.icon('info', 14) + 'Not kaydedince görev yapıldı olarak işaretlenir. ' + (Q.group(gid).isPersonal ? 'Kişisel notlarını yalnızca sen görürsün.' : 'Notunu yönetici matris detayında görebilir.') + '</p>' +
        '<div class="btn-row">' + (cur ? '<button type="button" class="btn ghost" data-clear>Notu sil</button>' : '<button type="button" class="btn ghost" data-close>Vazgeç</button>') +
        '<button type="submit" class="btn primary">Kaydet</button></div></form>',
      onMount: function (p, close) {
        var f = T.$('#noteForm', p);
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var v = f.elements.note.value.trim();
          var was = Q.isDone(uid, tid, dk);
          close();
          if (!was) { var fake = { dataset: { gid: gid, tid: tid, dk: dk } }; A.toggle(fake); }
          T.commit(function () { M.setNote(uid, tid, dk, v); });
          if (v) UI.toast('Not kaydedildi', { icon: 'note' });
        });
        var c = T.$('[data-clear]', p);
        if (c) c.addEventListener('click', function () { close(); T.commit(function () { M.setNote(uid, tid, dk, ''); }); UI.toast('Not silindi'); });
      }
    });
  };

  /* ================= Mazeretli gün ================= */
  function excuseSheet(dk, onlyGid) {
    var uid = me();
    var groups = Q.groupsOf(uid).filter(function (g) { return (!onlyGid || g.id === onlyGid) && Q.applicable(g.id, uid, dk).length; });
    var existing = '';
    groups.forEach(function (g) { var n = Q.excuse(g.id, uid, dk); if (n) existing = n; });
    var rows = groups.map(function (g) {
      var allowed = g.isPersonal || g.settings.allowExcuse;
      var w = Q.editWindow(g.id, dk);
      var dis = !allowed || !w.ok;
      var on = Q.isExcused(g.id, uid, dk) || (!dis && !onlyGid && !groups.some(function (x) { return Q.isExcused(x.id, uid, dk); })) || (onlyGid && !dis);
      return '<li><label class="xrow' + (dis ? ' dis' : '') + '" style="' + UI.tint(g.tint) + '"><input type="checkbox" name="g" value="' + g.id + '"' + (on && !dis ? ' checked' : '') + (dis ? ' disabled' : '') + '>' +
        '<span class="xbox">' + T.icon('check', 14) + '</span><span class="tg-emoji">' + g.emoji + '</span><span class="xmain"><b>' + T.esc(g.name) + '</b>' +
        (dis ? '<small>' + (!allowed ? 'Yönetici bu grupta mazeretli güne izin vermiyor' : T.esc(w.reason)) + '</small>' : '') + '</span></label></li>';
    }).join('');
    UI.sheet({
      title: 'Mazeretli gün', sub: T.esc(T.fmtLong(dk)),
      html: '<p class="sheet-lead">Hastalık, seyahat ya da özel bir durum mu var? İzinli günler yüzdene sayılmaz ve serini bozmaz.</p>' +
        (groups.length ? '<form class="form" id="excForm"><ul class="xlist">' + rows + '</ul>' +
          '<label class="field"><span>Not <em>(isteğe bağlı)</em></span><input type="text" name="note" maxlength="60" value="' + T.esc(existing) + '" placeholder="ör. Hastayım, Seyahatteyim"></label>' +
          '<div class="quick-notes">' + ['Hastayım', 'Seyahatteyim', 'Ailevi durum', 'Dinlenme günü'].map(function (q) { return '<button type="button" class="tchip" data-q="' + q + '">' + q + '</button>'; }).join('') + '</div>' +
          '<div class="btn-row"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="submit" class="btn primary">Kaydet</button></div></form>' :
          '<p class="muted-line">Bu gün için planlı görevin yok.</p>'),
      onMount: function (p, close) {
        var f = T.$('#excForm', p);
        if (!f) return;
        p.addEventListener('click', function (e) { var q = e.target.closest('[data-q]'); if (q) f.elements.note.value = q.dataset.q; });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var note = f.elements.note.value.trim();
          var picked = T.$$('input[name=g]', f).filter(function (c) { return !c.disabled; });
          var n = 0;
          T.commit(function () {
            picked.forEach(function (c) {
              if (c.checked) { M.setExcuse(c.value, uid, dk, note); n++; }
              else if (Q.isExcused(c.value, uid, dk)) M.setExcuse(c.value, uid, dk, null);
            });
          });
          close();
          UI.toast(n ? n + ' alanda mazeretli gün işaretlendi' : 'Mazeretli gün kaldırıldı', { icon: 'pause' });
        });
      }
    });
  }
  A.excuseSheet = function (el) { excuseSheet(el.dataset.dk || T.ui.date); };
  A.excuseGroup = function (el) {
    var g = Q.group(el.dataset.gid);
    if (!g.isPersonal && !g.settings.allowExcuse) { UI.toast('Yönetici bu grupta mazeretli güne izin vermiyor', { icon: 'lock' }); return; }
    excuseSheet(el.dataset.dk || T.ui.date, el.dataset.gid);
  };
  A.unexcuse = function (el) {
    T.commit(function () { M.setExcuse(el.dataset.gid, me(), el.dataset.dk, null); });
    UI.toast('Mazeret kaldırıldı', { icon: 'pause' });
  };

  /* ================= Görev ekle / düzenle / arşivle ================= */
  function taskSheet(gid, tid) {
    var g = Q.group(gid);
    if (!Q.isAdmin(gid, me())) { UI.toast('Görevleri yalnızca yönetici düzenleyebilir', { icon: 'lock' }); return; }
    var t = tid ? T.state.tasks[tid] : { emoji: '✅', title: '', desc: '', target: '', schedule: { type: 'daily', days: [] } };
    var emoji = t.emoji;
    UI.sheet({
      title: tid ? 'Görevi düzenle' : (g.isPersonal ? 'Kişisel görev ekle' : 'Gruba görev ekle'), sub: g.emoji + ' ' + T.esc(g.name), cls: 'tall',
      html: '<form class="form" id="taskForm" novalidate>' +
        '<label class="field"><span>Görev adı</span><input type="text" name="title" maxlength="40" required value="' + T.esc(t.title) + '" placeholder="ör. 20 sayfa oku"' + (tid ? '' : ' autofocus') + '></label>' +
        '<p class="field-error" data-err="title" role="alert" hidden>Görev adı gerekli.</p>' +
        '<label class="field"><span>Açıklama <em>(isteğe bağlı)</em></span><textarea name="desc" rows="2" maxlength="140" placeholder="Kısa bir hatırlatma">' + T.esc(t.desc) + '</textarea></label>' +
        '<label class="field"><span>Hedef <em>(isteğe bağlı)</em></span><input type="text" name="target" maxlength="20" value="' + T.esc(t.target) + '" placeholder="ör. 20 sayfa, 30 dakika"></label>' +
        UI.schedulePicker(t.schedule) +
        '<p class="field-error" data-err="days" role="alert" hidden>Özel günler için en az bir gün seç.</p>' +
        '<fieldset class="field"><legend>Simge</legend>' + UI.emojiPicker(T.TASK_EMOJIS.indexOf(emoji) >= 0 ? T.TASK_EMOJIS : [emoji].concat(T.TASK_EMOJIS), emoji) + '</fieldset>' +
        (g.isPersonal || tid ? '' : '<p class="hint">' + T.icon('bell', 14) + 'Üyelere “Yeni görev eklendi” bildirimi gider.</p>') +
        '<div class="btn-row">' + (tid ? '<button type="button" class="btn danger-ghost" data-del>' + T.icon('trash', 17) + 'Sil</button>' : '<button type="button" class="btn ghost" data-close>Vazgeç</button>') +
        '<button type="submit" class="btn primary">' + (tid ? 'Kaydet' : 'Ekle') + '</button></div></form>',
      onMount: function (p, close) {
        var f = T.$('#taskForm', p);
        UI.bindEmoji(p, function (e) { emoji = e; });
        var readSched = UI.bindSchedule(p);
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var title = f.elements.title.value.trim();
          var sched = readSched();
          T.$('[data-err=title]', f).hidden = !!title;
          T.$('[data-err=days]', f).hidden = !(sched.type === 'custom' && !sched.days.length);
          if (!title) { f.elements.title.focus(); return; }
          if (sched.type === 'custom' && !sched.days.length) return;
          close();
          T.commit(function () { M.saveTask(gid, { title: title, desc: f.elements.desc.value.trim(), target: f.elements.target.value.trim(), emoji: emoji, schedule: sched }, tid); });
          UI.toast(tid ? 'Görev güncellendi' : 'Görev eklendi: ' + title, { icon: 'check' });
        });
        var del = T.$('[data-del]', p);
        if (del) del.addEventListener('click', function () {
          UI.confirm({
            title: 'Görevi sil?', danger: true, ok: 'Sil ve arşivle',
            text: '<b>' + T.esc(t.title) + '</b> bugünden itibaren listelerden kalkar. <br>Geçmiş işaretlemeler ve raporlar korunur (görev arşivlenir).'
          }).then(function (ok) {
            if (!ok) return;
            close();
            T.commit(function () { M.archiveTask(tid); });
            UI.toast('Görev arşivlendi — geçmiş korunuyor', { icon: 'archive' });
          });
        });
      }
    });
  }
  A.addTask = function (el) { taskSheet(el.dataset.gid); };
  A.editTask = function (el) { taskSheet(el.dataset.gid, el.dataset.tid); };

  /* ================= Rapor etkileşimleri ================= */
  A.taskDrill = function (el) { R.taskSheet(el.dataset.gid, el.dataset.tid); };
  A.member = function (el) { R.memberSheet(el.dataset.gid, el.dataset.uid); };
  A.mxcell = function (el) { R.dayCellSheet(el.dataset.gid, el.dataset.uid, el.dataset.dk); };
  A.hm = function (el) { UI.toast(el.getAttribute('data-tip'), { icon: 'calendar', ms: 1800 }); };
  A.period = function (el) { T.ui.period = el.dataset.v; T.App.render(); };
  A.heatMode = function (el) { T.ui.heatMode = el.dataset.v; T.App.render(); };
  A.goReport = function (el) { go('#/reports/' + el.dataset.gid); };
  A.shareReport = function () { UI.sim('Rapor PDF olarak hazırlandı'); };

  /* ================= Katılım kodu ================= */
  A.copyCode = function (el) {
    var g = Q.group(el.dataset.gid);
    if (!Q.canSeeCode(g.id, me())) { UI.toast('Kodu yalnızca yönetici paylaşabilir', { icon: 'lock' }); return; }
    UI.copy(g.code, 'Kod kopyalandı: ' + g.code);
  };
  A.shareCode = function (el) {
    var g = Q.group(el.dataset.gid);
    var text = '“' + g.name + '” grubuma Takibat’ta katıl! Katılım kodu: ' + g.code;
    if (navigator.share) { navigator.share({ title: 'Takibat', text: text }).catch(function () {}); }
    else UI.copy(text, 'Davet metni kopyalandı');
  };
  A.regenCode = function (el) {
    var g = Q.group(el.dataset.gid);
    UI.confirm({ title: 'Kod yenilensin mi?', ok: 'Kodu yenile', text: 'Eski kod <b>' + g.code + '</b> artık çalışmaz. Mevcut üyeler etkilenmez.' }).then(function (ok) {
      if (!ok) return;
      var code;
      T.commit(function () { code = M.regenCode(g.id); });
      UI.toast('Yeni kod: ' + code, { icon: 'refresh' });
    });
  };

  /* ================= Kodla katıl ================= */
  A.joinSheet = function (el) {
    UI.sheet({
      title: 'Kodla katıl', cls: 'tall',
      html: '<form class="form" id="joinForm" novalidate><p class="sheet-lead">Yöneticiden aldığın katılım kodunu gir.</p>' +
        '<label class="field code-field"><span>Katılım kodu</span><input type="text" name="code" maxlength="9" placeholder="TKB-7K2Q9" autocapitalize="characters" autocomplete="off" spellcheck="false" autofocus></label>' +
        '<p class="field-error" role="alert" hidden></p>' +
        '<p class="hint">' + T.icon('info', 14) + 'Demo kodlarını sağ üstteki <b>Demo</b> menüsünde bulabilirsin.</p>' +
        '<button type="submit" class="btn primary wide">Devam et</button></form><div id="joinStep2"></div>',
      onMount: function (p, close) {
        var f = T.$('#joinForm', p), err = T.$('.field-error', f);
        f.elements.code.addEventListener('input', function () {
          var v = T.up(f.elements.code.value).replace(/[^A-Z0-9-]/g, '');
          if (v.length > 3 && v.indexOf('TKB') === 0 && v.charAt(3) !== '-') v = 'TKB-' + v.slice(3);
          f.elements.code.value = v; err.hidden = true;
        });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var g = Q.byCode(f.elements.code.value);
          var msg = '';
          if (f.elements.code.value.replace(/^TKB-?/, '').length < 5) msg = 'Kod 5 karakter olmalı (ör. TKB-7K2Q9).';
          else if (!g) msg = 'Bu kodla bir grup bulunamadı. Kodu kontrol et ya da yöneticiden yenisini iste.';
          else if (Q.isMember(g.id, me())) msg = 'Zaten bu grubun üyesisin.';
          if (msg) { err.textContent = msg; err.hidden = false; f.elements.code.focus(); return; }
          f.hidden = true;
          var s2 = T.$('#joinStep2', p);
          s2.innerHTML = previewCard(g) + '<form class="form" id="join2">' + UI.identityPicker(prevIdentity(g.id)) +
            '<div class="btn-row"><button type="button" class="btn ghost" data-back>Geri</button><button type="submit" class="btn primary">' + T.icon('check', 18) + 'Gruba katıl</button></div></form>';
          var read = UI.bindIdentity(s2, g.id);
          T.$('[data-back]', s2).addEventListener('click', function () { s2.innerHTML = ''; f.hidden = false; f.elements.code.focus(); });
          T.$('#join2', s2).addEventListener('submit', function (e2) {
            e2.preventDefault();
            var id = read();
            if (!id) return;
            confirmIdentity(Q.memAny(g.id, me()), id).then(function (ok) {
              if (!ok) return;
              joinNow(id);
            });
          });
          function joinNow(id) {
            close();
            T.commit(function () { M.join(g.id, me(), id.identity, id.nickname); });
            UI.toast(T.ek(g.name, 'e') + ' katıldın! 🎉', { tone: 'celebrate' });
            T.ui.date = T.today();
            go('#/group/' + g.id + '/tasks');
          }
        });
      }
    });
  };
  /* Daha önce bu grupta bulunduysa eski kimliği varsayılan olarak öner */
  function prevIdentity(gid) {
    var m = Q.memAny(gid, me());
    return m ? { gid: gid, identity: m.identity, nickname: m.nickname } : { gid: gid, identity: 'real' };
  }
  function previewCard(g) {
    var admin = Q.persona(g.id, g.adminId);
    var tasks = Q.activeTasks(g.id);
    return '<div class="preview card" style="' + UI.tint(g.tint) + '"><div class="dcard-top"><span class="gcard-emoji">' + g.emoji + '</span><div><h3>' + T.esc(g.name) + '</h3>' +
      '<p class="dcard-meta">' + Q.membersOf(g.id).length + ' üye · ' + T.icon('crown', 12) + T.esc(admin.name) + '</p></div></div>' +
      '<p class="dcard-desc">' + T.esc(g.description) + '</p><div class="dcard-tasks">' + tasks.map(function (t) {
        return '<span class="tchip">' + t.emoji + ' ' + T.esc(t.title) + ' <em>' + T.scheduleLabel(t.schedule) + '</em></span>';
      }).join('') + '</div>' +
      '<p class="dcard-rules">' + T.icon(g.settings.membersSeeEachOther ? 'eye' : 'eyeoff', 14) + (g.settings.membersSeeEachOther ? 'Üyeler birbirinin durumunu görebilir' : 'Karşılaştırmalar gizli') + ' · Geçmişe dönük: ' + Q.retroLabel(g) + '</p></div>';
  }

  /* ================= Yöneticiye istek gönder ================= */
  A.requestSheet = function (el) {
    var g = Q.group(el.dataset.gid);
    UI.sheet({
      title: 'Katılım isteği', sub: 'Yönetici onaylarsa gruba katılırsın', cls: 'tall',
      html: previewCard(g) + '<form class="form" id="reqForm" novalidate>' +
        '<label class="field"><span>Yöneticiye kısa mesajın</span><textarea name="msg" rows="3" maxlength="200" placeholder="Merhaba! Neden katılmak istediğini kısaca anlat."></textarea></label>' +
        UI.identityPicker(prevIdentity(g.id)) +
        '<div class="btn-row"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="submit" class="btn primary">' + T.icon('send', 17) + 'İsteği gönder</button></div></form>',
      onMount: function (p, close) {
        var f = T.$('#reqForm', p);
        var read = UI.bindIdentity(p, g.id);
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var id = read();
          if (!id) return;
          confirmIdentity(Q.memAny(g.id, me()), id).then(function (ok) {
            if (!ok) return;
            close();
            T.commit(function () { M.request(g.id, me(), f.elements.msg.value.trim(), id.identity, id.nickname); });
            UI.toast('İsteğin yöneticiye gönderildi', { icon: 'send' });
          });
        });
      }
    });
  };
  A.answerReq = function (el) {
    var ok = el.dataset.ok === '1';
    var r;
    T.commit(function () { r = M.answerRequest(el.dataset.rid, ok); });
    if (!r) return;
    var u = Q.user(r.userId);
    var name = r.identity === 'nick' ? r.nickname : u.name;
    UI.toast(ok ? name + ' gruba katıldı' : name + ' isteği reddedildi', { icon: ok ? 'check' : 'x' });
  };

  /* ================= Kimlik ================= */
  /* Kimlik değişikliğinin geçmişe etkisini açıklayan uyarı (değişiklik yoksa null).
     prev: mevcut ya da (yeniden katılımda) eski üyelik kaydı */
  function identityWarning(prev, next) {
    if (!prev) return null;
    if (prev.identity === 'nick' && next.identity === 'real') {
      return { title: 'Gerçek adına geç?', ok: 'Gerçek adıma geç', text: 'Gerçek adına geçersen bu gruptaki <b>geçmiş istatistiklerin ve sıralaman gerçek adınla görünür</b>. Eski sohbet mesajların takma adla (“' + T.esc(prev.nickname) + '”) kalır.' };
    }
    if (prev.identity === 'real' && next.identity === 'nick') {
      return { title: 'Takma ada geç?', ok: 'Takma ada geç', text: 'Bundan sonra ve raporlarda “' + T.esc(next.nickname) + '” olarak görünürsün. <b>Eski sohbet mesajların gerçek adınla kalır</b>; daha önce gerçek adını görenler bu bağlantıyı kurabilir.' };
    }
    if (prev.identity === 'nick' && next.identity === 'nick' && T.low(prev.nickname) !== T.low(next.nickname)) {
      return { title: 'Takma adını değiştir?', ok: 'Değiştir', text: 'Raporlarda yeni takma adın görünür. Eski sohbet mesajların “' + T.esc(prev.nickname) + '” adıyla kalır; bu ad başka bir üyeye verilmez.' };
    }
    return null;
  }
  function confirmIdentity(prev, next) {
    var w = identityWarning(prev, next);
    return w ? UI.confirm({ title: w.title, text: w.text, ok: w.ok }) : Promise.resolve(true);
  }
  A.identitySheet = function (el) {
    var gid = el.dataset.gid, m = Q.mem(gid, me());
    UI.sheet({
      title: 'Kimliğim', sub: T.esc(Q.group(gid).name),
      html: '<form class="form" id="idForm">' + UI.identityPicker({ gid: gid, identity: m.identity, nickname: m.nickname }) +
        '<div class="btn-row"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="submit" class="btn primary">Kaydet</button></div></form>',
      onMount: function (p, close) {
        var read = UI.bindIdentity(p, gid);
        T.$('#idForm', p).addEventListener('submit', function (e) {
          e.preventDefault();
          var id = read();
          if (!id) return;
          confirmIdentity(m, id).then(function (ok) {
            if (!ok) return;
            close();
            T.commit(function () { M.setIdentity(gid, me(), id.identity, id.nickname); });
            UI.toast(id.identity === 'nick' ? 'Artık “' + id.nickname + '” olarak görünüyorsun' : 'Artık gerçek adınla görünüyorsun', { icon: 'mask' });
          });
        });
      }
    });
  };

  /* ================= Grup ayarları (yönetici) ================= */
  var SET_MSG = {
    membersSeeEachOther: ['Üyeler artık birbirinin durumunu görebilir', 'Karşılaştırmalar üyelere gizlendi'],
    membersSeeCode: ['Üyeler davet kodunu görebilir', 'Davet kodu yalnızca sende'],
    discoverable: ['Grup Keşfet’te listeleniyor', 'Grup Keşfet’ten kaldırıldı — yalnızca kodla'],
    allowExcuse: ['Mazeretli gün izni açıldı', 'Mazeretli gün izni kapatıldı'],
    chatOpen: ['Sohbet herkese açıldı', 'Sohbet duyuru moduna alındı']
  };
  A.gset = function (el) {
    var g = Q.group(el.dataset.gid), k = el.dataset.key;
    if (!Q.isAdmin(g.id, me())) return;
    var v = !g.settings[k];
    T.commit(function () { g.settings[k] = v; });
    UI.toast(SET_MSG[k][v ? 0 : 1], { icon: 'sliders' });
  };
  A.gretro = function (el) {
    var g = Q.group(el.dataset.gid);
    if (!Q.isAdmin(g.id, me())) return;
    T.commit(function () { g.settings.retroEdit = el.dataset.v; });
    UI.toast('Geçmişe dönük işaretleme: ' + Q.retroLabel(g), { icon: 'calendar' });
  };
  A.editGroup = function (el) {
    var g = Q.group(el.dataset.gid), emoji = g.emoji, tint = g.tint;
    UI.sheet({
      title: 'Grup bilgileri', cls: 'tall',
      html: '<form class="form" id="egForm"><label class="field"><span>Grup adı</span><input type="text" name="name" maxlength="40" value="' + T.esc(g.name) + '"></label>' +
        '<label class="field"><span>Açıklama</span><textarea name="desc" rows="3" maxlength="200">' + T.esc(g.description) + '</textarea></label>' +
        '<fieldset class="field"><legend>Simge</legend>' + UI.emojiPicker(T.GROUP_EMOJIS, emoji) + '</fieldset>' +
        '<fieldset class="field"><legend>Renk</legend><div class="tint-row">' + T.TINT_KEYS.map(function (k) {
          return '<button type="button" class="tint-opt sw' + (tint === k ? ' on' : '') + '" style="' + UI.tint(k) + '" data-tint="' + k + '" aria-pressed="' + (tint === k) + '" aria-label="' + T.TINTS[k].label + '"><span></span></button>';
        }).join('') + '</div></fieldset>' +
        '<div class="btn-row"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="submit" class="btn primary">Kaydet</button></div></form>',
      onMount: function (p, close) {
        UI.bindEmoji(p, function (e) { emoji = e; });
        p.addEventListener('click', function (e) {
          var t = e.target.closest('.tint-opt');
          if (!t) return;
          tint = t.dataset.tint;
          T.$$('.tint-opt', p).forEach(function (x) { x.classList.toggle('on', x === t); x.setAttribute('aria-pressed', x === t); });
        });
        T.$('#egForm', p).addEventListener('submit', function (e) {
          e.preventDefault();
          var f = e.target, name = f.elements.name.value.trim();
          if (name.length < 2) { f.elements.name.focus(); return; }
          close();
          T.commit(function () { g.name = name; g.description = f.elements.desc.value.trim(); g.emoji = emoji; g.tint = tint; });
          UI.toast('Grup bilgileri güncellendi', { icon: 'check' });
        });
      }
    });
  };

  /* ================= Yönetim: devret / çıkar / arşivle / ayrıl ================= */
  function doTransfer(gid, uid) {
    var p = Q.persona(gid, uid);
    UI.confirm({
      title: 'Yöneticiliği devret?', ok: 'Devret',
      text: '<b>' + T.esc(p.name) + '</b> grubun yeni yöneticisi olacak. Sen üye olarak kalırsın ve yönetici ayarlarına erişimin kapanır.'
    }).then(function (ok) {
      if (!ok) return;
      UI.closeAll();
      T.commit(function () { M.transferAdmin(gid, uid); });
      UI.toast('Yeni yönetici: ' + p.name + ' 👑', { icon: 'crown' });
      go('#/group/' + gid + '/tasks');
    });
  }
  A.transferTo = function (el) { doTransfer(el.dataset.gid, el.dataset.uid); };
  A.transferSheet = function (el) {
    var gid = el.dataset.gid;
    var others = Q.membersOf(gid).filter(function (m) { return m.userId !== me(); });
    if (!others.length) { UI.toast('Devredebileceğin başka üye yok. Önce birini davet et.', { icon: 'info' }); return; }
    UI.sheet({
      title: 'Yöneticiliği devret', sub: 'Yeni yöneticiyi seç',
      html: '<ul class="pick-list">' + others.map(function (m) {
        var p = Q.persona(gid, m.userId);
        return '<li><button type="button" class="mrow" data-pick="' + m.userId + '">' + UI.avatar(p, 40) + '<span class="mrow-main"><span class="mrow-name">' + T.esc(p.name) + '</span>' +
          '<span class="mrow-meta">' + (p.nick ? UI.nickBadge() : '') + '<span>Katılım: ' + T.fmtShort(m.joinedAt) + '</span></span></span>' + T.icon('chev', 16) + '</button></li>';
      }).join('') + '</ul>',
      onMount: function (p) {
        p.addEventListener('click', function (e) { var b = e.target.closest('[data-pick]'); if (b) doTransfer(gid, b.dataset.pick); });
      }
    });
  };
  A.removeMember = function (el) {
    var gid = el.dataset.gid, uid = el.dataset.uid, p = Q.persona(gid, uid);
    UI.confirm({ title: 'Üyeyi çıkar?', danger: true, ok: 'Gruptan çıkar', text: '<b>' + T.esc(p.name) + '</b> gruptan çıkarılacak ve bilgilendirilecek. Geçmiş kayıtları raporlarda “ayrıldı” olarak kalır; yeniden katılırsa kaldığı yerden devam eder.' }).then(function (ok) {
      if (!ok) return;
      UI.closeAll();
      T.commit(function () { M.removeMember(gid, uid); });
      UI.toast(p.name + ' gruptan çıkarıldı', { icon: 'userx' });
    });
  };
  A.archiveGroup = function (el) {
    var g = Q.group(el.dataset.gid);
    UI.confirm({ title: 'Grubu arşivle?', danger: true, ok: 'Arşivle', text: '<b>' + T.esc(g.name) + '</b> tüm üyelerin listesinden kalkacak, sohbet kapanacak. Geçmiş veriler silinmez.' }).then(function (ok) {
      if (!ok) return;
      location.hash = '#/groups/mine';
      T.commit(function () { M.archiveGroup(g.id); });
      UI.toast('Grup arşivlendi', { icon: 'archive' });
    });
  };
  A.leaveGroup = function (el) {
    var g = Q.group(el.dataset.gid);
    if (g.adminId === me()) { UI.toast('Önce yöneticiliği devretmelisin', { icon: 'crown' }); return; }
    UI.confirm({ title: 'Gruptan ayrıl?', danger: true, ok: 'Ayrıl', text: '<b>' + T.esc(g.name) + '</b> grubundan ayrılacaksın. Geçmişin korunur ve raporlarda “ayrıldı” olarak görünür. Tekrar katılırsan (kod ya da onayla) kaldığın yerden devam edersin; aradaki günler hesaba katılmaz.' }).then(function (ok) {
      if (!ok) return;
      location.hash = '#/groups/mine';
      T.commit(function () { M.leave(g.id, me()); });
      UI.toast('Gruptan ayrıldın — geçmişin korunuyor', { icon: 'logout' });
    });
  };

  /* ================= Sohbet ================= */
  A.msgMenu = function (el) {
    var m = T.state.messages.filter(function (x) { return x.id === el.dataset.mid; })[0];
    if (!m) return;
    var g = Q.group(m.groupId);
    var admin = g.adminId === me();
    var own = m.userId === me();
    var pinned = g.pinnedMsgId === m.id;
    var opts = '<li><button type="button" class="set-btn" data-op="copy">' + T.icon('copy', 18) + '<span><b>Metni kopyala</b></span></button></li>';
    if (admin) opts += '<li><button type="button" class="set-btn" data-op="pin">' + T.icon('pin', 18) + '<span><b>' + (pinned ? 'Sabitlemeyi kaldır' : 'Duyuru olarak sabitle') + '</b><small>' + (pinned ? '' : 'Sohbetin üstünde ve Görevler sekmesinde görünür') + '</small></span></button></li>';
    if (admin || own) opts += '<li><button type="button" class="set-btn danger" data-op="del">' + T.icon('trash', 18) + '<span><b>Mesajı sil</b>' + (admin && !own ? '<small>Yönetici olarak herkesin mesajını silebilirsin</small>' : '') + '</span></button></li>';
    UI.sheet({
      title: 'Mesaj', html: '<blockquote class="msg-quote">' + T.esc(m.text) + '</blockquote><ul class="card set-list">' + opts + '</ul>',
      onMount: function (p, close) {
        p.addEventListener('click', function (e) {
          var b = e.target.closest('[data-op]');
          if (!b) return;
          var op = b.dataset.op;
          if (op === 'copy') { close(); UI.copy(m.text, 'Mesaj kopyalandı'); }
          if (op === 'pin') { close(); T.commit(function () { M.pin(g.id, pinned ? null : m.id); }); UI.toast(pinned ? 'Sabitleme kaldırıldı' : 'Duyuru olarak sabitlendi 📌', { icon: 'pin' }); }
          if (op === 'del') {
            UI.confirm({ title: 'Mesaj silinsin mi?', danger: true, ok: 'Sil', text: 'Bu mesaj tüm üyeler için silinecek.' }).then(function (ok) {
              if (!ok) return;
              close();
              T.commit(function () { M.deleteMsg(m.id); });
              UI.toast('Mesaj silindi', { icon: 'trash' });
            });
          }
        });
      }
    });
  };
  A.unpin = function (el) { T.commit(function () { M.pin(el.dataset.gid, null); }); UI.toast('Sabitleme kaldırıldı', { icon: 'pin' }); };

  /* ================= Profil ve ayarlar ================= */
  A.pref = function (el) {
    var k = el.dataset.key, u = Q.me();
    u.prefs = u.prefs || {};
    var v = !(k === 'notif' ? u.prefs.notif !== false : u.prefs[k]);
    T.commit(function () { u.prefs[k] = v; });
    if (k === 'reminder') UI.toast(v ? 'Hatırlatıcı her gün ' + u.prefs.reminderTime + ' için kuruldu (simülasyon)' : 'Hatırlatıcı kapatıldı', { icon: 'bell' });
    else UI.toast(v ? 'Grup bildirimleri açık' : 'Grup bildirimleri kapalı', { icon: 'bell' });
  };
  A.theme = function () {
    T.commit(function (s) { s.theme = s.theme === 'dark' ? 'light' : 'dark'; });
  };
  A.editProfile = function () {
    var u = Q.me(), color = u.color;
    UI.sheet({
      title: 'Profili düzenle',
      html: '<form class="form" id="pfForm"><label class="field"><span>Ad soyad</span><input type="text" name="name" maxlength="40" value="' + T.esc(u.name) + '"></label>' +
        '<label class="field"><span>Varsayılan takma ad</span><input type="text" name="nick" maxlength="24" value="' + T.esc(u.nickname) + '" placeholder="Gruplara takma adla katılırken önerilir"></label>' +
        '<fieldset class="field"><legend>Avatar rengi</legend><div class="tint-row">' + T.TINT_KEYS.map(function (k) {
          return '<button type="button" class="tint-opt sw' + (color === k ? ' on' : '') + '" style="' + UI.tint(k) + '" data-tint="' + k + '" aria-pressed="' + (color === k) + '" aria-label="' + T.TINTS[k].label + '"><span></span></button>';
        }).join('') + '</div></fieldset>' +
        '<div class="btn-row"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="submit" class="btn primary">Kaydet</button></div></form>',
      onMount: function (p, close) {
        p.addEventListener('click', function (e) {
          var t = e.target.closest('.tint-opt');
          if (!t) return;
          color = t.dataset.tint;
          T.$$('.tint-opt', p).forEach(function (x) { x.classList.toggle('on', x === t); });
        });
        T.$('#pfForm', p).addEventListener('submit', function (e) {
          e.preventDefault();
          var f = e.target, name = f.elements.name.value.trim();
          if (name.length < 2) { f.elements.name.focus(); return; }
          close();
          T.commit(function () { u.name = name; u.nickname = f.elements.nick.value.trim(); u.color = color; });
          UI.toast('Profil güncellendi', { icon: 'check' });
        });
      }
    });
  };
  A.sim = function (el) { UI.sim(el.dataset.what); };

  /* ================= Bildirimler ================= */
  A.readAll = function () { T.commit(function (s) { s.notifs.forEach(function (n) { if (n.uid === me()) n.read = true; }); }); };
  A.openNotif = function (el) {
    var n = T.state.notifs.filter(function (x) { return x.id === el.dataset.nid; })[0];
    if (n) { n.read = true; T.Store.save(); }
    T.ui.date = T.today();
    go(el.getAttribute('href'));
  };

  /* ================= "+" menüsü ================= */
  A.plus = function () {
    var uid = me();
    var adminGroups = Q.sharedGroupsOf(uid).filter(function (g) { return g.adminId === uid; });
    UI.sheet({
      title: 'Ne yapmak istersin?',
      html: '<ul class="plus-grid">' +
        '<li><button type="button" class="plus-opt" data-op="task">' + T.icon('plus', 22) + '<b>Kişisel görev</b><small>Yalnızca senin için</small></button></li>' +
        '<li><button type="button" class="plus-opt" data-op="create">' + T.icon('users', 22) + '<b>Grup oluştur</b><small>Kod ile davet et</small></button></li>' +
        '<li><button type="button" class="plus-opt" data-op="join">' + T.icon('key', 22) + '<b>Kodla katıl</b><small>TKB-XXXXX</small></button></li>' +
        '<li><button type="button" class="plus-opt" data-op="discover">' + T.icon('compass', 22) + '<b>Keşfet</b><small>Grupları incele</small></button></li></ul>' +
        (adminGroups.length ? '<h4 class="mini-h">Yönettiğin gruba görev ekle</h4><ul class="card set-list">' + adminGroups.map(function (g) {
          return '<li><button type="button" class="set-btn" data-op="gtask" data-gid="' + g.id + '"><span class="tg-emoji">' + g.emoji + '</span><span><b>' + T.esc(g.name) + '</b></span>' + T.icon('plus', 16) + '</button></li>';
        }).join('') + '</ul>' : ''),
      onMount: function (p, close) {
        p.addEventListener('click', function (e) {
          var b = e.target.closest('[data-op]');
          if (!b) return;
          close();
          var op = b.dataset.op;
          setTimeout(function () {
            if (op === 'task') taskSheet('p_' + uid);
            if (op === 'gtask') taskSheet(b.dataset.gid);
            if (op === 'create') go('#/create');
            if (op === 'join') A.joinSheet();
            if (op === 'discover') go('#/groups/discover');
          }, 200);
        });
      }
    });
  };

  /* ================= Demo menüsü ================= */
  function roleSummary(uid) {
    var gs = Q.sharedGroupsOf(uid);
    var a = gs.filter(function (g) { return g.adminId === uid; }).length;
    var m = gs.length - a;
    var nicks = T.state.members.filter(function (x) { return x.userId === uid && x.identity === 'nick'; }).map(function (x) { return x.nickname; });
    var uniq = nicks.filter(function (n, i) { return nicks.indexOf(n) === i; });
    var parts = [];
    if (a) parts.push(a + ' grupta yönetici');
    if (m) parts.push(m + ' grupta üye');
    if (!gs.length) parts.push('Henüz grup yok');
    if (uniq.length) parts.push('Takma ad: ' + uniq.join(', '));
    return parts.join(' · ');
  }
  T.roleSummary = roleSummary;
  A.demo = function () {
    var users = Object.keys(T.state.users).map(function (k) { return T.state.users[k]; });
    var groups = Object.keys(T.state.groups).map(function (k) { return T.state.groups[k]; }).filter(function (g) { return !g.isPersonal && !g.archived; });
    UI.sheet({
      title: 'Demo menüsü', sub: 'Paydaşlar için: farklı rolleri ve gizlilik ayarlarını dene', cls: 'tall',
      html: '<h4 class="mini-h">' + T.icon('user', 15) + 'Kullanıcı olarak görüntüle</h4><ul class="demo-users">' + users.map(function (u) {
        var on = u.id === me();
        return '<li><button type="button" class="demo-user' + (on ? ' on' : '') + '" data-action="switchUser" data-uid="' + u.id + '" aria-pressed="' + on + '">' + UI.userAv(u, 40) +
          '<span><b>' + T.esc(u.name) + '</b><small>' + T.esc(roleSummary(u.id)) + '</small></span>' + (on ? '<span class="demo-check">' + T.icon('check', 18) + '</span>' : '') + '</button></li>';
      }).join('') + '</ul>' +
        '<h4 class="mini-h">' + T.icon('key', 15) + 'Katılım kodları (demo)</h4><ul class="demo-codes">' + groups.map(function (g) {
          return '<li><span>' + g.emoji + ' ' + T.esc(g.name) + (g.settings.discoverable ? '' : ' <em>(gizli grup)</em>') + '</span><button type="button" class="code-chip" data-copy="' + g.code + '">' + g.code + T.icon('copy', 13) + '</button></li>';
        }).join('') + '</ul>' +
        '<div class="btn-col"><button type="button" class="btn ghost wide" data-action="newUser">' + T.icon('plus', 18) + 'Yeni kullanıcı oluştur (karşılama akışı)</button>' +
        '<button type="button" class="btn danger-ghost wide" data-action="resetDemo">' + T.icon('refresh', 18) + 'Demo verisini sıfırla</button></div>',
      onMount: function (p) {
        p.addEventListener('click', function (e) { var c = e.target.closest('[data-copy]'); if (c) UI.copy(c.dataset.copy); });
      }
    });
  };
  A.switchUser = function (el) {
    var uid = el.dataset.uid;
    UI.closeAll();
    T.ui.date = T.today();
    T.ui.rings = {};
    T.commit(function (s) { s.currentUserId = uid; s.welcomed = true; });
    /* Bulunulan grup yeni kullanıcı için görünür değilse Bugün'e dön */
    var h = location.hash;
    var m = h.match(/^#\/group\/([^/]+)/);
    if (m && !Q.isMember(m[1], uid)) go('#/today');
    else if (/^#\/reports\/(?!all)/.test(h)) go('#/reports/all');
    UI.clearToasts();
    UI.toast(Q.user(uid).name + ' olarak görüntülüyorsun', { icon: 'user' });
  };
  A.resetDemo = function () {
    UI.confirm({ title: 'Demo verisi sıfırlansın mı?', danger: true, ok: 'Sıfırla', text: 'Yaptığın tüm değişiklikler silinir ve başlangıç verisi geri yüklenir.' }).then(function (ok) {
      if (!ok) return;
      UI.closeAll();
      T.Store.reset();
      T.ui.rings = {};
      go('#/today');
      UI.toast('Demo verisi sıfırlandı', { icon: 'refresh' });
    });
  };
  A.newUser = function () { UI.closeAll(); go('#/onboarding/1'); };
  A.startDemo = function () {
    T.commit(function (s) { s.welcomed = true; s.currentUserId = 'u_ahmet'; });
    go('#/today');
    setTimeout(function () { UI.toast('Sağ üstteki Demo menüsünden kullanıcı değiştirebilirsin', { icon: 'sparkle', ms: 4200 }); }, 500);
  };
})(window.T);
