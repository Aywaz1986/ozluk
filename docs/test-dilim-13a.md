# Dilim 13a sınama listesi (SQL sınanmadı)
1. Şema yükseltme: yönetici sürümü açar, şema 015 uygulanır (SSMS: `SELECT COL_LENGTH('dbo.belgeler','gecerlilik')` boş olmamalı).
2. Ayarlar › Belge kontrol listesi: tür ekle, açıklama yaz, ↑↓ ile sırayı değiştir, Zorunlu/Süreli/Aktif işaretle. Beklenen: kaydolur, yeniden açınca korunur.
3. Pasif tür: belge ekleme listesinde görünmez; o türle yüklenmiş eski belge listede durur.
4. Süreli tür seç: Geçerlilik alanı çıkar; tarihsiz yüklemede uyarı. Geçmiş tarih = Süresi doldu, 30 gün içi = Yakında dolar, sonrası = Geçerli.
5. Görünürlük › Belgeler = yalnızca HASC: HASC dışı kişide zorunlu/eksik rozeti çıkmaz.
6. Başka bilgisayarda belge listesi yenilenince geçerlilik tarihi de görünür.
