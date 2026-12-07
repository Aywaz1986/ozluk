-- 026_satinalma (Dilim 34): Satın Almalar sekmesi (SAT takip aracının Özlük'e taşınması).
-- Tablolara kullanıcının doğrudan izni yoktur; yordamlar EXECUTE AS OWNER çalışır, rol ORIGINAL_LOGIN() ile dbo.kullanicilar'dan denetlenir.
-- Görme: yonetici + ik. Yazma (ekle/düzenle/kopyala/sil/havuz): yalnız yonetici (tüm kurum kapsamı şart değil, rol yeterli).
-- Alanlar SAT v16 ile aynı adlı ve METİN tutulur (tarih ISO gg, tutar/adet standart sayı; standart dışı eski değer olduğu gibi korunur).
-- Silme yumuşaktır (silindi_zaman). Personel: Özlük personel listesinden seçilir (ad metin olarak saklanır, yabancı anahtar yok).
-- SINANMADI: gerçek sunucuda docs/test-dilim-34.md ile sınanmalı.

CREATE TABLE dbo.satinalma (
    id                INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_satinalma PRIMARY KEY,
    sat_bolgesi       NVARCHAR(200)  NULL,
    sat_talep_tarihi  NVARCHAR(40)   NULL,
    sorumlu_personel  NVARCHAR(200)  NULL,
    sicil_no          NVARCHAR(50)   NULL,
    onayci            NVARCHAR(200)  NULL,
    seyahat_nedeni    NVARCHAR(200)  NULL,   -- arayüzde "SAT Türü"
    sat_tarihi        NVARCHAR(40)   NULL,
    olcu_birimi       NVARCHAR(100)  NULL,
    sat_adeti         NVARCHAR(50)   NULL,
    sehir             NVARCHAR(200)  NULL,
    sat_aciklamasi    NVARCHAR(MAX)  NULL,
    sat_firma         NVARCHAR(500)  NULL,
    sat_tutari        NVARCHAR(50)   NULL,
    para_birimi       NVARCHAR(50)   NULL,
    masraf_yeri       NVARCHAR(100)  NULL,
    pyp               NVARCHAR(200)  NULL,
    ana_hesap         NVARCHAR(100)  NULL,
    sorumlu_muhendis  NVARCHAR(200)  NULL,   -- arayüzde "Merkezi Satınalma SRM"
    sat_emri          NVARCHAR(100)  NULL,
    sas_emri          NVARCHAR(100)  NULL,
    ek_sat_emri       NVARCHAR(100)  NULL,
    red_nedeni        NVARCHAR(500)  NULL,
    cep_tel           NVARCHAR(50)   NULL,
    e_mail            NVARCHAR(320)  NULL,
    duzenleme_gcm     NVARCHAR(MAX)  NULL,
    created_at        DATETIME2(0)   NOT NULL CONSTRAINT DF_satinalma_c DEFAULT SYSUTCDATETIME(),
    updated_at        DATETIME2(0)   NOT NULL CONSTRAINT DF_satinalma_u DEFAULT SYSUTCDATETIME(),
    silindi_zaman     DATETIME2(0)   NULL,
    silen             NVARCHAR(256)  NULL,
    rv                ROWVERSION     NOT NULL
);
GO
CREATE INDEX IX_satinalma_silindi ON dbo.satinalma(silindi_zaman);
GO
CREATE TABLE dbo.sat_havuz (
    id        INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_sat_havuz PRIMARY KEY,
    kategori  NVARCHAR(30)  NOT NULL,
    deger     NVARCHAR(200) NOT NULL,
    CONSTRAINT CK_sat_havuz_kat CHECK (kategori IN (N'bolge', N'seyahat_nedeni', N'olcu_birimi', N'sehir', N'para_birimi', N'merkezi_srm')),
    CONSTRAINT UQ_sat_havuz UNIQUE (kategori, deger)
);
GO

-- Yetki ölçütü: görme = yonetici/ik (aktif kullanıcı); yazma = yonetici
CREATE FUNCTION dbo.fn_sat_rol() RETURNS TABLE
AS RETURN SELECT rol FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol IN (N'yonetici', N'ik');
GO

-- Tüm kayıtlar + havuz tek JSON: {"satirlar":[...],"havuz":[...],"rol":"..."}
CREATE PROCEDURE dbo.sp_sat_yukle
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @rol NVARCHAR(20) = (SELECT TOP 1 rol FROM dbo.fn_sat_rol());
    IF @rol IS NULL THROW 50001, N'Satın Almalar için yetkiniz yok.', 1;
    SELECT
      (SELECT id, sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti,
              sehir, sat_aciklamasi, sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri,
              sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm,
              CONVERT(NVARCHAR(30), created_at, 126) AS created_at, CONVERT(NVARCHAR(30), updated_at, 126) AS updated_at,
              CONVERT(VARCHAR(40), CONVERT(VARBINARY(8), rv), 1) AS rv
       FROM dbo.satinalma WHERE silindi_zaman IS NULL ORDER BY id FOR JSON PATH) AS satirlar,
      (SELECT kategori, deger FROM dbo.sat_havuz ORDER BY kategori, deger FOR JSON PATH) AS havuz,
      @rol AS rol
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER;
END;
GO

-- Ekle/güncelle. @id NULL = yeni. @rv güncellemede okunan sürüm (CONVERT(...,1) metni); uyuşmazsa çakışma.
-- @alanlar JSON nesnesi: SAT alan adları. Kullanılan havuz değerleri otomatik havuza eklenir (SAT davranışı).
-- Dönüş: id, rv
CREATE PROCEDURE dbo.sp_sat_kaydet @id INT, @rv NVARCHAR(40), @alanlar NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Satın alma kaydı ekleme/düzenleme yalnızca yönetici içindir.', 1;
    IF ISJSON(@alanlar) <> 1 THROW 50002, N'Geçersiz alan listesi.', 1;
    DECLARE @firma NVARCHAR(500) = LTRIM(RTRIM(JSON_VALUE(@alanlar, '$.sat_firma'))), @kisi NVARCHAR(200) = LTRIM(RTRIM(JSON_VALUE(@alanlar, '$.sorumlu_personel')));
    IF ISNULL(@kisi, N'') = N'' THROW 50002, N'Sorumlu personel zorunludur.', 1;
    IF ISNULL(@firma, N'') = N'' THROW 50002, N'Firma / Kurum / Kuruluş zorunludur.', 1;

    DECLARE @a TABLE (sat_bolgesi NVARCHAR(200), sat_talep_tarihi NVARCHAR(40), sorumlu_personel NVARCHAR(200), sicil_no NVARCHAR(50), onayci NVARCHAR(200),
        seyahat_nedeni NVARCHAR(200), sat_tarihi NVARCHAR(40), olcu_birimi NVARCHAR(100), sat_adeti NVARCHAR(50), sehir NVARCHAR(200), sat_aciklamasi NVARCHAR(MAX),
        sat_firma NVARCHAR(500), sat_tutari NVARCHAR(50), para_birimi NVARCHAR(50), masraf_yeri NVARCHAR(100), pyp NVARCHAR(200), ana_hesap NVARCHAR(100),
        sorumlu_muhendis NVARCHAR(200), sat_emri NVARCHAR(100), sas_emri NVARCHAR(100), ek_sat_emri NVARCHAR(100), red_nedeni NVARCHAR(500),
        cep_tel NVARCHAR(50), e_mail NVARCHAR(320), duzenleme_gcm NVARCHAR(MAX));
    INSERT @a SELECT sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti, sehir, sat_aciklamasi,
        sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri, sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm
    FROM OPENJSON(@alanlar) WITH (sat_bolgesi NVARCHAR(200), sat_talep_tarihi NVARCHAR(40), sorumlu_personel NVARCHAR(200), sicil_no NVARCHAR(50), onayci NVARCHAR(200),
        seyahat_nedeni NVARCHAR(200), sat_tarihi NVARCHAR(40), olcu_birimi NVARCHAR(100), sat_adeti NVARCHAR(50), sehir NVARCHAR(200), sat_aciklamasi NVARCHAR(MAX),
        sat_firma NVARCHAR(500), sat_tutari NVARCHAR(50), para_birimi NVARCHAR(50), masraf_yeri NVARCHAR(100), pyp NVARCHAR(200), ana_hesap NVARCHAR(100),
        sorumlu_muhendis NVARCHAR(200), sat_emri NVARCHAR(100), sas_emri NVARCHAR(100), ek_sat_emri NVARCHAR(100), red_nedeni NVARCHAR(500),
        cep_tel NVARCHAR(50), e_mail NVARCHAR(320), duzenleme_gcm NVARCHAR(MAX));

    BEGIN TRAN;
    IF @id IS NULL
    BEGIN
        INSERT dbo.satinalma(sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti, sehir, sat_aciklamasi,
            sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri, sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm)
        SELECT sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti, sehir, sat_aciklamasi,
            sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri, sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm FROM @a;
        SET @id = CAST(SCOPE_IDENTITY() AS INT);
        INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Satın alma ekle', @firma + N' — ' + @kisi, @id);
    END
    ELSE
    BEGIN
        UPDATE s SET sat_bolgesi = a.sat_bolgesi, sat_talep_tarihi = a.sat_talep_tarihi, sorumlu_personel = a.sorumlu_personel, sicil_no = a.sicil_no, onayci = a.onayci,
            seyahat_nedeni = a.seyahat_nedeni, sat_tarihi = a.sat_tarihi, olcu_birimi = a.olcu_birimi, sat_adeti = a.sat_adeti, sehir = a.sehir, sat_aciklamasi = a.sat_aciklamasi,
            sat_firma = a.sat_firma, sat_tutari = a.sat_tutari, para_birimi = a.para_birimi, masraf_yeri = a.masraf_yeri, pyp = a.pyp, ana_hesap = a.ana_hesap,
            sorumlu_muhendis = a.sorumlu_muhendis, sat_emri = a.sat_emri, sas_emri = a.sas_emri, ek_sat_emri = a.ek_sat_emri, red_nedeni = a.red_nedeni,
            cep_tel = a.cep_tel, e_mail = a.e_mail, duzenleme_gcm = a.duzenleme_gcm, updated_at = SYSUTCDATETIME()
        FROM dbo.satinalma s CROSS JOIN @a a
        WHERE s.id = @id AND s.silindi_zaman IS NULL AND (@rv IS NULL OR s.rv = CONVERT(BINARY(8), @rv, 1));
        IF @@ROWCOUNT = 0
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.satinalma WHERE id = @id AND silindi_zaman IS NULL)
                THROW 50003, N'Kayıt başka biri tarafından değiştirilmiş. Listeyi yenileyip tekrar deneyin.', 1;
            THROW 50002, N'Kayıt bulunamadı (silinmiş olabilir).', 1;
        END;
        INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Satın alma güncelle', @firma + N' — ' + @kisi, @id);
    END;

    -- Kullanılan değerler havuza eklenir
    INSERT dbo.sat_havuz(kategori, deger)
    SELECT DISTINCT v.k, LTRIM(RTRIM(v.d)) FROM @a a
    CROSS APPLY (VALUES (N'bolge', a.sat_bolgesi), (N'seyahat_nedeni', a.seyahat_nedeni), (N'olcu_birimi', a.olcu_birimi), (N'sehir', a.sehir),
                        (N'para_birimi', a.para_birimi), (N'merkezi_srm', a.sorumlu_muhendis)) v(k, d)
    WHERE LTRIM(RTRIM(ISNULL(v.d, N''))) <> N''
      AND NOT EXISTS (SELECT 1 FROM dbo.sat_havuz h WHERE h.kategori = v.k AND h.deger = LTRIM(RTRIM(v.d)));
    COMMIT;
    SELECT @id AS id, CONVERT(VARCHAR(40), CONVERT(VARBINARY(8), rv), 1) AS rv FROM dbo.satinalma WHERE id = @id;
