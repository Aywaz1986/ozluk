Ön koşul: Dilim 14c birleşmiş (şema 021'i uygulama bağlanınca kendisi uygular). SQL sınanmadı; hata satırını aynen gönder.
1. **Sen › Ayarlar › Özel alanlar › en alttaki "Dosya yükleme":** "Fotoğraf" ve "Belge: Diploma"yı işaretle, Kaydet. **Beklenen:** kaydolur.
2. **Deneme personel hesabı:** Kart. **Beklenen:** altta "Fotoğraf ve belgeler" bölümü; Fotoğraf ve Belge: Diploma satırları, "Dosya seç" düğmeleri.
3. **Aynı hesap:** Fotoğraf için 1 MB'lık JPG seç. **Beklenen:** "Dosyanız yöneticiye iletildi"; satırda ⏳ onay bekliyor + dosya adı.
4. **Aynı hesap:** 3 MB'lık resmi fotoğraf olarak seç. **Beklenen:** "Fotoğraf en çok 2 MB olabilir".
5. **Aynı hesap:** Diploma için PDF seç. **Beklenen:** bekliyor durumu.
6. **Sen:** Onay bekleyenler. **Beklenen:** iki satır ("Fotoğraf", "Belge: Diploma"), "Önizle" ile dosya açılır.
7. **Sen:** Fotoğrafı Onayla. **Beklenen:** kişinin kartında yeni fotoğraf; kayıt geçmişinde "Personel fotoğraf talebi #…". Personelde satır "onaylandı".
8. **Sen:** Diplomayı Reddet (gerekçe yaz). **Beklenen:** personelde "kabul edilmedi" + gerekçe; belge eklenmedi.
9. **Sen:** Diploma talebi tekrar gönderilip onaylanırsa belgeler sekmesinde Diploma eklenir; aynı türde zaten belge varsa yeni sürüm olur.
10. **SSMS, personel hesabıyla:** `EXEC dbo.sp_dosya_talep_gonder N'belge:Sözleşme', N'a.pdf', N'application/pdf', 0x25504446;` (hakkı olmayan tür). **Beklenen:** "Bu belge türünü yükleme hakkınız yok." `SELECT * FROM dbo.talep_dosyalari;` **Beklenen:** izin hatası.
11. **SSMS (kontrol):** karar verilmiş taleplerde `talep_dosyalari` satırı yok (sen yönetici hesabıyla `SELECT COUNT(*) FROM dbo.talep_dosyalari` ya da sa ile bak). **Beklenen:** yalnız bekleyen taleplerin dosyası var.
