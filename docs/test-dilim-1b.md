# Dilim 1b sınama listesi (SQL gerekmez)

Artifacts → `Ozluk-0.1.N` → `OzlukDemo.exe`. Bu sürüm **gerçek Özlük arayüzünü** WebView2 içinde açar (veri katmanı hâlâ eski SQLite/dosya yöntemidir).

| # | Ne yapın | Beklenen |
|---|---|---|
| 1 | exe'yi açın | Gerçek Özlük ekranı (eski HTML ile aynı görünüm) |
| 2 | Bir veritabanı klasörü seçin/oluşturun, kayıt ekleyin, kaydedin | Bugünkü gibi çalışır (yedek klasörünüzde deneyin, gerçek veride değil) |
| 3 | Fotoğraf ekleme, kart/albüm yazdırma, Excel dışa aktarma | Çalışır, indirme ve yazdırma penceresi açılır |
| 4 | `OzlukDemo.exe --sqltest` (komut istemi veya kısayol "Hedef" sonuna ekleyin) | SQL sınama sayfası açılır |
| 5 | Gözlemlediğiniz farklar | Eski HTML'e göre bozulan veya çalışmayan her şeyi yazın |

Sonuç: "1-5 geçti" veya "3 kaldı: ne oldu". Bu dilimin amacı, eski arayüzün WebView2 içinde sorunsuz çalıştığını görmek.
