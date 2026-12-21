# Özlük SQL Server sürümü – plan ve durum

Durum işaretleri: [ ] bekliyor · [~] kodlandı, sınanmadı · [x] sınandı ve birleştirildi · [!] engelli

## Dış bağımlılıklar
- [ ] IT: SQL Server (≥2019 önerilir), karma mod, TCP/IP+port, `Ozluk` boş DB (Turkish_CI_AS), `db_owner` giriş, sürüm/edition bilgisi
- [x] Arayüz kaynağı `ui-src/` (app/*.js, head.txt, tail.txt, build.py: yalnızca birleştirme, Node gerekmez)
- [ ] Kullanıcı: sınama için LocalDB veya IT sunucusu

## Kanıt çalışması (Dilim 0)
- [x] Tek exe, yönetici istemez, WebView2 sistem/sabit sürüm/ağ yolu → yerel kopya
- [x] GitHub Actions derlemesi yeşil
- [ ] SQL bağlantı, şema, çakışma, büyük dosya, çoklu kullanıcı sınamaları (sunucu bekleniyor)

## Dilimler (her biri tek başına derlenir ve sınanabilir)
Ayrıntı, modül eşleşmesi ve bitiş ölçütleri: `docs/DILIMLER.md`.
SQL gerektirmeyen dilimler sunucudan bağımsız yazılır. Tahmin haftadır, tek geliştirici + Claude.

| # | Dilim | SQL gerekir | Hafta | Durum |
|---|---|---|---|---|
| 1 | İskelet: klasör yapısı, arayüzün exe'ye gömülmesi, köprü komut tablosu, sürüm numarası, Actions yayın dosyası | hayır | 1 | [x] |
| 2b | Depo düzeni: `src/`, `tests/`, belgeler (README, MIMARI, ARAYUZ, SQL, GITHUB), C# birim testleri | hayır | 0,5 | [~] dal depo-duzeni |
| 1b | Gerçek arayüz (ui-src, build.py) Actions'ta birleştirilip exe'ye gömülür; eski veri katmanıyla çalışır. SQL sınama sayfası: `--sqltest` | hayır | 0,5 | [~] dal dilim-1b-gercek-arayuz |
| 2 | Şema: T-SQL betikleri (001_sema), migrator, "kur/yükselt" (şimdilik `--sqltest` sayfasında; gerçek yönetici ekranı Dilim 3-9) | yazım hayır, sınama evet | 1-2 | [~] dal dilim-2-sema, SINANMADI |
| 3 | Kimlik: Windows kimliği + `Authenticated Users` bağlantı izni (AD grubu iptal), roller, kapsam (RLS), sunucu kimlikli log, asgari sürüm kontrolü | evet | 2 | [x] sınandı 4.11.2026 (AD grubu planı 7.11.2026'da iptal; Authenticated Users kalıcı) |
| 4 | Okuma: **bellek kopyası** (sunucudan yetkili satırlar arayüzün sql.js tablosuna yüklenir; eşzamansız adaptör gerekmez), bağlantı ekranı, salt okunur | evet | 1 | [~] dal dilim-4-okuma, SQL kısmı SINANMADI |
| 5 | Personel yazma: ekleme, düzenleme, silme, toplu düzenleme, çakışma uyarısı (satır sürümü), sunucuda değişiklik geçmişi ve günlük | evet | 1-2 | [x] sınandı, birleşti |
| 6b | Organizasyon düzenleme: `sp_org_yaz` (005), yerel değişiklik farkı sunucuya; bölüm metni/ana hesap/masraf yeri değişimleri personel yazma hattından geçer | evet | 0,5 | [~] dal dilim-6b-organizasyon, SQL kısmı SINANMADI |
| 6a | Ayarlar: ortak (yönetici yazar) ve kişisel ayarlar sunucuda (`kullanici_ayar`, `sp_ayar_liste/yaz`); kurallar, durum grupları, belge listesi, tercihler, kayıtlı filtreler kalıcı | evet | 0,5 | [~] dal dilim-6-ayarlar, SQL kısmı SINANMADI |
| 6 | Organizasyon şeması, özel alanlar, durum grupları, belge kontrol listesi, kurallar | evet | 2-3 | [ ] |
| 7 | Belge ve fotoğraf, albüm, kart ve toplu çıktılar (belge yordamları 007, fotoğraf arka planda sürüm önbellekli) | evet | 2 | [~] dal dilim-7-belge-foto, SQL kısmı SINANMADI |
| 8 | İçe/dışa aktarma, bilgi talepleri, toplu düzenleme, mükerrer, veri sağlığı, imza föyü, takvim | evet | 3 | [ ] |
| 9a | Kullanıcılar ve yetkiler ekranı, kişiye özel yetki (sunucuda zorunlu), kartta rol rozeti | evet | 2 | [~] sınandı (11.11.2026) |
| 9b | İşlem günlüğü ve denetim raporu sunucudaki `islem_log`'dan (tarih aralığıyla, `log` yetkisi, kapsam süzgeci) | evet | 1 | [~] sınandı (11.11.2026) |
| 9d | Sol alttaki sunucu durum çubuğu kare bilgi kartına çevrildi (sunucu adı/veritabanı yalnızca yönetici; Kullanıcılar düğmesi Ayarlar'da) | evet | 1 | [~] sınandı (11.11.2026) |
| 9c | Ayar sekmeleri: Bilgi talebi şablonu açıldı; "Kullanıcılar ve güvenlik" uyarlandı (PIN/rol/kopya gizli); "Veri koruma" kapalı (yedek ve şifreleme SQL Server tarafında) | evet | 1 | [~] sınandı (11.11.2026) |
| 10 | `ozluk.db` → SQL taşıma aracı, doğrulama (sayı + hash), pilot, geri dönüş planı | evet | 2-3 | [ ] |
| 11 | Ekler: belge değişimi otomatik yenileme, asgari sürüm yönetici ekranı, gitleaks (CodeQL özel depoda ücretli: kullanılmaz) | kısmen | 0,5 | [~] sınandı (11.11.2026) |
| 11b | Outlook bağlantısı (klasik Outlook, COM): bilgi talebi taslağı ekli açılır; toplu taslak kaydı; otomatik gönderim yok | hayır | 0,5 | [~] kodlandı, Outlook ile sınama bekliyor |
| 11c | Durum kartı düzeltmeleri (kart boyutu, sunucu tipi, durum başlıkları, sunucu/veritabanı yalnız yönetici) | hayır | 0,5 | [~] kodlandı, birleşti; sınama bekliyor |
| 11d | Görünürlük (organizasyon+durum; kart sekmeleri ve özel alanlar), sessiz bağlanma (ortak bağlantı dosyası, sırayla bağlan/doğrula/sürüm/yetki), talepler rozeti, kullanıcı seçici, Outlook hata yedeği | hayır | 1 | [~] kodlandı, birleşti; sınama bekliyor |
| 13a | Belge türleri (açıklama, sıra, zorunlu, süreli, aktif), geçerlilik tarihi (şema 015), kapsam = Görünürlük › Belgeler. docs/BELGE-MODULU.md | kodlandı, birleşti; sınama bekliyor |
| 13b | Belge yeni sürüm, son 3 sürüm, geçmiş penceresi, günlük/değişiklik kaydı (şema 016) | sınandı (11.11.2026) |
| 13c | Belgeler sekmesi kart arayüzü (onaylı taslak): doluluk halkası, durum rengi, önizleme, süz, sürükle-bırak | sınandı (11.11.2026) |
| 13d | Toplu belge yükleme (dosya adından kişi+tür eşleştirme, önizleme/onay) ve zip indirme (Birim/Personel/Tür) | sınandı (11.11.2026). Dilim 13 kodlandı |
| 13e | Belge türü numarası + standart dosya adı + sayıyla toplu eşleştirme | sınandı (11.11.2026) |
| 13f | Belge resimleri özgün haliyle saklanır (küçültme kaldırıldı) | sınandı (11.11.2026) |
| 13h | Görünürlük→Özel alanlar, açılış ekranı, yetkisiz hesap kapısı, kart boşluğu | sınandı (11.11.2026) |
| 13g | Toplu belge düğmesi: Ayarlar › Belge kontrol listesi ve kart › Belgeler sekmesi (üst çubuktan kaldırıldı) | sınandı (11.11.2026) |
| 18 | Düzeltmeler: harmanlama (şema 023), medeni durum, kart kaydırma | sınandı (11.11.2026) |
| 17 | Ayar düzeni, kart sekmeleri, ekran yakınlaştırma | sınandı (11.11.2026) |
| 16 | Belge adı toplu standartlaştırma, fotoğraf kalitesi | sınandı (11.11.2026) |
| 14d | Personel fotoğraf/belge talebi (kalan: gizli alanın sunucuda saklanması = 14e) | sınandı (11.11.2026) |
| 14c | Onaysız düzenleme hakkı (kalan: e-posta bildirimi, belge/fotoğraf talebi, gizli alanın sunucuda saklanması) | sınandı (11.11.2026) |
| 15 | Acil kapatma, filtre sırası (Bölüm/Unvan/Durum/Masraf yeri), ayrılan dışlama, yazı kapsamı | sınandı (11.11.2026) |
| 14b | Değişiklik talebi, onay, alan hakları (14c: bildirim, belge/fotoğraf, onaysız hak) | sınandı (11.11.2026) |
| 14a | Personel rolü, kendi kartı (salt okunur); 14b güncelleme talebi + onay, 14c bildirim/belge | sınandı (11.11.2026) |
| 13j | Görünürlük tablo birleştirme, tek pencere (durum+birim) | sınandı (11.11.2026) |
| 13k | Veri sağlığı yerinde müdahale (düzelt, yoksay, mükerrer) | sınandı (11.11.2026) |
| 13i | Durum kartı menü hizası ve varsayılan küçük | sınandı (11.11.2026) |
| 13b | Belge yeni sürüm, son 3 sürüm, geçmiş penceresi, günlük/değişiklik kaydı (şema 016) | kodlandı, sınama bekliyor |
| 13c | Belgeler sekmesi kart arayüzü (onaylı taslak): doluluk halkası, durum rengi, önizleme, süz, sürükle-bırak | kodlandı, sınama bekliyor |
| 13d | Toplu belge yükleme (dosya adından kişi+tür eşleştirme, önizleme/onay) ve zip indirme (Birim/Personel/Tür) | kodlandı, sınama bekliyor. Dilim 13 kodlandı |
| 13e | Belge türü numarası + standart dosya adı + sayıyla toplu eşleştirme | kodlandı, sınama bekliyor |
| 13f | Belge resimleri özgün haliyle saklanır (küçültme kaldırıldı) | kodlandı, sınama bekliyor |
| 13h | Görünürlük→Özel alanlar, açılış ekranı, yetkisiz hesap kapısı, kart boşluğu | kodlandı, sınama bekliyor |
| 13g | Toplu belge düğmesi: Ayarlar › Belge kontrol listesi ve kart › Belgeler sekmesi (üst çubuktan kaldırıldı) | kodlandı, sınama bekliyor |
| 22 | Onay bekleyenler sekmesi + rozet, yüzen bağlantı paneli, cam tablolar, kurum varsayılanı kapsamı | kodlandı, sınama bekliyor |
| 23 | 13 düzeltme: vesikalık eşleştirme, WebView2 uyarısız e-posta/indirme, panel boyutlandırma + iğne, collation (SQL 025), kart ızgarası, zoom 85/95/elle | kodlandı, sınama bekliyor |
| 27 | Liste kontrolü: şirket bölüm listesi ↔ Özlük (sicil), olmayanlar için hızlı kayıt | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-27.md |
| 28 | Telefon rehberi: Google uyumlu .vcf (bayt katlama, dahili ayrı satır), isim ön eki; exe simgesi | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-28.md |
| 29 | Sütun başlığı menüsü (Excel tarzı sırala/filtrele); Genel analiz kartlarını sürükle-bırak sıralama | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-29.md |
| 30 | Bağlantı sınaması (ad çözümleme, ping, TCP port, yol izleme, SQL oturumu; BT raporu) | kodlandı; docs/test-dilim-30.md |
| 31 | Sütun menüsü genişliği (otomatik + sürükleyerek, hatırlanır) | kodlandı; docs/test-dilim-31.md |
| 32 | Düzeltmeler: sütun menüsü kaydırma, ayrılanlar varsayılan gizli, kişi bazlı belge zip | kodlandı; docs/test-dilim-32.md |
| 33 | SAT mimari çalışması | belge: docs/SAT-MIMARI.md |
| 35 | Satın Almalar: içe aktar (satinalma.db/Excel), Excel'e aktar, mükerrer SAT (SQL 027) | kodlandı; SQL sınanmadı; docs/test-dilim-35.md |
| 36 | Satın Almalar: İsimleri Düzelt (personel yazımına toplu çevirme; yeni SQL yok) | kodlandı; docs/test-dilim-36.md |
| 37 | Telefon rehberi: bölüm ağacı, devralan ön ek, tikle hariç tutma (ayar `rehber_bolum_onek`; yeni SQL yok) | kodlandı; docs/test-dilim-37.md |
| 40 | Satın Almalar: Silinenler/geri al (SQL 028), sabit tablo başlığı, kılavuz görüntüleri | kodlandı; SQL sınanmadı; docs/test-dilim-40.md |
| 41 | Personel albümü: 3 sekme, grup birleştirme (otomatik öner, çoklu seçim, geri al), hatırlama (ayar `album_birlestirme`; yeni SQL yok) | kodlandı; docs/test-dilim-41.md; PR bekliyor |
| 42 | Temizlik: ölü kod silindi, rehber "Ayrılanları dahil et" hatırlanır, albüm çıktı testi, kılavuz albüm resmi (yeni SQL yok) | kodlandı; docs/test-dilim-42.md; PR bekliyor |
| 34 | Satın Almalar sekmesi (SAT arayüzü; ekle/düzenle/kopyala/sil yalnız yönetici, İK görür; SQL 026) | kodlandı; SQL sınanmadı; docs/test-dilim-34.md |
| 26 | Telefon rehberi: Dışa aktar › .vcf / Outlook CSV / Google CSV (sunucu verisi + elle alanlar) | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-26.md |
| 25 | Otomatik test: CI'da gerçek SQL Server testi, arayüz duman testi, uygulama içi "Sunucu denetimi" | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-25.md |
| 24 | Cam temalar: Buzul, Gece Camı, Gün Batımı, Okyanus + alan stilleri (menü, buton, tablo, kart, modal) | kodlandı; docs/test-dilim-24.md |
| 21 | Temalar: Çelik, Gök Mavi (cam), özel tema düzenleyici | kodlandı, sınama bekliyor |
| 20 | Şema "Şemaya Bağla" düzeni, kullanıcı kaldırma (SQL 024), personel listesi ortalama | kodlandı, sınama bekliyor |
| 19 | Menü düzeni, görünürlük birleştirme, personel kartı görünürlük filtresi | sınandı (11.11.2026) |
| 17 | Ayar düzeni, kart sekmeleri, ekran yakınlaştırma | kodlandı, sınama bekliyor |
| 16 | Belge adı toplu standartlaştırma, fotoğraf kalitesi | kodlandı, sınama bekliyor |
| 14d | Personel fotoğraf/belge talebi (kalan: gizli alanın sunucuda saklanması = 14e) | kodlandı, sınama bekliyor |
| 14c | Onaysız düzenleme hakkı (kalan: e-posta bildirimi, belge/fotoğraf talebi, gizli alanın sunucuda saklanması) | kodlandı, sınama bekliyor |
| 15 | Acil kapatma, filtre sırası (Bölüm/Unvan/Durum/Masraf yeri), ayrılan dışlama, yazı kapsamı | kodlandı, sınama bekliyor |
| 14b | Değişiklik talebi, onay, alan hakları (14c: bildirim, belge/fotoğraf, onaysız hak) | kodlandı, sınama bekliyor |
| 14a | Personel rolü, kendi kartı (salt okunur); 14b güncelleme talebi + onay, 14c bildirim/belge | kodlandı, sınama bekliyor |
| 13j | Görünürlük tablo birleştirme, tek pencere (durum+birim) | kodlandı, sınama bekliyor |
| 13k | Veri sağlığı yerinde müdahale (düzelt, yoksay, mükerrer) | kodlandı, sınama bekliyor |
| 13i | Durum kartı menü hizası ve varsayılan küçük | kodlandı, sınama bekliyor |
| 12 | **EN SON DİLİM** — Kod sağlığı turu: ölü kod, ESLint, SonarAnalyzer, NetArchTest, kapsam, Dependabot (docs/KOD-SAGLIGI.md) — **en sona**: birleştirmeler ve kullanıcı sınamaları bittikten sonra, canlıdan önce | hayır | 1 | [~] çalıştırıldı (arayüz+mimari), C# uyarıları derleme logunda incelenecek |
| 13 | Özlük dosyası ve belge yönetimi: dinamik belge türleri, sürüm geçmişi (son 3), toplu yükleme/zip indirme, rozetler, önizleme, doluluk çubuğu (docs/BELGE-MODULU.md). **Taşımadan önce** yapılır | evet | 3 | [~] 13a–13f kodlandı ve birleşti, sınama bekliyor |

Toplam ≈ 17-21 hafta. Dilim 1-2 şimdi yapılabilir, dilim 3 ve sonrası sunucu gerektirir.

## Dilim kuralları (token ve hata riskini azaltmak için)
- Bir dilim = tek dal, tek teslim. Bitiş ölçütü yazılı; karşılanmadan sonrakine geçilmez.
- SQL çevirisi (SQLite → T-SQL): ilgili modülün SQL ifadeleri `grep` ile çıkarılır, bütün dosya okunmaz.
- Çağrı noktalarının `await` dönüşümü mümkün olduğunca betikle (regex) yapılır, elle satır satır değil.
- Her dilimde kısa bir "sınama listesi" (`docs/test-dilim-N.md`) bırakılır; kullanıcı yalnızca geçti/kaldı yazar.

## Kayıt
- 2026-10-29: Dilim 1 sınandı (1-6 geçti; açılışta "yine de çalıştır" uyarısı = imzasız exe, beklenen). Plan yazıldı. Dilim 0 yeşil. IT yanıtı bekleniyor.

## Yayın planı (9.11.2026)
Aşama 1: Murat verisini taşıyıp 1 hafta tek başına kullanır (hata/eksik toplanır, geliştirme sürer) → Aşama 2: birkaç kullanıcı → Aşama 3: toplu yayın (öncesinde Dilim 12 kod sağlığı turu). Ayrıntı: docs/TEST-TOPLU.md. **Pilot veritabanı atılabilir (9.11.2026):** Aşama 1'de sunucudaki veri Murat'ın gerçek verisidir ama kalıcı sayılmaz; hafta sonunda tüm sunucu verisi silinip temiz kurulum + asıl verinin yeniden taşınmasıyla canlıya alınır (docs/TASIMA.md). Bu yüzden pilotta oluşan bozulma önemsizdir; hatalar kayda geçirilir.
