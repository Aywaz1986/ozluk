-- 018_degisiklik_talebi (Dilim 14b): personelin kendi kartında değişiklik talebi, yönetici/yetkili İK onayı.
-- Alan hakları ayarlarda: ayarlar.personel_alan_hak = [{"alan":"gsm_no","hak":"onayli"},...]; hak: gizli | kilitli | onayli (belirtilmeyen: kilitli, hassas alanlar gizli — arayüzde).
-- Personel yalnızca hakkı "onayli" olan alanlar için talep açabilir (sunucuda zorunlu). Onaylayan: yetki 'onay' (yönetici: rolden; diğerleri: kişiye özel).
-- Onay, kapsamdaki kişi için yapılır. Değerin kayda uygulanması istemcide mevcut personelYaz yoluyla yapılır (doğrulama, günlük, sürüm denetimi); ardından karar yordamı talebi kapatır.
-- Tabloya doğrudan izin yok; yordamlar EXECUTE AS OWNER ve satır düzeyi güvenlik ORIGINAL_LOGIN() ile işler.
-- SINANMADI: gerçek sunucuda docs/test-dilim-14b.md ile sınanmalı.

CREATE TABLE dbo.degisiklik_talepleri (
    id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_degisiklik_talepleri PRIMARY KEY,
    personel_id INT NOT NULL CONSTRAINT FK_degtalep_personel REFERENCES dbo.personeller(id) ON DELETE CASCADE,
    alan NVARCHAR(60) NOT NULL,
    eski_deger NVARCHAR(500) NULL,
    yeni_deger NVARCHAR(500) NULL,
    durum NVARCHAR(12) NOT NULL CONSTRAINT DF_degtalep_durum DEFAULT N'bekliyor'
        CONSTRAINT CK_degtalep_durum CHECK (durum IN (N'bekliyor', N'onaylandi', N'reddedildi', N'yerine')),
    talep_eden NVARCHAR(256) NOT NULL CONSTRAINT DF_degtalep_eden DEFAULT ORIGINAL_LOGIN(),
    talep_tarih DATETIME2(0) NOT NULL CONSTRAINT DF_degtalep_tarih DEFAULT SYSDATETIME(),
    karar_veren NVARCHAR(256) NULL,
    karar_tarih DATETIME2(0) NULL,
    gerekce NVARCHAR(300) NULL
);
CREATE INDEX IX_degtalep_personel ON dbo.degisiklik_talepleri(personel_id, durum);
GO

INSERT dbo.yetki_kod(kod, ad) VALUES (N'onay', N'Personel değişiklik taleplerini onaylama');
INSERT dbo.rol_yetki(rol, kod) VALUES (N'yonetici', N'onay');
GO

