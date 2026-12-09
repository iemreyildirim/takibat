/* ==========================================================================
   Takibat prototip — util.js
   Ortak yardımcılar: seeded RNG, tarih işlemleri (Türkçe), HTML kaçış,
   ikon seti. Tüm modüller global `T` nesnesine bağlanır (file:// uyumlu,
   ES module yok).
   ========================================================================== */
window.T = window.T || {};

(function (T) {
  'use strict';

  /* ---------- Deterministik rastgele sayı üreteci (mulberry32) ---------- */
  T.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* FNV-1a string hash — avatar renkleri vb. için */
  T.hash = function (str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  /* ---------- Tarih yardımcıları — anahtar biçimi 'YYYY-MM-DD' (yerel) ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  T.dk = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  T.parse = function (k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
  T.today = function () { return T.dk(new Date()); };
  T.addDays = function (k, n) { var d = T.parse(k); d.setDate(d.getDate() + n); return T.dk(d); };
  /* a - b gün farkı */
  T.diff = function (a, b) { return Math.round((T.parse(a) - T.parse(b)) / 864e5); };
  /* `end` ile biten n günlük anahtar dizisi (eskiden yeniye) */
  T.days = function (n, end) {
    end = end || T.today();
    var out = [];
    for (var i = n - 1; i >= 0; i--) out.push(T.addDays(end, -i));
    return out;
  };
  /* Pazartesi=0 … Pazar=6 */
  T.wd = function (k) { return (T.parse(k).getDay() + 6) % 7; };
  T.isWeekend = function (k) { return T.wd(k) >= 5; };

  T.WD_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  T.WD_2 = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']; // iki harfli, belirsizlik yok
  T.WD_LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  T.MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  T.MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

  T.fmtLong = function (k) { var d = T.parse(k); return d.getDate() + ' ' + T.MONTHS[d.getMonth()] + ' ' + T.WD_LONG[T.wd(k)]; };
  T.fmtShort = function (k) { var d = T.parse(k); return d.getDate() + ' ' + T.MONTHS_SHORT[d.getMonth()]; };
  T.relDay = function (k) {
    var d = T.diff(T.today(), k);
    if (d === 0) return 'Bugün';
    if (d === 1) return 'Dün';
    return T.fmtLong(k);
  };
  T.fmtTime = function (ts) { var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  T.relTime = function (ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return 'şimdi';
    if (m < 60) return m + ' dk önce';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' sa önce';
    var d = Math.round(h / 24);
    return d === 1 ? 'dün' : d + ' gün önce';
  };

  /* ---------- Metin ---------- */
  T.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  T.initials = function (name) {
    var p = String(name || '?').trim().split(/\s+/);
    var s = (p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '');
    return s.toLocaleUpperCase('tr-TR');
  };
  T.up = function (s) { return String(s || '').toLocaleUpperCase('tr-TR'); };
  T.low = function (s) { return String(s || '').toLocaleLowerCase('tr-TR'); };

  /* ---------- Türkçe hal ekleri (ünlü uyumu + kaynaştırma + ünsüz benzeşmesi) ----------
     T.ek(ad, tür, o)
       tür: 'e'  yönelme  (Ahmet Yılmaz’a, Ayşe’ye, Sabah Rutini Kulübü’ne)
            'de' bulunma  (Öztürk’te, Kulübü’nde, Kaya’da)
            'den' ayrılma (Öztürk’ten, Kulübü’nden)
            'in' ilgi     (Ahmet’in, Ayşe’nin, Kulübü’nün)
            'i'  belirtme (Ahmet’i, Ayşe’yi, Kulübü’nü)
       o.poss: ad 3. tekil iyelikle biten bir tamlama mı (n kaynaştırması)? Verilmezse yalnızca
               son kelime -sı/-si/-su/-sü ile bitiyorsa ya da bilinen bir tamlama başı ise
               (kulübü, ekibi, grubu, takımı …) iyelikli sayılır; aksi hâlde normal kural.
       o.proper: false ise kesme işareti konmaz.
       Rakamla biten adlar son sayının okunuşuna göre (2 → iki → ’ye; 50 → elli → ’ye),
       büyük harf kısaltmalar harf adına göre (K → ka → ’ya; THY → ye → ’ye) çekimlenir.

     Öz-sınama tablosu (T.ekSelfTest() ile doğrulanır):
       Sabah Rutini Kulübü + e  → Sabah Rutini Kulübü’ne      Kitap Okuma Halkası + e → Halkası’na
       Ofis Fit Ekibi + e       → Ofis Fit Ekibi’ne           Akşam Yürüyüşü + e     → Akşam Yürüyüşü’ne
       Yazılım Öğrenme Grubu+de → …Grubu’nda                  Yılmaz Ailesi + e      → Yılmaz Ailesi’ne
       Sabah 5K Koşu + e        → Sabah 5K Koşu’ya            Sessiz Martı + e       → Sessiz Martı’ya
       Ahmet Yılmaz + e         → Ahmet Yılmaz’a              Mehmet Öztürk + de     → Mehmet Öztürk’te
       Zeynep Kaya + e          → Zeynep Kaya’ya              Can Koç + de           → Can Koç’ta
       Ayşe + in                → Ayşe’nin                    Ahmet + i              → Ahmet’i
       Takibat Test 2 + e       → Takibat Test 2’ye           Grup 5 + e             → Grup 5’e
       Sınıf 10 + de            → Sınıf 10’da                 Kulüp 40 + e           → Kulüp 40’a
       Sabah 5K + e             → Sabah 5K’ya                 THY + e                → THY’ye
       Grup 100 + in            → Grup 100’ün                 Ekip 3 + de            → Ekip 3’te
       Ilık Su + e              → Ilık Su’ya                  Deniz Ersu + e         → Deniz Ersu’ya
       Akşam Odası + e          → Akşam Odası’na              Dil Kursu + de         → Dil Kursu’nda */
  var VOW = 'aeıioöuü';
  var POSS_HEADS = ['kulübü', 'kulubu', 'ekibi', 'grubu', 'takımı', 'okulu', 'halkası', 'evi', 'odası', 'ailesi', 'derneği', 'topluluğu',
    'çevresi', 'sınıfı', 'kursu', 'birliği', 'vakfı', 'meclisi', 'yürüyüşü', 'saati', 'rutini', 'programı', 'kampı', 'atölyesi', 'kuşu', 'baykuşu'];
  var DIGIT = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  var TENS = { 1: 'on', 2: 'yirmi', 3: 'otuz', 4: 'kırk', 5: 'elli', 6: 'altmış', 7: 'yetmiş', 8: 'seksen', 9: 'doksan' };
  var LETTER = { A: 'a', B: 'be', C: 'ce', 'Ç': 'çe', D: 'de', E: 'e', F: 'fe', G: 'ge', 'Ğ': 'e', H: 'he', I: 'ı', 'İ': 'i', J: 'je', K: 'ka', L: 'le',
    M: 'me', N: 'ne', O: 'o', 'Ö': 'ö', P: 'pe', Q: 'kü', R: 're', S: 'se', 'Ş': 'şe', T: 'te', U: 'u', 'Ü': 'ü', V: 've', W: 've', X: 'iks', Y: 'ye', Z: 'ze' };
  function numberReading(n) {
    if (n === 0) return 'sıfır';
    if (n % 10) return DIGIT[n % 10];
    if (n % 100) return TENS[(n % 100) / 10];
    if (n % 1000) return 'yüz';
    if (n % 1000000) return 'bin';
    return 'milyon';
  }
  /* Ekin bağlanacağı "okunuş" ve iyelik durumu */
  function reading(w, o) {
    var trimmed = w.replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşü]+$/, '');
    var num = trimmed.match(/(\d+)$/);
    if (num) return { read: numberReading(parseInt(num[1], 10)), poss: false };
    var tail = trimmed.match(/([A-Za-zÇĞİÖŞÜçğıöşü]+)$/);
    var token = (trimmed.match(/(\S+)$/) || ['', ''])[1];
    if (tail) {
      var letters = tail[1];
      var isUpper = letters === T.up(letters) && letters !== T.low(letters);
      /* Kısaltma: tamamı büyük harf ve (en az 2 harf ya da rakamdan sonra gelen tek harf) */
      if (isUpper && (letters.length >= 2 || /\d$/.test(token.slice(0, token.length - letters.length)))) {
        return { read: LETTER[letters.charAt(letters.length - 1)] || T.low(letters), poss: false };
      }
    }
    var low = T.low(trimmed);
    var last = low.split(/\s+/).pop();
    /* İyelik: bilinen tamlama başı YA DA uzun bir kelimede ünlüden sonra gelen -sı/-si/-su/-sü
       (halkası, ailesi, odası). Tek heceli kökler (su) ve ünsüzden sonra gelenler (Ersu) iyelik değildir. */
    var poss = o.poss != null ? o.poss : (POSS_HEADS.indexOf(last) >= 0 || (last.length > 3 && /[aeıioöuü]s[ıiuü]$/.test(last)));
    return { read: low, poss: poss };
  }
  T.ek = function (word, kind, o) {
    o = o || {};
    var w = String(word || '').trim();
    var r = reading(w, o);
    var low = r.read;
    var lastV = 'e';
    for (var i = low.length - 1; i >= 0; i--) if (VOW.indexOf(low.charAt(i)) >= 0) { lastV = low.charAt(i); break; }
    var lastCh = low.charAt(low.length - 1);
    var endsV = VOW.indexOf(lastCh) >= 0;
    var A = 'aıou'.indexOf(lastV) >= 0 ? 'a' : 'e';
    var I = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[lastV];
    var poss = endsV && r.poss;
    var D = 'fstkçşhp'.indexOf(lastCh) >= 0 ? 't' : 'd';
    var suf;
    switch (kind) {
      case 'e': suf = endsV ? (poss ? 'n' : 'y') + A : A; break;
      case 'de': suf = endsV ? (poss ? 'n' : '') + 'd' + A : D + A; break;
      case 'den': suf = endsV ? (poss ? 'n' : '') + 'd' + A + 'n' : D + A + 'n'; break;
      case 'in': suf = endsV ? 'n' + I + 'n' : I + 'n'; break;
      case 'i': suf = endsV ? (poss ? 'n' : 'y') + I : I; break;
      default: suf = '';
    }
    return w + (o.proper === false ? '' : '’') + suf;
  };
  /* Öz-sınama: yukarıdaki tabloyu doğrular; hatalı satırları döndürür */
  T.ekSelfTest = function () {
    var cases = [
      ['Sabah Rutini Kulübü', 'e', 'Sabah Rutini Kulübü’ne'], ['Kitap Okuma Halkası', 'e', 'Kitap Okuma Halkası’na'],
      ['Ofis Fit Ekibi', 'e', 'Ofis Fit Ekibi’ne'], ['Akşam Yürüyüşü', 'e', 'Akşam Yürüyüşü’ne'],
      ['Yazılım Öğrenme Grubu', 'de', 'Yazılım Öğrenme Grubu’nda'], ['Yılmaz Ailesi', 'e', 'Yılmaz Ailesi’ne'],
      ['Sabah 5K Koşu', 'e', 'Sabah 5K Koşu’ya'], ['Sessiz Martı', 'e', 'Sessiz Martı’ya'],
      ['Ahmet Yılmaz', 'e', 'Ahmet Yılmaz’a'], ['Mehmet Öztürk', 'de', 'Mehmet Öztürk’te'],
      ['Zeynep Kaya', 'e', 'Zeynep Kaya’ya'], ['Can Koç', 'de', 'Can Koç’ta'], ['Ayşe', 'in', 'Ayşe’nin'], ['Ahmet', 'i', 'Ahmet’i'],
      ['Takibat Test 2', 'e', 'Takibat Test 2’ye'], ['Grup 5', 'e', 'Grup 5’e'], ['Sınıf 10', 'de', 'Sınıf 10’da'], ['Kulüp 40', 'e', 'Kulüp 40’a'],
      ['Sabah 5K', 'e', 'Sabah 5K’ya'], ['THY', 'e', 'THY’ye'], ['Grup 100', 'in', 'Grup 100’ün'], ['Ekip 3', 'de', 'Ekip 3’te'],
      ['Gece Kuşu', 'e', 'Gece Kuşu’na'], ['Ilık Su', 'e', 'Ilık Su’ya'], ['Deniz Ersu', 'e', 'Deniz Ersu’ya'], ['Mavi Su', 'de', 'Mavi Su’da'],
      ['Akşam Odası', 'e', 'Akşam Odası’na'], ['Dil Kursu', 'de', 'Dil Kursu’nda'], ['Kitap Okuma Halkası', 'in', 'Kitap Okuma Halkası’nın']
    ];
    return cases.filter(function (c) { return T.ek(c[0], c[1]) !== c[2]; }).map(function (c) { return c[0] + ' + ' + c[1] + ' → ' + T.ek(c[0], c[1]) + ' (beklenen ' + c[2] + ')'; });
  };

  T.uid = function (p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  T.pct = function (d, t) { return t ? Math.round((d / t) * 100) : null; };
  T.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* Katılım kodu: TKB-XXXXX (karışan karakterler yok) */
  T.CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  T.genCode = function (r) {
    r = r || Math.random;
    var s = '';
    for (var i = 0; i < 5; i++) s += T.CODE_CHARS.charAt(Math.floor(r() * T.CODE_CHARS.length));
    return 'TKB-' + s;
  };

  /* ---------- DOM ---------- */
  T.$ = function (sel, root) { return (root || document).querySelector(sel); };
  T.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  T.reducedMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ---------- İkon seti (24px, stroke tabanlı) ---------- */
  var P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    users: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20"/><circle cx="9" cy="7.5" r="3.6"/><path d="M22 20v-1.5a4 4 0 0 0-3-3.85M15.5 4.1a3.6 3.6 0 0 1 0 6.9"/>',
    chart: '<path d="M3.5 3.5v17h17"/><path d="M7.5 15l3.5-4.5 3 2.8 5-6.3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    crown: '<path d="M3.5 8.5l4.2 3.8L12 5.5l4.3 6.8 4.2-3.8-1.8 10h-13.4z"/>',
    mask: '<path d="M2.5 9.2C2.5 8 3.6 7 5.4 7c2.9 0 4.3 1.5 6.6 1.5S15.7 7 18.6 7c1.8 0 2.9 1 2.9 2.2 0 4-2.4 6.8-4.9 6.8-2 0-2.9-1.6-4.6-1.6S9.4 16 7.4 16C4.9 16 2.5 13.2 2.5 9.2z"/><path d="M6.8 11.3h2.4M14.8 11.3h2.4"/>',
    copy: '<rect x="9" y="9" width="11.5" height="11.5" rx="2.5"/><path d="M15 9V5.5A2 2 0 0 0 13 3.5H5.5a2 2 0 0 0-2 2V13a2 2 0 0 0 2 2H9"/>',
    refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.5-6"/><path d="M20.5 3.5v5h-5"/>',
    share: '<path d="M4.5 12.5v6a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6"/><path d="M16 7l-4-4-4 4M12 3v12"/>',
    back: '<path d="M15 18.5L8.5 12 15 5.5"/>',
    chev: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
    down: '<path d="M6 9.5l6 6 6-6"/>',
    sliders: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    chat: '<path d="M20.5 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.5A8 8 0 1 1 20.5 11.5z"/>',
    send: '<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.5 18-4-7.5L3 9.5z"/>',
    flame: '<path d="M12 21.5c4 0 7-2.6 7-6.8 0-3.4-2.1-5.6-3.9-7.8 0 2.4-1.4 3.9-2.9 3.9 0-3.4-1-6.3-3.9-8.8.5 3.4-1.5 5.4-2.9 7.8-1 1.6-1.4 3.2-1.4 4.9 0 4.2 3.5 6.8 8 6.8z"/>',
    x: '<path d="M17.5 6.5l-11 11M6.5 6.5l11 11"/>',
    edit: '<path d="M12.5 20h8"/><path d="M16.3 4.2a2 2 0 0 1 2.9 2.9L7.5 18.8l-4 1 1-4z"/>',
    trash: '<path d="M3.5 6.5h17M9 6.5V4.5h6v2M6 6.5l.9 13a2 2 0 0 0 2 1.9h6.2a2 2 0 0 0 2-1.9l.9-13"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20.5 20.5l-4.8-4.8"/>',
    key: '<circle cx="8" cy="15.5" r="4.5"/><path d="M11.2 12.3L20.5 3M17 6.5l2.5 2.5M14.5 9l2 2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M16 3v4M8 3v4M3.5 10.5h17"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    bell: '<path d="M18 8.5a6 6 0 0 0-12 0c0 6.5-2.5 8.5-2.5 8.5h17S18 15 18 8.5"/><path d="M13.7 20.5a2 2 0 0 1-3.4 0"/>',
    moon: '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/>',
    logout: '<path d="M9.5 20.5h-4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h4M16 16.5l4.5-4.5L16 7.5M20.5 12H9.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16.5v-5M12 8h.01"/>',
    inbox: '<path d="M21.5 12.5h-5.5l-2 3h-4l-2-3H2.5"/><path d="M5.8 5.5h12.4l3.3 7v5a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-5z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
    trophy: '<path d="M8 21h8M12 16.5V21M7 3.5h10v5.5a5 5 0 0 1-10 0z"/><path d="M17 5h3v1.5a3.5 3.5 0 0 1-3.5 3.5M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10"/>',
    pin: '<path d="M15 3.5l5.5 5.5-3.5 1.5-3 3 .5 4.5-1.5 1.5-4-4-4.5 4.5M9 10.5l-4-4 1.5-1.5 4.5.5 3-3z"/>',
    note: '<path d="M14.5 3.5h-8a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-10z"/><path d="M14.5 3.5v5h5M8.5 13h7M8.5 16.5h4.5"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    repeat: '<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-1a5 5 0 0 1 5-5h11M7 21.5l-3-3 3-3"/><path d="M20 12.5v1a5 5 0 0 1-5 5H4"/>',
    megaphone: '<path d="M3.5 10v4a1 1 0 0 0 1 1h2l9 5V4l-9 5h-2a1 1 0 0 0-1 1z"/><path d="M19 9a4 4 0 0 1 0 6M6.5 15l1.5 5h2.5"/>',
    userx: '<circle cx="9" cy="8" r="4"/><path d="M2.5 20.5a6.5 6.5 0 0 1 13 0M17 8l4 4M21 8l-4 4"/>',
    swap: '<path d="M7 4L3.5 7.5 7 11M3.5 7.5h13M17 13l3.5 3.5L17 20M20.5 16.5h-13"/>',
    archive: '<rect x="3" y="4" width="18" height="4.5" rx="1.5"/><path d="M5 8.5v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10M10 12.5h4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
    leaf: '<path d="M5 19.5C5 11 10 5 20 4.5 19.5 14.5 13.5 19.5 5 19.5z"/><path d="M5 19.5l8-8"/>'
  };
  T.icon = function (name, size, cls) {
    size = size || 20;
    var fill = name === 'flame' ? 'currentColor' : 'none';
    return '<svg class="ic ' + (cls || '') + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="' + fill +
      '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (P[name] || '') + '</svg>';
  };
})(window.T);
