-- 009_talepler: bilgi talepleri. Tabloya kullanıcının doğrudan izni yoktur; yordamlar EXECUTE AS OWNER çalışır,
-- rol ve kapsam denetimi ORIGINAL_LOGIN() ile yapılır. Yanıt içeriği (hassas veri olabilir) yalnızca yönetici/İK'ya döner.
-- SINANMADI: gerçek sunucuda docs/test-dilim-8c.md ile sınanmalı.

CREATE PROCEDURE dbo.sp_talep_liste @son INT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @rol NVARCHAR(20) = (SELECT rol FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1);
    IF @rol IS NULL THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) t.id, t.talep_id, t.personel_id, t.tur, t.alanlar, t.durum, t.eposta, t.olusturma, t.gonderim, t.son_tarih,
           t.hatirlatma, t.son_hatirlatma, t.yanit_tarih,
           CASE WHEN @rol IN (N'yonetici', N'ik') THEN t.yanit END AS yanit,
           t.uygulama_tarih, t.uygulayan, t.notlar
    FROM dbo.bilgi_talepleri t
    WHERE t.id > @son AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = t.personel_id)
    ORDER BY t.id;
END;
GO

-- @ops JSON dizi: a=yeni talep {talep_id,personel_id,tur,alanlar,eposta,olusturma,gonderim,son_tarih,notlar}
--                 u=güncelle {id,durum,son_tarih,gonderim,hatirlatma,son_hatirlatma,yanit_tarih,yanit,uygulama_tarih,notlar}
-- Dönüş: eklenenlerin kimlikleri (sıra n, id)
CREATE PROCEDURE dbo.sp_talep_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol IN (N'yonetici', N'ik'))
        THROW 50001, N'Bilgi talebi işlemi için yetkiniz yok.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz işlem listesi.', 1;

    CREATE TABLE #t (n INT NOT NULL PRIMARY KEY, t CHAR(1), id INT, talep_id NVARCHAR(100), personel_id INT, tur NVARCHAR(50), alanlar NVARCHAR(MAX),
        durum NVARCHAR(50), eposta NVARCHAR(320), olusturma NVARCHAR(40), gonderim NVARCHAR(40), son_tarih NVARCHAR(40), hatirlatma INT,
        son_hatirlatma NVARCHAR(40), yanit_tarih NVARCHAR(40), yanit NVARCHAR(MAX), uygulama_tarih NVARCHAR(40), notlar NVARCHAR(MAX));
    CREATE TABLE #h (n INT NOT NULL PRIMARY KEY, id INT NOT NULL);
    INSERT #t
    SELECT CAST([key] AS INT), t, id, talep_id, personel_id, tur, alanlar, durum, eposta, olusturma, gonderim, son_tarih, hatirlatma,
           son_hatirlatma, yanit_tarih, yanit, uygulama_tarih, notlar
    FROM OPENJSON(@ops) AS j
    CROSS APPLY OPENJSON(j.value) WITH (t CHAR(1) '$.t', id INT '$.id', talep_id NVARCHAR(100) '$.talep_id', personel_id INT '$.personel_id',
        tur NVARCHAR(50) '$.tur', alanlar NVARCHAR(MAX) '$.alanlar', durum NVARCHAR(50) '$.durum', eposta NVARCHAR(320) '$.eposta',
        olusturma NVARCHAR(40) '$.olusturma', gonderim NVARCHAR(40) '$.gonderim', son_tarih NVARCHAR(40) '$.son_tarih', hatirlatma INT '$.hatirlatma',
        son_hatirlatma NVARCHAR(40) '$.son_hatirlatma', yanit_tarih NVARCHAR(40) '$.yanit_tarih', yanit NVARCHAR(MAX) '$.yanit',
        uygulama_tarih NVARCHAR(40) '$.uygulama_tarih', notlar NVARCHAR(MAX) '$.notlar');

    IF EXISTS (SELECT 1 FROM #t WHERE t NOT IN ('a', 'u') OR t IS NULL) THROW 50002, N'Bilinmeyen talep işlemi.', 1;
    IF EXISTS (SELECT 1 FROM #t WHERE t = 'a' AND (tur NOT IN (N'yeni', N'eksik', N'guncelle') OR tur IS NULL)) THROW 50002, N'Geçersiz talep türü.', 1;
    IF EXISTS (SELECT 1 FROM #t WHERE durum IS NOT NULL AND durum NOT IN (N'gonderildi', N'yanit', N'uygulandi', N'iptal')) THROW 50002, N'Geçersiz talep durumu.', 1;
    IF EXISTS (SELECT 1 FROM #t WHERE alanlar IS NOT NULL AND ISJSON(alanlar) <> 1) THROW 50002, N'Geçersiz alan listesi.', 1;
    IF EXISTS (SELECT 1 FROM #t WHERE LEN(yanit) > 1000000) THROW 50002, N'Yanıt çok büyük.', 1;
    -- Her talebin kişisi çağıranın yazma kapsamında olmalı
    IF EXISTS (SELECT 1 FROM #t x WHERE x.t = 'a' AND NOT EXISTS (SELECT 1 FROM dbo.personeller p CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE p.id = x.personel_id))
        THROW 50001, N'Bu kayıt için talep oluşturma yetkiniz yok.', 1;
    IF EXISTS (SELECT 1 FROM #t x WHERE x.t = 'u' AND NOT EXISTS (SELECT 1 FROM dbo.bilgi_talepleri b JOIN dbo.personeller p ON p.id = b.personel_id
                CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE b.id = x.id))
        THROW 50001, N'Bu talep kapsamınızda değil.', 1;

    BEGIN TRAN;
    DECLARE @n INT, @yeni INT;
    DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT n FROM #t WHERE t = 'a' ORDER BY n;
    OPEN c; FETCH NEXT FROM c INTO @n;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        INSERT dbo.bilgi_talepleri(talep_id, personel_id, tur, alanlar, durum, eposta, olusturma, gonderim, son_tarih, hatirlatma, notlar)
        SELECT talep_id, personel_id, tur, alanlar, N'gonderildi', eposta, olusturma, gonderim, son_tarih, 0, notlar FROM #t WHERE n = @n;
        SET @yeni = CAST(SCOPE_IDENTITY() AS INT);
        INSERT #h(n, id) VALUES (@n, @yeni);
        FETCH NEXT FROM c INTO @n;
    END;
    CLOSE c; DEALLOCATE c;

    UPDATE b SET durum = ISNULL(x.durum, b.durum), son_tarih = x.son_tarih, gonderim = ISNULL(x.gonderim, b.gonderim),
        hatirlatma = ISNULL(x.hatirlatma, b.hatirlatma), son_hatirlatma = x.son_hatirlatma, yanit_tarih = x.yanit_tarih, yanit = x.yanit,
        uygulama_tarih = x.uygulama_tarih, uygulayan = CASE WHEN x.durum = N'uygulandi' THEN ORIGINAL_LOGIN() ELSE b.uygulayan END, notlar = x.notlar
    FROM dbo.bilgi_talepleri b JOIN #t x ON x.t = 'u' AND x.id = b.id;
    COMMIT;
    SELECT n, id FROM #h;
END;
GO

GRANT EXECUTE ON dbo.sp_talep_liste TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_talep_yaz   TO ozluk_kullanici;
GO
