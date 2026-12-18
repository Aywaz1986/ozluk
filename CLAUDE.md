# Özlük – çalışma kuralları (Claude için)

Proje: Özlük personel uygulamasının SQL Server'a doğrudan bağlanan tek dosyalık Windows sürümü (.NET 10 + WinForms + WebView2).
**Önce `docs/SQL-ORTAK-YAPI.md` (tek başına yeterli el kitabı: akış, mimari, SQL, test, güvenlik)**; sonra `README.md` (kurallar, durum), sonra `docs/PLAN.md` oku; başka dosyayı gerektikçe aç. Mimari: `docs/MIMARI.md`; köprü komutları: `docs/ARAYUZ.md`.

## Token tasarrufu (kullanıcı ücretsiz planda)
- Büyük dosyaları baştan sona OKUMA. Önce `grep -n`, `sed -n`, kesit.
- Sohbette kısa yaz. Uzun açıklama `docs/` içine gider.
- Her dilimi tek seferde bitir: yaz → dalda commit → `gh run watch` → yalnızca hata satırlarını oku.
- Derleme loglarını tamamını okuma: `gh run view --log-failed | tail -40`.
- Belgeler (CLAUDE.md, README.md, docs/YETKI.md dahil) her zaman güncel olur: karar, yetki, komut veya durum değişince aynı dalda, aynı commit'te güncelle; kullanıcı bunu kalıcı kural olarak istedi (7.11.2026).
- Dilim bitince güncelle: `docs/PLAN.md` durumu, `CHANGELOG.md`, `README.md` durum tablosu, yeni komutlar `docs/ARAYUZ.md`, mimari değişirse `docs/MIMARI.md`.
- Word/artifact/rapor yalnızca istenirse. İSTİSNA: `docs/Kullanma-Kilavuzu.docx` (resimli kullanma kılavuzu) her zaman güncel tutulur (kullanıcı kalıcı kural olarak istedi, 11.11.2026): ekran, menü, komut, yetki veya akış değişen her dilimde aynı commit'te `tools/kilavuz/kilavuz.js` içindeki ilgili bölümü düzelt, gerekiyorsa `tools/kilavuz/ekran_goruntusu.py` ile görüntüleri yenile, `node kilavuz.js` ile docx'i üret (bkz. tools/kilavuz/README.md).
- **CI bitmeden teslim yok (kullanıcı kalıcı kural koydu, 18.12.2026):** push sonrası `derle`, `arayuz`, `sql`, `gizli-bilgi`, `kontrol` çalışmalarının HEPSİ bitip yeşil olmadan dilimi/düzeltmeyi "hazır" diye bildirme; bitene kadar bekle (gh api .../check-runs ile sorgula), hata varsa önce düzelt, sonra yanıtla. Bekleme sürerken "derleniyor" demek teslim sayılmaz.
- Dilim teslim mesajına sınama listesini (madde madde, kim/ne yapar/beklenen) sohbette yaz; kullanıcı birleştirmeden önce depodaki belgeleri göremiyor.

## Kararlar (değişmez, kullanıcı onayladı)
- Kimlik: Windows kimliği; bağlantı izni `NT AUTHORITY\Authenticated Users` girişinden (AD grubu planı 7.11.2026'da İPTAL: IT grup açmıyor; sunucuda var olan giriş, 4.11.2026'da sınandı, çalışıyor). Kişi başı rol ve kapsam uygulama tablosunda (`dbo.kullanicilar`, anahtar `ORIGINAL_LOGIN()`), satır düzeyi güvenlik sunucuda. Yetkiyi bağlantı izni değil `dbo.kullanicilar` kaydı verir: tabloda olmayan kişi bağlansa da satır görmez. (Önceki "kullanıcı başına SQL girişi" kararı bununla değişti.)
- Log: işlemi yapan kişiyi sunucu yazar (`SUSER_SNAME()`), kullanıcıda yalnızca INSERT yetkisi.
- Belge ve fotoğraf veritabanında (varbinary). Şifreleme: TLS + yetki.
- Güncelleme: veritabanında asgari uygulama sürümü ve şema sürümü; kontrol ilk sürümden itibaren vardır.
- Arayüz ham SQL göndermez; C# tarafında adlandırılmış komutlar (`Bridge`).
- CI: `build.yml` (derleme+test) ve `guvenlik.yml` (gitleaks). CodeQL özel depoda ücretli (Advanced Security), kullanılmaz; derlemede .NET güvenlik çözümleyicileri açıktır.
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
- Yayın: Aşama 1 Murat tek başına 1 hafta (taşınmış kendi verisiyle) → Aşama 2 birkaç kişi → Aşama 3 toplu yayın; Dilim 12 toplu yayından önce. Bu sürede geliştirme ve hata düzeltmesi sürer (9.11.2026). **Pilot veritabanı atılabilir (9.11.2026):** Aşama 1'de sunucudaki veri Murat'ın gerçek verisidir ama kalıcı sayılmaz; hafta sonunda tüm sunucu verisi silinip temiz kurulum + asıl verinin yeniden taşınmasıyla canlıya alınır (docs/TASIMA.md). Bu yüzden pilotta oluşan bozulma önemsizdir; hatalar kayda geçirilir.
