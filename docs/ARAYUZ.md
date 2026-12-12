# Arayüz ↔ C# köprü sözleşmesi

İstek: `{id, cmd, args}`. Yanıt: `{id, ok:true, ms, data}` veya `{id, ok:false, code, error}`.
Hata kodları: `komut`, `baglanti`, `yetki`, `cakisma`, `surum`, `dogrulama`, `hata`.
Her yeni komut bu tabloya eklenir (dilim bitiş şartı).

| Komut | Args | Dönüş | Yetki | Dilim |
|---|---|---|---|---|
| `ping` | — | `{pong, time}` | herkes | 1 |
| `yakinlastirOku` | — | {yuzde, kisisel} | herkes; geçerli ekran yakınlaştırması; kisisel = kullanıcı verisi klasöründe zoom.txt var mı | 17, 22 |
| `yakinlastirUygula` | yuzde (50–200) | {yuzde} | herkes; kurum varsayılanı için: kalıcı yazmadan uygular (zoom.txt'ye yazılmaz) | 22 |
| `yakinlastirSifirla` | yuzde (varsayılan 100) | {yuzde} | herkes; kişisel tercihi (zoom.txt) siler, verilen yüzdeyi (kurum varsayılanı) uygular | 22 |
| `yakinlastirYaz` | yuzde (50–200) | {yuzde} | herkes; %100 = normal; kullanıcı verisi klasöründe zoom.txt'ye yazılır | 17 |
| `runtime` | — | uygulama sürümü, WebView2, işletim sistemi, kullanıcı, yönetici mi | herkes | 1 |
| `loadConn` / `clearConn` | — | kayıtlı bağlantı bilgisi (parolasız) / siler | herkes | 0 |
| `baglantiKapat` | — | sunucu bağlantısını kapatır (yetkisiz hesapta oturum sonlandırma) | herkes | 13h |
| `connect` | server, database, windowsAuth, user, password, encrypt, trust, remember, useSaved | sürüm, edition, şifreli mi | herkes | 0 |
| `initSchema`, `dropSchema`, `addPerson`, `listPeople`, `updateBolum`, `blobTest` | — | kanıt çalışması komutları (demo tabloları) | db_owner | 0 |
| `semaDurum` | — | harmanlama, uygulanan/bekleyen betikler | db_owner | 2 |
| `semaUygula` | zorla | uygulanan betik adları | db_owner | 2 |
| `ben` | — | hesap, ad, rol, kapsam_org_id, aktif, kayitli, kapali, kapali_mesaj | bağlanabilen kişi | 3 |
| `surumKontrol` | — | durum (tamam/semaYok/semaEski/semaYeni/uygulamaEski), mesaj, engelle, uygulama | bağlanabilen kişi | 3 |
| `gorunenPersonel` | — | sayi (satır düzeyi güvenlikle süzülmüş) | bağlanabilen kişi | 3 |
| `logYukle` | bas, bit (yyyy-AA-gg), son, adet | satirlar, son, bitti | etkin `log` yetkisi; kapsam süzgeci | 9b |
| `kullaniciListe` | — | kullanıcı listesi | yönetici | 3 |
| `kullaniciKaydet` | hesap, ad, rol, kapsamOrgId, aktif | true (ekler veya günceller; son etkin yönetici kaldırılamaz) | yönetici | 3 |
| `varsayilanBaglantiYaz` | server, database, encrypt, trust | yol | yalnızca yönetici (bağlıyken) | 11d |
| `varsayilanBaglantiDurum` | — | var, yol | herkes | 11d |
| `outlookVar` | — | var (klasik Outlook kurulu mu) | herkes (SQL gerekmez) | 11b |
| `outlookTaslak` | to, subject, body, kaydet, ek[{ad,veri(base64)}] | tamam. kaydet=false: Outlook penceresi açar; true: Taslaklar'a kaydeder. **Mail hiçbir koşulda otomatik gönderilmez** | herkes (arayüzde `edit` yetkisi gerekir) | 11b |
| `asgariSurumOku` | — | asgari, uygulama (çalışan sürüm), sema | bağlanabilen kişi | 11 |
| `asgariSurumAyarla` | surum | true (çalışan sürümden büyük olamaz) | yönetici | 3 |

`connect` artık sürüm denetimi yapar: eski exe veya exe'nin bilmediği yeni şemada `surum` hatası verir, bağlantı kurulmaz.
| `personelYukle` | sonId, adet (varsayılan 1000, en çok 2000) | kolonlar, satirlar (diziler), son, bitti — yalnızca yetkili satırlar | grup üyesi (RLS) | 4 |
| `organizasyonYukle` | — | [id, ad, ust_id, sira, ana_hesap, masraf_yeri] | bağlanabilen kişi | 4 |
| `personelSurum` | — | sayi, enYuksekRv, orgSayi, orgHash, alanHash, belgeSayi, belgeHash (yenileme denetimi; belge değişimi dahil) | bağlanabilen kişi | 4 |
| `personelFoto` | id | foto (base64 veya null) | grup üyesi (RLS) | 4 (arayüze Dilim 7'de bağlanır) |
| `personelEkle` | alanlar {kolon:{v,l}}, foto (base64, ops.) | id, rv | yonetici / ik (RLS) | 5 |
| `belgeAdlandir` | ops [{id, ad}] (en çok 500) | {degisen} | düzenleme yetkisi + kişi kapsamı; yalnızca dosya adı | 16 |
| `dosyaTalepGonder` | alan (`foto` / `belge:<tür>`), ad, mime, veri (base64) | {id} | yalnızca personel rolü; hak `personel_belge_hak`; en çok 6 MB (foto 2 MB) | 14d |
| `dosyaTalepVeri` | id | {ad, mime, veri} | talebi açan personel ya da onay yetkilisi | 14d |
| `degisiklikGonder` | liste [{alan, deger, eski}] | {gonderilen} | yalnızca personel rolü; yalnızca hakkı "onaylı" alanlar | 14b |
| `degisiklikListe` | — | {satirlar: [id, personel_id, alan, eski, yeni, durum, talep_eden, tarih, karar_veren, karar_tarih, gerekce]} | personel: kendi; onay yetkilisi: kapsamındakiler | 14b |
| `degisiklikKarar` | id, karar ("onaylandi"\|"reddedildi"), gerekce | {tamam} | yetki `onay` + yazma kapsamı; kendi talebini yalnız yönetici | 14b |
| `personelYaz` | ops [{t:"u"\|"d", id, rv, alanlar, islem, sebep, fotoDegis, foto}], etiket | sonuc [{id, rv}], guncellenen, silinen; çakışmada `cakisma` hatası (hepsi geri alınır) | yonetici / ik; silme yalnızca yonetici | 5 |
| `kullaniciListe` | — | kullanıcılar (+ yetkiler JSON, kisi_id, kisi_adi) | yalnızca tüm kurum yöneticisi | 9a |
| `kullaniciKaldir` | hesap | sayi | yalnızca tüm kurum yöneticisi; kendini ve personel kaydını kaldıramaz; son yönetici kalmalı (SQL 024) | 20 |
| `kullaniciYaz` | ops[] (en çok 200) | sayi | yalnızca tüm kurum yöneticisi; kendini değiştiremez | 9a |
| `kullaniciRozet` | — | hesap, rol, kapsam, aktif, ozel | kayıtlı kullanıcı | 9a |
| `ben` | — | …, yetkiler (etkin yetki JSON) | kayıtlı | 9a |
| `talepYukle` | son, adet | satirlar, son, bitti | kayıtlı kullanıcı; yanıt yalnızca yönetici/İK | 8c |
| `talepYaz` | ops[] (`a` ekle, `u` güncelle) | harita [[n,id]] | yönetici/İK + yazma kapsamı, en çok 500 işlem | 8c |
| `satYukle` | — | {satirlar[], havuz[], rol} | yönetici/İK (Satın Almalar, Dilim 34) | 34 |
| `satKaydet` | id?, rv?, alanlar{} | {id, rv} | yalnız yönetici; `id` yoksa yeni; rv uyuşmazsa çakışma hatası; kullanılan havuz değerleri havuza eklenir | 34 |
| `satSil` | id | {tamam} | yalnız yönetici; yumuşak silme | 34 |
| `satSilinenler` | — | {silinenler[]: id, sat_firma, sorumlu_personel, sat_tarihi, sat_tutari, para_birimi, sat_aciklamasi, silindi_zaman, silen} | yalnız yönetici | 40 |
| `satGeriAl` | id | {tamam} | yalnız yönetici; işlem günlüğüne yazar | 40 |
| `satHavuzYaz` | ops[] (`t`: e/s, kategori, deger) | {tamam} | yalnız yönetici, en çok 500 işlem | 34 |
| `satTopluEkle` | satirlar[] (≤1000), havuz[]?, kaynak? | {eklenen} | yalnız yönetici; içe aktarma, tek işlem | 35 |
| `satBirlestir` | ops[] ({ana, sil[], alanlar{}, etiket}) | {grup, silinen} | yalnız yönetici; mükerrer SAT birleştirme, tek işlem | 35 |
| `belgeTasi` | kaynak, hedef | tasinan | yalnızca yönetici, iki kayıt kapsamda | 8b |
| `personelEkleToplu` | kayitlar [{alanlar, foto}] (≤200) | sonuc: [{id, rv}] | yazma kapsamı; tek işlemde, hata varsa hiçbiri yazılmaz | 8a |
| `gunlukYaz` | tur, aciklama, ilgili | tamam | yalnızca beyaz liste türleri (Dışa aktarma, İçe aktarma, Mükerrer, Birleştirme, Erişim) | 8a |
| `belgeMeta` | son, adet | belge üst bilgileri (veri olmadan; 11. sütun gecerlilik), kapsamdaki kişilerin | oturum | 7 |
| `belgeVeri` | id | veri (base64), mime, ad, baslik | yönetici/İK; görüntüleme günlüğe yazılır | 7 |
| `belgeEkle` | pid, tur, baslik, ad, mime, asil, veri(base64), gecerlilik (ops., YYYY-AA-GG) | id, tarih, yukleyen, boyut | yönetici/İK, yazma kapsamı; ≤6 MB, ≤25 belge/kişi | 7 |
| `belgeSurumEkle` | id, ad, mime, asil, veri(base64), gecerlilik (ops.) | surum, tarih, yukleyen, boyut | yazma kapsamı; eski içerik arşive, en çok 3 sürüm | 13b |
| `belgeSurumler` | id | satirlar [id, surum, ad, mime, boyut, tarih, yukleyen, gecerlilik] | okuma kapsamı | 13b |
| `belgeSurumVeri` | sid | veri(base64), mime, ad, baslik | yönetici/İK; günlüğe yazılır | 13b |
| `belgeSil` | id | tamam | yalnızca yönetici | 7 |
| `belgeTurDegistir` | eski, yeni | tamam | yönetici, tüm kurum kapsamlı | 7 |
| `fotoYukle` | ids (≤100) | fotolar: [id, base64][] (yalnızca fotoğrafı olanlar) | satır kapsamı | 7 |
| `alanYukle` | – | alan tanımları: [id,etiket,tur,secenekler,sekme,hassas,zorunlu,genis,aktif,sira][] | oturum | 6c |
| `alanYaz` | ops (a/u/l dizisi) | harita: [n, gerçek id][] | yönetici, tüm kurum kapsamlı | 6c |
| `orgYaz` | ops (a/u/d/l dizisi) | harita: [geçici id, gerçek id][] | yönetici, tüm kurum kapsamlı | 6b |
| `ayarYukle` | – | ayarlar: [anahtar, deger, kisisel][] | kayıtlı kullanıcı | 6a |
| `ayarYaz` | anahtar, deger (null=sil), kisisel | tamam | kişisel: kayıtlı kullanıcı; ortak: yönetici | 6a |
| `personelGecmis` | sonId, adet | satirlar, son, bitti (yetkili değişiklik geçmişi) | bağlanabilen kişi | 5 |
| `baglantiSinama` | server?, database?, windowsAuth?, user?, password?, encrypt?, trust? (verilmezse kayıtlı/ortak bağlantı) | karar, seviye (tamam/uyari/hata), adimlar: [{ad, durum, ayrinti, ms}], rapor (düz metin; parola içermez) | herkes (bağlıyken gerekmez; hiçbir veri okumaz/yazmaz) | 30 |
| `sunucuDenetimi` | – | sonuc: [{ad, durum (tamam/uyari/hata/atlandi), ayrinti}], ozet {tamam, uyari, hata} | yönetici (arayüzde düğme); yan etkisiz, işlem geri alınır | 25 |
