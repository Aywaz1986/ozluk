# Dilim 38: Satın Almalar ekranı kaydırılabilmeli (body overflow:hidden olduğu için kendi kaydırma alanı gerekir)
src=open('t_dilim34.py',encoding='utf-8').read()
exec(src.split("sorun=[]")[0])
sorun=[]
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr",timeout=8000); pg.wait_for_timeout(300)
pg.set_viewport_size({"width":1280,"height":600})
pg.evaluate("(()=>{const tb=document.querySelector('#satTable tbody');const tr=tb.querySelector('tr');for(let i=0;i<60;i++)tb.appendChild(tr.cloneNode(true));})()")
pg.mouse.move(600,300); pg.mouse.wheel(0,800); pg.wait_for_timeout(300)
st=pg.evaluate("document.querySelector('.sat').scrollTop + (document.querySelector('.sat .table-wrap')||{scrollTop:0}).scrollTop")
if st<=0: sorun.append("Satın Almalar ekranı kaydırılmadı (scrollTop=%s)"%st)
# Dilim 40: tablo başlığı kaydırırken görünür kalır
üst=pg.evaluate("(()=>{const w=document.querySelector('.sat .table-wrap'),th=w.querySelector('thead th');return [w.scrollTop,Math.abs(th.getBoundingClientRect().top-w.getBoundingClientRect().top)]})()")
if üst[0]>0 and üst[1]>3: sorun.append("tablo başlığı kaydırınca sabit kalmadı: %s"%üst)
# modal hâlâ açılıp kapanabiliyor mu
pg.evaluate("document.querySelector('.sat').scrollTop=0")
print("sorunlar:",sorun,"errs:",errs[:2])
raise SystemExit(1 if sorun else 0)
