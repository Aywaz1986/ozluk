# Dilim 40 sınama — Silinenler / geri al, sabit başlık
Önkoşul: `OzlukDemo.exe --sqltest` › Bağlan › **Şema kurulumu** (028 uygulanır; yoksa "Could not find stored procedure" hatası çıkar). SQL sınanmadı.
1. **Yönetici:** Satın Almalar › bir kaydı sil. **Silinenler**'e bas: kayıt firma/sorumlu/tutar, silinme zamanı ve silen kişiyle listelenir.
2. **Yönetici:** **Geri al** › onay: kayıt listeye döner (eski düzenleme geçmişiyle). İşlem günlüğünde "Satın alma geri al" satırı olur.
3. **Yönetici:** Silinmiş kayıt yokken Silinenler "Silinmiş kayıt yok" der.
4. **İK:** Silinenler düğmesi görünmez.
5. **Yönetici veya İK:** Liste uzunken tablo kendi içinde kayar, sütun başlıkları üstte sabit kalır; üstteki özet kartları ve düğmeler sayfayı kaydırınca gider.
6. Kılavuz (`docs/Kullanma-Kilavuzu.docx`) 12A bölümünde yeni ekran görüntüleri ve 12A.4 vardır.
