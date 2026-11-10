-- 017_personel_rolu (Dilim 14a): personelin yalnızca KENDİ kartını görmesi (salt okunur).
-- Kimlik eşleşmesi: personeller.kullanici_adi ("ALAN\kullanici" ya da yalnızca "kullanici"; alan adı yazılıysa hesabın alan adıyla da eşleşmeli).
-- Eşleşen hesap bağlanınca sp_personel_eslestir ile dbo.kullanicilar'a rol='personel' kaydı açılır (yöneticinin tanımladığı hesaplara dokunmaz).
-- Personel rolü: kapsam/yetki YOK (fn_kapsam personel satırını dışlar); satır düzeyi güvenlik yalnızca kendi satırına SELECT izni verir;
-- yazma/silme blokları değişmez (personel doğrudan yazamaz; güncelleme talebi Dilim 14b).
-- SINANMADI: gerçek sunucuda docs/test-dilim-14a.md ile sınanmalı.

ALTER TABLE dbo.kullanicilar DROP CONSTRAINT IF EXISTS CK_kullanicilar_rol;
ALTER TABLE dbo.kullanicilar ADD CONSTRAINT CK_kullanicilar_rol CHECK (rol IN (N'yonetici', N'ik', N'goruntuleyici', N'personel'));
GO

