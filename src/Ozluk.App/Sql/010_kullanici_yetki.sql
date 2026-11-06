-- 010_kullanici_yetki: kişiye özel yetki (rol varsayılanı + kişi başı ekle/kaldır), kullanıcı yönetimi yordamları, sunucuda zorunlu denetim.
-- Etkin yetki = kişiye özel kayıt varsa o, yoksa rolün varsayılanı. Aşağıdaki yordamlar ve satır düzeyi güvenlik bu işlevi kullanır.
-- Sunucuda zorunlu: edit (personel/belge/talep yazma, içe aktarma, toplu), delete (silme, belge silme, birleştirme), org (organizasyon, özel alan, belge türü),
-- admin (ortak ayar), reveal (belge ve talep yanıtı içeriği). Yalnızca arayüzde uygulanan: exportSensitive, export, bulkout, album, log, backup, import/bulk (edit'e bağlı).
-- Kullanıcı yönetimi yetkisi rolden gelir ve kişiye özel değiştirilemez: yalnızca kapsamı olmayan (tüm kurum) yönetici.
-- SINANMADI: gerçek sunucuda docs/test-dilim-9a.md ile sınanmalı.

CREATE TABLE dbo.yetki_kod (
    kod NVARCHAR(30) NOT NULL CONSTRAINT PK_yetki_kod PRIMARY KEY,
    ad  NVARCHAR(100) NOT NULL
);
CREATE TABLE dbo.rol_yetki (
    rol NVARCHAR(20) NOT NULL,
    kod NVARCHAR(30) NOT NULL CONSTRAINT FK_rol_yetki_kod REFERENCES dbo.yetki_kod(kod),
    CONSTRAINT PK_rol_yetki PRIMARY KEY (rol, kod),
    CONSTRAINT CK_rol_yetki_rol CHECK (rol IN (N'yonetici', N'ik', N'goruntuleyici'))
);
CREATE TABLE dbo.kullanici_yetki (
    kullanici_id INT NOT NULL CONSTRAINT FK_kullanici_yetki_k REFERENCES dbo.kullanicilar(id) ON DELETE CASCADE,
    kod  NVARCHAR(30) NOT NULL CONSTRAINT FK_kullanici_yetki_kod REFERENCES dbo.yetki_kod(kod),
    izin BIT NOT NULL,   -- 1 = rolde olmasa da ver, 0 = rolde olsa da kaldır
    CONSTRAINT PK_kullanici_yetki PRIMARY KEY (kullanici_id, kod)
);
GO
INSERT dbo.yetki_kod(kod, ad) VALUES
 (N'edit', N'Düzenleme (ekle, değiştir, belge, talep, içe aktarma)'), (N'delete', N'Silme, belge silme, birleştirme'),
 (N'import', N'İçe aktarma'), (N'org', N'Organizasyon, özel alan, belge türü'), (N'admin', N'Ortak ayarlar'),
 (N'reveal', N'Hassas alanları ve belge/yanıt içeriğini görme'), (N'exportSensitive', N'Hassas alanları dışa aktarma'),
 (N'backup', N'Yedekleme'), (N'bulk', N'Toplu düzenleme'), (N'export', N'Dışa aktarma'), (N'bulkout', N'Toplu çıktı'),
 (N'album', N'Albüm'), (N'log', N'Günlük');
INSERT dbo.rol_yetki(rol, kod) VALUES
 (N'yonetici', N'edit'), (N'yonetici', N'delete'), (N'yonetici', N'import'), (N'yonetici', N'org'), (N'yonetici', N'admin'), (N'yonetici', N'reveal'),
 (N'yonetici', N'exportSensitive'), (N'yonetici', N'bulk'), (N'yonetici', N'export'), (N'yonetici', N'bulkout'), (N'yonetici', N'album'), (N'yonetici', N'log'),
 (N'ik', N'reveal'), (N'ik', N'export'), (N'ik', N'bulkout'), (N'ik', N'album'), (N'ik', N'log'), (N'ik', N'edit'), (N'ik', N'bulk'), (N'ik', N'import'),
 (N'goruntuleyici', N'export'), (N'goruntuleyici', N'bulkout'), (N'goruntuleyici', N'album'), (N'goruntuleyici', N'log');
GO

CREATE FUNCTION dbo.fn_yetki(@kod NVARCHAR(30))
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin FROM dbo.kullanicilar k
WHERE k.hesap = ORIGINAL_LOGIN() AND k.aktif = 1
  AND ISNULL((SELECT o.izin FROM dbo.kullanici_yetki o WHERE o.kullanici_id = k.id AND o.kod = @kod),
             CASE WHEN EXISTS (SELECT 1 FROM dbo.rol_yetki r WHERE r.rol = k.rol AND r.kod = @kod) THEN 1 ELSE 0 END) = 1;
GO
CREATE FUNCTION dbo.fn_yetki_tum(@kod NVARCHAR(30))
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin FROM dbo.kullanicilar k
WHERE k.hesap = ORIGINAL_LOGIN() AND k.aktif = 1 AND k.kapsam_org_id IS NULL
  AND ISNULL((SELECT o.izin FROM dbo.kullanici_yetki o WHERE o.kullanici_id = k.id AND o.kod = @kod),
             CASE WHEN EXISTS (SELECT 1 FROM dbo.rol_yetki r WHERE r.rol = k.rol AND r.kod = @kod) THEN 1 ELSE 0 END) = 1;
GO

-- Satır düzeyi güvenlik: yazma = etkin 'edit', silme = etkin 'delete' + yazma kapsamı
DROP SECURITY POLICY dbo.pol_personeller;
GO
ALTER FUNCTION dbo.fn_kapsam(@org_id INT, @yaz BIT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
WITH k AS (
    SELECT TOP (1) rol, kapsam_org_id FROM dbo.kullanicilar
    WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1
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
ALTER FUNCTION dbo.fn_yonetici(@org_id INT)
RETURNS TABLE WITH SCHEMABINDING AS
RETURN
SELECT 1 AS izin
WHERE EXISTS (SELECT 1 FROM dbo.fn_yetki(N'delete')) AND EXISTS (SELECT 1 FROM dbo.fn_kapsam(@org_id, 1));
GO
CREATE SECURITY POLICY dbo.pol_personeller
    ADD FILTER PREDICATE dbo.fn_kapsam(org_id, 0) ON dbo.personeller,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER INSERT,
    ADD BLOCK  PREDICATE dbo.fn_kapsam(org_id, 1) ON dbo.personeller AFTER UPDATE,
    ADD BLOCK  PREDICATE dbo.fn_yonetici(org_id) ON dbo.personeller BEFORE DELETE
    WITH (STATE = ON);
GO

-- Önceki dilimlerin yordamları: rol denetimi etkin yetkiye bağlandı (gövdeler aynı, yalnızca yetki satırı değişti)
CREATE OR ALTER PROCEDURE dbo.sp_ayar_yaz @anahtar NVARCHAR(100), @deger NVARCHAR(MAX), @kisisel BIT AS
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
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'admin'))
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

CREATE OR ALTER PROCEDURE dbo.sp_org_yaz @ops NVARCHAR(MAX) AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki_tum(N'org'))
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

