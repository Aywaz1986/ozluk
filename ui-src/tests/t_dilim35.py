# Dilim 35: Satın Almalar — Excel'e aktar, içe aktar (satinalma.db, Excel), mükerrer SAT birleştirme
import sqlite3, os, tempfile
src=open('t_dilim34.py',encoding='utf-8').read()
exec(src.split("sorun=[]")[0])
EK='''
 if(m.cmd==="satTopluEkle"){const s=window.__sat;window.__tk=(window.__tk||[]).concat([m.args]);for(const r of m.args.satirlar){s.rows.push(Object.assign({id:++s.id,rv:"0x00000000000000C"+s.id},r))}for(const h of (m.args.havuz||[]))s.havuz.push(h);return R({eklenen:m.args.satirlar.length})}
 if(m.cmd==="satBirlestir"){const s=window.__sat;window.__bk=m.args.ops;let sil=0;for(const o of m.args.ops){const a=s.rows.find(r=>r.id===o.ana);Object.assign(a,o.alanlar);s.rows=s.rows.filter(r=>!o.sil.includes(r.id));sil+=o.sil.length}return R({grup:m.args.ops.length,silinen:sil})}
 E("komut","bilinmiyor "+m.cmd)}}};})();'''
MOCK=MOCK.replace(' E("komut","bilinmiyor "+m.cmd)}}};})();',EK)
sorun=[]
def bekle(pg,ms=300): pg.wait_for_timeout(ms)
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
pg.on("dialog",lambda d: d.accept())
pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr",timeout=8000); bekle(pg,300)
# Excel'e aktar
with pg.expect_download(timeout=8000) as dl: pg.click("#satExport")
nm=dl.value.suggested_filename
if not nm.startswith("SatinAlma_") or not nm.endswith(".xlsx"): sorun.append("Excel adı: "+nm)
xl=os.path.join(tempfile.gettempdir(),"sat_export.xlsx"); dl.value.save_as(xl)
# içe aktar: satinalma.db (SAT v16 yapısı)
dbp=os.path.join(tempfile.gettempdir(),"satinalma_test.db")
if os.path.exists(dbp): os.remove(dbp)
c=sqlite3.connect(dbp)
cols="sat_bolgesi,sat_talep_tarihi,sorumlu_personel,sicil_no,onayci,seyahat_nedeni,sat_tarihi,olcu_birimi,sat_adeti,sehir,sat_aciklamasi,sat_firma,sat_tutari,para_birimi,masraf_yeri,pyp,ana_hesap,sorumlu_muhendis,sat_emri,sas_emri,ek_sat_emri,red_nedeni,cep_tel,e_mail,duzenleme_gcm".split(",")
c.execute("CREATE TABLE satinalmalar(id INTEGER PRIMARY KEY, "+",".join(x+" TEXT" for x in cols)+", created_at TEXT, updated_at TEXT)")
def ekle(**k):
    v={x:k.get(x) for x in cols}; c.execute("INSERT INTO satinalmalar(%s,created_at) VALUES(%s,?)"%(",".join(cols),",".join("?"*len(cols))),list(v.values())+["2026-01-01T00:00:00"])
