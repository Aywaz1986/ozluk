# Satın Alma Takip (SAT) — Özlük içine sekme olarak taşıma: mimari çalışma

Durum: **öneri, karar bekliyor** (6.12.2026). Kod yazılmadı. Kaynak: `Aywaz1986/satinalma-takip-araci` (v16, tek dosya HTML + SQLite; README, `docs/MIMARI.md`, veri modeli ve modül tablosu incelendi; modül kodlarının tamamı satır satır okunmadı, port aşamasında okunacak).

## 1. Kısa cevap
Evet, yazılabilir. SAT küçük bir uygulama (JS ≈ 3.100 satır, 1 ana tablo + 4 yardımcı tablo, yabancı anahtarsız) ve Özlük'ün hazır altyapısının çoğunu zaten yeniden kullanır (tablo, sütun menüsü, kayıtlı filtre, Excel/yazdırma, tema, günlük, sunucu bağlantısı, yetki). Önerim:

- **Aynı exe, yeni sekme "Satın Alma"**; veri **aynı veritabanında ayrı `sat.*` şemasında** (`dbo.*` ve `gorev.*` ile tamamen bağımsız tablolar, yordamlar, günlük, sürüm kaydı).
- `dbo.*`'a **hiç yazma yok**; Özlük'ten yalnızca salt okunur, beyaz listeli personel/birim bilgisi alınır.
- Kimlik/yetki **SAT'a özel** (`sat.kullanici`); Özlük rolleri SAT yetkisi vermez, SAT rolü Özlük verisi göstermez.
- Kod tarafında modül sınırı katı tutulur (ayrı klasör/önek, ayrı komut öneki `sat*`, ayrı betik dizisi); böylece ileride istenirse Görevlendirme gibi ayrı exe'ye ayrılabilir.

## 2. Üç seçenek
| | A. Özlük exe içinde sekme (önerilen) | B. Ayrı exe (Görevlendirme gibi) | C. Ortak kabuk + modüller |
|---|---|---|---|
| Kurulum/kullanıcı | Tek exe, tek bağlantı ekranı, tek güncelleme | İkinci exe, ikinci bağlantı yapılandırması | Tek exe, modüller ayrı paket |
| Özlük'ün hazır parçaları | Doğrudan kullanılır | Kopyalanır (Görevlendirme'de yapıldı) | Ortaklaştırılır (en temiz, en pahalı) |
| Risk | SAT hatası = yeni Özlük exe; Özlük pilot sürecinde | Düşük; birbirinden bağımsız yayın | Büyük yeniden düzenleme |
| Maliyet | Düşük–orta | Orta (altyapı kopyası) | Yüksek |
| Ne zaman | SAT kullanıcıları ile Özlük kullanıcıları kısmen aynı ve tek kurulum isteniyor | SAT'ı Özlük'ten bağımsız yayınlamak/yayından ayırmak istiyorsan | 3+ uygulama olunca |

Risk azaltma (A için): `ayarlar.sat_aktif` anahtarı kapalıyken sekme hiç görünmez; SAT betikleri `dbo`'yu etkilemez; SAT sürümü ayrı kayıtlı.

## 3. Mimari
```mermaid
flowchart LR
  subgraph EXE["Özlük exe (WebView2)"]
    UI["Arayüz: Özlük sekmeleri + SAT sekmesi"]
    BR["Köprü: komut kaydı (dbo komutları + sat* komutları)"]
    SVC["Services: ... + SatService, SatHavuzService, SatIceAktarService"]
  end
  UI --> BR --> SVC
  SVC -->|sat.sp_* (EXECUTE AS OWNER)| SAT[("sat.* şeması")]
  SVC -->|dbo.sp_* (mevcut)| DBO[("dbo.* şeması")]
  SVC -.->|salt okunur: sat.sp_personel_listesi| DBO
  GOR[("gorev.* şeması")]:::ayri
  classDef ayri stroke-dasharray: 4 3
```
Üç şema aynı veritabanında (`SST_Ozluk`) yan yana, birbirine yazmaz. Tek bağlantı: Windows kimliği, `NT AUTHORITY\Authenticated Users` girişi (değişmez karar).

