# Dilim 34: Satın Almalar sekmesi (SAT arayüzü Özlük'e taşındı) — sahte köprüyle
src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
SAT='''
 if(m.cmd==="satYukle"){const s=window.__sat=window.__sat||{id:3,rows:[
   {id:1,sat_bolgesi:"Ankara",sat_talep_tarihi:"2026-11-01",sorumlu_personel:"Kişi 1",sicil_no:"S1",onayci:"Kişi 2",seyahat_nedeni:"Malzeme",sat_tarihi:"2026-11-02",olcu_birimi:"Adet",sat_adeti:"5",sehir:"Ankara",sat_aciklamasi:"Test açıklama",sat_firma:"Acme A.Ş.",sat_tutari:"1234.5",para_birimi:"TRY",masraf_yeri:"M1",pyp:"P1",ana_hesap:"A1",sorumlu_muhendis:"SRM1",sat_emri:"4500001",sas_emri:"",ek_sat_emri:"",red_nedeni:"",cep_tel:"",e_mail:"",duzenleme_gcm:"*01.11.2026 10:00 Kayıt oluşturuldu [x]",created_at:"2026-11-01T10:00:00",updated_at:"2026-11-01T10:00:00",rv:"0x0000000000000001"},
   {id:2,sat_bolgesi:"İstanbul",sat_talep_tarihi:"2026-11-05",sorumlu_personel:"Kişi 3",sicil_no:"S3",onayci:null,seyahat_nedeni:"Hizmet",sat_tarihi:null,olcu_birimi:null,sat_adeti:null,sehir:null,sat_aciklamasi:null,sat_firma:"Beta Ltd.",sat_tutari:"200",para_birimi:"USD",masraf_yeri:null,pyp:null,ana_hesap:null,sorumlu_muhendis:null,sat_emri:"",sas_emri:null,ek_sat_emri:null,red_nedeni:"Bütçe",cep_tel:null,e_mail:null,duzenleme_gcm:null,created_at:"2026-11-05T10:00:00",updated_at:"2026-11-05T10:00:00",rv:"0x0000000000000002"}],
   havuz:[{kategori:"bolge",deger:"Ankara"},{kategori:"bolge",deger:"İstanbul"},{kategori:"para_birimi",deger:"TRY"}]};
   return R({satirlar:s.rows,havuz:s.havuz,rol:"yonetici"})}
 if(m.cmd==="satKaydet"){const s=window.__sat;window.__sk=(window.__sk||[]).concat([m.args]);if(window.__skfail)return E("dogrulama","Kayıt başka biri tarafından değiştirilmiş. Listeyi yenileyip tekrar deneyin.");
   let id=m.args.id;const a=Object.assign({},m.args.alanlar);if(id==null){id=++s.id;s.rows.push(Object.assign({id:id,created_at:"2026-12-06T10:00:00",updated_at:"2026-12-06T10:00:00",rv:"0x00000000000000A"+id},a))}
   else{const r=s.rows.find(x=>x.id===id);Object.assign(r,a,{rv:"0x00000000000000B"+id})}
   return R({id:id,rv:"0x0000000000000099"})}
 if(m.cmd==="satSil"){const s=window.__sat;(s.del=s.del||[]).push(Object.assign({},s.rows.find(r=>r.id===m.args.id),{silindi_zaman:"2026-12-12T10:00:00",silen:"TEST\\Yonetici"}));s.rows=s.rows.filter(r=>r.id!==m.args.id);return R({tamam:true})}
 if(m.cmd==="satSilinenler"){return R({silinenler:(window.__sat.del||[])})}
 if(m.cmd==="satGeriAl"){const s=window.__sat;const d=(s.del||[]).find(r=>r.id===m.args.id);s.del=(s.del||[]).filter(r=>r.id!==m.args.id);if(d)s.rows.push(d);return R({tamam:true})}
 if(m.cmd==="satHavuzYaz"){const s=window.__sat;for(const o of m.args.ops){if(o.t==="e")s.havuz.push({kategori:o.kategori,deger:o.deger});else s.havuz=s.havuz.filter(h=>!(h.kategori===o.kategori&&h.deger===o.deger))}return R({tamam:true})}
 E("komut","bilinmiyor "+m.cmd)}}};})();'''
