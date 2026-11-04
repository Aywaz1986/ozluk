-- 002_guvenlik: kimlik, rol, kapsam (satır düzeyi güvenlik), sunucuda damgalanan log, sürüm denetimi.
-- Bağlantı izni AD grubundan (IT açar); rol ve kapsam burada, kullanıcı hesabına (ORIGINAL_LOGIN) bağlıdır.
-- SINANMADI: gerçek sunucuda docs/test-dilim-3.md ile sınanmalı.

CREATE TABLE dbo.kullanicilar (
    id              INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_kullanicilar PRIMARY KEY,
    hesap           NVARCHAR(256) NOT NULL CONSTRAINT UQ_kullanicilar_hesap UNIQUE,   -- ALAN\kullanici
    ad              NVARCHAR(200) NULL,
    rol             NVARCHAR(20)  NOT NULL CONSTRAINT CK_kullanicilar_rol CHECK (rol IN (N'yonetici', N'ik', N'goruntuleyici')),
    kapsam_org_id   INT NULL CONSTRAINT FK_kullanicilar_org REFERENCES dbo.organizasyon(id),  -- NULL = tüm kurum
    aktif           BIT NOT NULL CONSTRAINT DF_kullanicilar_aktif DEFAULT 1,
    olusturma       DATETIME2(0) NOT NULL CONSTRAINT DF_kullanicilar_t DEFAULT SYSDATETIME(),
    olusturan       SYSNAME NOT NULL CONSTRAINT DF_kullanicilar_o DEFAULT ORIGINAL_LOGIN()
);
GO

-- Şemayı kuran kişi ilk yönetici olur.
INSERT dbo.kullanicilar(hesap, ad, rol) VALUES (ORIGINAL_LOGIN(), NULL, N'yonetici');
GO

-- Log: işlemi yapan kişi sunucuda damgalanır; grup üzerinden bağlansa da kişinin kendi hesabı yazılır.
ALTER TABLE dbo.islem_log DROP CONSTRAINT DF_islem_log_k;
ALTER TABLE dbo.islem_log ADD CONSTRAINT DF_islem_log_k DEFAULT ORIGINAL_LOGIN() FOR kullanici;
ALTER TABLE dbo.personel_degisiklik DROP CONSTRAINT DF_pdeg_k;
ALTER TABLE dbo.personel_degisiklik ADD CONSTRAINT DF_pdeg_k DEFAULT ORIGINAL_LOGIN() FOR kullanici;
GO

-- Satır düzeyi güvenlik. @yaz=1: yazma yetkisi de aranır (yonetici/ik). Kayıtsız veya pasif kullanıcı hiçbir satır görmez.
CREATE FUNCTION dbo.fn_kapsam(@org_id INT, @yaz BIT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
WITH k AS (
    SELECT TOP (1) rol, kapsam_org_id FROM dbo.kullanicilar
    WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1
      AND (@yaz = 0 OR rol IN (N'yonetici', N'ik'))
),
alt AS (
    SELECT o.id FROM dbo.organizasyon o JOIN k ON o.id = k.kapsam_org_id
    UNION ALL
    SELECT c.id FROM dbo.organizasyon c JOIN alt ON c.ust_id = alt.id
)
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM k WHERE rol = N'yonetici' OR kapsam_org_id IS NULL)
   OR (@org_id IS NOT NULL AND EXISTS (SELECT 1 FROM alt WHERE alt.id = @org_id));
GO

CREATE SECURITY POLICY dbo.pol_personeller
    ADD FILTER PREDICATE dbo.fn_kapsam(org_id, 0) ON dbo.personeller,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER INSERT,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER UPDATE
    WITH (STATE = ON);
GO

