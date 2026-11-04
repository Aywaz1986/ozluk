# SQL

## Betik kuralları
- Dosya adı `NNN_ad.sql` (`Sql/`), exe'ye gömülür. Numara benzersiz ve artan.
- `GO` satırı bloğu böler. Her betik **tek işlemde** uygulanır; hata olursa tamamı geri alınır.
- Uygulanan betikler `dbo.sema_surumleri` tablosunda (sürüm, uygulayan, zaman, uygulama sürümü).
- **Uygulanmış bir betik asla değiştirilmez**; düzeltme yeni numaralı betikle yapılır.
- Eşzamanlı kurulum `sp_getapplock` ile sıraya alınır.
- Asgari SQL Server: 2016 (ana sürüm 13). Hedef: 2019/2022. Harmanlama: `Turkish_CI_AS`.

## Tablolar (001_sema)
personeller, organizasyon, ayarlar, alan_tanimlari, belgeler, islem_log, personel_degisiklik, bilgi_talepleri.
SQLite'tan farklar: TC için süzgeçli benzersiz dizin (çoklu NULL), `rowversion` çakışma sütunu, log kullanıcı sütunu sunucu varsayılanı.

## IT gereksinim listesi
1. SQL Server sürümü: en az 2019 (2016 SP2 asgari), Standard veya üstü; Express ise 10 GB sınırı ve SQL Agent yokluğu.
2. Sunucu adı, örnek adı, port (varsayılan 1433).
3. Karma kimlik doğrulama (SQL girişi) açık.
4. TCP/IP etkin; istemcilerden port erişimi.
5. `Ozluk` adlı boş veritabanı, `Turkish_CI_AS`.
6. Veritabanında `db_owner` yetkili SQL girişi.
7. Geçerli TLS sertifikası (yoksa "sertifikaya güven" ile çalışılır).
8. Günlük tam yedek, saklama süresi, geri yükleme testi.
9. Bakım penceresi ve yama takvimi.
10. Başlangıç disk alanı ve büyüme öngörüsü.
11. İstemci IP aralığı / ağ bölümü.

## Dilim 3 — erişim kurulumu
**IT (sunucu düzeyi, bir kez):** `CREATE LOGIN [ASELSAN\SST-KYD-ABRM] FROM WINDOWS;` (grup *Security* türünde olmalı; dağıtım listesi olamaz).
**Veritabanı sahibi (şema kurulduktan sonra, `SST_Ozluk` içinde):**
```sql
CREATE USER [ASELSAN\SST-KYD-ABRM] FOR LOGIN [ASELSAN\SST-KYD-ABRM];
ALTER ROLE ozluk_kullanici ADD MEMBER [ASELSAN\SST-KYD-ABRM];
```
**Plan B (grup alınamazsa; giriş sunucuda mevcut, çalıştığı sınandı):**
```sql
CREATE USER [NT AUTHORITY\Authenticated Users] FOR LOGIN [NT AUTHORITY\Authenticated Users];
ALTER ROLE ozluk_kullanici ADD MEMBER [NT AUTHORITY\Authenticated Users];
```
Herkes sunucuya ve bu veritabanına bağlanır; kayıtsız kişi satır görmez. Diğer veritabanlarının `guest` durumu IT'nin konusudur. Grup sonradan açılırsa yukarıdaki iki satırın grup sürümü çalıştırılıp bu kullanıcı `DROP USER` ile kaldırılır; veri ve roller aynen kalır.
Rol ve kapsam uygulamadan (kullanıcı yönetimi) verilir; grup üyesi olup `dbo.kullanicilar`'da olmayan kişi hiçbir satır görmez.
Log kişi hesabıyla yazılır (`ORIGINAL_LOGIN()`); grup üzerinden bağlansa bile.
Roller: `yonetici` (her şey, kullanıcı yönetimi), `ik` (kapsamında okur/yazar), `goruntuleyici` (kapsamında okur). Kapsam = birim ve alt birimleri; boş = tüm kurum. Durum grubu kapsamı sonraki dilimde.
