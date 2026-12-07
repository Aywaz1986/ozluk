# SQL ortak yapı ve çalışma el kitabı (Claude'un ilk okuyacağı tek belge)

> **Amaç.** Yeni oturumda, yeni projede ya da geliştirmeye dönüşte yalnızca bu belge okunarak: nasıl çalışılacağı (GitHub, dilim, test, belge), mimari kuralların, SQL Server standartlarının ve güvenlik/kod sağlığı düzeninin eksiksiz anlaşılması hedeflenir. Özlük projesinin tecrübelerinden derlenmiştir. Çakışma olursa **bu belge ve `CLAUDE.md` kararları** geçerlidir; değişecekse önce kullanıcıdan yazılı onay alınır.
> Sınanmamış T-SQL "sınanmadı" diye işaretlenir. Kullanıcı Türkçe konuşur; sohbet ve arayüz metinleri Türkçe, sohbet kısa.

İçindekiler: 0 Oturum başlangıcı · 1 Belge haritası · 2 GitHub ve dilim akışı · 3 Teslim ve sohbet kuralları · 4 Sunucu ve veritabanı · 5 Kimlik ve bağlantı · 6 Çekirdek şema ve SQL standartları · 7 Güvenlik modeli · 8 Betik ve sürüm düzeni · 9 İstemci mimarisi · 10 Test mimarisi · 11 Kod sağlığı ve güvenlik taraması · 12 CI iş akışları · 13 Yeni proje kontrol listesi · 14 Özlük'ten dersler · 15 Sunucuyu paylaşmanın etkileri

## 0. Oturum başlangıcı (sıra)
1. Bu belgeyi oku. (Özlük deposundaysan sonra `CLAUDE.md` → `README.md` (kurallar + durum tablosu) → `docs/PLAN.md`; başka dosyayı gerektikçe aç.)
2. Bellekte `/topics/sql-server-ortak-yapi.md` varsa bu belgeye işaret eder; gerekiyorsa `memory_list` ile kullanıcı tercihlerine bak.
3. **Token tasarrufu (kullanıcı ücretsiz planda):** büyük dosyayı baştan sona okuma; `grep -n`, `sed -n`, kesit kullan. Derleme logunu tam okuma: `gh run view --log-failed | tail -40`. Uzun açıklama sohbete değil `docs/` içine.
4. Ortamda **.NET SDK yok**: C# derlemesi/testi GitHub Actions'ta. Yerelde yalnızca arayüz (`ui-src`, Python/Playwright) ve T-SQL metni üretilebilir; SQL sunucusuna erişim yok.
5. Yeni proje ise: Bölüm 13 listesini izle; önce SQL/yetki iskeleti, sonra varlıklar.

## 1. Belge haritası (hangi bilgi nerede; tekrar yazma)
| Dosya | Tutar | Güncelleme kuralı |
|---|---|---|
| `docs/SQL-ORTAK-YAPI.md` (bu) | Projeler arası yöntem, standart, ders | Yöntem/standart/ders değişince |
| `CLAUDE.md` | Claude için kısa çalışma kuralları + onaylı **değişmez kararlar** | Karar/komut/yetki değişince aynı commit |
| `README.md` | Kuralların özeti, **dilim durum tablosu**, depo ağacı | Her dilim bitince durum satırı |
| `CHANGELOG.md` | Dilim bazlı değişiklik, en yeni üstte; sürüm `0.1.<Actions run no>` | Her dilimde |
| `docs/PLAN.md`, `docs/DILIMLER.md` | Yol haritası ve dilim ayrıntısı/durumu | Her dilimde durum |
| `docs/MIMARI.md` | Katmanlar, veri akışı | Mimari değişirse |
| `docs/ARAYUZ.md` | Köprü komutları tablosu (her komut burada geçer; `mimari_kontrol.py` denetler) | Yeni/değişen komut |
| `docs/SQL.md`, `docs/YETKI.md` | Şema ayrıntısı, rol/yetki tablosu | Şema/yetki değişince |
| `docs/test-dilim-N.md` | Kullanıcının uygulayacağı sınama listesi (kim/ne yapar/beklenen) | Her dilimde |
| `docs/GITHUB.md` | Kullanıcıya yönelik GitHub rehberi | Akış değişirse |
| `docs/KOD-SAGLIGI.md` | Kod sağlığı araç ve durumu | Araç değişirse |
| `docs/TASIMA.md` | Pilot sonrası temiz kurulum + veri taşıma | Süreç değişirse |
| `docs/Kullanma-Kilavuzu.docx` | Resimli kullanma kılavuzu; kaynak `tools/kilavuz/kilavuz.js` | Ekran/menü/komut/yetki/akış değiştiğinde aynı commit (`node kilavuz.js`; görüntü: `tools/kilavuz/ekran_goruntusu.py`) |

