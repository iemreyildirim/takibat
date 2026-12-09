/* ==========================================================================
   Takibat prototip — app.js
   Hash tabanlı yönlendirici, sekme çubuğu, demo düğmesi, masaüstü yan panel,
   global olay delegasyonu (data-action) ve uzun basma (not ekle).
   Rotalar:
     #/welcome  #/onboarding/1|2  #/today  #/groups/mine|discover
     #/group/:id/tasks|chat|report|members|settings|me
     #/reports/all|:gid  #/profile  #/notifs  #/create  #/created/:id
   ========================================================================== */
(function (T) {
  'use strict';
  var Q = T.Q, UI = T.UI;
  var lastKey = null;

  function parse() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean).map(decodeURIComponent);
    return { name: parts[0] || 'today', args: parts.slice(1) };
  }

  var TABS = [
    { id: 'today', href: '#/today', icon: 'sun', label: 'Bugün' },
    { id: 'groups', href: '#/groups/mine', icon: 'users', label: 'Gruplar' },
    { id: 'plus' },
    { id: 'reports', href: '#/reports/all', icon: 'chart', label: 'Raporlar' },
    { id: 'profile', href: '#/profile', icon: 'user', label: 'Profil' }
  ];

  function renderTabbar(active, hidden) {
    var bar = T.$('#tabbar');
    bar.hidden = !!hidden;
    if (hidden) return;
    var uid = Q.meId();
    var groupBadge = Q.adminPending(uid).length + Q.sharedGroupsOf(uid).reduce(function (n, g) { return n + (Q.unread(g.id, uid) ? 1 : 0); }, 0);
    bar.innerHTML = TABS.map(function (t) {
      if (t.id === 'plus') return '<button type="button" class="tab-plus" data-action="plus" aria-label="Ekle: görev, grup, kodla katıl">' + T.icon('plus', 26) + '</button>';
      var on = t.id === active;
      return '<a class="tab' + (on ? ' on' : '') + '" href="' + t.href + '"' + (on ? ' aria-current="page"' : '') + '>' + T.icon(t.icon, 23) +
        '<span>' + t.label + '</span>' + (t.id === 'groups' && groupBadge ? '<i class="tab-badge" aria-label="yeni"></i>' : '') + '</a>';
    }).join('');
  }

  function renderDemoPill(hidden) {
    var pill = T.$('#demoPill');
    pill.hidden = !!hidden;
    var u = Q.me();
    pill.innerHTML = '<span class="demo-tag">Demo</span>' + UI.userAv(u, 22) + '<span class="demo-name">' + T.esc(u.name.split(' ')[0]) + '</span>' + T.icon('down', 14);
    pill.setAttribute('aria-label', 'Demo menüsü — aktif kullanıcı ' + u.name);
  }

  /* Masaüstü yan paneli: prototip açıklaması + hızlı kullanıcı değişimi */
  function renderSide() {
    var side = T.$('#side');
    if (!side || getComputedStyle(side).display === 'none') return;
    var u = Q.me();
    var users = Object.keys(T.state.users).map(function (k) { return T.state.users[k]; });
    side.innerHTML = '<div class="side-inner">' +
      '<p class="eyebrow">Tıklanabilir prototip</p><h1 class="display">Takibat</h1>' +
      '<p class="side-lead">Günlük görev ve alışkanlık takibi — kişisel alan, gruplar, takma adla katılım, gizlilik ayarları ve raporlar. Tüm veriler sahte ve bu tarayıcıda saklanır.</p>' +
      '<div class="side-card"><p class="eyebrow">Aktif kullanıcı</p><div class="side-user">' + UI.userAv(u, 44) + '<div><b>' + T.esc(u.name) + '</b><small>' + T.esc(T.roleSummary(u.id)) + '</small></div></div></div>' +
      '<p class="eyebrow">Hızlı geçiş</p><div class="side-users">' + users.map(function (x) {
        return '<button type="button" class="side-u' + (x.id === u.id ? ' on' : '') + '" data-action="switchUser" data-uid="' + x.id + '" title="' + T.esc(x.name + ' — ' + T.roleSummary(x.id)) + '">' + UI.userAv(x, 34) + '<span>' + T.esc(x.name.split(' ')[0]) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="eyebrow">Denenecekler</p><ol class="side-steps">' +
      '<li>Bugün’de son görevi işaretle → konfeti ve seri alevi.</li>' +
      '<li><b>Zeynep</b>’e geç: “Gece Kuşu” takma adıyla gizli kimlik.</li>' +
      '<li><b>Elif</b> olarak Kitap grubunda “Üyeler birbirini görebilsin”i aç/kapat; Ayşe’ye geçip farkı gör.</li>' +
      '<li><b>Ahmet</b> (Yönetici): Üyeler sekmesinde Can’ın isteğini kabul et, ardından Can’a geç.</li>' +
      '<li>Ofis Fit’te geçmiş günler kilitli; Yazılım’da 7 gün açık.</li>' +
      '<li>Raporlar → grup seç → görev ve üye detaylarına dokun.</li></ol>' +
      '<button type="button" class="btn ghost sm" data-action="resetDemo">' + T.icon('refresh', 16) + 'Demo verisini sıfırla</button></div>';
  }

  var App = T.App = {};
  App.render = function () {
    var r = parse();
    if (!T.state.welcomed && r.name !== 'welcome' && r.name !== 'onboarding') { location.replace('#/welcome'); return; }
    var view = T.Views[r.name];
    if (!view) { location.replace('#/today'); return; }
    if (view.guard) {
      var gr = view.guard(r.args);
      if (gr) {
        if (gr.msg) UI.toast(gr.msg, { icon: 'info' });
        location.replace(gr.to);
        return;
      }
    }
    var key = location.hash;
    var same = key === lastKey;
    var scroller = T.$('#view');
    var st = scroller.scrollTop;
    T.ui.quietScrollUntil = Date.now() + 400;

    document.documentElement.setAttribute('data-theme', T.state.theme === 'dark' ? 'dark' : 'light');
    var meta = T.$('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', T.state.theme === 'dark' ? '#0F1A16' : '#F6F1E8');

    scroller.innerHTML = view.render(r.args);
    scroller.className = 'view ' + (view.cls ? view.cls(r.args) : '') + (same ? '' : ' enter') + (view.hideTabs ? ' no-tabs' : '');
    scroller.scrollTop = same ? st : 0;
    if (view.mount) view.mount(scroller, r.args, same);
    clearTimeout(App._enterT);
    if (!same) App._enterT = setTimeout(function () { scroller.classList.remove('enter'); }, 1400);
    T.Charts.animate(scroller);
    renderTabbar(view.tab, view.hideTabs);
    renderDemoPill(view.hideDemo);
    if (!same) T.$('#demoPill').classList.remove('tuck');
    renderSide();
    T.ui.just = null;
    if (!same) {
      var h1 = T.$('h1', scroller);
      document.title = 'Takibat — ' + (h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : 'Prototip');
    }
    lastKey = key;
  };

  /* ---------- Global olay delegasyonu ---------- */
  var suppressClick = false;
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    if (suppressClick) { suppressClick = false; e.preventDefault(); return; }
    if (el.disabled) return;
    var fn = T.A[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  /* Klavye: Enter/Space ile rol=button olmayan SVG hücreleri */
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('rect[data-action]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });

  /* Uzun basma: işaret kutusuna basılı tut → not ekle */
  var lpTimer = null;
  document.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.check[data-action=toggle]');
    if (!c) return;
    lpTimer = setTimeout(function () {
      lpTimer = null;
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 700);
      if (navigator.vibrate) navigator.vibrate(12);
      T.A.note(c);
    }, 550);
  });
  ['pointerup', 'pointerleave', 'pointercancel', 'pointermove'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (ev === 'pointermove' && lpTimer && (Math.abs(e.movementX) + Math.abs(e.movementY) < 6)) return;
      if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
    });
  });
  document.addEventListener('contextmenu', function (e) { if (e.target.closest('.check')) e.preventDefault(); });

  /* ---------- Güvenli animasyon kapısı ----------
     Animasyonlar yalnızca sayfa görünürken açılır; gizlenince kapanır (içerik görünür kalır). */
  var root = document.documentElement;
  function syncAnim() {
    if (document.visibilityState === 'visible') requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('anim-ok'); }); });
    else root.classList.remove('anim-ok');
  }
  document.addEventListener('visibilitychange', syncAnim);

  /* ---------- Başlat ---------- */
  T.Store.load();
  T.$('#demoPill').addEventListener('click', function () { T.A.demo(); });
  /* Demo düğmesi içerikle çakışmasın: aşağı kaydırınca gizlen, yukarı kaydırınca geri gel */
  document.addEventListener('scroll', function (e) {
    var el = e.target;
    if (!el || !el.classList || !(el.id === 'view' || el.id === 'chatList')) return;
    var st = el.scrollTop, last = el._lastSt || 0, pill = T.$('#demoPill');
    el._lastSt = st;
    if (Date.now() < (T.ui.quietScrollUntil || 0)) return; /* programatik kaydırmaları yok say */
    if (st > 40 && st > last + 3) pill.classList.add('tuck');
    else if (st < last - 3 || st <= 40) pill.classList.remove('tuck');
  }, true);
  window.addEventListener('hashchange', function () {
    /* Rota değişince açık alt sayfaları kapat (geri tuşu = sheet kapat) */
    UI.closeAll();
    App.render();
  });
  window.addEventListener('resize', function () { renderSide(); });
  if (!location.hash) location.replace(T.state.welcomed ? '#/today' : '#/welcome');
  App.render();
  syncAnim();
})(window.T);
