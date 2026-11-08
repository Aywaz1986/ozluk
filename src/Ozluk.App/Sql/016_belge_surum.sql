-- 016_belge_surum: belge sürüm geçmişi (güncel + son 2 eski = en çok 3 sürüm). Eski içerik belge_surumleri'nde; kullanıcının tabloya doğrudan izni yoktur.
IF COL_LENGTH('dbo.belgeler','surum') IS NULL ALTER TABLE dbo.belgeler ADD surum INT NOT NULL CONSTRAINT DF_belgeler_surum DEFAULT 1;
GO
CREATE TABLE dbo.belge_surumleri (
    id        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_belge_surumleri PRIMARY KEY,
    belge_id  INT NOT NULL CONSTRAINT FK_belge_surumleri_belge REFERENCES dbo.belgeler(id) ON DELETE CASCADE,
    surum     INT NOT NULL,
    dosya_adi NVARCHAR(300) NULL,
    mime      NVARCHAR(100) NULL,
    boyut     INT NULL,
    asil_boyut INT NULL,
    tarih     NVARCHAR(40) NULL,
    yukleyen  NVARCHAR(200) NULL,
    gecerlilik NVARCHAR(10) NULL,
    veri      VARBINARY(MAX) NULL
);
GO
CREATE INDEX IX_belge_surumleri_belge ON dbo.belge_surumleri(belge_id);
GO
ALTER PROCEDURE dbo.sp_belge_meta @son INT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1) THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) b.id, b.personel_id, b.tur, b.baslik, b.dosya_adi, b.mime, b.boyut, b.asil_boyut, b.tarih, b.yukleyen, b.gecerlilik, b.surum
    FROM dbo.belgeler b
    WHERE b.id > @son AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = b.personel_id)
    ORDER BY b.id;
END;
GO

-- Yeni sürüm: mevcut içerik arşive alınır, belge yeni içerikle güncellenir; en yeni 2 eski sürüm kalır
CREATE PROCEDURE dbo.sp_belge_surum_ekle @id INT, @dosya_adi NVARCHAR(300), @mime NVARCHAR(100), @asil_boyut INT, @veri VARBINARY(MAX), @gecerlilik NVARCHAR(10) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @sicil NVARCHAR(100), @ad NVARCHAR(300), @sv INT, @tarih NVARCHAR(40) = CONVERT(NVARCHAR(16), SYSDATETIME(), 120);
    SELECT @pid = b.personel_id, @tur = b.tur, @baslik = b.baslik, @sv = b.surum, @sicil = p.sicil_no, @ad = p.adi_soyadi
    FROM dbo.belgeler b JOIN dbo.personeller p ON p.id = b.personel_id CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE b.id = @id;
    IF @pid IS NULL THROW 50001, N'Bu belgeye yeni sürüm ekleme yetkiniz yok.', 1;
    IF @veri IS NULL OR DATALENGTH(@veri) = 0 OR DATALENGTH(@veri) > 6291456 THROW 50002, N'Belge boş veya çok büyük (en çok 6 MB).', 1;
    IF @mime NOT IN (N'application/pdf', N'image/jpeg', N'image/png', N'image/webp') THROW 50002, N'Yalnızca PDF, JPG, PNG, WEBP.', 1;
    IF @gecerlilik IS NOT NULL AND TRY_CONVERT(DATE, @gecerlilik, 23) IS NULL THROW 50002, N'Geçerlilik tarihi geçersiz (YYYY-AA-GG).', 1;
    BEGIN TRAN;
    INSERT dbo.belge_surumleri(belge_id, surum, dosya_adi, mime, boyut, asil_boyut, tarih, yukleyen, gecerlilik, veri)
    SELECT id, surum, dosya_adi, mime, boyut, asil_boyut, tarih, yukleyen, gecerlilik, veri FROM dbo.belgeler WHERE id = @id;
    UPDATE dbo.belgeler SET dosya_adi = @dosya_adi, mime = @mime, boyut = DATALENGTH(@veri), asil_boyut = @asil_boyut, tarih = @tarih,
        yukleyen = ORIGINAL_LOGIN(), gecerlilik = @gecerlilik, veri = @veri, surum = @sv + 1 WHERE id = @id;
    DELETE FROM dbo.belge_surumleri WHERE belge_id = @id AND id NOT IN (SELECT TOP (2) id FROM dbo.belge_surumleri WHERE belge_id = @id ORDER BY surum DESC);
    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, yeni_deger)
    VALUES (@pid, @sicil, @ad, N'belge', N'Belge yeni sürüm: ' + @tur, CONCAT(@baslik, N' (sürüm ', @sv + 1, N', ', @dosya_adi, N')'));
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge yeni sürüm', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik, N' (sürüm ', @sv + 1, N')'), @pid);
    COMMIT;
    SELECT @sv + 1 AS surum, @tarih AS tarih, ORIGINAL_LOGIN() AS yukleyen, CAST(DATALENGTH(@veri) AS INT) AS boyut;
END;
GO

-- Eski sürümlerin üst bilgisi (içeriksiz); okuma kapsamındaki kişiler görür
CREATE PROCEDURE dbo.sp_belge_surumler @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.belgeler b JOIN dbo.personeller p ON p.id = b.personel_id CROSS APPLY dbo.fn_kapsam(p.org_id, 0) k WHERE b.id = @id)
        THROW 50001, N'Belge bulunamadı veya kapsamınız dışında.', 1;
    SELECT s.id, s.surum, s.dosya_adi, s.mime, s.boyut, s.tarih, s.yukleyen, s.gecerlilik FROM dbo.belge_surumleri s WHERE s.belge_id = @id ORDER BY s.surum DESC;
END;
GO

-- Eski sürümün içeriği: yalnızca yönetici ve İK; görüntüleme günlüğe yazılır
CREATE PROCEDURE dbo.sp_belge_surum_veri @sid INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol IN (N'yonetici', N'ik'))
        THROW 50001, N'Belge içeriğini görme yetkiniz yok.', 1;
    DECLARE @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @sv INT, @sicil NVARCHAR(100), @ad NVARCHAR(300);
    SELECT @pid = b.personel_id, @tur = b.tur, @baslik = b.baslik, @sv = s.surum, @sicil = p.sicil_no, @ad = p.adi_soyadi
    FROM dbo.belge_surumleri s JOIN dbo.belgeler b ON b.id = s.belge_id JOIN dbo.personeller p ON p.id = b.personel_id
    CROSS APPLY dbo.fn_kapsam(p.org_id, 0) k WHERE s.id = @sid;
    IF @pid IS NULL THROW 50002, N'Sürüm bulunamadı veya kapsamınız dışında.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge görüntüleme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik, N' (eski sürüm ', @sv, N')'), @pid);
    SELECT veri, mime, dosya_adi, @baslik AS baslik FROM dbo.belge_surumleri WHERE id = @sid;
END;
GO
GRANT EXECUTE ON dbo.sp_belge_surum_ekle  TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_surumler    TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_surum_veri  TO ozluk_kullanici;
GO
