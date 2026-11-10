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
    pg.evaluate('window.__me={hesap:"ASELSAN\\\\kisi5",ad:"Kişi 5",rol:"personel",kayitli:true,aktif:true,yetkiler:null}')
    pg.click('#srvAdm');pg.wait_for_selector('#srvS');pg.fill('#srvS','toka03,1');pg.click('#srvGo');pg.wait_for_selector('#srvBar',timeout=20000);pg.wait_for_timeout(900)
    print('body.personel:',pg.evaluate("document.body.classList.contains('personel')"))
    print('nav gorunur:',pg.evaluate("getComputedStyle(document.querySelector('#side nav')).display"))
    print('can edit/export/log:',pg.evaluate("[1]") and 'n/a')
    print('icerik:',pg.evaluate("document.querySelector('#content').innerText.slice(0,160)").replace("\n"," | "))
    print('kart acildi:',pg.evaluate("!!document.querySelector('#modalRoot .modal, #modalRoot [role=dialog], #modalRoot > *')"))
    print('rol:',pg.inner_text('#srvBar')[:200].replace("\n"," | "))
    print('errs',errs)
