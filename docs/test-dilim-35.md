# Dilim 35 sınama listesi — içe aktar, Excel, mükerrer SAT (SQL 027 sunucuda sınanmadı)

Önkoşul: db_owner hesabıyla `OzlukDemo.exe --sqltest` › Bağlan › Şema kurulumu (027 bekleyen olarak görünür). Sonra normal exe.

| # | Kim | Ne yapar | Beklenen |
|---|---|---|---|
| 1 | Yönetici | Satın Almalar › "⬇ Excel'e Aktar" | `SatinAlma_<tarih>.xlsx` iner; başlıklar Türkçe, tarihler gg.aa.yyyy; listede filtre varsa yalnız süzülen kayıtlar |
| 2 | İK | Aynı düğme | Çalışır; "İçe Aktar" ve "Mükerrer SAT" düğmeleri yok |
| 3 | Yönetici | "İçe Aktar" › eski `satinalma.db` seç | Önizleme: kayıt sayısı (≈500), havuz değeri sayısı, "sunucuda zaten aynısı olan N kayıt"; ilk 8 satır |
| 4 | Yönetici | "N kaydı aktar" | Parça parça ilerleme; sonunda "N kayıt içe aktarıldı"; liste dolar; tutar, tarih, SAT emri doğru; eski düzenleme geçmişi detayda korunmuş; havuzlar (bölge, tür...) dolu |
| 5 | Yönetici | Aynı dosyayı tekrar içe aktarır | Hepsi "zaten var": "0 kaydı aktar" (kutuyu işaretlersen eklenir) |
| 6 | Yönetici | 1'deki Excel'i içe aktarır | Sütunlar tanınır, 0 yeni (hepsi mevcut); sütun adı değiştirilmiş Excel'de eşleşen sütun sayısı yazılır, başlık hiç tanınmazsa açıklayıcı hata |
| 7 | Yönetici | "Mükerrer SAT" | Aynı SAT emrine sahip kayıtlar gruplanır; çakışmasız gruplar işaretli, çakışmalılar işaretsiz |
| 8 | Yönetici | Bir grupta ana kayıt ve farklı alan değerlerini seçip birleştirir | Onaydan sonra "N grup birleştirildi"; diğer kayıtlar listeden kalkar; ana kayıtta seçilen değerler, geçmişte birleştirme notu ve elenen değerler |
| 9 | Yönetici | Mükerrer yokken "Mükerrer SAT" | "Mükerrer kayıt bulunamadı" |
| 10 | Yönetici | İşlem günlüğü | "Satın alma içe aktar" ve "Satın alma birleştir" satırları |
