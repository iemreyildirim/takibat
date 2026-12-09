/* ==========================================================================
   Takibat prototip — views/onboarding.js
   Karşılama · 2 adımlı profil oluşturma · Grup oluşturma · Grup oluşturuldu
   ========================================================================== */
(function (T) {
  'use strict';
  T.Views = T.Views || {};
  var Q = T.Q, UI = T.UI, V = T.V;

  /* ---------------- Karşılama ---------------- */
  T.Views.welcome = {
    hideTabs: true, hideDemo: true,
    render: function () {
      return '<div class="welcome">' +
        '<div class="welcome-art" aria-hidden="true">' +
        '<svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="92" class="w-track"/><circle cx="110" cy="110" r="92" class="w-bar" pathLength="1"/>' +
        '<g class="w-dots">' + Array.apply(null, Array(21)).map(function (_, i) {
          var x = 62 + (i % 7) * 16, y = 86 + Math.floor(i / 7) * 16;
          return '<rect x="' + x + '" y="' + y + '" width="12" height="12" rx="3.5" style="animation-delay:' + (i * 50 + 300) + 'ms" class="hm hm-' + [4, 3, 4, 2, 4, 4, 1, 3, 4, 4, 4, 2, 3, 4, 4, 4, 3, 4, 4, 4, 4][i] + '"/>';
        }).join('') + '</g></svg></div>' +
        '<p class="eyebrow">Günlük ritüel defteri</p>' +
        '<h1 class="display xl">Takibat</h1>' +
        '<p class="welcome-lead">Günlük rutinlerini tek başına ya da arkadaşlarınla birlikte takip et. Her tamamlanan gün, defterine mürekkeple işlenir.</p>' +
        '<div class="welcome-cta">' +
        '<button type="button" class="btn primary wide" data-action="startDemo">' + T.icon('sparkle', 18) + 'Demo ile keşfet</button>' +
        '<a class="btn ghost wide" href="#/onboarding/1">Kendi profilini oluştur</a></div>' +
        '<p class="footnote">Bu bir tıklanabilir prototiptir; veriler yalnızca bu tarayıcıda saklanır.</p></div>';
    }
  };

  /* ---------------- Profil oluşturma (2 adım) ---------------- */
  /* Varsayılan olarak 2 öneri seçili gelir; hepsi kaldırılabilir */
  var draft = { name: '', color: 'sage', nickname: '', tasks: [0, 1] };
  var SUGGEST = [['💧', 'Su iç'], ['📖', '10 sayfa oku'], ['🚶', '15 dk yürüyüş'], ['🧘', '5 dk meditasyon'], ['✍️', 'Günlük yaz'], ['😴', 'Erken yat']];
  T.Views.onboarding = {
    hideTabs: true, hideDemo: true,
    render: function (args) {
      var step = args[0] === '2' ? 2 : 1;
      var dots = '<div class="steps" aria-label="Adım ' + step + ' / 2"><span class="' + (step >= 1 ? 'on' : '') + '"></span><span class="' + (step >= 2 ? 'on' : '') + '"></span></div>';
      if (step === 1) {
        return '<div class="onb">' + V.subTop({ title: '', back: '#/welcome' }) + dots +
          '<h1 class="display">Seni tanıyalım</h1><p class="onb-lead">Gruplarda gerçek adınla ya da istersen bir takma adla görünebilirsin.</p>' +
          '<form id="onb1" class="form" novalidate>' +
          '<label class="field"><span>Adın ve soyadın</span><input type="text" name="name" required maxlength="40" value="' + T.esc(draft.name) + '" placeholder="ör. Deniz Aydın" autocomplete="name" autofocus></label>' +
          '<p class="field-error" role="alert" hidden>Lütfen adını yaz.</p>' +
          '<fieldset class="field"><legend>Avatar rengin</legend><div class="tint-row">' + T.TINT_KEYS.map(function (k) {
            return '<button type="button" class="tint-opt' + (draft.color === k ? ' on' : '') + '" style="' + UI.tint(k) + '" data-tint="' + k + '" aria-pressed="' + (draft.color === k) + '" aria-label="' + T.TINTS[k].label + '"><span class="av" style="' + UI.tint(k) + '">' + T.esc(T.initials(draft.name || 'Ad Soyad')) + '</span></button>';
          }).join('') + '</div></fieldset>' +
          '<button type="submit" class="btn primary wide">Devam et</button></form></div>';
      }
      return '<div class="onb">' + V.subTop({ title: '', back: '#/onboarding/1' }) + dots +
        '<h1 class="display">İlk adımların</h1><p class="onb-lead">İstersen varsayılan bir takma ad belirle ve kişisel alanına birkaç görev seç.</p>' +
        '<form id="onb2" class="form" novalidate>' +
        '<label class="field"><span>Varsayılan takma ad <em>(isteğe bağlı)</em></span><input type="text" name="nickname" maxlength="24" value="' + T.esc(draft.nickname) + '" placeholder="ör. Sabahçı"></label>' +
        '<p class="privacy-note">' + T.icon('lock', 15) + '<span>Bir gruba takma adla katılırsan yönetici dahil kimse gerçek adını göremez.</span></p>' +
        '<fieldset class="field"><legend>Kişisel görevler</legend><div class="sugg">' + SUGGEST.map(function (s, i) {
          var on = draft.tasks.indexOf(i) >= 0;
          return '<button type="button" class="sugg-opt' + (on ? ' on' : '') + '" data-i="' + i + '" aria-pressed="' + on + '"><span>' + s[0] + '</span>' + s[1] + '</button>';
        }).join('') + '</div></fieldset>' +
        '<button type="submit" class="btn primary wide">' + T.icon('check', 18) + 'Başla</button></form></div>';
    },
    mount: function (root, args) {
      var f1 = T.$('#onb1', root), f2 = T.$('#onb2', root);
      if (f1) {
        var nameI = T.$('input[name=name]', f1);
        nameI.addEventListener('input', function () {
          draft.name = nameI.value;
          T.$$('.tint-opt .av', f1).forEach(function (a) { a.textContent = T.initials(draft.name || 'Ad Soyad'); });
        });
        f1.addEventListener('click', function (e) {
          var b = e.target.closest('.tint-opt');
          if (!b) return;
          draft.color = b.dataset.tint;
          T.$$('.tint-opt', f1).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        });
        f1.addEventListener('submit', function (e) {
          e.preventDefault();
          draft.name = nameI.value.trim();
          if (draft.name.length < 2) { T.$('.field-error', f1).hidden = false; nameI.setAttribute('aria-invalid', 'true'); nameI.focus(); return; }
          location.hash = '#/onboarding/2';
        });
      }
      if (f2) {
        if (!draft.name) { location.replace('#/onboarding/1'); return; }
        f2.addEventListener('click', function (e) {
          var b = e.target.closest('.sugg-opt');
          if (!b) return;
          var i = +b.dataset.i, at = draft.tasks.indexOf(i);
          if (at >= 0) draft.tasks.splice(at, 1); else draft.tasks.push(i);
          b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on'));
        });
        f2.addEventListener('submit', function (e) {
          e.preventDefault();
          draft.nickname = T.$('input[name=nickname]', f2).value.trim();
          var d = draft;
          T.state.welcomed = true;
          T.M.createUser({ name: d.name, color: d.color, nickname: d.nickname, tasks: d.tasks.map(function (i) { return { emoji: SUGGEST[i][0], title: SUGGEST[i][1] }; }) });
          T.Store.save();
          draft = { name: '', color: 'sage', nickname: '', tasks: [0, 1] };
          T.ui.date = T.today();
          location.hash = '#/today';
          UI.clearToasts();
          UI.toast('Profilin hazır, hoş geldin ' + d.name.split(' ')[0] + '!', { icon: 'sparkle' });
        });
      }
    }
  };

  /* ---------------- Grup oluştur ---------------- */
  function newDraft() {
    return { emoji: '🌱', tint: 'sage', name: '', description: '', tasks: [{ emoji: '✅', title: '', target: '', schedule: { type: 'daily', days: [] } }], see: true, retro: '3', discoverable: true, allowExcuse: true };
  }
  T.Views.create = {
    hideTabs: true,
    render: function () {
      var d = T.ui.draft = T.ui.draft || newDraft();
      var html = V.subTop({ title: 'Grup oluştur', back: '#/groups' });
      html += '<form id="createForm" class="form create" novalidate>' +
        '<div class="create-preview" style="' + UI.tint(d.tint) + '"><span class="ghero-emoji" id="cpEmoji">' + d.emoji + '</span><span id="cpName" class="display">' + T.esc(d.name || 'Grubunun adı') + '</span></div>' +
        '<label class="field"><span>Grup adı</span><input type="text" name="name" maxlength="40" required value="' + T.esc(d.name) + '" placeholder="ör. Akşam Kitap Saati"></label>' +
        '<p class="field-error" data-err="name" role="alert" hidden>Grup adı gerekli.</p>' +
        '<label class="field"><span>Açıklama</span><textarea name="description" rows="2" maxlength="200" placeholder="Grubun amacı, kimler için?">' + T.esc(d.description) + '</textarea></label>' +
        '<fieldset class="field"><legend>Simge</legend>' + UI.emojiPicker(T.GROUP_EMOJIS, d.emoji, 'gemoji') + '</fieldset>' +
        '<fieldset class="field"><legend>Renk</legend><div class="tint-row">' + T.TINT_KEYS.map(function (k) {
          return '<button type="button" class="tint-opt sw' + (d.tint === k ? ' on' : '') + '" style="' + UI.tint(k) + '" data-tint="' + k + '" aria-pressed="' + (d.tint === k) + '" aria-label="' + T.TINTS[k].label + '"><span></span></button>';
        }).join('') + '</div></fieldset>' +
        '<fieldset class="field"><legend>Günlük görevler</legend><ul class="ctasks" id="ctasks">' + d.tasks.map(taskRow).join('') + '</ul>' +
        '<button type="button" class="btn ghost sm" data-add-task>' + T.icon('plus', 16) + 'Görev ekle</button>' +
        '<p class="field-error" data-err="tasks" role="alert" hidden>En az bir görev ekle.</p></fieldset>' +
        '<fieldset class="field"><legend>Kurallar</legend><ul class="card set-list">' +
        '<li class="set-row"><div><b>Üyeler birbirinin durumunu görebilsin</b><small>Sıralama ve üye ilerlemeleri görünür.</small></div>' + UI.switch(d.see, 'data-k="see"', 'Üyeler birbirini görebilsin') + '</li>' +
        '<li class="set-row"><div><b>Keşfet’te listelensin</b><small>Kapalıysa yalnızca kodla bulunur.</small></div>' + UI.switch(d.discoverable, 'data-k="discoverable"', 'Keşfette listelensin') + '</li>' +
        '<li class="set-row"><div><b>Mazeretli gün izni</b><small>Hastalık, seyahat günleri yüzdeye sayılmaz.</small></div>' + UI.switch(d.allowExcuse, 'data-k="allowExcuse"', 'Mazeretli gün izni') + '</li>' +
        '</ul><label class="field"><span>Geçmişe dönük işaretleme</span><select name="retro">' + T.RETRO_OPTIONS.map(function (o) {
          return '<option value="' + o.v + '"' + (d.retro === o.v ? ' selected' : '') + '>' + o.l + '</option>';
        }).join('') + '</select></label></fieldset>' +
        '<button type="submit" class="btn primary wide">' + T.icon('sparkle', 18) + 'Grubu oluştur</button></form>';
      return html;
    },
    mount: function (root) {
      var d = T.ui.draft;
      var f = T.$('#createForm', root);
      var nameI = T.$('input[name=name]', f);
      nameI.addEventListener('input', function () { d.name = nameI.value; T.$('#cpName', f).textContent = d.name || 'Grubunun adı'; T.$('[data-err=name]', f).hidden = true; });
      T.$('textarea[name=description]', f).addEventListener('input', function (e) { d.description = e.target.value; });
      T.$('select[name=retro]', f).addEventListener('change', function (e) { d.retro = e.target.value; });
      UI.bindEmoji(f, function (emo, grid) {
        if (grid.dataset.name === 'gemoji') { d.emoji = emo; T.$('#cpEmoji', f).textContent = emo; }
      });
      f.addEventListener('click', function (e) {
        var t = e.target.closest('.tint-opt');
        if (t) {
          d.tint = t.dataset.tint;
          T.$$('.tint-opt', f).forEach(function (x) { x.classList.toggle('on', x === t); x.setAttribute('aria-pressed', x === t); });
          T.$('.create-preview', f).setAttribute('style', UI.tint(d.tint));
        }
        var sw = e.target.closest('.switch[data-k]');
        if (sw) { d[sw.dataset.k] = !d[sw.dataset.k]; sw.classList.toggle('on'); sw.setAttribute('aria-checked', d[sw.dataset.k]); }
        if (e.target.closest('[data-add-task]')) {
          sync();
          d.tasks.push({ emoji: '✅', title: '', target: '', schedule: { type: 'daily', days: [] } });
          var ul = T.$('#ctasks', f);
          ul.insertAdjacentHTML('beforeend', taskRow(d.tasks[d.tasks.length - 1], d.tasks.length - 1));
          T.$('li:last-child input[name=ttitle]', ul).focus();
        }
        var rm = e.target.closest('[data-rm]');
        if (rm) { sync(); d.tasks.splice(+rm.dataset.rm, 1); T.$('#ctasks', f).innerHTML = d.tasks.map(taskRow).join(''); }
        var em = e.target.closest('[data-cycle]');
        if (em) {
          var i = +em.dataset.cycle;
          var list = T.TASK_EMOJIS;
          d.tasks[i].emoji = list[(list.indexOf(d.tasks[i].emoji) + 1) % list.length];
          em.textContent = d.tasks[i].emoji;
        }
        var sch = e.target.closest('[data-sch]');
        if (sch) {
          var j = +sch.dataset.sch;
          var order = ['daily', 'weekdays'];
          var cur = d.tasks[j].schedule.type;
          d.tasks[j].schedule = { type: order[(order.indexOf(cur) + 1) % 2] || 'daily', days: [] };
          sch.textContent = T.scheduleLabel(d.tasks[j].schedule);
        }
      });
      function sync() {
        T.$$('#ctasks li', f).forEach(function (li, i) {
          if (!d.tasks[i]) return;
          d.tasks[i].title = T.$('input[name=ttitle]', li).value;
        });
      }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        sync();
        var ok = true;
        if (d.name.trim().length < 2) { T.$('[data-err=name]', f).hidden = false; nameI.focus(); ok = false; }
        var tasks = d.tasks.filter(function (t) { return t.title.trim(); });
        if (!tasks.length) { T.$('[data-err=tasks]', f).hidden = false; ok = false; }
        if (!ok) return;
        var id;
        T.commit(function () {
          id = T.M.createGroup({
            name: d.name.trim(), emoji: d.emoji, tint: d.tint, description: d.description.trim(), adminId: Q.meId(),
            tasks: tasks.map(function (t) { return { emoji: t.emoji, title: t.title.trim(), schedule: t.schedule }; }),
            settings: { membersSeeEachOther: d.see, retroEdit: d.retro, discoverable: d.discoverable, allowExcuse: d.allowExcuse }
          });
        });
        T.ui.draft = null;
        location.hash = '#/created/' + id;
      });
    }
  };
  function taskRow(t, i) {
    return '<li class="ctask"><button type="button" class="ct-emoji" data-cycle="' + i + '" aria-label="Simgeyi değiştir">' + t.emoji + '</button>' +
      '<input type="text" name="ttitle" maxlength="40" placeholder="ör. 20 sayfa oku" value="' + T.esc(t.title) + '" aria-label="Görev ' + (i + 1) + '">' +
      '<button type="button" class="ct-sched" data-sch="' + i + '" aria-label="Tekrar: ' + T.scheduleLabel(t.schedule) + '">' + T.scheduleLabel(t.schedule) + '</button>' +
      '<button type="button" class="icon-btn sm" data-rm="' + i + '" aria-label="Görevi kaldır">' + T.icon('x', 16) + '</button></li>';
  }

  /* ---------------- Grup oluşturuldu ---------------- */
  T.Views.created = {
    hideTabs: true,
    guard: function (args) { var g = Q.group(args[0]); return g && Q.isAdmin(g.id, Q.meId()) ? null : { to: '#/groups/mine' }; },
    render: function (args) {
      var g = Q.group(args[0]);
      if (!g) return V.subTop({ title: '', back: '#/groups' }) + UI.empty('groups', 'Grup bulunamadı', '', '');
      var chars = g.code.split('');
      return '<div class="created" style="' + UI.tint(g.tint) + '">' +
        '<div class="created-emoji" aria-hidden="true">' + g.emoji + '</div>' +
        '<p class="eyebrow">Grubun hazır</p><h1 class="display">' + T.esc(g.name) + '</h1>' +
        '<p class="onb-lead">Bu kodu paylaş; kodu giren herkes grubunu görüp katılabilir. Yönetici sensin ' + T.icon('crown', 15) + '</p>' +
        '<div class="code-tiles" role="text" aria-label="Katılım kodu ' + g.code + '">' + chars.map(function (c, i) {
          return c === '-' ? '<span class="code-dash">–</span>' : '<span class="code-tile" style="animation-delay:' + (i * 70) + 'ms">' + c + '</span>';
        }).join('') + '</div>' +
        '<div class="btn-col wide">' +
        '<button type="button" class="btn primary wide" data-action="copyCode" data-gid="' + g.id + '">' + T.icon('copy', 18) + 'Kodu kopyala</button>' +
        '<button type="button" class="btn ghost wide" data-action="shareCode" data-gid="' + g.id + '">' + T.icon('share', 18) + 'Paylaş</button>' +
        '<a class="btn ink-ghost wide" href="#/group/' + g.id + '/tasks">Gruba git ' + T.icon('chev', 16) + '</a></div></div>';
    },
    mount: function () { setTimeout(UI.confetti, 250); }
  };
})(window.T);
