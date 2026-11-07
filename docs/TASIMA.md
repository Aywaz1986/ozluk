# Eski veriyi taşıma (Dilim 10) — SINANMADI

Sunucuda kullanıcılar dışında her şey temizlenir (kişi, fotoğraf, birim, özel alan, ortak ayar, günlük); alanlar, birimler ve ayarlar eski veri dosyasıyla birlikte içe aktarılır.

Kapsam: eski `ozluk.db` (SQLite) içindeki **personel listesi ve fotoğraflar**. Belge yok. Yöntem: uygulamanın **İçe aktar** sihirbazı, SQLite dosyasını doğrudan seçerek. Excel'e çevirmeye gerek yok.

## Sıra
1. **Eski dosyayı yedekle.** `ozluk.db`'nin bir kopyasını güvenli bir yere al (asıl dosyaya dokunma). Eski uygulamadaki sayıları not et: toplam kişi, fotoğraflı kişi, birim (bölüm) sayısı, birim bazında kişi sayıları.
2. **SQL Server yedeği al** (test verisini silmeden önce). SSMS: veritabanına sağ tık → Tasks → Back Up… → Disk → OK. Yedek izni yoksa DBA'dan iste.
3. **Test verisini temizle:** `tools/sql/01_temizlik.sql` (SSMS'te aç, `@yedek_alindi = EVET` ve `@onay = EVET-SIL` yaz, F5). Önce yalnızca mevcut durum çıkar, değerleri yazmadan silmez.
4. **Küçük deneme:** eski dosyanın kopyasından 10–20 kişiyle dene (Excel/SQLite'ı sihirbazda "Şemada olmayan yolları şemaya ekle" ile). Kişi kartında ve Albüm'de fotoğraflar görünüyor mu bak. Sonra adım 3'ü tekrar çalıştır (deneme verisini temizlemek için).
5. **Tam aktarım:** `ozluk.db` dosyasını İçe aktar → SQLite → önizlemeyi kontrol et (sicil ve ad eşlemesi, fotoğraf algılandı mı) → aktar. 200'er kayıtlık gruplarla yazılır; fotoğraf çoksa uzun sürer, pencereyi kapatma.
6. **Doğrula:** `tools/sql/02_dogrulama.sql`. Sayıları 1. adımdaki notlarla karşılaştır (kişi, fotoğraflı kişi, birim bazında dağılım). "Çok küçük fotoğraf" ve "bozuk görünen" listeleri boş olmalı.
7. **Kullanıcıları yeniden etkinleştir:** Kapsamlı kullanıcılar temizlikte pasife alındı. Kullanıcılar ekranında kapsamı yeni birimlerden seç, etkinleştir.
8. **Pilot:** 3–5 kişi bir hafta gerçek kullanır. Sorun çıkarsa `ozluk.db` geri dönüş yoludur.

## Geri dönüş
- Aktarım yanlışsa: adım 3'ü çalıştırıp yeniden aktar (yedek varsa ondan geri yükle).
- Pilot başarısızsa: eski uygulama ve `ozluk.db` olduğu gibi duruyor.

## Dikkat
- Sicil numarası benzersiz olmalı (sunucuda zorunlu). TC kimlik de benzersiz (boşlar hariç). Eski veride aynı sicil/TC iki kişide varsa 200'lük grubun tamamı reddedilir ve hata mesajı hangi kaydı gösterir; sihirbazın mükerrer denetimi önce uyarır.
- Fotoğraflar `personeller.foto` sütununa yazılır. Eski dosyada fotoğraflar çok büyükse (kişi başı birkaç MB) önce küçültme ayarını kullan.
- `01_temizlik.sql` taşıma bittikten sonra bir daha çalıştırılmaz.
