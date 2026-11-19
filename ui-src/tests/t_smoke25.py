# Sunucu modu duman testi: ana yazma akışları UI üzerinden sürülür; konsol hatası, yakalanmamış Promise veya hata bildirimi (toast err) testi düşürür.
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"},{"kod":"bulk"},{"kod":"import"}]')
sorun=[]
pg.on("console",lambda m: sorun.append("console: "+m.text) if m.type=="error" else None)
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
def toast_hata():
    return pg.evaluate("[...document.querySelectorAll('.toast.err, .toast-err, [data-toast=err]')].map(e=>e.textContent)")
def bekle(ms=900): pg.wait_for_timeout(ms)
# 1) Hızlı kayıt (bilgi talebiyle yeni personel)
pg.evaluate("__ozlukApp.quick.open()"); bekle(400)
pg.fill("#qAd","Ayşe"); pg.fill("#qSoyad","Yılmaz"); pg.fill("#qSicil","S-9001"); pg.fill("#qMail","ayse@ornek.com")
pg.click("[data-ok]"); bekle(1500)
h=toast_hata()
print("hizli kayit toast:",h)
sorun+=["hızlı kayıt toast: "+x for x in h]
# 2) Tüm ana ekranlar açılır (hata/bildirim yok)
navs=pg.evaluate("[...document.querySelectorAll('#side [data-nav]')].map(e=>e.dataset.nav)")
print("ekranlar:",navs)
assert len(navs)>=4, navs
for n in navs:
    pg.evaluate("n=>document.querySelector('#side [data-nav=\"'+n+'\"]')?.click()",n); bekle(600)
    h=toast_hata()
    if h: sorun.append(f"ekran {n}: {h}")
# 3) Pencereler: özlük kartı, veri sağlığı, yazı/tema, toplu belge
for adim,js in [("kart","document.querySelector('.grid-t tbody tr[data-id]')?.click()"),("saglik","__ozlukApp.health?.open()"),("tema","__ozlukApp.fonts.open()"),("toplu","__ozlukApp.bulkDocs.open()")]:
    pg.evaluate("document.querySelector('#side [data-nav=liste]')?.click()"); bekle(400)
    pg.evaluate(js); bekle(900)
    h=toast_hata()
    if h: sorun.append(f"pencere {adim}: {h}")
    pg.keyboard.press("Escape"); bekle(300)
# 4) Sunucu denetimi düğmesi (yönetici): panel açılır, sonuç penceresi görünür
pg.evaluate("document.querySelector('#srvBar.kucuk #srvCol')?.click()"); bekle(300)
if pg.query_selector("#srvDen"):
    pg.click("#srvDen"); bekle(600)
    n=pg.evaluate("document.querySelectorAll('#srvDenOv b').length")
    print("denetim satir:",n)
    if n<4: sorun.append("sunucu denetimi penceresi boş")
    pg.click("#srvDenKapat"); bekle(200)
else: sorun.append("Sunucu denetimi düğmesi yok")
# 4b) Bağlantı sınaması penceresi (Dilim 30): sonuç, karar, rapor düğmeleri
pg.evaluate("__ozlukApp.ctx.server._sinama({})"); bekle(700)
st=pg.evaluate("({n:document.querySelectorAll('#srvSinB b').length, k:!!document.querySelector('#srvSinK:not([disabled])'), txt:document.querySelector('#srvSinB')?.textContent||''})")
print("sınama:",st['n'],st['k'])
if "ULAŞILAMIYOR" not in st['txt'] or not st['k'] or st['n']<4: sorun.append("bağlantı sınaması penceresi eksik: "+str(st)[:120])
pg.click("#srvSinK"); bekle(300)
pg.click("#srvSinX"); bekle(200)
if pg.query_selector("#srvSinOv"): sorun.append("sınama penceresi kapanmadı")
# 5) Bağlantı kutusu: aç/daralt birkaç kez, daraltılmışken iğnele, aç -> kutu yeterince yüksek olmalı (takılma hatası)
pg.evaluate("localStorage.removeItem('ozluk_srvbar_pin');localStorage.removeItem('ozluk_srvbar_pos')")
for _ in range(3):
    pg.click("#srvCol"); bekle(150)
if not pg.evaluate("document.getElementById('srvBar').classList.contains('kucuk')"): pg.click("#srvCol"); bekle(150)
pg.click("#srvPin"); bekle(200)
pg.click("#srvCol"); bekle(300)
hb=pg.evaluate("document.getElementById('srvBar').getBoundingClientRect().height")
print("iğneli açık yükseklik:",hb)
if hb<90 or not pg.evaluate("!!document.querySelector('#srvBar #srvDen')"): sorun.append(f"iğneli aç: kutu takıldı h={hb}")
print("sorunlar:",sorun,"errs:",errs)
assert not sorun, sorun
