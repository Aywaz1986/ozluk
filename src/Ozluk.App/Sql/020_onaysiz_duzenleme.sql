-- 020_onaysiz_duzenleme (Dilim 14c): alan hakkı 'onaysiz' — personel kendi kartında bu alanları onay beklemeden değiştirir.
-- Personelin tabloya doğrudan UPDATE yetkisi vardır ama satır düzeyi güvenlik yazmayı yalnızca kapsamdakilere açar; personel için tek yol
-- sp_degisiklik_gonder'dir. Yordam, kimsenin okuyamadığı bir anahtarı (dbo.yazma_anahtar, kullanıcıya izin yok) oturum bağlamına yazar,
-- yalnızca izin verilen alanları günceller ve anahtarı hemen siler. Anahtarı bilmeyen oturum kendi satırını bile yazamaz.
-- SINANMADI: gerçek sunucuda docs/test-dilim-14c.md ile sınanmalı.

CREATE TABLE dbo.yazma_anahtar (
    id INT NOT NULL CONSTRAINT PK_yazma_anahtar PRIMARY KEY CONSTRAINT CK_yazma_anahtar CHECK (id = 1),
    anahtar UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_yazma_anahtar DEFAULT NEWID()
);
INSERT dbo.yazma_anahtar(id) VALUES (1);
GO

DROP SECURITY POLICY IF EXISTS dbo.pol_personeller;
GO
CREATE FUNCTION dbo.fn_yaz(@org_id INT, @kullanici_adi NVARCHAR(100), @ayrilis DATE)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.fn_kapsam(@org_id, 1))
   OR (EXISTS (SELECT 1 FROM dbo.fn_kendi(@kullanici_adi, @ayrilis))
       AND TRY_CONVERT(UNIQUEIDENTIFIER, CAST(SESSION_CONTEXT(N'yaz_anahtar') AS NVARCHAR(36))) = (SELECT TOP (1) anahtar FROM dbo.yazma_anahtar));
GO
CREATE SECURITY POLICY dbo.pol_personeller
    ADD FILTER PREDICATE dbo.fn_satir(org_id, kullanici_adi, ayrilis_tarihi, 0) ON dbo.personeller,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER INSERT,
    ADD BLOCK  PREDICATE dbo.fn_yaz(org_id, kullanici_adi, ayrilis_tarihi) ON dbo.personeller AFTER UPDATE,
    ADD BLOCK  PREDICATE dbo.fn_yonetici(org_id) ON dbo.personeller BEFORE DELETE
    WITH (STATE = ON);
GO

