-- 015_belge_gecerlilik: belgeye isteğe bağlı geçerlilik tarihi (süreli belge türleri için, YYYY-AA-GG).
IF COL_LENGTH('dbo.belgeler','gecerlilik') IS NULL ALTER TABLE dbo.belgeler ADD gecerlilik NVARCHAR(10) NULL;
GO
ALTER PROCEDURE dbo.sp_belge_meta @son INT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1) THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) b.id, b.personel_id, b.tur, b.baslik, b.dosya_adi, b.mime, b.boyut, b.asil_boyut, b.tarih, b.yukleyen, b.gecerlilik
    FROM dbo.belgeler b
    WHERE b.id > @son AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = b.personel_id)
    ORDER BY b.id;
END;
GO
ALTER PROCEDURE dbo.sp_belge_ekle @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @dosya_adi NVARCHAR(300), @mime NVARCHAR(100),
    @asil_boyut INT, @veri VARBINARY(MAX), @gecerlilik NVARCHAR(10) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @sicil NVARCHAR(100), @ad NVARCHAR(300), @id INT, @tarih NVARCHAR(40) = CONVERT(NVARCHAR(16), SYSDATETIME(), 120);
    SELECT @sicil = p.sicil_no, @ad = p.adi_soyadi FROM dbo.personeller p CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE p.id = @pid;
    IF @ad IS NULL THROW 50001, N'Bu kayda belge ekleme yetkiniz yok.', 1;
    IF @veri IS NULL OR DATALENGTH(@veri) = 0 OR DATALENGTH(@veri) > 6291456 THROW 50002, N'Belge boş veya çok büyük (en çok 6 MB).', 1;
    IF @mime NOT IN (N'application/pdf', N'image/jpeg', N'image/png', N'image/webp') THROW 50002, N'Yalnızca PDF, JPG, PNG, WEBP.', 1;
    IF (SELECT COUNT(*) FROM dbo.belgeler WHERE personel_id = @pid) >= 25 THROW 50002, N'Bir kayda en çok 25 belge eklenebilir.', 1;
    IF @gecerlilik IS NOT NULL AND TRY_CONVERT(DATE, @gecerlilik, 23) IS NULL THROW 50002, N'Geçerlilik tarihi geçersiz (YYYY-AA-GG).', 1;
    BEGIN TRAN;
    INSERT dbo.belgeler(personel_id, tur, baslik, dosya_adi, mime, boyut, asil_boyut, tarih, yukleyen, gecerlilik, veri)
    VALUES (@pid, @tur, @baslik, @dosya_adi, @mime, DATALENGTH(@veri), @asil_boyut, @tarih, ORIGINAL_LOGIN(), @gecerlilik, @veri);
    SET @id = SCOPE_IDENTITY();
    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, yeni_deger)
    VALUES (@pid, @sicil, @ad, N'belge', N'Belge eklendi: ' + @tur, CONCAT(@baslik, N' (', @dosya_adi, N')'));
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge ekleme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik), @pid);
    COMMIT;
    SELECT @id AS id, @tarih AS tarih, ORIGINAL_LOGIN() AS yukleyen, CAST(DATALENGTH(@veri) AS INT) AS boyut;
END;
GO