DROP SECURITY POLICY IF EXISTS dbo.pol_personeller;
GO
-- fn_yonetici, fn_kapsam'a şema bağlı olduğundan önce kaldırılır, fn_kapsam değişince yeniden kurulur
DROP FUNCTION IF EXISTS dbo.fn_satir;
DROP FUNCTION IF EXISTS dbo.fn_kendi;
DROP FUNCTION IF EXISTS dbo.fn_yonetici;
GO
ALTER FUNCTION dbo.fn_kapsam(@org_id INT, @yaz BIT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
WITH k AS (
    SELECT TOP (1) rol, kapsam_org_id FROM dbo.kullanicilar
    WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol <> N'personel'
      AND (@yaz = 0 OR EXISTS (SELECT 1 FROM dbo.fn_yetki(N'edit')))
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
CREATE FUNCTION dbo.fn_yonetici(@org_id INT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.fn_yetki(N'delete')) AND EXISTS (SELECT 1 FROM dbo.fn_kapsam(@org_id, 1));
GO
-- Kendi satırı: kullanici_adi hesapla eşleşir ve (personel kaydı açılmış VEYA eşleştirme yordamı çalışıyor)
CREATE FUNCTION dbo.fn_kendi(@kullanici_adi NVARCHAR(100))
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
FROM (SELECT LTRIM(RTRIM(@kullanici_adi)) AS a, CAST(ORIGINAL_LOGIN() AS NVARCHAR(256)) AS h) x
WHERE x.a IS NOT NULL AND x.a <> N''
  AND (EXISTS (SELECT 1 FROM dbo.kullanicilar k WHERE k.hesap = x.h AND k.aktif = 1 AND k.rol = N'personel')
       OR TRY_CONVERT(INT, SESSION_CONTEXT(N'eslestir')) = 1)
  AND ((CHARINDEX(N'\', x.a) > 0 AND x.a COLLATE Latin1_General_CI_AS = x.h COLLATE Latin1_General_CI_AS)
    OR (CHARINDEX(N'\', x.a) = 0 AND x.a COLLATE Latin1_General_CI_AS
          = (CASE WHEN CHARINDEX(N'\', x.h) > 0 THEN SUBSTRING(x.h, CHARINDEX(N'\', x.h) + 1, 256) ELSE x.h END) COLLATE Latin1_General_CI_AS));
GO
CREATE FUNCTION dbo.fn_satir(@org_id INT, @kullanici_adi NVARCHAR(100), @yaz BIT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.fn_kapsam(@org_id, @yaz))
   OR (@yaz = 0 AND EXISTS (SELECT 1 FROM dbo.fn_kendi(@kullanici_adi)));
GO
CREATE SECURITY POLICY dbo.pol_personeller
    ADD FILTER PREDICATE dbo.fn_satir(org_id, kullanici_adi, 0) ON dbo.personeller,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER INSERT,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER UPDATE,
    ADD BLOCK  PREDICATE dbo.fn_yonetici(org_id) ON dbo.personeller BEFORE DELETE
    WITH (STATE = ON);
GO

-- Eşleştirme: bağlanan hesap bir personelin kullanıcı adıyla TAM BİR kişide eşleşiyorsa rol='personel' kaydı açılır/etkinleştirilir.
-- Birden fazla kişi eşleşirse (mükerrer kullanıcı adı) kayıt açılmaz, varsa pasifleştirilir. Yalnızca çağıran hesap için çalışır.
CREATE OR ALTER PROCEDURE dbo.sp_personel_eslestir
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN(), @n INT, @ad NVARCHAR(200);
    IF EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h AND rol <> N'personel') RETURN;
    BEGIN TRY
        EXEC sys.sp_set_session_context @key = N'eslestir', @value = 1;
        SELECT @n = COUNT(*), @ad = MIN(adi_soyadi) FROM dbo.personeller;   -- satır düzeyi güvenlik: yalnızca hesapla eşleşenler görünür
        EXEC sys.sp_set_session_context @key = N'eslestir', @value = 0;
    END TRY
    BEGIN CATCH
        EXEC sys.sp_set_session_context @key = N'eslestir', @value = 0;
        THROW;
    END CATCH;
    IF @n = 1
    BEGIN
        IF EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h)
            UPDATE dbo.kullanicilar SET aktif = 1, ad = @ad WHERE hesap = @h AND rol = N'personel';
        ELSE
        BEGIN
            INSERT dbo.kullanicilar(hesap, ad, rol, kapsam_org_id, aktif) VALUES (@h, @ad, N'personel', NULL, 1);
            INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Personel eşleşmesi', @h + N' → ' + @ad);
        END;
    END
    ELSE
        UPDATE dbo.kullanicilar SET aktif = 0 WHERE hesap = @h AND rol = N'personel';
END;
GO
GRANT EXECUTE ON dbo.sp_personel_eslestir TO ozluk_kullanici;
GO

-- Kullanıcı yönetimi ve rozet listelerinden personel kayıtları çıkar; personel rozet listesini göremez
CREATE OR ALTER PROCEDURE dbo.sp_kullanici_rozet
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol <> N'personel') THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    SELECT k.hesap, k.rol, k.kapsam_org_id, k.aktif,
           CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.kullanici_yetki y WHERE y.kullanici_id = k.id) THEN 1 ELSE 0 END AS bit) AS ozel
    FROM dbo.kullanicilar k WHERE k.rol <> N'personel';
END;
GO

-- Kullanıcı yönetimi listesi: otomatik açılan personel kayıtları görünmez
CREATE OR ALTER PROCEDURE dbo.sp_kullanici_liste
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Kullanıcı yönetimi için tüm kurum kapsamlı yönetici yetkisi gerekir.', 1;
    SELECT k.id, k.hesap, k.ad, k.rol, k.kapsam_org_id, k.aktif, k.olusturma, k.olusturan,
           (SELECT o.kod, o.izin FROM dbo.kullanici_yetki o WHERE o.kullanici_id = k.id FOR JSON PATH) AS yetkiler,
           m.id AS kisi_id, m.adi_soyadi AS kisi_adi
    FROM dbo.kullanicilar k
    OUTER APPLY (SELECT TOP (1) p.id, p.adi_soyadi FROM dbo.personeller p
                 WHERE p.kullanici_adi IS NOT NULL AND LTRIM(RTRIM(p.kullanici_adi)) <> N''
                   AND LTRIM(RTRIM(p.kullanici_adi)) COLLATE Latin1_General_CI_AS =
                       (CASE WHEN CHARINDEX(N'\', k.hesap) > 0 THEN SUBSTRING(k.hesap, CHARINDEX(N'\', k.hesap) + 1, 256) ELSE k.hesap END) COLLATE Latin1_General_CI_AS
                 ORDER BY p.id) m
    WHERE k.rol <> N'personel'
    ORDER BY k.hesap;
END;
GO