ekle(sat_bolgesi="Bursa",sat_talep_tarihi="2026-03-01",sorumlu_personel="Kişi 9",sat_firma="Yeni A.Ş.",sat_tutari="500",para_birimi="EUR",sat_emri="4500777",duzenleme_gcm="*eski satir")
ekle(sat_bolgesi="Ankara",sat_talep_tarihi="2026-11-01",sorumlu_personel="Kişi 1",sicil_no="S1",onayci="Kişi 2",seyahat_nedeni="Malzeme",sat_tarihi="2026-11-02",olcu_birimi="Adet",sat_adeti="5",sehir="Ankara",sat_aciklamasi="Test açıklama",sat_firma="Acme A.Ş.",sat_tutari="1234.5",para_birimi="TRY",masraf_yeri="M1",pyp="P1",ana_hesap="A1",sorumlu_muhendis="SRM1",sat_emri="4500001")  # mevcutla aynı
c.execute("CREATE TABLE secenek_havuzlari(kategori TEXT, deger TEXT)"); c.execute("INSERT INTO secenek_havuzlari VALUES('bolge','Bursa'),('sehir','Bursa'),('xx','yok')"); c.commit(); c.close()
pg.click("#satImport"); pg.wait_for_selector("#impFile"); pg.set_input_files("#impFile",dbp); pg.wait_for_selector("#impAll",timeout=8000); bekle(pg,200)
txt=pg.inner_text("#impInfo")
if "2</b>" not in pg.inner_html("#impInfo") or "1</b> kayıt var" not in pg.inner_html("#impInfo"): sorun.append("önizleme sayıları: "+txt[:150])
if "1 kaydı aktar" not in pg.inner_text("#impGo"): sorun.append("aynısı atlanmadı: "+pg.inner_text("#impGo"))
pg.click("#impGo"); bekle(pg,800)
tk=pg.evaluate("window.__tk")
if not tk or len(tk[0]["satirlar"])!=1: sorun.append("toplu ekle gönderimi: "+str(tk)[:120])
else:
    r=tk[0]["satirlar"][0]
    if r["duzenleme_gcm"]!="*eski satir": sorun.append("eski geçmiş korunmadı")
    if len(tk[0]["havuz"])!=2: sorun.append("havuz değerleri: "+str(tk[0]["havuz"]))
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=3: sorun.append("içe aktarmadan sonra 3 satır değil")
# Excel geri içe aktarma (kendi dışa aktarımı): hepsi mevcut -> 0 yeni
pg.click("#satImport"); pg.wait_for_selector("#impFile"); pg.set_input_files("#impFile",xl); pg.wait_for_selector("#impAll",timeout=8000); bekle(pg,200)
if "0 kaydı aktar" not in pg.inner_text("#impGo"): sorun.append("Excel gidiş-dönüş: "+pg.inner_text("#impGo")+" | "+pg.inner_text("#impInfo")[:120])
pg.click("#mCancel"); bekle(pg,200)
# mükerrer: aynı SAT emriyle iki kayıt
pg.evaluate("""(()=>{const s=window.__sat;s.rows.push(Object.assign({},s.rows[0],{id:++s.id,sat_firma:"Acme Kopya",sat_aciklamasi:null,rv:"0xD"}))})()""")
pg.click("[data-nav=liste]"); bekle(pg,300); pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr"); bekle(pg,500)
pg.click("#satDup"); pg.wait_for_selector("#dupGo"); bekle(pg,200)
if "SAT No: 4500001" not in pg.inner_text("#dupList"): sorun.append("mükerrer grup görünmüyor")
if "Ana kayıt" not in pg.inner_text("#dupList"): sorun.append("ana kayıt seçici yok")
# farklı firma -> çakışma var, varsayılan işaretsiz; işaretle
if pg.evaluate("document.querySelector('.dup-inc').checked"): sorun.append("çakışmalı grup varsayılan işaretli")
pg.check(".dup-inc"); bekle(pg,100)
pg.select_option(".dup-choice[data-f=sat_firma]","Acme A.Ş.")
pg.click("#dupGo"); bekle(pg,800)
bk=pg.evaluate("window.__bk")
if not bk or len(bk[0]["sil"])!=1 or bk[0]["alanlar"]["sat_firma"]!="Acme A.Ş.": sorun.append("birleştirme gönderimi: "+str(bk)[:200])
elif "birleştirmede elenen değer \"Acme Kopya\"" not in bk[0]["alanlar"]["duzenleme_gcm"]: sorun.append("elenen değer geçmişe yazılmadı")
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=3: sorun.append("birleştirme sonrası 3 satır değil")
pg.click("#satDup"); bekle(pg,300)
if pg.query_selector("#dupGo"): sorun.append("mükerrer kalmamasına rağmen pencere açıldı")
# büyük/küçük harf farkı: "KİŞİ 1" kaydı personel listesindeki "Kişi 1" ile eşleşmeli
pg.evaluate("(()=>{const r=window.__sat.rows.reduce((a,b)=>b.id>a.id?b:a);r.sorumlu_personel='KİŞİ 1'})()")
pg.click("[data-nav=liste]"); bekle(pg,300); pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr"); bekle(pg,500)
pg.click("#satTableBody tr:not(.detail-row) >> nth=0 >> .row-actions button >> nth=0"); pg.wait_for_selector("#f_sorumlu_personel"); bekle(pg,200)
sv=pg.evaluate("document.getElementById('f_sorumlu_personel').value"); st=pg.evaluate("document.querySelector('#f_sorumlu_personel option:checked').textContent")
if sv!="Kişi 1" or "listede yok" in st: sorun.append(f"büyük/küçük harf eşleşmedi: {sv!r} {st!r}")
pg.keyboard.press("Escape"); bekle(pg,200)
# İK: yeni düğmeler yok, Excel var
pg2,_=run("ik",'[{"kod":"edit"}]'); pg2.click("[data-nav=sat]"); pg2.wait_for_selector("#satTable tbody tr"); bekle(pg2,300)
if pg2.query_selector("#satImport") or pg2.query_selector("#satDup"): sorun.append("İK için içe aktar/mükerrer görünüyor")
if not pg2.query_selector("#satExport"): sorun.append("İK için Excel'e aktar yok")
print("sorunlar:",sorun,"errs:",errs[:2])
raise SystemExit(1 if sorun else 0)