import re as _re
MOCK=_re.sub(r'/\*SATVARSAYILAN\*/.*?/\*SATSON\*/','',MOCK,flags=_re.S)
MOCK=MOCK.replace(' E("komut","bilinmiyor "+m.cmd)}}};})();',SAT)
sorun=[]
def bekle(pg,ms=300): pg.wait_for_timeout(ms)
# --- yönetici
pg,errs=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
pg.on("pageerror",lambda e: sorun.append("pageerror: "+str(e)))
ANS=[]
def _dlg(d):
    d.accept(ANS.pop(0) if ANS else ("" if d.type=="prompt" else None)) if d.type=="prompt" else d.accept()
pg.on("dialog",_dlg)
nav=pg.evaluate("getComputedStyle(document.querySelector('[data-nav=sat]')).display")
if nav=="none": sorun.append("yönetici için Satın Almalar menüsü görünmüyor")
pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr",timeout=8000); bekle(pg,400)
n=pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")
if n!=2: sorun.append(f"liste satırı {n} (2 bekleniyordu)")
if "SAT Emri Yok" not in pg.inner_text("#satTableBody"): sorun.append("emri eksik rozeti yok")
cards=pg.inner_text("#satSummaryBar")
if "Reddedilen" not in cards or "Toplam TRY" not in cards: sorun.append("özet kartları eksik: "+cards[:100])
# arama (Türkçe katlama)
pg.fill("#satSearch","istanbul"); bekle(pg,200)
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=1: sorun.append("arama 'istanbul' → 1 sonuç değil")
pg.fill("#satSearch",""); bekle(pg,200)
# kart filtresi
pg.click("[data-card=red]"); bekle(pg,200)
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=1: sorun.append("Reddedilen kartı filtre 1 değil")
pg.click("[data-card='']"); bekle(pg,200)
# detay paneli
pg.click("#satTableBody tr:not(.detail-row) >> nth=1"); bekle(pg,200)
if not pg.query_selector(".detail-panel"): sorun.append("detay paneli açılmadı")
# --- yeni kayıt
pg.click("#satNew"); pg.wait_for_selector("#f_firma"); bekle(pg,200)
pg.select_option("#f_sorumlu_personel","Kişi 1") if False else None
opts=pg.evaluate("[...document.querySelectorAll('#f_sorumlu_personel option')].length")
print("personel seçenek sayısı:",opts)
pg.click("#mSave"); bekle(pg,200)
if pg.evaluate("window.__sk")  : sorun.append("zorunlu alan boşken kaydedildi")
pg.fill("#f_firma","Yeni Firma"); pg.select_option("#f_sorumlu_personel","__new__"); pg.fill("#f_sorumlu_personel_new","Kişi 7"); 
pg.fill("#f_tutar","1.234,50"); pg.select_option("#f_bolge","__new__"); pg.fill("#f_bolge_new","Izmir")
pg.click("#mSave"); bekle(pg,700)
sk=pg.evaluate("window.__sk")
if not sk or sk[-1]["id"] is not None: sorun.append("yeni kayıt id=null ile gönderilmedi: "+str(sk))
else:
    a=sk[-1]["alanlar"]
    if a["sat_tutari"]!="1234.5": sorun.append("tutar standartlaşmadı: "+a["sat_tutari"])
    if "Kayıt oluşturuldu" not in a["duzenleme_gcm"]: sorun.append("oluşturma geçmişi yok")
