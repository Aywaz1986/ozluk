# Telefon rehberi (vCard/CSV) dışa aktarma: Dışa aktar penceresinden açılır, elle alanlar uygulanır, çıktılar doğrulanır.
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"},{"kod":"export"},{"kod":"reveal"}]')
sorun=[]
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
def bekle(ms=500): pg.wait_for_timeout(ms)
pg.evaluate("__ozlukApp.expo.open()"); bekle(400)
assert pg.query_selector("input[name=fmt][value=vcard]"), "yönetici için rehber biçimi yok"
pg.check("input[name=fmt][value=vcard]")
pg.check("input[name=scope][value=tum]")
pg.click("[data-a=go]"); bekle(700)
assert pg.query_selector("#vcTablo table"), "rehber penceresi açılmadı"
n=pg.evaluate("document.querySelectorAll('#vcTablo tbody tr').length")
print("tablo satır:",n); assert n>0
# Elle alanlar: tümüne grup, ilk kişiye not
pg.fill("[data-sabit=cat]","Test Grubu"); pg.dispatch_event("[data-sabit=cat]","change"); bekle(200)
assert pg.input_value("[data-sabit=work]")=="+90 312 592 10 00" and pg.input_value("[data-sabit=city]")=="Ankara", "varsayılan sabitler yok"
assert pg.input_value("#vcDahili")=="ekle"
pg.fill("[data-k=note]","Özel not; virgül, ve satır"); pg.dispatch_event("[data-k=note]","change"); bekle(200)
def indir(btn):
    with pg.expect_download() as d: pg.click(btn)
    p=d.value.path(); return open(p,encoding='utf-8-sig',newline='').read(), d.value.suggested_filename
for sur in ["3.0","2.1","4.0"]:
    pg.select_option("#vcSurum",sur)
    t,ad=indir("[data-a=vcf]"); bekle(200)
    print(sur,ad,t.count("BEGIN:VCARD"),"kart")
    if t.count("BEGIN:VCARD")!=n and t.count("BEGIN:VCARD")==0: sorun.append("vcf boş "+sur)
    if f"VERSION:{sur}" not in t: sorun.append("sürüm yok "+sur)
    if "+903125921000" not in t: sorun.append("sabit iş telefonu yok "+sur)
    if "Ankara" not in t: sorun.append("şehir yok "+sur)
    d=pg.inner_text("#vcDurum")
    if "kendini sınama temiz" not in d: sorun.append(f"kendini sınama {sur}: {d}")
    if sur=="3.0":
        if "CATEGORIES:Test Grubu" not in t: sorun.append("grup yok")
        if "NOTE:Özel not\; virgül\\, ve satır" not in t: sorun.append("not kaçışı hatalı")
t,ad=indir("[data-a=outlook]"); print("outlook",ad,t.splitlines()[0][:60])
if not t.startswith("First Name"): sorun.append("outlook başlık")
if "Test Grubu" not in t: sorun.append("outlook grup")
t,ad=indir("[data-a=google]"); print("google",ad,t.splitlines()[0][:50])
if not t.startswith("First Name"): sorun.append("google başlık")
# Dilim 28: Google uyumlu mod (dahili virgülle birleşmez), bayt katlama, isim ön eki
assert pg.is_checked("#vcGoogle"), "Google uyumlu varsayılan açık olmalı"
pg.select_option("#vcSurum","3.0")
pg.fill("#vcOnek","Asel KYD"); pg.dispatch_event("#vcOnek","input"); bekle(100)
t,ad=indir("[data-a=vcf]"); bekle(200)
if "FN:Asel KYD " not in t: sorun.append("ön ek FN'de yok")
if "N:" not in t or ";Asel KYD " not in t: sorun.append("ön ek N'de yok")
for l in t.split("\r\n"):
    if len(l.encode("utf-8"))>75: sorun.append("satır 75 bayttan uzun: "+l[:30])
if "\r\n" not in t or "\n" in t.replace("\r\n",""): sorun.append("satır sonu CRLF değil")
import re
if re.search(r"TEL;TYPE=WORK:\+90\d+,\d", t): sorun.append("Google modunda dahili virgülle birleşmiş")
pg.uncheck("#vcGoogle"); pg.dispatch_event("#vcGoogle","change"); bekle(100)
t2,_=indir("[data-a=vcf]"); bekle(100)
print("google kapalı virgüllü dahili var mı:", bool(re.search(r"TEL;TYPE=WORK:\+90\d+,\d", t2)))
t3,_=indir("[data-a=google]")
if "Asel KYD" not in t3: sorun.append("ön ek Google CSV'de yok")
pg.fill("#vcOnek",""); pg.dispatch_event("#vcOnek","input")
# Dilim 37: bölüm bazlı ön ek
bl=pg.evaluate("[...document.querySelectorAll('[data-bolum]')].map(i=>i.dataset.bolum)")
print("bölümler:",bl)
if not bl: sorun.append("bölüm listesi boş")
else:
    k0=[b for b in bl if b][0]
    pg.evaluate("document.querySelector('#vcBolum details').open=true")
    inp=f"[data-bolum='{k0}']"
    pg.fill(inp,"ASEL ZZ"); pg.dispatch_event(inp,"input"); pg.dispatch_event(inp,"change"); bekle(200)
    sv=pg.evaluate("window.__ayarSon||null")
    t4,_=indir("[data-a=vcf]"); bekle(200)
    ad_say=t4.count("FN:ASEL ZZ ")
    if ad_say<1: sorun.append("bölüm ön eki FN'de yok")
    if len(bl)>1 and ad_say>=t4.count("BEGIN:VCARD"): sorun.append("tüm kişilere uygulandı, yalnız bölüme olmalı")
    if t4.count("BEGIN:VCARD")<n: sorun.append("tek dosyada kişi sayısı tablo ile aynı değil")
    sv=pg.evaluate("document.querySelector('#vcTablo tbody tr:first-child td:last-child').textContent")
    ki=pg.evaluate("JSON.parse(__ozlukApp.ctx.database.get(\"SELECT deger FROM ayarlar WHERE anahtar='rehber_bolum_onek'\").deger)")
    if ki.get(k0)!="ASEL ZZ": sorun.append("ön ek ayara yazılmadı: "+str(ki))
    pg.fill(inp,""); pg.dispatch_event(inp,"input"); pg.dispatch_event(inp,"change"); bekle(100)
print("sorunlar:",sorun,"errs:",errs)
assert not sorun and not errs, (sorun,errs)
