# Dilim 36: Satın Almalar — İsimleri düzelt (personel yazımına çevirme)
src=open('t_dilim34.py',encoding='utf-8').read()
exec(src.split("sorun=[]")[0])
sorun=[]
def bekle(pg,ms=300): pg.wait_for_timeout(ms)
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
pg.on("dialog",lambda d: d.accept())
pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr",timeout=8000); bekle(pg,300)
# düzeltilecek yoksa bilgi verir, pencere açmaz
pg.click("#satNameFix"); bekle(pg,300)
if pg.query_selector("#nfGo"): sorun.append("düzeltilecek yokken pencere açıldı")
# iki kaydı büyük harfe çevir, biri listede olmayan isim
pg.evaluate("(()=>{const s=window.__sat;s.rows[0].sorumlu_personel='KİŞİ 1';s.rows[0].onayci='kişi 2';if(s.rows[1])s.rows[1].sorumlu_personel='Bilinmeyen Biri'})()")
pg.click("[data-nav=liste]"); bekle(pg,300); pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr"); bekle(pg,500)
pg.click("#satNameFix"); pg.wait_for_selector("#nfGo"); bekle(pg,200)
if pg.evaluate("document.querySelectorAll('.nf-inc').length")!=1: sorun.append("önizleme satır sayısı")
t=pg.inner_text(".modal-body")
if "KİŞİ 1" not in t or "Kişi 1" not in t or "Kişi 2" not in t: sorun.append("önizleme metni: "+t[:200])
if "Bilinmeyen" in t.split("Değişiklik")[-1]: sorun.append("listede olmayan isim değiştirilmek isteniyor")
pg.click("#nfGo"); bekle(pg,800)
sk=pg.evaluate("window.__sk")
if not sk or len(sk)!=1: sorun.append("gönderim sayısı: "+str(sk)[:150])
else:
    a=sk[0]["alanlar"]
    if a["sorumlu_personel"]!="Kişi 1" or a["onayci"]!="Kişi 2": sorun.append("yeni yazım: "+str((a["sorumlu_personel"],a["onayci"])))
    if "isim düzeltme" not in a["duzenleme_gcm"]: sorun.append("geçmişe yazılmadı")
    if not sk[0].get("rv"): sorun.append("rv gönderilmedi")
# İK'de düğme yok
pg2,_=run("ik",'[{"kod":"edit"}]'); pg2.click("[data-nav=sat]"); pg2.wait_for_selector("#satTable tbody tr"); bekle(pg2,300)
if pg2.query_selector("#satNameFix"): sorun.append("İK için İsimleri Düzelt görünüyor")
print("sorunlar:",sorun,"errs:",errs[:2])
raise SystemExit(1 if sorun else 0)
