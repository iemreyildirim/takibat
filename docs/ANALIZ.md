# Takibat — Gereksinim Analizi

> Günlük görev / alışkanlık takibi. Kişisel kullanım + gruplar, gruplarda yönetici/üye rolleri, gizli kimlik, geçmiş, raporlama ve grup sohbeti.

---

## 1. Ürün özeti

| Konu | Karar |
|---|---|
| Temel birim | **Günlük görev** (her gün yeniden "yapıldı / yapılmadı" olarak işaretlenen tekrarlı madde) |
| Bağlam | Görevler ya **Kişisel alan**a (sadece sahibi görür) ya da bir **Grup**a aittir. Gruplar tamamen bağımsızdır. |
| Roller | Rol **kullanıcıya değil üyeliğe** bağlıdır: aynı kişi A grubunda Yönetici, B grubunda Üye olabilir. |
| Kimlik | Her üyelikte ayrı seçilir: *gerçek ad* veya *takma ad*. |
| Platform | Önce mobil uyumlu web (PWA), sonra native mobil. |

Kişisel alanı teknik olarak "tek üyeli, katılıma kapalı grup" gibi modellemek kodu ciddi biçimde sadeleştirir: aynı görev, işaretleme, geçmiş ve rapor motoru iki durumda da çalışır.

---

## 2. Aktörler ve roller

| Aktör | Tanım |
|---|---|
| **Ziyaretçi** | Profili var, gruba üye değil. Keşfet listesinde grupları ve açıklamalarını görebilir, kod olmadan katılamaz, yöneticiye istek gönderebilir. |
| **Üye** | Gruba katılmış kişi. Görevlerini işaretler, sohbete yazar, izin verilen raporları görür. |
| **Yönetici** | Grubu oluşturan (veya devralan) kişi. Üyenin tüm yetkileri + yönetim yetkileri. Gruba 1 adet. |

### Yetki matrisi

| Eylem | Üye | Yönetici |
|---|:-:|:-:|
| Kendi günlük görevlerini işaretleme | ✅ | ✅ |
| Kendi geçmişini görme | ✅ | ✅ |
| Geçmiş günü işaretleme | ⚙️ ayara bağlı | ⚙️ ayara bağlı (*) |
| Görev ekleme / düzenleme / silme | ❌ | ✅ |
| Diğer üyelerin durumunu görme | ⚙️ ayara bağlı | ✅ her zaman |
| Lider tablosu / üye karşılaştırması | ⚙️ ayara bağlı | ✅ |
| Grup genel (anonim) istatistikleri | ✅ | ✅ |
| Sohbete mesaj yazma | ✅ | ✅ |
| Grup kodunu görme / kopyalama | ⚙️ ayara bağlı (§9) | ✅ |
| Kodu yenileme, üye çıkarma, yöneticiliği devretme | ❌ | ✅ |
| Mesajı duyuru olarak sabitleme / her mesajı silme | ❌ | ✅ |
| Mazeretli gün işaretleme | ⚙️ ayara bağlı | ⚙️ ayara bağlı |
| Katılım isteklerini kabul/ret | ❌ | ✅ |
| Grup ayarları | ❌ | ✅ |

(*) Yöneticinin kendi geçmişine ayarı aşarak dokunabilmesi güven sorunu yaratır; prototipte yönetici de aynı kurala tabidir.

---

## 3. Gereksinimlerin ayrıştırılması