CREATE OR ALTER PROCEDURE dbo.sp_alan_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki_tum(N'org'))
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

CREATE OR ALTER PROCEDURE dbo.sp_belge_veri @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'reveal'))
        THROW 50001, N'Belge içeriğini görme yetkiniz yok.', 1;
    DECLARE @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @sicil NVARCHAR(100), @ad NVARCHAR(300);
    SELECT @pid = b.personel_id, @tur = b.tur, @baslik = b.baslik, @sicil = p.sicil_no, @ad = p.adi_soyadi
    FROM dbo.belgeler b JOIN dbo.personeller p ON p.id = b.personel_id WHERE b.id = @id;
    IF @pid IS NULL THROW 50002, N'Belge bulunamadı veya kapsamınız dışında.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge görüntüleme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik), @pid);
    SELECT veri, mime, dosya_adi, baslik FROM dbo.belgeler WHERE id = @id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_belge_sil @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'delete')) THROW 50001, N'Belge silmeyi yalnızca yönetici yapabilir.', 1;
    DECLARE @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @dosya NVARCHAR(300), @sicil NVARCHAR(100), @ad NVARCHAR(300);
    SELECT @pid = b.personel_id, @tur = b.tur, @baslik = b.baslik, @dosya = b.dosya_adi, @sicil = p.sicil_no, @ad = p.adi_soyadi
    FROM dbo.belgeler b JOIN dbo.personeller p ON p.id = b.personel_id WHERE b.id = @id;
    IF @pid IS NULL THROW 50002, N'Belge bulunamadı veya kapsamınız dışında.', 1;
    BEGIN TRAN;
    DELETE dbo.belgeler WHERE id = @id;
    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, eski_deger)
    VALUES (@pid, @sicil, @ad, N'belge', N'Belge silindi: ' + @tur, CONCAT(@baslik, N' (', @dosya, N')'));
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge silme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik), @pid);
    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_belge_tur_degistir @eski NVARCHAR(100), @yeni NVARCHAR(100)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki_tum(N'org'))
        THROW 50001, N'Belge türünü yalnızca tüm kurum kapsamlı yönetici değiştirebilir.', 1;
    IF ISNULL(LTRIM(RTRIM(@yeni)), N'') = N'' OR LEN(@yeni) > 100 THROW 50002, N'Geçersiz tür adı.', 1;
    UPDATE dbo.belgeler SET tur = @yeni WHERE tur = @eski;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Ayarlar', CONCAT(N'Belge türü yeniden adlandırıldı: ', @eski, N' → ', @yeni, N' (', @@ROWCOUNT, N' belge)'));
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_belge_tasi @kaynak INT, @hedef INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'delete'))
        THROW 50001, N'Kayıt birleştirmeyi yalnızca yönetici yapabilir.', 1;
    IF @kaynak = @hedef THROW 50002, N'Kaynak ve hedef kayıt aynı olamaz.', 1;
    DECLARE @sk NVARCHAR(100), @ak NVARCHAR(300), @sh NVARCHAR(100), @ah NVARCHAR(300), @n INT;
    SELECT @sk = sicil_no, @ak = adi_soyadi FROM dbo.personeller WHERE id = @kaynak;
    SELECT @sh = sicil_no, @ah = adi_soyadi FROM dbo.personeller WHERE id = @hedef;
    IF @ak IS NULL OR @ah IS NULL THROW 50002, N'Kayıt bulunamadı veya kapsamınız dışında.', 1;
    IF (SELECT COUNT(*) FROM dbo.belgeler WHERE personel_id IN (@kaynak, @hedef)) > 25
        THROW 50002, N'Birleşik kayıtta 25''ten fazla belge olurdu; önce bazı belgeleri silin.', 1;
    BEGIN TRAN;
    UPDATE dbo.belgeler SET personel_id = @hedef WHERE personel_id = @kaynak;
    SET @n = @@ROWCOUNT;
    IF @n > 0
    BEGIN
        INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, yeni_deger)
        VALUES (@hedef, @sh, @ah, N'birleştirme', N'Belgeler taşındı', CONCAT(@n, N' belge (', @sk, N' ', @ak, N' kaydından)'));
        INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id)
        VALUES (N'Birleştirme', CONCAT(@n, N' belge ', @sk, N' → ', @sh, N' kaydına taşındı'), @hedef);
    END;
    COMMIT;
    SELECT @n AS tasinan;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_talep_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'edit'))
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