n=pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")
if n!=3: sorun.append(f"kayıttan sonra {n} satır (3 bekleniyordu)")
# --- düzenle
pg.click("#satTableBody tr:not(.detail-row) >> nth=2 >> .row-actions button >> nth=0"); pg.wait_for_selector("#f_firma"); bekle(pg,200)
pg.fill("#f_firma","Acme Değişti")
ANS.append("deneme notu")
pg.click("#mSave"); bekle(pg,700)
sk=pg.evaluate("window.__sk"); u=sk[-1]
if u["id"]!=1 or u["rv"]!="0x0000000000000001": sorun.append("düzenlemede id/rv gönderilmedi: "+str(u)[:150])
g=u["alanlar"]["duzenleme_gcm"]
if "Not: deneme notu" not in g or 'Firma / Kurum / Kuruluş: "Acme A.Ş." → "Acme Değişti"' not in g: sorun.append("geçmiş satırları eksik: "+g[-200:])
# --- kopyala
pg.click("#satTableBody tr:not(.detail-row) >> nth=2 >> .row-actions button >> nth=1"); pg.wait_for_selector("#f_firma"); bekle(pg,200)
if pg.input_value("#f_sat_emri")!="" : sorun.append("kopyada SAT emri boşaltılmadı")
if pg.input_value("#f_firma")!="Acme Değişti": sorun.append("kopyada firma taşınmadı")
if "Kopyadan Yeni" not in pg.inner_text(".modal-head"): sorun.append("kopya başlığı yok")
pg.click("#mSave"); bekle(pg,700)
sk=pg.evaluate("window.__sk")
if sk[-1]["id"] is not None: sorun.append("kopya yeni kayıt olarak gönderilmedi")
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=4: sorun.append("kopyadan sonra 4 satır değil")
# --- çakışma
pg.evaluate("window.__skfail=1")
pg.click("#satTableBody tr:not(.detail-row) >> nth=0 >> .row-actions button >> nth=0"); pg.wait_for_selector("#f_firma")
ANS.append(""); pg.fill("#f_firma","X"); pg.click("#mSave"); bekle(pg,700)
if pg.query_selector("#f_firma"): sorun.append("çakışmada pencere kapanıp liste yenilenmedi")
pg.evaluate("window.__skfail=0")
# --- sil
pg.click("#satTableBody tr:not(.detail-row) >> nth=0 >> .row-actions button >> nth=2"); bekle(pg,600)
if pg.evaluate("document.querySelectorAll('#satTableBody > tr:not(.detail-row)').length")!=3: sorun.append("silme sonrası 3 satır değil")
# --- havuz
pg.click("#satManagePools"); pg.wait_for_selector("#poolTabs"); bekle(pg,200)
pg.fill("#poolNewVal","Adana"); pg.click("#poolAddBtn"); bekle(pg,500)
if "Adana" not in pg.inner_text("#poolListWrap"): sorun.append("havuza eklenen değer görünmüyor")
pg.keyboard.press("Escape"); bekle(pg,200)
# --- yazdır seçenekleri
pg.click("#satTableBody tr:not(.detail-row) >> nth=0"); bekle(pg,200)
pg.click(".detail-btns button:has-text('Yazdır')"); bekle(pg,200)
if not pg.query_selector("#pIncGcm"): sorun.append("yazdırma seçenek penceresi yok")
pg.keyboard.press("Escape"); bekle(pg,200)
pg.screenshot(path="/tmp/sat_liste.png")
# Özlük görünümü bozulmadı mı: başka sekmeye geçiş + dönüş
pg.click("[data-nav=liste]"); bekle(pg,500)
if pg.query_selector("#satTable"): sorun.append("sekme değişince SAT içeriği kalmış")
if pg.query_selector(".sat-overlay"): sorun.append("overlay kalmış")
pg.click("[data-nav=sat]"); pg.wait_for_selector("#satTable tbody tr"); bekle(pg,300)
# --- İK: yalnız görür
pg2,errs2=run("ik",'[{"kod":"edit"}]')
pg2.on("pageerror",lambda e: sorun.append("pageerror(ik): "+str(e)))
if pg2.evaluate("getComputedStyle(document.querySelector('[data-nav=sat]')).display")=="none": sorun.append("İK için menü yok")
pg2.click("[data-nav=sat]"); pg2.wait_for_selector("#satTable tbody tr",timeout=8000); bekle(pg2,300)
if pg2.query_selector("#satNew") or pg2.query_selector("#satManagePools") or pg2.query_selector(".row-actions button"): sorun.append("İK için yazma düğmeleri görünüyor")
pg2.click("#satTableBody tr:not(.detail-row) >> nth=0"); bekle(pg2,200)
if pg2.query_selector(".detail-btns button:has-text('Düzenle')") or pg2.query_selector(".detail-btns button:has-text('Sil')"): sorun.append("İK detayında düzenle/sil var")
# --- görüntüleyici: menü yok
pg3,_=run("goruntuleyici",'[]')
if pg3.evaluate("getComputedStyle(document.querySelector('[data-nav=sat]')).display")!="none": sorun.append("görüntüleyiciye menü açık")
print("konsol:",errs[:2],errs2[:2]); print("sorunlar:",sorun)
raise SystemExit(1 if sorun else 0)
