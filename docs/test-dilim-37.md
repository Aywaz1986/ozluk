# Dilim 37 sınama — Telefon rehberi: bölüm ağacı, ön ek devralma, tik
Yeni SQL yok.
1. **Yönetici:** Dışa aktar › Telefon rehberi › Tüm personel › Devam. Tablonun üstünde **Bölüm ön ekleri** ağacı açılır (birim seçici gibi: ▸/▾, düzey etiketi, kişi sayısı).
2. Direktörlüğün sağındaki kutuya `ASEL KYD` yaz. Altındaki müdürlüklerin kutularında "Devralınan: ASEL KYD" görünür; tablodaki **Rehberdeki ad** sütunu o birimlerin kişileri için `ASEL KYD ...` olur.
3. Alt bir müdürlüğe `ASEL PTKYM` yaz: o müdürlük ve altı `ASEL PTKYM`, diğerleri `ASEL KYD` kalır. Kutuyu boşaltınca yeniden üstten devralır.
4. Bir birimin solundaki tiki kaldır: kişi sayısı düşer, o birimin (ve altının) kişileri tabloda, denetimde ve çıktıda yoktur. Üst birimin tikini kaldırınca alt dallar da kalkar; yalnız bazı alt dallar işaretliyse üst kutu yarım görünür.
5. `.vcf`, Outlook ve Google CSV indir: tek dosya; her kartın `FN` satırı kendi biriminin (devralınan) ön ekiyle başlar; tiksiz birimler yok.
6. "Ada başa ekle" kutusuna `GENEL` yaz: ön eki hiç olmayan birimler `GENEL` alır.
7. Pencereyi kapat/aç: ön ekler ve tikler hazır gelir; başka yönetici de aynısını görür.
8. **Ayrılanları dahil et** (Seçenekler): varsayılan işaretsiz; ayrılmış personel tabloda, ağaç sayılarında ve çıktıda yoktur. İşaretleyince gelirler, kişi sayıları artar.
