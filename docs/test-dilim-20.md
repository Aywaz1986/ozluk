1. **Sen:** Ayarlar › Organizasyon › Tanımsız bölümler. **Beklenen:** "Personel" başlığı ve sayılar sığıyor, ortalı; düğme "Şemaya Bağla" ve yazısı kesilmiyor.
2. **Sen:** Bir bölüm değeri için düğüm seçip "Şemaya Bağla". **Beklenen:** eskisi gibi atanır.
3. **Sen:** Uygulamayı aç; şema 024 kendiliğinden uygulanır. SSMS: `SELECT surum FROM dbo.sema_surumleri ORDER BY surum DESC;` **Beklenen:** ilk satır 24.
4. **Sen:** Kullanıcılar ve yetkiler. **Beklenen:** her satırda "Düzenle" yanında "Kaldır" düğmesi var.
5. **Sen:** Denemek için emirerdogan satırında "Kaldır" > onayla. **Beklenen:** satır listeden gider. SSMS: `SELECT hesap, rol, aktif FROM dbo.kullanicilar;` satırda yok. Kendi satırında: "kendi hesabınızı kaldıramazsınız" uyarısı. Tek yönetici kalmışsa onu kaldırınca: "en az bir yönetici kalmalıdır".
6. **Emirerdogan:** Uygulamayı yeniden aç. **Beklenen:** personel listesinde kullanıcı adı varsa yalnız kendi kartını görür (Personel yetkisi); yoksa yetkisiz hesap kapısı.
7. **Sen:** Personel listesi. **Beklenen:** tüm sütun başlıkları ve satır değerleri ortalı.