## 4. SQL tarafı (`sat.*`) — taslak
Kurallar Özlük standartlarıyla aynı: tablolara doğrudan izin yok, `sat.sp_*` yordamları `EXECUTE AS OWNER`, her yordam kimliği `ORIGINAL_LOGIN()` ile `sat.kullanici`'dan denetler, tempdb için `COLLATE DATABASE_DEFAULT`, günlük `SUSER_SNAME()`, betikler uygulandıktan sonra düzenlenmez.

| Tablo | Amaç | SAT v16 karşılığı |
|---|---|---|
| `sat.satinalma` | Ana kayıt; `id`, tipli sütunlar, `rv rowversion`, `silindi_zaman` (yumuşak silme) | `satinalmalar` (hepsi TEXT idi) |
| `sat.satinalma_gecmis` | Alan alan değişiklik (kim/ne zaman/eski/yeni) | `duzenleme_gcm` serbest metin |
| `sat.havuz` | `kategori, deger, aktif, sira` (bölge, SAT türü, ölçü birimi, şehir, para birimi, merkezi SRM) | `secenek_havuzlari` |
| `sat.kullanici` | `hesap, rol, bolge_kapsam NULL, aktif` | yok (tek kullanıcı) |
| `sat.islem_log` | Yalnız INSERT, kim sunucudan | `islem_log` |
| `sat.silinen` | Silinen/birleştirmede elenen kaydın tam JSON'u (geri yükleme) | `silinen_kayitlar` |
| `sat.sema_surumu` | Bu şemanın kendi sürüm kaydı (dbo'dan bağımsız sıfırlanır) | — |

Tip kararı: tarih → `date`, adet/tutar → `decimal(18,2)`; ancak SAT'ın kuralı "standart dışı eski değer olduğu gibi korunur" bozulmasın diye bu üç alan için `*_ham nvarchar(100)` yedek sütunu tutulur (dönüşüm başarısızsa ham değer buraya, ekranda gösterilir). Diğer sütunlar `nvarchar`. Yabancı anahtar **yok** (SAT'ın bilinçli kararı korunur: havuzdan değer silmek kayıtları etkilemez); sorumlu personel/onaycı **metin** olarak kalır.

Eşzamanlılık: SAT'ın dosya hash'i/çakışma bandı yerine Özlük'teki gibi `rv` ile iyimser kilit; çakışmada "başka biri değiştirdi: yenile / benim değerlerimi koru" ekranı. Yedek sunucu yedeğine devredilir (SAT'ın klasör yedeği ve File System Access tutamacı tamamen kalkar).

## 5. Kimlik ve yetki (en kritik nokta)
Sorun: Özlük bugün `dbo.kullanicilar`'da kaydı olmayanı "kayıtlı değil" diye karşılar; kaydı olan **Görüntüleyici** ise tüm personeli görür. SAT'a yalnız satın almacıları almak için bu iki yolun **ikisi de uygun değil**.

