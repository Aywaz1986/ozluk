# Liste kontrolü: liste yapıştır -> karşılaştır -> sekmeler -> hızlı kayıt ön dolu açılır -> Excel
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"},{"kod":"export"}]')
sorun=[]
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
def bekle(ms=400): pg.wait_for_timeout(ms)
pg.click("#b_health"); bekle(600)
pg.click("[data-a=liste]"); bekle(600)
# mock kayıtlardan ilk iki sicil
sic=pg.evaluate("__ozlukApp.ctx.repo.listAll({},null).slice(0,2).map(r=>[r.sicil_no,r.adi_soyadi])")
print("özlük örnek:",sic)
metin="Sicil\tAd Soyad\tBölüm\n"+f"{sic[0][0]}\t{sic[0][1]}\tX Birimi\n"+f"{sic[1][0]}\tFarkli Kisi Adi\tX\n"+"ZZ9001\tYeni Personel\tY Birimi\n"+"ZZ9002\tAhmet Çelik Öztürk\tY Birimi\n"+"\tSicilsiz Kişi\tY\n"+"ZZ9001\tYeni Personel\tY Birimi\n"
pg.fill("#lkMetin",metin); bekle(500)
assert "5 satır" in pg.inner_text("#lkOnizle") or "6 satır" in pg.inner_text("#lkOnizle"), pg.inner_text("#lkOnizle")
pg.click("[data-a=kars]"); bekle(500)
t=pg.inner_text("#lkSonuc"); print(t[:300].replace("\n"," | "))
ly=int(pg.inner_text("[data-sek=listedeYok]").split("(")[1].rstrip(")")) if pg.query_selector("[data-sek=listedeYok]") else 0
print("listede yok (sınırlı):",ly)
if ly>50: sorun.append(f"listede yok sınırlanmadı {ly}")
for k,n in [("yok",3),("adFarkli",1),("bosSicil",1),("yinelenen",1)]:
    b=pg.inner_text(f"[data-sek={k}]")
    if f"({n})" not in b: sorun.append(f"{k}: {b} beklenen {n}")
# Geçici sicil: uydurma sicilli kayıt (10001) gerçek sicille güncellenir
pg.evaluate("""()=>{const lc=__ozlukApp.ctx.listCheck;const k=lc.kayitlar();lc.kayitlar=()=>[...k.slice(0,2),{id:777001,sicil_no:'10001',adi_soyadi:'Yeni Basliyan Kisi',ayrilis_tarihi:'',yol:'Y Birimi'},{id:777002,sicil_no:'10002',adi_soyadi:'Baska Gecici',ayrilis_tarihi:'',yol:'Y Birimi'}];
window.__upd=[];__ozlukApp.ctx.repo.update=(id,d,o)=>{window.__upd.push([id,d.sicil_no]);return 1};}""")
pg.fill("#lkMetin",metin+"4455\tYeni Başlıyan Kişi\tY Birimi\n"); bekle(400)
pg.click("[data-a=kars]"); bekle(500)
if "(1)" not in pg.inner_text("[data-sek=gecici]"): sorun.append("geçici sicil bulunamadı: "+pg.inner_text("#lkSonuc")[:200])
pg.click("[data-sek=gecici]"); bekle(200)
pg.click("[data-gs='0']"); bekle(300)
u=pg.evaluate("window.__upd"); print("sicil güncelleme:",u)
if u!=[[777001,"4455"]]: sorun.append(f"güncelleme hatalı {u}")
if "güncellendi" not in pg.inner_text("#lkSonuc"): sorun.append("güncellendi işareti yok")
if "(0)" not in pg.inner_text("[data-sek=gecici]"): sorun.append("geçici sayaç düşmedi")
pg.click("[data-sek=yok]"); bekle(200)
# hızlı kayıt ön dolu
pg.click("[data-hk='0']"); bekle(600)
v=pg.evaluate("[qAd.value,qSoyad.value,qSicil.value]")
print("hızlı kayıt ön doldurma:",v)
if v[2]!="ZZ9001" or v[0]!="Yeni" or v[1]!="Personel": sorun.append(f"ön doldurma hatalı {v}")
# Excel
pg.click(".modal-wrap >> nth=-1 >> [data-x]"); bekle(300)
assert pg.query_selector("#lkMetin"), "liste kontrolü penceresi kapandı"
with pg.expect_download() as d: pg.click(".modal-wrap >> nth=-1 >> [data-a=xlsx]")
print("excel:",d.value.suggested_filename)
print("sorunlar:",sorun,"errs:",errs)
assert not sorun and not errs,(sorun,errs)
