# Özlük – çalışma kuralları (Claude için)

Proje: Özlük personel uygulamasının SQL Server'a doğrudan bağlanan tek dosyalık Windows sürümü (.NET 10 + WinForms + WebView2).
Önce `README.md` (kurallar, durum), sonra `docs/PLAN.md` oku; başka dosyayı gerektikçe aç. Mimari: `docs/MIMARI.md`; köprü komutları: `docs/ARAYUZ.md`.

## Token tasarrufu (kullanıcı ücretsiz planda)
- Büyük dosyaları baştan sona OKUMA. Önce `grep -n`, `sed -n`, kesit.
- Sohbette kısa yaz. Uzun açıklama `docs/` içine gider.
- Her dilimi tek seferde bitir: yaz → dalda commit → `gh run watch` → yalnızca hata satırlarını oku.
- Derleme loglarını tamamını okuma: `gh run view --log-failed | tail -40`.
- Dilim bitince güncelle: `docs/PLAN.md` durumu, `CHANGELOG.md`, `README.md` durum tablosu, yeni komutlar `docs/ARAYUZ.md`, mimari değişirse `docs/MIMARI.md`.
- Word/artifact/rapor yalnızca istenirse.
- Dilim teslim mesajına sınama listesini (madde madde, kim/ne yapar/beklenen) sohbette yaz; kullanıcı birleştirmeden önce depodaki belgeleri göremiyor.

## Kararlar (değişmez, kullanıcı onayladı)
- Kimlik: Windows kimliği; bağlantı izni AD güvenlik grubundan (`ASELSAN\SST-KYD-ABRM`, IT açar). Kişi başı rol ve kapsam uygulama tablosunda (`dbo.kullanicilar`, anahtar `ORIGINAL_LOGIN()`), satır düzeyi güvenlik sunucuda. Grup alınamazsa Plan B: sunucuda var olan `NT AUTHORITY\Authenticated Users` girişi (başka kullanıcıyla 4.11.2026'da sınandı, çalışıyor); kod değişmez, yalnızca `CREATE USER` adındaki ilke değişir. (Önceki "kullanıcı başına SQL girişi" kararı bununla değişti.)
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
- Yol: uygulama `src/Ozluk.App/`, testler `tests/Ozluk.Tests/` (SQL gerektirmeyen xUnit), arayüz kaynağı `ui-src/`. Arayüz `index.html` derlemede üretilir, depoda yok.
- Yeni mantık için mümkün olduğunca SQL'siz birim testi ekle; SQL'e bağlı olanı `docs/test-dilim-N.md` listesine yaz.
- Bu depo `ozluk_html` (SQLite) projesinden ayrıdır; karıştırma.