CREATE OR ALTER PROCEDURE dbo.sp_talep_liste @son INT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @rol NVARCHAR(20) = (SELECT rol FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1);
    IF @rol IS NULL THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) t.id, t.talep_id, t.personel_id, t.tur, t.alanlar, t.durum, t.eposta, t.olusturma, t.gonderim, t.son_tarih,
           t.hatirlatma, t.son_hatirlatma, t.yanit_tarih,
           CASE WHEN EXISTS (SELECT 1 FROM dbo.fn_yetki(N'reveal')) THEN t.yanit END AS yanit,
           t.uygulama_tarih, t.uygulayan, t.notlar
    FROM dbo.bilgi_talepleri t
    WHERE t.id > @son AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = t.personel_id)
    ORDER BY t.id;
END;
GO

-- Kimlik: etkin yetki listesi de döner
CREATE OR ALTER PROCEDURE dbo.sp_ben AS
BEGIN
    SET NOCOUNT ON;
    SELECT ORIGINAL_LOGIN() AS hesap, k.ad, k.rol, k.kapsam_org_id, CAST(ISNULL(k.aktif, 0) AS bit) AS aktif,
           CAST(CASE WHEN k.id IS NULL THEN 0 ELSE 1 END AS bit) AS kayitli,
           (SELECT c.kod FROM dbo.yetki_kod c
              LEFT JOIN dbo.kullanici_yetki o ON o.kullanici_id = k.id AND o.kod = c.kod
              LEFT JOIN dbo.rol_yetki r ON r.rol = k.rol AND r.kod = c.kod
            WHERE k.aktif = 1 AND ISNULL(o.izin, CASE WHEN r.kod IS NULL THEN 0 ELSE 1 END) = 1
            FOR JSON PATH) AS yetkiler
    FROM (SELECT 1 AS x) d LEFT JOIN dbo.kullanicilar k ON k.hesap = ORIGINAL_LOGIN();
END;
GO

-- Kullanıcı yönetimi: yalnızca tüm-kurum yöneticisi
DROP PROCEDURE dbo.sp_kullanici_kaydet;
GO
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
    ORDER BY k.hesap;
END;
GO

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
GRANT EXECUTE ON dbo.sp_kullanici_yaz TO ozluk_kullanici;
GO

-- Kart rozeti: kayıtlı her kullanıcı, etkin kullanıcıların hesap/rol/kapsam bilgisini görür (kartta "Ad Soyad (DÜZENLEYİCİ)" için)
CREATE OR ALTER PROCEDURE dbo.sp_kullanici_rozet
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1) THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    SELECT k.hesap, k.rol, k.kapsam_org_id, k.aktif,
           CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.kullanici_yetki y WHERE y.kullanici_id = k.id) THEN 1 ELSE 0 END AS bit) AS ozel
    FROM dbo.kullanicilar k;
END;
GO
GRANT EXECUTE ON dbo.sp_kullanici_rozet TO ozluk_kullanici;
GO
