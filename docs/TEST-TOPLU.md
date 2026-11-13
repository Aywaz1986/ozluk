# Toplu sınama listesi (9a–13f, canlıya almadan önce)
Sıra: A hazırlık → B bağlantı ve yetki → C kayıt ve günlük → D belgeler → E bilgi talebi → F taşıma ve pilot. Her maddede sonuç: ✔ / ✘ + gördüğün hata.

## A. Hazırlık
1. GitHub: #37 birleşmiş, `main` derlemesi yeşil. Release'ten en yeni `Ozluk-*.zip` indirilir (Actions kotası dolu olabilir).
2. SSMS yedek: veritabanı `SST_Ozluk` sağ tık > Tasks > Back Up… > Disk > OK.
3. Uygulamayı yönetici hesabıyla aç > Ayarlar > şemayı yükselt. SSMS kontrol:
   `SELECT MAX(surum) AS son_surum FROM dbo.sema_surumleri;` → 16 olmalı.
   `SELECT COL_LENGTH('dbo.belgeler','gecerlilik') g, COL_LENGTH('dbo.belgeler','surum') s, OBJECT_ID('dbo.belge_surumleri') t;` → üçü de boş olmamalı.

## B. Bağlantı, yetki, durum kartı (9a, 9c, 9d, 11, 11c, 11d)
4. Başka bir bilgisayarda (veya `Ozluk.baglanti.json` silinmiş halde) exe aç: bağlantı penceresi çıkmaz. Kayıtlı bağlantı yoksa sade ekran "Bağlantı ayarı yapılmamış" ve küçük "Yönetici: bağlantı ayarları" bağlantısı çıkar.
5. Yönetici bu bağlantıyla bağlanıp "varsayılan olarak kaydet" işaretler: exe yanında `Ozluk.baglanti.json` oluşur. Sonra başka kullanıcı exe'yi açınca sırayla "Sunucuya bağlanılıyor / Kullanıcı doğrulanıyor / Sürüm denetleniyor / Yetkiler yükleniyor" görünür, form çıkmaz.
6. Sol alttaki kart: "Sunucu tipi: SQL Server", başlıkta Bağlandı / Kaydediliyor / Kaydedilemedi / Bağlanamadı; kartın mavi alanı taşmaz; yönetici dışında Sunucu ve Veritabanı satırı yok.
7. Ayarlar > Kullanıcılar ve yetkiler > Kullanıcı ekle: ad-soyad kutusundan personel seç → hesap `ASELSAN\...` dolar, elle değiştirilebilir. Listede olmayan hesapla bağlanan kişi uygulamayı açar ama kayıt görmez.
8. Roller: Düzenleyici ve Görüntüleyici hesabıyla gir; yönetici ayarları (Kullanıcılar, Görünürlük, asgari sürüm) görünmez.
9. Asgari sürüm (yönetici): `abc` → "biçim geçersiz"; çalışan sürümden büyük → hata; çalışan sürüme eşit → kaydolur; `0.0.0` → kısıt kalkar.
10. Ayarlar > Özel alanlar > Kişi kartı sekmeleri: görünürlük: "Belgeler" satırı > Görünürlük > "Yalnızca seçilenlerde" > bir durum grubu (örn. HASC) > Kaydet. O gruptaki kişide Belgeler sekmesi var, dışındakinde yok. Özel alana birim kısıtı koy: başka birimde alan görünmez.
11. İki bilgisayar: A kayıt/belge değiştirir, B en geç 20 sn sonra yenilenir ("Başkasının değişikliği yüklendi").
12. Bilgi talepleri yanındaki rozet: yanıt veya gecikmiş varsa kırmızı, yalnız gönderilmişse turuncu.

## C. Kayıt, günlük, tablo (8, 9b)
13. Yeni kişi ekle, düzenle, sil; başka bilgisayarda görünür. Kapsam dışı birim kullanıcısı o kişiyi görmez.
14. Ayarlar/Günlük ekranı (yetkili): işlemler kim/ne zaman ile listelenir, tarih aralığıyla süzülür. SSMS: `SELECT TOP 20 * FROM dbo.islem_log ORDER BY 1 DESC;`
15. İçe aktar: küçük bir Excel/CSV ile 3 kişi aktar; mükerrer sicil varsa hata mesajı hangi kişi olduğunu söyler.

