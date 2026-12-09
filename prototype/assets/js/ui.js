/* ==========================================================================
   Takibat prototip — ui.js
   Ortak arayüz parçaları: toast, alt sayfa (sheet), onay, konfeti, avatar,
   rozet/çip, anahtar (switch), kimlik seçici, emoji seçici, tekrar seçici.
   ========================================================================== */
(function (T) {
  'use strict';
  var UI = T.UI = {};

  /* ---------- Toast ---------- */
  UI.toast = function (msg, o) {
    o = o || {};
    var box = T.$('#toasts');
    var el = document.createElement('div');
    el.className = 'toast ' + (o.tone || '');
    el.setAttribute('role', 'status');
    el.innerHTML = (o.icon ? T.icon(o.icon, 18) : '') + '<span>' + T.esc(msg) + '</span>';
    box.appendChild(el);
    while (box.children.length > 2) box.removeChild(box.firstChild);
    setTimeout(function () { el.classList.add('out'); }, o.ms || 2600);
    setTimeout(function () { el.remove(); }, (o.ms || 2600) + 400);
  };
  /* Demo ipucu: oturum başına bir kez, Demo düğmesinin yanında küçük, kapatılabilir hap.
     İçeriği kapatmaz (başlıkların üstündeki boş şeritte durur). */
  UI.demoTip = function () {
    try { if (sessionStorage.getItem('tkb-demo-tip')) return; sessionStorage.setItem('tkb-demo-tip', '1'); } catch (e) { /* yok say */ }
    var phone = T.$('#phone');
    var old = T.$('.demo-tip', phone);
    if (old) old.remove();
    var tip = document.createElement('button');
    tip.type = 'button';
    tip.className = 'demo-tip';
    tip.setAttribute('aria-label', 'İpucu: rolleri denemek için Demo düğmesine dokun. Kapatmak için dokun.');
    tip.innerHTML = '<span>Rolleri denemek için <b>Demo</b>’ya dokun</span>' + T.icon('x', 13);
    phone.appendChild(tip);
    var hide = function () { tip.classList.add('out'); setTimeout(function () { tip.remove(); }, 300); };
    tip.addEventListener('click', hide);
    T.$('#demoPill').addEventListener('click', hide, { once: true });
    setTimeout(hide, 6500);
  };
  UI.clearToasts = function () { var b = T.$('#toasts'); if (b) b.innerHTML = ''; };
  UI.sim = function (what) { UI.toast((what ? what + ' — ' : '') + 'Prototipte simüle edildi', { icon: 'sparkle' }); };

  /* ---------- Alt sayfa (sheet) ----------
     o: { title, sub, html, onMount(panel, close), cls }
     Dönüş: { el, close } */
  var stack = [];
  UI.sheet = function (o) {
    var layer = T.$('#layer');
    var prevFocus = document.activeElement;
    var wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = '<div class="sheet-backdrop" data-close></div>' +
      '<section class="sheet ' + (o.cls || '') + '" role="dialog" aria-modal="true" aria-label="' + T.esc(o.title || '') + '" tabindex="-1">' +
      '<div class="sheet-grip" aria-hidden="true"></div>' +
      (o.title ? '<header class="sheet-head"><div><h2>' + T.esc(o.title) + '</h2>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div>' +
        '<button type="button" class="icon-btn" data-close aria-label="Kapat">' + T.icon('x', 20) + '</button></header>' : '') +
      '<div class="sheet-body">' + (o.html || '') + '</div></section>';
    layer.appendChild(wrap);
    layer.classList.add('on');
    var panel = T.$('.sheet', wrap);
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      wrap.classList.add('closing');
      stack = stack.filter(function (x) { return x !== api; });
      setTimeout(function () {
        wrap.remove();
        if (!stack.length) layer.classList.remove('on');
        if (prevFocus && prevFocus.focus && document.body.contains(prevFocus)) prevFocus.focus();
      }, 240);
      if (o.onClose) o.onClose();
    }
    wrap.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { e.preventDefault(); close(); }
    });
    var api = { el: panel, close: close };
    stack.push(api);
    setTimeout(function () { var f = T.$('[autofocus]', panel); (f || panel).focus({ preventScroll: true }); }, 60);
    if (o.onMount) o.onMount(panel, close);
    return api;
  };
  UI.closeAll = function () { stack.slice().forEach(function (s) { s.close(); }); };
  UI.topSheet = function () { return stack[stack.length - 1]; };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close();
  });

  /* ---------- Onay ---------- */
  UI.confirm = function (o) {
    return new Promise(function (resolve) {
      var done = false;
      var s = UI.sheet({
        title: o.title, cls: 'sheet-confirm',
        html: '<p class="confirm-text">' + o.text + '</p>' +
          '<div class="btn-row"><button type="button" class="btn ghost" data-close>' + (o.cancel || 'Vazgeç') + '</button>' +
          '<button type="button" class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-ok>' + T.esc(o.ok || 'Onayla') + '</button></div>',
        onMount: function (p, close) {
          T.$('[data-ok]', p).addEventListener('click', function () { done = true; close(); resolve(true); });
        },
        onClose: function () { if (!done) resolve(false); }
      });
      return s;
    });
  };

  /* ---------- Konfeti ---------- */
  UI.confetti = function () {
    if (T.reducedMotion()) return;
    var box = T.$('#confetti');
    var colors = ['#E8A33D', '#1F3D33', '#3E9B5F', '#C8553D', '#A48BCB', '#7F9CC2', '#F2C46D'];
    for (var i = 0; i < 70; i++) {
      var p = document.createElement('i');
      var a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 190;
      p.style.setProperty('--dx', Math.cos(a) * v + 'px');
      p.style.setProperty('--dy', (Math.sin(a) * v - 120) + 'px');
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 120) + 'ms';
      if (i % 3 === 0) p.style.borderRadius = '50%';
      box.appendChild(p);
    }
    setTimeout(function () { box.innerHTML = ''; }, 1900);
  };

  /* ---------- Renk tonları ---------- */
  UI.tint = function (name) {
    var t = T.TINTS[name] || T.TINTS.sand;
    return '--t:' + t.base + ';--ts:' + t.soft + ';--td:' + t.deep + ';';
  };

  /* ---------- Avatar: baş harfler ya da takma ad maskesi ---------- */
  UI.avatar = function (p, size) {
    size = size || 36;
    var st = 'width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.38) + 'px;';
    if (p.nick) {
      var hues = ['#2F3B36', '#3B3346', '#43352C', '#2C3A46', '#3E2F33'];
      var bg = hues[T.hash(p.name || '') % hues.length];
      return '<span class="av av-nick" style="' + st + 'background:' + bg + '" aria-hidden="true">' + T.icon('mask', Math.round(size * 0.6)) + '</span>';
    }
    return '<span class="av" style="' + st + UI.tint(p.color) + '" aria-hidden="true">' + T.esc(T.initials(p.name)) + '</span>';
  };
  UI.userAv = function (u, size) { return UI.avatar({ name: u.name, color: u.color, nick: false }, size); };

  /* ---------- Rozetler ---------- */
  UI.role = function (isAdmin) {
    return isAdmin ? '<span class="badge badge-admin">' + T.icon('crown', 13) + 'Yönetici</span>' : '<span class="badge">Üye</span>';
  };
  UI.nickBadge = function () { return '<span class="badge badge-nick">' + T.icon('mask', 13) + 'Gizli kimlik</span>'; };
  UI.groupChip = function (g, extra) {
    return '<span class="gchip" style="' + UI.tint(g.tint) + '"><span aria-hidden="true">' + g.emoji + '</span>' + T.esc(g.name) + (extra || '') + '</span>';
  };

  /* ---------- Anahtar (switch) ---------- */
  UI.switch = function (on, attrs, label) {
    return '<button type="button" class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="' + T.esc(label || '') + '" ' + (attrs || '') + '><span></span></button>';
  };

  /* ---------- Segment kontrol ---------- */
  UI.segment = function (opts, val, attrs, label) {
    return '<div class="segment" role="tablist" aria-label="' + T.esc(label || '') + '">' + opts.map(function (o) {
      return '<button type="button" role="tab" aria-selected="' + (o.v === val) + '" class="' + (o.v === val ? 'on' : '') + '" ' + (attrs || '') + ' data-v="' + o.v + '">' + o.l + '</button>';
    }).join('') + '</div>';
  };

  /* Kimlik değişikliğinin geçmişe etkisi (değişiklik yoksa null). Hem satır içi ipucu
     hem de Kaydet sonrası onay aynı metni kullanır. */
  UI.identityWarning = function (prev, next) {
    if (!prev || !prev.identity) return null;
    if (prev.identity === 'nick' && next.identity === 'real') {
      return { title: 'Gerçek adına geç?', ok: 'Gerçek adıma geç', text: 'Gerçek adına geçersen bu gruptaki <b>geçmiş istatistiklerin ve sıralaman gerçek adınla görünür</b>. Eski sohbet mesajların takma adla (“' + T.esc(prev.nickname) + '”) kalır.' };
    }
    if (prev.identity === 'real' && next.identity === 'nick') {
      return { title: 'Takma ada geç?', ok: 'Takma ada geç', text: 'Bundan sonra ve raporlarda “' + T.esc(next.nickname || '…') + '” olarak görünürsün. <b>Eski sohbet mesajların gerçek adınla kalır</b>; daha önce gerçek adını görenler bu bağlantıyı kurabilir.' };
    }
    if (prev.identity === 'nick' && next.identity === 'nick' && next.nickname && T.low(prev.nickname) !== T.low(next.nickname)) {
      return { title: 'Takma adını değiştir?', ok: 'Değiştir', text: 'Raporlarda yeni takma adın görünür. Eski sohbet mesajların “' + T.esc(prev.nickname) + '” adıyla kalır; bu ad başka bir üyeye verilmez.' };
    }
    return null;
  };

  /* ---------- Kimlik seçici (gerçek ad / takma ad) ----------
     Takma ad benzersizliği grup bazında kontrol edilir. */
  UI.identityPicker = function (o) {
    var u = T.Q.me();
    var nick = o.nickname || u.nickname || '';
    var isNick = o.identity === 'nick';
    return '<fieldset class="idpick" data-gid="' + (o.gid || '') + '"' + (o.hasPrev ? ' data-prev-identity="' + o.identity + '" data-prev-nick="' + T.esc(o.nickname || '') + '"' : '') + '>' +
      '<legend>Bu grupta nasıl görüneceksin?</legend>' +
      '<label class="idopt"><input type="radio" name="identity" value="real"' + (!isNick ? ' checked' : '') + '>' +
      '<span class="idopt-card">' + UI.userAv(u, 40) + '<span><b>Gerçek adımla katıl</b><small>' + T.esc(u.name) + ' olarak görünürsün</small></span></span></label>' +
      '<label class="idopt"><input type="radio" name="identity" value="nick"' + (isNick ? ' checked' : '') + '>' +
      '<span class="idopt-card">' + UI.avatar({ nick: true, name: nick || 'x' }, 40) + '<span><b>Takma adla katıl</b><small>Kimliğin gizli kalır</small></span></span></label>' +
      '<div class="nick-field"' + (isNick ? '' : ' hidden') + '>' +
      '<label class="field"><span>Takma adın</span><input type="text" name="nickname" maxlength="24" value="' + T.esc(nick) + '" placeholder="ör. Gece Kuşu" autocomplete="off"></label>' +
      '<p class="field-error" role="alert" hidden></p></div>' +
      '<p class="privacy-note">' + T.icon('lock', 15) + '<span>Takma adla katılırsan yönetici dahil kimse gerçek adını göremez. Sohbette ve raporlarda yalnızca takma adın görünür.</span></p>' +
      '<p class="id-hint" role="status" aria-live="polite" hidden></p>' +
      '</fieldset>';
  };
  /* Kimlik seçici davranışı; read() → {identity,nickname} | null (hata varsa) */
  UI.bindIdentity = function (root, gid) {
    var fs = T.$('.idpick', root);
    var nf = T.$('.nick-field', fs), err = T.$('.field-error', fs), inp = T.$('input[name=nickname]', fs);
    var hint = T.$('.id-hint', fs);
    var prev = fs.dataset.prevIdentity ? { identity: fs.dataset.prevIdentity, nickname: fs.dataset.prevNick } : null;
    /* Seçim değişince geçmişe etkisini hemen göster */
    function updateHint() {
      var cur = { identity: T.$('input[name=identity]:checked', fs).value, nickname: inp.value.trim() };
      var w = UI.identityWarning(prev, cur);
      hint.hidden = !w;
      hint.innerHTML = w ? T.icon('info', 15) + '<span>' + w.text + '</span>' : '';
    }
    fs.addEventListener('change', function (e) {
      if (e.target.name === 'identity') { nf.hidden = e.target.value !== 'nick'; if (!nf.hidden) inp.focus(); }
      updateHint();
    });
    inp.addEventListener('input', function () { err.hidden = true; inp.removeAttribute('aria-invalid'); updateHint(); });
    return function read() {
      var identity = T.$('input[name=identity]:checked', fs).value;
      var nickname = inp.value.trim();
      if (identity === 'nick') {
        var msg = '';
        if (nickname.length < 2) msg = 'Takma ad en az 2 karakter olmalı.';
        else if (T.low(nickname) === T.low(T.Q.me().name)) msg = 'Takma ad gerçek adınla aynı olamaz.';
        else if (gid && T.Q.nickTaken(gid, nickname, T.Q.meId())) msg = '“' + nickname + '” bu grupta zaten kullanılıyor. Başka bir takma ad seç.';
        if (msg) { err.textContent = msg; err.hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return null; }
      }
      return { identity: identity, nickname: nickname };
    };
  };

  /* ---------- Emoji seçici ---------- */
  UI.emojiPicker = function (list, val, name) {
    return '<div class="emoji-grid" role="radiogroup" aria-label="Simge seç" data-name="' + (name || 'emoji') + '">' + list.map(function (e) {
      return '<button type="button" role="radio" aria-checked="' + (e === val) + '" class="emo-opt' + (e === val ? ' on' : '') + '" data-emo="' + e + '">' + e + '</button>';
    }).join('') + '</div>';
  };
  UI.bindEmoji = function (root, onPick) {
    T.$$('.emoji-grid', root).forEach(function (grid) {
      grid.addEventListener('click', function (e) {
        var b = e.target.closest('.emo-opt');
        if (!b) return;
        T.$$('.emo-opt', grid).forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
        b.classList.add('on'); b.setAttribute('aria-checked', 'true');
        if (onPick) onPick(b.dataset.emo, grid);
      });
    });
  };

  /* ---------- Tekrar seçici: Her gün / Hafta içi / Özel günler ---------- */
  UI.schedulePicker = function (s) {
    s = s || { type: 'daily', days: [] };
    var opts = [{ v: 'daily', l: 'Her gün' }, { v: 'weekdays', l: 'Hafta içi' }, { v: 'custom', l: 'Özel günler' }];
    return '<div class="sched" data-type="' + s.type + '">' +
      '<span class="field-label">' + T.icon('repeat', 15) + 'Tekrar</span>' +
      UI.segment(opts, s.type, 'data-sched', 'Tekrar') +
      '<div class="wd-row"' + (s.type === 'custom' ? '' : ' hidden') + '>' + T.WD_SHORT.map(function (d, i) {
        var on = (s.days || []).indexOf(i) >= 0;
        return '<button type="button" class="wd' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-wd="' + i + '">' + d + '</button>';
      }).join('') + '</div></div>';
  };
  UI.bindSchedule = function (root) {
    var box = T.$('.sched', root);
    box.addEventListener('click', function (e) {
      var seg = e.target.closest('[data-sched]');
      if (seg) {
        box.dataset.type = seg.dataset.v;
        T.$$('[data-sched]', box).forEach(function (b) { var on = b === seg; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
        T.$('.wd-row', box).hidden = seg.dataset.v !== 'custom';
      }
      var wd = e.target.closest('.wd');
      if (wd) { wd.classList.toggle('on'); wd.setAttribute('aria-pressed', wd.classList.contains('on')); }
    });
    return function read() {
      var type = box.dataset.type;
      var days = T.$$('.wd.on', box).map(function (b) { return +b.dataset.wd; });
      return { type: type, days: type === 'custom' ? days : [] };
    };
  };

  /* ---------- Panoya kopyala (file:// için yedekli) ---------- */
  UI.copy = function (text, msg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* yok say */ }
      ta.remove();
    }
    try {
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).catch(fallback);
      else fallback();
    } catch (e) { fallback(); }
    UI.toast(msg || 'Kod kopyalandı', { icon: 'copy' });
  };

  /* ---------- Boş durum illüstrasyonları ---------- */
  UI.empty = function (kind, title, text, action) {
    var art = {
      tasks: '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="22" y="10" width="76" height="70" rx="10" class="e-paper"/><path d="M36 30h40M36 44h32M36 58h24" class="e-line"/><circle cx="88" cy="66" r="14" class="e-acc"/><path d="M82 66l4 4 8-8" class="e-check"/></svg>',
      groups: '<svg viewBox="0 0 120 90" aria-hidden="true"><circle cx="44" cy="40" r="16" class="e-paper"/><circle cx="76" cy="40" r="16" class="e-paper"/><path d="M20 80c4-14 14-20 24-20s20 6 24 20M52 80c4-14 14-20 24-20s20 6 24 20" class="e-line"/><circle cx="60" cy="18" r="7" class="e-acc"/></svg>',
      chat: '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="16" y="14" width="62" height="40" rx="14" class="e-paper"/><rect x="44" y="40" width="60" height="36" rx="14" class="e-acc"/><path d="M30 30h34M30 40h22" class="e-line"/></svg>',
      bell: '<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M60 14c-14 0-22 10-22 24 0 18-8 24-8 24h60s-8-6-8-24c0-14-8-24-22-24z" class="e-paper"/><circle cx="60" cy="72" r="6" class="e-acc"/></svg>'
    }[kind] || '';
    return '<div class="empty">' + art + '<h3>' + T.esc(title) + '</h3><p>' + text + '</p>' + (action || '') + '</div>';
  };
})(window.T);
