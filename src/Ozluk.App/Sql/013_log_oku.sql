-- 013_log_oku: sunucudaki işlem günlüğünü okuma (günlük ekranı ve denetim raporu için). SINANMADI.
-- Yetki: etkin 'log'. Tüm kurum kapsamlı kullanıcı (veya yönetici) tüm satırları görür; kapsamlı kullanıcı yalnızca
-- görebildiği personele bağlı (ilgili_kayit_id) satırları görür, kişiye bağlı olmayan genel satırlar ona gösterilmez.
CREATE PROCEDURE dbo.sp_log_liste @bas NVARCHAR(10), @bit NVARCHAR(10), @son BIGINT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'log')) THROW 50001, N'İşlem günlüğünü görme yetkiniz yok.', 1;
    DECLARE @b DATE = TRY_CONVERT(DATE, @bas, 23), @e DATE = TRY_CONVERT(DATE, @bit, 23);
    IF @b IS NULL OR @e IS NULL OR @b > @e THROW 50002, N'Geçersiz tarih aralığı.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 10000 SET @adet = 5000;
    DECLARE @tumu BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1
                                           AND (rol = N'yonetici' OR kapsam_org_id IS NULL)) THEN 1 ELSE 0 END;
    SELECT TOP (@adet) l.id, CONVERT(VARCHAR(19), l.tarih_saat, 120) AS tarih_saat, l.islem_turu, l.aciklama, l.ilgili_kayit_id, l.kullanici
    FROM dbo.islem_log l
    WHERE l.id > @son AND l.tarih_saat >= @b AND l.tarih_saat < DATEADD(DAY, 1, CAST(@e AS DATETIME2(0)))
      AND (@tumu = 1 OR (l.ilgili_kayit_id IS NOT NULL AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = l.ilgili_kayit_id)))
    ORDER BY l.id;
END;
GO
GRANT EXECUTE ON dbo.sp_log_liste TO ozluk_kullanici;
GO
