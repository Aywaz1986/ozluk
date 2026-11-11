# Kullanma kılavuzu üretimi
Çıktı: `docs/Kullanma-Kilavuzu.docx` (sürümle birlikte güncel tutulur; bkz. CLAUDE.md).
1. `cd ui-src && python3 build.py /tmp/idx.html`
2. `python3 tools/kilavuz/ekran_goruntusu.py` → `tools/kilavuz/shots/*.png` (sahte veriyle; `.gitignore`'da)
3. `cd tools/kilavuz && node kilavuz.js` (npm `docx` gerekir) → `docs/Kullanma-Kilavuzu.docx`
Metin `kilavuz.js` içindedir; ekran/komut/yetki değişince ilgili bölümü ve görüntüyü güncelle.
