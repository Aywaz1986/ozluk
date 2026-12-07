# Satın Alma Takip (SAT) — Özlük içine sekme olarak taşıma: mimari

Durum: **S1–S3 kodlandı (Dilim 34)**: tablolar, liste/form/detay/havuz/yazdır; kalan: içe/dışa aktarma, mükerrer SAT, günlük, taşıma. Kararlar 6.12.2026. Uygulamada değişenler: görme yalnız yönetici + İK (Görüntüleyici/Personel görmez); alanlar SAT v16 gibi METİN tutuldu (tipli sütun değil); `satinalma_gecmis` tablosu yok, geçmiş SAT'taki gibi `duzenleme_gcm` metninde; ayrı yetki kodu yok (rol yordamda denetlenir). Kaynak: `Aywaz1986/satinalma-takip-araci` (v16, tek dosya HTML + SQLite, ≈ 500 satır gerçek veri).

## 1. Kararlar (kullanıcı onayladı 6.12.2026)
- SAT, Özlük exe içinde yeni **"Satın Alma" sekmesi**. Ayrı şema, ayrı kullanıcı tablosu, ayrı kimlik akışı **yok**.
- Tablolar `dbo.*` içinde (`dbo.satinalma` …). Kullanıcı/rol: mevcut `dbo.kullanicilar`; günlük, ayar, şema sürümü, personel/birim: mevcutlar ortak.
- **Görme:** kayıtlı kullanıcı seviyesi (yönetici, İK, görüntüleyici; `personel` rolü hariç varsayıldı). **Yazma** (ekle/düzenle/sil/havuz/içe aktar): yalnız yönetici.
- Veri hacmi ≈ 500 satır → Özlük'ün **bellek kopyası** deseni (tüm kayıt istemciye, filtre/sıralama istemcide) yeterli; sunucu sayfalaması gerekmez.

## 2. Yeni tablolar (3)
| Tablo | Amaç |
|---|---|
| `dbo.satinalma` | Ana kayıt. Tipli sütunlar (tarih `date`, tutar/adet `decimal(18,2)`; standart dışı eski değer için `*_ham nvarchar(100)` yedeği), `rv rowversion`, `silindi_zaman` (yumuşak silme). Yabancı anahtar yok (SAT'ın bilinçli kararı). Sorumlu/onaycı metin olarak saklanır. |
| `dbo.sat_havuz` | Seçenek listeleri: `kategori, deger, aktif, sira` (bölge, SAT türü, ölçü birimi, şehir, para birimi, merkezi SRM). Özlük'te uygun bir seçenek tablosu varsa kullanılır (S1'de bakılır). |
| `dbo.satinalma_gecmis` | Alan alan düzenleme geçmişi. Özlük'ün mevcut değişiklik geçmişine sığarsa atılır (S1'de bakılır). |

Ortak kullanılanlar (yeni tablo yok): `dbo.kullanicilar`, günlük (INSERT-only, `SUSER_SNAME()`), `ayarlar`, `sema_surumu`, `dbo.personeller`, organizasyon/birim. Silinenler için ayrı tablo yok (`silindi_zaman` + günlük).

## 3. Yetki
- Yazma = yönetici rolü; yordamlar `EXECUTE AS OWNER`, her yordam `ORIGINAL_LOGIN()` ile `dbo.kullanicilar`'dan rolü denetler (tablolara doğrudan izin yok).
- Görme için yeni yetki kodu gerekirse (`sat_gor`) C# `Yetki.Kodlar`, SQL `dbo.yetki_kod`, arayüz `UA_YETKI/PERMS` üçünde birlikte eklenir (`YetkiKodTests` zorlar). Gerekmiyorsa rol kontrolü yeter; S1'de netleşir.
- Sekme, görme yetkisi olmayana gizlenir. Özlük açılış/kimlik akışı **değişmez**.

## 4. Personel ve birim
Sorumlu personel ve onaycı seçimi mevcut personel belleğinden (Özlük RLS/kapsamı aynen) gelir. Seçilince `masraf_yeri` ve `ana_hesap` birim kaydından dolar, elle değiştirilebilir. Ayrılan kişi eski SAT kayıtlarında ad olarak kalır.

## 5. Arayüz (port)
Port edilir (≈ 1.800 satır, Özlük bileşen/`ctx` yapısına yeniden yazılır): kayıt formu, liste/filtre/özet kartlar, detay-yazdır, havuz yöneticisi, Excel dışa/personel aktar, içe aktarma çekirdeği+sihirbazı, mükerrer SAT, günlük görüntüleyici. Sütun menüsü, kayıtlı filtre, Excel Özlük'ten hazır gelir.
Atılır: yazı/logo/font ayarları, dosya sistemi tutamacı, klasör yedeği, hash/çakışma bandı, yerel çöp kutusu (yerlerine sunucu işlemi, `rv`, sunucu yedeği, yumuşak silme).
Alınır: `parseNumberTR`, `levenshtein`, tarih ayrıştırma (birim testiyle).
Veri kaybı korumaları: `rv` ile iyimser kilit ("başka biri değiştirdi: yenile / benimkini koru"), Esc/kapatma uyarıları aynen, içe aktarma varsayılanı "hepsini ekle".

## 6. Veri taşıma
`satinalma.db` mevcut SQLite içe aktarma yolundan okunur → toplu ekleme yordamı, tek işlem; tarih/tutar/adet dönüşümü + `*_ham` yedeği; `duzenleme_gcm` metni ilk geçmiş satırında saklanır; havuzlar da taşınır. Pilot DB atılabilir kuralı geçerli (`docs/TASIMA.md` SAT bölümü eklenecek).

## 7. Dilimler
| Dilim | İçerik |
|---|---|
| S1 | `dbo.satinalma`, `sat_havuz`, (gerekirse `satinalma_gecmis`) + okuma yordamları + yetki + boş/okunur sekme; Özlük'teki mevcut seçenek/geçmiş tablosu kontrolü |
| S2 | Liste, arama, özet kartlar, sütun menüsü, kayıtlı filtre |
| S3 | Ekle/düzenle/kopyala/sil, geçmiş, `rv` çakışması |
| S4 | Havuz yönetimi + personel/birim bağlantısı |
| S5 | İçe aktar (Excel/SQLite), mükerrer SAT, Excel dışa aktar, yazdır, `satinalma.db` taşıma, kılavuz |
Her dilim Özlük kuralıyla: dal, CI, sınama listesi sohbette, kılavuz güncel, T-SQL "sınanmadı" işaretli. Testler: C# birim (parse, kod listesi), `sql-test.yml` (yetki, rv, silme, toplu ekleme), Playwright (`sat*` komutları mock köprüde). Yeni komutlar `docs/ARAYUZ.md`'ye.

## 8. Riskler
- Yoğun içe aktarma Özlük'ü yavaşlatabilir → toplu işlem küçük parçalarla, 500 satır için sorun beklenmez.
- Exe/arayüz ≈ +300 KB büyür.
- Taşıma bitene kadar v16 tek dosya HTML donmuş sayılır (çift bakım yok).
- SAT'ın "tek kullanıcı" varsayımından "çok kullanıcılı, yazma yalnız yönetici" mantığına geçiş: eşzamanlı düzenleme `rv` ile korunur.

## 9. Açık noktalar
1. `personel` rolü SAT'ı görmeli mi? (Varsayım: hayır.)
2. SAT'ta onay/talep iş akışı yok sayıldı.
3. Görme için ayrı kod mu, rol kontrolü mü (S1'de netleşir).
