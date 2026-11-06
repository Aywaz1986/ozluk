# Roller, yetkiler ve kapsam

Asıl denetim sunucudadır (satır düzeyi güvenlik + yordamlar). Arayüz yalnızca düğmeleri gizler/gösterir.
Kaynak: `Sql/002_guvenlik.sql`, `Sql/004..008`, `ui-src/app/057d_js_services_serverMode.js` (`SRV_PERMS`), `Security/Yetki.cs`.

## Roller (3 adet)
Veritabanında `yonetici`, `ik`, `goruntuleyici` (`dbo.kullanicilar.rol`, CHECK ile sabit). Ekranda `ik` = **Düzenleyici**.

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

## Bilinen sınır
Hassas alanların gizlenmesi şu an yalnızca arayüzdedir. Sunucu, kapsamdaki satırların tüm sütunlarını programa gönderir. Sütun düzeyinde sunucu gizlemesi yoktur (ileri bir dilimde eklenebilir).

## Bu dosyayı güncel tutma
Yeni komut/yordam eklendiğinde bu tabloya ve `docs/ARAYUZ.md` komut tablosuna yeni satır eklenir.
