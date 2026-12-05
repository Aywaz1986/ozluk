# Dilim 29: sütun başlığı menüsü (sırala + değer filtresi) ve Genel Analiz kartlarını sürükle-bırak sıralama
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
sorun=[]
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
def bekle(ms=300): pg.wait_for_timeout(ms)
S="__ozlukApp.ctx.store"
# ---- 1) Sütun menüsü
pg.evaluate(S+".set({view:'liste'})"); bekle(600)
keys=pg.evaluate("[...document.querySelectorAll('[data-hf]')].map(b=>b.dataset.hf)")
print("menülü sütunlar:",keys[:8])
if not keys: sorun.append("başlıklarda menü düğmesi yok")
col=pg.evaluate("(ks)=>ks.find(k=>k!=='durum'&&!/^org_/.test(k)&&__ozlukApp.ctx.repo.distinctN(k,{}).filter(r=>r.v!=='').length>=3)||null",keys)
print("seçilen sütun:",col)
assert col, "3+ değerli sütun yok"
toplam=pg.evaluate("__ozlukApp.ctx.repo.d.count()")
# sıralama: Z -> A
pg.click(f"[data-hf={col}]"); bekle(200)
if not pg.query_selector(".hfmenu"): sorun.append("menü açılmadı")
pg.click("[data-hs=desc]"); bekle(400)
if pg.query_selector(".hfmenu"): sorun.append("sıralamadan sonra menü kapanmadı")
if pg.evaluate(S+".get('sort').dir")!="desc" or pg.evaluate(S+".get('sort').col")!=col: sorun.append("sıralama uygulanmadı")
if not pg.query_selector(f"th[data-sort={col}][aria-sort=descending]"): sorun.append("başlıkta azalan işareti yok")
# başlığın kendisine tıklamak hâlâ sıralar (menü düğmesi hariç)
pg.click(f"th[data-sort={col}]", position={"x":6,"y":6}); bekle(300)
if pg.evaluate(S+".get('sort').dir")!="asc": sorun.append("başlık tıklaması sıralamayı çevirmedi")
# filtre: yalnız ilk dolu değer
pg.click(f"[data-hf={col}]"); bekle(200)
vals=pg.evaluate("[...document.querySelectorAll('.hfmenu [data-hv]')].map(i=>i.dataset.hv)")
print("değer sayısı:",len(vals),vals[:3])
# genişlik: değerler kesilmez, menü sürüklenerek genişler ve hatırlanır
g=pg.evaluate("(()=>{const m=document.querySelector('.hfmenu'),l=m.querySelector('.hflist');return {w:m.offsetWidth,tasma:l.scrollWidth>l.clientWidth+1,rs:getComputedStyle(m).resize}})()")
if g["w"]<270 or g["tasma"] or g["rs"]!="horizontal": sorun.append("menü genişliği/yeniden boyutlama bozuk "+str(g))
bb=pg.locator(".hfmenu").bounding_box(); x=bb["x"]+bb["width"]-4; y=bb["y"]+bb["height"]-4
pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x+90,y,steps=4); pg.mouse.up(); bekle(200)
w2=pg.evaluate("document.querySelector('.hfmenu').offsetWidth")
if w2<g["w"]+60 or pg.evaluate("localStorage.getItem('ozluk_hf_w')")!=str(w2): sorun.append("sürükleyerek genişletme/hatırlama çalışmadı "+str(w2))
if len(vals)<2: sorun.append("değer listesi boş/az")
hedef=[v for v in vals if v][0]
pg.click(".hfmenu [data-hall]"); bekle(100)   # hepsini kaldır
if pg.is_enabled(".hfmenu [data-hok]"): sorun.append("hiç değer yokken Uygula açık")
pg.check(f".hfmenu [data-hv='{hedef}']"); bekle(100)
pg.click(".hfmenu [data-hok]"); bekle(500)
beklenen=pg.evaluate("(a)=>__ozlukApp.ctx.repo.d.get(`SELECT COUNT(*) n FROM personeller WHERE TRIM(${a[0]})=?`,[a[1]]).n",[col,hedef])
got=pg.evaluate(S+".get('total')")
print("filtre sonrası:",got,"beklenen",beklenen)
if got!=beklenen: sorun.append(f"filtre sonucu {got} != {beklenen}")
if not pg.query_selector("[data-act=rmhf]"): sorun.append("filtre çipi yok")
if not pg.query_selector(f"[data-hf={col}].on"): sorun.append("başlıkta filtre göstergesi yok")
# arama kutusu + temizle
pg.click(f"[data-hf={col}]"); bekle(200)
if pg.is_disabled("[data-hclear]"): sorun.append("temizle düğmesi pasif")
pg.fill(".hfq",hedef[:2]); bekle(200)
n1=pg.evaluate("document.querySelectorAll('.hfmenu [data-hv]').length")
print("aramada görünen değer:",n1)
if n1<1 or n1>len(vals): sorun.append("arama listesi hatalı")
pg.keyboard.press("Escape"); bekle(200)
if pg.query_selector(".hfmenu"): sorun.append("Esc menüyü kapatmadı")
pg.click("[data-act=rmhf]"); bekle(400)
if pg.evaluate(S+".get('total')")!=toplam: sorun.append("çip kaldırılınca liste eski haline dönmedi")
# boş değer seçeneği: kayıtlı filtre açıklaması da hata vermemeli
pg.evaluate(S+".set({filters:{durum:'hepsi',hf:{[%r]:{list:[],bos:true}}},page:1})"%col); bekle(400)
print("yalnız boş:",pg.evaluate(S+".get('total')"))
pg.evaluate(S+".set({filters:{durum:'hepsi'},page:1})"); bekle(300)
# durum sütunu: Ayrılan
if "durum" in keys:
    pg.click("[data-hf=durum]"); bekle(200)
    pg.uncheck(".hfmenu [data-hv=aktif]"); pg.click(".hfmenu [data-hok]"); bekle(400)
    if pg.evaluate(S+".get('filters').durum")!="ayrilan": sorun.append("durum filtresi uygulanmadı")
    pg.evaluate(S+".set({filters:{durum:'hepsi'},page:1})"); bekle(300)
