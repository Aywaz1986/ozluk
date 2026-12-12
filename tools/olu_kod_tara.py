#!/usr/bin/env python3
"""Ölü kod taraması (bilgi amaçlı; yanlış pozitif olabilir, silmeden önce elle doğrula).
Kullanım: python3 tools/olu_kod_tara.py [--json]
Denetler: (A) köprü komutları, (B) JS işlev/yöntem adları, (C) HTML id ve data-* öznitelikleri,
(D) CSS sınıfları, (E) SQL yordamları."""
import re, sys, glob, os, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(p, encoding="utf-8", errors="ignore").read()
app = {p: rd(p) for p in sorted(glob.glob(R + "/ui-src/app/*.js"))}
head = rd(R + "/ui-src/head.txt")
sat = rd(R + "/ui-src/sat.css")
cs = {p: rd(p) for p in glob.glob(R + "/src/**/*.cs", recursive=True)}
sql = {p: rd(p) for p in sorted(glob.glob(R + "/src/Ozluk.App/Sql/*.sql"))}
sqltest = rd(R + "/src/Ozluk.App/Ui/sqltest.html")  # ikinci arayüz (--sqltest)
js_all = "\n".join(app.values())
# head.txt: <style> blokları (uygulama CSS'i) ve geri kalan işaretleme
head_ns = re.sub(r"<script[^>]*>.*?</script>", "", head, flags=re.S)  # gömülü kütüphane betikleri CSS sayılmasın
styles = re.findall(r"<style[^>]*>(.*?)</style>", head_ns, re.S)
css = "\n".join(styles) + "\n" + sat
html_rest = re.sub(r"<style[^>]*>.*?</style>", "", head, flags=re.S)
html_rest = re.sub(r"<script[^>]*>.*?</script>", "", html_rest, flags=re.S)  # gömülü kütüphaneler
app_text = js_all + "\n" + html_rest
out = {}

# A) köprü komutları
reg = set(re.findall(r'Register\(\s*"([A-Za-z0-9_]+)"', "\n".join(cs.values())))
called = set(re.findall(r'\.call\(\s*["\']([A-Za-z0-9_]+)["\']', js_all)) | set(re.findall(r'\bcall\(\s*["\']([A-Za-z0-9_]+)["\']', js_all))
out["A1 UI'da çağrılıp C#'ta kayıtlı olmayan komut"] = sorted(called - reg)
out["A2 C#'ta kayıtlı ama ana arayüzde ve sqltest.html'de çağrılmayan komut"] = sorted(c for c in reg - called if not re.search(r'["\']' + c + r'["\']', js_all) and not re.search(r"\b" + c + r"\b", sqltest))

# B) JS işlev / yöntem adları (tek geçiş = tanım)
names = set(re.findall(r"\bfunction\s+([A-Za-z_$][\w$]*)\s*\(", js_all))
names |= set(re.findall(r"^\s{2,}(?:async\s+|static\s+|get\s+|set\s+)*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{", js_all, re.M))
names = {n for n in names if not re.fullmatch(r"s\d", n)}  # içe aktarma sihirbazı adımları dinamik çağrılır
names -= {"if", "for", "while", "switch", "catch", "function", "constructor", "return", "else", "do", "try", "with"}
tok = re.findall(r"[A-Za-z_$][\w$]*", js_all + "\n" + html_rest)
from collections import Counter
cnt = Counter(tok)
out["B JS işlev/yöntem adı yalnız tanımda geçiyor (hiç çağrılmıyor)"] = sorted(n for n in names if cnt[n] <= 1)

# C) HTML id / data-*
mark = js_all + "\n" + html_rest
ids = set(re.findall(r'\bid=["\']([A-Za-z][\w-]*)["\']', mark))
def id_used(i):
    pats = [r'#' + re.escape(i) + r'\b', r'(?:getElementById|gid|\$|byId|q|qs)\(\s*["\']#?' + re.escape(i) + r'["\']', r'["\']' + re.escape(i) + r'["\']', r'\[id[\^$*]?=["\']?' + re.escape(i)]
    return any(re.search(p, app_text) for p in pats) or re.search(r'#' + re.escape(i) + r'\b', css)
out["C1 id tanımlı ama hiçbir yerde kullanılmıyor"] = sorted(i for i in ids if not id_used(i) and not re.search(r'\$\{', i))
attrs = set(re.findall(r'\b(data-[a-z][\w-]*)=', mark))
def camel(a):
    p = a[5:].split("-"); return p[0] + "".join(x.title() for x in p[1:])
unused_attr = []
for a in attrs:
    c = camel(a)
    if not (re.search(r'\[' + re.escape(a) + r'[\]\^$*~|=]', app_text + css) or re.search(r'dataset\??\.' + c + r'\b', app_text) or re.search(r'dataset\[\s*["\']' + c + r'["\']', app_text) or re.search(r'getAttribute\(\s*["\']' + re.escape(a), app_text) or re.search(r'["\']' + re.escape(a) + r'["\']', app_text) or re.search(r'["\']' + c + r'["\']', js_all) or re.search(r'\{\s*' + c + r'\b|\b' + c + r'\s*\}\s*=\s*[\w.]*dataset', app_text)):
        unused_attr.append(a)
out["C2 data-* özniteliği işaretlemede var, kodda okunmuyor (karşılıksız düğme/olay)"] = sorted(unused_attr)

# D) CSS sınıfları
cssc = set(re.findall(r"\.([A-Za-z_][\w-]*)", re.sub(r"/\*.*?\*/", "", css, flags=re.S)))
cssc = {c for c in cssc if not re.fullmatch(r"\d+|[0-9a-f]{3,6}", c) and len(c) > 2}
used = set(re.findall(r"[A-Za-z_][\w-]*", app_text))
used |= set(re.findall(r"[A-Za-z_][\w-]*", ""))
dead = sorted(c for c in cssc if c not in used and not any(c.startswith(pf) or c.endswith(sf) for pf, sf in [("tw-", "\0")]))
# dinamik sınıf öneklerini ele (ör. lvl${n}, st-${x}): önek+sayı/ad üretimi şüphesi
dyn = set(re.findall(r'["\'`]([a-z][\w-]*-)\$\{', app_text)) | set(re.findall(r'["\'`]([a-z][\w-]*)\$\{', app_text))
out["D CSS sınıfı tanımlı, JS/işaretlemede hiç geçmiyor"] = [c for c in dead if not any(c.startswith(d) for d in dyn if len(d) >= 2)]

# E) SQL yordamları
procs = set(); dropped = set()
for t in sql.values(): dropped |= set(re.findall(r"DROP\s+PROCEDURE\s+(?:IF\s+EXISTS\s+)?\[?dbo\]?\.\[?(\w+)\]?", t, re.I))
for t in sql.values(): procs |= set(re.findall(r"(?:CREATE|ALTER)\s+(?:OR\s+ALTER\s+)?PROCEDURE\s+\[?dbo\]?\.\[?(\w+)\]?", t, re.I))
cstext = "\n".join(cs.values()); alltsql = "\n".join(sql.values())
out["E SQL yordamı C#'ta çağrılmıyor"] = sorted(p for p in procs - dropped if p not in cstext and len(re.findall(r"\b" + p + r"\b", alltsql)) <= 3 and not p.startswith("sp_kur"))

if "--json" in sys.argv: print(json.dumps(out, ensure_ascii=False, indent=1)); sys.exit(0)
for k, v in out.items():
    print(f"\n## {k}  ({len(v)})")
    for x in v[:80]: print("  -", x)
    if len(v) > 80: print(f"  … +{len(v)-80}")
