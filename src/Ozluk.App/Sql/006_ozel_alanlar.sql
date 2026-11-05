-- 006_ozel_alanlar: özel alanlar gerçek sütundur (dbo.personeller.ek_<id>, NVARCHAR(MAX)).
-- Sütun ekleme yetkisi kullanıcıya verilmez: yordam EXECUTE AS OWNER çalışır, yalnızca ek_<sayı> adıyla sütun ekler,
-- yalnızca tüm kurum kapsamlı yönetici çağırabilir. Yetki denetimleri ORIGINAL_LOGIN() ile yapılır.
-- SINANMADI: gerçek sunucuda docs/test-dilim-6c.md ile sınanmalı.
-- @ops JSON dizi: a=ekle {etiket,tur,secenekler,sekme,hassas,zorunlu,genis,aktif,sira}, u=güncelle {id,...aynı alanlar}, l=günlük {metin}.
-- Dönüş: eklenen alanların kimlikleri (sıra n, id).

CREATE PROCEDURE dbo.sp_alan_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Özel alanları yalnızca tüm kurum kapsamlı yönetici değiştirebilir.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz işlem listesi.', 1;

    CREATE TABLE #a (n INT NOT NULL PRIMARY KEY, t CHAR(1) NOT NULL, id INT NULL, etiket NVARCHAR(200) NULL, tur NVARCHAR(20) NULL,
        secenekler NVARCHAR(MAX) NULL, sekme INT NULL, hassas INT NULL, zorunlu INT NULL, genis INT NULL, aktif INT NULL, sira INT NULL, metin NVARCHAR(MAX) NULL);
    CREATE TABLE #h (n INT NOT NULL PRIMARY KEY, id INT NOT NULL);
    INSERT #a (n, t, id, etiket, tur, secenekler, sekme, hassas, zorunlu, genis, aktif, sira, metin)
    SELECT CAST([key] AS INT), t, id, etiket, tur, secenekler, sekme, hassas, zorunlu, genis, aktif, sira, metin
    FROM OPENJSON(@ops) AS j
    CROSS APPLY OPENJSON(j.value) WITH (t CHAR(1) '$.t', id INT '$.id', etiket NVARCHAR(200) '$.etiket', tur NVARCHAR(20) '$.tur',
        secenekler NVARCHAR(MAX) '$.secenekler', sekme INT '$.sekme', hassas INT '$.hassas', zorunlu INT '$.zorunlu', genis INT '$.genis',
        aktif INT '$.aktif', sira INT '$.sira', metin NVARCHAR(MAX) '$.metin');

    DECLARE @n INT = 0, @max INT = (SELECT ISNULL(MAX(n), -1) FROM #a);
    DECLARE @t CHAR(1), @id INT, @etiket NVARCHAR(200), @tur NVARCHAR(20), @sec NVARCHAR(MAX), @sekme INT, @hassas INT, @zorunlu INT, @genis INT, @aktif INT, @sira INT, @metin NVARCHAR(MAX), @yeni INT, @sql NVARCHAR(200);

    BEGIN TRAN;
    WHILE @n <= @max
    BEGIN
        SELECT @t = t, @id = id, @etiket = LTRIM(RTRIM(etiket)), @tur = tur, @sec = secenekler, @sekme = ISNULL(sekme, 7),
               @hassas = ISNULL(hassas, 0), @zorunlu = ISNULL(zorunlu, 0), @genis = ISNULL(genis, 0), @aktif = ISNULL(aktif, 1), @sira = ISNULL(sira, 0), @metin = metin
        FROM #a WHERE n = @n;
        IF @@ROWCOUNT = 0 BEGIN SET @n += 1; CONTINUE; END;

        IF @t IN ('a', 'u')
        BEGIN
            IF ISNULL(@etiket, N'') = N'' OR LEN(@etiket) > 200 THROW 50002, N'Alan adı boş olamaz (en çok 200 karakter).', 1;
            IF @tur NOT IN (N'text', N'textarea', N'num', N'date', N'select') THROW 50002, N'Geçersiz alan türü.', 1;
            IF EXISTS (SELECT 1 FROM dbo.alan_tanimlari WHERE etiket = @etiket AND aktif = 1 AND @aktif = 1 AND id <> ISNULL(@id, 0))
                THROW 50002, N'Bu adda etkin bir özel alan zaten var.', 1;
        END;

        IF @t = 'a'
        BEGIN
            IF (SELECT COUNT(*) FROM dbo.alan_tanimlari) >= 60 THROW 50002, N'En fazla 60 özel alan tanımlanabilir.', 1;
            INSERT dbo.alan_tanimlari(etiket, tur, secenekler, sekme, hassas, zorunlu, genis, aktif, sira)
            VALUES (@etiket, @tur, @sec, @sekme, @hassas, @zorunlu, @genis, @aktif, @sira);
            SET @yeni = CAST(SCOPE_IDENTITY() AS INT);
            -- Ad yalnızca 'ek_' + sayıdır; QUOTENAME ile de sarılır.
            SET @sql = N'ALTER TABLE dbo.personeller ADD ' + QUOTENAME(N'ek_' + CAST(@yeni AS NVARCHAR(10))) + N' NVARCHAR(MAX) NULL;';
            EXEC sys.sp_executesql @sql;
            INSERT #h(n, id) VALUES (@n, @yeni);
        END
        ELSE IF @t = 'u'
        BEGIN
            UPDATE dbo.alan_tanimlari SET etiket = @etiket, tur = @tur, secenekler = @sec, sekme = @sekme, hassas = @hassas,
                zorunlu = @zorunlu, genis = @genis, aktif = @aktif, sira = @sira WHERE id = @id;
            IF @@ROWCOUNT = 0 THROW 50002, N'Alan bulunamadı.', 1;
        END
        ELSE IF @t = 'l'
            INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Ayarlar', LEFT(@metin, 4000))
        ELSE THROW 50002, N'Bilinmeyen alan işlemi.', 1;
        SET @n += 1;
    END;
    COMMIT;
    SELECT n, id FROM #h;
END;
GO

GRANT EXECUTE ON dbo.sp_alan_yaz TO ozluk_kullanici;
GO
