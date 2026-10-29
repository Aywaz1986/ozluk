-- 001: Temel şema. SQLite sürümündeki 8 tablonun T-SQL karşılığı.
-- Not: Özel alanlar (ek_<id>) sütunları uygulama tarafından ALTER TABLE ile sonradan eklenir.
-- Log tablolarında kullanıcı ve zaman sunucu tarafından yazılır (SUSER_SNAME, SYSDATETIME).

CREATE TABLE dbo.organizasyon (
    id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_organizasyon PRIMARY KEY,
    ad          NVARCHAR(200) NOT NULL,
    ust_id      INT NULL CONSTRAINT FK_organizasyon_ust REFERENCES dbo.organizasyon(id),
    sira        INT NOT NULL CONSTRAINT DF_organizasyon_sira DEFAULT 0,
    ana_hesap   NVARCHAR(100) NULL,
    masraf_yeri NVARCHAR(100) NULL
);
GO
CREATE INDEX IX_organizasyon_ust ON dbo.organizasyon(ust_id);
GO

CREATE TABLE dbo.personeller (
    id                    INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_personeller PRIMARY KEY,
    sicil_no              NVARCHAR(50)  NOT NULL CONSTRAINT UQ_personeller_sicil UNIQUE,
    adi_soyadi            NVARCHAR(200) NOT NULL,
    bolum                 NVARCHAR(500) NULL,
    unvan                 NVARCHAR(200) NULL,
    dahili                NVARCHAR(50)  NULL,
    gsm_no                NVARCHAR(50)  NULL,
    tc_kimlik_no          NVARCHAR(20)  NULL,
    dogum_tarihi          DATE NULL,
    kan_grubu             NVARCHAR(20)  NULL,
    kronik_rahatsizlik    NVARCHAR(MAX) NULL,
    pasaport_no           NVARCHAR(50)  NULL,
    pasaport_gs           DATE NULL,
    aktif_vize_drm        NVARCHAR(200) NULL,
    medeni_durum          NVARCHAR(30)  NULL,
    cocuk_sayisi          INT NULL CONSTRAINT DF_personeller_cocuk DEFAULT 0,
    ev_adresi             NVARCHAR(MAX) NULL,
    acil_durumda          NVARCHAR(MAX) NULL,
    e_mail_int            NVARCHAR(320) NULL,
    e_mail                NVARCHAR(320) NULL,
    masraf_yeri           NVARCHAR(100) NULL,
    ana_hesap             NVARCHAR(100) NULL,
    msb_no                NVARCHAR(50)  NULL,
    msb_st                DATE NULL,
    nato_klerans          NVARCHAR(100) NULL,
    lise                  NVARCHAR(200) NULL,
    lisans                NVARCHAR(200) NULL,
    yuksek_lisans         NVARCHAR(200) NULL,
    ise_baslama_tarihi    DATE NULL,
    bolume_baslama_tarihi DATE NULL,
    asel_deneyimi         NVARCHAR(MAX) NULL,
    kullanici_adi         NVARCHAR(100) NULL,
    sap_ka                NVARCHAR(100) NULL,
    internet_pc           NVARCHAR(100) NULL,
    intranet_pc           NVARCHAR(100) NULL,
    ayrilis_tarihi        DATE NULL,
    ayrilis_nedeni        NVARCHAR(MAX) NULL,
    foto                  VARBINARY(MAX) NULL,
    org_id                INT NULL,
    rv                    ROWVERSION NOT NULL
);
GO
-- SQLite'ta UNIQUE birden çok NULL'a izin verir; SQL Server'da bunun karşılığı süzgeçli benzersiz dizindir.
CREATE UNIQUE INDEX UX_personeller_tc ON dbo.personeller(tc_kimlik_no) WHERE tc_kimlik_no IS NOT NULL;
CREATE INDEX IX_personeller_bolum    ON dbo.personeller(bolum);
CREATE INDEX IX_personeller_masraf   ON dbo.personeller(masraf_yeri);
CREATE INDEX IX_personeller_ayrilis  ON dbo.personeller(ayrilis_tarihi);
CREATE INDEX IX_personeller_org      ON dbo.personeller(org_id);
GO

CREATE TABLE dbo.ayarlar (
    anahtar NVARCHAR(200) NOT NULL CONSTRAINT PK_ayarlar PRIMARY KEY,
    deger   NVARCHAR(MAX) NULL
);
GO