-- Rol: AD grubunun veritabanı kullanıcısı bu role eklenir (docs/SQL.md). Tablolara doğrudan yazma yetkisi sonraki dilimlerde verilir.
IF DATABASE_PRINCIPAL_ID(N'ozluk_kullanici') IS NULL CREATE ROLE ozluk_kullanici;
GO
GRANT SELECT ON dbo.organizasyon     TO ozluk_kullanici;
GRANT SELECT ON dbo.personeller      TO ozluk_kullanici;
GRANT SELECT ON dbo.ayarlar          TO ozluk_kullanici;
GRANT SELECT ON dbo.alan_tanimlari   TO ozluk_kullanici;
GRANT INSERT ON dbo.islem_log        TO ozluk_kullanici;
GRANT INSERT ON dbo.personel_degisiklik TO ozluk_kullanici;
GO

-- Yönetim işlemleri yalnızca yordamlarla (sahiplik zinciri); tablo yetkisi yok.
CREATE PROCEDURE dbo.sp_ben AS
BEGIN
    SET NOCOUNT ON;
    SELECT ORIGINAL_LOGIN() AS hesap, k.ad, k.rol, k.kapsam_org_id, CAST(ISNULL(k.aktif, 0) AS bit) AS aktif,
           CAST(CASE WHEN k.id IS NULL THEN 0 ELSE 1 END AS bit) AS kayitli
    FROM (SELECT 1 AS x) d LEFT JOIN dbo.kullanicilar k ON k.hesap = ORIGINAL_LOGIN();
END;
GO
CREATE PROCEDURE dbo.sp_surum_bilgi AS
BEGIN
    SET NOCOUNT ON;
    SELECT (SELECT deger FROM dbo.uygulama_ayar WHERE anahtar = N'asgari_uygulama_surumu') AS asgari,
           (SELECT MAX(surum) FROM dbo.sema_surumleri) AS sema;
END;
GO
CREATE PROCEDURE dbo.sp_kullanici_liste AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici')
        THROW 50001, N'Bu işlem için yönetici yetkisi gerekir.', 1;
    SELECT id, hesap, ad, rol, kapsam_org_id, aktif, olusturma, olusturan FROM dbo.kullanicilar ORDER BY hesap;
END;
GO
CREATE PROCEDURE dbo.sp_kullanici_kaydet
    @hesap NVARCHAR(256), @ad NVARCHAR(200), @rol NVARCHAR(20), @kapsam_org_id INT, @aktif BIT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici')
        THROW 50001, N'Bu işlem için yönetici yetkisi gerekir.', 1;
    IF LEN(LTRIM(RTRIM(ISNULL(@hesap, N'')))) = 0 THROW 50002, N'Hesap boş olamaz.', 1;
    IF @rol NOT IN (N'yonetici', N'ik', N'goruntuleyici') THROW 50002, N'Geçersiz rol.', 1;
    IF @kapsam_org_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.organizasyon WHERE id = @kapsam_org_id)
        THROW 50002, N'Kapsam birimi bulunamadı.', 1;
    SET @hesap = LTRIM(RTRIM(@hesap));
    BEGIN TRAN;
    UPDATE dbo.kullanicilar SET ad = @ad, rol = @rol, kapsam_org_id = @kapsam_org_id, aktif = @aktif WHERE hesap = @hesap;
    IF @@ROWCOUNT = 0
        INSERT dbo.kullanicilar(hesap, ad, rol, kapsam_org_id, aktif) VALUES (@hesap, @ad, @rol, @kapsam_org_id, @aktif);
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WITH (UPDLOCK, HOLDLOCK) WHERE aktif = 1 AND rol = N'yonetici')
    BEGIN
        ROLLBACK;
        THROW 50002, N'En az bir etkin yönetici kalmalıdır.', 1;
    END;
    COMMIT;
END;
GO
CREATE PROCEDURE dbo.sp_asgari_surum_ayarla @surum NVARCHAR(20) AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici')
        THROW 50001, N'Bu işlem için yönetici yetkisi gerekir.', 1;
    UPDATE dbo.uygulama_ayar SET deger = @surum WHERE anahtar = N'asgari_uygulama_surumu';
END;
GO
GRANT EXECUTE ON dbo.sp_ben                 TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_surum_bilgi         TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_kullanici_liste     TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_kullanici_kaydet    TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_asgari_surum_ayarla TO ozluk_kullanici;
GO