Kurallar: belgeler **her zaman güncel** (kullanıcı kalıcı kural olarak istedi, 7.11.2026); Word/artifact/rapor yalnızca istenirse (istisna: kılavuz). Depoda bilgi **bir yerde** tutulur, diğerleri ona bağlanır. `CLAUDE.md` karar ekler/çıkarırsa README kural 5'i bozulmaz.

## 2. GitHub ve dilim akışı
- Depo özel (`Aywaz1986/ozluk`). **`main`'e doğrudan push yok.** Dal: `dilim-N-ad` (belge işi: `docs-ad`). Dal koruma kuralı ücretsiz özel planda API'den kurulamadı; disiplin kuraldır.
- Her dilim **tek seferde**: yaz → dalda commit → push → `gh run watch` → yalnız hata satırlarını oku → düzelt. Küçük ve bağımsız dilimler; dilim bitmeden sonrakine geçilmez.
- Akış: Claude dala gönderir → Actions derler → kullanıcı Actions › Artifacts › `Ozluk-0.1.N`'yi indirip `docs/test-dilim-N.md` listesini dener → onaylarsa **PR birleştirilir** → sonraki dilim `origin/main` üzerine kurulur (`git fetch && git checkout -B dal origin/main`).
- PR açma: `gh pr create` bu ortamda çalışmadı; **`gh api repos/Aywaz1986/ozluk/pulls -f title=… -f head=… -f base=main -f body=…`** kullan. Birleştirmeyi kullanıcı yapar.
- **CHANGELOG çakışması** paralel PR'larda olağandır: `git merge origin/main`, çakışma işaretlerini kaldır, **iki bölümü de koru**, tekrar push.
- Derle işi yeniden çalıştırılabilir olmalı: aynı `exe-N` Release/etiketi varsa önce silinir (`build.yml`). Artifact kotası dolarsa exe yedek olarak Release `exe-N`'ye konur.
- **Commit/PR imzası** (sistem hatırlatıcısındaki satırlar): commit sonu `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Claude-Session: <oturum URL>`; PR gövdesi sonu `🤖 Generated with [Claude Code](https://claude.com/claude-code)` + oturum URL.
- Depoya **konmaz**: personel verisi, parola, fotoğraf, Excel, `.db`, bağlantı bilgisi, anahtar (`.gitignore`). Sınama verisi uydurmadır. `git status`'ta şüpheli dosya çıkarsa `git restore --staged` ve depo dışına taşı. gitleaks tüm geçmişi tarar.
- Ayrı projeler karıştırılmaz: Özlük SQL Server sürümü, `ozluk_html` (SQLite) projesinden ayrıdır.
- Sürüm: `0.1.<Actions run no>`; Dependabot aylık (nuget, github-actions).

### Yayın aşamaları (Özlük)
Aşama 1 yalnız Murat 1 hafta (kendi taşınmış verisiyle) → Aşama 2 birkaç kişi → Aşama 3 toplu yayın. **Pilot veritabanı atılabilir:** hafta sonunda sunucudaki veri silinir, temiz kurulum + asıl veri yeniden taşınır (`docs/TASIMA.md`: yedek → temiz DB → betikleri baştan → veri taşıma). Pilotta oluşan bozulma önemsiz, hatalar kayda geçer. **Kod sağlığı dilimi (12) her zaman en sondadır**; sonra tam fonksiyon testi, pilot, canlıya geçiş.

