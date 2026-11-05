import sys
from playwright.sync_api import sync_playwright
MOCK='''
(()=>{const L=[];window.chrome={webview:{addEventListener:(t,f)=>{window.__f=f},postMessage:(m)=>{
 const R=(d)=>setTimeout(()=>window.__f({data:{id:m.id,ok:true,ms:1,data:d}}),5);
 const E=(c,e)=>setTimeout(()=>window.__f({data:{id:m.id,ok:false,code:c,error:e}}),5);
 window.__calls=(window.__calls||[]).concat([m.cmd]);
 if(m.cmd==="loadConn")return R(null);
 if(m.cmd==="connect")return m.args.server==="bad"?E("baglanti","sunucu yok"):R({version:"15"});
 if(m.cmd==="ben")return R(window.__me||{hesap:"ASELSAN\\\\test",rol:"ik",kayitli:true,aktif:true});
 if(m.cmd==="organizasyonYukle")return R([[1,"Test Birimi",null,0,null,null]]);
 if(m.cmd==="personelYukle"){const cols=["id","sicil_no","adi_soyadi","bolum","tc_kimlik_no","dogum_tarihi","org_id"];
   const all=[];for(let i=1;i<=2500;i++)all.push([i,"S"+i,"Kişi "+i,"Test Birimi","1"+String(i).padStart(10,"0"),"1990-01-02",1]);
   const s=all.filter(r=>r[0]>m.args.sonId).slice(0,m.args.adet);return R({kolonlar:cols,satirlar:s,rvler:s.map(r=>'00000000000'+String(r[0]).padStart(5,'0')),son:s.length?s[s.length-1][0]:m.args.sonId,bitti:s.length<m.args.adet});}
 window.__posted=(window.__posted||[]).concat([m]);
 if(m.cmd==="personelGecmis")return R({satirlar:[[1,"2024-01-01 10:00:00",5,"S5","Kişi 5","güncelleme","Bölüm","a","b",null,"ASELSAN-x"]],son:1,bitti:true});
 if(m.cmd==="personelEkle")return R({id:9999,rv:"00000000000000FF"});
 if(m.cmd==="personelYaz"){if(window.__fail)return E("cakisma","Kayıt başka biri tarafından değiştirilmiş");return R({sonuc:m.args.ops.filter(o=>o.t==="u").map(o=>({id:o.id,rv:"0000000000000AAA"})),guncellenen:1,silinen:0});}
 if(m.cmd==="ayarYukle")return R([["org_seviyeler","[\\"Daire\\"]",0],["tercihler","{\\"a\\":1}",1]]);
 if(m.cmd==="ayarYaz"){if(window.__afail)return E("yetki","Ortak ayarı yalnızca yönetici değiştirebilir.");return R({tamam:true})}
 if(m.cmd==="alanYukle")return R([[3,"Mevcut Alan","text",null,7,0,0,0,1,1]]);
 if(m.cmd==="alanYaz"){if(window.__afail2)return E("yetki","Özel alanları yalnızca tüm kurum kapsamlı yönetici değiştirebilir.");return R({harita:m.args.ops.filter(o=>o.t==="a").map((o,i)=>[0,10+i])})}
 if(m.cmd==="orgYaz"){if(window.__ofail)return E("dogrulama","Bu ad aynı üst düğümün altında zaten var.");return R({harita:m.args.ops.filter(o=>o.t==="a").map(o=>[o.tmp,o.tmp+100])})}
 if(m.cmd==="personelSurum")return R({sayi:2500,enYuksekRv:5,orgSayi:1,orgHash:window.__oh||7});
 E("komut","bilinmiyor "+m.cmd)}}};})();
'''
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.add_init_script(MOCK)
    pg.goto('file:///tmp/idx.html');pg.wait_for_selector('#srvOv',timeout=15000)
    # kayıtsız kullanıcı
    pg.evaluate('window.__me={hesap:"X\\\\y",kayitli:false,aktif:false}')
    pg.fill('#srvS','toka03,1');pg.click('#srvGo');pg.wait_for_timeout(400)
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
    print('errs',errs)
