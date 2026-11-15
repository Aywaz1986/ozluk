# Dilim 27 sınama listesi
1. **Düzenleyici/yönetici:** Veri sağlığı penceresinde "Liste kontrolü…" düğmesi görünür; yetkisiz kullanıcıda uyarı verir.
2. **Liste yapıştır:** şirket listesini (Sicil, Ad Soyad, Bölüm) yapıştır. Satır sayısı ve ilk satır önizlemesi doğru; sütun seçicileri başlıklardan doğru tahmin edilmiş olmalı (Ad ve Soyad ayrıysa "Soyad" sütununu seç).
3. **Dosya yükle:** aynı liste xlsx ve csv olarak yüklenince sonuç aynı olmalı (başı sıfırlı sicil, "1234.0" gibi Excel sicilleri dahil).
4. **Karşılaştır:** "Özlük'te yok" listesi gerçekten sistemde olmayanları göstermeli; sicili farklı yazılmış ama adı aynı olanlar "Benzer kayıt var"da görünmeli.
4b. **Geçici sicil:** Özlük'te geçici sicille (örn. 10001) kayıtlı, şirket listesinde gerçek sicille bulunan kişi "Geçici sicil" başlığında çıkmalı. "Sicili güncelle" sonrası kişi kartında sicil gerçek değerle görünmeli, kişi kimliği/belgeleri/fotoğrafı yerinde kalmalı, değişiklik geçmişinde "Sicil no" satırı olmalı. Eşik kutusunu kendi geçici aralığına göre ayarla (varsayılan 10000 ve üstü). Gerçek sicilin başka kayıtta olduğu durumda güncelleme reddedilmeli.
5. **Hızlı kayıt:** satırdaki düğme sicil, ad, soyadı dolu pencere açar; e-posta girip kaydet. Satır ✔ olur, sayaç düşer, kişi listede "bilgi bekleniyor" ile görünür, Outlook taslağı iner.
6. **Listede yok:** kısmi (tek bölümlük) listede sınır kutusu açıkken yalnız o bölümün personeli çıkar; kapatınca tüm aktif personel.
7. **Ad farklı / Birim farklı / Ayrılmış görünüyor / Sicilsiz / Yinelenen** başlıkları beklenen kayıtları göstermeli.
8. **Excel indir:** her başlık ayrı sayfa; işlem günlüğünde "Liste kontrolü" kayıtları.
9. Gerçek şirket listesinin sütun düzeni ve bölüm adlarıyla ilk deneme: bölüm adı eşleşmesi (birim farklı / sınırlama) yalnız metin içerme mantığıyla yapılır, farklı adlandırmada yanlış uyarı verebilir. SINANMADI (gerçek veriyle).
