-- 027_satinalma_aktar (Dilim 35): Satın Almalar toplu ekleme (içe aktarma) ve mükerrer SAT birleştirme. Yalnız yönetici.
-- SINANMADI: gerçek sunucuda docs/test-dilim-35.md ile sınanmalı.

-- @satirlar: JSON dizi, her öğe SAT alanları (+ isteğe bağlı created_at ISO). @havuz: JSON dizi [{kategori,deger}]. Dönüş: eklenen sayısı.
CREATE PROCEDURE dbo.sp_sat_toplu_ekle @satirlar NVARCHAR(MAX), @havuz NVARCHAR(MAX) = NULL, @kaynak NVARCHAR(200) = NULL
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'İçe aktarma yalnızca yönetici içindir.', 1;
    IF ISJSON(@satirlar) <> 1 THROW 50002, N'Geçersiz satır listesi.', 1;
    DECLARE @n INT;
    BEGIN TRAN;
    INSERT dbo.satinalma(sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti, sehir, sat_aciklamasi,
        sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri, sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm, created_at)
    SELECT sat_bolgesi, sat_talep_tarihi, sorumlu_personel, sicil_no, onayci, seyahat_nedeni, sat_tarihi, olcu_birimi, sat_adeti, sehir, sat_aciklamasi,
        sat_firma, sat_tutari, para_birimi, masraf_yeri, pyp, ana_hesap, sorumlu_muhendis, sat_emri, sas_emri, ek_sat_emri, red_nedeni, cep_tel, e_mail, duzenleme_gcm,
        ISNULL(TRY_CONVERT(DATETIME2(0), created_at, 126), SYSUTCDATETIME())
    FROM OPENJSON(@satirlar) WITH (sat_bolgesi NVARCHAR(200), sat_talep_tarihi NVARCHAR(40), sorumlu_personel NVARCHAR(200), sicil_no NVARCHAR(50), onayci NVARCHAR(200),
        seyahat_nedeni NVARCHAR(200), sat_tarihi NVARCHAR(40), olcu_birimi NVARCHAR(100), sat_adeti NVARCHAR(50), sehir NVARCHAR(200), sat_aciklamasi NVARCHAR(MAX),
        sat_firma NVARCHAR(500), sat_tutari NVARCHAR(50), para_birimi NVARCHAR(50), masraf_yeri NVARCHAR(100), pyp NVARCHAR(200), ana_hesap NVARCHAR(100),
        sorumlu_muhendis NVARCHAR(200), sat_emri NVARCHAR(100), sas_emri NVARCHAR(100), ek_sat_emri NVARCHAR(100), red_nedeni NVARCHAR(500),
        cep_tel NVARCHAR(50), e_mail NVARCHAR(320), duzenleme_gcm NVARCHAR(MAX), created_at NVARCHAR(40));
    SET @n = @@ROWCOUNT;

    -- Kayıtlarda kullanılan değerler + kaynaktaki havuz değerleri havuza eklenir
    INSERT dbo.sat_havuz(kategori, deger)
    SELECT DISTINCT v.k, LTRIM(RTRIM(v.d)) FROM dbo.satinalma a
    CROSS APPLY (VALUES (N'bolge', a.sat_bolgesi), (N'seyahat_nedeni', a.seyahat_nedeni), (N'olcu_birimi', a.olcu_birimi), (N'sehir', a.sehir),
                        (N'para_birimi', a.para_birimi), (N'merkezi_srm', a.sorumlu_muhendis)) v(k, d)
    WHERE a.silindi_zaman IS NULL AND LTRIM(RTRIM(ISNULL(v.d, N''))) <> N''
      AND NOT EXISTS (SELECT 1 FROM dbo.sat_havuz h WHERE h.kategori = v.k AND h.deger = LTRIM(RTRIM(v.d)));
    IF @havuz IS NOT NULL AND ISJSON(@havuz) = 1
        INSERT dbo.sat_havuz(kategori, deger)
        SELECT DISTINCT o.kategori, LTRIM(RTRIM(o.deger)) FROM OPENJSON(@havuz) WITH (kategori NVARCHAR(30), deger NVARCHAR(200)) o
        WHERE o.kategori IN (N'bolge', N'seyahat_nedeni', N'olcu_birimi', N'sehir', N'para_birimi', N'merkezi_srm') AND LTRIM(RTRIM(ISNULL(o.deger, N''))) <> N''
          AND NOT EXISTS (SELECT 1 FROM dbo.sat_havuz h WHERE h.kategori = o.kategori AND h.deger = LTRIM(RTRIM(o.deger)));
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Satın alma içe aktar', CAST(@n AS NVARCHAR(10)) + N' kayıt' + ISNULL(N' — ' + @kaynak, N''));
    COMMIT;
    SELECT @n AS eklenen;
END;
GO

