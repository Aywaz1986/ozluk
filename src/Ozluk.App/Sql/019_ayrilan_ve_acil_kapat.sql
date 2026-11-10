-- 019_ayrilan_ve_acil_kapat (Dilim 15)
-- 1) Ayrılan personel (ayrilis_tarihi dolu) kendi kartına da giremez: fn_kendi/fn_satir ayrılış tarihini dikkate alır.
--    Ayrılış tarihi silinirse (kişi geri alınırsa) eşleşme bir sonraki bağlanışta yeniden açılır.
-- 2) Acil kapatma: ayarlar.acil_kapat doluysa yönetici dışındaki herkes için sp_ben kapali=1 döner.
-- SINANMADI: gerçek sunucuda docs/test-dilim-15.md ile sınanmalı.

DROP SECURITY POLICY IF EXISTS dbo.pol_personeller;
GO
DROP FUNCTION IF EXISTS dbo.fn_satir;
GO
DROP FUNCTION IF EXISTS dbo.fn_kendi;
GO
CREATE FUNCTION dbo.fn_kendi(@kullanici_adi NVARCHAR(100), @ayrilis DATE)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
FROM (SELECT LTRIM(RTRIM(@kullanici_adi)) AS a, CAST(ORIGINAL_LOGIN() AS NVARCHAR(256)) AS h) x
WHERE @ayrilis IS NULL
  AND x.a IS NOT NULL AND x.a <> N''
  AND (EXISTS (SELECT 1 FROM dbo.kullanicilar k WHERE k.hesap = x.h AND k.aktif = 1 AND k.rol = N'personel')
       OR TRY_CONVERT(INT, SESSION_CONTEXT(N'eslestir')) = 1)
  AND ((CHARINDEX(N'\', x.a) > 0 AND x.a COLLATE Latin1_General_CI_AS = x.h COLLATE Latin1_General_CI_AS)
    OR (CHARINDEX(N'\', x.a) = 0 AND x.a COLLATE Latin1_General_CI_AS
          = (CASE WHEN CHARINDEX(N'\', x.h) > 0 THEN SUBSTRING(x.h, CHARINDEX(N'\', x.h) + 1, 256) ELSE x.h END) COLLATE Latin1_General_CI_AS));
GO
CREATE FUNCTION dbo.fn_satir(@org_id INT, @kullanici_adi NVARCHAR(100), @ayrilis DATE, @yaz BIT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.fn_kapsam(@org_id, @yaz))
   OR (@yaz = 0 AND EXISTS (SELECT 1 FROM dbo.fn_kendi(@kullanici_adi, @ayrilis)));
GO
CREATE SECURITY POLICY dbo.pol_personeller
    ADD FILTER PREDICATE dbo.fn_satir(org_id, kullanici_adi, ayrilis_tarihi, 0) ON dbo.personeller,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER INSERT,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER UPDATE,
    ADD BLOCK  PREDICATE dbo.fn_yonetici(org_id) ON dbo.personeller BEFORE DELETE
    WITH (STATE = ON);
GO

-- Kimlik: kapali / kapali_mesaj eklendi (acil kapatma). Yönetici hiçbir zaman kilitlenmez.
CREATE OR ALTER PROCEDURE dbo.sp_ben AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @m NVARCHAR(MAX) = (SELECT deger FROM dbo.ayarlar WHERE anahtar = N'acil_kapat');
    SELECT ORIGINAL_LOGIN() AS hesap, k.ad, k.rol, k.kapsam_org_id, CAST(ISNULL(k.aktif, 0) AS bit) AS aktif,
           CAST(CASE WHEN k.id IS NULL THEN 0 ELSE 1 END AS bit) AS kayitli,
           (SELECT c.kod FROM dbo.yetki_kod c
              LEFT JOIN dbo.kullanici_yetki o ON o.kullanici_id = k.id AND o.kod = c.kod
              LEFT JOIN dbo.rol_yetki r ON r.rol = k.rol AND r.kod = c.kod
            WHERE k.aktif = 1 AND ISNULL(o.izin, CASE WHEN r.kod IS NULL THEN 0 ELSE 1 END) = 1
            FOR JSON PATH) AS yetkiler,
           CAST(CASE WHEN LEN(ISNULL(@m, N'')) > 0 AND ISNULL(k.rol, N'') <> N'yonetici' THEN 1 ELSE 0 END AS bit) AS kapali,
           CASE WHEN LEN(ISNULL(@m, N'')) > 0 THEN @m END AS kapali_mesaj
    FROM (SELECT 1 AS x) d LEFT JOIN dbo.kullanicilar k ON k.hesap = ORIGINAL_LOGIN();
END;
GO
