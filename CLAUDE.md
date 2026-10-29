# Özlük – çalışma kuralları (Claude için)

Proje: Özlük personel uygulamasının SQL Server'a doğrudan bağlanan tek dosyalık Windows sürümü (.NET 10 + WinForms + WebView2).
Plan ve durum: `docs/PLAN.md` (her oturum başında yalnızca bunu oku). Mimari: kullanıcının mimari taslağı sohbetten özetlendi, aşağıda.

## Token tasarrufu (kullanıcı ücretsiz planda)
- Büyük dosyaları baştan sona OKUMA. Önce `grep -n`, `sed -n`, kesit.
- Sohbette kısa yaz. Uzun açıklama `docs/` içine gider.
- Her dilimi tek seferde bitir: yaz → dalda commit → `gh run watch` → yalnızca hata satırlarını oku.
- Derleme loglarını tamamını okuma: `gh run view --log-failed | tail -40`.
- Dilim bitince `docs/PLAN.md` içindeki durumu güncelle (işaretle, bir satır not).
- Word/artifact/rapor yalnızca istenirse.

## Kararlar (değişmez, kullanıcı onayladı)
- Kullanıcı başına SQL girişi; rol ve kapsam sunucuda (satır düzeyi güvenlik).
- Log: işlemi yapan kişiyi sunucu yazar (`SUSER_SNAME()`), kullanıcıda yalnızca INSERT yetkisi.
- Belge ve fotoğraf veritabanında (varbinary). Şifreleme: TLS + yetki.
- Güncelleme: veritabanında asgari uygulama sürümü ve şema sürümü; kontrol ilk sürümden itibaren vardır.
- Arayüz ham SQL göndermez; C# tarafında adlandırılmış komutlar (`Bridge`).
- Arayüz exe içine gömülür (disk klasörü değil).
- Veritabanı harmanlaması Turkish_CI_AS. SQL Server en az 2016 SP2, hedef 2019/2022.
- WebView2: sistemde varsa o, yoksa exe yanındaki sabit sürüm; ağ yolundaysa yerel kopya (`WebViewLocator`).

## Çalışma düzeni
- `main`'e doğrudan push yok. Dal: `dilim-N-ad`. Kullanıcı Actions çıktısını (Artifacts) indirip dener, onaylarsa dal birleştirilir.
- Depoya veri, parola, fotoğraf, Excel, bağlantı bilgisi KONMAZ (`.gitignore`). Sınama verisi uydurmadır.
- Kullanıcı Türkçe konuşur; yazışma ve arayüz metinleri Türkçe.
- Ortamda .NET SDK yok: derleme GitHub Actions'ta. T-SQL betiklerini sunucu gelmeden sınayamazsın; "sınanmadı" diye işaretle.
