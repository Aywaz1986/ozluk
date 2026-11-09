# Dilim 13 — Özlük dosyası ve belge yönetimi (13a–13f kodlandı, sınama bekliyor)

Kaynak: kullanıcının gereksinim dokümanı (7.11.2026). Bu dosya kararları ve dilim planını tutar.

## Kararlar (kullanıcı onayladı, 7.11.2026)
- **Zamanlama:** Dilim 9b–11 sınamaları bittikten sonra yapılır. **Eski veri taşıması (Dilim 10 adım 3–11) bu modül bitmeden başlamaz**, çünkü belge türleri ve kuralları taşıma öncesi hazır olmalı. Sıra: sınamalar → Dilim 13 → taşıma ve pilot; **Dilim 12 (kod sağlığı) her zaman EN SON dilimdir**: yazılacak başka dilim kalmadan başlamaz, sonra tam fonksiyon testi ve canlı.
- **Sürüm geçmişi:** son 3 sürüm tutulur; daha eskisi otomatik silinir (bilgi kaydı günlükte kalır).
- **Toplu yükleme eşleştirmesi:** önce **ad-soyad**, bulunamazsa/belirsizse sicil no ile; yeni personelde sicil olmayabilir. Eşleşmeyen veya birden fazla adayı olan dosyalar önizlemede elle seçtirilir; kullanıcı onaylamadan yükleme yapılmaz.
- **Kapsam:** belge sistemi tüm personelde yok; **durum grubuyla sınırlı kişilerde** uygulanır (ilk grup: eski HTML çalışmasındaki **HASC** durum grubu; kapsamdaki gruplar Ayarlar'da seçilir/değiştirilir). Kapsam dışı kişide zorunlu/eksik rozeti, doluluk çubuğu ve eksik uyarısı gösterilmez. Belge sayısı bu yüzden sınırlı beklenir.

## Gereksinimler (özet)
1. Dinamik belge türü: ad, açıklama, sıra, zorunlu (E/H), süreli (geçerlilik tarihi var/yok), aktif/pasif. 15+ tür. Liste biçimi: `N - Ad Soyad - Tür`.
2. Toplu yükleme: sürükle-bırak, dosya adından personel+tür eşleştirme; bir belgeyi seçili birçok personele atama.
3. Toplu indirme: personelin tüm belgeleri .zip; seçili personel/tür için `/Birim/Personel/Tür.pdf` hiyerarşisi.
4. Denetim izi: zaman damgası (YYYY-MM-DD HH:mm:ss), işlemi yapan (ID ve ad), sürüm geçmişi.
5. Arayüz: kart tabanlı; rozetler (yeşil yüklendi/geçerli, kırmızı eksik zorunlu, sarı süresi dolan/yaklaşan), PDF ve JPG/PNG önizleme (lightbox), doluluk çubuğu (%80 — 12/15), sürükle-bırak alanları.

## Dilimler
| Dilim | İçerik | SQL |
|---|---|---|
| 13a | Dinamik belge türleri (sıra, zorunlu, süreli, aktif), durum grubu kapsamı ayarı, geçerlilik tarihi alanı | evet |
| 13b | Sürüm geçmişi (son 3), denetim izi (sunucu yazar), geçmiş görüntüleme | evet |
| 13c | Kart arayüzü: rozetler, doluluk çubuğu, önizleme, sürükle-bırak | hayır |
| 13d | Toplu yükleme (ad-soyad öncelikli eşleştirme, önizleme/onay) ve zip indirme (`bulkout` + `reveal` yetkisi) | küçük |

## Açık tasarım notları
- "Onay bekliyor" için onay akışı kurulmaz; sarı = süresi dolan veya 30 gün içinde dolacak belge (günler ayarlanabilir).
- Zip kayıtları bilgisayarda oluşturulur; belge içeriği yalnızca `reveal` yetkisiyle okunur; ilerleme göstergesi olur.
- Uygulanmış betikler değiştirilmez; her şema değişikliği yeni numaralı betik (015+) olur.

## Durum
- 13a: kodlandı (şema 015). Kapsam ayrı bir ayar değil, Ayarlar › Özel alanlar › Kişi kartı sekmeleri: görünürlük › Belgeler kuralıdır. Tasarım taslağı kullanıcı tarafından onaylandı (8.11.2026): kart personel kartının Belgeler sekmesinde durur.
- 13b: sürüm geçmişi (şema 016, son 3 sürüm). 13c: kart arayüzü. 13d: toplu yükleme ve zip indirme. 13e: tür numarası ve standart dosya adı `NN - Ad Soyad - Tür`. 13f: resimler özgün saklanır (en çok 6 MB). Sınama: docs/TEST-TOPLU.md.
