# Dilim 23 sınama listesi (SQL 025 sunucuda sınanmadı)
1. **Sen:** Ayarlar › Belge ayarları › "Mevcut belge adlarını varsayılana çevir". **Beklenen:** collation hatası yok; adlar standartlaşır. (SSMS: `SELECT TOP 1 * FROM dbo.sema_surumleri ORDER BY 1 DESC` → 25)
2. **Sen:** Bilgi talebi gönderirken Outlook/mailto ve .eml yolunu dene. **Beklenen:** onay/izin kutusu çıkmaz; .eml İndirilenler'e iner ve kendiliğinden açılır; mailto varsayılan e-posta uygulamasını açar.
3. **Sen:** Sol alttaki bağlantı panelini kenar/köşelerinden çek. **Beklenen:** genişlik ve yükseklik değişir, yeniden açınca kalır.
4. **Yönetici:** Panelde 📌 (▁ düğmesi kalktı). **Beklenen:** panel kilitlenir (taşınmaz/boyutlanmaz), konum tüm kullanıcılar için açılış konumu olur. İğneyi kaldır: kilit açılır, kurum konumu silinir.
5. **Başka kullanıcı:** Uygulamayı aç. **Beklenen:** panel yöneticinin iğnelediği yerde ve kilitli; 📌 ile kilidi açıp kendi yerine taşıyabilir.
6. **Sen:** Ayarlar › Görünüm › Tema. **Beklenen:** tek "Kurum varsayılanı yap…" düğmesi; düğmeler tek satırda eşit genişlikte.
7. **Sen:** Belgeler › Toplu belge işlemleri. **Beklenen:** pencere önceki sürümden %10 daha geniş.
8. **Sen:** Personel kartında "Ek bilgiler" sekmesi (ek alan atanmış kişide/ayarda). **Beklenen:** sekme görünür.
9. **Sen:** Sol menü. **Beklenen:** %10 daha geniş.
10. **Sen:** Genel analiz › Dikkat edilecekler rozetine tıkla. **Beklenen:** açılan liste kayıt sayısı rozetle birebir aynı.
11. **Sen:** Özlük kartı. **Beklenen:** %25 daha geniş; alanlar 3 sütunlu düzenli ızgara; yalnız ev adresi/acil durum/kronik rahatsızlık gibi uzun metin kutuları tam genişlik; alan başlıkları ve sekme adları kalın.
12. **Sen:** Ayarlar › Görünüm › yakınlaştırma. **Beklenen:** %85 ve %95 seçenekleri var; kutuya 50–200 yaz + Uygula çalışır, dışı uyarı verir.
13. **Yönetici:** Fotoğrafı olmayan bir kişiye jpg "Vesikalık" belgesi yükle. **Beklenen:** Genel analizde "Profil fotoğrafı yok ama vesikalık var" kartı; tıkla → önizleme → "İşaretlilere ata" → fotoğraf atanır, kart kalkar. Veri sağlığında "vesikalik" maddesi aynı kişiyi listeler.
14. **Yönetici:** Ayarlar › Organizasyon ve sayaç › "Sayılmayan birimleri Genel analiz ve Veri sağlığına dahil et" kutusunu işaretle, Kaydet. **Beklenen:** Personel sayacı değişmez; "Analiz kapsamı" satırındaki kapsamda sayısı artar; Genel analiz ve Veri sağlığı sayılmayan birimlerdeki kişileri de içerir. Kutuyu kaldırınca bu kişiler ikisinden de çıkar. Ayrılanlar Veri sağlığında hiç taranmaz (taranan sayı yalnızca aktifler).
15. **Sen:** Bağlantı panelini – ile daralt. **Beklenen:** sürüm numarasının yanında ↻ düğmesi; basınca sunucudan yeniler (açıkken görünmez, orada "Yenile" düğmesi var).
16. **Sen:** Veri sağlığını aç. **Beklenen:** pencere ekran genişliğinin yaklaşık %90'ı.

## 23n
17. **Sen:** Bağlantı panelinin başlığına bak. **Beklenen:** ▢ düğmesi yok; ↻ (daralmışken), 📌 ve +/– var; +/– ile açılıp daralır.
18. **Sen:** Personel listesi › Sütunlar menüsünü aç, art arda 3 sütunu işaretle/kaldır. **Beklenen:** menü açık kalır, liste her seferinde güncellenir; menü dışında boş bir yere tıklayınca kapanır; "Varsayılan sütunlar" da çalışır.
