# Roller, yetkiler ve kapsam

Asıl denetim sunucudadır (satır düzeyi güvenlik + yordamlar). Arayüz yalnızca düğmeleri gizler/gösterir.
Kaynak: `Sql/002_guvenlik.sql`, `Sql/004..008`, `ui-src/app/057d_js_services_serverMode.js` (`SRV_PERMS`), `Security/Yetki.cs`.

## Roller (3 adet + personel)
Veritabanında `yonetici`, `ik`, `goruntuleyici` (`dbo.kullanicilar.rol`, CHECK ile sabit). Ekranda `ik` = **Düzenleyici**.

### Dosya talebi (Dilim 14d)
- Personel yalnızca `personel_belge_hak`te izin verilen fotoğraf/belge türünü yükleyebilir (`sp_dosya_talep_gonder`, sunucuda denetlenir). Onay: yetki `onay` + kişi kapsamı; dosya yalnızca talebi açan kişi ve onay yetkilisi tarafından okunabilir (`sp_dosya_talep_veri`).

### Onaysız düzenleme (Dilim 14c)
- Alan hakkı `onaysiz`: `sp_degisiklik_gonder` alanı doğrudan yazar (anahtar + `fn_yaz` blok koşulu, şema 020). Günlük: `personel_degisiklik` (kullanıcı = personel hesabı), `degisiklik_talepleri` (onaylandı, karar veren = kendisi).
- Yasaklı alanlar (hiçbir hakla): id, sicil_no, adi_soyadi, org_id, kullanici_adi, rv, foto, ayrilis_tarihi, ayrilis_nedeni.

### Acil kapatma ve ayrılanlar (Dilim 15)
- `ayarlar.acil_kapat` dolu (yalnız yönetici yazar) → `sp_ben.kapali=1` yönetici dışı herkes için; açık oturumlar 20 sn'lik yoklamada kapanır.
- Ayrılış tarihi dolu personel satırı `fn_kendi` ile görünmez; eşleştirme kaydı pasifleşir. Yöneticinin tanımladığı hesaplara dokunulmaz.

### Personel rolü (Dilim 14a, şema 017; SQL sınanmadı)
- Yönetici tanımlamaz: personelin `kullanici_adi` alanı (`ALAN\kullanici` ya da yalnızca `kullanici`; alan adı yazılıysa hesabın alan adıyla da eşleşmeli) bağlanan Windows hesabıyla eşleşirse, bağlanırken `sp_personel_eslestir` `dbo.kullanicilar`'a `rol='personel'` kaydı açar. Yöneticinin tanımladığı hesaplara dokunmaz.
- Eşleşen kişi **tam bir tane** olmalı; mükerrer kullanıcı adında kayıt açılmaz (varsa pasifleştirilir). Veri sağlığındaki "kullanıcı adı mükerrer" kontrolü canlıdan önce temiz olmalı.
- Yalnızca kendi satırını okur (`fn_kendi` + `fn_satir`); kapsam ve hiçbir yetki kodu yoktur (`fn_kapsam` personeli dışlar). Yazma/silme blokları değişmez: personel doğrudan yazamaz. Güncelleme talebi ve onay Dilim 14b.
- Arayüz: yalnızca kendi kartı (liste, arama, menü yok), salt okunur; kullanıcı yönetimi listesinde görünmez.

## Kapsam
`dbo.kullanicilar.kapsam_org_id`, kişi başına, rolden bağımsız.
- NULL: tüm kurum.
- Sayı: `dbo.organizasyon.id` değeri. Kişi o birimi ve altındaki tüm birimleri görür.
  Birimi bulmak için: `SELECT id, ad FROM dbo.organizasyon WHERE id = <sayı>;`
- Kayıtsız veya pasif (`aktif = 0`) kullanıcı hiçbir satır görmez.
- Yazma kapsamı: rol yönetici/İK **ve** satır kişinin kapsamında olmalı (`fn_kapsam(org_id, 1)`).

Kapsamları adıyla görmek için:
```
SELECT k.hesap, k.rol, k.aktif, k.kapsam_org_id, o.ad AS kapsam_birimi
FROM dbo.kullanicilar k LEFT JOIN dbo.organizasyon o ON o.id = k.kapsam_org_id;
```

## Kurum varsayılanı (Dilim 22)
"Kurum varsayılanı yap…" (tema, yazı tipi, yazı boyutu, yakınlaştırma; kapsamı onay kutularıyla seçilir) yalnızca yönetici içindir. Kişisel tercih her zaman kurum varsayılanının önündedir; herkes "Kurum varsayılanına dön" ile kendi tercihlerini silebilir. Onay bekleyenler sekmesi `onay` yetkisi olanlara görünür.