## 3. Teslim ve sohbet kuralları
- **Bitmiş dilim** = kod derleniyor + C# testleri yeşil + `docs/test-dilim-N.md` yazılı + CHANGELOG ve PLAN/README durumu güncel + yeni köprü komutları `docs/ARAYUZ.md`'de + mimari değiştiyse MIMARI + ekran/yetki değiştiyse kılavuz docx güncel. **Sınanmayan şey "bitti" değildir** (SQL'e bağlı iş `[~]` sınanmadı kalır).
- Dilim teslim mesajına **sınama listesini (madde madde: kim / ne yapar / beklenen) sohbette yaz**; kullanıcı birleştirmeden önce depodaki belgeleri göremiyor.
- Yeni mantık için mümkün olduğunca SQL'siz birim testi; SQL'e bağlı olan `docs/test-dilim-N.md`'ye (ve mümkünse `Ozluk.SqlTests`'e).
- Sohbette kısa yaz; son mesajda sonuç, dosya/liste ve tek doğal sonraki adım. Sınama sonuçlarını kullanıcı yazar; hata bildirimi gelince önce yeniden üret, kök nedeni düzelt.
- Kararsız ve geri alınamaz işlerde sor; netse hemen yap. Kullanıcının dolduracağı alanları (ör. elle girilecek telefon bilgisi) istendiği gibi bırak.

## 4. Sunucu ve veritabanı kararı
- Sunucu: `TOKA03,50959`, SQL Server 2019 (asgari 2016 SP2, hedef 2019/2022), harmanlama `Turkish_CI_AS`.
- **Proje başına ayrı veritabanı:** `SST_<Proje>` (Özlük: `SST_Ozluk`). Nedeni: satır düzeyi güvenlik, roller, sahiplik zinciri (`EXECUTE AS OWNER`), yedek/geri yükleme proje sınırında kalır.
- Veritabanı harmanlaması `Turkish_CI_AS`. **tempdb harmanlaması farklıdır** → yordamlardaki `#temp` sütunlarına `COLLATE DATABASE_DEFAULT` yazılır (yazılmazsa "collation conflict"). Özlük'te 022 → 023/025 düzeltmesiyle yaşandı.
- Belge/fotoğraf veritabanında `varbinary(max)`; yedek veritabanıyla birlikte. Şifreleme: TLS + yetki.

## 5. Kimlik ve bağlantı
- Windows kimliği (SSPI), parola yok. Sunucuda var olan `NT AUTHORITY\Authenticated Users` girişi kullanılır (AD grubu planı 7.11.2026'da iptal: IT grup açmıyor; 4.11.2026'da sınandı). Her yeni veritabanında sahibi bir kez:
  ```sql
  CREATE USER [NT AUTHORITY\Authenticated Users] FOR LOGIN [NT AUTHORITY\Authenticated Users];
  ALTER ROLE <proje>_kullanici ADD MEMBER [NT AUTHORITY\Authenticated Users];
  ```
- **Bağlanabilmek yetki değildir.** Yetki `dbo.kullanicilar` kaydından gelir (anahtar `ORIGINAL_LOGIN()`); kayıtsız/pasif kişi bağlansa da satır görmez.
- Log'da işlemi yapanı **sunucu** yazar (`ORIGINAL_LOGIN()` DEFAULT; kullanıcıda yalnız INSERT). İstemci kullanıcı adı göndermez.
- İstemci bağlantı dizisi: `Encrypt` zorunlu (sertifika yoksa "sertifikaya güven" seçeneği), `ApplicationName` = proje adı, `ConnectTimeout` 20 sn; yalnız **Microsoft.Data.SqlClient**, parametreli. Sunucu/veritabanı kullanıcıya özel DPAPI ile saklanır (`conn.dat`, Windows kullanıcısına bağlı); paylaşılan varsayılan `Ozluk.baglanti.json` exe yanında (içinde sır yok).
- Yetkiyi verenin ayrıca bilmesi gereken: yeni kişi önce `dbo.kullanicilar`'a eklenir (rol + kapsam), sonra uygulamayı açar.

