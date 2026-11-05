# Dilim 6a sınama listesi (SQL Server gerekir) — SINANMADI

Önce `--sqltest` ile bağlanıp **Şemayı kur / yükselt** (004_ayarlar uygulanır).

| # | Kim | Ne yapın | Beklenen |
|---|---|---|---|
| 1 | yönetici | Normal açılış, Ayarlar'ı açın | Kullanıcılar/güvenlik, Özel alanlar, Bilgi talebi, Veri koruma, Organizasyon sekmeleri yok; Görünüm, Durum grupları, Belge listesi, Takvim, Kurallar var |
| 2 | yönetici | Kurallar ve eşikler'de bir eşik değiştirin, kapatıp açın | Değer korunur; SSMS: `SELECT * FROM dbo.ayarlar` içinde `kurallar` satırı; `islem_log`'da "Ayar değişikliği" |
| 3 | arkadaş (düzenleyici/görüntüleyici) | Programı açın | Yöneticinin yaptığı kural değişikliği görünür |
| 4 | yönetici | Görünüm'de bir tercih (yazı boyutu vb.) değiştirin | SSMS: `dbo.kullanici_ayar`'da `tercihler`, hesap=sizinki; arkadaşta değişmez |
| 5 | yönetici | Listede filtre kaydedin | Çıkış-giriş sonrası kayıtlı filtre kalır; `kullanici_ayar`'da `kayitli_filtreler` |
| 6 | arkadaş | Durum grupları veya Kurallar'da değişiklik yapmayı deneyin | Yetki yoksa sekme yazamaz; yazarsa "Ayar sunucuya kaydedilemedi… yalnızca yönetici" uyarısı, eski değer geri gelir |
| 7 | yönetici | Rolleri/güvenlik sorusu gibi yerel ayarlar | `dbo.ayarlar`'a yazılmaz (yalnızca bu bilgisayarda) |
