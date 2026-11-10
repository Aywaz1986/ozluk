-- 021_dosya_talebi (Dilim 14d): personelin kendi kartı için fotoğraf / belge yükleme talebi; yönetici (onay yetkisi) onaylayınca yayına girer.
-- Talep, 14b'deki degisiklik_talepleri satırıdır: alan = 'foto' ya da 'belge:<tür>', yeni_deger = dosya adı. Dosya baytları talep_dosyalari'nda bekler
-- ve karar verilince (onay ya da ret) silinir. Onayda dosya, onaylayanın istemcisinde mevcut belgeEkle / belgeSurumEkle / fotoğraf yoluyla işlenir.
-- Hak: ayarlar.personel_belge_hak = {"foto":true,"turler":["Diploma",...]} (yoksa kimse yükleyemez). Tabloya doğrudan izin yok.
-- SINANMADI: gerçek sunucuda docs/test-dilim-14d.md ile sınanmalı.

CREATE TABLE dbo.talep_dosyalari (
    talep_id INT NOT NULL CONSTRAINT PK_talep_dosyalari PRIMARY KEY CONSTRAINT FK_talepdosya_talep REFERENCES dbo.degisiklik_talepleri(id) ON DELETE CASCADE,
    dosya_adi NVARCHAR(300) NULL,
    mime NVARCHAR(100) NOT NULL,
    boyut INT NOT NULL,
    veri VARBINARY(MAX) NOT NULL
);
GO

-- Personel: @alan = 'foto' | 'belge:<tür>'. Aynı alanın bekleyen eski talebi 'yerine' olur (dosyası silinir).
CREATE PROCEDURE dbo.sp_dosya_talep_gonder @alan NVARCHAR(60), @dosya_adi NVARCHAR(300), @mime NVARCHAR(100), @veri VARBINARY(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN(), @pid INT, @kural NVARCHAR(MAX), @tur NVARCHAR(100), @id INT;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = @h AND aktif = 1 AND rol = N'personel')
        THROW 50001, N'Dosya talebi yalnızca personel hesabından gönderilir.', 1;
    SELECT @pid = MIN(id) FROM dbo.personeller;   -- satır düzeyi güvenlik: yalnızca kendi satırı
    IF @pid IS NULL THROW 50001, N'Personel kaydınız bulunamadı.', 1;
    IF @veri IS NULL OR DATALENGTH(@veri) = 0 THROW 50002, N'Dosya boş.', 1;
    IF @mime NOT IN (N'application/pdf', N'image/jpeg', N'image/png', N'image/webp') THROW 50002, N'Yalnızca PDF, JPG, PNG veya WEBP yüklenebilir.', 1;
    IF DATALENGTH(@veri) > 6 * 1024 * 1024 THROW 50002, N'Dosya en çok 6 MB olabilir.', 1;
    SET @kural = ISNULL((SELECT deger FROM dbo.ayarlar WHERE anahtar = N'personel_belge_hak'), N'{}');
    IF @alan = N'foto'
    BEGIN
        IF ISNULL(JSON_VALUE(@kural, N'$.foto'), N'false') <> N'true' THROW 50003, N'Fotoğraf yükleme hakkınız yok.', 1;
        IF @mime = N'application/pdf' OR DATALENGTH(@veri) > 2 * 1024 * 1024 THROW 50002, N'Fotoğraf resim olmalı ve en çok 2 MB olabilir.', 1;
    END
    ELSE IF @alan LIKE N'belge:%'
    BEGIN
        SET @tur = SUBSTRING(@alan, 7, 100);
        IF NOT EXISTS (SELECT 1 FROM OPENJSON(@kural, N'$.turler') WITH (t NVARCHAR(100) '$') WHERE t = @tur)
            THROW 50003, N'Bu belge türünü yükleme hakkınız yok.', 1;
    END
    ELSE THROW 50002, N'Geçersiz alan.', 1;
    BEGIN TRAN;
    DELETE f FROM dbo.talep_dosyalari f JOIN dbo.degisiklik_talepleri d ON d.id = f.talep_id WHERE d.personel_id = @pid AND d.alan = @alan AND d.durum = N'bekliyor';
    UPDATE dbo.degisiklik_talepleri SET durum = N'yerine' WHERE personel_id = @pid AND alan = @alan AND durum = N'bekliyor';
    INSERT dbo.degisiklik_talepleri(personel_id, alan, eski_deger, yeni_deger) VALUES (@pid, @alan, NULL, LEFT(@dosya_adi, 500));
    SET @id = SCOPE_IDENTITY();
    INSERT dbo.talep_dosyalari(talep_id, dosya_adi, mime, boyut, veri) VALUES (@id, @dosya_adi, @mime, DATALENGTH(@veri), @veri);
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Dosya talebi', @h + N': ' + @alan + N' onaya gönderildi');
    COMMIT;
    SELECT @id AS id;
END;
GO

-- Dosya baytları: talebi açan personel ya da onay yetkisi olup kişi kapsamındaki kullanıcı.
CREATE PROCEDURE dbo.sp_dosya_talep_veri @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @h NVARCHAR(256) = ORIGINAL_LOGIN();
    IF NOT EXISTS (SELECT 1 FROM dbo.degisiklik_talepleri d
                   JOIN dbo.personeller p ON p.id = d.personel_id   -- satır düzeyi güvenlik: yalnızca görebildiği kişiler
                   WHERE d.id = @id AND (d.talep_eden = @h OR EXISTS (SELECT 1 FROM dbo.fn_yetki(N'onay'))))
        THROW 50001, N'Bu talebin dosyasını görme yetkiniz yok.', 1;
    SELECT f.dosya_adi, f.mime, f.veri FROM dbo.talep_dosyalari f WHERE f.talep_id = @id;
END;
GO

-- Karar: 018'deki gövde aynı; karar verilince bekleyen dosya silinir.
CREATE OR ALTER PROCEDURE dbo.sp_degisiklik_karar @id INT, @karar NVARCHAR(12), @gerekce NVARCHAR(300)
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
    BEGIN TRAN;
    UPDATE dbo.degisiklik_talepleri SET durum = @karar, karar_veren = @h, karar_tarih = SYSDATETIME(), gerekce = NULLIF(LTRIM(RTRIM(@gerekce)), N'')
    WHERE id = @id AND durum = N'bekliyor';
    IF @@ROWCOUNT = 0 THROW 50003, N'Bu talep zaten sonuçlanmış.', 1;
    DELETE dbo.talep_dosyalari WHERE talep_id = @id;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Değişiklik kararı', @ad + N' / ' + @alan + N': ' + @karar);
    COMMIT;
END;
GO
GRANT EXECUTE ON dbo.sp_dosya_talep_gonder TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_dosya_talep_veri   TO ozluk_kullanici;
GO
