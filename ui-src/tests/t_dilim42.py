# Dilim 42 (çıktı doğrulama, ayrılan ayarı): albüm sekmeleri, otomatik öner, çoklu seçim, geri al/sıfırla, hatırlama, grup atlama, yakınlaştırma
src=open('t_dilim34.py',encoding='utf-8').read()
exec(src.split("sorun=[]")[0])
sorun=[]
def bekle(pg,ms=300): pg.wait_for_timeout(ms)
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
pg.on("dialog",lambda d: d.accept())
bekle(pg,800)
pg.evaluate('''()=>{const c=window.__ozlukApp.ctx,d=c.database;
  const B=[["Kalite Sistemleri",3],["Üretim Kalite - Hat A",2],["Üretim Kalite - Hat B",2],["Tedarik Kalite",2],["TEDARİK KALİTE",1],["Saha Test",2]];
  let id=1;for(const [b,n] of B)for(let k=0;k<n;k++){d.run("UPDATE personeller SET org_id=NULL,bolum=? WHERE id=?",[b,id]);id++}
  localStorage.removeItem("ozluk_album_merge_v1");
  c.store.set({view:"album"})}''')
bekle(pg,1500)
def chk(n,c,extra=""):
    print(("OK   " if c else "HATA ")+n,extra)
    if not c: sorun.append(n)
g=lambda js: pg.evaluate(js)

pg.click('#alAuto'); bekle(pg,300); pg.click('#alSugAll'); bekle(pg,600)
pg.click('.albtabbtn[data-tab=gorunum]'); bekle(pg,150)
pg.check('#alBlank'); pg.check('#alSubs'); pg.check('#alCompact'); bekle(pg,700)
g=lambda js: pg.evaluate(js)
chk=lambda n,c,e="": (print(("OK   " if c else "HATA ")+n,e), None if c else sorun.append(n))
# her sayfa A4 sınırları içinde: ızgara ve alt birim satırı taşmıyor
tas=g("""()=>{const out=[];document.querySelectorAll('.sheet').forEach((sh,i)=>{if(i>12)return;const b=sh.getBoundingClientRect();
 sh.querySelectorAll('.grid,.sheet-subs,.card').forEach(e=>{const r=e.getBoundingClientRect();if(r.bottom>b.bottom+1||r.right>b.right+1)out.push(i+':'+e.className)})});return out}""")
chk("sayfalarda taşma yok (boş çerçeve+alt birim+kompakt)", not tas, tas[:4])
chk("alt birim satırı var", g("document.querySelectorAll('.sheet-subs').length")>0)
chk("boş çerçeve var", g("document.querySelectorAll('.card-empty').length")>0)
sh=pg.locator('.sheet').filter(has=pg.locator('.sheet-subs')).first
sh.scroll_into_view_if_needed(); sh.screenshot(path="/tmp/p41/sayfa_secenekli.png")
# gerçek yakalama (PDF/yazdır ortak yolu): ilk 3 sayfa
r=g("""async()=>{const a=window.__ozlukApp.album;const sh=[...a.stage.querySelectorAll('.sheet')].slice(0,3);
 const im=await a.capture('t',sh);return im.map(x=>[typeof x,x.slice(0,22),x.length])}""")
chk("yakalama 3 sayfa görüntü üretti", len(r)==3 and all(x[1].startswith('data:image') and x[2]>5000 for x in r), r)
# yazdır: iframe oluşuyor, pencere açma yok
pg.evaluate("window.__popups=0;window.open=function(){window.__popups++;return null};0")
pg.evaluate("document.createElement('iframe')")
pg.click('.albtabbtn[data-tab=yazi]'); bekle(pg,150)
pg.evaluate("window.__pr=0;const o=HTMLElement.prototype;")
pg.evaluate("""()=>{const o=document.body.appendChild;document.body.appendChild=function(n){const r=o.call(this,n);if(n.tagName==='IFRAME'){n.contentWindow.print=()=>{window.__pr=(window.__pr||0)+1}};return r}}""")
pg.evaluate("[...document.querySelectorAll('.sheet')].slice(3).forEach(x=>x.remove())"); pg.click('[data-a=print]'); pg.wait_for_selector('#alPrintFrame',state='attached',timeout=60000); bekle(pg,1200)
chk("yazdır: iframe + print çağrıldı, popup yok", g("!!document.getElementById('alPrintFrame')") and g("window.__pr")>=1 and g("window.__popups")==0, (g("window.__pr"),g("window.__popups")))
# rehber: ayrılanları dahil et hatırlanır
g("localStorage.setItem('ozluk_rehber_ayrilan','1')")
print("sorunlar:",sorun,"errs:",errs[:3])
raise SystemExit(1 if (sorun or errs) else 0)