## D. Belgeler (13a–13f)
16. Ayarlar > Belge kontrol listesi: tür ekle, açıklama yaz, numara ver (aynı numara iki türe verilemez), ↑↓ sırala, Zorunlu/Süreli/Aktif işaretle.
17. Bir kişiye belge yükle (PDF ve JPG/PNG): dosya `NN - Ad Soyad - Tür.uzantı` adını alır; ikinci aynısı ` (2)` alır. 2-5 MB'lık resim indirildiğinde özgün boyutta kalır; 6 MB üstü reddedilir; uzantısı resim ama içeriği değilse reddedilir.
18. Süreli tür: geçerlilik tarihi sorulur; 30 gün içinde biten sarı, geçmiş kırmızı rozet.
19. Zorunlu türler: halka (%), eksik satırı kırmızı, "Yükle" düğmesi türü seçer; Görünürlük kapsamı dışındaki kişide halka yok.
20. "Yeni sürüm": satırda "Sürüm 2" ve "Geçmiş"; dört kez yükle → Geçmiş'te güncel + 2 eski; eski sürüm Aç/İndir (görüntüleyicide yok). SSMS: `SELECT belge_id, surum, dosya_adi FROM dbo.belge_surumleri ORDER BY belge_id, surum;`
21. Önizle (PDF ve resim pencerede), İndir, sürükle-bırak, süz kutusu.
22. Toplu belge (Ayarlar › Belge kontrol listesi › "Toplu belge yükleme / indirme…" ya da kişi kartı › Belgeler › "Toplu belge…"; üst çubukta artık yok; karttan açılınca kişi otomatik seçili): `Ali Veli - Adli sicil.pdf` ve `102_Tür.pdf` (sicil) eşleşir; `11.pdf` + "Dosyaların kişisi" ile 11 numaralı türe; "Yeni ad" önizlemesi; onaylayınca yüklenir, aynı türde varsa yeni sürüm olur.
23. Listede kişileri işaretle > "Belgeleri indir (.zip)": içinde `Birim/Ad Soyad (sicil)/Tür.pdf`. Günlükte "Belge görüntüleme" ve "Toplu belge indirme".
24. Belgeyi sil: SSMS `SELECT COUNT(*) FROM dbo.belge_surumleri WHERE belge_id = <silinen id>;` → 0.

## E. Bilgi talebi ve Outlook (8c, 11b)
25. Kişide "Ek bilgi talep et": talep kaydolur; klasik Outlook açıkken "Outlook'ta aç (ekli)" → taslak, alıcı/konu/metin dolu, Excel ekli; Gönder'e sen basarsın.
26. Outlook kapalı/yok: talep kayıtlı kalır, Excel + `.eml` iner, hata metni ekranda. Hata mesajını bana yaz.
27. Geçersiz alıcı (`abc`) uyarısı. Toplu talep (3 kişi) + Taslaklara kaydet: 3 taslak, hiçbiri gönderilmemiş.
28. Talebe yanıt (içe aktarma) ve gecikme rozeti.

## E11. Onay sekmesi, yüzen panel, kurum varsayılanı (Dilim 22)
Bkz. docs/test-dilim-22.md (10 madde).

## E10. Temalar (Dilim 21)
Bkz. docs/test-dilim-21.md (8 madde).

## E9. Düzen (Dilim 20)
Bkz. docs/test-dilim-20.md (7 madde). E2–E8 (Dilim 14c–19) 11.11.2026'da sınandı, listeden kaldırıldı.

## F. Taşıma ve pilot (Dilim 10, docs/TASIMA.md)
29. Eski `ozluk.db` kopyası al; sayıları not et (kişi, fotoğraflı, birim).
30. SSMS: `tools/sql/01_temizlik.sql`'i aç; en üstte `@yedek_alindi`, `@onay` ve (istenirse) `@kullanici_temizle = 1` değerlerini yönergedeki gibi yaz, çalıştır. Beklenen: "silme işlemi geri alındı" yoksa temizlendi; bu betik taşıma bittikten sonra bir daha çalıştırılmaz.
31. Uygulamada birim, özel alan, durum grubu, belge türü, şablon ve kuralları kur (Ayarlar).
32. İçe aktar > `ozluk.db` (tablo personeller): beklenen 191 kişi, 120 fotoğraflı, 71 fotoğrafsız. Bölüm adı birim adıyla birebir eşleşmeli.
33. SSMS: `tools/sql/02_dogrulama.sql` çalıştır; sayıları madde 29 ile karşılaştır; "çok küçük fotoğraf" ve "bozuk" listeleri boş olmalı.
34. Pilot: 3-5 kişi gerçek kullanır. Sorun çıkarsa eski uygulama ve `ozluk.db` geri dönüş yolu olarak durur.

## Yayın planı (Murat, 9.11.2026)
1. **Aşama 1 — Tek kişi (1 hafta):** Murat kendi verisini taşır (bölüm F) ve bir hafta gerçek kullanır; hatalar ve eksikler not edilir, geliştirmeler ve düzeltmeler bu süreçte yapılır.
2. **Aşama 2 — Birkaç kişi:** Aşama 1 temizse birkaç kullanıcı eklenir (Ayarlar › Kullanıcılar), kapsam ve rol ayarları gerçek koşulda denenir.
3. **Aşama 3 — Toplu yayın:** Aşama 2 temizse herkese açılır. Dilim 12 (kod sağlığı turu, en son dilim) bu aşamadan önce raporlama modunda çalıştırılır.
Geri dönüş her aşamada: eski uygulama ve `ozluk.db` olduğu gibi durur.

## 22b — Toplu belge penceresi
- Yönetici/İK: Belgeler → "Toplu belge işlemleri" aç. Beklenen: pencere eskisinden belirgin geniş, önizleme tablosundaki belgeler/sütunlar yatay kaydırmadan okunuyor. Dar ekranda pencere ekrana sığar.

## 23 — 13 düzeltme
bkz. docs/test-dilim-23.md (13 madde).

## 23d — Onay bekleyenler takılması
- Yönetici: Bilgi talepleri ve güncelleme › Onay bekleyenler. Beklenen: ekran akıcı; Ret gerekçesine yazılan metin silinmez; Onayla ve Reddet çalışır; yeni talep ≤8 sn içinde gelir (sekmeye yeniden girince).
