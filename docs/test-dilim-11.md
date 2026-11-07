# Dilim 11 sınama listesi (SQL sunucusunda sınanmadı)

Ön koşul: 9a–9d birleşmiş ve şema yükseltilmiş olmalı (014 betiği `sp_belge_imza` ekler; yönetici ekranı veya `--sqltest` ile "yükselt").

| # | Kim | Ne yapar | Beklenen |
|---|-----|----------|----------|
| 1 | Yönetici | Uygulamayı yeni exe ile aç, Ayarlar'da şema yükseltmesini çalıştır | Şema sürümü 14 olur, hata yok |
| 2 | Yönetici (A bilgisayarı) + başka kullanıcı (B bilgisayarı) | A, bir personele belge ekler | B'de en geç 20 sn içinde kart yenilenir, "Başkasının değişikliği yüklendi" çıkar, belge listede görünür |
| 3 | Aynı | A belgeyi siler veya türünü değiştirir | B 20 sn içinde yeni durumu görür |
| 4 | Kapsamlı kullanıcı | Kapsamı dışındaki personele belge eklenir | Kapsamlı kullanıcıda yenileme tetiklenmez |
| 5 | Yönetici | Ayarlar > Kullanıcılar ve güvenlik > "Asgari sürümü görüntüle / değiştir" | Mevcut asgari sürüm, çalışan sürüm, şema sürümü görünür |
| 6 | Yönetici | Asgari alana `abc` yazıp Kaydet | "Sürüm biçimi geçersiz" uyarısı, kayıt yapılmaz |
| 7 | Yönetici | Çalışan sürümden büyük (örn. 99.0.0) yazıp Kaydet | "Çalışan sürümden büyük olamaz" hatası |
| 8 | Yönetici | Çalışan sürümle aynı değeri kaydet | "Asgari sürüm kaydedildi"; eski exe (daha küçük sürüm) açılışta "Güncel exe'yi kullanın" ile engellenir |
| 9 | Yönetici | Asgari alana `0.0.0` yaz | Kısıt kalkar, eski exe yine bağlanır |
| 10 | Düzenleyici/Görüntüleyici | Ayarlar > Kullanıcılar ve güvenlik | Asgari sürüm bölümü görünmez |
| 11 | Sen (GitHub) | Dal gönderildikten sonra Actions > `guvenlik` | Yeşil; kırmızıysa hata satırı dosya/kural adını söyler (içerik gizlenir) |

SSMS ile kontrol (isteğe bağlı): `SELECT * FROM dbo.uygulama_ayar WHERE anahtar = N'asgari_uygulama_surumu';`
