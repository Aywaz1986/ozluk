# Ölü kod taraması (11.12.2026)
Araç: `python3 tools/olu_kod_tara.py` (bilgi amaçlı; silmeden önce elle doğrula). Kapsam: köprü komutları, JS işlev/yöntem adları, HTML id ve data-*, CSS sınıfları, SQL yordamları.

> **Durum (20.12.2026, Dilim 42):** aşağıdaki adayların çoğu silindi: CSS (sp-logo hariç), JS (setTitle ve setValue hariç) ve iki köprü komutu. Liste tarama günündeki halidir.

## Sonuç özeti
| Denetim | Bulgu |
|---|---|
| Arayüzün çağırıp C#'ta karşılığı olmayan komut | **0** |
| `id` tanımlı ama kullanılmayan | **0** |
| Karşılıksız düğme/olay (`data-*` okunmayan) | **0** (`data-ck` yanlış pozitif: yıkımla okunuyor) |
| SQL yordamı C#'ta çağrılmayan | **0** |
| Ölü köprü komutu | 2 aday |
| Ölü JS işlev/yöntem | 7 aday |
| Ölü CSS sınıfı | 14 aday |

## Ölü köprü komutu (C#'ta kayıtlı, hiçbir arayüz çağırmıyor)
- `personelFoto` (PersonelCommands): arayüz fotoğrafı `fotoYukle` ile toplu alıyor.
- `varsayilanBaglantiDurum` (SystemCommands): yalnız birim testi çağırıyor; silinirse test de gider.

## Ölü JS (tanım var, çağıran yok)
- `tabShown` (054b visibility): sekme görünürlüğü `tabOk` ile karşılanıyor.
- `haricAyar`, `setHaric` (046 infoRequests): `bilgi_bekleyen_haric` ayarı için okuma/yazma, arayüzde yok.
- `grupSection` (030 dashboard): Durum grupları bölümü, çağrılmıyor.
- `setTitle` (004 core_ui), `setValue` (022 orgPicker), `varsayilanYap` (044c theme).

## Ölü CSS sınıfı (hiçbir JS/işaretlemede geçmiyor)
- head.txt: `advmulti`, `bgchk`, `fest`, `k-amb`, `k-red`, `kalert`, `sp-logo` (yalnız eski test t_logo13i.py anıyor).
- sat.css (SAT v16'dan gelen, kullanılmayan): `log-filt-input`, `map-row`, `narrow`, `pool-edit-actions`, `pool-edit-grid`, `pool-item-editing`, `two-col`.

## Yanlış pozitif sayılanlar (silme!)
`no-*` (gövde sınıfları yetkiden üretilir), `lv0/lvl0…` ve `toast-err/warn` (sınıf adı dinamik üretilir), `bgact` (`bgacts` kullanılıyor), `s1…s4` (içe aktarma sihirbazı adımları dinamik çağrılır), sqltest.html'in çağırdığı komutlar (`ping`, `initSchema`, `semaUygula`… ikinci arayüz).

## Sınırlar
Metin tabanlı tarama: dinamik üretilen ad/sınıf/komut yanlış pozitif verebilir; kullanılmayan ama çağrılan koda bağlı "kısmen ölü" kod (ör. tek çağıranı ölü olan işlev) ikinci turda çıkar. Silme işlemi ayrı dilimde, testlerle yapılır.