END;
GO

CREATE PROCEDURE dbo.sp_sat_sil @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Satın alma kaydı silme yalnızca yönetici içindir.', 1;
    BEGIN TRAN;
    UPDATE dbo.satinalma SET silindi_zaman = SYSUTCDATETIME(), silen = ORIGINAL_LOGIN() WHERE id = @id AND silindi_zaman IS NULL;
    IF @@ROWCOUNT = 0 THROW 50002, N'Kayıt bulunamadı veya zaten silinmiş.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id)
    SELECT N'Satın alma sil', ISNULL(sat_firma, N'') + N' — ' + ISNULL(sorumlu_personel, N''), id FROM dbo.satinalma WHERE id = @id;
    COMMIT;
END;
GO

-- Havuz: @ops JSON dizi [{"t":"e"|"s","kategori":"bolge","deger":"..."}]  (e=ekle, s=sil)
CREATE PROCEDURE dbo.sp_sat_havuz_yaz @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Havuz düzenleme yalnızca yönetici içindir.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz işlem listesi.', 1;
    DECLARE @o TABLE (t CHAR(1), kategori NVARCHAR(30), deger NVARCHAR(200));
    INSERT @o SELECT t, kategori, LTRIM(RTRIM(deger)) FROM OPENJSON(@ops) WITH (t CHAR(1), kategori NVARCHAR(30), deger NVARCHAR(200));
    IF EXISTS (SELECT 1 FROM @o WHERE t NOT IN ('e', 's') OR t IS NULL OR ISNULL(deger, N'') = N'') THROW 50002, N'Geçersiz havuz işlemi.', 1;
    IF EXISTS (SELECT 1 FROM @o WHERE kategori NOT IN (N'bolge', N'seyahat_nedeni', N'olcu_birimi', N'sehir', N'para_birimi', N'merkezi_srm') OR kategori IS NULL)
        THROW 50002, N'Geçersiz havuz kategorisi.', 1;
    BEGIN TRAN;
    DELETE h FROM dbo.sat_havuz h JOIN @o o ON o.t = 's' AND o.kategori = h.kategori AND o.deger = h.deger;
    INSERT dbo.sat_havuz(kategori, deger)
    SELECT DISTINCT o.kategori, o.deger FROM @o o WHERE o.t = 'e' AND NOT EXISTS (SELECT 1 FROM dbo.sat_havuz h WHERE h.kategori = o.kategori AND h.deger = o.deger);
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Satın alma havuz', ORIGINAL_LOGIN() + N': ' + CAST((SELECT COUNT(*) FROM @o) AS NVARCHAR(10)) + N' havuz işlemi');
    COMMIT;
END;
GO

GRANT EXECUTE ON dbo.sp_sat_yukle      TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_sat_kaydet     TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_sat_sil        TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_sat_havuz_yaz  TO ozluk_kullanici;
GO