-- @liste = [{"alan":"gsm_no","deger":"…","eski":"…"}]. hak 'onayli' → talep (onay bekler); hak 'onaysiz' → doğrudan yazılır, günlüğe ve talep geçmişine (onaylandi, karar veren = kendisi) işlenir.
CREATE OR ALTER PROCEDURE dbo.sp_degisiklik_gonder @liste NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN(), @pid INT, @n INT, @nd INT, @sicil NVARCHAR(50), @ad NVARCHAR(200);
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h AND aktif = 1 AND rol = N'personel')
        THROW 50001, N'Değişiklik talebi yalnızca personel hesabından gönderilir.', 1;
    SELECT @pid = MIN(id) FROM dbo.personeller;   -- satır düzeyi güvenlik: yalnızca kendi satırı
    IF @pid IS NULL THROW 50001, N'Personel kaydınız bulunamadı.', 1;
    SELECT @sicil = sicil_no, @ad = adi_soyadi FROM dbo.personeller WHERE id = @pid;
    CREATE TABLE #l (alan NVARCHAR(60) NOT NULL PRIMARY KEY, yeni NVARCHAR(MAX) NULL, eski NVARCHAR(MAX) NULL, hak NVARCHAR(12) NULL, yapildi BIT NOT NULL DEFAULT 0);
    INSERT #l(alan, yeni, eski)
    SELECT alan, deger, eski FROM OPENJSON(@liste) WITH (alan NVARCHAR(60) '$.alan', deger NVARCHAR(MAX) '$.deger', eski NVARCHAR(MAX) '$.eski');
    SELECT @n = COUNT(*) FROM #l;
    IF @n = 0 THROW 50002, N'Değişiklik yok.', 1;
    IF @n > 40 THROW 50002, N'Tek seferde en çok 40 alan gönderilebilir.', 1;
    IF EXISTS (SELECT 1 FROM #l WHERE LEN(ISNULL(yeni, N'')) > 500 OR LEN(ISNULL(eski, N'')) > 500)
        THROW 50002, N'Değer en çok 500 karakter olabilir.', 1;
    IF EXISTS (SELECT 1 FROM #l l WHERE NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = OBJECT_ID(N'dbo.personeller') AND c.name = l.alan))
        THROW 50002, N'Geçersiz alan.', 1;
    IF EXISTS (SELECT 1 FROM #l WHERE alan IN (N'id', N'sicil_no', N'adi_soyadi', N'org_id', N'kullanici_adi', N'rv', N'foto', N'ayrilis_tarihi', N'ayrilis_nedeni'))
        THROW 50003, N'Bu alan değiştirilemez.', 1;
    DECLARE @kural NVARCHAR(MAX) = ISNULL((SELECT deger FROM dbo.ayarlar WHERE anahtar = N'personel_alan_hak'), N'[]');
    UPDATE l SET hak = j.hak FROM #l l JOIN OPENJSON(@kural) WITH (alan NVARCHAR(60) '$.alan', hak NVARCHAR(12) '$.hak') j ON j.alan = l.alan WHERE j.hak IN (N'onayli', N'onaysiz');
    IF EXISTS (SELECT 1 FROM #l WHERE hak IS NULL) THROW 50003, N'Bu alanı değiştirme hakkınız yok.', 1;
    SELECT @nd = COUNT(*) FROM #l WHERE hak = N'onaysiz';

    BEGIN TRAN;
    -- onaylı: talep
    UPDATE d SET durum = N'yerine' FROM dbo.degisiklik_talepleri d JOIN #l l ON l.alan = d.alan AND l.hak = N'onayli' WHERE d.personel_id = @pid AND d.durum = N'bekliyor';
    INSERT dbo.degisiklik_talepleri(personel_id, alan, eski_deger, yeni_deger) SELECT @pid, alan, eski, yeni FROM #l WHERE hak = N'onayli';
    -- onaysız: doğrudan yaz
    IF @nd > 0
    BEGIN
        DECLARE @k UNIQUEIDENTIFIER = (SELECT TOP (1) anahtar FROM dbo.yazma_anahtar), @ks NVARCHAR(36), @alan NVARCHAR(60), @yeni NVARCHAR(500), @eski NVARCHAR(500), @sql NVARCHAR(MAX);
        SET @ks = CONVERT(NVARCHAR(36), @k);
        BEGIN TRY
            EXEC sys.sp_set_session_context @key = N'yaz_anahtar', @value = @ks;
            WHILE EXISTS (SELECT 1 FROM #l WHERE hak = N'onaysiz' AND yapildi = 0)
            BEGIN
                SELECT TOP (1) @alan = alan, @yeni = NULLIF(LTRIM(RTRIM(CONVERT(NVARCHAR(500), yeni))), N'') FROM #l WHERE hak = N'onaysiz' AND yapildi = 0 ORDER BY alan;
                SET @sql = N'SELECT @e = CONVERT(NVARCHAR(500), ' + QUOTENAME(@alan) + N') FROM dbo.personeller WHERE id = @id; ' +
                           N'UPDATE dbo.personeller SET ' + QUOTENAME(@alan) + N' = @v WHERE id = @id;';
                EXEC sys.sp_executesql @sql, N'@id INT, @v NVARCHAR(500), @e NVARCHAR(500) OUTPUT', @id = @pid, @v = @yeni, @e = @eski OUTPUT;
                IF ISNULL(@eski, N'') <> ISNULL(@yeni, N'')
                BEGIN
                    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, eski_deger, yeni_deger, sebep, kullanici)
                    VALUES (@pid, @sicil, @ad, N'Güncelleme', @alan, @eski, @yeni, N'Personel kendi kartında (onaysız hak)', @h);
                    INSERT dbo.degisiklik_talepleri(personel_id, alan, eski_deger, yeni_deger, durum, karar_veren, karar_tarih, gerekce)
                    VALUES (@pid, @alan, @eski, @yeni, N'onaylandi', @h, SYSDATETIME(), N'Onaysız hak: doğrudan işlendi');
                END;
                UPDATE #l SET yapildi = 1 WHERE alan = @alan;
            END;
            EXEC sys.sp_set_session_context @key = N'yaz_anahtar', @value = NULL;
        END TRY
        BEGIN CATCH
            EXEC sys.sp_set_session_context @key = N'yaz_anahtar', @value = NULL;
            THROW;
        END CATCH;
    END;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Değişiklik talebi', @h + N': ' + CAST(@n - @nd AS NVARCHAR(10)) + N' alan onaya gönderildi, ' + CAST(@nd AS NVARCHAR(10)) + N' alan doğrudan güncellendi');
    COMMIT;
    SELECT @n AS gonderilen, @nd AS dogrudan;
END;
GO
