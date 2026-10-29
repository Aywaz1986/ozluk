# Dilim 1 sınama listesi (SQL gerekmez)

Actions → son çalışma → Artifacts → `Ozluk-0.1.N` indirin. İçinde yalnızca `OzlukDemo.exe` olmalı (wwwroot yok).

| # | Sınama | Beklenen |
|---|---|---|
| 1 | exe'yi tek başına bir klasöre koyup açın (WebView2Runtime klasörü yanında olabilir) | Açılır, arayüz görünür |
| 2 | Pencere başlığı | "… · 0.1.N" sürüm numarası görünür (N = Actions çalışma no) |
| 3 | Ortamı göster | `uygulamaSurumu` = 0.1.N, `yonetici` = false |
| 4 | Köprü gecikmesi | Önceki gibi birkaç ms |
| 5 | Kapatıp yeniden açın | Hızlı açılır |
| 6 | `%LocalAppData%\OzlukDemo\ui\` | Tek bir klasör, içinde `index.html` |
| 7 | Sunucu hazırsa Bağlan, şema, kayıt | Öncekiyle aynı çalışır |

Sonucu "1-6 geçti" veya "3 kaldı: <mesaj>" biçiminde yazmanız yeterli.
