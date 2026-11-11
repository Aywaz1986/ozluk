-- Kullanıcılar ve yetkiler listesinden kaydı kaldırır (dbo.kullanicilar satırı + özel yetkileri, ON DELETE CASCADE).
-- Yalnızca tüm kurum kapsamlı yönetici; kendi hesabını ve personel kayıtlarını kaldıramaz; son yönetici kalmalı.
-- Kişi personel listesinde kullanıcı adıyla eşleşiyorsa bir sonraki bağlanışında sp_personel_eslestir "personel" rolünü yeniden açar.
CREATE OR ALTER PROCEDURE dbo.sp_kullanici_kaldir @hesap NVARCHAR(256)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Kullanıcı yönetimi için tüm kurum kapsamlı yönetici yetkisi gerekir.', 1;
    IF @hesap IS NULL OR LTRIM(RTRIM(@hesap)) = N'' THROW 50002, N'Hesap boş olamaz.', 1;
    IF @hesap = ORIGINAL_LOGIN() THROW 50002, N'Kendi hesabınızı bu ekrandan kaldıramazsınız (kendinizi kilitlememek için).', 1;
    BEGIN TRAN;
    DELETE FROM dbo.kullanicilar WHERE hesap = @hesap AND rol <> N'personel';
    DECLARE @n INT = @@ROWCOUNT;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WITH (UPDLOCK, HOLDLOCK) WHERE aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
    BEGIN
        ROLLBACK;
        THROW 50002, N'En az bir etkin, tüm kurum kapsamlı yönetici kalmalıdır.', 1;
    END
    IF @n > 0 INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Kullanıcı kaldırma', @hesap);
    COMMIT;
    SELECT @n AS sayi;
END
GO
GRANT EXECUTE ON dbo.sp_kullanici_kaldir TO ozluk_kullanici;
GO