-- @ops: JSON dizi [{ "ana": id, "sil": [id,...], "alanlar": {SAT alanları + duzenleme_gcm}, "etiket": "SAT no" }]. Hepsi tek işlemde; biri başarısızsa hiçbiri uygulanmaz.
CREATE PROCEDURE dbo.sp_sat_birlestir @ops NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_sat_rol() WHERE rol = N'yonetici') THROW 50001, N'Birleştirme yalnızca yönetici içindir.', 1;
    IF ISJSON(@ops) <> 1 THROW 50002, N'Geçersiz birleştirme listesi.', 1;
    DECLARE @g TABLE (n INT IDENTITY(1,1), ana INT, sil NVARCHAR(MAX), alanlar NVARCHAR(MAX), etiket NVARCHAR(200));
    INSERT @g(ana, sil, alanlar, etiket)
    SELECT ana, sil, alanlar, etiket FROM OPENJSON(@ops) WITH (ana INT '$.ana', sil NVARCHAR(MAX) '$.sil' AS JSON, alanlar NVARCHAR(MAX) '$.alanlar' AS JSON, etiket NVARCHAR(200) '$.etiket');
    DECLARE @i INT = 1, @max INT = (SELECT COUNT(*) FROM @g), @ana INT, @sil NVARCHAR(MAX), @al NVARCHAR(MAX), @et NVARCHAR(200), @silinen INT = 0;
    BEGIN TRAN;
    WHILE @i <= @max
    BEGIN
        SELECT @ana = ana, @sil = sil, @al = alanlar, @et = etiket FROM @g WHERE n = @i;
        IF @ana IS NULL OR ISJSON(@al) <> 1 OR ISJSON(@sil) <> 1 THROW 50002, N'Geçersiz birleştirme grubu.', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.satinalma WHERE id = @ana AND silindi_zaman IS NULL) THROW 50002, N'Ana kayıt bulunamadı (başka biri silmiş olabilir). Listeyi yenileyin.', 1;
        IF EXISTS (SELECT 1 FROM OPENJSON(@sil) WITH (id INT '$') WHERE id = @ana) THROW 50002, N'Ana kayıt silinecekler arasında olamaz.', 1;
        UPDATE s SET sat_bolgesi = a.sat_bolgesi, sat_talep_tarihi = a.sat_talep_tarihi, sorumlu_personel = a.sorumlu_personel, sicil_no = a.sicil_no, onayci = a.onayci,
            seyahat_nedeni = a.seyahat_nedeni, sat_tarihi = a.sat_tarihi, olcu_birimi = a.olcu_birimi, sat_adeti = a.sat_adeti, sehir = a.sehir, sat_aciklamasi = a.sat_aciklamasi,
            sat_firma = a.sat_firma, sat_tutari = a.sat_tutari, para_birimi = a.para_birimi, masraf_yeri = a.masraf_yeri, pyp = a.pyp, ana_hesap = a.ana_hesap,
            sorumlu_muhendis = a.sorumlu_muhendis, sat_emri = a.sat_emri, sas_emri = a.sas_emri, ek_sat_emri = a.ek_sat_emri, red_nedeni = a.red_nedeni,
            cep_tel = a.cep_tel, e_mail = a.e_mail, duzenleme_gcm = a.duzenleme_gcm, updated_at = SYSUTCDATETIME()
        FROM dbo.satinalma s
        CROSS APPLY OPENJSON(@al) WITH (sat_bolgesi NVARCHAR(200), sat_talep_tarihi NVARCHAR(40), sorumlu_personel NVARCHAR(200), sicil_no NVARCHAR(50), onayci NVARCHAR(200),
            seyahat_nedeni NVARCHAR(200), sat_tarihi NVARCHAR(40), olcu_birimi NVARCHAR(100), sat_adeti NVARCHAR(50), sehir NVARCHAR(200), sat_aciklamasi NVARCHAR(MAX),
            sat_firma NVARCHAR(500), sat_tutari NVARCHAR(50), para_birimi NVARCHAR(50), masraf_yeri NVARCHAR(100), pyp NVARCHAR(200), ana_hesap NVARCHAR(100),
            sorumlu_muhendis NVARCHAR(200), sat_emri NVARCHAR(100), sas_emri NVARCHAR(100), ek_sat_emri NVARCHAR(100), red_nedeni NVARCHAR(500),
            cep_tel NVARCHAR(50), e_mail NVARCHAR(320), duzenleme_gcm NVARCHAR(MAX)) a
        WHERE s.id = @ana;
        UPDATE dbo.satinalma SET silindi_zaman = SYSUTCDATETIME(), silen = ORIGINAL_LOGIN()
        WHERE silindi_zaman IS NULL AND id IN (SELECT id FROM OPENJSON(@sil) WITH (id INT '$'));
        SET @silinen += @@ROWCOUNT;
        INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Satın alma birleştir', N'SAT ' + ISNULL(@et, N'') + N': kayıtlar #' + CAST(@ana AS NVARCHAR(12)) + N' ile birleştirildi', @ana);
        SET @i += 1;
    END;
    COMMIT;
    SELECT @max AS grup, @silinen AS silinen;
END;
GO

GRANT EXECUTE ON dbo.sp_sat_toplu_ekle TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_sat_birlestir  TO ozluk_kullanici;
GO
