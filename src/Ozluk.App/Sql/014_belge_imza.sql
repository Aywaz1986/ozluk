-- 014_belge_imza: otomatik yenileme parmak izine belge değişimi eklenir. SINANMADI.
-- Kullanıcının görebildiği personele ait belgelerin sayısı ve üstveri sağlaması döner (içerik okunmaz).
CREATE PROCEDURE dbo.sp_belge_imza
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1) THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    SELECT COUNT(*) AS sayi,
           ISNULL(CHECKSUM_AGG(CHECKSUM(b.id, b.personel_id, b.tur, b.baslik, b.dosya_adi, b.boyut)), 0) AS hash
    FROM dbo.belgeler b
    WHERE EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = b.personel_id);
END;
GO
GRANT EXECUTE ON dbo.sp_belge_imza TO ozluk_kullanici;
GO
