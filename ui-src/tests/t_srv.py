import sys
from playwright.sync_api import sync_playwright
MOCK='''
(()=>{const L=[];window.chrome={webview:{addEventListener:(t,f)=>{window.__f=f},postMessage:(m)=>{
 const R=(d)=>setTimeout(()=>window.__f({data:{id:m.id,ok:true,ms:1,data:d}}),5);
 const E=(c,e)=>setTimeout(()=>window.__f({data:{id:m.id,ok:false,code:c,error:e}}),5);
 window.__calls=(window.__calls||[]).concat([m.cmd]);
 if(m.cmd==="loadConn")return R(window.__saved||null);
 if(m.cmd==="connect")return m.args.server==="bad"?E("baglanti","sunucu yok"):R({version:"15"});
 if(m.cmd==="ben")return R(window.__me||{hesap:"ASELSAN\\\\test",rol:"ik",kayitli:true,aktif:true});
 if(m.cmd==="organizasyonYukle")return R([[1,"Test Birimi",null,0,null,null]]);
 if(m.cmd==="personelYukle"){const cols=["id","sicil_no","adi_soyadi","bolum","tc_kimlik_no","dogum_tarihi","org_id","ek_3","kullanici_adi"];
   const all=[];for(let i=1;i<=2500;i++)all.push([i,"S"+i,"Kişi "+i,"Test Birimi","1"+String(i).padStart(10,"0"),"1990-01-02",1,null,i===5?"KİSİ5":null]);
   const s=all.filter(r=>r[0]>m.args.sonId).slice(0,m.args.adet);return R({kolonlar:cols,satirlar:s,rvler:s.map(r=>'00000000000'+String(r[0]).padStart(5,'0')),son:s.length?s[s.length-1][0]:m.args.sonId,bitti:s.length<m.args.adet});}
 window.__posted=(window.__posted||[]).concat([m]);
 if(m.cmd==="personelGecmis")return R({satirlar:[[1,"2024-01-01 10:00:00",5,"S5","Kişi 5","güncelleme","Bölüm","a","b",null,"ASELSAN-x"]],son:1,bitti:true});
 if(m.cmd==="personelEkle")return R({id:9999,rv:"00000000000000FF"});
 if(m.cmd==="personelYaz"){if(window.__fail)return E("cakisma","Kayıt başka biri tarafından değiştirilmiş");return R({sonuc:m.args.ops.filter(o=>o.t==="u").map(o=>({id:o.id,rv:"0000000000000AAA"})),guncellenen:1,silinen:0});}
 if(m.cmd==="ayarYukle")return R([["org_seviyeler","[\\"Daire\\"]",0],["tercihler","{\\"a\\":1}",1]]);
 if(m.cmd==="ayarYaz"){if(window.__afail)return E("yetki","Ortak ayarı yalnızca yönetici değiştirebilir.");return R({tamam:true})}
 if(m.cmd==="personelEkleToplu"){window.__ti=(window.__ti||0)+1;if(window.__tfail)return E("dogrulama","Kayıt 3 (S-1 Ad): Bu sicil no veya TC kimlik no başka bir kayıtta zaten var.");return R({sonuc:m.args.kayitlar.map((k,i)=>({id:20000+window.__ti*100+i,rv:"00000000000000AA"}))})}
 if(m.cmd==="gunlukYaz"){window.__gy=(window.__gy||[]).concat([m.args.tur]);return R({tamam:true})}
 if(m.cmd==="belgeTasi"){if(window.__tasifail)return E("yetki","Kayıt birleştirmeyi yalnızca yönetici yapabilir.");return R({tasinan:1})}
 if(m.cmd==="belgeMeta")return R({satirlar:[[1,5,"Diploma","Lisans","l.pdf","application/pdf",100,100,"2026-01-01 10:00","ASELSAN-x"]],son:1,bitti:true});
 if(m.cmd==="belgeVeri"){if(window.__bfail)return E("yetki","Belge içeriğini görme yetkiniz yok.");return R({veri:"JVBERg==",mime:"application/pdf",ad:"l.pdf",baslik:"Lisans"})}
 if(m.cmd==="belgeEkle")return R({id:77,tarih:"2026-11-05 12:00",yukleyen:"ASELSAN-x",boyut:12});
 if(m.cmd==="belgeSil")return R({tamam:true});
 if(m.cmd==="belgeTurDegistir")return R({tamam:true});
 if(m.cmd==="fotoYukle"){window.__fy=(window.__fy||0)+1;return R({fotolar:m.args.ids.filter(i=>i===5).map(i=>[i,"AQID"])})}
 if(m.cmd==="alanYukle")return R([[3,"Mevcut Alan","text",null,7,0,0,0,1,1]]);
 if(m.cmd==="alanYaz"){if(window.__afail2)return E("yetki","Özel alanları yalnızca tüm kurum kapsamlı yönetici değiştirebilir.");return R({harita:m.args.ops.filter(o=>o.t==="a").map((o,i)=>[0,10+i])})}
 if(m.cmd==="orgYaz"){if(window.__ofail)return E("dogrulama","Bu ad aynı üst düğümün altında zaten var.");return R({harita:m.args.ops.filter(o=>o.t==="a").map(o=>[o.tmp,o.tmp+100])})}
 if(m.cmd==="talepYukle")return R({satirlar:[[40,"T-1",5,"yeni","[\\"adi_soyadi\\"]","gonderildi","a@b.co","2026-11-01 10:00:00","2026-11-01 10:00:00","2026-11-15",0,null,null,null,null,null,null]],son:40,bitti:true});
 if(m.cmd==="talepYaz"){if(window.__tfail2)return E("yetki","Bilgi talebi işlemi için yetkiniz yok.");return R({harita:m.args.ops.map((o,i)=>[i,o.t==="a"?(window.__tid?++window.__tid:41):o.id]).filter((x,i)=>m.args.ops[i].t==="a")})}
 if(m.cmd==="kullaniciRozet")return R([{hesap:"ASELSAN\\\\kisi5",rol:"ik",kapsam_org_id:null,aktif:true,ozel:true},{hesap:"ASELSAN\\\\test",rol:"ik",kapsam_org_id:null,aktif:true,ozel:false}]);
 if(m.cmd==="kullaniciListe")return R([{id:1,hesap:"ASELSAN\\\\kisi5",ad:"G",rol:"ik",kapsam_org_id:null,aktif:true,yetkiler:'[{"kod":"export","izin":false}]',kisi_id:5,kisi_adi:"Kişi 5"}]);
 if(m.cmd==="kullaniciYaz"){if(window.__kfail)return E("dogrulama","En az bir etkin, tüm kurum kapsamlı yönetici kalmalıdır.");return R({sayi:m.args.ops.length})}
 if(m.cmd==="logYukle"){if(window.__lfail)return E("yetki","İşlem günlüğünü görme yetkiniz yok.");window.__lcalls=(window.__lcalls||[]);window.__lcalls.push([m.args.bas,m.args.bit]);return R({satirlar:[[900,"2026-11-05 10:00:00","Erişim","Kart açıldı",5,"ASELSAN\\\\x"],[901,"2026-11-05 11:00:00","Kullanıcı yönetimi","a → ik",null,"ASELSAN\\\\y"]],son:901,bitti:true})}
 if(m.cmd==="personelSurum")return R({sayi:2500,enYuksekRv:5,orgSayi:1,orgHash:window.__oh||7,belgeSayi:3,belgeHash:window.__bh||11});
 if(m.cmd==="surumKontrol")return R({durum:"ok",mesaj:"",engelle:false,uygulama:"0.1.30"});
 if(m.cmd==="varsayilanBaglantiYaz"){window.__vy=m.args;return R({yol:"X:\\ortak\\Ozluk.baglanti.json"})}
 if(m.cmd==="outlookVar")return R({var:true});
 if(m.cmd==="outlookTaslak"){window.__ol=(window.__ol||[]);window.__ol.push({to:m.args.to,kaydet:m.args.kaydet,ek:m.args.ek.map(e=>[e.ad,e.veri.length])});if(window.__olfail)return E("outlook","Klasik Outlook bulunamadı.");return R({tamam:true})}
 if(m.cmd==="asgariSurumOku")return R({asgari:"0.1.5",uygulama:"0.1.30",sema:14});
 if(m.cmd==="asgariSurumAyarla"){window.__asg=m.args.surum;if(window.__asgfail)return E("dogrulama","Asgari sürüm çalışan sürümden (0.1.30) büyük olamaz; kendinizi kilitlersiniz.");return R(true)}
 E("komut","bilinmiyor "+m.cmd)}}};})();
'''
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.add_init_script(MOCK)
    pg.goto('file:///tmp/idx.html');pg.wait_for_selector('#srvOv',timeout=15000)
    # kayıtsız kullanıcı
    pg.evaluate('window.__me={hesap:"X\\\\y",kayitli:false,aktif:false}')
    pg.click('#srvAdm');pg.wait_for_selector('#srvS');pg.fill('#srvS','toka03,1');pg.click('#srvGo');pg.wait_for_timeout(400)
    print('kayitsiz:',pg.inner_text('#srvE'))
    pg.evaluate('window.__me=null')
    pg.fill('#srvS','bad');pg.click('#srvGo');pg.wait_for_timeout(300);print('hata:',pg.inner_text('#srvE'))
    pg.fill('#srvS','toka03,1');pg.click('#srvGo');pg.wait_for_selector('#srvBar',timeout=20000);pg.wait_for_timeout(800)
    print('bar:',pg.inner_text('#srvBar'))
    print('overlay kapandi:',pg.evaluate('!document.getElementById("srvOv")'))
    print(pg.evaluate('''()=>{const c=__ozlukApp.ctx;return JSON.stringify({n:c.database.count(),role:c.access.role,ro:c.store.get("readOnly"),
      canEdit:c.access.can("edit"),canDel:c.access.can("delete"),reveal:c.access.can("reveal"),exp:c.access.can("export"),org:c.database.all("SELECT COUNT(*) c FROM organizasyon")[0].c,
      p:c.database.all("SELECT sicil_no,dogum_tarihi FROM personeller WHERE id=2500")[0]})}'''))
    pg.click('[data-nav=liste]');pg.wait_for_timeout(800)
    print('satir:',pg.evaluate('document.querySelectorAll("#twrap tbody tr").length'))
    print('gizli:',pg.evaluate('["#banner","#b_connect","#b_backups","#pill"].map(s=>getComputedStyle(document.querySelector(s)).display)'))
    pg.screenshot(path='/tmp/srv.png')
    # --- yazma (Dilim 5)
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.repo.update(5,{adi_soyadi:"Yeni Ad",bolum:"X Birimi"})');pg.wait_for_timeout(900)
    print('yaz:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="personelYaz").map(m=>m.args.ops.map(o=>({t:o.t,id:o.id,rv:o.rv,k:Object.keys(o.alanlar)}))))'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.repo.update("11",{adi_soyadi:"Metin Kimlik"})');pg.wait_for_timeout(900)
    print('metin id:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="personelYaz").map(m=>m.args.ops.map(o=>[typeof o.id,o.rv])))'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.repo.bulkUpdate([6,7,8],{bolum:"Toplu"},{sebep:"s"})');pg.wait_for_timeout(900)
    print('toplu:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="personelYaz").map(m=>m.args.ops.map(o=>o.id)))'))
    r=pg.evaluate('''async()=>{const c=__ozlukApp.ctx;const id=await c.repo.create({sicil_no:"N1",adi_soyadi:"Yeni Kişi"},{org:null});
      return JSON.stringify({id,var:!!c.repo.get(9999),n:c.database.count(),posted:window.__posted.filter(m=>m.cmd==="personelEkle").length})}''')
    print('ekle:',r)
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici"');pg.evaluate('__ozlukApp.ctx.repo.remove(9999)');pg.wait_for_timeout(900)
    print('sil:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="personelYaz").map(m=>m.args.ops.map(o=>[o.t,o.id,o.rv])))'))
    pg.evaluate('window.__fail=true')
    pg.evaluate('__ozlukApp.ctx.repo.update(10,{adi_soyadi:"Çakışma"})');pg.wait_for_timeout(1500)
    print('cakisma sonrasi ad:',pg.evaluate('__ozlukApp.ctx.repo.get(10).adi_soyadi'),'| gecmis:',pg.evaluate('__ozlukApp.ctx.database.all("SELECT COUNT(*) c FROM personel_degisiklik")[0].c'))
    # --- ayarlar (Dilim 6a)
    pg.evaluate('window.__fail=false;window.__posted=[]')
    print('ayar yuklendi:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.database.all("SELECT anahtar,deger FROM ayarlar WHERE anahtar IN (\'org_seviyeler\',\'tercihler\')"))'))
    pg.evaluate('''()=>{const d=__ozlukApp.ctx.database;
      d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kurallar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",['{"x":1}']);
      d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('kurallar',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",['{"x":2}']);
      d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('tercihler',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",['{"b":2}']);
      d.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('roller',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",['{}']);
      d.run("INSERT INTO ayarlar (anahtar,deger) VALUES (?,?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",['kayitli_filtreler','[]']);
      d.run("DELETE FROM ayarlar WHERE anahtar='org_seviyeler'");}''');pg.wait_for_timeout(1500)
    print('ayarYaz:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="ayarYaz").map(m=>[m.args.anahtar,m.args.deger,m.args.kisisel]))'))
    pg.evaluate('window.__afail=true;window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES (\'kurallar\',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",[\'{"x":3}\'])');pg.wait_for_timeout(1500)
    print('hata sonrasi org_seviyeler geri:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.database.all("SELECT deger FROM ayarlar WHERE anahtar=\'org_seviyeler\'"))'))
    print('admin:',pg.evaluate('__ozlukApp.ctx.access.can("admin")'))
    # --- organizasyon (Dilim 6b)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici"')
    print('org perm:',pg.evaluate('__ozlukApp.ctx.access.can("org")'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('window.__yid=__ozlukApp.ctx.org.add("Yeni Daire",null)');pg.wait_for_timeout(1200)
    print('org add:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="orgYaz").map(m=>m.args.ops.map(o=>[o.t,o.tmp,o.ad,o.ust])))'),'| yerel id:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.database.all("SELECT id,ad FROM organizasyon ORDER BY id"))'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.org.load();window.__ky=__ozlukApp.ctx.org.rename(1,"Yeniden Ad")');pg.wait_for_timeout(2500)
    print('org rename:',pg.evaluate('JSON.stringify(window.__posted.map(m=>m.cmd==="personelYaz"?["personelYaz",m.args.ops.length,m.args.ops[0].islem,Object.keys(m.args.ops[0].alanlar)]:[m.cmd,(m.args.ops||[]).map&&(m.args.ops||[]).map(o=>[o.t,o.id,o.ad])]).filter(x=>x[0]!=="ayarYaz"))'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.org.remove(102,null)');pg.wait_for_timeout(1200)
    print('org sil:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="orgYaz").map(m=>m.args.ops.map(o=>[o.t,o.id,o.id_yeni,(o.metin||"").slice(0,30)])))'))
    pg.evaluate('window.__ofail=true')
    pg.evaluate('try{__ozlukApp.ctx.org.add("Hata",null)}catch(e){}');pg.wait_for_timeout(1500)
    print('hata sonrasi org:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.database.all("SELECT id,ad FROM organizasyon ORDER BY id"))'))
    # --- özel alanlar (Dilim 6c)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici"')
    print('alan yuklendi:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.cfields.list().map(d=>[d.id,d.etiket]))'),'| sutun:',pg.evaluate('__ozlukApp.ctx.database.all("PRAGMA table_info(personeller)").some(x=>x.name==="ek_3")'))
    pg.evaluate('window.__posted=[]')
    print('add ->',pg.evaluate('__ozlukApp.ctx.cfields.add({etiket:"Yeni Alan",tur:"text",sekme:7})'))
    print('add gonderilen:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="alanYaz").map(m=>m.args.ops.map(o=>[o.t,o.etiket||o.metin])))'),'| yerel:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.cfields.list().map(d=>d.id))'),pg.evaluate('__ozlukApp.ctx.database.all("PRAGMA table_info(personeller)").some(x=>x.name==="ek_10")'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.cfields.update(10,{etiket:"Yeni Alan 2",tur:"text",sekme:7})');pg.wait_for_timeout(1200)
    pg.evaluate('__ozlukApp.ctx.cfields.setActive(10,false)');pg.wait_for_timeout(1200)
    print('update/pasif:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="alanYaz").map(m=>m.args.ops.map(o=>[o.t,o.id,o.etiket||o.metin,o.aktif])))'))
    pg.evaluate('window.__afail2=true')
    print('yetkisiz add:',pg.evaluate('__ozlukApp.ctx.cfields.add({etiket:"Kacak",tur:"text",sekme:7}).then(()=>"olustu",e=>"hata: "+e.message)'),'| yerelde yok:',pg.evaluate('!__ozlukApp.ctx.cfields.list().some(d=>d.etiket==="Kacak")'))
    # --- belge + fotoğraf (Dilim 7)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici"')
    print('foto 5:',pg.evaluate('JSON.stringify(Array.from(__ozlukApp.ctx.repo.getPhoto(5)||[]))'),'| foto 6:',pg.evaluate('__ozlukApp.ctx.repo.getPhoto(6)'),'| fotoYukle cagri:',pg.evaluate('window.__fy'))
    print('belge listesi:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.docs.list(5).map(d=>[d.id,d.tur,d.baslik]))'))
    print('belge blob:',pg.evaluate('__ozlukApp.ctx.docs.blob(1).then(b=>[b.bytes.length,b.mime,b.name])'))
    pg.evaluate('window.__posted=[]')
    print('belge ekle:',pg.evaluate('__ozlukApp.ctx.docs.add(5,new File(["%PDF-1.4 deneme"],"d.pdf",{type:"application/pdf"}),{tur:"Sertifika",baslik:"Dnm"}).then(r=>r.name)'),'| liste:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.docs.list(5).map(d=>d.id))'),'| gonderilen:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="belgeEkle").map(m=>[m.args.pid,m.args.tur,m.args.mime,m.args.veri.length>0]))'))
    pg.evaluate('__ozlukApp.ctx.docs.remove(77)')
    pg.wait_for_timeout(300)
    print('belge sil:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.docs.list(5).map(d=>d.id))'))
    pg.evaluate('window.__bfail=true')
    print('yetkisiz blob:',pg.evaluate('__ozlukApp.ctx.docs.blob(1).then(()=>"acildi",e=>"hata: "+e.message)'))
    pg.evaluate('window.__bfail=false;window.__fy=0')
    pg.evaluate('__ozlukApp.ctx.repo.srv.reload(()=>{})');pg.wait_for_timeout(2500)
    print('yenileme sonrasi foto korundu:',pg.evaluate('Array.from(__ozlukApp.ctx.repo.getPhoto(5)||[]).length'),'| tekrar fotoYukle:',pg.evaluate('window.__fy||0'))
    # --- içe aktarma + günlük (Dilim 8a)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";window.__posted=[];window.__ti=0;window.__gy=[]')
    r=pg.evaluate('''(async()=>{const recs=[];for(let i=0;i<120;i++)recs.push({status:"yeni",data:{sicil_no:"IM"+i,adi_soyadi:"Aktarma "+i},org:null});
      recs.push({status:"guncelle",id:7,data:{unvan:"Aktarilan Unvan",bolum:"Yeni Bolum"}});recs.push({status:"atla"});recs.push({status:"hata"});
      let son=0;const s=await __ozlukApp.ctx.repo.importRecords(recs,{onProgress:(i,n)=>{son=i}});
      return JSON.stringify([s,son,__ozlukApp.ctx.database.get("SELECT COUNT(*) c FROM personeller WHERE sicil_no LIKE 'IM%'").c,__ozlukApp.ctx.database.get("SELECT unvan FROM personeller WHERE id=7").unvan])})()''')
    print('iceaktar:',r,'| toplu cagri:',pg.evaluate('window.__ti'))
    pg.wait_for_timeout(800)
    print('guncelle gonderildi:',pg.evaluate('JSON.stringify(window.__posted.map(m=>[m.cmd,(m.args.ops||[]).map(o=>[o.id,o.islem,Object.keys(o.alanlar||{})])]))'),'| gunluk:',pg.evaluate('JSON.stringify(window.__gy)'))
    pg.evaluate('window.__tfail=true')
    print('hatali toplu:',pg.evaluate('__ozlukApp.ctx.repo.importRecords([{status:"yeni",data:{sicil_no:"X",adi_soyadi:"Y"},org:null}]).then(()=>"ok",e=>"hata: "+e.message)'),'| yerelde yok:',pg.evaluate('__ozlukApp.ctx.database.get("SELECT COUNT(*) c FROM personeller WHERE sicil_no=\'X\'").c'))
    pg.evaluate('window.__tfail=false')
    print('sqlite disa aktarma:',pg.evaluate('(()=>{try{__ozlukApp.ctx.exporter.run({format:"sqlite"});return "acildi"}catch(e){return e.message}})()'))
    # --- mükerrer birleştirme (Dilim 8b)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";window.__posted=[]')
    r=pg.evaluate('''(async()=>{const repo=__ozlukApp.ctx.repo;await repo.mergeRecords(7,[8,9],{sicil_no:repo.get(7).sicil_no,adi_soyadi:"Birlesik Kisi"},undefined);
      return JSON.stringify([repo.get(8),repo.get(9),repo.get(7).adi_soyadi])})()''')
    print('birlestirme yerel:',r)
    print('birlestirme gonderilen:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>["belgeTasi","personelYaz"].includes(m.cmd)).map(m=>[m.cmd,m.cmd==="belgeTasi"?[m.args.kaynak,m.args.hedef]:m.args.ops.map(o=>[o.t,o.id,o.islem])]))'))
    pg.evaluate('window.__tasifail=true;window.__posted=[]')
    print('yetkisiz birlestirme:',pg.evaluate('__ozlukApp.ctx.repo.mergeRecords(10,[11],{sicil_no:"x",adi_soyadi:"y"}).then(()=>"ok",e=>"hata: "+e.message)'),'| 11 duruyor:',pg.evaluate('!!__ozlukApp.ctx.repo.get(11)'))
    pg.evaluate('window.__tasifail=false')
    pg.evaluate('__ozlukApp.ctx.access.role="duzenleyici"')
    print('ik mukerrer degil:',pg.evaluate('(()=>{try{__ozlukApp.ctx.repo.dupIgnore("k");return "acildi"}catch(e){return e.message}})()'))
    # --- bilgi talepleri (Dilim 8c)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";window.__posted=[]')
    print('talep yuklendi:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.database.all("SELECT id,talep_id,durum FROM bilgi_talepleri"))'))
    r=pg.evaluate('''(async()=>{const rq=__ozlukApp.ctx.requests;const r=await rq.create({personelId:6,tur:"yeni",keys:rq.keysFor("yeni"),eposta:"x@y.co",sonTarih:"2026-12-01"});
      return JSON.stringify([r.id,r.durum,__ozlukApp.ctx.database.all("SELECT id FROM bilgi_talepleri ORDER BY id").map(x=>x.id)])})()''')
    print('talep olustur (beklenen id 41):',r)
    pg.evaluate('window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.requests.remind(41);__ozlukApp.ctx.requests.cancel(40)')
    pg.wait_for_timeout(600)
    print('talep senk:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="talepYaz").map(m=>m.args.ops.map(o=>[o.t,o.id,o.durum,o.hatirlatma])))'))
    pg.evaluate('window.__tfail2=true;window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.requests.cancel(41)')
    pg.wait_for_timeout(900)
    print('talep hata -> yenileme:',pg.evaluate('window.__posted.some(m=>m.cmd==="talepYukle")'),'| durum:',pg.evaluate('__ozlukApp.ctx.requests.get(41)?.durum'))
    print('talep olustur yetkisiz:',pg.evaluate('(async()=>{const rq=__ozlukApp.ctx.requests;try{await rq.create({personelId:6,tur:"yeni",keys:rq.keysFor("yeni"),eposta:"x@y.co"});return "ok"}catch(e){return "hata: "+e.message}})()'),'| yerelde kalan:',pg.evaluate('__ozlukApp.ctx.database.all("SELECT COUNT(*) c FROM bilgi_talepleri")[0].c'))
    pg.evaluate('window.__tfail2=false;__ozlukApp.ctx.access.role="duzenleyici"')
    # --- kullanıcılar ve yetkiler (Dilim 9a)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici"')
    print('rozet:',pg.evaluate('__ozlukApp.ctx.kullaniciRozet(__ozlukApp.ctx.repo.get(5))'),'| eslesmeyen:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.kullaniciRozet(__ozlukApp.ctx.repo.get(6)))'))
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.me={...s.me,rol:"yonetici",kapsam_org_id:null};s._kullaniciEkrani()})()');pg.wait_for_timeout(500)
    pg.click('[data-yeni]');pg.wait_for_selector('#uaPL',state='attached',timeout=4000)
    et=pg.evaluate('document.querySelector("#uaPL option").value')
    pg.fill('#uaA',et);pg.wait_for_timeout(200)
    print('combobox: secenek sayisi:',pg.evaluate('document.querySelectorAll("#uaPL option").length'),'| etiket:',et,'| hesap:',pg.evaluate('document.getElementById("uaH").value'),'| ad:',pg.evaluate('document.getElementById("uaA").value'))
    pg.fill('#uaH','ASELSAN\\elle.yazildi');pg.fill('#uaA',et);pg.wait_for_timeout(200)
    print('elle degisen hesap korunur:',pg.evaluate('document.getElementById("uaH").value'))
    pg.evaluate('[...document.querySelectorAll("[data-x]")].pop().click()');pg.wait_for_timeout(200)
    print('liste:',pg.evaluate('[...document.querySelectorAll(".modal-body tbody tr")].map(r=>r.innerText.replace(/\\s+/g," "))'))
    pg.click('[data-d="1"]');pg.wait_for_timeout(300)
    print('oz yetki isaretleri:',pg.evaluate('[...document.querySelectorAll("#uaY [data-y]")].filter(c=>c.checked).map(c=>c.dataset.y).join(",")'))
    pg.evaluate('document.getElementById("uaR").value="goruntuleyici";document.getElementById("uaR").dispatchEvent(new Event("change"))')
    pg.evaluate('document.querySelector("#uaY [data-y=edit]").click()')
    print('uyari:',pg.evaluate('document.getElementById("uaU").innerText'),'| ozet:',pg.evaluate('document.getElementById("uaOz").innerText'))
    pg.evaluate('window.__posted=[]')
    pg.evaluate('[...document.querySelectorAll(".modal-foot [data-ok]")].pop().click()');pg.wait_for_timeout(700)
    print('kaydet:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="kullaniciYaz").map(m=>m.args.ops))'))
    pg.evaluate('window.__kfail=true;window.__posted=[]')
    pg.click('[data-d="1"]');pg.wait_for_timeout(300)
    pg.evaluate('[...document.querySelectorAll(".modal-foot [data-ok]")].pop().click()');pg.wait_for_timeout(600)
    print('hata toast:',pg.evaluate('document.body.innerText.includes("tüm kurum kapsamlı yönetici kalmalıdır")'),'| modal acik:',pg.evaluate('!!document.getElementById("uaR")'))
    pg.evaluate('window.__kfail=false;document.querySelectorAll(".modal-x").forEach(b=>b.click())')
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.perms=new Set(["export"]);})()')
    print('ozel yetki seti:',pg.evaluate('JSON.stringify(["export","edit","reveal"].map(p=>__ozlukApp.ctx.access.can(p)))'))
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.perms=null;s.me={...s.me,rol:"ik"};__ozlukApp.ctx.access.role="duzenleyici"})()')
    # --- sunucu günlüğü (Dilim 9b)
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";window.__lcalls=[]')
    pg.evaluate('__ozlukApp.logs.open()');pg.wait_for_timeout(700)
    print('gunluk debug:',pg.evaluate('JSON.stringify([document.querySelectorAll(".logroot").length,(document.querySelector(".logroot")||{}).innerHTML?.slice(0,200),(document.body.innerText.match(/Günlük[^\\n]*/)||["-"])[0]])'))
    print('gunluk satirlari:',pg.evaluate('[...document.querySelectorAll(".logroot tbody tr")].map(r=>r.innerText.replace(/\\s+/g," "))'),'| cagri:',pg.evaluate('JSON.stringify(window.__lcalls)'))
    pg.evaluate('(()=>{const e=document.querySelector("[data-f=from]");e.value="2025-01-01";e.dispatchEvent(new Event("change",{bubbles:true}))})()');pg.wait_for_timeout(700)
    print('aralik genisleyince cagri:',pg.evaluate('JSON.stringify(window.__lcalls)'))
    pg.evaluate('document.querySelectorAll(".modal-x").forEach(b=>b.click());window.__lfail=true')
    pg.evaluate('__ozlukApp.logs.open()');pg.wait_for_timeout(600)
    print('yetkisiz: modal acilmadi:',pg.evaluate('!document.querySelector(".logroot")'),'| toast:',pg.evaluate('document.body.innerText.includes("görme yetkiniz yok")'))
    pg.evaluate('window.__lfail=false;__ozlukApp.ctx.access.role="duzenleyici"')
    # --- ayar sekmeleri (Dilim 9c)
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.me={...s.me,rol:"yonetici",kapsam_org_id:null};__ozlukApp.ctx.access.role="yonetici";window.__posted=[]})()')
    pg.evaluate('__ozlukApp.ctx.access.apply()')
    pg.evaluate('__ozlukApp.fonts.open()');pg.wait_for_timeout(500)
    print('sekmeler (gorunen):',pg.evaluate('[...document.querySelectorAll(".stabbtn")].filter(b=>b.offsetParent).map(b=>b.dataset.st).join(",")'))
    pg.evaluate('document.querySelector(".stabbtn[data-st=guv]").click()');pg.wait_for_timeout(300)
    print('guv: PIN bolumu gizli:',pg.evaluate('!document.querySelector("[data-p=guv] .encbox").offsetParent'),'| kopya gizli:',pg.evaluate('[...document.querySelectorAll("[data-p=guv] section[data-local]")].every(x=>!x.offsetParent)'),'| maske kutusu gorunur:',pg.evaluate('!!document.getElementById("maskOn").offsetParent'),'| kullanici dugmesi gorunur:',pg.evaluate('!!document.querySelector("[data-a=srv-users]").offsetParent'))
    pg.evaluate('document.querySelector("[data-a=srv-users]").click()');pg.wait_for_timeout(600)
    print('kullanici ekrani acildi:',pg.evaluate('document.body.innerText.includes("Kullanıcılar ve yetkiler")&&!!document.querySelector("[data-d]")'))
    pg.evaluate('document.querySelectorAll(".modal-x").forEach(b=>b.click())')
    pg.evaluate('__ozlukApp.fonts.open()');pg.wait_for_timeout(400)
    pg.evaluate('document.querySelector(".stabbtn[data-st=talep]").click()');pg.wait_for_timeout(300)
    print('talep sablon sekmesi gorunur:',pg.evaluate('!!document.getElementById("btKY").offsetParent'))
    pg.evaluate('(()=>{__ozlukApp.ctx.requests.setAyar({gun:11})})()');pg.wait_for_timeout(700)
    print('talep ayari sunucuya:',pg.evaluate('JSON.stringify(window.__posted.filter(m=>m.cmd==="ayarYaz").map(m=>[m.args.anahtar,m.args.kisisel]))'))
    pg.evaluate('document.querySelectorAll(".modal-x").forEach(b=>b.click());__ozlukApp.ctx.access.role="duzenleyici"')
    # --- durum paneli (Dilim 9d)
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.args={server:"SRV01,1433",database:"SST_Ozluk"};s.me={...s.me,rol:"ik"};s._bar()})()')
    print('panel (duzenleyici) sunucu/veritabani gizli:',pg.evaluate('!document.getElementById("srvBar").innerText.includes("SRV01")&&!document.getElementById("srvBar").innerText.includes("SST_Ozluk")'),'| kullanici/rol var:',pg.evaluate('/Rol/.test(document.getElementById("srvBar").innerText)'),'| kullanici butonu yok:',pg.evaluate('!document.getElementById("srvKul")'))
    print('duzenleyici: Sunucu/Veritabani satiri yok:',pg.evaluate('!/Sunucu\\n|Veritaban/.test(document.getElementById("srvBar").innerText.replace("Sunucu tipi",""))'),'| Sunucu tipi var:',pg.evaluate('document.getElementById("srvBar").innerText.includes("Sunucu tipi")&&document.getElementById("srvBar").innerText.includes("SQL Server")'),'| baslik:',pg.evaluate('document.getElementById("srvTitle").textContent'))
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.me={...s.me,rol:"yonetici"};s._bar()})()')
    print('yonetici: ilk satir Sunucu tipi:',pg.evaluate('document.querySelector("#srvBar .r span").textContent'),'| baslik:',pg.evaluate('document.getElementById("srvTitle").textContent'))
    pg.evaluate('__ozlukApp.ctx.server._kayHata()');print('kaydedilemedi karti:',pg.evaluate('JSON.stringify([document.getElementById("srvTitle").textContent,document.getElementById("srvBar").classList.contains("hata")])'))
    pg.evaluate('__ozlukApp.ctx.server._hata=null;__ozlukApp.ctx.server.q.push({t:"x"});__ozlukApp.ctx.server._status()');print('kaydediliyor karti:',pg.evaluate('document.getElementById("srvTitle").textContent'))
    pg.evaluate('__ozlukApp.ctx.server.q.length=0;__ozlukApp.ctx.server._status()');print('baglandi karti:',pg.evaluate('document.getElementById("srvTitle").textContent'))
    print('panel (yonetici) sunucu/veritabani gorunur:',pg.evaluate('document.getElementById("srvBar").innerText.includes("SRV01,1433")&&document.getElementById("srvBar").innerText.includes("SST_Ozluk")'),'| boyut:',pg.evaluate('JSON.stringify([document.getElementById("srvBar").offsetWidth,document.getElementById("srvBar").offsetHeight])'))
    pg.click('#srvCol');print('kucultme:',pg.evaluate('document.getElementById("srvBar").classList.contains("kucuk")'),'| buyut:',pg.evaluate('(()=>{document.getElementById("srvCol").click();return !document.getElementById("srvBar").classList.contains("kucuk")})()'))
    pg.evaluate('(()=>{const s=__ozlukApp.ctx.server;s.me={...s.me,rol:"ik"};s._bar()})()')
    # --- otomatik yenileme: başkası organizasyonu değiştirdi
    pg.wait_for_timeout(21000)   # kendi yazımlarımızın izi tazelensin, ilk tur geçsin
    pg.evaluate('window.__oh=99;window.__posted=[]')
    pg.wait_for_timeout(22000)
    print('oto yenileme:',pg.evaluate('JSON.stringify([...new Set(window.__posted.map(m=>m.cmd))])'),'| yeni bayrak:',pg.evaluate('document.getElementById("srvBar").classList.contains("yeni")'))
    pg.evaluate('document.body.insertAdjacentHTML("beforeend","<div class=modal-wrap id=mw></div>");window.__oh=123;window.__posted=[]')
    pg.wait_for_timeout(22000)
    print('pencere aciksa yenilemez:',pg.evaluate('window.__posted.filter(m=>m.cmd==="personelGecmis").length'),'| bayrak:',pg.evaluate('document.getElementById("srvBar").classList.contains("yeni")'))
    pg.evaluate('document.getElementById("mw").remove()')
    pg.wait_for_timeout(22000)
    print('pencere kapaninca yeniler:',pg.evaluate('window.__posted.filter(m=>m.cmd==="personelGecmis").length>0'))
    # --- belge değişimi parmak izi: başkası belge eklerse otomatik yenilenir
    pg.evaluate('window.__bh=77;window.__posted=[]');pg.wait_for_timeout(22000)
    print('belge degisimi yeniler:',pg.evaluate('window.__posted.filter(m=>m.cmd==="belgeMeta").length>0'))
    # --- asgari sürüm ekranı
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";__ozlukApp.ctx.server._asgariEkrani()');pg.wait_for_selector('#agS',timeout=5000)
    print('asgari alan degeri:',pg.evaluate('document.getElementById("agS").value'))
    pg.fill('#agS','abc');pg.click('.modal-wrap [data-ok]');pg.wait_for_timeout(300)
    print('gecersiz biçim gonderilmedi:',pg.evaluate('window.__asg===undefined'))
    pg.fill('#agS','0.1.20');pg.click('.modal-wrap [data-ok]');pg.wait_for_timeout(500)
    print('kaydedildi:',pg.evaluate('window.__asg'),'| modal kapandi:',pg.evaluate('!document.getElementById("agS")'))
    # --- Görünürlük (Dilim 11d)
    r=pg.evaluate("""(()=>{const c=__ozlukApp.ctx,o=c.org,vis=c.vis;c.access.role='yonetici';
      const p=c.database.get("SELECT id,org_id FROM personeller WHERE org_id IS NOT NULL LIMIT 1");if(!p)return {yok:true};
      const rec={org_id:p.org_id,id:p.id,ayrilis_tarihi:''};const own=o.get(p.org_id);const diger=o.flat().map(x=>x.node.id).find(i=>!o.subtreeIds(p.org_id).includes(i)&&!o.subtreeIds(i).includes(p.org_id));
      const out={};out.bos=vis.tabApplies(2,rec);
      vis.setTab(2,{durum:[],org:[own.id]});out.kendi=vis.tabApplies(2,rec);
      if(diger){vis.setTab(2,{durum:[],org:[diger]});out.baska=vis.tabApplies(2,rec);}
      if(own.ust_id!=null){vis.setTab(2,{durum:[],org:[own.ust_id]});out.ust=vis.tabApplies(2,rec);}
      vis.setTab(2,{durum:['ayrilan'],org:[own.id]});out.durumVe=vis.tabApplies(2,rec);
      vis.setTab(2,{durum:[],org:[]});out.temiz=vis.tabApplies(2,rec);
      const k='adi_soyadi';vis.setFieldOrg(k,diger?[diger]:[own.id]);out.alanBaska=c.sgroups.applies(k,rec);out.sql=JSON.stringify(c.sgroups.sqlFor(k)).slice(0,60);
      vis.setFieldOrg(k,[]);out.alanTemiz=c.sgroups.applies(k,rec);
            return out})()""")
    print('gorunurluk:',r)
    pg.evaluate('__ozlukApp.ctx.access.apply();__ozlukApp.fonts.open()');pg.wait_for_timeout(500);print('stabs:',pg.evaluate('[...document.querySelectorAll(".stabbtn")].map(b=>b.dataset.st+":"+(b.offsetParent?1:0)).join()'),pg.evaluate('__ozlukApp.ctx.me&&__ozlukApp.ctx.me.rol'));pg.evaluate('document.querySelector(".stabbtn[data-st=alan]").click()');pg.wait_for_timeout(300)
    print('gorunurluk ekrani satir:',pg.evaluate('document.querySelectorAll("#gvHost tbody tr").length'))
    pg.evaluate('document.querySelector("[data-vt=\\"9\\"]").click()');pg.wait_for_selector('[data-d]',state='attached',timeout=3000);pg.evaluate('(()=>{document.querySelector("input[name=dr][value=only]").checked=true;const c=document.querySelector("[data-d=ayrilan]");c.checked=true;c.dispatchEvent(new Event("change",{bubbles:true}));const o=[...document.querySelectorAll("[data-s=ok]")].pop();o.click()})()');pg.wait_for_timeout(500)
    print('belgeler sekmesi kurali:',pg.evaluate('JSON.stringify(__ozlukApp.ctx.vis.rule(9))'));pg.evaluate('try{__ozlukApp.ctx.vis.setTab(9,{durum:[],org:[]})}catch(e){}');pg.keyboard.press('Escape')
    # --- Outlook (Dilim 11b): tek kişi
    pg.evaluate('__ozlukApp.ctx.access.role="yonetici";__ozlukApp.ctx.access.apply&&__ozlukApp.ctx.access.apply();window.__ol=[];window.__posted=[]')
    pg.evaluate('__ozlukApp.ctx.bus.emit("info:request",{personId:__ozlukApp.ctx.database.get("SELECT id FROM personeller LIMIT 1").id})')
    pg.wait_for_selector('#btMail',timeout=5000)
    pg.fill('#btMail','ali.veli@kurum.local')
    pg.wait_for_selector('[data-ol]',state='visible',timeout=5000)
    print('outlook dugmesi gorunur:',pg.is_visible('[data-ol]'))
    pg.click('[data-ol]');pg.wait_for_timeout(4000)
    print('outlook cagrisi:',pg.evaluate('JSON.stringify(window.__ol)'))
    print('talep yazildi:',pg.evaluate('window.__posted.filter(m=>m.cmd==="talepYaz").length>0'))
    # --- Outlook: toplu (taslaklara kaydet)
    pg.evaluate('window.__ol=[];__ozlukApp.ctx.bus.emit("info:bulk",{})')
    pg.wait_for_selector('#bkOl',state='attached',timeout=5000);pg.wait_for_timeout(300)
    print('toplu secenek gorunur:',pg.is_visible('#bkOlW'))
    pg.evaluate('(()=>{const b=__ozlukApp.bulkReq;const id=__ozlukApp.ctx.database.get("SELECT id FROM personeller WHERE e_mail IS NOT NULL AND e_mail<>\'\' LIMIT 1")?.id||__ozlukApp.ctx.database.get("SELECT id FROM personeller LIMIT 1").id;b.people.set(id,1);b.skipOpen=false;b.tur="yeni";b.update()})()')
    pg.check('#bkOl');pg.wait_for_timeout(300)
    print('toplu hedef sayisi:',pg.evaluate('__ozlukApp.bulkReq.cur.out.length'),'| buton etkin:',pg.evaluate('!__ozlukApp.bulkReq.go.disabled'))
    pg.evaluate('window.__ol=[];window.__tid=100');pg.click('[data-bkgo]');pg.wait_for_timeout(6000)
    print('toplu outlook taslak:',pg.evaluate('JSON.stringify(window.__ol)'))
    print('toplu dbg:',pg.evaluate('JSON.stringify({busy:__ozlukApp.bulkReq.busy,ol:__ozlukApp.bulkReq.ol,eml:__ozlukApp.bulkReq.eml,posted:window.__posted.map(m=>m.cmd),toast:[...document.querySelectorAll(".toast,#toasts *")].map(x=>x.textContent).slice(-3),prog:document.querySelector("#bkProg")?.textContent})'))
    pg.evaluate('window.__ol=[]')
    # --- otomatik bağlanma (kayıtlı bağlantı)
    for srv,ad in (('toka03,1','basarili'),('bad','hatali')):
        p2=b.new_page(viewport={'width':1200,'height':800});e2=[];p2.on('pageerror',lambda e:e2.append(str(e)[:200]))
        p2.add_init_script("window.__saved={Server:'%s',Database:'SST_Ozluk',WindowsAuth:true,Trust:true}"%srv);p2.add_init_script(MOCK)
        p2.goto('file:///tmp/idx.html');p2.wait_for_timeout(2500)
        print('oto',ad,'| pencere acik:',p2.evaluate('!!document.getElementById("srvOv")'),'| kart yesil:',p2.evaluate('!!document.getElementById("srvBar")&&getComputedStyle(document.getElementById("srvBar")).backgroundColor'),'| kayit:',p2.evaluate('document.getElementById("srvN")?.textContent'),'| hata:',p2.evaluate('document.getElementById("srvE")?.textContent||""')[:70],'| connect args:',p2.evaluate('JSON.stringify(window.__posted?.filter(m=>m.cmd==="connect").map(m=>[m.args.server,m.args.useSaved]))'),e2)
        if ad=='hatali':
            print('oto hatali: form YOK (sade ekran):',p2.evaluate('!document.getElementById("srvS")&&!!document.getElementById("srvAdm")&&document.querySelector("#srvOv h2").textContent'))
            p2.click('#srvAdm');p2.wait_for_timeout(300)
            print('yonetici linki formu acar:',p2.evaluate('!!document.getElementById("srvS")'),'| varsayilan kutusu:',p2.evaluate('!!document.getElementById("srvV")'))
        p2.close()
    # kayıtlı bağlantı hiç yok: sade ekran
    p3=b.new_page(viewport={'width':1200,'height':800});p3.add_init_script(MOCK);p3.goto('file:///tmp/idx.html');p3.wait_for_timeout(2500)
    print('baglanti tanimsiz: sade ekran:',p3.evaluate('document.querySelector("#srvOv h2")?.textContent'),'| form yok:',p3.evaluate('!document.getElementById("srvS")'))
    p3.close()
    # yönetici varsayılanı kaydeder
    pg.evaluate('window.__vy=null;(async()=>{const s=__ozlukApp.ctx.server;s.me={...s.me,rol:"yonetici"};await s._baglan({server:"toka03,1",database:"SST_Ozluk",windowsAuth:true,user:"",password:"",encrypt:true,trust:true,remember:true,varsayilan:true},()=>{})})()');pg.wait_for_timeout(2500)
    print('varsayilan yazildi:',pg.evaluate('JSON.stringify(window.__vy)'),'| adimlar:',pg.evaluate('JSON.stringify(window.__posted.map(m=>m.cmd).filter(c=>["connect","ben","surumKontrol"].includes(c)).slice(-3))'))
    print('errs',errs)
