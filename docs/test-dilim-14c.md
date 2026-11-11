Ön koşul: Dilim 15 (şema 019) birleşmiş; şema 020'yi uygulama bağlanınca kendisi uygular. SQL sınanmadı; hata satırını aynen gönder.
1. **Sen (yönetici) › Ayarlar › Özel alanlar › Standart alanlar tablosunda "Personel hakkı" sütunu:** Cep telefonu için "Onaysız düzenlenir", E-posta için "Onaylı düzenlenir" seç, Kaydet. **Beklenen:** kaydolur, listede iki seçenek de görünür.
2. **Deneme personel hesabı:** Aç › Bilgilerimi güncelle. **Beklenen:** Cep telefonu yanında "(hemen işlenir)" notu.
3. **Aynı hesap:** yalnız Cep telefonunu değiştir › Gönder. **Beklenen:** "Bilgileriniz güncellendi."; kartta yeni numara; onay bekliyor şeridi yok.
4. **Sen:** o kişinin kartı › Değişiklik geçmişi. **Beklenen:** "Güncelleme · Cep telefonu · eski → yeni · Personel kendi kartında (onaysız hak)", kullanıcı = personel hesabı.
5. **Personel:** Cep telefonu + E-posta birlikte değiştir. **Beklenen:** "1 bilgi işlendi, 1 bilgi yöneticiye iletildi."; telefon güncel, e-posta onay bekliyor.
6. **Sen:** Onay bekleyenler'de yalnızca E-posta görünür (telefon yok).
7. **SSMS, personel hesabıyla (doğrudan yazma denemesi):** `UPDATE dbo.personeller SET gsm_no = N'1' WHERE id = <kendi id>;` **Beklenen:** hata (satır düzeyi güvenlik engeller) ya da 0 satır; değer değişmez.
8. **SSMS, personel hesabıyla:** `SELECT * FROM dbo.yazma_anahtar;` **Beklenen:** izin hatası.
9. **SSMS, personel hesabıyla:** `EXEC dbo.sp_degisiklik_gonder N'[{"alan":"tc_kimlik_no","deger":"1"}]'` (hakkı kilitli/gizli olan alan). **Beklenen:** "Bu alanı değiştirme hakkınız yok."
10. **SSMS:** `EXEC dbo.sp_degisiklik_gonder N'[{"alan":"kullanici_adi","deger":"x"}]'` **Beklenen:** "Bu alan değiştirilemez."
