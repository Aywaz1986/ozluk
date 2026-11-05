-- 004_ayarlar: ortak ayarlar (kurallar, durum grupları, belge listesi...) ve kişiye özel tercihler.
-- Ortak ayarı yalnızca yönetici yazar; kişisel ayar yalnızca kendi hesabına yazılır. Tablolara doğrudan izin verilmez, yordamla.
-- SINANMADI: gerçek sunucuda docs/test-dilim-6a.md ile sınanmalı.

CREATE TABLE dbo.kullanici_ayar (
    hesap   NVARCHAR(256) NOT NULL,
    anahtar NVARCHAR(100) NOT NULL,
    deger   NVARCHAR(MAX) NULL,
    CONSTRAINT PK_kullanici_ayar PRIMARY KEY (hesap, anahtar)
);
GO

CREATE PROCEDURE dbo.sp_ayar_liste AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1)
        THROW 50001, N'Bu uygulamada kayıtlı etkin kullanıcı değilsiniz.', 1;
    SELECT anahtar, deger, CAST(0 AS bit) AS kisisel FROM dbo.ayarlar
    UNION ALL
    SELECT anahtar, deger, CAST(1 AS bit) FROM dbo.kullanici_ayar WHERE hesap = ORIGINAL_LOGIN();
END;
GO

CREATE PROCEDURE dbo.sp_ayar_yaz @anahtar NVARCHAR(100), @deger NVARCHAR(MAX), @kisisel BIT AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF LEN(ISNULL(@anahtar, N'')) = 0 THROW 50002, N'Ayar anahtarı boş olamaz.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1)
        THROW 50001, N'Bu uygulamada kayıtlı etkin kullanıcı değilsiniz.', 1;
    IF @kisisel = 1
    BEGIN
        IF @deger IS NULL DELETE dbo.kullanici_ayar WHERE hesap = ORIGINAL_LOGIN() AND anahtar = @anahtar;
        ELSE IF EXISTS (SELECT 1 FROM dbo.kullanici_ayar WHERE hesap = ORIGINAL_LOGIN() AND anahtar = @anahtar)
            UPDATE dbo.kullanici_ayar SET deger = @deger WHERE hesap = ORIGINAL_LOGIN() AND anahtar = @anahtar;
        ELSE INSERT dbo.kullanici_ayar(hesap, anahtar, deger) VALUES (ORIGINAL_LOGIN(), @anahtar, @deger);
        RETURN;
    END;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici')
        THROW 50001, N'Ortak ayarı yalnızca yönetici değiştirebilir.', 1;
    BEGIN TRAN;
    IF @deger IS NULL DELETE dbo.ayarlar WHERE anahtar = @anahtar;
    ELSE IF EXISTS (SELECT 1 FROM dbo.ayarlar WITH (UPDLOCK, HOLDLOCK) WHERE anahtar = @anahtar)
        UPDATE dbo.ayarlar SET deger = @deger WHERE anahtar = @anahtar;
    ELSE INSERT dbo.ayarlar(anahtar, deger) VALUES (@anahtar, @deger);
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Ayar değişikliği', @anahtar);
    COMMIT;
END;
GO

GRANT EXECUTE ON dbo.sp_ayar_liste TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_ayar_yaz   TO ozluk_kullanici;
GO
