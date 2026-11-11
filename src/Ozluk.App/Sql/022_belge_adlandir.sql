-- 022_belge_adlandir (Dilim 16): mevcut belgelerin dosya adlarını standart ada çevirme (toplu).
-- @ops = [{"id":12,"ad":"01 - Ad Soyad - Diploma.pdf"}, ...] (en çok 500). Yalnızca dosya adı değişir; içerik, tür, sürümler ve başlık aynı kalır.
-- Yetki: düzenleme (edit) + kişinin yazma kapsamı. Her değişiklik kişinin değişiklik geçmişine yazılır.
-- SINANMADI: gerçek sunucuda docs/test-dilim-16.md ile sınanmalı.

CREATE PROCEDURE dbo.sp_belge_adlandir @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'edit')) THROW 50001, N'Belge adı değiştirme yetkiniz yok.', 1;
    CREATE TABLE #o (id INT NOT NULL PRIMARY KEY, ad NVARCHAR(300) NOT NULL);
    INSERT #o(id, ad) SELECT id, LTRIM(RTRIM(ad)) FROM OPENJSON(@ops) WITH (id INT '$.id', ad NVARCHAR(300) '$.ad') WHERE id IS NOT NULL;
    IF NOT EXISTS (SELECT 1 FROM #o) THROW 50002, N'Değişiklik yok.', 1;
    IF (SELECT COUNT(*) FROM #o) > 500 THROW 50002, N'Tek seferde en çok 500 belge.', 1;
    IF EXISTS (SELECT 1 FROM #o WHERE LEN(ad) = 0 OR LEN(ad) > 200 OR ad LIKE N'%[\/:*?"<>|]%') THROW 50002, N'Geçersiz dosya adı.', 1;
    BEGIN TRAN;
    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, eski_deger, yeni_deger, sebep, kullanici)
    SELECT b.personel_id, p.sicil_no, p.adi_soyadi, N'belge', N'Belge dosya adı: ' + ISNULL(b.tur, N''), b.dosya_adi, o.ad, N'Standart ada çevrildi', ORIGINAL_LOGIN()
    FROM #o o JOIN dbo.belgeler b ON b.id = o.id JOIN dbo.personeller p ON p.id = b.personel_id
    CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k
    WHERE ISNULL(b.dosya_adi, N'') <> o.ad;
    UPDATE b SET dosya_adi = o.ad
    FROM dbo.belgeler b JOIN #o o ON o.id = b.id JOIN dbo.personeller p ON p.id = b.personel_id
    CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k
    WHERE ISNULL(b.dosya_adi, N'') <> o.ad;
    DECLARE @n INT = @@ROWCOUNT;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Belge adlandırma', ORIGINAL_LOGIN() + N': ' + CAST(@n AS NVARCHAR(10)) + N' belgenin dosya adı standartlaştırıldı');
    COMMIT;
    SELECT @n AS degisen;
END;
GO
GRANT EXECUTE ON dbo.sp_belge_adlandir TO ozluk_kullanici;
GO
