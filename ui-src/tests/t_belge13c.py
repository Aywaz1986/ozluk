from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1100,'height':800});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    print(pg.evaluate("""(async()=>{const c=__ozlukApp.ctx,d=c.docs,o={};c.access.apply();
      let pid=c.database.get("SELECT id FROM personeller LIMIT 1")?.id;if(!pid){c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi) VALUES (?,?)",["T1","Test Kisi"]);pid=c.database.get("SELECT id FROM personeller LIMIT 1").id}
      d.saveTypes([{ad:"Kimlik / nüfus",zorunlu:true},{ad:"Sağlık raporu",zorunlu:true,sureli:true,aciklama:"yıllık"},{ad:"Adli sicil",zorunlu:true},{ad:"Referans",zorunlu:false}]);
      const mk=(t)=>new File([new TextEncoder().encode("%PDF-1.4 "+t)],t+".pdf",{type:"application/pdf"});
      const dt=new Date(Date.now()+10*864e5).toISOString().slice(0,10);
      await d.add(pid,mk("kimlik"),{tur:"Kimlik / nüfus",baslik:"Nüfus cüzdanı"});
      await d.add(pid,mk("saglik"),{tur:"Sağlık raporu",baslik:"Rapor",gecerlilik:dt});
      const m=__ozlukApp.modal;m.open(pid);m.tab=9;m.render();const h=document.querySelector('.modal-wrap')||document.body;
      o.rows=document.querySelectorAll(".bgrow").length;o.ring=document.querySelector(".bgring b")?.textContent;return JSON.stringify(o)})()"""))
    pg.screenshot(path="/tmp/b13c.png");print("errs",errs);b.close()