CREATE TABLE dbo.alan_tanimlari (
    id         INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_alan_tanimlari PRIMARY KEY,
    etiket     NVARCHAR(200) NOT NULL,
    tur        NVARCHAR(20)  NOT NULL CONSTRAINT DF_alan_tur DEFAULT N'text',
    secenekler NVARCHAR(MAX) NULL,
    sekme      INT NOT NULL CONSTRAINT DF_alan_sekme DEFAULT 7,
    hassas     INT NOT NULL CONSTRAINT DF_alan_hassas DEFAULT 0,
    zorunlu    INT NOT NULL CONSTRAINT DF_alan_zorunlu DEFAULT 0,
    genis      INT NOT NULL CONSTRAINT DF_alan_genis DEFAULT 0,
    aktif      INT NOT NULL CONSTRAINT DF_alan_aktif DEFAULT 1,
    sira       INT NOT NULL CONSTRAINT DF_alan_sira DEFAULT 0
);
GO

CREATE TABLE dbo.belgeler (
    id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_belgeler PRIMARY KEY,
    personel_id INT NOT NULL CONSTRAINT FK_belgeler_personel REFERENCES dbo.personeller(id) ON DELETE CASCADE,
    tur         NVARCHAR(100) NULL,
    baslik      NVARCHAR(300) NULL,
    dosya_adi   NVARCHAR(300) NULL,
    mime        NVARCHAR(100) NULL,
    boyut       INT NULL,
    asil_boyut  INT NULL,
    tarih       NVARCHAR(40)  NULL,
    yukleyen    NVARCHAR(200) NULL,
    veri        VARBINARY(MAX) NULL
);
GO
CREATE INDEX IX_belgeler_personel ON dbo.belgeler(personel_id);
GO

-- Günlükler: işlemi yapan ve zaman sunucudan gelir, uygulama bu iki sütunu yazmaz.
CREATE TABLE dbo.islem_log (
    id               BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_islem_log PRIMARY KEY,
    tarih_saat       DATETIME2(0) NOT NULL CONSTRAINT DF_islem_log_t DEFAULT SYSDATETIME(),
    islem_turu       NVARCHAR(100) NULL,
    aciklama         NVARCHAR(MAX) NULL,
    ilgili_kayit_id  INT NULL,
    kullanici        SYSNAME NOT NULL CONSTRAINT DF_islem_log_k DEFAULT SUSER_SNAME()
);
GO
CREATE INDEX IX_islem_log_tarih ON dbo.islem_log(tarih_saat);
GO

CREATE TABLE dbo.personel_degisiklik (
    id           BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_personel_degisiklik PRIMARY KEY,
    tarih_saat   DATETIME2(0) NOT NULL CONSTRAINT DF_pdeg_t DEFAULT SYSDATETIME(),
    personel_id  INT NULL,
    sicil_no     NVARCHAR(50)  NULL,
    adi_soyadi   NVARCHAR(200) NULL,
    islem        NVARCHAR(100) NULL,
    alan         NVARCHAR(100) NULL,
    eski_deger   NVARCHAR(MAX) NULL,
    yeni_deger   NVARCHAR(MAX) NULL,
    sebep        NVARCHAR(MAX) NULL,
    kullanici    SYSNAME NOT NULL CONSTRAINT DF_pdeg_k DEFAULT SUSER_SNAME()
);
GO
CREATE INDEX IX_pdeg_personel ON dbo.personel_degisiklik(personel_id);
GO

CREATE TABLE dbo.bilgi_talepleri (
    id              INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_bilgi_talepleri PRIMARY KEY,
    talep_id        NVARCHAR(100) NULL,
    personel_id     INT NULL,
    tur             NVARCHAR(50)  NULL,
    alanlar         NVARCHAR(MAX) NULL,
    durum           NVARCHAR(50)  NULL,
    eposta          NVARCHAR(320) NULL,
    olusturma       NVARCHAR(40)  NULL,
    gonderim        NVARCHAR(40)  NULL,
    son_tarih       NVARCHAR(40)  NULL,
    hatirlatma      INT NOT NULL CONSTRAINT DF_talep_hatirlatma DEFAULT 0,
    son_hatirlatma  NVARCHAR(40)  NULL,
    yanit_tarih     NVARCHAR(40)  NULL,
    yanit           NVARCHAR(MAX) NULL,
    uygulama_tarih  NVARCHAR(40)  NULL,
    uygulayan       NVARCHAR(200) NULL,
    notlar          NVARCHAR(MAX) NULL
);
GO
CREATE INDEX IX_talep_personel ON dbo.bilgi_talepleri(personel_id);
CREATE INDEX IX_talep_durum    ON dbo.bilgi_talepleri(durum);
GO

-- Sürüm denetimi: uygulama açılışında asgari uygulama sürümüne bakar (Dilim 3'te kullanılacak).
INSERT dbo.uygulama_ayar(anahtar, deger) VALUES (N'asgari_uygulama_surumu', N'0.0.0');
GO
