# Eski veriyi taşıma (Dilim 10) — SINANMADI

Sunucuda kullanıcılar dışında her şey temizlenir (kişi, fotoğraf, birim, özel alan, ortak ayar, günlük); alanlar, birimler ve ayarlar eski veri dosyasıyla birlikte içe aktarılır.

Kapsam: eski `ozluk.db` (SQLite) içindeki **personel listesi ve fotoğraflar**. Belge yok. Yöntem: uygulamanın **İçe aktar** sihirbazı, SQLite dosyasını doğrudan seçerek. Excel'e çevirmeye gerek yok.

## Sıra (organizasyon şeması ve ayarlar sıfırdan kurulur)
1. **Eski dosyayı yedekle.** `ozluk.db`'nin bir kopyasını güvenli bir yere al (asıl dosyaya dokunma). Eski uygulamadaki sayıları not et: toplam kişi, fotoğraflı kişi, birim (bölüm) sayıları.
2. **SQL Server yedeği al.** SSMS: veritabanına sağ tık → Tasks → Back Up… → Disk → OK.
3. **Her şeyi temizle:** `tools/sql/01_temizlik.sql`. Deneme kullanıcılarını da kaldırmak için `@kullanici_temizle = 1` yap (yalnız kendi hesabın kalır). `@yedek_alindi = EVET`, `@onay = EVET-SIL`, F5.
4. **Uygulamayı aç ve sıfırdan kur** (yönetici): Ayarlar → Organizasyon (birimleri kur), Özel alanlar, Durum grupları, Belge türleri, Bilgi talebi şablonu, Kurallar. Kullanıcıları Ayarlar → Kullanıcılar ve güvenlik ekranından ekle.
5. **Personeli aktar:** İçe aktar → `ozluk.db` (tablo: personeller). "Bölüm" sütunu, şemadaki birim adıyla **birebir** eşleşirse kişi birime bağlanır; eşleşmeyenler "Şemada yok, bağlanmayacak" olur (bölüm metni kalır, sonra toplu düzenlenebilir). Önizlemede "N / 191 kayıt şemaya bağlanacak" sayısına bak; düşükse birim adlarını düzelt ve sihirbazı yeniden aç (henüz yazılmadı).
6. **Doğrula:** `tools/sql/02_dogrulama.sql`. Sayıları 1. adımdaki notlarla karşılaştır. "Çok küçük fotoğraf" ve "bozuk görünen" listeleri boş olmalı.
7. **Pilot:** 3–5 kişi bir hafta gerçek kullanır. Sorun çıkarsa `ozluk.db` geri dönüş yoludur.

## Geri dönüş
- Aktarım yanlışsa: adım 3'ü çalıştırıp yeniden aktar (yedek varsa ondan geri yükle).
- Pilot başarısızsa: eski uygulama ve `ozluk.db` olduğu gibi duruyor.

## Dikkat
- Sicil numarası benzersiz olmalı (sunucuda zorunlu). TC kimlik de benzersiz (boşlar hariç). Eski veride aynı sicil/TC iki kişide varsa 200'lük grubun tamamı reddedilir ve hata mesajı hangi kaydı gösterir; sihirbazın mükerrer denetimi önce uyarır.
- Fotoğraflar `personeller.foto` sütununa yazılır. Eski dosyada fotoğraflar çok büyükse (kişi başı birkaç MB) önce küçültme ayarını kullan.
- `01_temizlik.sql` taşıma bittikten sonra bir daha çalıştırılmaz.

## Pilot sonrası canlıya geçiş: sunucuyu sıfırla (karar 9.11.2026)
Aşama 1 (1 hafta, Murat tek başına) bitince pilot veritabanı **atılır**; canlı veri temiz kurulumla yeniden yüklenir:
1. Pilot hatalarının hepsi düzeltilmiş ve yeni exe sınanmış olmalı (Dilim 12 sonrası tam fonksiyon testi).
2. Önlem: pilot veritabanının yedeği alınır (silinmeden önce; gerekirse karşılaştırma için).
3. `SST_Ozluk` temizlenir/yeniden oluşturulur, şema betikleri (001…) baştan çalıştırılır, kullanıcılar (`dbo.kullanicilar`) yeniden tanımlanır.
4. Asıl veri yeniden taşınır (ozluk.db içe aktarma, `01_temizlik.sql` / `02_dogrulama.sql`), belge ve fotoğraflar yeniden yüklenir.
5. Aşama 2 (birkaç kişi) ve Aşama 3 (toplu yayın) bu temiz veritabanı üzerinde sürer.