Öneri:
1. Açılışta `sp_ben` (dbo) ve `sat.sp_ben` ikisi de çağrılır; en az birinde kayıtlıysa uygulama açılır. Sekmeler kişinin yetkisi olan modüllere göre gösterilir (Özlük yetkisi yoksa Özlük sekmeleri hiç yüklenmez, personel verisi belleğe de alınmaz).
2. `sat.kullanici.rol`: `sat_yonetici` (havuz, kullanıcı, silme/geri yükleme, günlük), `sat_duzenleyici` (ekle/düzenle/içe aktar), `sat_goruntuleyici` (okuma/Excel). İsteğe bağlı `bolge_kapsam`: kişi yalnız kendi SAT Bölgesi kayıtlarını görür (satır düzeyi: `sat.fn_kapsam`). **Karar 3.**
3. Kullanıcı yönetimi ekranı SAT sekmesi altında (Özlük'ün Kullanıcılar ekranına dokunulmaz); "kayıtlı değil" ekranı iki modülü de söyler.
4. Yönetici kendini kilitlemesin: son `sat_yonetici` silinemez/pasifleştirilemez (trigger, Özlük/Görevlendirme'deki gibi).

Gerekli Özlük değişikliği küçük ama dokunulan yer kritik: açılış akışı (`KimlikService`, `057d` bağlantı sonrası). Bu dilimde (Dilim A) tek başına yapılıp sınanır.

## 6. Özlük verisiyle ilişki (salt okunur)
- `sat.sp_personel_listesi` (`EXECUTE AS OWNER`, yalnız aktif personel, **yalnız** ad-soyad, sicil, GSM, e-posta, birim, masraf yeri, ana hesap): "Sorumlu Personel" ve "Onaycı" listesini besler; Özlük RLS/kapsamı SAT kullanıcısına uygulanmaz çünkü sütunlar beyaz listelidir; TC, sağlık, adres vb. **hiç dönmez**.
- Kazanç: sorumlu seçilince `masraf_yeri` ve `ana_hesap` Özlük'teki **birim** kaydından otomatik dolar (elle yazılabilir kalır); `sat.personel_havuzu` ayrı tutulmaz (SAT'taki elle ek ad girme isteniyorsa havuzda "serbest ad" olarak kalır). **Karar 4.**
- Alternatif (Görevlendirme'deki gibi): yönetici düğmesiyle `dbo.personeller` → `sat.personel` eşitleme. Daha bağımsız, ama bayat veri riski; önerilmiyor.
- Ayrılan kişi eski SAT kayıtlarında ad olarak kalır (FK yok).

## 7. Arayüz
Sol menüye **Satın Alma** (görünürlük: `sat_aktif` ayarı + SAT yetkisi). İçinde: Liste (özet kartlar, arama, sütun menüsü filtre/sıralama, kayıtlı filtre), Kayıt formu (ekle/düzenle/kopyala-düzenle, düzenleme geçmişi), Havuzlar, İçe aktar, Mükerrer SAT, Silinenler, Günlük, Kullanıcılar.

SAT modüllerinin akıbeti (mevcut 30 modül):
| SAT modülü | Akıbet |
|---|---|
| 15 kayıt formu, 13 liste/filtre/özet, 14 detay-yazdır, 20 havuz yöneticisi, 22/23 Excel dışa/personel aktar, 24/26 içe aktar çekirdeği+sihirbazı, 27 mükerrer SAT, 19 günlük görüntüleyici, 12 havuz verisi | **Port edilir** (Özlük bileşen/olay/`ctx` yapısına yeniden yazılır; ≈ 1.800 satır) |
| 02 yazı ayarları, 03 logo/filigran, 04 sistem fontları, 17 yazı-logo modalı | **Atılır** (Özlük tema/yazı ayarı/kurum varsayılanı zaten var) |
| 05 durum, 07 db katmanı, 08 günlük/çöp (veri), 09 hash/yedek, 10 çakışma çözümü, 11 kaydet/yedekle, 18, 28 dosya sistemi | **Atılır** (sunucu: işlem, `rv`, sunucu yedeği, `sat.silinen`) |
| 06 yardımcılar (`parseNumberTR`, `levenshtein`, tarih ayrıştırma) | **Alınır**, Özlük'te var olanlarla birleştirilir; birim testi eklenir |

Veri belleği: Özlük'ün "bellek kopyası" deseni (sunucudan 1000'lik sayfalar → sql.js tablosu → filtre/sıralama istemcide) SAT için de uygun; bu, sütun menüsünü, kayıtlı filtreyi ve Excel'i **ek iş olmadan** getirir. Kayıt sayısı onbinleri geçerse sunucu tarafı sayfalamaya geçilir (Karar 5'te sayı sorulur).

SAT'ın veri kaybı korumaları karşılıkları: hash/çakışma → `rv`; sıralı `persist()` → sunucu işlemi; çöp kutusu → `sat.silinen`; Esc/kapatma uyarıları → aynen port; içe aktarma varsayılanı "hepsini ekle" → aynen.

## 8. Veri taşıma
`satinalma.db` mevcut "SQLite içe aktar" yolundan okunur (sql.js arayüzde zaten var) → `sat.sp_toplu_ekle` ile tek işlemde; tarih/tutar/adet dönüşümü + `*_ham` yedeği; `duzenleme_gcm` metni dönüştürülemeyen eski geçmiş olarak ilk geçmiş satırında saklanır; havuzlar ve günlük de taşınır. Aşama-1 pilot kuralı (veritabanı atılabilir) SAT için de geçerli: `sat.*` sıfırlama betiği baştan yazılır (yalnız `sat` şemasını temizler; `dbo`/`gorev` etkilenmez).

