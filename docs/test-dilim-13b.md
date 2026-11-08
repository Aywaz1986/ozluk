# Dilim 13b sınama listesi (SQL sınanmadı)
1. Şema 016 uygulanır. SSMS: `SELECT COL_LENGTH('dbo.belgeler','surum'), OBJECT_ID('dbo.belge_surumleri');` ikisi de dolu olmalı.
2. Bir belgede "Yeni sürüm" ile dosya seç. Beklenen: satırda "Sürüm 2" etiketi, "Geçmiş" düğmesi çıkar.
3. Dört kez yeni sürüm yükle. Beklenen: Geçmiş'te yalnız güncel + 2 eski sürüm (3 sürüm) görünür.
4. Geçmiş'ten eski sürümü Aç / İndir (yönetici ve İK). Görüntüleyici rolünde düğmeler yok.
5. Günlük ekranında "Belge yeni sürüm" ve eski sürüm "Belge görüntüleme" kayıtları, kişinin değişiklik geçmişinde "Belge yeni sürüm" satırı görünür.
6. Süreli türde yeni sürüm: geçerlilik tarihi sorulur.
7. Belge silinince eski sürümleri de silinir (SSMS: `SELECT COUNT(*) FROM dbo.belge_surumleri WHERE belge_id=<silinen id>` = 0).
