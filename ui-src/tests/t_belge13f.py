from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    print(pg.evaluate("""(async()=>{const c=__ozlukApp.ctx,d=c.docs,o={};c.access.apply();
      let pid=c.database.get("SELECT id FROM personeller LIMIT 1")?.id;if(!pid){c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi) VALUES (?,?)",["T1","Gamze Şerefoğlu"]);pid=c.database.get("SELECT id FROM personeller LIMIT 1").id}
      d.saveTypes([{no:1,ad:"Kimlik Fotokopisi"}]);
      const cv=document.createElement("canvas");cv.width=3000;cv.height=2500;const x=cv.getContext("2d");x.fillStyle="#123";x.fillRect(0,0,3000,2500);
      const blob=await new Promise(r=>cv.toBlob(r,"image/png"));const orig=new Uint8Array(await blob.arrayBuffer());
      await d.add(pid,new File([blob],"scan.PNG",{type:"image/png"}),{tur:"Kimlik Fotokopisi"});
      const r=d.d.get("SELECT dosya_adi,mime,boyut,asil_boyut,veri FROM belgeler ORDER BY id DESC LIMIT 1");
      o.ad=r.dosya_adi;o.mime=r.mime;o.ayni=r.veri.length===orig.length&&r.veri.every((v,i)=>v===orig[i]);
      try{await d.add(pid,new File([new Uint8Array(7*1048576)],"x.png",{type:"image/png"}),{tur:"Kimlik Fotokopisi"})}catch(e){o.buyuk=e.message.slice(0,60)}
      try{await d.add(pid,new File([new Uint8Array(100)],"y.png",{type:"image/png"}),{tur:"Kimlik Fotokopisi"})}catch(e){o.sahte=e.message.slice(0,70)}
      return JSON.stringify(o)})()"""))
    print("errs",errs);b.close()
