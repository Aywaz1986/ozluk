-- 007_belge_foto: belgeler tablosuna kullanıcının doğrudan izni yoktur; erişim yalnızca bu yordamlarla ve satır kapsamı denetimiyle olur.
-- Yordamlar EXECUTE AS OWNER çalışır; kapsam ve rol denetimi ORIGINAL_LOGIN() ile (fn_kapsam) yapılır.
-- Fotoğraflar personeller.foto sütunundan doğrudan okunur (SELECT izni ve satır düzeyi güvenlik zaten var).
-- SINANMADI: gerçek sunucuda docs/test-dilim-7.md ile sınanmalı.

-- Üst bilgi (veri sütunu olmadan), kapsamdaki kişilerin belgeleri, id sırasıyla sayfa sayfa
CREATE PROCEDURE dbo.sp_belge_meta @son INT, @adet INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1) THROW 50001, N'Kayıtlı kullanıcı değilsiniz.', 1;
    IF @adet IS NULL OR @adet < 1 OR @adet > 5000 SET @adet = 2000;
    SELECT TOP (@adet) b.id, b.personel_id, b.tur, b.baslik, b.dosya_adi, b.mime, b.boyut, b.asil_boyut, b.tarih, b.yukleyen
    FROM dbo.belgeler b
    WHERE b.id > @son AND EXISTS (SELECT 1 FROM dbo.personeller p WHERE p.id = b.personel_id)
    ORDER BY b.id;
END;
GO

-- İçerik: yalnızca yönetici ve İK (arayüzdeki "reveal"); görüntüleme günlüğe yazılır
CREATE PROCEDURE dbo.sp_belge_veri @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol IN (N'yonetici', N'ik'))
        THROW 50001, N'Belge içeriğini görme yetkiniz yok.', 1;
    DECLARE @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @sicil NVARCHAR(100), @ad NVARCHAR(300);
    SELECT @pid = b.personel_id, @tur = b.tur, @baslik = b.baslik, @sicil = p.sicil_no, @ad = p.adi_soyadi
    FROM dbo.belgeler b JOIN dbo.personeller p ON p.id = b.personel_id WHERE b.id = @id;
    IF @pid IS NULL THROW 50002, N'Belge bulunamadı veya kapsamınız dışında.', 1;
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge görüntüleme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik), @pid);
    SELECT veri, mime, dosya_adi, baslik FROM dbo.belgeler WHERE id = @id;
END;
GO

CREATE PROCEDURE dbo.sp_belge_ekle @pid INT, @tur NVARCHAR(100), @baslik NVARCHAR(300), @dosya_adi NVARCHAR(300), @mime NVARCHAR(100),
    @asil_boyut INT, @veri VARBINARY(MAX)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @sicil NVARCHAR(100), @ad NVARCHAR(300), @id INT, @tarih NVARCHAR(40) = CONVERT(NVARCHAR(16), SYSDATETIME(), 120);
    SELECT @sicil = p.sicil_no, @ad = p.adi_soyadi FROM dbo.personeller p CROSS APPLY dbo.fn_kapsam(p.org_id, 1) k WHERE p.id = @pid;
    IF @ad IS NULL THROW 50001, N'Bu kayda belge ekleme yetkiniz yok.', 1;
    IF @veri IS NULL OR DATALENGTH(@veri) = 0 OR DATALENGTH(@veri) > 6291456 THROW 50002, N'Belge boş veya çok büyük (en çok 6 MB).', 1;
    IF @mime NOT IN (N'application/pdf', N'image/jpeg', N'image/png', N'image/webp') THROW 50002, N'Yalnızca PDF, JPG, PNG, WEBP.', 1;
    IF (SELECT COUNT(*) FROM dbo.belgeler WHERE personel_id = @pid) >= 25 THROW 50002, N'Bir kayda en çok 25 belge eklenebilir.', 1;
    BEGIN TRAN;
    INSERT dbo.belgeler(personel_id, tur, baslik, dosya_adi, mime, boyut, asil_boyut, tarih, yukleyen, veri)
    VALUES (@pid, @tur, @baslik, @dosya_adi, @mime, DATALENGTH(@veri), @asil_boyut, @tarih, ORIGINAL_LOGIN(), @veri);
    SET @id = SCOPE_IDENTITY();
    INSERT dbo.personel_degisiklik(personel_id, sicil_no, adi_soyadi, islem, alan, yeni_deger)
    VALUES (@pid, @sicil, @ad, N'belge', N'Belge eklendi: ' + @tur, CONCAT(@baslik, N' (', @dosya_adi, N')'));
    INSERT dbo.islem_log(islem_turu, aciklama, ilgili_kayit_id) VALUES (N'Belge ekleme', CONCAT(@sicil, N' ', @ad, N': ', @tur, N' — ', @baslik), @pid);
    COMMIT;
    SELECT @id AS id, @tarih AS tarih, ORIGINAL_LOGIN() AS yukleyen, CAST(DATALENGTH(@veri) AS INT) AS boyut;
END;
GO

-- Silme yalnızca yönetici (arayüzdeki "delete")
CREATE PROCEDURE dbo.sp_belge_sil @id INT
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici') THROW 50001, N'Belge silmeyi yalnızca yönetici yapabilir.', 1;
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

-- Belge türünü toplu yeniden adlandırma (arayüzdeki "admin": yalnızca yönetici)
CREATE PROCEDURE dbo.sp_belge_tur_degistir @eski NVARCHAR(100), @yeni NVARCHAR(100)
WITH EXECUTE AS OWNER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND aktif = 1 AND rol = N'yonetici' AND kapsam_org_id IS NULL)
        THROW 50001, N'Belge türünü yalnızca tüm kurum kapsamlı yönetici değiştirebilir.', 1;
    IF ISNULL(LTRIM(RTRIM(@yeni)), N'') = N'' OR LEN(@yeni) > 100 THROW 50002, N'Geçersiz tür adı.', 1;
    UPDATE dbo.belgeler SET tur = @yeni WHERE tur = @eski;
    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Ayarlar', CONCAT(N'Belge türü yeniden adlandırıldı: ', @eski, N' → ', @yeni, N' (', @@ROWCOUNT, N' belge)'));
END;
GO

GRANT EXECUTE ON dbo.sp_belge_meta        TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_veri        TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_ekle        TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_sil         TO ozluk_kullanici;
GRANT EXECUTE ON dbo.sp_belge_tur_degistir TO ozluk_kullanici;
GO
