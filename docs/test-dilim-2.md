# Dilim 2 sınama listesi (SQL Server gerekir) — SINANMADI

Bu dilimin T-SQL betikleri bir sunucuda çalıştırılarak henüz doğrulanmadı. İlk sınama sizin elinizde.
Gerekli: boş bir veritabanı (tercihen Turkish_CI_AS) ve içinde db_owner yetkili bir giriş (LocalDB de olur: sunucu `(localdb)\MSSQLLocalDB`, Windows kimliği).

`OzlukDemo.exe --sqltest` ile açın. **Gerçek veri olan bir veritabanında denemeyin.**

| # | Ne yapın | Beklenen |
|---|---|---|
| 1 | Bağlan | Sunucu bilgisi görünür |
| 2 | **Şema durumu** | Harmanlama, sürüm; "Uygulanan: yok", "Bekleyen: 1_sema" |
| 3 | **Şemayı kur / yükselt** | "Uygulanan betikler: 001_sema" |
| 4 | **Şema durumu** | "Uygulanan: 1", "Bekleyen: yok" |
| 5 | **Şemayı kur / yükselt** tekrar | "yok (hepsi güncel)", hata yok |
| 6 | Harmanlaması Turkish olmayan bir veritabanında kur | Engellenir, "zorla" kutusuyla geçilir |

SSMS ile de elle denenebilir: `Sql/001_sema.sql` dosyasını boş veritabanında çalıştırın (GO satırlarını SSMS tanır). Önce şu iki tabloyu oluşturan blok gerekir; en kolayı yukarıdaki arayüz yoludur.

Hata olursa mesaj "001_sema, N. blok: ..." biçiminde gelir; mesajı aynen yazmanız yeterli.
