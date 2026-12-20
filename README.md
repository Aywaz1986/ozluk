# Özlük (SQL Server sürümü)

Personel özlük bilgileri uygulamasının SQL Server'a doğrudan bağlanan, kurulum gerektirmeyen tek dosyalık Windows sürümü.
Teknoloji: .NET 10 + WinForms kabuğu + WebView2 (mevcut Özlük arayüzü) + Microsoft.Data.SqlClient.

> Bu depo, `ozluk_html` (SQLite, tek dosya HTML) projesinden **ayrı bir projedir**. İkisi birbirinden bağımsız ilerler;
> `ui-src/` arayüz kaynağı HTML projesinden alınmıştır ve bu depoda kendi yoluna gider.

> Yeni oturum/proje: önce [`docs/SQL-ORTAK-YAPI.md`](docs/SQL-ORTAK-YAPI.md) (çalışma el kitabı) okunur.

## Çalışma kuralları (önce bunları okuyun)
1. **Dallı akış.** `main`'e doğrudan yazılmaz. Her dilim `dilim-N-ad` dalında gelir, GitHub Actions derler, **exe indirilip denenir**, onaylanırsa birleştirme isteği (PR) birleştirilir.
2. **Bir dilim bitmiş sayılması için:** kod derleniyor + C# testleri geçiyor + `docs/test-dilim-N.md` yazılmış + `CHANGELOG.md` ve `docs/PLAN.md` güncel + (varsa) yeni köprü komutları `docs/ARAYUZ.md`'ye işlenmiş + ekran/menü/yetki değiştiyse `docs/Kullanma-Kilavuzu.docx` güncel (üretim: `tools/kilavuz/`).
3. **Sınanmayan şey "bitti" değildir.** SQL Server gerektiren dilimler sunucuda denenmeden `[~]` (sınanmadı) kalır.
4. **Depoya veri girmez:** personel verisi, fotoğraf, Excel, `.db`, parola, bağlantı bilgisi, anahtar. Sınama verisi uydurmadır.
5. **Kararlar `CLAUDE.md` içinde ve değişmezdir**; değişecekse önce yazılı onay.

## Süreç durumu
Ayrıntı: [`docs/PLAN.md`](docs/PLAN.md). Değişiklik geçmişi: [`CHANGELOG.md`](CHANGELOG.md).

