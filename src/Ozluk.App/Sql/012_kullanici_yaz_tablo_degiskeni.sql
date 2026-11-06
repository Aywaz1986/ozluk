-- 012: sp_kullanici_yaz harmanlama çakışması (Latin1_General_CI_AS / Turkish_CI_AS) için kesin çözüm: geçici tablo yerine tablo değişkeni
-- (veritabanı harmanlamasını kullanır) ve karşılaştırmalarda açık COLLATE DATABASE_DEFAULT. SINANMADI.

-- @ops JSON dizi (en çok 200): {hesap, ad, rol, kapsam_org_id, aktif, yetkiler:[{kod,izin}]}  hesap varsa güncellenir, yoksa eklenir.
-- yetkiler verilirse kişinin tüm özel yetkileri bununla değiştirilir (boş dizi = hepsi rol varsayılanına döner); verilmezse dokunulmaz.
CREATE OR ALTER PROCEDURE dbo.sp_kullanici_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Kullanıcı yönetimi için tüm kurum kapsamlı yönetici yetkisi gerekir.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz işlem listesi.', 1;

    DECLARE @u TABLE (n INT NOT NULL PRIMARY KEY, hesap NVARCHAR(256) COLLATE DATABASE_DEFAULT NOT NULL, ad NVARCHAR(200) COLLATE DATABASE_DEFAULT, rol NVARCHAR(20) COLLATE DATABASE_DEFAULT, kapsam INT, aktif BIT NOT NULL, yetkiler NVARCHAR(MAX) COLLATE DATABASE_DEFAULT);
    INSERT @u(n, hesap, ad, rol, kapsam, aktif, yetkiler)
    SELECT CAST(j.[key] AS INT), LTRIM(RTRIM(ISNULL(x.hesap, N''))), NULLIF(LTRIM(RTRIM(x.ad)), N''), x.rol, x.kapsam, ISNULL(x.aktif, 1), x.yetkiler
    FROM OPENJSON(@ops) j
    CROSS APPLY OPENJSON(j.value) WITH (hesap NVARCHAR(256) '$.hesap', ad NVARCHAR(200) '$.ad', rol NVARCHAR(20) '$.rol',
        kapsam INT '$.kapsam_org_id', aktif BIT '$.aktif', yetkiler NVARCHAR(MAX) '$.yetkiler' AS JSON) x;

    IF NOT EXISTS (SELECT 1 FROM @u) THROW 50002, N'İşlem listesi boş.', 1;
    IF (SELECT COUNT(*) FROM @u) > 200 THROW 50002, N'Tek seferde en çok 200 kullanıcı.', 1;
    IF EXISTS (SELECT 1 FROM @u WHERE hesap = N'' OR LEN(hesap) > 256) THROW 50002, N'Hesap boş olamaz.', 1;
    IF EXISTS (SELECT 1 FROM @u GROUP BY hesap HAVING COUNT(*) > 1) THROW 50002, N'Aynı hesap listede birden fazla.', 1;
    IF EXISTS (SELECT 1 FROM @u WHERE rol IS NULL OR rol NOT IN (N'yonetici', N'ik', N'goruntuleyici')) THROW 50002, N'Geçersiz rol.', 1;
    IF EXISTS (SELECT 1 FROM @u u WHERE u.kapsam IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.organizasyon o WHERE o.id = u.kapsam)) THROW 50002, N'Kapsam birimi bulunamadı.', 1;
    IF EXISTS (SELECT 1 FROM @u WHERE yetkiler IS NOT NULL AND ISJSON(yetkiler) <> 1) THROW 50002, N'Geçersiz yetki listesi.', 1;
    IF EXISTS (SELECT 1 FROM @u u CROSS APPLY OPENJSON(u.yetkiler) WITH (kod NVARCHAR(30) '$.kod', izin BIT '$.izin') o
               WHERE u.yetkiler IS NOT NULL AND (o.kod IS NULL OR o.izin IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.yetki_kod c WHERE c.kod = o.kod COLLATE DATABASE_DEFAULT)))
        THROW 50002, N'Bilinmeyen yetki kodu.', 1;
    IF EXISTS (SELECT 1 FROM @u WHERE hesap = ORIGINAL_LOGIN())
        THROW 50002, N'Kendi hesabınızı bu ekrandan değiştiremezsiniz (kendinizi kilitlememek için).', 1;

    BEGIN TRAN;
    UPDATE k SET ad = u.ad, rol = u.rol, kapsam_org_id = u.kapsam, aktif = u.aktif
    FROM dbo.kullanicilar k JOIN @u u ON u.hesap COLLATE DATABASE_DEFAULT = k.hesap COLLATE DATABASE_DEFAULT;
    INSERT dbo.kullanicilar(hesap, ad, rol, kapsam_org_id, aktif)
    SELECT u.hesap, u.ad, u.rol, u.kapsam, u.aktif FROM @u u WHERE NOT EXISTS (SELECT 1 FROM dbo.kullanicilar k WHERE k.hesap COLLATE DATABASE_DEFAULT = u.hesap COLLATE DATABASE_DEFAULT);

    DELETE y FROM dbo.kullanici_yetki y JOIN dbo.kullanicilar k ON k.id = y.kullanici_id JOIN @u u ON u.hesap COLLATE DATABASE_DEFAULT = k.hesap COLLATE DATABASE_DEFAULT WHERE u.yetkiler IS NOT NULL;
    INSERT dbo.kullanici_yetki(kullanici_id, kod, izin)
    SELECT k.id, o.kod, o.izin FROM @u u JOIN dbo.kullanicilar k ON k.hesap COLLATE DATABASE_DEFAULT = u.hesap COLLATE DATABASE_DEFAULT
    CROSS APPLY OPENJSON(u.yetkiler) WITH (kod NVARCHAR(30) '$.kod', izin BIT '$.izin') o
    WHERE u.yetkiler IS NOT NULL;

    -- Son etkin tüm-kurum yöneticisi kalmalı
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WITH (UPDLOCK, HOLDLOCK) WHERE aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50002, N'En az bir etkin, tüm kurum kapsamlı yönetici kalmalıdır.', 1;

    INSERT dbo.islem_log(islem_turu, aciklama)
    SELECT N'Kullanıcı yönetimi', u.hesap + N' → ' + u.rol + N', kapsam ' + ISNULL(CONVERT(NVARCHAR(20), u.kapsam), N'tüm kurum')
           + CASE WHEN u.aktif = 1 THEN N', etkin' ELSE N', pasif' END
           + CASE WHEN u.yetkiler IS NULL THEN N'' ELSE N', özel yetki: ' + ISNULL((SELECT CONVERT(NVARCHAR(MAX), COUNT(*)) FROM OPENJSON(u.yetkiler)), N'0') END
    FROM @u u;
    COMMIT;
    SELECT COUNT(*) AS sayi FROM @u;
END;
GO
