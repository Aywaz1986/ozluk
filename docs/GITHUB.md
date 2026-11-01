# GitHub rehberi (bu proje için)

## Akış
1. Claude `dilim-N-ad` dalına kod gönderir; Actions otomatik derler (yeşil tik = derlendi).
2. Siz Actions → ilgili çalışma → **Artifacts** → `Ozluk-0.1.N` indirip `docs/test-dilim-N.md` listesini uygularsınız.
3. Sonucu Claude'a yazarsınız. İyiyse **Pull requests → ilgili istek → Merge pull request → Confirm merge**.
4. Birleştirmeden sonra bir sonraki dilim `main`'in üzerine kurulur.

## Sözlük
- **Dal (branch):** ana sürümden ayrı çalışma kopyası. **main:** onaylı ana sürüm.
- **Pull request (PR):** dalın `main`'e eklenmesini isteyen sayfa. **Merge:** ekleme işlemi.
- **Actions:** GitHub'ın otomatik derleme servisi. **Artifacts:** derlemenin ürettiği indirilebilir dosya.

## Sık sorunlar
| Durum | Anlam / çözüm |
|---|---|
| Actions'ta "Node.js 20 deprecated" uyarısı | Uyarıdır, derleme sürer. |
| Kırmızı çarpı | Claude hata satırını okur ve düzeltir. |
| `git` tanınmıyor | Yeni komut istemi açın; yoksa Git for Windows / GitHub Desktop. |
| `api.txt` gibi dosya `git status`'ta çıktı | Gizli bilgi olabilir; `git restore --staged <dosya>` ile çıkarın, depo dışına taşıyın. |
| SmartScreen "yine de çalıştır" | İmzasız exe için beklenen; yönetici gerekmez. |
| Depoya konmaz | Veri, parola, fotoğraf, Excel, `.db`, bağlantı bilgisi. |