-- Personel: kendi kartı için talep gönder. @liste = [{"alan":"gsm_no","deger":"…","eski":"…"}]. Aynı alanın bekleyen eski talebi "yerine" olur.
CREATE PROCEDURE dbo.sp_degisiklik_gonder @liste NVARCHAR(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN(), @pid INT, @n INT;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h AND aktif = 1 AND rol = N'personel')
        THROW 50001, N'Değişiklik talebi yalnızca personel hesabından gönderilir.', 1;
    SELECT @pid = MIN(id) FROM dbo.personeller;   -- satır düzeyi güvenlik: yalnızca kendi satırı
    IF @pid IS NULL THROW 50001, N'Personel kaydınız bulunamadı.', 1;
    CREATE TABLE #l (alan NVARCHAR(60) NOT NULL PRIMARY KEY, yeni NVARCHAR(MAX) NULL, eski NVARCHAR(MAX) NULL);
    INSERT #l(alan, yeni, eski)
    SELECT alan, deger, eski FROM OPENJSON(@liste) WITH (alan NVARCHAR(60) '$.alan', deger NVARCHAR(MAX) '$.deger', eski NVARCHAR(MAX) '$.eski');
    SELECT @n = COUNT(*) FROM #l;
    IF @n = 0 THROW 50002, N'Değişiklik yok.', 1;
    IF @n > 40 THROW 50002, N'Tek seferde en çok 40 alan gönderilebilir.', 1;
    IF EXISTS (SELECT 1 FROM #l WHERE LEN(ISNULL(yeni, N'')) > 500 OR LEN(ISNULL(eski, N'')) > 500)
        THROW 50002, N'Değer en çok 500 karakter olabilir.', 1;
    IF EXISTS (SELECT 1 FROM #l l WHERE NOT EXISTS (SELECT 1 FROM sys.columns c WHERE c.object_id = OBJECT_ID(N'dbo.personeller') AND c.name = l.alan))
        THROW 50002, N'Geçersiz alan.', 1;
    IF EXISTS (SELECT 1 FROM #l WHERE alan IN (N'id', N'sicil_no', N'adi_soyadi', N'org_id', N'kullanici_adi', N'rv', N'foto'))
        THROW 50003, N'Bu alan değiştirilemez.', 1;
    DECLARE @kural NVARCHAR(MAX) = ISNULL((SELECT deger FROM dbo.ayarlar WHERE anahtar = N'personel_alan_hak'), N'[]');
    IF EXISTS (SELECT 1 FROM #l l WHERE NOT EXISTS (
            SELECT 1 FROM OPENJSON(@kural) WITH (alan NVARCHAR(60) '$.alan', hak NVARCHAR(12) '$.hak') j WHERE j.alan = l.alan AND j.hak = N'onayli'))
        THROW 50003, N'Bu alanı değiştirme hakkınız yok.', 1;
    BEGIN TRAN;
    UPDATE d SET durum = N'yerine' FROM dbo.degisiklik_talepleri d JOIN #l l ON l.alan = d.alan WHERE d.personel_id = @pid AND d.durum = N'bekliyor';
    INSERT dbo.degisiklik_talepleri(personel_id, alan, eski_deger, yeni_deger) SELECT @pid, alan, eski, yeni FROM #l;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Değişiklik talebi', @h + N': ' + CAST(@n AS NVARCHAR(10)) + N' alan onaya gönderildi');
    COMMIT;
    SELECT @n AS gonderilen;
END;
GO

-- Liste: personel kendi taleplerini, onay yetkisi olan kapsamındakileri görür. Bekleyenler + son 90 gün.
CREATE PROCEDURE dbo.sp_degisiklik_liste
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'personel')
       AND NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'onay'))
        THROW 50001, N'Değişiklik taleplerini görme yetkiniz yok.', 1;
    SELECT TOP (2000) d.id, d.personel_id, d.alan, d.eski_deger, d.yeni_deger, d.durum, d.talep_eden,
           CONVERT(varchar(19), d.talep_tarih, 120) AS talep_tarih, d.karar_veren, CONVERT(varchar(19), d.karar_tarih, 120) AS karar_tarih, d.gerekce
    FROM dbo.degisiklik_talepleri d
    WHERE (d.durum = N'bekliyor' OR d.talep_tarih > DATEADD(DAY, -90, SYSDATETIME()))
      AND d.durum <> N'yerine'
      AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = d.personel_id)
    ORDER BY d.id DESC;
END;
GO

-- Karar: onay yetkisi + kişinin yazma kapsamı. Kişi kendi talebini yalnızca yönetici onaylar.
CREATE PROCEDURE dbo.sp_degisiklik_karar @id INT, @karar NVARCHAR(12), @gerekce NVARCHAR(300)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN(), @pid INT, @eden NVARCHAR(256), @durum NVARCHAR(12), @ad NVARCHAR(200), @alan NVARCHAR(60);
    IF NOT EXISTS (SELECT 1 FROM dbo.fn_yetki(N'onay')) THROW 50001, N'Değişiklik onaylama yetkiniz yok.', 1;
    IF @karar NOT IN (N'onaylandi', N'reddedildi') THROW 50002, N'Geçersiz karar.', 1;
    SELECT @pid = d.personel_id, @eden = d.talep_eden, @durum = d.durum, @alan = d.alan, @ad = p.adi_soyadi
    FROM dbo.degisiklik_talepleri d JOIN dbo.personeller p ON p.id = d.personel_id CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE d.id = @id;
    IF @pid IS NULL THROW 50001, N'Talep bulunamadı ya da kapsamınız dışında.', 1;
    IF @durum <> N'bekliyor' THROW 50003, N'Bu talep zaten sonuçlanmış.', 1;
    IF @eden = @h AND NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h AND aktif = 1 AND rol = N'yonetici')
        THROW 50003, N'Kendi talebinizi kendiniz onaylayamazsınız.', 1;
    UPDATE dbo.degisiklik_talepleri SET durum = @karar, karar_veren = @h, karar_tarih = SYSDATETIME(), gerekce = NULLIF(LTRIM(RTRIM(@gerekce)), N'')
    WHERE id = @id AND durum = N'bekliyor';
    IF @@ROWCOUNT = 0 THROW 50003, N'Bu talep zaten sonuçlanmış.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Değişiklik kararı', @ad + N' / ' + @alan + N': ' + @karar);
END;
GO
GRANT EXECUTE ON dbo.sp_degisiklik_gonder TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_degisiklik_liste  TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_degisiklik_karar  TO ozluk_kullanici;
GO
