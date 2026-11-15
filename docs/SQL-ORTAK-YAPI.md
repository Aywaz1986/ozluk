# SQL Server ortak yapı (başka projeler için şablon)

Özlük'te oturan düzen, aynı sunucuyu kullanacak diğer projelerde (Görevlendirme, SAT, vb.) tekrar kullanılmak üzere özetlenmiştir. Kaynak uygulama: bu depo (`Sql/001..025`, `Data/`, `Security/`). Ayrıntı: `docs/SQL.md`, `docs/YETKI.md`.
Not: bu belge Özlük'ün gerçek betiklerinden derlenmiştir; yeni proje betikleri sunucuda sınanmadan "sınanmadı" diye işaretlenir.

## 1. Sunucu ve veritabanı kararı
- Sunucu: `TOKA03,50959`, SQL Server 2019, harmanlama `Turkish_CI_AS` (asgari 2016 SP2).
- **Proje başına ayrı veritabanı:** `SST_<Proje>` (Özlük: `SST_Ozluk`). Nedeni: satır düzeyi güvenlik, roller, sahiplik zinciri (`EXECUTE AS OWNER`), yedek ve geri yükleme veritabanı sınırındadır; veritabanları arası sahiplik zinciri kapalıdır. Projeler birbirinin tablosuna doğrudan dokunmaz; gerekirse uygulama katmanında okunur.
- Veritabanı harmanlaması `Turkish_CI_AS` olmalı. **tempdb harmanlaması farklıdır**: yordamlardaki `#temp` tablo sütunlarına `COLLATE DATABASE_DEFAULT` yazılır (yazılmazsa "collation conflict"; Özlük'te 022 → 023/025 ile düzeltildi).

## 2. Kimlik ve bağlantı
- Windows kimliği (SSPI); parola yok. Sunucuda var olan `NT AUTHORITY\Authenticated Users` girişi kullanılır (AD grubu açtırılamıyor). Her yeni veritabanında veritabanı sahibi bir kez:
  ```sql
  CREATE USER [NT AUTHORITY\Authenticated Users] FOR LOGIN [NT AUTHORITY\Authenticated Users];
  ALTER ROLE <proje>_kullanici ADD MEMBER [NT AUTHORITY\Authenticated Users];
  ```
- **Bağlanabilmek yetki değildir.** Yetki, veritabanındaki `dbo.kullanicilar` kaydından gelir (anahtar `ORIGINAL_LOGIN()`); kayıtsız veya pasif kişi hiçbir satır görmez.
- İstemci: `Encrypt` zorunlu (sertifika yoksa "sertifikaya güven"), `ApplicationName` proje adı, `ConnectTimeout` 20 sn. Bağlantı bilgisi (sunucu/veritabanı) kullanıcıya özel DPAPI ile saklanır; depoya veri, parola, bağlantı bilgisi konmaz.

## 3. Çekirdek şema (her projede aynı)
| Tablo | Amaç |
|---|---|
| `sema_surumleri` | uygulanan betik numarası, uygulayan, zaman, uygulama sürümü |
| `uygulama_ayar` | `asgari_uygulama_surumu` gibi anahtar/değer; yalnız yönetici yazar |
| `kullanicilar` | `hesap` (`ALAN\kullanici`, UNIQUE), `ad`, `rol` (CHECK ile sabit), `kapsam_*`, `aktif`, `olusturma`, `olusturan` |
| `yetki_kod`, `rol_yetki`, `kullanici_yetki` | rol varsayılanı + kişiye özel ekle/kaldır (`izin` 1/0) |
| `islem_log` | `tarih_saat`, `islem_turu`, `aciklama`, `ilgili_kayit_id`, `kullanici DEFAULT ORIGINAL_LOGIN()` |
| `<varlik>_degisiklik` | alan bazlı değişiklik geçmişi (eski/yeni/kim/ne zaman) |
| `ayarlar`, `kullanici_ayar` | ortak ve kişisel ayarlar |
- Anahtar: her tabloda `INT/BIGINT IDENTITY` `id` (değişmez); iş anahtarı (ör. sicil) ayrı `UNIQUE` sütundur ve değişebilir. Çakışma denetimi için `rowversion` sütunu.
- İsimlendirme: Türkçe küçük harf `snake_case`; `PK_`, `UQ_`, `FK_`, `CK_`, `DF_`, `IX_` önekleri; yordam `sp_`, işlev `fn_`, güvenlik ilkesi `pol_`.
- Belge/fotoğraf `varbinary(max)` olarak veritabanında; yedek veritabanı ile birlikte alınır.

## 4. Güvenlik modeli (sunucuda zorunlu)
1. Kullanıcı rolüne tablolara **doğrudan yazma yetkisi verilmez**: yalnız `SELECT` ve günlük tablolarına `INSERT`. Yazma, `WITH EXECUTE AS OWNER` yordamlarla yapılır (sahiplik zinciri).
2. Satır düzeyi güvenlik: `fn_kapsam(@org_id, @yaz)` (`WITH SCHEMABINDING` iç içe tablo değerli işlev) + `CREATE SECURITY POLICY ... FILTER/BLOCK PREDICATE`. Kapsam NULL = tüm kurum; sayı = birim ve alt birimleri.
3. Yetki denetimi sunucuda `fn_yetki(@kod)`; arayüz düğmeleri yalnız gizler/gösterir.
4. `sp_ben`: ilk çağrı; hesap, rol, kapsam, kayıtlı/aktif döner. `sp_surum_bilgi`: asgari uygulama sürümü ve şema sürümü.
5. Günlükte işlemi yapanı sunucu yazar (`ORIGINAL_LOGIN()`), istemci kullanıcı adı göndermez.
6. Şemayı kuran kişi ilk `yonetici` olur (`INSERT dbo.kullanicilar ... ORIGINAL_LOGIN()`).
7. Arayüz ham SQL göndermez; C# tarafında adlandırılmış komutlar (`Bridge`), parametreli yordamlar.
8. Bilinen sınır: hassas alan gizleme sütun düzeyinde sunucuda yoktur (arayüzdedir).

## 5. Betik ve sürüm düzeni
- Dosya `NNN_ad.sql`, exe'ye gömülür; numara benzersiz ve artan. `GO` ile bloklara bölünür, **her betik tek işlemde** uygulanır (hata = tümü geri alınır), `sema_surumleri`'ne işlenir.
- **Uygulanmış betik asla değiştirilmez**; düzeltme yeni numaralı betikle (`CREATE OR ALTER`).
- Eşzamanlı kurulum `sp_getapplock` (`Exclusive`, kaynak `<proje>_sema`) ile sıraya alınır.
- Sürüm denetimi (`Surum.cs`): uygulama sürümü < `asgari_uygulama_surumu` ya da şema sürümü uygulamadan yeni → bağlantı engellenir (kaza önleme).
- Yeni veritabanı kurulumu: `Migrator` boş veritabanına 001'den itibaren uygular; mevcut veritabanında yalnız eksik numaraları.

## 6. Test düzeni (zorunlu olarak kurulur)
- `tests/<Proje>.SqlTests` + `sql-test.yml`: ubuntu + SQL Server 2019 konteyneri; betikler uygulanır, tekrar çalıştırma, tempdb≠veritabanı harmanlaması ve ana yordamların işlevi sınanır.
- Uygulama içi "Sunucu denetimi" (`SunucuDenetimi.cs`): harmanlama, şema sürümü, tempdb farkı, yordamlar yan etkisiz.
- Arayüz için Playwright duman testi (sahte köprü).

## 7. Yeni proje kontrol listesi
1. IT'ye: `SST_<Proje>` boş veritabanı (`Turkish_CI_AS`), kurulumu yapan kişiye `db_owner`, günlük yedek.
2. Bu depodan kopyala: `Data/` (Migrator, SqlService, ConnInfo), `Security/Surum.cs`, `Sql/001` çekirdek bölümleri (sema_surumleri, uygulama_ayar, kullanicilar, yetki tabloları, islem_log), `002` (fn_kapsam yalnız kapsam gerekiyorsa), `sp_ben`, `sp_surum_bilgi`, `SunucuDenetimi.cs`, `sql-test.yml`.
3. Proje varlıklarını (tablolar) ekle: `id` + iş anahtarı UNIQUE + `rowversion`; yazma yalnız yordamla; her yazmada `islem_log` ve değişiklik geçmişi.
4. Rolleri ve `yetki_kod` listesini projeye göre kısalt; `<proje>_kullanici` rolü; `Authenticated Users` kullanıcısını role ekle.
5. Kapsam gerekmiyorsa `fn_kapsam` ve `organizasyon` bağımlılığını çıkar (yalnız rol/yetki kalır).
6. `docs/SQL.md`, `docs/YETKI.md`, test listesi ve CHANGELOG'u aynı dilimde yaz; T-SQL sınanmadıysa "sınanmadı" işaretle.
7. Pilotta veritabanı atılabilir sayılır; canlıya geçişte temiz kurulum + veri taşıma (`docs/TASIMA.md` yaklaşımı).

## 8. Aynı sunucuyu paylaşmanın etkileri
- Sunucu kaynağı (CPU/bellek/disk/tempdb), yedek penceresi ve bakım ortaktır; büyük belge/fotoğraf yükleyen projeler için disk büyümesini IT ile konuş.
- `Authenticated Users` girişi sunucu geneldir; diğer veritabanlarının `guest` durumu IT'nin konusudur. Her proje kendi veritabanında satır/yetki denetimiyle korunur.
- Veritabanları arası sorgu/sahiplik zinciri kullanma; paylaşılan veri gerekiyorsa uygulama katmanında oku veya ortak bir referans veritabanı (salt okunur) için ayrı karar al.