## Tema (Dilim 21)
Tema **seçmek** herkesin hakkıdır (kişisel). Özel tema **tanımlamak/düzenlemek/silmek** ve **kurum varsayılan temasını** belirlemek yalnızca yönetici (ayar yazma) içindir; tanımlar ortak `temalar` ayarında durur.

## Rol yetkileri
| Ne yapabilir | Yönetici | Düzenleyici (ik) | Görüntüleyici |
|---|---|---|---|
| Kapsamındaki kayıtları görme | ✔ | ✔ | ✔ |
| Kayıt ekleme / düzenleme / toplu düzenleme | ✔ | ✔ | ✘ |
| Kayıt silme | ✔ | ✘ | ✘ |
| Hassas alanları açma (TC vb.) | ✔ | ✔ | ✘ |
| Excel dışa aktarma | ✔ | ✔ | ✔ |
| Hassas alanlı dışa aktarma | ✔ | ✘ | ✘ |
| Toplu çıktı, albüm, günlük görme | ✔ | ✔ | ✔ |
| Toplu belge yükleme (Düzenleme yetkisi) | ✔ | ✔ | ✘ |
| Belgeleri toplu zip indirme (Hassas alan + Toplu çıktı) | ✔ | ✔ | ✘ |
| İçe aktarma | ✔ | ✔ | ✘ |
| Bilgi talebi oluşturma/işleme (hatırlatma, iptal, yanıt, uygulama) | ✔ | ✔ | ✘ |
| Bilgi talebi listesini görme (yanıt içeriği hariç) | ✔ | ✔ | ✔ |
| Bilgi talebi yanıt içeriğini görme | ✔ | ✔ | ✘ |
| Belge içeriğini açma | ✔ | ✔ | ✘ |
| Belge ekleme | ✔ | ✔ | ✘ |
| Belge silme | ✔ | ✘ | ✘ |
| Mükerrer birleştirme, "mükerrer değil" işaretleme | ✔ (kapsamındaki kayıtlarda) | ✘ | ✘ |
| Kişisel ayarlar (tercih, kayıtlı filtre) | ✔ | ✔ | ✔ |
| Ortak ayarlar (kurallar, durum grupları vb.) | ✔ | ✘ | ✘ |
| Kullanıcı ve kapsam yönetimi | ✔ | ✘ | ✘ |
| Organizasyon, özel alan, belge türü değiştirme | ✔ yalnızca kapsamı NULL (tüm kurum) | ✘ | ✘ |
| Asgari uygulama sürümü (Ayarlar > Kullanıcılar ve güvenlik; Dilim 11) | ✔ (çalışan sürümden büyük olamaz) | ✘ | ✘ |