## 6. Çekirdek şema ve SQL standartları
| Tablo | Amaç |
|---|---|
| `sema_surumleri` | uygulanan betik no, uygulayan, zaman, uygulama sürümü |
| `uygulama_ayar` | `asgari_uygulama_surumu` gibi anahtar/değer; yalnız yönetici yazar |
| `kullanicilar` | `hesap` (`ALAN\kullanici`, UNIQUE), `ad`, `rol` (CHECK), `kapsam_*`, `aktif`, `olusturma`, `olusturan` |
| `yetki_kod`, `rol_yetki`, `kullanici_yetki` | rol varsayılanı + kişiye özel ekle/kaldır (`izin` 1/0) |
| `islem_log` | `tarih_saat`, `islem_turu`, `aciklama`, `ilgili_kayit_id`, `kullanici DEFAULT ORIGINAL_LOGIN()` |
| `<varlik>_degisiklik` | alan bazlı geçmiş (eski/yeni/kim/ne zaman) |
| `ayarlar`, `kullanici_ayar` | ortak ve kişisel ayarlar |

Roller (Özlük): `yonetici`, `ik` (düzenleyici), `goruntuleyici`, `personel`; kapsam NULL = tüm kurum, sayı = bir organizasyon alt ağacı.

**Standartlar**
- **Anahtar:** her tabloda `INT/BIGINT IDENTITY id` (değişmez PK, filtre ve ilişki bununla). İş anahtarı (ör. `sicil_no`) ayrı `UNIQUE` sütundur **ve değişebilir** (yeni başlayana uydurma sicil, örn. 10001, gerçeği gelince güncellenir; bu yüzden id asla sicil yapılmaz). Çakışma denetimi için `rowversion`.
- **Adlandırma:** Türkçe küçük harf `snake_case`; kısıt önekleri `PK_ UQ_ FK_ CK_ DF_ IX_`; yordam `sp_`, işlev `fn_`, güvenlik ilkesi `pol_`.
- **Sorgu:** istemciden **ham SQL yok**; yalnız adlandırılmış köprü komutu → servis → parametreli `SqlCommand`/yordam. Dinamik SQL gerekirse sütun/tablo adı **beyaz listeden** (CA2100 uyarıları bu yüzden yanlış alarm ve `.editorconfig`'te öneriye indirildi), değerler hep parametre. `SELECT *` yok; `SET NOCOUNT ON`; yordam başında yetki denetimi.
- **Yazma:** tablolara doğrudan değil, `WITH EXECUTE AS OWNER` yordamlarla; her yazmada `islem_log` + `<varlik>_degisiklik`. Toplu işlemler tek işlemde (hata = tümü geri).
- **Okuma modeli (Özlük):** istemcide bellek kopyası (sql.js) ve **write-through**; sunucu modunda `repo.create/update` Promise döner → **`await` edilmeli** (24b'de "unknown type (Promise)" hatası).
- **Türkçe:** `Turkish_CI_AS` büyük/küçük harf duyarsız; karşılaştırmada `İ/ı` tuzağına karşı eşleştirme anahtarını (sicil, ad) normalize et. Alt dizgi eşleştirmeler (örn. bölüm adı) yanlış uyarı verebilir, gerçek veride doğrula.
- Veri boyutlu yükler (belge/foto) ayrı tablo ve ayrı `varbinary(max)` sütunu; liste sorgularına dahil edilmez.

## 7. Güvenlik modeli (sunucuda zorunlu)
1. Kullanıcı rolüne tablolara **doğrudan yazma yetkisi verilmez**: `SELECT` (RLS'li) ve günlüklere `INSERT`; yazma yordamlarla (sahiplik zinciri).
2. **Satır düzeyi güvenlik:** `fn_kapsam(@org_id, @yaz)` (`WITH SCHEMABINDING` satır içi TVF) + `CREATE SECURITY POLICY pol_… FILTER/BLOCK PREDICATE`.
3. Yetki denetimi sunucuda `fn_yetki(@kod)`; arayüz düğmeleri yalnız gizler/gösterir, güvenlik sınırı değildir.
4. `sp_ben` (hesap, rol, kapsam, kayıtlı/aktif) ve `sp_surum_bilgi` (asgari uygulama sürümü, şema sürümü) ilk çağrılardır.
5. Şemayı kuran kişi ilk `yonetici` olur (`INSERT dbo.kullanicilar … ORIGINAL_LOGIN()`).
6. Her `sp_*` `GRANT EXECUTE … TO <proje>_kullanici` alır; `EXECUTE AS OWNER` yordamında ilk satırlarda yetki denetimi vardır (`mimari_kontrol.py` kural 4).
7. Bilinen sınır: **hassas alan gizleme sütun düzeyinde sunucuda yok**, arayüzdedir (isteğe bağlı iyileştirme).
8. İstemci tarafı: bağlantı bilgisi DPAPI; arayüz exe içine **gömülü** (disk klasörü değil); hiçbir sır/veri depoda.
9. Sürüm koruması: uygulama sürümü < `asgari_uygulama_surumu` veya şema sürümü uygulamadan yeni → bağlantı engellenir (kaza önleme).

## 8. Betik ve sürüm düzeni
- `Sql/NNN_ad.sql` (Özlük: 001–026), exe'ye gömülü; numara benzersiz ve artan. `GO` ile bloklara bölünür; **her betik tek işlemde** uygulanır (hata = tümü geri alınır) ve `sema_surumleri`'ne işlenir.
- **Uygulanmış betik asla değiştirilmez** (içerik özeti Migrator/testlerle korunur); düzeltme **yeni numaralı betik** (`CREATE OR ALTER`).
- Eşzamanlı kurulum `sp_getapplock` (`Exclusive`, kaynak `<proje>_sema`) ile sıralanır.
- `Migrator`: boş veritabanına 001'den, mevcutta yalnız eksik numaralara uygular.
- Betikler tekrar çalıştırılabilir (idempotent) yazılır; tempdb harmanlaması farkı betik/yordam yazarken akılda tutulur.
- Sunucuya erişim olmadan yazılan T-SQL yalnızca CI'daki SQL konteynerinde sınanır; gerçek sunucuda kullanıcı dener, sonuç `[~]`→sınandı olur.

## 9. İstemci mimarisi (Özlük; yeni projelerde aynı iskelet)
- .NET 10 + WinForms kabuğu + WebView2; tek dosya exe. WebView2: sistemde varsa o, yoksa exe yanında sabit sürüm; ağ yolundaysa yerel kopya (`WebViewLocator`).
- Katmanlar: **UI** (`ui-src/app/NNN_js_*.js` → birleşik tek `index.html`, derlemede üretilir, depoda yok; `python3 build.py`) → **Bridge** (JSON `{id,cmd,args}`; adlandırılmış komutlar `Bridge/Commands/*`) → **Services** → **Security** (kimlik, yetki, `Surum`) → **Data** (SqlClient, Migrator) → **Shell**.
- Kurallar (`tools/mimari_kontrol.py`, 1–6): `Bridge.Commands` doğrudan `SqlCommand` kullanmaz; her komut `docs/ARAYUZ.md`'de; tablolara doğrudan GRANT yok; her `sp_*` GRANT'lı; uygulanmış betik değişmez; `Security` katmanı `Services/Bridge`'e bağımlı değil.
- Yol düzeni: uygulama `src/Ozluk.App/`, testler `tests/Ozluk.Tests/` (SQL'siz xUnit) ve `tests/Ozluk.SqlTests/` (SQL gerektirir), arayüz `ui-src/` (testler `ui-src/tests/`).
- Arayüz kodu bir IIFE içindedir; test/hata ayıklamada `__ozlukApp.*` üzerinden erişilir.

## 10. Test mimarisi
| Katman | Araç | Ne sınar | Nerede |
|---|---|---|---|
| SQL'siz birim | xUnit (`tests/Ozluk.Tests`) | mantık, Surum, betik özetleri | `build.yml` |
| Gerçek SQL | xUnit + `SqlFact` (`tests/Ozluk.SqlTests`) | betik uygulama, tekrar çalıştırma, tempdb≠DB harmanlaması, ana yordamlar | `sql-test.yml` (ubuntu + `mcr.microsoft.com/mssql/server:2019-latest`) |
| Uygulama içi (ağ) | **Bağlantı sınaması** (`BaglantiSinamasi.cs`, komut `baglantiSinama`) | SQL'e bağlı olmadan DNS, ping, TCP port, yol izleme, SQL oturumu; "wait operation timed out" (ağ/güvenlik duvarı) ile kimlik hatasını ayırır; rapor BT'ye gider | hata ekranında / bağlantı formunda |
| Uygulama içi | **Sunucu denetimi** (`SunucuDenetimi.cs`, komut `sunucuDenetimi`, yönetici düğmesi) | harmanlama, şema sürümü, tempdb farkı, yordamlar yan etkisiz | canlı sunucuda elle |
| Arayüz | Playwright duman (`ui-src/tests/t_*.py`, sahte köprü) | ekranlar, pencereler, konsol hatası, yakalanmamış istisna | `arayuz-test.yml` |
| Kullanıcı | `docs/test-dilim-N.md` | gerçek sunucu, gerçek kişi/rol | elle (kullanıcı) |

- `SqlFact`: `OZLUK_TEST_SERVER` yoksa atlanır (yerel geliştirici SQL'siz çalışır); `SqlFixture` her test koşusunda `Turkish_CI_AS` ile taze veritabanı açar, bitince siler.
- Playwright: önce `cd ui-src && python3 build.py /tmp/idx.html` (**bayat dosya yanlış hata üretir**); sahte köprü `t_degisiklik14b.py` içinde `run(role, yetkiler)`; birden çok modal açıkken seçicileri `.modal-wrap >> nth=-1` ile daralt; sahte `personelEkle` sabit id 9999 döner.
- Gerçek sunucu gerektiren ama CI'da sınanamayan şey `docs/test-dilim-N.md`'ye yazılır ve teslim mesajında sınama listesi olarak verilir.

## 11. Kod sağlığı ve güvenlik taraması
- **Derleme:** .NET güvenlik çözümleyicileri açık; `.editorconfig`: IDE0051/52/59 uyarı, CA2100 öneri (beyaz listeli sütun adı yanlış alarmı); SonarAnalyzer.CSharp.
- **Arayüz:** ESLint (`no-unused-vars`, `no-undef`; birleşik betik için global listesi), jscpd (kopya kod 0 hedef).
- **Mimari:** `tools/mimari_kontrol.py` (Bölüm 9 kuralları) CI'da.
- **Gizli bilgi:** gitleaks (`guvenlik.yml`, tam geçmiş). **Bağımlılık:** Dependabot aylık. **CodeQL kullanılmaz** (özel depoda ücretli Advanced Security).
- Bilerek yapılmayanlar: coverlet (kapsam yüzdesi karar vermiyor), SQLFluff (T-SQL kuralları gürültülü, sunucu sınamasının yerini tutmaz), NetArchTest paketi (kurallar bağımsız betikte).
- Yeni uyarılar ilk turda rapor modunda eklenir; ayıklanınca derlemeyi kıran seviyeye alınır. **Kod sağlığı dilimi en sonda** yapılır; her silme sonrası tam test.

## 12. CI iş akışları (`.github/workflows/`)
| Dosya | İş |
|---|---|
| `build.yml` | Windows: arayüz derle → `dotnet test` → publish tek exe → artifact `Ozluk-0.1.N`; kota doluysa Release `exe-N` (varsa silinir) |
| `guvenlik.yml` | gitleaks gizli bilgi taraması |
| `kod-sagligi.yml` | mimari kontrol, ESLint, jscpd |
| `sql-test.yml` | SQL Server 2019 konteyneri + `Ozluk.SqlTests` |
| `arayuz-test.yml` | Playwright duman testleri |

Hata okuma: `gh run watch`, sonra `gh run view --log-failed | tail -40`; tüm logu okuma.

## 13. Yeni proje kontrol listesi
1. IT'ye: `SST_<Proje>` boş veritabanı (`Turkish_CI_AS`), kurulumu yapan kişiye `db_owner`, günlük yedek.
2. Özlük'ten kopyala: `Data/` (Migrator, SqlService, ConnInfo), `Security/Surum.cs`, `Bridge` iskeleti, `Sql/001` çekirdek bölümleri (sema_surumleri, uygulama_ayar, kullanicilar, yetki tabloları, islem_log), 002 yetki/RLS iskeleti, `tests/*SqlTests` iskeleti (`SqlFixture`), `SunucuDenetimi.cs`, `tools/mimari_kontrol.py`, workflows (Bölüm 12), `.editorconfig`, `.gitignore`, `dependabot.yml`, `CLAUDE.md` + `README.md` + `CHANGELOG.md` + `docs/` iskeleti.
3. Projeye göre kısalt: rol listesi, `yetki_kod`, `<proje>_kullanici` rolü; `Authenticated Users` kullanıcısını role ekle. Kapsam (RLS) gerekmiyorsa `fn_kapsam` ve organizasyon bağımlılığını çıkar.
4. Varlıklar: `id` + iş anahtarı UNIQUE + `rowversion`; yazma yalnız yordamla; her yazmada `islem_log` ve değişiklik geçmişi.
5. Proje `CLAUDE.md`'sine değişmez kararlar yazılır (Bölüm 4–8 özetinden), `README.md`'ye durum tablosu.
6. İlk dilim: iskelet + CI yeşil + SQL testi; sonra küçük dilimler (Bölüm 2). Her dilimde belge/kılavuz/test listesi aynı commit.
7. Pilotta veritabanı atılabilir; canlıya geçişte temiz kurulum + veri taşıma (`docs/TASIMA.md` yaklaşımı).
8. Kullanıcıdan ilk oturumda istenecekler: proje adı, roller, kapsam ihtiyacı, belge/foto var mı, kim ilk yönetici.

## 14. Özlük'ten dersler (kısa)
- **Dilimle ilerle, her dilimde tam teslim:** kod + test + belge + kılavuz + sınama listesi; kullanıcı yalnız sonucu yazar.
- **Gerçek sunucuyu CI'da taklit et:** harmanlama farkı (tempdb) yalnız sahada ortaya çıkıyordu; `Turkish_CI_AS` konteynerli SQL testi ve "Sunucu denetimi" bunu önler (gerçek sunucuda 7 tamam / 1 beklenen tempdb uyarısı).
- **Uygulanmış betiği değiştirme:** hata varsa yeni betik. Betik başına işlem + applock.
- **Bayat çıktıyla test etme:** arayüzü yeniden derlemeden Playwright koşma.
- **Async/Promise:** sunucu modunda depo çağrıları `await` edilmeli.
- **Arayüz durumu:** bağlantı kutusunda daraltılmışken iğnelenince ölçü bozuldu (25b) → ölçü yalnız normal modda kaydedilir; küçük değerler yok sayılır.
- **Eşleştirme veri tabanlı olmalı:** sicil önce; sicil boşsa ad. Geçici (uydurma) sicil modeli ve "benzer kayıt" kategorisi liste kontrolünde (27) gerekliydi.
- **Gerçek veriyle doğrula:** vCard (GSM/adres/dahili) ve liste kontrolü bölüm eşleştirmesi gerçek sunucuda sınanmadan "tam" sayılmaz.
- **Yetki dar tutuldu:** dışa aktarma (telefon rehberi) ve liste kontrolü yönetici/düzenleyiciye; sık kullanılmayan işlev (liste kontrolü) Veri sağlığı penceresi içine konur.
- **Sorun çıkaran yerler:** CHANGELOG çakışması, `gh pr create` hatası, dal koruma kurulamaması, derle yeniden çalıştırmada var olan Release etiketi.
- **Sınır:** hassas alan gizleme sunucuda sütun düzeyinde yok; gerekirse yordam/görünüm ile ayrı karar.

## 15. Aynı sunucuyu paylaşmanın etkileri
- CPU/bellek/disk/tempdb, yedek penceresi ve bakım ortaktır; büyük belge/fotoğraf yükleyen projeler için disk büyümesini IT ile konuş.
- `Authenticated Users` girişi sunucu geneldir; diğer veritabanlarındaki `guest` durumu IT'nin konusudur. Her proje kendi veritabanında satır/yetki denetimiyle korunur.
- Veritabanları arası sorgu/sahiplik zinciri kullanılmaz; paylaşılan veri gerekirse uygulama katmanında oku veya salt okunur ortak referans veritabanı için ayrı karar al.