| # | Gereksinim | Not / Netleştirme |
|---|---|---|
| 1 | Günlük görev takibi | Görev her gün sıfırlanır; tamamlanma **(üye, görev, tarih)** üçlüsü olarak saklanır. |
| 2 | Her grubun bir yöneticisi | Yönetici gruptan ayrılmak isterse önce devretmeli (yoksa grup sahipsiz kalır). |
| 3 | Görev ekle/değiştir/kaldır | **Silme = arşivleme.** Geçmiş raporlar bozulmamalı. Başlık değişirse geçmiş kayıtlar aynı görev kimliğine bağlı kalır. |
| 4 | Üyeler işaretler | Bir günde tek durum: yapıldı / yapılmadı (ileride "kısmen", sayısal hedef eklenebilir). |
| 5 | Gerçek ad / takma ad | Takma ad grup içinde benzersiz olmalı. Gizli kimlik avatarı otomatik üretilir. |
| 6–9 | Çoklu grup, çoklu rol | Üyelik tablosunda `role` alanı. |
| 10 | Yönetici de görev yapar | Yönetici normal üye gibi istatistiğe dahildir. |
| 11 | Herkes kendi geçmişini görür | Takvim / tarih şeridi ile. |
| 12 | Yönetici herkesin tüm geçmişini görür | Üye × gün matrisi. |
| 13 | Karşılaştırmayı gizleme | `members_can_see_others` ayarı. Kapalıyken üye sadece kendini + anonim grup ortalamasını görür. |
| 14 | Geçmişe dönük düzenleme ayarı | Basit aç/kapa yerine **gün penceresi** kullanılır: Kapalı / 1 / 3 / 7 gün / Sınırsız. |
| 15 | Görsel raporlar | Bkz. §6. Tüm raporlar #13 ve #14'teki izin katmanından geçer. |
| 16 | Kişisel takip + gruplar | Kişisel alan her profilde otomatik oluşur. |
| 17 | Kodla katılım, keşif, istek | Bkz. §5. |
| 18 | Grup sohbeti | Tüm üyeler okur/yazar; takma adlılar takma adıyla görünür. |
| + | Benzersiz grup kodu + kopyalama | Örn. `TKB-7K2Q9`; karışan karakterler (0/O, 1/I) hariç; yenilenebilir. |

---

## 4. Veri modeli (öneri)

```
User            id, real_name, email/phone, avatar_color, created_at, timezone
Group           id, name, description, emoji, color, is_personal, owner_id,
                join_code, is_discoverable, created_at
GroupSettings   group_id, members_can_see_others (bool),
                retro_edit_days (0 | 1 | 3 | 7 | null=sınırsız), chat_enabled
Membership      id, group_id, user_id, role (admin|member),
                identity_mode (real|alias), alias, alias_avatar_seed,
                joined_at, left_at
Task            id, group_id, title, description, emoji, target_text,
                sort_order, created_at, archived_at
Completion      membership_id, task_id, date (YYYY-MM-DD, grubun saat diliminde),
                done (bool), updated_at, updated_by
JoinRequest     id, group_id, user_id, message, status (pending|accepted|rejected),
                created_at, decided_at
Message         id, group_id, membership_id, body, created_at, edited_at, deleted_at
```

Önemli kararlar:
- **Completion üyeliğe bağlanır, kullanıcıya değil** → takma ad gizliliği DB seviyesinde korunabilir, kişi gruptan çıkıp tekrar girerse geçmiş ayrılabilir.
- **Görevin geçerlilik aralığı** (`created_at` → `archived_at`) rapor paydasını belirler: bir göreve eklenmeden önceki günler "yapılmadı" sayılmamalı.
- Üyenin `joined_at` öncesi günleri de paydaya girmemeli.

---

## 5. Kritik akışlar

### 5.1 Grup oluşturma
Ad + açıklama + emoji/renk → (isteğe bağlı) ilk görevler → kimlik seçimi → **Grup kodu ekranı** (büyük kod, *Kopyala*, *Paylaş*).

### 5.2 Kodla katılma
Kod gir → grup önizlemesi (ad, açıklama, üye sayısı, yönetici) → **kimlik seçimi** (gerçek ad / takma ad) → katıl.

### 5.3 Keşif + istek
Keşfet listesinde ara → grup kartı (açıklama görünür, *Katıl* yok) → **Yöneticiye istek gönder** (kısa mesaj) → yöneticide "Katılım istekleri" rozeti → Kabul / Ret → kabulde kişiye bildirim + kimlik seçimi ile katılım.

### 5.4 Günlük işaretleme
Bugün ekranı tüm bağlamların görevlerini tek listede toplar. İşaretleme anında rapor/ring güncellenir; günün tüm görevleri bitince kutlama.

### 5.5 Geçmiş gün
Tarih şeridinden geçmiş gün seçilir → pencere içindeyse düzenlenebilir, dışındaysa kilitli + açıklama metni.

