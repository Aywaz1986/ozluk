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
   const s=all.filter(r=>r[0]>m.args.sonId).slice(0,m.args.adet);return R({kolonlar:cols,satirlar:s,son:s.length?s[s.length-1][0]:m.args.sonId,bitti:s.length<m.args.adet});}
 if(m.cmd==="personelSurum")return R({sayi:2500,enYuksekRv:5});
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
    print('errs',errs)
