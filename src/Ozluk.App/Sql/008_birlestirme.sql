-- 008_birlestirme: mükerrer kayıt birleştirmede belgeleri bir kayıttan diğerine taşır (belgeler tablosuna doğrudan izin yok).
-- Yalnızca yönetici; her iki kayıt da çağıranın kapsamında olmalı. SINANMADI: docs/test-dilim-8b.md ile sınanmalı.

CREATE PROCEDURE dbo.sp_belge_tasi @kaynak INT, @hedef INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici')
        THROW 50001, N'Kayıt birleştirmeyi yalnızca yönetici yapabilir.', 1;
    IF @kaynak = @hedef THROW 50002, N'Kaynak ve hedef kayıt aynı olamaz.', 1;
    DECLARE @sk NVARCHAR(100), @ak NVARCHAR(300), @sh NVARCHAR(100), @ah NVARCHAR(300), @n INT;
    SELECT @sk = sicil_no, @ak = adi_soyadi FROM dbo.personeller WHERE id = @kaynak;
    SELECT @sh = sicil_no, @ah = adi_soyadi FROM dbo.personeller WHERE id = @hedef;
    IF @ak IS NULL OR @ah IS NULL THROW 50002, N'Kayıt bulunamadı veya kapsamınız dışında.', 1;
    IF (SELECT COUNT(*) FROM dbo.belgeler WHERE personel_id IN (@kaynak, @hedef)) > 25
        THROW 50002, N'Birleşik kayıtta 25''ten fazla belge olurdu; önce bazı belgeleri silin.', 1;
    BEGIN TRAN;
    UPDATE dbo.belgeler SET personel_id = @hedef WHERE personel_id = @kaynak;
    SET @n = @@ROWCOUNT;
    IF @n > 0
    BEGIN
        INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, yeni_deger)
        VALUES (@hedef, @sh, @ah, N'birleştirme', N'Belgeler taşındı', CONCAT(@n, N' belge (', @sk, N' ', @ak, N' kaydından)'));
        INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id)
        VALUES (N'Birleştirme', CONCAT(@n, N' belge ', @sk, N' → ', @sh, N' kaydına taşındı'), @hedef);
    END;
    COMMIT;
    SELECT @n AS tasinan;
END;
GO

GRANT EXECUTE ON dbo.sp_belge_tasi TO ozluk_kullanici;
GO
