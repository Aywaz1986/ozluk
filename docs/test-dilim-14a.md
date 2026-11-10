Ön koşul: yeni exe + şema 017 (uygulama bağlanınca betiği kendisi uygular). İki hesap gerekir: yönetici (sen) ve eşleşecek bir personel hesabı. Bu SQL sınanmadı; sorun olursa hata satırını gönder.
1. **Sen (yönetici):** Bir personelin kartında Kullanıcı adı alanına deneme hesabının adını yaz (`ALAN\ad` ya da yalnızca `ad`). **Beklenen:** kayıt kaydolur.
2. **Deneme hesabı (kayıtlı kullanıcı değil):** Uygulamayı aç. **Beklenen:** liste/arama/menü yok; "Merhaba <ad>" ekranı ve kişinin kendi kartı salt okunur açılır. Sol altta Rol: Personel.
3. **Aynı hesap:** Karttaki hiçbir alan değiştirilemez; hassas alanlar maskelidir; başka kişi görünmez.
4. **Sen (yönetici) › Ayarlar › Kullanıcılar:** **Beklenen:** personel hesabı listede görünmez (otomatik kayıt gizli).
5. **Sen:** İki kişiye aynı kullanıcı adını yaz; deneme hesabıyla yeniden bağlan. **Beklenen:** "Erişim yetkiniz yok" (belirsiz eşleşme).
6. **Sen:** Yöneticinin tanımladığı bir hesapla bağlan (kendin). **Beklenen:** rolün değişmez; kullanıcı adı eşleşse bile personel rolüne dönmez.
7. **Deneme hesabı (SSMS ile doğrudan):** `SELECT COUNT(*) FROM dbo.personeller` **Beklenen:** 1. `UPDATE dbo.personeller SET e_mail=N'x'` **Beklenen:** hata (yazma engelli).