---

## 6. Raporlama

İzin katmanı: `görüntüleyen = yönetici` **veya** `members_can_see_others = true` ise üye bazlı raporlar açık; aksi halde sadece "Benim" + anonim grup ortalaması.

| Rapor | Görsel | Kim görür |
|---|---|---|
| Tamamlama oranı (dönem) | Büyük halka (ring) | Herkes (kendisi) |
| Seri (streak) | Alev sayacı | Herkes |
| Isı haritası takvimi | GitHub tarzı | Kendisi / grup geneli |
| Günlük trend | Alan grafiği | Herkes |
| Görev performansı | Yatay çubuk: en iyi ↔ aksayan | Herkes (grup geneli anonim) |
| Lider tablosu | Podyum + liste | İzne bağlı |
| Görev bazlı en başarılılar | Görev → üye sıralaması | İzne bağlı |
| Üye × gün matrisi | ✓/✗ ızgara | Yönetici |
| Üye detayı | Üyenin ısı haritası + görev oranları | Yönetici / izne bağlı |
| Gruplar arası kişisel özet | Bağlam bazlı çubuklar | Kendisi |

Hesap tanımları (netleştirilmeli):
- **Tamamlama %** = yapılan / (aktif görev sayısı × üyenin gruptaki aktif gün sayısı).
- **Seri** = bugünden geriye, tüm görevlerin yapıldığı ardışık gün sayısı (bugün henüz bitmediyse dünden başlar).
- Hafta sonu / tatil günleri için ileride "dinlenme günü" seçeneği düşünülebilir.

---

## 7. Gizlilik ve güvenlik notları

