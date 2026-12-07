# Mimari

## Belge ve fotoğraf (Dilim 7)
Belgeler `dbo.belgeler`'de varbinary; tabloya doğrudan izin yok, `sp_belge_*` yordamları EXECUTE AS OWNER çalışır ve kapsamı `fn_kapsam`/`ORIGINAL_LOGIN()` ile denetler. Fotoğraf `personeller.foto`'dan okunur (satır düzeyi güvenlik zaten uygular); arayüz açılışta fotoğrafsız yükler, `fotoYukle` ile arka planda doldurur, `rv` değişmeyenleri önbellekte tutar.

## Katmanlar (kullanıcı bilgisayarında tek exe)
| # | Katman | Klasör | Görev |
|---|---|---|---|
| 1 | Arayüz | `ui-src/` → `Ui/index.html` (exe'ye gömülü) | Mevcut Özlük ekranları, WebView2 içinde |
| 2 | Köprü | `Bridge/` | JSON mesaj {id, cmd, args} ↔ {id, ok, data / code, error}; adlandırılmış komutlar, ham SQL yok |
| 3 | Servisler | `Services/` (Dilim 4+) | İş mantığı: personel, belge, organizasyon, talepler |
| 4 | Güvenlik | `Security/` (Dilim 3) | Giriş, rol, kapsam, sürüm kontrolü |
| 5 | Veri erişimi | `Data/` | SqlClient, parametreli sorgu, işlem, Migrator |
| — | Kabuk | `Shell/` | Pencere, WebView2 bulma, arayüzü yerel klasöre açma |

Sunucu (IT): SQL Server, `Ozluk` veritabanı, `Turkish_CI_AS`. Bağlantı TLS ile; kullanıcı başına SQL girişi.

## Karar kayıtları
Değişmez kararlar `CLAUDE.md` içinde. Gerekçeleri:
- **Okuma = bellek kopyası (Dilim 4):** WebView2 içinde arayüz açılışta bağlantı ekranı gösterir; C# yetkili satırları (RLS) 1000'lik sayfalarla okur, JS bunları bellekteki sql.js `personeller`/`organizasyon` tablolarına yazar. Tüm liste/filtre/kart kodu değişmeden çalışır. Rol sunucudan gelir (`ik`→düzenleyici), `readOnly` açıktır (yazma Dilim 5). Yazma (Dilim 5): yerel kopya iyimser güncellenir, değişiklik kuyruğu `personelYaz` ile tek işlemde sunucuya gider (satır sürümü uyuşmazlığı = çakışma, hepsi geri alınır ve veri yeniden yüklenir); geçmiş/günlük sunucuda yazılır. Yeni kayıtta sunucu kimliği beklenir. Taze tutma: Yenile düğmesi + 60 sn'de bir `personelSurum` parmak izi. Fotoğraf yüklenmez. Sınır: çok büyük veride (≈20 bin+) ağır ekranlar adaptöre alınır.
- **Windows kimliği + `Authenticated Users` bağlantı izni (AD grubu iptal, 7.11.2026):** bağlantı izni bu girişten, yetki kayıttan; rol/kapsam `dbo.kullanicilar` tablosunda `ORIGINAL_LOGIN()` ile eşlenir ve satır düzeyi güvenlikle (`fn_kapsam`, `pol_personeller`) sunucuda uygulanır. Kayıtsız/pasif kullanıcı satır görmez. Yönetim işlemleri yalnızca yordamlarla (`sp_*`), yönetici denetimi yordam içinde. Sürüm: `connect` sonrası `Surum.Denetle` (eski exe ve yeni şema engellenir; kaza önleme, güvenlik değil).
- **Log sunucu kimlikli:** `SUSER_SNAME()` ve `SYSDATETIME()` sütun varsayılanı; kullanıcıya yalnızca INSERT. Kullanıcı başkasının adıyla yazamaz.
- **Belge/fotoğraf veritabanında:** tek yedek, tek yetki. Express sürümde 10 GB sınır riski.
- **Şifreleme:** TLS + yetki. Sunucu yöneticisi ve yedek dosyasına erişenler hassas alanı düz görür; bilgi güvenliği birimiyle teyit edilir. Alan şifreleme sonradan eklenebilir.
- **Sürüm kontrolü:** veritabanında asgari uygulama sürümü ve şema sürümü. Kaza önleme amaçlıdır, güvenlik önlemi değildir. Kontrol ilk girişli sürümden itibaren vardır.
- **Arayüz exe içinde:** sürüm ile arayüz her zaman eşleşir. Açılışta `%LocalAppData%\OzlukDemo\ui\<derleme kimliği>` klasörüne açılır.

## Kurum varsayılanı (Dilim 22)
`KurumVar` (044e): ayar `kurum_varsayilan` = {tema, font{kapsam}, boyut{kapsam}, zoom}. Öncelik: kişisel (localStorage `ozluk_tema`, `ozluk_font_settings_v1`, zoom.txt) > kurum varsayılanı > yerleşik. Zoom için C# tarafı kişisel dosya var mı bilir (`yakinlastirOku.kisisel`); kurum değeri `yakinlastirUygula` ile kalıcı yazmadan uygulanır. Yüzen bağlantı paneli (`ServerMode._yuzen`) konum/durumu localStorage `ozluk_srvbar_*` anahtarlarında tutar.

## Tema (Dilim 21)
`Theme` (044c) tanımları (hazır: Çelik, Gök Mavi, Buzul, Gece Camı, Gün Batımı, Okyanus; ek cam değişkenleri `x`, koyu tema `data-koyu`; özel: ayar `temalar`) CSS değişkenlerine (`--page`, `--ink`, `--side`, `--card`, `--rad`, `--blur`, `--zemin` …) ve `<html data-cam>` bayrağına çevirir; `ThemePanel` (044d) Ayarlar › Görünüm'de seçim ve düzenleme arayüzüdür. Kişisel seçim `localStorage ozluk_tema` / `ozluk_cam` (PREF_KEYS ile sunucuya kişisel eşlenir), kurum varsayılanı `tema_varsayilan`. Cam görünüm yalnız `html[data-cam="1"]` kurallarıyla açılır; yazdırmada kapalıdır.

## WebView2
1. Sistemde kurulu çalışma zamanı varsa o kullanılır.
2. Yoksa exe yanındaki `WebView2Runtime` veya `Microsoft.WebView2.FixedVersionRuntime.*` klasörü.
3. Sabit sürüm ağ yolundaysa sandbox başlamaz: `%LocalAppData%\OzlukDemo\Runtime\` altına bir kez kopyalanır.
Kullanıcı verisi (WebView2 profili, ayarlar) hep `%LocalAppData%\OzlukDemo\` altındadır; yönetici yetkisi gerekmez.

## Veri akışı (örnek: kayıt güncelleme)
arayüz `await call("personelGuncelle", {...})` → Bridge komut tablosunda bulur → servis yetkiyi denetler → SqlClient parametreli `UPDATE ... WHERE id=@id AND rv=@rv` → 0 satır etkilendiyse `cakisma` kodlu hata → arayüz "kayıt başkası tarafından değiştirilmiş" gösterir.

## Dağıtım
Tek `OzlukDemo.exe` kurum sunucusuna konur. Güncelleme: yeni sürüm yeni klasöre konur, kısayol yönlendirilir (açık exe kilitlenir); ardından asgari sürüm yükseltilerek eski kopyalar devre dışı bırakılır. SmartScreen uyarısı imzasız exe'de beklenir (yönetici gerekmez); kalıcı çözüm kod imzası veya intranet bölgesi.
- **Sessiz bağlanma (Dilim 11d):** `loadConn` önce exe klasöründeki `Ozluk.baglanti.json` (ortak varsayılan; yalnızca sunucu, veritabanı, Windows kimliği), yoksa kullanıcıya özel DPAPI kaydını okur. Açılış sırası: bağlan (`connect` + `surumAyri`) → `ben` → `surumKontrol` → yetkiler → veri. Bağlantı formu yalnızca yönetici linkiyle açılır. Sunucu/veritabanı adı yönetici dışında arayüzde gösterilmez.
- **Görünürlük (Dilim 11d):** `Visibility` servisi; kurallar ortak ayarlarda. Sekme/alan kapsamı = durum VE birim (alt birimler dahil).
- **Outlook (Dilim 11b):** klasik Outlook COM ile (`OutlookService`, late binding, STA iş parçacığı). Mail yalnızca pencere açılarak veya Taslaklar'a kaydedilerek hazırlanır; programdan otomatik gönderim yoktur (kural ve test: kaynakta `.Send(` bulunmaz). Yeni Outlook (web) desteklenmez; sunucu tarafı zamanlanmış gönderim bu yapının kapsamı dışındadır.

Dilim 23: `srvbar_konum` ayarı = {x,y,w,h} (yönetici iğnesi; kişisel: localStorage `ozluk_srvbar_pos`, `ozluk_srvbar_pin`). `VesikalikAta` (030b) + `database.vesikalikAdaylari()`. Kartlardan açılan listelerde süzgeç `analiz:1` rozetle aynı kapsamı uygular. MainForm: DownloadStarting/LaunchingExternalUriScheme.

## Liste kontrolü (Dilim 27)
`services/listCheck.js` (sicil/ad normalleştirme, sütun tahmini, `lkKarsilastir`: yok/benzer/ayrıldı/listede yok/ad-birim farkı) ve `components/listCheck.js` (pencere, hızlı kayıt köprüsü, Excel). Kaynak fikir Liste_karsilastirma deposu; sicile göre eşleşir, A listesi Özlük kayıtlarının bellek kopyasıdır.

## Bağlantı sınaması (Dilim 30)
`Services/BaglantiSinamasi.cs`: SQL'e bağlı olmadan sırayla bu bilgisayarın ağ bilgisi (arayüz, VPN/sanal, IP, geçit, DNS) → ad çözümleme (5 sn) → SQL Browser (adlandırılmış örnekse) → ping → TCP port (3 deneme; aralıklı kopmayı yakalar) → yol izleme (yalnız port erişilemezse, TTL ile paralel) / paket boyutu-MTU ölçümü (port açıksa, DF bayraklı ping yükleri 1472…500 B) → SQL oturumu (yalnız port açıksa; havuzsuz, 10 sn). `KararVer` adımlardan karar üretir (DNS / port zaman aşımı / reddedildi / kararsız / yavaş / SQL hatası / sağlam). Rapor düz metin; parola yazılmaz. Arayüz: bilgi ekranındaki ve yönetici formundaki "Bağlantıyı sına" düğmesi (`ServerMode._sinama`). Testler: `BaglantiSinamasiTests` (SQL'siz; yerel dinleyici).

## Sütun menüsü ve kart sıralama (Dilim 29)
`ColumnFilter` (`023b`): başlık ▾ düğmesi → sıralama + değer listesi. Filtre `filters.hf = {sütun:{list,bos}}` olarak tutulur; `_where` yalnız `FIELD_MAP`'te olan sütunları kabul eder (`Object.hasOwn`), değerler parametredir. `repo.distinctN(sütun, filtreler)` değer/adet verir (sütunun kendi filtresi hariç). Çip, kayıtlı filtre açıklaması ve dışa aktarma aynı `filters` üzerinden çalışır. Genel analizde yalnız üstteki sayaç kartları (`.kpi[data-kid]`) sürüklenebilir; sıra `localStorage['ozluk_kpi_sira']` (kullanıcıya özel, yoksa varsayılan sıra); alttaki büyük bölümler sabittir. Sunucu tarafında değişiklik yok.

## Satın Almalar (Dilim 34)
SAT takip aracı Özlük'e sol menü sekmesi olarak taşındı (`ui-src/app/057i_js_components_satinalma.js`, stiller `ui-src/sat.css` `.sat` altında; `build.py` `/*@SAT_CSS@*/` yerine koyar). Veri `dbo.satinalma` + `dbo.sat_havuz` (SQL 026); `SatService` yalnız `sp_sat_*` yordamlarını çağırır (`satYukle/satKaydet/satSil/satHavuzYaz`). Arayüz tüm kayıtları belleğe alır (≈ 500 satır), arama/filtre/sıralama istemcide; personel listesi Özlük bellek kopyasından. Yazdırma Özlük'ün gizli iframe yoluyla (`printHtml`). İçe aktarma (satinalma.db sql.js ile istemcide okunur, Excel SheetJS ile) ve mükerrer birleştirme sunucuya tek işlemlik yordamlarla gider (SQL 027). Ayrıntı: docs/SAT-MIMARI.md.

## Telefon rehberi (Dilim 26, 28)
Dilim 28: `vcKatla` 75 BAYT (UTF-8) katlar; `google` seçeneği dahiliyi virgülle birleştirmez ve N'yi boş bırakmaz; `vcT` denetim/sıfır genişlikli karakterleri atar; `eff()` isim ön ekini (`oturum.onek`) ad ve görünen ada ekler. Exe simgesi: `src/Ozluk.App/Assets/ozluk.ico` (`ApplicationIcon`), ana pencere simgesi `MainForm` içinde exe'den alınır.

`services/vcard.js` (saf işlevler: vCard 2.1/3.0/4.0, Outlook/Google CSV, kendini sınama, telefon düzeltme) ve `components/vcardDialog.js` (kapsamdan gelen kayıtlar + elle alanlar, denetim, indirme). Giriş: ExportDialog'da "vcard" biçimi. Kaynak VCARD_REHBER v2.3.0 (Aywaz1986/VCARD_REHBER); iki kopya ayrı evrilir.

## Otomatik test katmanları (Dilim 25)
- `tests/Ozluk.Tests`: SQL'siz birim testleri (windows).
- `tests/Ozluk.SqlTests` + `sql-test.yml`: SQL Server 2019 konteynerinde betikler ve saklı yordamlar (harmanlama, tekrar çalıştırma, işlev).
- `ui-src/tests` + `arayuz-test.yml`: Playwright, sahte köprü, sunucu modu duman testi.
- `Services/SunucuDenetimi.cs`: canlı sunucuda aynı denetim (uygulamada "Sunucu denetimi" düğmesi).
