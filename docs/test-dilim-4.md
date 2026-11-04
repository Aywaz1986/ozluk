# Dilim 4 sınama listesi (SQL Server gerekir) — SINANMADI

Normal açılış (parametresiz). Arayüz açılınca **SQL Server'a bağlan** ekranı gelir. Veri uydurma olmalı.
Önkoşul: Dilim 3 şeması kurulu, hesabınız `dbo.kullanicilar`'da kayıtlı.

| # | Ne yapın | Beklenen |
|---|---|---|
| 1 | Sunucu `toka03,50959`, veritabanı `SST_Ozluk`, Windows kimliği, (gerekirse sertifikaya güven) → Bağlan | Ekran kapanır, altta "● SQL Server · … · hesabınız · rol · salt okunur · N kayıt" |
| 2 | SSMS'ten birkaç uydurma personel ekleyin (docs/SQL.md veya test-dilim-3 örneği; sicil_no, adi_soyadi, org_id), uygulamada **Yenile** | Kayıt sayısı artar, liste/arama/filtre çalışır, kart açılır |
| 3 | Yenile'ye basmadan SSMS'ten bir kayıt daha ekleyin, ≤1 dk bekleyin | Durum çubuğundaki Yenile düğmesi turuncu olur |
| 4 | Kapsamı bir birime sınırlı kullanıcıyla (iş arkadaşı) bağlanın | Yalnızca o birim ve alt birimlerindeki kayıtlar görünür |
| 5 | Kayıtsız hesapla bağlanın | "Hesabınız … kayıtlı değil" hatası, ekran kapanmaz |
| 6 | Yanlış sunucu adı | Hata mesajı, tekrar denenebilir |
| 7 | Kayıt ekle/düzenle/sil düğmeleri | Kapalı/uyarı (salt okunur; yazma Dilim 5) |
| 8 | Fotoğraf alanı | Boş görünür (Dilim 7) — hata değil |
| 9 | Liste ve sayfa geçişi, 5000 kayıtta (varsa) açılış süresi | Liste 1 sn altında; ilk yükleme süresini not edin |