## 9. Test
Özlük'ün üç katmanı aynen: (1) C# birim (parse, kod listesi eşleşmesi — `YetkiKodTests` gibi `sat` yetki kodları için de), (2) `sql-test.yml` container'ında `sat.*` yordamları (yetki, kapsam, rv çakışması, yumuşak silme, toplu ekleme, son yönetici koruması), (3) Playwright (mock köprüde `sat*` komutları). SAT'ın 102 kontrolü senaryo listesi olarak taşınır (çakışma, veri kaybı, içe aktarma, yazdırma). `tools/mimari_kontrol.py` her `sat*` komutunun `docs/ARAYUZ.md`'de olmasını zaten zorlar.

## 10. Dilimler (öneri)
| Dilim | İçerik | Sınama |
|---|---|---|
| S1 | `sat.*` şema + `sat.kullanici` + açılışta iki modüllü kimlik + boş "Satın Alma" sekmesi + `sat_aktif` | SQL testi + açılış akışı (kimlik değişikliği; en riskli) |
| S2 | `sat.satinalma` + liste/arama/özet kartlar/sütun menüsü (salt okunur) | arayüz testi |
| S3 | Kayıt ekle/düzenle/kopyala/sil, geçmiş, `rv` çakışması, çöp kutusu | SQL + arayüz |
| S4 | Havuzlar + Özlük personel/birim bağlantısı (masraf yeri/ana hesap) | SQL + arayüz |
| S5 | İçe aktar (Excel/SQLite), mükerrer SAT, Excel dışa aktar, yazdır | arayüz |
| S6 | Veri taşıma (satinalma.db → sunucu), kılavuz, `docs/TASIMA.md` SAT bölümü | gerçek veriyle elle |
Her dilim Özlük kuralıyla: dal, CI, sınama listesi sohbette, kılavuz güncel.

## 11. Riskler
- **Kimlik akışı değişikliği** Özlük'ün çalışan girişine dokunur → S1'de tek başına, eski davranış testleri korunarak.
- **Kapsam kayması:** SAT'ın "tek kullanıcı, çevrimdışı" mantığından "çok kullanıcılı, rol/kapsamlı" mantığına geçiş (yeni gereksinimler: kim hangi bölgeyi görür?).
- **Paylaşımlı veritabanı:** SAT yoğun yazma/içe aktarma yaparsa Özlük'ü yavaşlatır; toplu işlemler küçük işlem parçalarıyla yapılır, kilit süresi kısa tutulur.
- **Boyut:** exe ve arayüz büyür (≈ +300 KB); `sat_aktif` kapalıyken yüklenmez.
- **Çift bakım:** v16 tek dosya HTML'in geçiş sürecinde yaşaması (taşıma bitene kadar donmuş sayılmalı).

## 12. Senden gereken kararlar
1. **A (aynı exe, sekme) mı, B (ayrı exe) mi?** Öneri A; ama SAT kullanıcıları Özlük kullanıcılarından tamamen farklıysa ve ayrı yayın istiyorsan B.
2. **`sat.*` aynı veritabanında (`SST_Ozluk`) mı?** Öneri evet (Görevlendirme kararıyla aynı).
3. **Bölge kapsamı:** kullanıcı yalnız kendi SAT Bölgesini mi görmeli, yoksa herkes hepsini mi? (RLS gerektirir/gerektirmez)
4. **Personel kaynağı:** Özlük'ten canlı salt okunur liste (öneri) mi, SAT'ın kendi havuzu mu?
5. **Kayıt sayısı:** `satinalma.db` içinde yaklaşık kaç SAT satırı var ve yılda ne kadar artar? (bellek kopyası mı sunucu sayfalama mı)
6. **Kim kullanacak:** kaç kişi, hangi roller (yönetici/düzenleyici/görüntüleyici yeterli mi)? SAT'ta onay/iş akışı (talep → onay) bu sürümde **yok** varsayıldı.
