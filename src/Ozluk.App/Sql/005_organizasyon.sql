-- 005_organizasyon: organizasyon ağacını yazma. Tabloya doğrudan yazma izni yok; yordamla, yalnızca yönetici (tüm kurum kapsamlı).
-- SINANMADI: gerçek sunucuda docs/test-dilim-6b.md ile sınanmalı.
-- @ops: JSON dizi. a=ekle {tmp,ad,ust,ust_yeni,sira}, u=güncelle {id,id_yeni,ad,ust,ust_yeni,sira,ana,masraf},
--       d=sil {id,id_yeni}, l=günlük {metin}. *_yeni=true ise kimlik bu çağrıdaki geçici (tmp) kimliktir.
-- Dönüş: geçici kimlik -> gerçek kimlik eşlemesi (tmp, id).

CREATE PROCEDURE dbo.sp_org_yaz @ops NVARCHAR(MAX) AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Organizasyonu yalnızca tüm kurum kapsamlı yönetici değiştirebilir.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz işlem listesi.', 1;

    CREATE TABLE #o (n INT NOT NULL PRIMARY KEY, t CHAR(1) NOT NULL, tmp INT NULL, id INT NULL, id_yeni BIT NULL,
        ad NVARCHAR(200) NULL, ust INT NULL, ust_yeni BIT NULL, sira INT NULL, ana NVARCHAR(100) NULL, masraf NVARCHAR(100) NULL, metin NVARCHAR(MAX) NULL);
    CREATE TABLE #h (tmp INT NOT NULL PRIMARY KEY, id INT NOT NULL);
    INSERT #o (n, t, tmp, id, id_yeni, ad, ust, ust_yeni, sira, ana, masraf, metin)
    SELECT CAST([key] AS INT), t, tmp, id, id_yeni, ad, ust, ust_yeni, sira, ana, masraf, metin
    FROM OPENJSON(@ops) AS j
    CROSS APPLY OPENJSON(j.value) WITH (t CHAR(1) '$.t', tmp INT '$.tmp', id INT '$.id', id_yeni BIT '$.id_yeni', ad NVARCHAR(200) '$.ad',
        ust INT '$.ust', ust_yeni BIT '$.ust_yeni', sira INT '$.sira', ana NVARCHAR(100) '$.ana', masraf NVARCHAR(100) '$.masraf', metin NVARCHAR(MAX) '$.metin');

    DECLARE @n INT = 0, @max INT = (SELECT ISNULL(MAX(n), -1) FROM #o);
    DECLARE @t CHAR(1), @tmp INT, @id INT, @idy BIT, @ad NVARCHAR(200), @ust INT, @usty BIT, @sira INT, @ana NVARCHAR(100), @masraf NVARCHAR(100), @metin NVARCHAR(MAX), @yeni INT;

    BEGIN TRAN;
    WHILE @n <= @max
    BEGIN
        SELECT @t = t, @tmp = tmp, @id = id, @idy = id_yeni, @ad = LTRIM(RTRIM(ad)), @ust = ust, @usty = ust_yeni, @sira = ISNULL(sira, 0), @ana = ana, @masraf = masraf, @metin = metin
        FROM #o WHERE n = @n;
        IF @@ROWCOUNT = 0 BEGIN SET @n += 1; CONTINUE; END;
        IF @usty = 1 SELECT @ust = id FROM #h WHERE tmp = @ust;
        IF @idy = 1 SELECT @id = id FROM #h WHERE tmp = @id;

        IF @t IN ('a', 'u')
        BEGIN
            IF ISNULL(@ad, N'') = N'' OR LEN(@ad) > 200 THROW 50002, N'Düğüm adı boş olamaz (en çok 200 karakter).', 1;
            IF @ust IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.organizasyon WHERE id = @ust) THROW 50002, N'Üst düğüm bulunamadı.', 1;
            IF EXISTS (SELECT 1 FROM dbo.organizasyon WHERE ad = @ad AND ISNULL(ust_id, 0) = ISNULL(@ust, 0) AND id <> ISNULL(@id, 0))
                THROW 50002, N'Bu ad aynı üst düğümün altında zaten var.', 1;
        END;

        IF @t = 'a'
        BEGIN
            INSERT dbo.organizasyon(ad, ust_id, sira, ana_hesap, masraf_yeri) VALUES (@ad, @ust, @sira, NULLIF(@ana, N''), NULLIF(@masraf, N''));
            SET @yeni = SCOPE_IDENTITY();
            INSERT #h(tmp, id) VALUES (@tmp, @yeni);
        END
        ELSE IF @t = 'u'
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.organizasyon WHERE id = @id) THROW 50002, N'Düğüm bulunamadı.', 1;
            IF @ust IS NOT NULL
            BEGIN
                IF @ust = @id THROW 50002, N'Düğüm kendi altına taşınamaz.', 1;
                ;WITH alt AS (SELECT id FROM dbo.organizasyon WHERE ust_id = @id UNION ALL SELECT c.id FROM dbo.organizasyon c JOIN alt ON c.ust_id = alt.id)
                SELECT @yeni = id FROM alt WHERE id = @ust;
                IF @yeni IS NOT NULL THROW 50002, N'Düğüm kendi alt dalına taşınamaz.', 1;
            END;
            UPDATE dbo.organizasyon SET ad = @ad, ust_id = @ust, sira = @sira, ana_hesap = NULLIF(@ana, N''), masraf_yeri = NULLIF(@masraf, N'') WHERE id = @id;
        END
        ELSE IF @t = 'd'
        BEGIN
            -- Sıralı silme: alt düğümü olan silinmez (istemci önce çocukları gönderir)
            IF EXISTS (SELECT 1 FROM dbo.organizasyon WHERE ust_id = @id) THROW 50002, N'Alt düğümü olan düğüm silinemez.', 1;
            IF EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE kapsam_org_id = @id) THROW 50002, N'Bu birim bir kullanıcının kapsamında; önce kullanıcının kapsamını değiştirin.', 1;
            DELETE dbo.organizasyon WHERE id = @id;
        END
        ELSE IF @t = 'l'
            INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Organizasyon', LEFT(@metin, 4000))
        ELSE THROW 50002, N'Bilinmeyen organizasyon işlemi.', 1;
        SET @yeni = NULL;
        SET @n += 1;
    END;
    COMMIT;
    SELECT tmp, id FROM #h;
END;
GO

GRANT EXECUTE ON dbo.sp_org_yaz TO ozluk_kullanici;
GO
