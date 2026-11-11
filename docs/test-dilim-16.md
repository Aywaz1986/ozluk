Ön koşul: Dilim 14d birleşmiş; şema 022'yi uygulama bağlanınca kendisi uygular. SQL sınanmadı; hata satırını aynen gönder.
1. **Sen:** Ayarlar › Belge kontrol listesi'nin altında "Mevcut belge adları" bölümü ve düğme var.
2. **Sen:** Düğmeye bas. **Beklenen:** "N belgenin dosya adı değişecek" + 8 örnek (eski → yeni); değişecek yoksa "Tüm belge adları zaten standart".
3. **Sen:** Vazgeç. **Beklenen:** hiçbir ad değişmez.
4. **Sen:** Tekrar bas › "Adları değiştir". **Beklenen:** "N belgenin adı güncellendi"; kartın Belgeler sekmesinde adlar "NN - Ad Soyad - Tür.uzantı" biçiminde; belgeler açılır (içerik aynı).
5. **Sen:** Bir kişinin değişiklik geçmişi. **Beklenen:** "Belge dosya adı: <tür>" satırları, eski → yeni, sebep "Standart ada çevrildi".
6. **Sen:** Aynı kişide aynı türden iki belge varsa adlar "… (2)" ile ayrışır.
7. **Sen:** Düğmeye yeniden bas. **Beklenen:** "Tüm belge adları zaten standart".
8. **Kapsamlı düzenleyici (İK) hesabı:** Düğme çalışır; yalnız kendi kapsamındaki kişilerin belgeleri değişir (kapsam dışı olanlar sunucuda atlanır, hata vermez).
9. **Fotoğraf:** Bir kişiye 2000×2000 gibi büyük bir fotoğraf yükle, kırp, Tamam. **Beklenen:** kartta ve albümde net görünür (önceki 300×400'e göre belirgin keskin); büyük boyutta dosya ~200-500 KB.
