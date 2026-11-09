#!/usr/bin/env python3
"""Mimari kuralları (docs/KOD-SAGLIGI.md). Depo kökünden: python tools/mimari_kontrol.py
Hata varsa çıkış kodu 1. SQL/derleyici gerekmez; kaynak metni taranır."""
import re, sys, glob, os
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
src = os.path.join(K, "src", "Ozluk.App")
rd = lambda p: open(p, encoding="utf-8-sig").read()
hata = []

# 1) Köprü komutları SqlCommand/SqlConnection kullanmaz (yalnızca Services). Demo istisnası: DemoSqlCommands
for f in glob.glob(src + "/Bridge/Commands/*.cs"):
    if os.path.basename(f) == "DemoSqlCommands.cs":
        continue
    if re.search(r"\bSql(Command|Connection|DataReader)\b", rd(f)):
        hata.append(f"1) {os.path.basename(f)}: Bridge.Commands doğrudan SqlCommand/SqlConnection kullanıyor")

# 2) Kayıtlı her köprü komutu docs/ARAYUZ.md içinde geçer
arayuz = rd(os.path.join(K, "docs", "ARAYUZ.md"))
for f in glob.glob(src + "/Bridge/Commands/*.cs"):
    for ad in re.findall(r'\.Register\("([^"]+)"', rd(f)):
        if f"`{ad}`" not in arayuz and not re.search(rf"`{re.escape(ad)}`|[`/ ]{re.escape(ad)}[`/ ]", arayuz):
            hata.append(f"2) komut ARAYUZ.md'de yok: {ad} ({os.path.basename(f)})")

# 3) Tablolara doğrudan yazma yetkisi yalnızca belgelenmiş istisnalarda: personeller (RLS'li INSERT/UPDATE/DELETE) ve günlük tabloları (yalnız INSERT). SELECT serbest (satır düzeyi güvenlik / okuma tabloları)
IST3 = {"personeller": {"INSERT", "UPDATE", "DELETE"}, "personel_degisiklik": {"INSERT"}, "islem_log": {"INSERT"}}
for f in sorted(glob.glob(src + "/Sql/*.sql")):
    for m in re.finditer(r"GRANT\s+([A-Z, ]+?)\s+ON\s+(?:OBJECT::)?(?:dbo\.)?(\w+)\s+TO\s+ozluk_kullanici", rd(f), re.I):
        izin = {x.strip().upper() for x in m.group(1).split(",")}
        nesne = m.group(2)
        if izin == {"EXECUTE"}:
            continue
        yaz = izin - {"SELECT", "REFERENCES"}
        if yaz - IST3.get(nesne, set()):
            hata.append(f"3) {os.path.basename(f)}: {nesne} üzerinde doğrudan {', '.join(sorted(yaz - IST3.get(nesne, set())))} (belgelenmemiş)")

# 4) Her sp_* yordamı ozluk_kullanici'ya EXECUTE alır
tum = "\n".join(rd(f) for f in sorted(glob.glob(src + "/Sql/*.sql")))
yord = set(re.findall(r"CREATE\s+(?:OR\s+ALTER\s+)?PROC(?:EDURE)?\s+(?:dbo\.)?(sp_\w+)", tum, re.I))
verilen = set(re.findall(r"GRANT\s+EXECUTE\s+ON\s+(?:OBJECT::)?(?:dbo\.)?(sp_\w+)\s+TO\s+ozluk_kullanici", tum, re.I))
for p in sorted(yord - verilen):
    hata.append(f"4) {p}: GRANT EXECUTE yok")

# 5) Numaralı betikler: ardışık ve çift yok (içerik değişmezliği derleme testlerinde: betik özetleri)
nums = [int(os.path.basename(f)[:3]) for f in glob.glob(src + "/Sql/[0-9][0-9][0-9]_*.sql")]
if sorted(nums) != list(range(1, len(nums) + 1)):
    hata.append(f"5) SQL betik numaraları ardışık değil: {sorted(nums)}")

# 6) Security ad alanı Services/Bridge'e bağımlı olmaz
for f in glob.glob(src + "/Security/*.cs"):
    if re.search(r"Services\.|Bridge\.|\b(\w+Service|AppState|CommandRegistry)\b", rd(f)):
        hata.append(f"6) {os.path.basename(f)}: Security, Services/Bridge'e bağımlı")

for h in hata:
    print("HATA", h)
print("Mimari kontrol:", "BAŞARISIZ" if hata else "temiz", f"({len(hata)} bulgu)")
sys.exit(1 if hata else 0)