| Dilim | Konu | Durum |
|---|---|---|
| 0 | Kanıt çalışması (exe, WebView2, ağ yolu) | sınandı (SQL kısmı sunucu bekliyor) |
| 1 / 1b | İskelet, gömülü gerçek arayüz | sınandı, birleşti |
| 2 | Şema betikleri ve migrator | birleşti, **SQL'de sınanmadı** |
| 2b | Depo düzeni, C# testleri, belgeler | birleşti |
| 3 | Kimlik (Windows + Authenticated Users bağlantı izni; AD grubu iptal), roller, kapsam, sunucu kimlikli log, sürüm kontrolü | sınandı (4.11.2026), birleşmeyi bekliyor |
| 4 | Okuma: bellek kopyası ile personel listesi ve kartı | yazıldı, **SQL'de sınanmadı** |
| 5 | Yazma: ekleme, düzenleme, silme, toplu, çakışma, geçmiş | sınandı, birleşti |
| 6a | Ayarlar (ortak + kişisel) sunucuda | sınandı, birleşti |
| 6b | Organizasyon ağacı düzenleme (ekle, adlandır, taşı, sırala, sil, kodlar) | yazıldı, **SQL'de sınanmadı** |
| 6b | (yukarıda) | sınandı, birleşti |
| 6c | Özel alanlar (gerçek sütun `ek_N`) | yazıldı, **SQL'de sınanmadı** |
| 7 | Belge, fotoğraf, albüm, çıktılar | yazıldı, **SQL'de sınanmadı** |
| 8a | İçe/dışa aktarma (Excel, CSV, SQLite dosyası), sunucu günlüğü | yazıldı, **SQL'de sınanmadı** |
| 8b | Mükerrer kayıt birleştirme (toplu düzenleme Dilim 5'te) | yazıldı, **SQL'de sınanmadı** |
| 8c | Bilgi talepleri | kodlandı, sunucuda sınanmadı (docs/test-dilim-8c.md) |
| 8 | İçe/dışa aktarma, bilgi talepleri, toplu işlemler | bekliyor |
| 9a | Kullanıcılar ve yetkiler ekranı, kişiye özel yetki, kartta rol rozeti | kodlandı, sunucuda sınanmadı (docs/test-dilim-9a.md) |
| 9b | İşlem günlüğü ve denetim raporu sunucudan | kodlandı, sunucuda sınanmadı (docs/test-dilim-9b.md) |
| 9d | Durum paneli: sol altta kare bilgi kartı (bağlanınca yeşil), açılışta otomatik bağlanma, sunucu/veritabanı yalnızca yönetici | kodlandı, yalnız arayüz |
| 9c | Ayar sekmeleri sunucu moduna uyarlandı (talep şablonu, kullanıcılar ve güvenlik; veri koruma kapalı) | kodlandı, yalnız arayüz (docs/test-dilim-9c.md) |
| 10 | `ozluk.db` taşıma araçları (temizlik, doğrulama, docs/TASIMA.md) | kodlandı, sınama bekliyor |
| 11b | Outlook bağlantısı: bilgi talebi maili Outlook'ta ekli açılır / Taslaklar'a kaydedilir (otomatik gönderim yok) | kodlandı, Outlook ile sınanmadı (docs/test-dilim-11b.md) |
| 11c | Durum kartı düzeltmeleri (genişlik, sunucu tipi, durum başlıkları, sunucu/veritabanı yalnız yönetici) | kodlandı, birleşti; sınama bekliyor |
| 11d | Görünürlük (organizasyon + durum, sekme ve özel alan), sessiz bağlanma (ortak `Ozluk.baglanti.json`), talepler rozeti, kullanıcı seçici, Outlook hata yedeği | kodlandı, birleşti; sınama bekliyor (docs/test-dilim-11d.md) |
| 13 | Özlük dosyası ve belge yönetimi (dinamik türler, sürüm geçmişi, toplu yükleme/zip) | 13a–13f kodlandı, sınama bekliyor (docs/BELGE-MODULU.md, docs/TEST-TOPLU.md) |
| 13a | Belge türleri (açıklama, sıra, zorunlu, süreli, aktif) ve belgeye geçerlilik tarihi; kapsam Görünürlük › Belgeler | kodlandı; SQL (şema 015) sınanmadı; docs/test-dilim-13a.md |
| 13b | Belge sürüm geçmişi (güncel + 2 eski), sürüm denetim izi | kodlandı; SQL (şema 016) sınanmadı; docs/test-dilim-13b.md |
| 13c | Belgeler sekmesi kart arayüzü: doluluk halkası, rozetler, önizleme penceresi, süz, sürükle-bırak | kodlandı (SQL yok); docs/test-dilim-13c.md |
| 13d | Toplu belge yükleme (ad-soyad/sicil eşleştirme, onay) ve toplu zip indirme | kodlandı (yeni SQL yok); docs/test-dilim-13d.md |
| 13e | Belge türü numarası; yüklenen dosya otomatik "NN - Ad Soyad - Tür" adını alır; toplu yüklemede başındaki sayı türle eşleşir | kodlandı (yeni SQL yok); docs/test-dilim-13e.md |
| 13f | Belge resimleri küçültülmez/yeniden kodlanmaz, olduğu gibi saklanır (en çok 6 MB) | kodlandı; docs/test-dilim-13f.md |
| 13h | Görünürlük Özel alanlar sekmesine taşındı; logolu açılış ekranı; yetkisiz hesap girişi kapatıldı; kart boşluğu; CI Release düzeltmesi | kodlandı (yeni SQL yok); sınama: docs/test-dilim-13h.md |
| 13g | Toplu belge düğmesi üst çubuktan kaldırıldı; Ayarlar › Belge kontrol listesi ve kişi kartı › Belgeler sekmesinden açılır | kodlandı (SQL yok); sınama: docs/TEST-TOPLU.md madde 22 |
| 22 | Onay bekleyenler sekmesi + rozet, yüzen bağlantı paneli, cam tablolar, kurum varsayılanı kapsamı | kodlandı; docs/test-dilim-22.md |
| 23 | 13 düzeltme: vesikalık eşleştirme, WebView2 uyarısız e-posta/indirme, panel boyutlandırma + iğne, collation (SQL 025), kart ızgarası, zoom 85/95/elle | kodlandı; docs/test-dilim-23.md |
| 27 | Liste kontrolü: şirket bölüm listesi ↔ Özlük (sicil), olmayanlar için hızlı kayıt | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-27.md |
| 28 | Telefon rehberi: Google uyumlu .vcf (bayt katlama, dahili ayrı satır), isim ön eki; exe simgesi | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-28.md |
| 29 | Sütun başlığı menüsü (Excel tarzı sırala/filtrele); Genel analiz kartlarını sürükle-bırak sıralama | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-29.md |
| 30 | Bağlantı sınaması (ad çözümleme, ping, TCP port, yol izleme, SQL oturumu; BT raporu) | kodlandı; docs/test-dilim-30.md |
| 31 | Sütun menüsü genişliği (otomatik + sürükleyerek, hatırlanır) | kodlandı; docs/test-dilim-31.md |
| 32 | Düzeltmeler: sütun menüsü kaydırma, ayrılanlar varsayılan gizli, kişi bazlı belge zip | kodlandı; docs/test-dilim-32.md |
| 33 | SAT (Satın Alma Takip) mimari çalışması | belge: docs/SAT-MIMARI.md |
| 35 | Satın Almalar: satinalma.db/Excel içe aktar, Excel'e aktar, mükerrer SAT birleştirme (SQL 027) | kodlandı; SQL sınanmadı; docs/test-dilim-35.md |
| 36 | Satın Almalar: İsimleri Düzelt (personel yazımına toplu çevirme; yeni SQL yok) | kodlandı; docs/test-dilim-36.md |
| 37 | Telefon rehberi: bölüm ağacı, devralan ön ek, tikle hariç tutma (ayar `rehber_bolum_onek`; yeni SQL yok) | kodlandı; docs/test-dilim-37.md |
| 40 | Satın Almalar: Silinenler/geri al (SQL 028), sabit tablo başlığı, kılavuz görüntüleri | kodlandı; SQL sınanmadı; docs/test-dilim-40.md |
| 41 | Personel albümü: 3 sekme, grup birleştirme (otomatik öner, çoklu seçim, geri al), hatırlama (ayar `album_birlestirme`; yeni SQL yok) | kodlandı; docs/test-dilim-41.md; PR bekliyor |
| 42 | Temizlik: ölü kod silindi, rehber "Ayrılanları dahil et" hatırlanır, albüm çıktı testi, kılavuz albüm resmi (yeni SQL yok) | kodlandı; docs/test-dilim-42.md; PR bekliyor |
| 34 | Satın Almalar sekmesi: SAT arayüzü, ekle/düzenle/kopyala/sil (yalnız yönetici), İK görür (SQL 026) | kodlandı; SQL sınanmadı; docs/test-dilim-34.md |
| 26 | Telefon rehberi: Dışa aktar › .vcf / Outlook CSV / Google CSV (sunucu verisi + elle alanlar) | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-26.md |
| 25 | Otomatik test: CI'da gerçek SQL Server testi, arayüz duman testi, uygulama içi "Sunucu denetimi" | sınandı (kullanıcı, 19.11.2026); docs/test-dilim-25.md |
| 24 | Cam temalar: Buzul, Gece Camı, Gün Batımı, Okyanus + alan stilleri (menü, buton, tablo, kart, modal) | kodlandı; docs/test-dilim-24.md |
| 21 | Temalar: Çelik, Gök Mavi (cam), özel tema düzenleyici | kodlandı; docs/test-dilim-21.md |
| 20 | Şema "Şemaya Bağla" düzeni, kullanıcı kaldırma (SQL 024), personel listesi ortalama | kodlandı; docs/test-dilim-20.md |
| 18 | Harmanlama düzeltmesi (şema 023), medeni durum, kart kaydırma | sınandı; docs/test-dilim-18.md |
| 17 | Ayar düzeni: hak sütunu, kart sekmeleri, ekran yakınlaştırma | sınandı; docs/test-dilim-17.md |
| 19 | Menü düzeni, görünürlük birleştirme, personel kartı filtresi | sınandı; docs/test-dilim-19.md |
| 17 | Ayar düzeni: hak sütunu, kart sekmeleri, ekran yakınlaştırma | kodlandı; docs/test-dilim-17.md |
| 16 | Mevcut belge adlarını standartlaştırma, fotoğraf kalitesi | kodlandı; SQL (şema 022) sınanmadı; docs/test-dilim-16.md |
| 14d | Personel fotoğraf/belge yükleme talebi + onay | kodlandı; SQL (şema 021) sınanmadı; docs/test-dilim-14d.md |
| 14c | Onaysız düzenleme hakkı (alan hakkı 4. seçenek) | kodlandı; SQL (şema 020) sınanmadı; docs/test-dilim-14c.md |
| 15 | Acil kapatma, filtre sırası, ayrılan dışlama, yazı kapsamı | kodlandı; SQL (şema 019) sınanmadı; docs/test-dilim-15.md |
| 14b | Personel değişiklik talebi + onay kutusu + alan hakları | kodlandı; SQL (şema 018) sınanmadı; docs/test-dilim-14b.md |
| 14a | Personel rolü: kullanıcı adı eşleşmesiyle yalnızca kendi kartı (salt okunur) | kodlandı; SQL (şema 017) sınanmadı; docs/test-dilim-14a.md |
| 13j | Görünürlük tablosu standart alan düzeninde; tüm Görünürlük düğmeleri aynı pencere (durum+birim) | kodlandı (SQL yok); docs/test-dilim-13j.md |
| 13k | Veri sağlığı: satır içi Düzelt / Yoksay / Mükerrer birleştir-değil | kodlandı (SQL yok); docs/test-dilim-13k.md |
| 13i | Durum kartı menüye hizalı, menüyü geçmez, varsayılan küçük | kodlandı (SQL yok); docs/test-dilim-13i.md |
| 12 | EN SON dilim: kod sağlığı turu | kodlandı: ESLint + mimari kontrol CI'da, C# Sonar/ölü kod uyarıları açık; docs/KOD-SAGLIGI.md |
| 11 | Ekler: belge değişimi otomatik yenileme, asgari sürüm ekranı, gitleaks | kodlandı, sunucuda sınanmadı (docs/test-dilim-11.md) |

Dilim içerikleri, bitiş ölçütleri ve modül eşleşmesi: [`docs/DILIMLER.md`](docs/DILIMLER.md).

Dış bağımlılık: IT'den SQL Server (≥2019 önerilir), karma mod, port, boş `Ozluk` veritabanı (`Turkish_CI_AS`), `db_owner` giriş.

## Depo yapısı
```
ozluk/
├── README.md  CHANGELOG.md  CLAUDE.md  Ozluk.sln  build.bat
├── src/Ozluk.App/        C# uygulaması (Shell, Bridge, Data, Sql, Ui; ileride Security, Services)
├── ui-src/               arayüz kaynağı: app/*.js + head.txt + tail.txt, build.py birleştirir, tests/ (Playwright)
├── tests/Ozluk.Tests/    C# birim testleri (SQL gerektirmeyen)
├── docs/                 PLAN, MIMARI, ARAYUZ, SQL, GITHUB, test-dilim-N
└── .github/workflows/    derleme + testler
```

## Derleme
- **Normal yol:** GitHub → Actions → son yeşil çalışma → Artifacts → `Ozluk-0.1.N` (içinde `OzlukDemo.exe`).
- **Yerel:** `.NET 10 SDK` + Python kurulu bilgisayarda `build.bat`.
- **Çalıştırma:** `OzlukDemo.exe` gerçek arayüz; `OzlukDemo.exe --sqltest` SQL sınama sayfası. Sistemde WebView2 yoksa yanına sabit sürüm klasörü konur (bkz. `docs/MIMARI.md`).

## Belgeler
| Dosya | İçerik |
|---|---|
| `docs/MIMARI.md` | Katmanlar, veri akışı, yetki ve log modeli, sürüm kontrolü, dağıtım |
| `docs/YETKI.md` | Roller, kapsam (kapsam_org_id), rol yetki tablosu, bilinen sınırlar |
| `docs/ARAYUZ.md` | Arayüz ↔ C# köprü komutları (sözleşme) |
| `docs/SQL.md` | Şema, betik kuralları, IT gereksinim listesi |
| `docs/GITHUB.md` | Git/GitHub kullanım rehberi (dal, PR, birleştirme, sık sorunlar) |
| `docs/PLAN.md` | Dilim özeti ve durum |
| `docs/DILIMLER.md` | 3-10. dilimlerin içeriği, modül eşleşmesi, bitiş ölçütleri |
| `docs/test-dilim-N.md` | Dilim başına elle sınama listesi |

## Yayın planı (9.11.2026)
Aşama 1: Murat taşınmış verisiyle 1 hafta tek başına kullanır (hata/eksik toplanır, geliştirme sürer) → Aşama 2: birkaç kullanıcı → Aşama 3: toplu yayın (öncesinde Dilim 12 kod sağlığı turu). Toplu sınama listesi: docs/TEST-TOPLU.md. **Pilot veritabanı atılabilir (9.11.2026):** Aşama 1'de sunucudaki veri Murat'ın gerçek verisidir ama kalıcı sayılmaz; hafta sonunda tüm sunucu verisi silinip temiz kurulum + asıl verinin yeniden taşınmasıyla canlıya alınır (docs/TASIMA.md). Bu yüzden pilotta oluşan bozulma önemsizdir; hatalar kayda geçirilir.
