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
    p=d.value.path(); return open(p,encoding='utf-8-sig').read(), d.value.suggested_filename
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
print("sorunlar:",sorun,"errs:",errs)
assert not sorun and not errs, (sorun,errs)
