/* =====================================================================
   Özlük — TEST VERİSİNİ TEMİZLE (taşıma öncesi, bir kez)             SINANMADI
   ---------------------------------------------------------------------
   Siler : personeller (fotoğraflar dahil), belgeler, bilgi talepleri, değişiklik geçmişi, işlem günlüğü,
           organizasyon birimleri, özel alan tanımları ve ek_N sütunları, ortak ayarlar (dbo.ayarlar),
           kişisel tercihler (dbo.kullanici_ayar). Alanlar, birimler ve ayarlar içe aktarma ile yeniden gelir.
   Korur : kullanıcılar ve yetkileri (dbo.kullanicilar, kullanici_yetki), rol/yetki tanımları, şema ve sürüm kayıtları
           (sema_surumleri, uygulama_ayar).
   Kapsamı silinen birimlere bağlı kullanıcılar PASİFE alınır (yetkisiz görmesin diye);
   Kullanıcılar ekranından kapsamı yeniden seçip etkinleştirirsiniz.

   GERÇEK VERİYİ DE SİLER. Taşıma başladıktan sonra ASLA çalıştırmayın.
   KULLANIM (SSMS): 1) Önce SQL Server yedeği alın (docs/TASIMA.md). 2) Aşağıdaki iki satırı değiştirin.
   3) Hepsini seçip F5. Mesajlar sekmesinde "TAMAM" görmelisiniz. Hata olursa hiçbir şey silinmez.
   ===================================================================== */
USE SST_Ozluk;
SET NOCOUNT ON;

DECLARE @yedek_alindi NVARCHAR(10) = N'HAYIR';   -- yedek aldıysanız  EVET  yazın
DECLARE @onay         NVARCHAR(20) = N'';        -- silmek için  EVET-SIL  yazın
DECLARE @kullanici_temizle BIT = 0;              -- 1 yaparsanız, bu betiği çalıştıran hesap DIŞINDAKİ tüm kullanıcılar (ve özel yetkileri) silinir
                                                 -- (deneme hesapları için; kişileri sonra Kullanıcılar ekranından yeniden eklersiniz)

PRINT N'--- Mevcut durum ---';
SELECT N'personeller' AS tablo, COUNT(*) AS satir FROM dbo.personeller
UNION ALL SELECT N'  fotoğrafı olan', COUNT(*) FROM dbo.personeller WHERE foto IS NOT NULL
UNION ALL SELECT N'belgeler', COUNT(*) FROM dbo.belgeler
UNION ALL SELECT N'bilgi_talepleri', COUNT(*) FROM dbo.bilgi_talepleri
UNION ALL SELECT N'personel_degisiklik', COUNT(*) FROM dbo.personel_degisiklik
UNION ALL SELECT N'islem_log', COUNT(*) FROM dbo.islem_log
UNION ALL SELECT N'organizasyon', COUNT(*) FROM dbo.organizasyon
UNION ALL SELECT N'alan_tanimlari', COUNT(*) FROM dbo.alan_tanimlari
UNION ALL SELECT N'ayarlar', COUNT(*) FROM dbo.ayarlar
UNION ALL SELECT N'kullanici_ayar', COUNT(*) FROM dbo.kullanici_ayar
UNION ALL SELECT N'kullanicilar (korunur; @kullanici_temizle=1 ise yalnız siz kalırsınız)', COUNT(*) FROM dbo.kullanicilar;

IF @yedek_alindi <> N'EVET' OR @onay <> N'EVET-SIL'
BEGIN
    PRINT N'DURDU: hiçbir şey silinmedi. Yedek aldıysanız @yedek_alindi = EVET ve @onay = EVET-SIL yazıp tekrar çalıştırın.';
    RETURN;
END;