- Takma adlı üyenin gerçek kimliği **diğer üyelere** hiçbir API yanıtında dönmemeli (sadece UI'da gizlemek yetmez).
- Takma adlı üyenin gerçek kimliğini **yönetici dahil kimse göremez** (§9). Not: istekle katılan kişiyi yönetici istek anında tanıyabilir; bu kullanıcıya istek ekranında belirtilir.
- Grup kodu tahmin edilemez olmalı + kodla katılma denemelerine hız sınırı (brute-force).
- Kod yenilendiğinde eski kod geçersiz olur; mevcut üyeler etkilenmez.
- Sohbet: yönetici mesaj silebilmeli, üye engelleme / gruptan çıkarma.

---

## 8. Kenar durumlar

1. **Gün sınırı / saat dilimi**: Farklı saat dilimlerindeki üyeler. Öneri: grubun saat dilimi esas alınır.
2. Görev gün ortasında eklenirse o gün paydaya dahil mi? Öneri: eklendiği gün dahil, öncesi değil.
3. Görev silinip geri alınırsa (arşivden çıkarma).
4. Üye ayrılıp tekrar katılırsa geçmiş verisi.
5. Yönetici hesabını silerse → otomatik devir (en eski üye) ya da grubun arşivlenmesi.
6. Geçmiş düzenleme ayarı kısıtlandığında daha önce girilmiş veriler korunur.
7. Aynı takma adın iki kişi tarafından istenmesi.
8. Çok kalabalık gruplar (100+ üye) için matris ve lider tablosunda sayfalama.

---

## 9. Taslakta olmayan, tarafımızca tamamlanan kararlar

Taslaktaki boşluklar aşağıdaki gibi, ürünün geri kalanıyla en uyumlu olacak şekilde kararlaştırıldı (prototipte uygulanmıştır):

| # | Konu | Karar |
|---|---|---|
| 1 | Takma adlı üyenin gerçek kimliği | **Yönetici dahil kimse göremez.** Katılım ekranında açıkça yazılır. (Gizlilik vaadi tutarlı olur.) |
| 2 | Grup kodunu kim paylaşır | Varsayılan sadece yönetici. Ayar: *"Üyeler davet kodunu görebilsin"*. |
| 3 | Yönetici sayısı | Tek yönetici. **Yöneticiliği devret** ile başka üyeye aktarılır; yönetici devretmeden ayrılamaz. |
| 4 | Görev tekrarı | *Her gün / Hafta içi / Özel günler*. Planlı olmayan gün rapor paydasına girmez. |
| 5 | Görev tipi | Yapıldı/yapılmadı + isteğe bağlı hedef metni ("20 sayfa") + işaretlerken **kısa not**. Sayısal ölçüm ileriki sürüme. |
| 6 | Keşfet görünürlüğü | Ayar: *"Keşfet'te listelensin"*. Kapalıysa grup sadece kodla bulunur. |
| 7 | Hatırlatıcı | Profilde *Günlük hatırlatıcı* + saat. Bildirim merkezinde "Bugün 2 görevin kaldı". |
| 8 | Başka gruplardaki raporlar | Kişi **üye olduğu her grupta** o grubun izinleri dahilinde rapor görür; profilde tüm gruplarını kapsayan kişisel özet vardır. |
| 9 | Hastalık / seyahat | **Mazeretli gün**: oran ve seriden düşülür, seriyi bozmaz. Yönetici ayardan kapatabilir. |
| 10 | Duyurular | Yönetici bir sohbet mesajını **Duyuru** olarak sabitleyebilir; Görevler sekmesinde de bant olarak görünür. Ayar: *Sohbet kapalı* = sadece yönetici yazar (duyuru modu). |
| 11 | Moderasyon | Yönetici üye çıkarabilir, her mesajı silebilir; üye kendi mesajını silebilir, gruptan ayrılabilir. |
| 12 | Takma ad çakışması | Grup içinde benzersiz; çakışmada satır içi uyarı. |
| 13 | Bildirim merkezi | İstek kabul/ret, yeni görev, yeni duyuru, katılım isteği (yönetici), hatırlatma. |
| 14 | Motivasyon | Rozetler: 7/30 gün seri, Mükemmel hafta, İlk grup. Gün tamamlanınca kutlama animasyonu. |
| 15 | Grubu kapatma | Yönetici grubu **arşivleyebilir** (veri silinmez, salt okunur olur). |
| 16 | Gruptan ayrılma / çıkarılma | **Yumuşak ayrılma**: üyelik silinmez, geçmiş raporlarda "ayrıldı" etiketiyle kalır. Tekrar katılınca aynı üyelik ve geçmiş geri gelir; uzak kalınan günler oranı düşürmez. |
| 17 | Kimlik değiştirme | Takma ad ↔ gerçek ad geçişinde açık uyarı + onay. Sohbet mesajları gönderildiği andaki kimlikle kalır (anlık görüntü). |
| 18 | Takma ad rezervasyonu | Bir grupta bir kez kullanılmış takma ad başka üyeye verilmez (eski mesajların karışmaması için). |
| 19 | "Bugün" raporlarda | Gün bitmeden başarısızlık sayılmaz; matriste **Bekliyor** olarak görünür, oran ve trend dünü baz alır. |
| 20 | Aksayan görev | Sıralamaya değil eşiğe göre: en az 5 planlı gün ve (%70 altı **veya** ortalamanın 15 puan altı ve %80 altı). |
| 21 | Türkçe ekler | Grup/kişi adlarına ek ünlü uyumuna göre üretilir (Kulübü'ne, Koşu'ya, 5K'ya, Grup 2'ye). |

## 10. Teknik yol haritası önerisi

| Aşama | İçerik |
|---|---|
| **0 — Prototip (bu repo)** | HTML/CSS/JS, mock veri, localStorage. Akışların ve izinlerin doğrulanması. |
| **1 — Web MVP** | Next.js (App Router) + TypeScript, Postgres (Supabase veya Neon) + Prisma/Drizzle, Auth (e-posta/OTP), sohbet için Supabase Realtime veya WebSocket. Satır düzeyi güvenlik (RLS) ile izin katmanı DB'de. PWA (ana ekrana ekle, push bildirim). |
| **2 — Mobil** | Expo / React Native; API ve iş kuralları paylaşılır. |
| **3 — Gelişmiş** | Sayısal hedefler, hatırlatıcılar, rozetler, dışa aktarma (PDF/CSV), çoklu yönetici. |

Raporlar için öneri: günlük toplamları (grup/üye/görev bazlı) gece çalışan bir iş veya materialized view ile önceden hesaplamak; ısı haritası ve trend sorguları hızlı olur.
