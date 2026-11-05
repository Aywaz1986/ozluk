# Dilim 5 sınama listesi (SQL Server gerekir) — SINANMADI

Önce `--sqltest` ile bağlanıp **Şemayı kur / yükselt** (003_yazma uygulanır). Sonra normal açılış. Uydurma veri kullanın.
İki kişi gerekir: yönetici (siz) ve düzenleyici (iş arkadaşınızı `ik` rolüyle kaydedin; test ekranında rol alanına `ik`).

| # | Kim | Ne yapın | Beklenen |
|---|---|---|---|
| 1 | yönetici | Yeni personel sihirbazı ile kayıt ekleyin (fotoğraf zorunlu, küçük bir resim) | "Personel eklendi"; durum çubuğunda sayı +1; SSMS'te `dbo.personeller` ve `dbo.personel_degisiklik` (ekleme) satırı |
| 2 | yönetici | Aynı sicil numarasıyla tekrar ekleyin | "Kayıt hatası: ... zaten var" (kayıt oluşmaz) |
| 3 | yönetici | Kayıt kartında Düzenle → unvanı değiştir → Kaydet | "Kaydedildi (1 değişiklik)"; SSMS'te `personel_degisiklik` içinde eski/yeni değer, `kullanici` sütunu sizin hesabınız |
| 4 | her ikisi | Aynı kaydı iki bilgisayarda açın; önce A düzenleyip kaydetsin; sonra B (Yenile'ye basmadan) farklı alanı düzenleyip kaydetsin | B'de "başka biri tarafından değiştirilmiş" uyarısı, B'nin değişikliği geri alınır ve güncel veri yüklenir |
| 5 | yönetici | Listeden 3-5 kişiyi seçip Toplu düzenle (örn. bölüm) | "N / N kayıt güncellendi"; SSMS'te her kayıt için geçmiş satırı |
| 6 | yönetici | Kayıt silin (Sil) | "Kayıt silindi"; SSMS'te kayıt yok, `personel_degisiklik`'te "silme" satırı (eski değerler JSON) |
| 7 | düzenleyici | Kayıt ekleyin / düzenleyin | Çalışır; Sil düğmesi görünmez |
| 8 | görüntüleyici (üçüncü hesap) | Düzenle düğmesi | Görünmez; SSMS'ten o hesapla `UPDATE` denerseniz sunucu reddeder (RLS) |
| 9 | kapsamlı kullanıcı (ik) | Kapsam dışı birime kayıt ekleme / org_id boş kayıt | "yetkiniz yok veya kapsamınızın dışında" |
| 10 | yönetici | Kaydet'e bastıktan hemen sonra uygulamayı kapatmayın; durum çubuğunda "kaydediliyor…" kaybolduktan sonra Yenile | Değişiklikler kalıcı |
| 11 | yönetici | Kayıt kartında Değişiklik geçmişi sekmesi | Sunucudaki geçmiş (kimin, ne zaman) görünür; uygulamayı kapatıp açınca da durur |
| 12 | herkes | Belge ekleme, bilgi talebi, birleştirme, mükerrer işaretleme | "sunucu modunda henüz kullanılamıyor" uyarısı (Dilim 7-9) |