DECLARE @pasif TABLE (hesap NVARCHAR(256));
BEGIN TRY
    ALTER SECURITY POLICY dbo.pol_personeller WITH (STATE = OFF);   -- satır düzeyi güvenlik: silme sırasında kapalı
    BEGIN TRAN;

    -- kapsamı silinecek birime bağlı kullanıcıları pasife al
    UPDATE dbo.kullanicilar SET aktif = 0
    OUTPUT inserted.hesap INTO @pasif
    WHERE kapsam_org_id IS NOT NULL AND aktif = 1;

    DELETE FROM dbo.bilgi_talepleri;
    DELETE FROM dbo.belgeler;
    DELETE FROM dbo.personel_degisiklik;
    DELETE FROM dbo.islem_log;
    DELETE FROM dbo.satinalma;
    DELETE FROM dbo.sat_havuz;
    DELETE FROM dbo.personeller;
    UPDATE dbo.kullanicilar SET kapsam_org_id = NULL WHERE kapsam_org_id IS NOT NULL;   -- pasif oldukları için erişim yok
    DELETE FROM dbo.organizasyon;
    DELETE FROM dbo.alan_tanimlari;
    DELETE FROM dbo.ayarlar;
    DELETE FROM dbo.kullanici_ayar;

    IF @kullanici_temizle = 1
    BEGIN
        -- kendinizi kilitlememek için: çalıştıran hesap etkin, tüm kurum kapsamlı yönetici olmalı
        IF NOT EXISTS (SELECT 1 FROM dbo.kullanicilar WHERE hesap = ORIGINAL_LOGIN() AND rol = N'yonetici' AND kapsam_org_id IS NULL)
            THROW 50002, N'@kullanici_temizle için kendi hesabınız tüm kurum kapsamlı yönetici olarak kayıtlı olmalı.', 1;
        UPDATE dbo.kullanicilar SET aktif = 1 WHERE hesap = ORIGINAL_LOGIN();
        DELETE FROM dbo.kullanicilar WHERE hesap <> ORIGINAL_LOGIN();   -- kullanici_yetki satırları zincirleme silinir
    END;

    -- özel alan sütunları (ek_N)
    DECLARE @s NVARCHAR(MAX) = N'';
    SELECT @s += N'ALTER TABLE dbo.personeller DROP COLUMN ' + QUOTENAME(name) + N';'
    FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.personeller') AND name LIKE N'ek[_]%';
    IF @s <> N'' EXEC sp_executesql @s;

    -- numaralar 1'den başlasın (hiç kullanılmamış tabloya RESEED 0 yapılırsa ilk numara 0 olurdu; o yüzden yalnız kullanılmışlara)
    DECLARE @t TABLE (n NVARCHAR(128));
    INSERT @t VALUES (N'dbo.personeller'), (N'dbo.organizasyon'), (N'dbo.belgeler'), (N'dbo.bilgi_talepleri'),
                     (N'dbo.personel_degisiklik'), (N'dbo.islem_log'), (N'dbo.alan_tanimlari');
    DECLARE @tn NVARCHAR(128);
    DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT n FROM @t;
    OPEN c; FETCH NEXT FROM c INTO @tn;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        IF EXISTS (SELECT 1 FROM sys.identity_columns WHERE object_id = OBJECT_ID(@tn) AND last_value IS NOT NULL)
            DBCC CHECKIDENT (@tn, RESEED, 0) WITH NO_INFOMSGS;
        FETCH NEXT FROM c INTO @tn;
    END;
    CLOSE c; DEALLOCATE c;

    INSERT dbo.islem_log(islem_turu, aciklama) VALUES (N'Bakım', N'Test verisi temizlendi (taşıma öncesi)');
    COMMIT;
    BEGIN TRY
        ALTER SECURITY POLICY dbo.pol_personeller WITH (STATE = ON);
    END TRY
    BEGIN CATCH
        PRINT N'UYARI: silme tamamlandı ama satır güvenliği (pol_personeller) yeniden AÇILAMADI. Hemen çalıştırın: ALTER SECURITY POLICY dbo.pol_personeller WITH (STATE = ON);  Hata: ' + ERROR_MESSAGE();
    END CATCH;

    PRINT N'--- Pasife alınan kullanıcılar (varsa) (Kullanıcılar ekranından kapsamı seçip etkinleştirin) ---';
    SELECT hesap FROM @pasif;
    PRINT N'TAMAM: test verisi temizlendi. Şimdi docs/TASIMA.md adım 4 (içe aktarma).';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    BEGIN TRY ALTER SECURITY POLICY dbo.pol_personeller WITH (STATE = ON); END TRY BEGIN CATCH END CATCH;
    DECLARE @m NVARCHAR(2000) = ERROR_MESSAGE();
    RAISERROR(N'HATA (silme işlemi geri alındı, hiçbir şey silinmedi): %s', 16, 1, @m);
END CATCH;