# SQL enjeksiyon denemesi: sahte sütun anahtarı yok sayılmalı
pg.evaluate(S+".set({filters:{durum:'hepsi',hf:{'constructor':{list:['x']},'id) OR 1=1 --':{list:['x']}}},page:1})"); bekle(400)
if pg.evaluate(S+".get('total')")!=toplam: sorun.append("sahte hf anahtarı sonucu değiştirdi")
pg.evaluate(S+".set({filters:{durum:'hepsi'},page:1})"); bekle(300)
# ---- 2) Genel Analiz kart sıralama
pg.click(f"[data-hf={col}]"); bekle(200)
pg.evaluate(S+".set({view:'analiz'})"); bekle(500)
if pg.query_selector(".hfmenu"): sorun.append("görünüm değişince menü açık kaldı")
pg.evaluate(S+".set({view:'analiz'})"); bekle(800)
pg.evaluate("localStorage.removeItem('ozluk_kpi_sira')")
pg.evaluate(S+".set({view:'liste'})"); bekle(200); pg.evaluate(S+".set({view:'analiz'})"); bekle(700)
K="[...document.querySelectorAll('.kpi[data-kid]')].map(x=>x.dataset.kid)"
ids=pg.evaluate(K)
print("sayaç kartları:",ids)
if pg.query_selector(".dblk") or pg.query_selector(".dgrip"): sorun.append("büyük kartlarda sürükle tutamacı kalmış")
if len(ids)<3: sorun.append("en az 3 sayaç kartı bekleniyordu")
else:
    pg.locator(f"[data-kid='{ids[0]}']").drag_to(pg.locator(f"[data-kid='{ids[2]}']"), target_position={"x":5,"y":10}); bekle(500)
    yeni=pg.evaluate(K); print("yeni sıra:",yeni)
    if yeni==ids or yeni.index(ids[0])!=1: sorun.append("sürükle-bırak sırayı değiştirmedi "+str(yeni))
    if not pg.evaluate("localStorage.getItem('ozluk_kpi_sira')"): sorun.append("sıra kaydedilmedi")
    pg.evaluate(S+".set({view:'liste'})"); bekle(200); pg.evaluate(S+".set({view:'analiz'})"); bekle(700)
    if pg.evaluate(K)!=yeni: sorun.append("sıra yeniden açılınca korunmadı")
    pg.focus(f"[data-kid='{yeni[0]}']"); pg.keyboard.press("Alt+ArrowRight"); bekle(400)
    k=pg.evaluate(K)
    if k[1]!=yeni[0]: sorun.append("klavyeyle taşıma çalışmadı "+str(k))
    pg.click("[data-dsif]"); bekle(500)
    if pg.evaluate(K)!=ids: sorun.append("sıfırlama varsayılan sırayı getirmedi")
    pg.click(".kpi[data-go]"); bekle(500)
    if pg.evaluate(S+".get('view')")!="liste": sorun.append("sayaç kartı bağlantısı bozuldu")
print("konsol hataları:",[str(e)[:100] for e in errs][:3])
print("sorunlar:",sorun)
assert not sorun and not errs