## Kişiye özel yetki (Dilim 9a)
Rol tablosu **varsayılan**dır (`dbo.rol_yetki`, 13 yetki kodu: `dbo.yetki_kod`). Yönetici bir kişi için tek tek yetki **ekleyebilir veya kaldırabilir** (`dbo.kullanici_yetki`, izin 1/0). Etkin yetki = kişiye özel kayıt varsa o, yoksa rolün varsayılanı (`fn_yetki`).
Ekran: **Ayarlar > Kullanıcılar ve güvenlik > Kullanıcılar ve yetkiler…** (yalnızca kapsamı olmayan yönetici; 9d'de alt çubuktan buraya taşındı). Kullanıcı yönetimi yetkisi rolden gelir, kişiye özel değiştirilemez.

**Kaldır (Dilim 20, SQL 024):** satırdaki "Kaldır" düğmesi `dbo.kullanicilar` kaydını ve özel yetkilerini siler (`sp_kullanici_kaldir`). Yalnızca kapsamı olmayan yönetici; kendi hesabını ve personel kayıtlarını kaldıramaz; son yönetici korunur. Kişi personel listesinde kullanıcı adıyla varsa sonraki girişte yalnız Personel yetkisi yeniden açılır.

| Yetki kodu | Sunucuda zorunlu mu? | Nerede |
|---|---|---|
| `edit` | Evet | satır düzeyi güvenlik (ekle/değiştir), belge ekleme, bilgi talebi yazma, içe aktarma, toplu düzenleme |
| `delete` | Evet | kayıt silme (+yazma kapsamı), belge silme, birleştirme |
| `org` | Evet (+tüm kurum kapsamı) | organizasyon, özel alan, belge türü |
| `admin` | Evet | ortak ayar yazma |
| `reveal` | Kısmen | belge içeriği ve bilgi talebi yanıtı sunucuda; hassas alan maskesi yalnızca arayüz |
| `import`, `bulk` | Dolaylı | arayüz düğmesi; kayıt yazma `edit`'e bağlı |
| `log` | Evet | sunucu günlüğünü okuma (kapsamlı kullanıcı yalnızca görebildiği kişilerin kayıtlarını görür) |
| `export`, `exportSensitive`, `bulkout`, `album`, `backup` | Hayır | yalnızca arayüz |

Kapsam kuralı değişmez: `org` yetkisi verilse bile kapsamı olan kullanıcıda çalışmaz.
Kural: kullanıcı kendi hesabını değiştiremez; son etkin tüm-kurum yöneticisi kaldırılamaz.
Kartta rozet: kartın "Kullanıcı adı" alanı bir kullanıcının hesap adıyla (`ALAN\ad` → `ad`, büyük/küçük harf ve ı/İ fark etmez) eşleşirse ad yanında `(DÜZENLEYİCİ)` görünür.

## Bağlantı izni ve kimlik
Bağlantı izni `NT AUTHORITY\Authenticated Users` girişinden gelir (AD güvenlik grubu planı 7.11.2026'da iptal edildi). Bu yüzden sunucuya bağlanabilmek yetki değildir: `dbo.kullanicilar`'da kaydı olmayan veya pasif kişi hiçbir satır, belge veya ayar göremez.

## Bilinen sınır
Hassas alanların gizlenmesi şu an yalnızca arayüzdedir. Sunucu, kapsamdaki satırların tüm sütunlarını programa gönderir. Sütun düzeyinde sunucu gizlemesi yoktur (ileri bir dilimde eklenebilir).

## Bu dosyayı güncel tutma
Yeni komut/yordam eklendiğinde bu tabloya ve `docs/ARAYUZ.md` komut tablosuna yeni satır eklenir.

### Değişiklik talebi ve onay (Dilim 14b, şema 018; SQL sınanmadı)
- **Alan hakları** (Ayarlar › Özel alanlar tablolarındaki "Personel hakkı" sütunu, `ayarlar.personel_alan_hak`): Gizli / Kilitli / Onaylı düzenlenir. Varsayılan: hassas alanlar gizli, diğerleri kilitli. Sicil, ad, bölüm ve kullanıcı adı hiçbir zaman değiştirilemez (sunucuda da engelli). "Gizli" yalnızca arayüzde uygulanır: personelin kendi satırı sunucudan tam gelir (sunucu tarafı sütun gizleme Dilim 14c).
- Personel yalnızca hakkı "onaylı" alanlar için talep açar (`sp_degisiklik_gonder`, sunucuda zorunlu); aynı alanın bekleyen eski talebi "yerine" sayılır.
- **Onay yetkisi (`onay`)**: yönetici rolünden; Düzenleyici ve diğerlerine Ayarlar › Kullanıcılar'da kişiye özel verilir. Yalnızca kapsamındaki kişilerin talepleri görünür/onaylanır. Uygulamak için Düzenleme (`edit`) yetkisi de gerekir.
- Onayda değer, mevcut `personelYaz` yoluyla (doğrulama, günlük, sürüm denetimi) kayda yazılır, ardından `sp_degisiklik_karar` talebi kapatır. Kayıt talepten sonra değiştiyse satırda "çakışma" çıkar, "Yine de onayla" gerekir.
- İki göz: kişi kendi talebini yalnızca yönetici onaylar (tek yönetici); Düzenleyici/İK onaylayamaz.

## Satın Almalar (Dilim 34)
- Görme: yalnız `yonetici` ve `ik` rolü (aktif kayıt). Görüntüleyici ve Personel göremez; menü gizlenir, yordam da reddeder (`fn_sat_rol`).
- Yazma (ekle, düzenle, kopyala, sil, havuz): yalnız `yonetici` (`sp_sat_kaydet/sil/havuz_yaz`). İK salt okunur. Ayrı yetki kodu yoktur (`YetkiKodTests` etkilenmez); kapsam (birim) uygulanmaz, kurum geneli.
- İçe aktarma ve mükerrer SAT birleştirme yalnız yönetici (`sp_sat_toplu_ekle`, `sp_sat_birlestir`); Excel'e aktarma görme yetkisi olan herkese (istemcide, sunucudan yalnız görme yetkisinin okuttuğu veri).
- Çakışma: `rv` (rowversion) ile iyimser kilit; silme yumuşaktır (`silindi_zaman`, `silen`).
