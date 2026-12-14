-- Dilim 40: silinen satın alma kayıtlarını listele ve geri al (yalnız yönetici). sınanmadı (CI sql-test uygular).
CREATE PROCEDURE dbo.sp_sat_silinenler
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Silinen kayıtları yalnızca yönetici görür.', 1;
    SELECT
      (SELECT id, sat_firma, sorumlu_personel, sat_tarihi, sat_tutari, para_birimi, sat_aciklamasi,
              CONVERT(NVARCHAR(30), silindi_zaman, 126) AS silindi_zaman, silen
       FROM dbo.satinalma WHERE silindi_zaman IS NOT NULL ORDER BY silindi_zaman DESC FOR JSON PATH) AS silinenler
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO

CREATE PROCEDURE dbo.sp_sat_geri_al @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Kayıt geri alma yalnızca yönetici içindir.', 1;
    BEGIN TRAN;
    UPDATE dbo.satinalma SET silindi_zaman = NULL, silen = NULL, updated_at = SYSUTCDATETIME() WHERE id = @id AND silindi_zaman IS NOT NULL;
    IF @@ROWCOUNT = 0 THROW 50002, N'Kayıt bulunamadı veya silinmiş değil.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id)
    SELECT N'Satın alma geri al', ISNULL(sat_firma, N'') + N' — ' + ISNULL(sorumlu_personel, N''), id FROM dbo.satinalma WHERE id = @id;
    COMMIT;
END;
GO

GRANT EXECUTE ON dbo.sp_sat_silinenler TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_sat_geri_al    TO ozluk_kullanici;
GO
