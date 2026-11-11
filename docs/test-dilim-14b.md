Ön koşul: 14a çalışıyor (personel hesabıyla giriş). Şema 018'i uygulama bağlanınca kendisi uygular. SQL sınanmadı; hata satırını aynen gönder.
1. **Sen (yönetici) › Ayarlar › Özel alanlar › Standart alanlar tablosunda "Personel hakkı" sütunu:** Cep telefonu (GSM) ve E-posta'yı "Onaylı düzenlenir" yap, Kaydet. **Beklenen:** kaydolur; hassas alanlar (TC, adres…) varsayılan Gizli görünür.
2. **Deneme personel hesabı:** Uygulamayı aç. **Beklenen:** kartta gizli alanlar yok; "Bilgilerimi güncelle" düğmesi var.
3. **Aynı hesap:** Güncelle › hiçbir şey değiştirmeden Gönder. **Beklenen:** "Değişiklik yapmadınız."
4. **Aynı hesap:** GSM'yi değiştir › Gönder. **Beklenen:** "yöneticiye iletildi"; kartta ⏳ onay bekliyor şeridi, eski değer üstü çizili, yeni değer kalın.
5. **Aynı hesap:** GSM'yi tekrar başka değere değiştirip gönder. **Beklenen:** yalnızca son talep geçerli (eskisi yerine geçer).
6. **Sen (yönetici):** Sol menüde "Onay bekleyenler (1)" görünür. Aç, satırda Onayla. **Beklenen:** personelin kartında GSM yeni değer; kayıt geçmişinde "Personel talebi #… (hesap)"; satır listeden düşer. Personel hesabında şerit kalkar.
7. **Sen:** Başka bir talepte Reddet (gerekçe yaz). **Beklenen:** personel kartında "… güncellemeniz kabul edilmedi: <gerekçe>"; eski değer yerinde.
8. **Çakışma:** Personel talep göndersin; sen aynı kişinin GSM'sini kartından değiştir; Onay bekleyenler'i aç. **Beklenen:** satırda "çakışma" etiketi, düğme "Yine de onayla".
9. **Düzenleyici (İK) hesabı:** Önce Onay bekleyenler menüde yok. Ayarlar › Kullanıcılar'da bu kullanıcıya "Personel değişikliklerini onaylama" ver. **Beklenen:** menü çıkar; yalnızca kendi birimindeki kişilerin talepleri görünür.
10. **SSMS, personel hesabıyla:** `EXEC dbo.sp_degisiklik_gonder N'[{"alan":"tc_kimlik_no","deger":"1"}]'` **Beklenen:** "Bu alanı değiştirme hakkınız yok." (hak verilmediği için). Aynısı `kullanici_adi` için "Bu alan değiştirilemez."
