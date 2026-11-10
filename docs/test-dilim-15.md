Ön koşul: şema 019'u uygulama bağlanınca kendisi uygular. SQL sınanmadı; hata satırını aynen gönder.
1. **Sen:** Personel listesi filtre çubuğu. **Beklenen:** sırayla Bölüm, Unvan, Durum, Masraf yeri; Kayıt durumu yok. Unvan seçince liste süzülür, kayıtlı filtre adında "Unvan: …".
2. **Sen:** Ayarlar › Acil kapatma › mesajı bırak › "Uygulamayı şimdi kapat". **Beklenen:** "Uygulama kapatıldı"; sen etkilenmezsin, üstte kırmızı şerit.
3. **İkinci kullanıcı (açık oturum):** en geç 20 sn içinde "Uygulama kullanıma kapalı" ekranı + mesaj. **Beklenen:** veri görünmez; uygulama yeniden açılınca aynı ekran.
4. **Sen:** Acil kapatma › "Kapatmayı kaldır". **Beklenen:** ikinci kullanıcı "Yeniden dene" ile girer.
5. **SSMS:** `EXEC dbo.sp_ben` (yönetici ve diğer hesapla, kapatmadayken). **Beklenen:** yönetici kapali=0, diğeri kapali=1.
6. **Ayrılan:** personel hesabı olan birine ayrılış tarihi gir; o hesapla uygulamayı aç. **Beklenen:** erişim yok ekranı. Tarihi sil, yeniden aç → kartı görür.
7. **Sen:** Ayrılan biri Durum grubu sayılarında, organizasyon şeması sayısında ve Genel analizde yok; Durum › Ayrılan filtresinde görünür.
8. **Yazı:** Ayarlar › Yazı › Kapsamlar; Kullanıcılar ve yetkiler ile Organizasyon şeması pencereleri ilgili kapsam boyutuyla açılır.
9. **Başlık:** sol üst "Personel Özlük Bilgi Yönetimi", daha büyük; logo 52 px.
10. **Yazı tipleri:** Ayarlar › Yazı › bilgisayar yazı tiplerini yükle; izin sorulmaz, liste gelir. Eski Engelle kaydı varsa `%LOCALAPPDATA%\OzlukDemo\WebView2` klasörünü (uygulama kapalıyken) sil.
