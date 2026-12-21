# Değişiklik geçmişi

Biçim: dilim bazlı, en yeni üstte. Sürüm numarası `0.1.<Actions çalışma no>`.

## [Yayınlanmadı]
### Düzeltme — derleme testi kararsızlığı
- `PersonelTests.Kolonlar_…` ile `AlanTests` aynı statik `PersonelService.Kolonlar` listesini paralel kullanıyordu; arada ek sütun eklenince derleme rastgele kırılıyordu (beklenen 38, gelen 40). İki sınıf aynı xUnit koleksiyonuna alındı, artık sırayla çalışır.
### Dilim 42 — Temizlik: ölü kod, rehber "Ayrılanları dahil et" ayarı, albüm çıktı testi
- Ölü kod silindi (`docs/OLU-KOD-RAPORU.md`): CSS sınıfları `advmulti`, `bgchk`, `fest`, `k-amb`, `k-red`, `kalert` ve SAT'ta `narrow`, `pool-edit-*`, `pool-item-editing`, `two-col`, `log-filt-input`, `map-row`; JS yöntemleri `tabShown`, `haricAyar`, `setHaric`, `grupSection`, tema `varsayilanYap`; köprü komutları `personelFoto`, `varsayilanBaglantiDurum`. (`setTitle`, `setValue` genel bileşen API'si olarak ve `sp-logo` test kullandığı için bırakıldı.)
- Telefon rehberi: **Ayrılanları dahil et** seçimi hatırlanır (bu bilgisayarda, `ozluk_rehber_ayrilan`).
- Albüm: Dilim 41'in **Yazdır düzeltmesi** (gizli iframe) ve CLAUDE.md "CI bitmeden teslim yok" kuralı #109 birleştirildikten sonra push edildiği için `main`'e girmemişti; bu dilimle girer.
- Albüm çıktı testi (`t_dilim42.py`): boş çerçeve + alt birim satırı + kompakt seçenekleriyle sayfalarda taşma yok, yakalama (PDF/Yazdır ortak yolu) görüntü üretir, Yazdır iframe ile çalışır, açılır pencere yok.
- Kılavuz: albüm ekran görüntüsü yenilendi.
### Dilim 41 — Personel albümü: 3 sekmeli panel, grup birleştirme (otomatik öner, çoklu seçim, geri al), hatırlama
- Sol panel **Gruplar / Görünüm / Yazı & PDF** sekmelerine bölündü (Gruplar sekmesinde birleşik küme sayısı rozeti).
- **Gruplar:** Küme ve Liste görünümü, arama, Tümü/Birleşikler/Tekliler süzgeci; **✨ Otomatik öner** (büyük/küçük harf, "Hat A/B", "Birim/Ekip" eki farkı; öneriler tek tek ya da toplu uygulanır, kendiliğinden uygulanmaz); kutucukla **çoklu seçip** hedef adla birleştirme; kümede ↑/↓ sıralama, çift tıkla yeniden adlandırma, Dağıt, alt birimi ayırma (×), **Albümden çıkar** / geri al.
- **↶ Geri al** (40 adım) ve **Birleştirmeleri sıfırla** (onaylı).
- **Birleştirmeler hatırlansın:** "Yalnız bu bilgisayarda" (localStorage `ozluk_album_merge_v1`) ya da "Tüm yöneticiler için" (ortak ayar `album_birlestirme`; yeni SQL yok). Kayıt gruplama türü başına ayrıdır; kapsam değişince silinmez.
- Sağ üst: **grup atlama** listesi, yakınlaştır/uzaklaştır/Sığdır, **Paneli gizle** (önizleme tam genişlik).
- Görünüm: yeni seçenekler **Kompakt satır düzeni**, **Boş kart çerçeveleri**, **Başlıkta birleşen alt birimleri göster**.
- Düzeltme: albüm **Yazdır** "açılır pencere engelleyici" uyarısı veriyordu (uygulama yeni pencere açmayı engeller); artık gizli iframe ile aynı pencerede yazdırma penceresi açılır.
- Test: `ui-src/tests/t_dilim41.py` (CI'de). Sınama listesi `docs/test-dilim-41.md`.
### Dilim 40 — Satın Almalar: Silinenler/geri al, sabit tablo başlığı, kılavuz görüntüleri
- **Silinenler** (yalnız yönetici): silinmiş kayıtları (silen, zaman) listeler; **Geri al** kaydı listeye döndürür. Yeni SQL `028_satinalma_geri_al.sql` (`sp_sat_silinenler`, `sp_sat_geri_al`; sınanmadı, CI sql-test uygular), komutlar `satSilinenler`, `satGeriAl`. Test: `t_dilim40.py`.
- Satın Almalar tablosu kendi içinde kayar; sütun başlıkları sabit kalır (`t_dilim38.py` genişletildi).
- Kullanma kılavuzuna Satın Almalar ekran görüntüleri (`tools/kilavuz/ekran_goruntusu_sat.py`) ve 12A.4 bölümü.
### Dilim 39 — Ölü kod taraması
- `tools/olu_kod_tara.py` (bilgi amaçlı tarama aracı) ve `docs/OLU-KOD-RAPORU.md`: ölü köprü komutu, JS işlevi, CSS sınıfı, karşılıksız düğme ve SQL yordamı taraması. Kod silinmedi; bulgular onaya sunuldu. `kod-sagligi.yml`ye bilgi amaçlı adım eklendi (`continue-on-error`, özet iş özetine yazılır).
### Dilim 38 — Satın Almalar: kaydırma düzeltmesi
- Hata: Satın Almalar ekranı çok kayıtta aşağı/yukarı kaydırılamıyordu (pencere `overflow:hidden`, ekranın kendi kaydırma alanı yoktu). `.sat` artık kendi dikey kaydırma alanıdır. Test: `t_dilim38.py`.
### Dilim 37 — Telefon rehberi: bölüm bazlı ön ek (ağaç, devralma, tik)
- Rehber penceresine **Bölüm ön ekleri** ağacı: organizasyon şeması açılır listeli (birim seçici gibi: düzey etiketi, kişi sayısı). Her düğümün sağında ön ek kutusu: üst birime yazılan ön ek alt birimlere geçer (ipucu "Devralınan: …"); alt birime başka ön ek yazılırsa o birim ve altı onu kullanır. Çıktıda `ASEL KYD MURAT ÜNAL` biçimi; tek dosya, tek grup.
- Soldaki **tik**: işaretsiz birimin (ve altının) kişileri rehbere hiç eklenmez; tablo, denetim ve çıktı bunu izler. Üst tik alt dalları toplu değiştirir, karışık durumda yarım işaret. Şemaya bağlı olmayanlar için ayrı satır.
- **Ayrılanları dahil et** onay kutusu (Seçenekler; varsayılan kapalı): işaretsizken işten ayrılmış personel rehbere eklenmez, tablo, denetim, ağaç sayıları ve çıktı bunu izler.
- Ön eki olmayan bölümde "Ada başa ekle" ortak ön eki geçerli. Tabloya **Rehberdeki ad** önizleme sütunu.
- Ayarlar ortak `rehber_bolum_onek` anahtarında (JSON `{onek:{düğümId:ön ek}, haric:[düğümId]}`); yeni SQL yok. Test: `t_vcard.py`.
### Dilim 36 — Satın Almalar: İsimleri Düzelt
- **İsimleri Düzelt** (yalnız yönetici): Sorumlu Personel/Onaycı yazımı personel listesindekinden yalnız harf büyüklüğü/boşlukla farklı olan kayıtları önizler; işaretlenenler personel yazımına çevrilir, geçmişe `isim düzeltme` satırı düşer. Listede olmayan adlara dokunulmaz. Yeni SQL yok (mevcut `satKaydet`, kayıt başına, rv denetimli).
### Dilim 33 — SAT (Satın Alma Takip) mimari çalışması
- `docs/SAT-MIMARI.md`: SAT'ın Özlük içine sekme olarak taşınması (aynı exe, `dbo` içinde, mevcut roller/personel ortak).
### Dilim 35 — Satın Almalar: içe aktarma, Excel, mükerrer SAT
- **Excel'e Aktar** (süzülmüş liste; yönetici ve İK). **İçe Aktar** (yalnız yönetici): eski `satinalma.db` (kayıtlar, düzenleme geçmişi, oluşturma zamanı, seçenek havuzları) veya Excel/CSV (ilk satır sütun başlıkları; "Excel'e Aktar" çıktısı geri alınabilir). Önizleme gösterilir; sunucuda aynısı olan kayıtlar varsayılan atlanır (kutuyla eklenebilir); 500'lük parçalarla aktarılır.
- **Mükerrer SAT** (yalnız yönetici): aynı SAT emri olan kayıtları gruplar, ana kayıt ve farklı alan değerleri seçilir; elenen değerler geçmişe yazılır; diğer kayıtlar yumuşak silinir. Hepsi tek işlemde.
- Düzeltme: Sorumlu Personel/Onaycı eşleşmesi büyük-küçük harf ve boşluk farkını yok sayar (kayıtta `UMUT SEYHAN`, personel listesinde `Umut Seyhan` ise listeden seçili gelir; kaydedince listedeki yazım kullanılır, geçmişe değişiklik satırı düşer).
- SQL **027** (`sp_sat_toplu_ekle`, `sp_sat_birlestir`; SINANMADI). Köprü: `satTopluEkle`, `satBirlestir`.
### Dilim 34 — Satın Almalar sekmesi (SAT arayüzü Özlük'e taşındı; S1–S3)
- **Yeni sol menü: "Satın Almalar"** (yalnız yönetici ve İK görür; Görüntüleyici/Personel görmez). SAT takip aracının arayüzü birebir taşındı: arama (Türkçe katlamalı), gelişmiş filtre, özet kartları (kayıt, para birimi toplamları, SAT emri eksik, reddedilen), sütun sıralama, açılır detay paneli, yazdırma (düzenleme geçmişi seçenekli).
- **Yalnız yönetici** ekler, düzenler, **kopyalayıp yeni kayıt** yapar, siler, havuzları yönetir. İK yalnız görür.
- Her düzenlemede değişen alanlar "Düzenleme Geçmişi"ne satır satır yazılır (kullanıcı adıyla). Başka biri aynı kaydı değiştirmişse (`rv`) kayıt reddedilir, liste yenilenir.
- Sorumlu Personel/Onaycı listesi Özlük personelinden gelir (ayrılanlar hariç); seçilince sicil, telefon, e-posta, masraf yeri, ana hesap otomatik dolar. Listede olmayan kişi elle yazılabilir.
- SQL **026** (`dbo.satinalma`, `dbo.sat_havuz`, `sp_sat_yukle/kaydet/sil/havuz_yaz`; SINANMADI). Köprü: `satYukle`, `satKaydet`, `satSil`, `satHavuzYaz`. Yeni sunucu yetki kodu yok (rol denetimi yordamda).
- Sonraki dilimler: havuz/personel ince ayar, Excel/SQLite içe aktarma, mükerrer SAT, Excel dışa aktarma, günlük görüntüleyici, `satinalma.db` taşıma.
### Dilim 32 — Düzeltmeler (sütun menüsü, ayrılanlar, kişi bazlı belge zip)
- **Sütunlar menüsü:** her sütunu işaretleyince menü ve tablo kaydırması başa atlıyordu; konum artık korunur.
- **Ayrılanlar:** varsayılan Durum filtresi “Aktif”. Ayrılan personel liste, albüm, analiz kısayolları, kayıtlı filtre ve temizleme sonrası hiçbir yerde görünmez; yalnız Durum kutusundan “Ayrılan” veya “Tümü (ayrılanlar dahil)” seçilince gelir. Sütun menüsündeki Durum öğesi buna uyarlandı.
- **Belge indirme (zip):** Personel kartı › Belgeler’de “⬇ Belgeleri indir (.zip)” (yalnız o kişi); Toplu indirme penceresinde “Kişi seç” (birden çok kişi eklenir/çıkarılır). Tek kişide zip düz yapıdadır ve kişi adıyla adlanır.
### Düzeltme — kişiye özel “Değişiklik onaylama” yetkisi kaydedilemiyordu
- Kullanıcılar ve yetkiler ekranında bir kullanıcıya (ör. İK/Düzenleyici veya Görüntüleyici) **Personel değişikliklerini onaylama** (`onay`) yetkisi verilince “Bilinmeyen yetki kodu: onay” hatası çıkıyordu: C# yetki kodu listesi (`Yetki.Kodlar`) bu kodu içermiyordu. Eklendi.
- Yeni test (`YetkiKodTests`): C# kod listesi, SQL `yetki_kod` kayıtları ve arayüz yetki listesi aynı olmak zorunda; biri eksik kalırsa CI kırılır.
### Dilim 31 — Sütun menüsü genişliği
- Sütun başlığı menüsü (Excel tarzı filtre) dardı; uzun bölüm adları okunmuyordu. Menü artık en uzun değere göre **otomatik genişler** (270–560 px), uzun değerler kesilmek yerine alt satıra sarılır.
- Menünün sağ kenarı/alt köşesi **sürüklenerek** genişletilebilir; seçilen genişlik bu bilgisayarda hatırlanır (`ozluk_hf_w`).
### Dilim 30 — Bağlantı sınaması
- Bazı bilgisayarlarda "error: 0 – The wait operation timed out" (TCP zaman aşımı) alınıyor. "Sunucuya bağlanılamadı" ekranına ve yönetici bağlantı formuna **Bağlantıyı sına** düğmesi eklendi; SQL'e bağlı olmadan sırayla: bilgisayar/ağ bilgisi (Wi-Fi/kablo, VPN, IP, ağ geçidi, DNS), ad çözümleme, ping, TCP port (3 deneme), port erişilemezse yol izleme, port açıksa SQL oturumu denenir. Sonuç kararla özetlenir (DNS / güvenlik duvarı-VLAN-VPN / port reddi / kararsız / yavaş / SQL hatası) ve **rapor kopyalanıp BT'ye iletilebilir** veya .txt kaydedilir. Hiçbir veri okunmaz/yazılmaz; parola rapora yazılmaz.
- Port açıkken **paket boyutu (MTU)** ölçülür; "wait operation timed out" + düşük MTU (kılavuzdaki bilinen pre-login/MTU sorunu) ayrı kararla bildirilir.
- Yeni komut `baglantiSinama` (docs/ARAYUZ.md). Testler: `BaglantiSinamasiTests` (SQL'siz), `t_smoke25.py` genişledi. **Gerçek sunucuda sınanmadı**; docs/test-dilim-30.md.
### Dilim 29b — Kart sürükle-bırak düzeltmesi
- Sürükle-bırak yanlış kartlara uygulanmıştı: Dikkat edilecekler, Organizasyon dağılımı, Bu ay (doğum günleri/işe girişler), ek alan dağılımları ve MSB listesi **eski düzenine döndü** (tutamaç ve ızgara kaldırıldı).
- Sürükle-bırak yalnız üstteki sayaç kartlarında: Toplam çalışan, Aktif, durum grubu kartları, Ayrılan, Ek bilgi talebi. Kartı tutup başka kartın üzerine bırak (veya Alt+←/→); sıra bu bilgisayarda saklanır (`ozluk_kpi_sira`), "Sırayı sıfırla" düğmesi vardır. Önceki sürümde kaydedilmiş kart sırası (`ozluk_analiz_sira`) artık kullanılmaz.
### Dilim 29 — Excel tarzı sütun menüsü, kart sürükle-bırak
- Personel listesinde her sütun başlığına ▾ menüsü: yazı A→Z/Z→A, sayı küçükten büyüğe/büyükten küçüğe, tarih eskiden yeniye/yeniden eskiye sıralama; değer listesiyle (arama kutusu, "(Boş)", adetler) filtre. Durum sütunu Aktif/Ayrılan süzer. Filtreli başlık sarı, listenin üstünde çip; kayıtlı filtre, dışa aktarma ve toplu işlemler aynı süzgeci kullanır. Başlığa tıklayınca sıralama eskisi gibi çalışır.
- Genel analiz: büyük kartlar (Süre takibi, Dikkat edilecekler, Organizasyon dağılımı, Bu ay, ek alan dağılımları, MSB listesi) ⠿ tutamacıyla sürüklenip bırakılır veya Alt+↑/↓ ile taşınır; sıra bu bilgisayarda saklanır, "Kart sırasını sıfırla" düğmesi vardır.
- Hassas alan maskeliyken değer listesi gösterilmez. SQL tarafı değişmedi; mantık istemcideki bellek kopyasında çalışır.
- Test: `ui-src/tests/t_sutunfiltre.py` (CI'ya eklendi). docs/test-dilim-29.md.
- Not: `head.txt` içinde ham `\r` karakterleri vardır; Python'la düzenlerken `newline=''` kullanılmalı ve CSS ilk `</style>` öncesine eklenmelidir (jsPDF dizgesinin içinde de `</style>` geçer).
### Dilim 28 — Telefon rehberi: Google uyumu, isim ön eki, exe simgesi
- .vcf (özellikle 3.0) Google Kişiler'de okunamıyordu (CSV sorunsuzdu). Olası nedenler giderildi: satır katlama karakter yerine **bayt** (75 bayt, Türkçe harfler bölünmez); "Google Kişiler uyumlu" seçeneği (varsayılan açık): dahili virgülle birleştirilmez, ayrı iş telefonu satırı olur (CSV'deki yapı gibi); ad boşsa N görünen adla doldurulur; denetim ve sıfır genişlikli karakterler değerlerden atılır. **Google'ın kendisiyle sınanmadı** (CI'da yalnız biçim denetimi).
- "Ada başa ekle" kutusu: ön ek (örn. Asel KYD) tüm çıktılarda (vCard, Outlook ve Google CSV) ad ve görünen adın önüne eklenir; yalnız o oturumda tutulur.
- Exe simgesi değişti (`src/Ozluk.App/Assets/ozluk.ico`, 16–256 px); ana pencere de aynı simgeyi kullanır.
- Test: ui-src/tests/t_vcard.py genişletildi (bayt uzunluğu, CRLF, ön ek, Google modu). docs/test-dilim-28.md.
### Belge: SQL-ORTAK-YAPI tek el kitabı
- `docs/SQL-ORTAK-YAPI.md` yeniden yazıldı: oturum başlangıcı, belge haritası (CLAUDE/README/CHANGELOG/PLAN ile birleştirme), GitHub/dilim akışı, teslim kuralları, SQL Server standartları, güvenlik, betik düzeni, test mimarisi, kod sağlığı, CI, yeni proje listesi, Özlük dersleri. `CLAUDE.md` ve `README.md` buna işaret eder. Kod değişikliği yok.
### Belge: SQL ortak yapı şablonu
- CI: derle işi yeniden çalıştırıldığında aynı numaralı yedek Release (exe-N) zaten varsa önce silinir (yeniden çalıştırma "tag already exists" ile düşüyordu).
- `docs/SQL-ORTAK-YAPI.md`: aynı sunucuda başka projeler için veritabanı, kimlik, çekirdek şema, güvenlik, betik ve test düzeni ile yeni proje kontrol listesi.
### Dilim 27 — Liste kontrolü (Liste_karsilastirma uyarlaması)
- Veri sağlığı penceresinin altındaki "Liste kontrolü…" düğmesi (düzenleme yetkisi ister): şirket veritabanından alınan bölüm listesi (yapıştır veya xlsx/csv/txt; Sicil, Ad Soyad veya Ad+Soyad, Bölüm; sütun seçici ve başlık tahmini) Özlük kayıtlarıyla **sicile göre** karşılaştırılır. Liste sunucuya yazılmaz.
- Sonuç başlıkları: Özlük'te yok · Benzer kayıt var (sicil yok, ad aynı) · Ayrılmış görünüyor · Listede yok (isteğe bağlı olarak yalnız listedeki bölümlerle sınırlı) · Ad farklı · Birim farklı · Sicilsiz · Yinelenen; sonuç Excel olarak indirilir.
- **Geçici sicil:** yeni başlayana gerçek sicil verilene kadar uydurma sayıyla (örn. 10001) kayıt açıldığı için, sicili listede bulunmayan ama adı **geçici sicilli bir Özlük kaydıyla** eşleşen kişiler "Geçici sicil" başlığında çıkar; "Sicili güncelle" (tek tek) veya "Tümünün sicilini güncelle" ile kayıt kimliği (id) değişmeden gerçek sicil yazılır, değişiklik geçmişine ve işlem günlüğüne işlenir. Geçici sayılan sicil eşiği penceredeki "Geçici sicil ≥" kutusundadır (varsayılan 10000, 0 = kapalı). Sicili boş satırlardan Özlük'te adı bulunmayanlar "Özlük'te yok"a eklenir.
- "Özlük'te yok" ve "Benzer kayıt var" satırlarında **Hızlı kayıt**: mevcut hızlı kayıt penceresi sicil, ad ve soyad dolu açılır (`QuickPersonDialog.open(onSaved, prefill)`); kaydedilen satır ✔ işaretlenir. Kontrol işlem günlüğüne yazılır.
- Test: ui-src/tests/t_listcheck.py (arayuz-test CI'ında).
### Dilim 26 — telefon rehberi (VCARD_REHBER uyarlaması)
- Dışa aktar › "Telefon rehberi (.vcf, Outlook / Google CSV)": kapsam seçimi (filtreli liste, tümü, grup, birim) mevcut dışa aktarma ile aynı. Veri doğrudan sunucudan gelen bellek kopyasından alınır (SQLite/Excel kaynağı yok).
- **Yalnız yönetici** kullanır (Dışa aktar penceresinde biçim yalnız yöneticide görünür).
- Sunucudan eşleşenler otomatik: ad soyad, GSM (mobil), dahili, internet e-postası (intranet e-posta alınmaz), adres (kayıttaki ev adresi), birim (yalnız son iki düzey: müdürlük;birim), unvan, doğum tarihi (hassas alan görme yetkisi ister), fotoğraf (isteğe bağlı, 200×200).
- Hazır gelen sabitler (değiştirilebilir): iş telefonu +90 312 592 10 00 (dahili ile "ana,dahili" birleşir), şehir Ankara.
- Sunucuda karşılığı olmayanlar (ev telefonu, fax, grup, takma ad, not vb.) elle: üst satır tüm kişilere, satırdaki kutu yalnız o kişiye uygulanır. Elle girilenler sunucuya yazılmaz, yalnız oturumda tutulur.
- Çıktılar: vCard 2.1/3.0/4.0 (kendini sınama: üretilen dosya geri okunup karşılaştırılır), Outlook CSV, Google Kişiler CSV; telefonları +90 biçimine düzeltme, dahili seçenekleri; denetim (adsız, telefonsuz, geçersiz telefon/e-posta, aynı numarayı paylaşanlar). Her indirme işlem günlüğüne yazılır.
- Yeni köprü komutu yok. `exporter.rowsFor(opts)` ortak kapsam işlevi çıkarıldı. Duman testi: ui-src/tests/t_vcard.py (arayuz-test CI'ında).
### Dilim 25b — bağlantı kutusu iğne hatası
- Kutu daraltılmışken iğnelenince küçük ölçü kaydediliyor, açınca ayrıntı ekranı 35 px yükseklikte takılı kalıyordu. Artık daraltılmış/büyütülmüş durumda ölçü kaydedilmez (önceki açık ölçü korunur); 150×90'dan küçük kayıtlı ölçü yok sayılır (bozuk eski kayıtlar da düzelir). Duman testine bu akış eklendi (eski kodda kırmızı, yeni kodda yeşil).
### Dilim 25 — otomatik test altyapısı ve "Sunucu denetimi"
- `sql-test.yml`: CI'da gerçek SQL Server 2019 konteynerine betikler (001–025) uygulanır; tekrar çalıştırma, tempdb≠veritabanı harmanlaması ve ana saklı yordamların işlevi sınanır (tests/Ozluk.SqlTests, 10 test). Önceki harmanlama hatası türü artık derlemede yakalanır.
- `arayuz-test.yml`: sunucu modu sahte köprüyle Playwright duman testi (hızlı kayıt, ekranlar, pencereler, denetim penceresi); konsol hatası, yakalanmamış Promise veya hata bildirimi testi düşürür. Ayrıca `repo.create` çağrılarında await denetimi.
- Yeni köprü komutu `sunucuDenetimi` ve yönetici için bağlantı panelinde "Sunucu denetimi" düğmesi: şema sürümü, harmanlama, tempdb farkı, ana yordamlar yan etkisiz sınanır (✔ ⚠ ✖). Gerçek sunucuda doğrulanmadı.
### Dilim 24b — Hızlı kayıt hatası
- Hızlı kayıt (bilgi talebiyle yeni personel): "Wrong API use: tried to bind a value of an unknown type (Promise)" hatası giderildi; sunucu modunda `repo.create` Promise döndürüyor, çağrı `await` edilmiyordu. Çağrıların hepsinin await edildiğini denetleyen test eklendi (t_await_create.py).
### Dilim 24 — cam temalar (Buzul, Gece Camı, Gün Batımı, Okyanus)
- 4 yeni hazır tema (önizleme adayları 1–4). Tema tanımına isteğe bağlı `x` (ek cam değişkenleri: ac1/ac2, glow, navbg, thbg, sidebg, inbg, btnbg…) eklendi; kart zemini koyuysa `data-koyu="1"` otomatik. Özel temalar `x`'i korur.
- Alan stilleri (tüm cam temalarda, Gök Mavi dahil): sol menü, genel butonlar (gradyan birincil, cam ikincil), giriş alanları, tablo (başlık, zebra, hover), tablo içi satır düğmeleri, özlük kartı üst bandı, sekmeler, pencere (modal) ve gizli alan kutuları. Koyu temalar için ek yüzey düzeltmeleri.
- Önizleme adaylarından 5–10 (Neon, Kabartma, Düz, Kağıt, Gradyan, Mat) henüz uygulanmadı.
### Dilim 23n — panel ve sütun menüsü
- Bağlantı paneli: karışıklık yaratan ▢ (büyüt/eski boyut) düğmesi kaldırıldı; ayrıntı aç/daralt (+/–) ve 📌 iğne yeterli.
- Personel listesi: "Sütunlar" menüsü her işaretlemede kapanmıyordu→kapanıyordu; artık boş bir yere tıklayana kadar açık kalır (birden fazla sütun art arda işaretlenir).
- `docs/YETKI.md`: rol ve kapsam belgesi eklendi.
### Dilim 23 — 13 düzeltme (SQL 025)
- SQL 025: `sp_belge_adlandir` geçici tablosuna `COLLATE DATABASE_DEFAULT` (belge adlarını standartlaştırma collation hatası). SINANMADI.
- WebView2: indirme (.eml dahil) sessiz İndirilenler'e kaydedilir, .eml kendiliğinden açılır; `mailto:` uyarısız açılır.
- Bağlantı paneli: 8 yönden boyutlandırma; ▁ yerine 📌 iğne (kilit; yönetici iğnesi `srvbar_konum` ayarıyla tüm kullanıcılar için açılış konumu).
- Tema ayarı: mükerrer "Kurum varsayılanı yap" kaldırıldı; düğmeler tek satır eşit.
- Toplu belge penceresi 1372 → 1509 px; sol menü 216 → 238 px.
- "Ek bilgiler" sekmesi: sekme ayarı uygulanırken listeden siliniyordu, düzeltildi.
- Dikkat edilecekler: kartla açılan liste rozetle aynı kapsamı kullanır (`analiz` süzgeci).
- Özlük kartı 1000 → 1250 px, 3 sütunlu ızgara, yalnız textarea tam genişlik, başlık/sekme kalın.
- Yakınlaştırma: %85, %95, elle giriş (50–200).
- Vesikalık: profil fotoğrafı olmayana vesikalık belgesinden atama önerisi (Dikkat edilecekler + Veri sağlığı `vesikalik`).
### Dilim 23b — Veri sağlığı hatası
- `vesikalikAdaylari` yanlışlıkla `database` üzerinden çağrılıyordu (Tarama başarısız hatası); `repo` üzerinden çağrılıyor.
### Dilim 23c — WebView2 uyumu
- `LaunchingExternalUriScheme` olayı eski WebView2 çalışma zamanlarında yok; kaydı try/catch içine alındı (açılışta beyaz ekran riski).
### Dilim 23d — Onay bekleyenler takılması
- Onay bekleyenler sekmesi her çizimde `degisiklikListe` çağırıp olayla kendini yeniden çiziyordu (sonsuz döngü: 2,5 sn'de 436 çağrı; ekran ağır, düğmeler ve açıklama alanı takılı). Yenileme en çok 8 sn'de bire sınırlandı.
### Dilim 23e — Vesikalık algılama genişletildi
- Tür, başlık veya dosya adında "vesikalık" geçen; mime ya da uzantısı görsel (jpg/png/webp) olan belgeler aday sayılır; webp atamada JPEG'e çevrilir.
### Dilim 23f — Vesikalık tanısı
- Veri sağlığı "vesikalik" maddesi boşsa bellekteki vesikalık belgesi/mime/fotoğrafsız kişi sayıları gösterilir; boş fotoğraf (0 bayt) da "yok" sayılır.
### Dilim 23g — Vesikalık tanısı (ayrıntılı)
- Tanı satırına kapsam/aktiflik adımlı sayımlar ve örnek kayıt eklendi.
### Dilim 23i — Analiz kapsamı tanısı
- Ayarlar › Organizasyon ve sayaç: "Analiz kapsamı: aktif X kişiden Y kişi kapsamda" özeti (kapsamın neden 0 çıktığını görmek için).
### Dilim 23h — Vesikalık kapsam düzeltmesi
- Vesikalık adayları sayaç/analiz kapsamından bağımsız, tüm aktif fotoğrafsız kişiler için aranır (kapsam süzgeci gerçek veride 0 kişi döndürüyordu). Tanıya kapsam ayrıntısı eklendi.
### Dilim 23j — Bağlantı paneli düğmeleri, iş akışı
- Bağlantı paneli: boyutlandırıldıktan sonra + / – (daralt/aç) ve ▢ (büyüt) çalışmıyordu; kayıtlı boyut yalnız normal durumda uygulanır, daraltınca/büyütünce geçici olarak bırakılır.
- `.github/workflows/kod-sagligi.yml`: adım adındaki ":" YAML hatası yüzünden (Dilim 12'den beri) hiç çalışmıyordu; düzeltildi.
### Dilim 23k — "Sayılmayan birimleri dahil et" tiki
- Ayarlar › Organizasyon ve sayaç: sayılmayan birimler sayaçta dışarıda kalır; tik açıksa Genel analiz ve Veri sağlığı onları da kapsar (`sayac_haric.analizDahil`). Veri sağlığı artık sayılmayan birimleri tikle yönetir; ayrılanlar Veri sağlığına hiç alınmaz (ayrılana özgü kontroller gizlenir), şemaya bağlı olmayanlar taranır.
### Dilim 23m — Panel yenile düğmesi, Veri sağlığı genişliği
- Bağlantı paneli daraltılmışken sürümün yanında ↻ yenile düğmesi.
- Veri sağlığı penceresi ekran genişliğinin %90'ı.
### Dilim 22b — Toplu belge penceresi genişliği
- Arayüz: "Toplu belge işlemleri" penceresi %40 genişletildi (980 → 1372 px); ekran dardaysa pencere ekrana sığar. SQL yok.
### Dilim 12 — Kod sağlığı turu (yeni SQL yok)
- Arayüz: ESLint (`no-unused-vars`, `no-undef`) ilk turda 13 kullanılmayan değişken buldu, hepsi temizlendi; tanımsız ad yok; jscpd: kopya kod yok. Artık `kod-sagligi.yml` her itmede çalışır.
- `tools/mimari_kontrol.py`: köprü komutları SqlCommand kullanmaz, her komut ARAYUZ.md'de geçer, tablolara doğrudan yazma yetkisi yalnızca belgelenmiş istisnalar, her `sp_*` EXECUTE alır, betik numaraları ardışık, Security katmanı bağımsız. Bulgu: `baglantiKapat` ARAYUZ.md'de yoktu, eklendi.
- C#: SonarAnalyzer.CSharp ve ölü kod kuralları (IDE0051/0052/0059) uyarı olarak açıldı (derlemeyi bozmaz); CA2100 yanlış alarmı `.editorconfig` ile önerilere indirildi. Dependabot (aylık: nuget, actions).
- Kapsam ölçümü (coverlet) ve SQLFluff bilerek eklenmedi; bkz. docs/KOD-SAGLIGI.md "Durum".

### Dilim 17b — Zaman aşımı payı
- Başka bilgisayarlardan bağlanırken "Execution Timeout Expired" / geç bağlanma: bağlantı bekleme süresi 10 → 20 sn, komut süresi 30 → 120 sn.

### Dilim 22 — Onay sekmesi, yüzen panel, kurum varsayılanı kapsamı (yeni SQL yok)
- **Onay bekleyenler** düğmeden çıktı: Bilgi talepleri ve güncelleme ekranında "İptal"in yanında yeni sekme; sekmede ve sol menüdeki rozette bekleyen sayısı kırmızı gösterilir (yeni talep gelince kendiliğinden güncellenir).
- **Yüzen bağlantı paneli** (sol alt): başlığından sürüklenir (konum hatırlanır, başlığa çift tıklayınca sol alta döner), ▁ simge durumu, ▢ büyüt/eski boyut, +/– ayrıntıyı aç/daralt.
- **Cam tema:** Ayarlar, Veri sağlığı dahil tüm tablolar oval köşeli, yarı saydam satırlı olur.
- **Kurum varsayılanı kapsamı:** Ayarlar › Görünüm › "Kurum varsayılanı yap…" kapsam penceresi (onay kutuları: Tema, Yazı tipleri, Yazı boyutları, Ekran yakınlaştırma; "Tümünü seç"). Yalnız işaretlenenler yazılır/kaldırılır, diğerlerine dokunulmaz. Kullanıcı kendi tercihini değiştirebilir; "Kurum varsayılanına dön" kişisel tercihleri siler. Yeni köprü komutları: `yakinlastirUygula`, `yakinlastirSifirla`; `yakinlastirOku` artık `kisisel` döner. Ayar: `kurum_varsayilan` (eski `tema_varsayilan` kendiliğinden devralınır).

### Dilim 21 — Temalar (yeni SQL yok)
- Çoklu tema yapısı: hazır **Çelik** (şimdiki görünüm) ve **Gök Mavi** (cam/buzlu görünüm, beyaz hap menü, yuvarlak kartlar). Ayarlar › Görünüm › Tema.
- Herkes kendi temasını seçer (kişisel; sunucuya kişisel tercih olarak eşlenir). "Cam efektini kapat" yavaş bilgisayarlar içindir.
- Yönetici özel tema ekler/düzenler/siler (en çok 20): 14 renk, 3 zemin rengi, cam açık/kapalı, köşe yuvarlaklığı, bulanıklık, kart opaklığı; değişiklik canlı önizlenir. Kurum varsayılan temasını belirler (`temalar`, `tema_varsayilan` ayarları).
- Yazdırma/PDF çıktıları temadan etkilenmez. Kılavuza "Tema" bölümü eklendi.

### Kılavuz
- `docs/Kullanma-Kilavuzu.docx`: resimli kullanma kılavuzu eklendi; üretim araçları `tools/kilavuz/`. Her dilimde güncel tutulur (CLAUDE.md).

### Dilim 20 — Düzen (şema 024)
- Organizasyon › Tanımsız bölümler: "Personel" sütunu genişletildi, tablo ortalandı; "Ata" düğmesi "Şemaya Bağla" oldu, sığacak şekilde genişletildi.
- Kullanıcılar ve yetkiler: satırda "Kaldır" (yeni SQL 024 `sp_kullanici_kaldir`): `dbo.kullanicilar` satırı ve özel yetkileri silinir. Kişi personel listesinde kullanıcı adıyla varsa bir sonraki girişte yalnız Personel yetkisi açılır. Kendini/personel kaydını kaldıramaz, son yönetici korunur (SQL sınanmadı).
- Personel listesi: başlıklar ve tüm satırlar ortalandı.

### Dilim 19 — Menü ve görünürlük (yeni SQL yok)
- "Bilgi talepleri" → "Bilgi talepleri ve güncelleme"; "Onay bekleyenler" sol menüden kalktı, bu ekranın başlığındaki düğmeye taşındı (rozetle).
- Ayarlar › Özel alanlar: "Kişi kartı sekmeleri: görünürlük" ayrı bölüm olmaktan çıktı, "Kart sekmeleri" bölümünün içine alındı.
- Personel kendi kartında ve "Bilgilerimi güncelle" formunda: görünürlüğü (durum/birim) kaldırılan alan ve pasif/uygun olmayan sekmedeki alanlar artık görünmez.

### Dilim 18 — Düzeltmeler (şema 023, SQL sınanmadı)
- **Harmanlama hatası** ("Cannot resolve the collation conflict between Latin1_General_CI_AS and Turkish_CI_AS"): personelin değişiklik gönderirken kullandığı yordamın geçici tablosu tempdb harmanlamasıyla açılıyordu; şema 023 yordamı `COLLATE DATABASE_DEFAULT` ile yeniden kurar. Test: sonraki betiklerde metin sütunlu geçici tabloda harmanlama zorunlu.
- Medeni durum seçenekleri: yalnız Bekar, Evli (Dul ve Boşanmış kaldırıldı; kayıtlı eski değerler silinmez).
- Personel kartında dikey kaydırma çubuğu: uzun kartta aşağı inilemiyordu.

### Dilim 17c — Personel kartında güncelleme düğmesi
- "Bilgilerimi güncelle" düğmesi uzun kartın en altında kaldığı için görünmüyordu; artık başlığın yanında (üstte). Değiştirilebilir alan yoksa bunu açıkça söyleyen bir not çıkar.

### Dilim 17 — Ayar düzeni, kart sekmeleri, yakınlaştırma (SQL değişikliği yok)
- Sol üstteki başlıkta "Bilgi yönetimi" iki kez yazıyordu; küçük punto alt başlık kaldırıldı.
- "Personel hakları" sekmesi kalktı: her alanın hakkı (Gizli / Kilitli / Onaylı / Onaysız) Ayarlar › Özel alanlar tablolarında (özel ve standart alanlar) **Personel hakkı** sütunundan seçilir, seçince kaydolur. Dosya yükleme hakkı aynı sekmenin altına taşındı.
- Ayarlar › Özel alanlar › **Kart sekmeleri**: özlük kartı sekmelerine ↑ ↓, Ad değiştir, Pasife al / Etkinleştir. İlk sekme ve Ayrılış bilgileri pasife alınamaz; Ek bilgiler ve Ayrılış bilgileri sırada sonda kalır. Ortak ayardır (`kart_sekmeleri`); kartta, yazdırmada, Görünürlük ve alan yeri listelerinde yeni ad ve sıra geçerlidir. Özgün haline döndürme düğmesi vardır.
- Ekran yakınlaştırma: Ayarlar › Görünüm › %50–%200 (−, +, %100 ve seçim listesi); Ctrl +, Ctrl −, Ctrl 0 ve Ctrl + fare tekerleği de çalışır. Seçim bu bilgisayarda hatırlanır (`zoom.txt`).

### Dilim 16 — Belge adı standartlaştırma, fotoğraf kalitesi (şema 022, SQL sınanmadı)
- Ayarlar › Belge kontrol listesi › "Mevcut belge adlarını standart ada çevir…": önce değişecek adlar örnekle listelenir, onaylanınca "NN - Ad Soyad - Tür" biçimine çevrilir (kişi içinde çakışırsa " (2)"). Yalnızca ad değişir; kişinin değişiklik geçmişine yazılır.
- Fotoğraf kırpma çıktısı 300×400'den 900×1200'e, JPEG kalitesi %92'ye çıkarıldı (yeni yüklenen fotoğraflar küçülmez). Eski fotoğraflar yeniden yüklenince yeni kalitede olur.

### Dilim 14d — Personel fotoğraf / belge talebi (şema 021, SQL sınanmadı)
- Ayarlar › Personel hakları › "Dosya yükleme": personelin yükleyebileceği fotoğraf ve belge türleri işaretlenir (`ayarlar.personel_belge_hak`).
- Personel kartında "Fotoğraf ve belgeler": dosya seçer, onay bekler; durum (bekliyor / onaylandı / kabul edilmedi + gerekçe) görünür.
- Onay kutusunda dosya talebi "Önizle" düğmesiyle açılır; onaylanınca fotoğraf kayda, belge mevcut belge yoluyla (aynı türde belge varsa yeni sürüm) eklenir. Karar verilince bekleyen dosya sunucudan silinir.
- Talep, 14b'deki `degisiklik_talepleri` satırıdır (alan `foto` / `belge:<tür>`); dosya baytları `talep_dosyalari`'nda bekler.
- E-posta bildirimi yapılmayacak (Outlook güvenilmez); bildirim uygulama içi sayaçtır.

### Dilim 14c — Onaysız düzenleme hakkı (şema 020, SQL sınanmadı)
- Personel alan hakkına dördüncü seçenek: **Onaysız düzenlenir**. Personel bu alanları kendi kartında değiştirince hemen kayda geçer; değişiklik geçmişine ("Personel kendi kartında (onaysız hak)"), işlem günlüğüne ve talep geçmişine (onaylandı) yazılır.
- Güvenlik: personelin tabloya yazması satır düzeyi güvenlikle kapalıdır; tek yol `sp_degisiklik_gonder`. Yordam, kimsenin okuyamadığı `dbo.yazma_anahtar` değerini oturum bağlamına yazıp yalnız izinli alanları günceller, sonra siler. Kimlik alanları, bölüm, kullanıcı adı, fotoğraf ve ayrılış bilgisi hiçbir hakla değiştirilemez.
- Onaylı ve onaysız alanlar aynı formda gönderilebilir; sonuç mesajı ikisini ayırır.

### Dilim 15 — Acil kapatma, filtre sırası, ayrılan dışlama (şema 019, SQL sınanmadı)
- **Acil kapatma** (Ayarlar › Acil kapatma): `ayarlar.acil_kapat` dolunca yönetici dışındaki oturumlar en geç 20 sn'de uyarı görüp kapanır, yeni giriş engellenir (`sp_ben.kapali`). Yönetici etkilenmez, kırmızı şeritle uyarılır.
- Ana filtre sırası: Bölüm, Unvan, Durum, Masraf yeri ("Kayıt durumu" filtresi kalktı; Unvan eklendi, kayıtlı filtre etiketinde de).
- Ayrılanlar her zaman sayaç, analiz, organizasyon şeması sayıları ve tüm durum gruplarının dışında (ayar seçeneği kalktı); listede bilgi amaçlı görünür. Veri sağlığı ayrılan kayıtları yine denetler.
- Ayrılış tarihi dolu personel kullanıcı adı eşleşse de kendi kartını açamaz (`fn_kendi` ayrılışı dikkate alır); tarih silinirse sonraki bağlanışta erişim döner.
- Yazı ayarları kapsamı: eksik pencere başlıkları (Kullanıcılar, Güvenlik, Şablon, Organizasyon… ) ilgili kapsama eklendi.
- Başlık "Personel Özlük Bilgi Yönetimi" büyük harfli, başlık ve logo büyütüldü.
- WebView2: bilgisayar yazı tipleri izni sorulmadan verilir (yanlışlıkla Engelle seçilse de çalışır).

### Dilim 14b — Değişiklik talebi ve onay (şema 018, SQL sınanmadı)
- Personel kartı sadeleşti: alanlar hakka göre görünür; "Bilgilerimi güncelle" ile yalnızca düzenlenebilir alanlar açılır, "Gönder" yöneticiye iletir; bekleyen değişiklik kartta şerit ve ⏳ ile görünür, reddedilirse kısa not çıkar.
- Ayarlar › Personel hakları: her alan için Gizli / Kilitli / Onaylı düzenlenir.
- "Onay bekleyenler" (yönetici ve onay yetkili kişi): kalem kalem veya toplu onay/ret, ret gerekçesi, çakışma uyarısı. Kullanıcılar ekranında yeni yetki: "Personel değişikliklerini onaylama".
- Sunucu: `degisiklik_talepleri`, `sp_degisiklik_gonder/liste/karar`, yetki kodu `onay`.
- Bilerek yok: onaysız düzenlenir hakkı, belge/fotoğraf, e-posta bildirimi (14c).

### Dilim 14a düzeltme — şema 017 hatası
- `Cannot ALTER dbo.fn_kapsam because it is being referenced by dbo.fn_yonetici`: 017 artık fn_yonetici'yi (ve yeni işlevleri) önce kaldırır, fn_kapsam'ı değiştirir, fn_yonetici'yi yeniden kurar; betik tekrar çalıştırılabilir (IF EXISTS). SQL sınanmadı.

### Dilim 14a — Personel rolü: yalnızca kendi kartı (şema 017, SQL sınanmadı)
- Kullanıcı adı alanı bağlanan hesapla eşleşen personel (alan adı otomatik algılanır: `ALAN\kullanici` veya `kullanici`) `personel` rolüyle girer ve yalnızca kendi kartını salt okunur görür; liste, arama ve menü yoktur.
- Sunucu: `fn_kendi`/`fn_satir` satır filtresi, `sp_personel_eslestir`, `fn_kapsam` personeli dışlar, kullanıcı listesi ve rozet listesi personel kayıtlarını gizler. Yazma blokları aynı: personel doğrudan yazamaz.
- Güncelleme talebi ve yönetici onayı Dilim 14b'de.

### Dilim 13j — Görünürlük tek düzen (yeni SQL yok)
- Özel alanlar sekmesindeki "Kişi kartı sekmeleri: görünürlük" tablosu standart alan tablosunun düzenine geçti (Sekme / Durum / Birim / Görünürlük düğmesi); özel alan satırları buradan kaldırıldı (zaten üstteki tabloda düğmeleri var).
- Özel alan, standart alan ve kart sekmesi için "Görünürlük" düğmesi aynı pencereyi açar: durum + birim. Alan satırlarında birim etiketi de görünür.

### Dilim 13k — Veri sağlığında yerinde müdahale (yeni SQL yok)
- Her kontrol satırında **Düzelt** (ilgili alanlar için küçük pencere; "bölüm atanmamış" için organizasyon seçici; kayıt geçmişine "Veri sağlığı" gerekçesiyle yazılır), **Yoksay** ve **Kartı aç** düğmeleri.
- Mükerrer kontrolü: **Birleştir…** (Mükerrer kayıtlar penceresini ilgili grupta açar) ve **Mükerrer değil** (grubu yoksayar).
- Yoksayılanlar kontrolün altında listelenir, **Yoksaymayı kaldır** ile geri alınır. Ayar `ayarlar.saglik_yoksay` (ortak; sunucuda yalnızca yönetici yazar).
- Fotoğraf yok ve belge eksik: dosya yüklemesi gerektiği için Yoksay + Kartı aç.

### Dilim 13i — Durum kartı menüye hizalandı (yeni SQL yok)
- Bağlantı durum kartı sol altta, menü düğmeleriyle aynı hizada (sol 10 px, alt 14 px) ve genişliği koyu mavi menüyü geçmez (en çok 196 px); büyütülünce de menü sınırını aşmaz.
- Varsayılan küçültülmüş açılır; kullanıcı büyütürse bir sonraki açılışta hatırlanır.
- Menü, kartın yüksekliği kadar alt boşluk alır; menü düğmeleri kartın arkasında kalmaz.

### Dilim 13h — Düzenlemeler (yeni SQL yok)
- Ayarlar: "Görünürlük" sekmesi kaldırıldı; kurallar **Özel alanlar** sekmesinin altında ("Görünürlük kuralları").
- Açılış: WebView2'de (exe) ilk saniyelerde eski HTML'den kalma "klasöre/.db'ye bağlan" uyarısı gösterilmez; logolu açılış ekranı bağlantı çözülünce (bağlandı/form/bilgi ekranı) kalkar (en geç 40 sn).
- Açılış ekranı uygulamada tanımlı logoyu kullanır (Ayarlar › Görünüm › logo); logo sunucuda ortak ayar (`logo_data`) olarak da saklanır, bağlanan her bilgisayara geçer ve oradaki açılış ekranında görünür. Tanımlı logo yoksa varsayılan simge çıkar.
- Durum kartı pencere kenarından biraz daha uzak (sol 32 px, alt 36 px).
- Kullanıcı listesinde olmayan veya pasif hesap: "Erişim yetkiniz yok" ekranı, sunucu bağlantısı bırakılır (`baglantiKapat`), uygulama veri yüklemez.
- CI: Release yedeği eski sürüm silme hatası (aynı anda iki derleme) derlemeyi artık düşürmez.
### Dilim 13g — Toplu belge düğmesi taşındı (yeni SQL yok)
- Üst çubuktaki "Toplu belge" düğmesi kaldırıldı. Artık iki yerden açılır: Ayarlar › Belge kontrol listesi (“Toplu belge yükleme / indirme…”) ve kişi kartı › Belgeler sekmesi (“Toplu belge…”). Karttan açılınca kişi otomatik “Dosyaların kişisi” olur ve indirme o kişiyle sınırlıdır.

### Dilim 13f — Belge resimleri özgün haliyle (yeni SQL yok)
- Yüklenen JPG/PNG/WEBP artık küçültülmez, JPEG'e çevrilmez; bayt bayt aynı saklanır (uzantı ve tür korunur). İçerik imzası kontrol edilir (uzantısı resim olan sahte dosya reddedilir).
- Sınır: dosya başına en çok 6 MB (sunucu sınırı); aşan resim "kendiniz küçültün veya PDF'e çevirin" uyarısıyla reddedilir.
- Ayarlar › Kurallar: belge resim kenarı/kalitesi ayarları kaldırıldı; PDF ve resim boyut sınırı en çok 6 MB. Profil fotoğrafları bu değişikliğin dışındadır.

### Dilim 13e — Belge numarası ve standart dosya adı (yeni SQL yok)
- Ayarlar › Belge kontrol listesi: her türün numarası (1-99, benzersiz) düzenlenir.
- Her yükleme (tek, yeni sürüm, toplu) dosyayı otomatik `NN - Ad Soyad - Tür.uzantı` diye adlandırır (örn. `01 - Gamze Şerefoğlu - Kimlik Fotokopisi.pdf`); aynı adda ikinci dosya için ` (2)` eklenir. “Diğer” türü 00 alır.
- Toplu yükleme: dosya adının başındaki 1-2 haneli sayı tür numarasıdır (`11.pdf`, `11 - Ali Veli.pdf`); kişi adda yoksa penceredeki “Dosyaların kişisi” kutusundaki kişiye atanır; tablo "Yeni ad" önizlemesi gösterir.
- Daha önce yüklenmiş belgelerin adı değişmez.

### Dilim 13d — Toplu belge yükleme ve zip indirme (yeni SQL yok)
- Üst çubukta "Toplu belge": dosyalar sürükle-bırak/seçilir; dosya adından önce ad-soyad, olmazsa sicil no ile kişi, belge türü adından tür eşleşir. Eşleşmeyen/belirsiz satırlar elle seçilir; onaylanmadan yükleme yapılmaz. Aynı kişide aynı türde belge varsa yeni sürüm olur.
- Toplu indirme: seçili kişilerin (liste seçim çubuğunda "Belgeleri indir (.zip)") veya tüm kapsamın belgeleri `Birim/Ad Soyad (sicil)/Tür.pdf` düzeniyle zip. Yetki: Hassas alanları görme + Toplu çıktı; her belge açılışı günlüğe yazılır.

### Dilim 13c — Belgeler sekmesi kart arayüzü (SQL yok)
- Üstte özet: zorunlu belge doluluk halkası (%), eksik/yaklaşan/dolmuş sayaçları, süz (tümü / yalnız eksik / süresi yaklaşan).
- Tür sırasıyla satırlar: yüklü (yeşil), yakında dolar (sarı), dolmuş/eksik zorunlu (kırmızı), isteğe bağlı boş tür (gri) ve "Yükle" düğmesi.
- "Önizle": PDF/resim pencerede açılır (indirme düğmesiyle). Dosyalar sürükle-bırak alanına bırakılıp seçili türle yüklenir.
- Kapsam dışı kişide doluluk/eksik gösterilmez.

### Dilim 13b — Belge sürüm geçmişi (SQL sınanmadı)
- Şema 016: `belgeler.surum`, `belge_surumleri` (doğrudan izin yok), `sp_belge_surum_ekle/surumler/surum_veri`. `sp_belge_meta` 12. sütun: surum.
- Belge satırında "Yeni sürüm" ve "Geçmiş": eski içerik arşive alınır, güncel + en çok 2 eski sürüm tutulur, fazlası otomatik silinir.
- Yeni sürüm ve eski sürüm görüntüleme sunucuda günlüğe/değişiklik kaydına yazılır (kim, ne zaman).

### Dilim 13a — Belge türleri ve geçerlilik tarihi (SQL sınanmadı)
- Şema 015: `belgeler.gecerlilik`; `sp_belge_ekle` (@gecerlilik, YYYY-AA-GG denetimi) ve `sp_belge_meta` (11. sütun) güncellendi.
- Ayarlar › Belge kontrol listesi: tür başına açıklama, sıra (↑↓), zorunlu, süreli, aktif. Pasif tür ekleme listesinde görünmez, eski belgeler durur.
- Belge ekleme: süreli türde geçerlilik tarihi zorunlu; listede Geçerli / Yakında dolar (30 gün) / Süresi doldu rozeti.
- Zorunlu/eksik rozeti yalnızca Görünürlük › Belgeler kuralındaki (durum grubu/birim) kişilerde gösterilir.

### Dilim 11d — Görünürlük, sessiz bağlanma, kullanıcı seçici
- **Görünürlük (Ayarlar › Görünürlük):** kart sekmeleri ve özel alanlar için durum + birim (alt birimler dahil) kuralı; ikisi birlikte aranır, boş = herkes. Belgeler sekmesi de buradan yönetilir (Dilim 13 kapsamı için). Kural dışında ama dolu veri varsa sekme/alan yine görünür. Yeni tablo yok (`gorunum_alan_org`, `gorunum_sekme` ortak ayarları).
- **Sessiz bağlanma:** bağlantı penceresi artık kullanıcıya gösterilmez. Yönetici bağlantıyı bir kez girip "varsayılan olarak kaydet" der → exe klasöründe `Ozluk.baglanti.json` (yalnızca sunucu/veritabanı/Windows kimliği; parola yok). Açılışta sırayla: sunucuya bağlan → kullanıcıyı doğrula → sürüm denetimi → yetkiler → veri. Bağlanamazsa sade hata ekranı ("Yeniden dene"; yönetici bağlantısı küçük linkle).
- Bilgi talepleri rozeti: kırmızı = yanıt gelen + süresi geçen; yalnızca bekleyen varsa turuncu rozet açık talep sayısını gösterir. Durum kartı kenarlardan 18 px içeride.
- Kullanıcı ekle: Ad soyad kutusu personel listesinden arayarak seçilir (combobox); Windows hesabı kartın "Kullanıcı adı" alanından (yoksa ad-soyaddan) otomatik gelir, elle değiştirilebilir.
- `tools/sql/03_dogrula-sil.sql` kaldırıldı (01_temizlik.sql ile aynı; güvenlik değerleri hazır yazılıydı). 01'de silme sonrası hata mesajları düzeltildi.
### Dilim 11c — Durum kartı düzeltmeleri
- Kart 180 px'e daraltıldı (kenar çubuğundan taşmasın), ilk satır "Sunucu tipi: SQL Server".
- Başlık durumu gösterir: Bağlanıyor… / Bağlandı / Kaydediliyor… / Kaydedilemedi (kırmızı, 8 sn) / Bağlanamadı (kırmızı; otomatik bağlanma veya yoklama başarısız).
- Yönetici dışında Sunucu ve Veritabanı satırları hiç gösterilmez ("gizli" yazısı da yok).
### Dilim 11d — Outlook hata yedeği
- Bilgi talebinde Outlook taslağı oluşturulamazsa talep kaydı korunur; Excel formu ve .eml taslağı otomatik indirilir, ekranda gerçek hata (HRESULT dahil) gösterilir. Eskiden talep geri alınıp form kayboluyordu. Sınanmadı (Outlook gerekir).

### Dilim 11b — Outlook bağlantısı (sunucuda/Outlook ile sınanmadı)
- `Services/OutlookService.cs`: klasik Outlook'ı COM ile kullanır (STA iş parçacığı, geçici ek dosyaları temizlenir). Adres, ek sayısı/boyutu doğrulanır. `Send` hiçbir yerde yok: mail kullanıcı onayıyla gider.
- Komutlar `outlookVar`, `outlookTaslak`.
- Tek kişide Ek bilgi talebi penceresine "Outlook'ta aç (ekli)" düğmesi (Outlook kuruluysa görünür; .eml ve mailto yedek olarak kalır).
- Toplu talepte "Outlook Taslaklar klasörüne kaydet" seçeneği (pencere açmaz, gönderilmez; zip yine indirilir).
### Dilim 11 — Ekler
- Otomatik yenileme parmak izine belge değişimi eklendi (`sp_belge_imza`, 014): başkası belge ekler/siler/yeniden adlandırırsa 20 sn içinde bellek kopyası yenilenir.
- Ayarlar > Kullanıcılar ve güvenlik: "Asgari uygulama sürümü" ekranı (`asgariSurumOku`, `asgariSurumAyarla`); çalışan sürümden büyük değer reddedilir.
- CI: `guvenlik.yml` ile gitleaks gizli bilgi taraması; derlemede .NET güvenlik çözümleyicileri (CodeQL özel depoda ücretli, kullanılmadı).
- `docs/BELGE-MODULU.md`: Dilim 13 (belge yönetimi) tasarımı ve kararlar; taşıma bu dilimden sonra.
- `docs/KOD-SAGLIGI.md`: kod sağlığı turu (Dilim 12) hazırlığı; en sona bırakıldı.
- Belgeler: AD grubu planı iptal, `Authenticated Users` kalıcı karar (CLAUDE.md, README, MIMARI, SQL, YETKI, ARAYUZ); belge güncelliği kalıcı kural.
### Dilim 10 — Taşıma araçları (sunucuda sınanmadı)
- `tools/sql/01_temizlik.sql`: test verisini siler (iki onay değişkeni, tek işlem, hata olursa geri alır); şema, kullanıcılar ve ortak ayarlar kalır; kapsamlı kullanıcıları pasife alır; numaraları 1'den başlatır.
- `tools/sql/02_dogrulama.sql`: kişi/fotoğraf/birim sayıları, bozuk ve küçük fotoğraf kontrolü (yalnız okur).
- `docs/TASIMA.md`: adım adım taşıma, geri dönüş planı, dikkat edilecekler.
### Dilim 9d — Durum paneli (yalnız arayüz)
- Sol alttaki hap biçimli sunucu çubuğu kare bilgi kartı oldu: bağlantı noktası, sürüm, sunucu, veritabanı, kullanıcı, rol, kapsam adı, kayıt sayısı, Yenile; "–" ile küçülür (tercih tarayıcıda hatırlanır).
- Sunucu adı ve veritabanı hassas bilgi sayılır: yalnızca yönetici görür, diğerleri "gizli" görür; üst çubuktaki bağlantı adı da diğerlerinde yalnızca "SQL Server".
- Otomatik bağlanma: kayıtlı bağlantı varsa açılışta bağlantı penceresi gösterilmez; sol alttaki kart "Bağlanılıyor…" (kahverengi) ile başlar, veri okunurken adım adım ilerler, bağlanınca yeşile döner. Bağlanamazsa pencere hata iletisiyle açılır. İlk bağlanışta "Hatırla" varsayılan işaretli. Yönetici kartta "Bağlantıyı değiştir" düğmesini görür (pencerede Vazgeç var).
- "Kullanıcılar" düğmesi çubuktan kaldırıldı; Ayarlar > Kullanıcılar ve güvenlik içinde.
### Dilim 9c — Ayar sekmeleri (yalnız arayüz)
- Ayarlar > Bilgi talebi şablonu sunucu modunda açıldı (ayar `bilgi_talebi` zaten ortak ayar olarak sunucuya yazılır; yalnız `admin` yetkisi).
- Ayarlar > Güvenlik: PIN/rol/güvenlik sorusu ve kullanıcı kopyaları bölümleri gizlendi; maske anahtarı kaldı; "Kullanıcılar ve yetkiler" düğmesi eklendi.
- Ayarlar > Veri koruma kapalı kalır: yedekleme, şifreleme ve dosya boyutu SQL Server/DBA tarafındadır (TLS + yetki kararı).
### Dilim 9b — Sunucu günlüğü (sunucuda sınanmadı)
- `Sql/013_log_oku.sql`: `sp_log_liste` (etkin `log` yetkisi; tüm kurum kullanıcısı hepsini, kapsamlı kullanıcı yalnız görebildiği kişilere bağlı kayıtları görür). `LogService`, komut `logYukle`.
- Arayüz: İşlem günlüğü açılırken son 30 gün, tarih filtresi genişletilince ve denetim raporunda seçilen aralık sunucudan çekilir (en çok 100.000 kayıt).
### Dilim 9a — Kullanıcılar ve yetkiler (sunucuda sınanmadı)
- `Sql/010_kullanici_yetki.sql`: `yetki_kod`, `rol_yetki` (rol varsayılanları), `kullanici_yetki` (kişiye özel ekle/kaldır), `fn_yetki`/`fn_yetki_tum`. Satır düzeyi güvenlik ve 004–009 yordamlarının rol denetimi etkin yetkiye bağlandı (gövdeler aynı). `sp_ben` etkin yetki listesini döner; `sp_kullanici_liste` (kart eşleşmesi dahil), `sp_kullanici_yaz` (ekle/güncelle/toplu, kendini değiştirme ve son yönetici koruması, günlük), `sp_kullanici_rozet`. Eski `sp_kullanici_kaydet` kaldırıldı.
- C#: `KimlikService.KullaniciYazAsync/KullaniciRozetAsync`, komutlar `kullaniciYaz`/`kullaniciRozet` (`kullaniciKaydet` kalktı), `Yetki.Kodlar`.
- Arayüz: alt çubukta Kullanıcılar ekranı (yalnızca tüm kurum yöneticisi): liste, ekle/düzenle, birim ağacından kapsam, yetki kutuları, kapsamdaki kişi sayısı özeti, toplu ekleme. Kartta ad yanında rol rozeti.
### Dilim 8c — Bilgi talepleri (sunucuda sınanmadı)
- `Sql/009_talepler.sql`: `sp_talep_liste` (kapsamdaki kişilerin talepleri; `yanit` yalnızca yönetici/İK'ya), `sp_talep_yaz` (yönetici/İK, yazma kapsamı; ekle `a` + güncelle `u`; `uygulayan` sunucuda `ORIGINAL_LOGIN()`). `TalepService`, komutlar `talepYukle`/`talepYaz`; günlük türü "Bilgi talebi" izinli.
- Arayüz: talepler açılışta sunucudan okunur; yeni talep sunucu-önce (kimlik sunucudan), hatırlatma/yeniden gönderme/iptal/yanıt/uygulama yerelde anında + sıralı eşleme, hata olursa uyarı + yenileme.
### Düzeltme (6c)
- Bağlanırken "duplicate column name ek_1": özel alan sütunu hem sunucu sütun listesinden hem alan tanımından yerel tabloya iki kez ekleniyordu. Tekilleştirildi; test taklidi ek sütun içerecek şekilde sertleştirildi.
### Dilim 8b — Mükerrer birleştirme (sunucuda sınanmadı)
- `Sql/008_birlestirme.sql`: `sp_belge_tasi` (yalnızca yönetici; belgeleri kaynak kayıttan ana kayda taşır, geçmiş + günlük). `BelgeService.TasiAsync`, komut `belgeTasi`.
- Arayüz: birleştirmede önce belgeler taşınır, sonra diğer kayıtların silinmesi ve ana kaydın güncellenmesi tek işlemde gider (mevcut yazma hattı, satır sürümü). "Mükerrer değil" işaretleme yalnızca yönetici (ortak ayar). Toplu düzenleme zaten Dilim 5'te çalışıyor.
### Dilim 8a — İçe/dışa aktarma (sunucuda sınanmadı)
- Şema değişikliği yok. C#: `YazmaService.EkleTopluAsync` (içe aktarmada yeni kayıtlar 50'şerli parçalar hâlinde, her parça tek işlem; geçmiş "ekleme (içe aktarma)"), `GunlukYazAsync` (beyaz liste). Komutlar `personelEkleToplu`, `gunlukYaz`.
- Arayüz: içe aktarma sunucu-önce (yeni birimler önce oluşturulur, güncellemeler mevcut yazma hattından rv ile, yeni kayıtlar toplu); hata olan parça yazılmaz, önceki parçalar kalır. Dışa aktarma ve içe aktarma özeti sunucu günlüğüne de yazılır. SQLite dışa aktarma sunucu modunda kapalı; eski `ozluk.db` içe aktarma açık (Dilim 10 aktarım yolu). Yönetici ve düzenleyici `import` iznini alır.
### Dilim 7 — Belge ve fotoğraf (sunucuda sınanmadı)
- `Sql/007_belge_foto.sql`: `belgeler` tablosuna doğrudan izin yok; `sp_belge_meta/veri/ekle/sil/tur_degistir` (EXECUTE AS OWNER, kapsam ve rol denetimi `ORIGINAL_LOGIN()` ile). İçerik görme yalnızca yönetici/İK ve günlüğe yazılır; ekleme yazma kapsamı ister, geçmiş + günlük aynı işlemde; silme yalnızca yönetici.
- C# `BelgeService`; komutlar belgeMeta/belgeVeri/belgeEkle/belgeSil/belgeTurDegistir/fotoYukle.
- Arayüz: belge üst bilgileri açılışta yüklenir, içerik tıklayınca sunucudan (async); ekleme/silme sunucu-önce. Fotoğraflar açılıştan sonra arka planda 50'şer kişi (alt çubukta "fotoğraflar n/N"); satır sürümü değişmeyenlerin fotoğrafı yenilemede yeniden okunmaz. Kart, albüm ve toplu çıktılar yerel fotoğrafı kullanır.
- Sınır: başkasının eklediği belge, Yenile veya bir sonraki tam yenilemeye kadar görünmez (belge değişimi otomatik yenileme parmak izinde yok).
### Dilim 6c — Özel alanlar (sunucuda sınanmadı)
- `Sql/006_ozel_alanlar.sql`: `sp_alan_yaz` (EXECUTE AS OWNER; yalnızca `ek_<sayı>` adıyla `NVARCHAR(MAX)` sütun ekler; tanım güncelleme/pasife alma; en çok 60 alan; yalnızca tüm kurum kapsamlı yönetici). Kullanıcıya ALTER izni verilmez.
- C# `AlanService`, komutlar `alanYukle`/`alanYaz`; personel okuma/yazma `ek_N` sütunlarını sunucudan dinamik okur (ad deseni `^ek_\d+$`, yalnızca var olan sütunlar).
- Arayüz: alan ekleme sunucu-önce (kimlik sunucudan gelir, yerel sütun aynı adla açılır); güncelleme/pasife alma/sıralama yerel + kuyruk. Özel alanlar sekmesi açıldı. Tarih türü dahil tüm özel alanlar metin sütunudur (yyyy-MM-dd).
- Otomatik yenileme parmak izi alan tanımlarını da kapsar.
- Not: otomatik yenileme (önceki commit) 6b birleştirmesinden sonra eklendiği için bu dalla birlikte ana dala girer.
### Dilim 6b — Organizasyon düzenleme (sunucuda sınanmadı)
- `Sql/005_organizasyon.sql`: `sp_org_yaz` (JSON işlem listesi: ekle/güncelle/sil/günlük, tek işlemde; ad tekrarı, kendi alt dalına taşıma, kapsamında kullanıcı olan düğümün silinmesi engellenir). Yalnızca tüm kurum kapsamlı yönetici; tabloya doğrudan izin yok.
- C# `OrgService`, komut `orgYaz`.
- Arayüz: organizasyon işlemleri yerelde anında uygulanır; öncesi/sonrası farkı (düğümler + etkilenen personelin bölüm/birim/ana hesap/masraf yeri alanları) kuyruğa girer. Personel alanları mevcut yazma hattından (satır sürümü, geçmiş) geçer. Yeni düğümün geçici yerel kimliği sunucu kimliğiyle değiştirilir. Hata olursa sunucudaki hâl yüklenir. Yönetici `org` iznini alır; Organizasyon sekmesi açıldı.
- Otomatik yenileme: 20 sn'de bir sunucu parmak izi (personel sayısı/en yüksek satır sürümü, birim sayısı/özeti, ayarlar) karşılaştırılır; başkası değiştirmişse, bekleyen yazma yoksa ve pencere/giriş alanı açık değilse veri kendiliğinden yüklenir ("Başkasının değişikliği yüklendi"). Kendi yazımlarımız sonrası iz tazelenir. `personelSurum` birim özetini de döndürür.
### Dilim 6a — Ayarlar (sunucuda sınanmadı)
- `Sql/004_ayarlar.sql`: `kullanici_ayar` (kişisel ayarlar), `sp_ayar_liste`, `sp_ayar_yaz` (ortak ayarı yalnızca yönetici yazar, günlüğe işlenir). Tablolara doğrudan izin yok.
- C# `AyarService`, komutlar `ayarYukle`, `ayarYaz`.
- Arayüz: açılışta ayarlar yerel tabloya yüklenir; ayar değişiklikleri yakalanıp anahtar başına son değer sunucuya yazılır (500 ms). Kişisel: `tercihler`, `kayitli_filtreler`. Yalnızca bu bilgisayarda kalanlar: roller, güvenlik sorusu, yedek/kopya ayarları. Hata olursa sunucudaki değer geri yüklenir. Düzeltme: `ayarYukle` düz dizi döndürür, arayüz `ay.ayarlar` bekliyordu ("ay.ayarlar is not iterable", bağlanamıyordu); test taklidi gerçek biçime çevrildi. Yönetici `admin` iznini alır; kullanıcı/güvenlik, özel alan, bilgi talebi, veri koruma, organizasyon sekmeleri (6b/6c/Dilim 8-9) gizli.
### Dilim 5 — Personel yazma (sunucuda sınanmadı)
- `Sql/003_yazma.sql`: personeller için INSERT/UPDATE/DELETE izni (kapsam ve rol satır düzeyi güvenlikle sınırlı), silme yalnızca yönetici (BEFORE DELETE), `sp_gecmis` (yetkili geçmiş okuma).
- C# `YazmaService`: `personelEkle`, `personelYaz` (tek işlemde güncelleme/silme, satır sürümü çakışma kontrolü, sunucuda alan bazlı geçmiş ve günlük, fotoğraf), `personelGecmis`. `personelYukle` artık satır sürümlerini (`rvler`) döndürür.
- Arayüz: güncelleme/toplu/silme yerel kopyaya anında uygulanır, sunucuya sıralı kuyrukla (300 ms birleştirme) gönderilir; çakışma veya hata olursa yerel değişiklik geri alınıp sunucudaki hâl yüklenir. Yeni kayıt sunucu kimliği alındıktan sonra oluşur (`repo.create` bu modda async; çağıranlar `await` eder). Açılışta değişiklik geçmişi (en çok 100 bin satır) yerel tabloya yüklenir.
- Roller: yönetici ekler/düzenler/siler/toplu; düzenleyici (ik) ekler/düzenler/toplu; görüntüleyici yazamaz. Belge, bilgi talebi, birleştirme, mükerrer işaretleme, içe aktarma, yedek, organizasyon sunucu modunda kapalı (ilgili dilimlerde açılır).
- Düzeltme (gerçek sunucuda bulundu): kart kimliği metin olduğunda satır sürümü eşleşmiyordu ("Geçersiz satır sürümü"); kimlikler sayıya çevrilir, testi eklendi.
- Düzeltme (gerçek sunucuda bulundu): rowversion `CONVERT(varchar, rv, 2)` ile hex'e çevrilmiyor, ham bayt karakterleri dönüyordu ("Kayıt sürümü bilinmiyor"); önce `binary(8)`'e çevrilir (`PersonelService.RvHex`), birim testi eklendi.
- Tanılama: satır sürümü eksik/bozuksa istemci göndermeden uyarır, sunucu hata mesajına gelen değeri yazar, durum çubuğunda uygulama sürümü görünür.
- Sahte köprü testi (güncelleme, toplu, ekleme, silme, çakışma geri alma) ve C# birim testleri.
### Dilim 4 — Okuma, bellek kopyası (sunucuda sınanmadı)
- Karar: eşzamansız adaptör yerine bellek kopyası (kullanıcı onayladı). Arayüz değişmeden çalışır; veri sunucudan yetki dahilinde 1000'erli sayfalarla bellekteki sql.js tablosuna yüklenir. Ölçek sorunu çıkarsa ağır ekranlar sonradan adaptöre alınır.
- Arayüz: `057d_js_services_serverMode.js` (WebView2 içinde bağlantı ekranı, yükleme, rol eşleme, salt okunur, durum çubuğu, Yenile, 60 sn değişiklik denetimi). Tarayıcıda eski dosya akışı aynı.
- C#: `PersonelService`, komutlar `personelYukle`, `organizasyonYukle`, `personelSurum`, `personelFoto`. Fotoğraflar bu dilimde yüklenmez (Dilim 7).
- Sunucu modunda klasör kavramı yok: "klasöre bağlı değil" uyarısı, "Klasöre bağlan", "Yedekler" ve kaydetme göstergesi gizlenir; dosya kilidi (readOnly) kullanılmaz. Okuma yetkileri açık (hassas alanı görme: yönetici/düzenleyici, dışa aktarma, toplu çıktı, albüm, günlük), yazma yetkileri Dilim 5'e kadar kapalı.
- Yazma düğmeleri (Yeni personel, İçe aktar, Düzenle, Sil, Ayrılış, Fotoğrafı kaldır) sunucu modunda gizlenir; boş liste ekranındaki düğmelere yetki işareti eklendi.
- Sahte köprülü tarayıcı testi (`ui-src/tests/t_srv.py`, 2500 kayıt, sayfalama, rol, salt okunur) ve C# birim testleri geçti.
### Dilim 3 — Kimlik, rol, kapsam, sürüm (sunucuda sınandı 4.11.2026)
- Karar değişti: kişi başı SQL girişi yerine Windows kimliği + AD grubu; rol/kapsam `dbo.kullanicilar`'da.
- `Sql/002_guvenlik.sql`: kullanıcılar, satır düzeyi güvenlik (birim alt ağacı, yazma için yonetici/ik), log varsayılanı `ORIGINAL_LOGIN()`, rol `ozluk_kullanici`, yönetim yordamları. Şemayı kuran kişi ilk yönetici olur.
- C#: `Surum`, `Yetki`, `KimlikService`, komutlar `ben`, `surumKontrol`, `kullaniciListe`, `kullaniciKaydet`, `asgariSurumAyarla`, `gorunenPersonel`; `connect` eski exe / yeni şemada bağlantıyı reddeder (`surum`).
- Birim testleri (SQL'siz): sürüm karşılaştırma ve denetim, roller, betik yapısı. Sınama: `docs/test-dilim-3.md`.
### Düzeltme — çakışma testi
- Gerçek sunucuda bulundu: satır sürümü karşılaştırması nvarchar→varbinary hatası veriyordu; ikili parametreyle gönderilir. Birim testi eklendi.

### Plan — Dilim 3-10 ayrıntısı
- `docs/DILIMLER.md`: her dilimin içeriği, modül eşleşmesi, bitiş ölçütü, bağımlılık sırası; sunucuda kalkan 9 modül listelendi.

### Dilim 2b — Depo düzeni
- Kod `src/Ozluk.App/` altına taşındı, `Ozluk.sln` eklendi. Proje adı Ozluk.App (çıktı hâlâ `OzlukDemo.exe`).
- C# birim testleri (`tests/Ozluk.Tests`): Args, komut tablosu, Migrator. Actions'ta derlemeden önce çalışır.
- Testin bulduğu hata düzeltildi: `Args.I` sayı olmayan değerde özel durum atıyordu, artık varsayılanı döndürür.
- README, MIMARI, ARAYUZ, SQL, GITHUB belgeleri.
### Dilim 2 — Şema (SQL'de sınanmadı)
- `Sql/001_sema.sql`: 8 tablo, sunucu kimlikli log sütunları, satır sürümü (rowversion).
- Migrator: gömülü betikler sırayla, her biri ayrı işlemde; uygulama kilidi; harmanlama ve sürüm denetimi.
- `--sqltest` sayfasında şema durumu / kur-yükselt.

## Dilim 1b — Gerçek arayüz
- `ui-src/build.py` Actions'ta çalışır, çıkan arayüz exe'ye gömülür. `--sqltest` ile SQL sınama sayfası.

## Dilim 1 — İskelet
- Gömülü arayüz, komut tablosu (köprü), sürüm numarası, kodlu hatalar.

## Dilim 0 — Kanıt çalışması
- Tek exe, yönetici istemez; WebView2 sistemden veya sabit sürümden (ağ yolundaysa yerel kopya); SQL bağlantı sınama sayfası.
