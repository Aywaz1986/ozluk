-- 003_yazma: personel yazma yetkisi, silme yalnızca yönetici, geçmiş okuma yordamı.
-- Yazma yetkisini tablo izni değil satır düzeyi güvenlik sınırlar (rol yonetici/ik, kapsam, silme yalnızca yönetici).
-- SINANMADI: gerçek sunucuda docs/test-dilim-5.md ile sınanmalı.

GRANT INSERT, UPDATE, DELETE ON dbo.personeller TO ozluk_kullanici;
GO

CREATE FUNCTION dbo.fn_yonetici(@org_id INT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici');
GO

ALTER SECURITY POLICY dbo.pol_personeller
    ADD BLOCK PREDICATE dbo.fn_yonetici(org_id) ON dbo.personeller BEFORE DELETE;
GO

-- Değişiklik geçmişi: kullanıcı yalnızca görebildiği personelin geçmişini alır; kapsamsız yönetici hepsini (silinmiş kayıtlar dahil).
CREATE PROCEDURE dbo.sp_gecmis @son BIGINT, @adet INT AS
BEGIN
    SET NOCOUNT ON;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) d.id, CONVERT(varchar(19), d.tarih_saat, 120) AS tarih_saat, d.personel_id, d.sicil_no,
           d.adi_soyadi, d.islem, d.alan, d.eski_deger, d.yeni_deger, d.sebep, d.kullanici
    FROM dbo.personel_degisiklik d
    WHERE d.id > @son AND (
        EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = d.personel_id)
        OR EXISTS (SELECT 1 FROM dbo.kullanicilar k WHERE k.hesap = ORIGINAL_LOGIN() AND k.aktif = 1
                   AND k.rol = N'yonetici' AND k.kapsam_org_id IS NULL))
    ORDER BY d.id;
END;
GO
GRANT EXECUTE ON dbo.sp_gecmis TO ozluk_kullanici;
GO
