# Dilim planı (3-10) — ayrıntı

Modül numaraları `ui-src/app/NNN_*.js` dosyalarına karşılık gelir. Süreler tek geliştirici + Claude için tahmindir.
Her dilimin ortak kuralı: dal `dilim-N-ad` → Actions derler ve C# testleri çalışır → exe indirilip denenir → birleştirme. SQL gerektiren her dilim sunucuda denenmeden `[~]` kalır.

## Sunucuda tamamen kalkan modüller (yazılmaz)
011 lock, 012 persistence, 015 backup, 035 backupManager, 053 backupDiff, 057b copies, 057c copyManager, 010 crypto, 042 encryptionDialogs.
Karşılığı: sunucu işlemleri, IT yedeği, SQL girişleri/roller, TLS. (014 lockScreen yerini giriş ekranına bırakır.)

## Dilim 3 — Kimlik, roller, kapsam, log, sürüm kontrolü (2 hafta)
- **Yeni SQL (002, 003 betikleri):** rol/yetki tablosu (bugünkü 3 rol + 10 ek yetki), kullanıcı-kapsam tablosu (birim + durum grubu), satır düzeyi güvenlik, log tablolarına INSERT-only yetki, `asgari_uygulama_surumu` denetimi.
- **C#:** `Security/` (oturum, yetki denetimi, sürüm karşılaştırma), yönetici komutları (kullanıcı oluştur/kaldır, rol ata), `connect` sonrası sürüm kontrolü.
- **Arayüz:** 013 access, 040 rolesDialogs, 014 lockScreen, 007 audit, 009 security (maskeleme korunur).
- **Bitiş ölçütü:** iki farklı kullanıcı farklı roller ve kapsamla bağlanır; kapsam dışı kayıt sunucudan gelmez; log'a başkası adına yazılamaz; asgari sürümün altındaki exe açılmaz.
- **Testler:** sürüm karşılaştırma ve yetki matrisi birim testleri (SQL'siz); kapsam/log sunucuda elle.

## Dilim 4 — Okuma: personel listesi ve kartı — **bellek kopyası yoluyla yapıldı (bkz. MIMARI); aşağıdaki adaptör planı yedekte**
- **Neden riskli:** arayüz bugün veriyi eşzamanlı (sql.js) okuyor; köprü eşzamansız. `006 database` yerine aynı yöntem adlarıyla eşzamansız adaptör yazılır, çağrı noktaları `await`'e çevrilir (mümkün olduğunca betikle, ~175 SQL ifadesi).
- **C#:** `Services/PersonelService` (liste, filtre, sayfalama, sıralama, tek kayıt, fotoğraf), SQLite→T-SQL çevirisi (sayfalama `OFFSET/FETCH`, tarih, metin birleştirme).
- **Arayüz:** 005 schema, 023 personelTable, 029 personelModal (salt okunur), 020 advancedFilter, 021 savedFilters, 030 dashboard, 045 topbar, 058 app (klasör seçimi yerine bağlantı ekranı).
- **Bitiş ölçütü:** uydurma veriyle liste, filtre, arama, sıralama, kart gerçek veritabanından gelir; hassas alanlar maskeli; 5000 kayıtta liste 1 sn altında açılır.

## Dilim 5 — Yazma: ekleme, düzenleme, silme (2 hafta)
- **C#:** kayıt oluştur/güncelle/sil, `rowversion` çakışma kontrolü (`cakisma` kodu), değişiklik geçmişi (`personel_degisiklik`), doğrulama (sicil/TC benzersizliği).
- **Arayüz:** 025 personelWizard, 051 quickPerson, 029 personelModal (düzenleme), değişiklik geçmişi paneli.
- **Bitiş ölçütü:** iki bilgisayarda aynı kayıt düzenlenince ikincisi çakışma uyarısı alır; silme yalnızca yetkili kullanıcıda; her değişiklik geçmişte kullanıcı adıyla görünür.

## Dilim 6 — Yapı: organizasyon, özel alanlar, ayarlar (2-3 hafta)
- **C#:** organizasyon ağacı (özyinelemeli sorgu), özel alan tanımları (`ALTER TABLE` ile `ek_<id>` sütunları, yalnızca yönetici), durum grupları, belge kontrol listesi, kurallar/eşikler, tercihlerin veritabanında tutulması.
- **Arayüz:** 017 organization, 019 orgEditor, 022 orgPicker, 044 customFields, 041 customFieldsPanel, 054 statusGroups, 055 docChecklist, 050 rules, 043 fontSettings, 057 prefSync.
- **Bitiş ölçütü:** yeni özel alan eklenip kayıtta kullanılır; organizasyon değişince bağlı kayıtlar tutarlı kalır; ayarlar tüm kullanıcılarda aynı.

## Dilim 7 — Belge, fotoğraf, çıktılar (2 hafta)
- **C#:** belge/fotoğraf yükleme-indirme (`varbinary(max)`, parçalı okuma), boyut sınırı, liste sorgularında BLOB seçilmez.
- **Arayüz:** 008 documents, 026 belgePanel, 024 photoCrop, 037 albumView, 027 printPreview, 028 cardPrint, 036 bulkOutput, 016 xlsxImages.
- **Bitiş ölçütü:** 10 MB belge yazılır-okunur-doğrulanır; albüm ve kart çıktıları bugünkü HTML ile aynı; liste hızı fotoğraflardan etkilenmez.

## Dilim 8 — Aktarım ve toplu işlemler (3 hafta)
- **C#:** toplu içe aktarma (işlem içinde, ilerleme bildirimi), toplu düzenleme, mükerrer tespiti ve birleştirme, bilgi talepleri servisi.
- **Arayüz:** 018 exportImport, 031 importWizard, 032 exportDialog, 046-049 infoRequests/infoForm/infoRequest/bulkRequest, 049b requestsView, 034 bulkEditor, 033 duplicates, 052 health, 056 icsExport.
- **Bitiş ölçütü:** gerçek yapıdaki (uydurma veriyle) Excel dosyası içe aktarılır, hatalı satırlar raporlanır; bilgi talebi gönderilip yanıt uygulanır; mükerrer birleştirme geri alınabilir değil, uyarısı açık.

## Dilim 9 — Yönetici ekranları ve kalanlar (2 hafta)
- **Arayüz:** 039 logViewer, 038 auditReport, kullanıcı yönetimi ekranı, asgari sürüm yönetimi ekranı, şema kur/yükselt yönetici ekranı (`--sqltest`'ten çıkar), kalan küçük modüller.
- **Bitiş ölçütü:** 60 modülün her biri ya taşınmış ya da "kalkan" listesinde; yönetici tüm kullanıcı ve sürüm işlemlerini arayüzden yapabilir.

## Dilim 10 — Veri taşıma, pilot, canlıya geçiş (2-3 hafta)
- **C#:** `ozluk.db` (SQLite; şifreliyse AES-GCM çözme) okuyup SQL Server'a aktaran araç; kayıt, belge, fotoğraf, organizasyon, ayarlar, geçmiş; sayı ve içerik özeti (hash) doğrulama; kuru çalıştırma (hiçbir şey yazmadan rapor).
- **Süreç:** pilot kullanıcılarla 1 hafta paralel çalışma, geri dönüş planı (SQLite dosyası salt okunur arşivlenir), canlıya geçiş günü kontrol listesi.
- **Bitiş ölçütü:** kayıt/belge/fotoğraf sayıları ve içerik özetleri eşleşir; pilot bir hafta kritik hatasız çalışır; geri dönüş denenmiştir.

## Bağımlılık sırası
3 → 4 → 5 (sıralı). 6 ve 7, 5'ten sonra paralel yürüyebilir ama tek geliştirici olduğundan sıralı ilerler. 8, 6 ve 7'ye bağlı. 9 sonda. 10 ancak 5-8 tamamlanınca anlamlı (taşınan veri uygulamada görünmeli).
Toplam ≈ 17-21 hafta; IT'nin sunucuyu teslim süresi dahil değil.
