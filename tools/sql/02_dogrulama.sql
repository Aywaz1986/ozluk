/* Özlük — taşıma sonrası doğrulama (yalnızca okur, hiçbir şey değiştirmez).            SINANMADI
   KULLANIM: SSMS'te hepsini seçip F5. Sonuçları eski uygulamadaki sayılarla karşılaştırın (docs/TASIMA.md).
   Not: Satır düzeyi güvenlik nedeniyle sonuç, hesabınızın kapsamına göredir; tüm kurum yöneticisi hesabıyla çalıştırın. */
USE SST_Ozluk;
SET NOCOUNT ON;

SELECT N'Personel sayısı' AS kontrol, CAST(COUNT(*) AS DECIMAL(18,1)) AS deger FROM dbo.personeller
UNION ALL SELECT N'Fotoğrafı olan kişi', COUNT(*) FROM dbo.personeller WHERE foto IS NOT NULL
UNION ALL SELECT N'Fotoğrafı OLMAYAN kişi', COUNT(*) FROM dbo.personeller WHERE foto IS NULL
UNION ALL SELECT N'Toplam fotoğraf boyutu (MB)', CAST(ISNULL(SUM(DATALENGTH(foto)), 0) / 1048576.0 AS DECIMAL(18,1)) FROM dbo.personeller
UNION ALL SELECT N'Çok küçük fotoğraf (<2 KB, bozuk olabilir)', COUNT(*) FROM dbo.personeller WHERE foto IS NOT NULL AND DATALENGTH(foto) < 2048
UNION ALL SELECT N'Birimi boş kişi', COUNT(*) FROM dbo.personeller WHERE org_id IS NULL
UNION ALL SELECT N'Adı soyadı boş', COUNT(*) FROM dbo.personeller WHERE LTRIM(RTRIM(ISNULL(adi_soyadi, N''))) = N''
UNION ALL SELECT N'TC kimlik boş', COUNT(*) FROM dbo.personeller WHERE tc_kimlik_no IS NULL OR tc_kimlik_no = N''
UNION ALL SELECT N'Birim sayısı', COUNT(*) FROM dbo.organizasyon
UNION ALL SELECT N'Belge sayısı', COUNT(*) FROM dbo.belgeler
UNION ALL SELECT N'Etkin kullanıcı', COUNT(*) FROM dbo.kullanicilar WHERE aktif = 1;

-- Birim bazında kişi ve fotoğraf sayısı (eski uygulamadaki dökümle karşılaştırın)
SELECT ISNULL(o.ad, N'(birimsiz)') AS birim, COUNT(*) AS kisi, SUM(CASE WHEN p.foto IS NULL THEN 0 ELSE 1 END) AS fotolu
FROM dbo.personeller p LEFT JOIN dbo.organizasyon o ON o.id = p.org_id
GROUP BY o.ad ORDER BY kisi DESC;

-- Fotoğrafı olmayan kişilerin ilk 30'u (beklenmedik eksik var mı?)
SELECT TOP (30) sicil_no, adi_soyadi FROM dbo.personeller WHERE foto IS NULL ORDER BY id;

-- Bozuk görünen fotoğraflar: JPEG (FFD8) ya da PNG (89504E47) ile başlamayanlar
SELECT TOP (30) sicil_no, adi_soyadi, DATALENGTH(foto) AS bayt, CONVERT(VARCHAR(8), SUBSTRING(foto, 1, 4), 2) AS ilk_bayt
FROM dbo.personeller
WHERE foto IS NOT NULL AND SUBSTRING(foto, 1, 2) <> 0xFFD8 AND SUBSTRING(foto, 1, 4) <> 0x89504E47
ORDER BY id;
