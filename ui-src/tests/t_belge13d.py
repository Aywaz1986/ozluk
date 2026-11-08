from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1200,'height':850});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    print(pg.evaluate("""(async()=>{const c=__ozlukApp.ctx,o={};c.access.apply();
      for(const [s,a] of [["101","Ali Veli"],["102","Ayşe Kaya"],["103","Ayşe Kara"],["104","Mehmet Demir"]]) if(!c.database.get("SELECT id FROM personeller WHERE sicil_no=?",[s])) c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi) VALUES (?,?)",[s,a]);
      c.docs.saveTypes([{ad:"Adli sicil",zorunlu:true},{ad:"Sağlık raporu",sureli:true},{ad:"Diploma"}]);
      const bd=__ozlukApp.bulkDocs;bd.open({tab:"up"});
      const mk=(n)=>new File([new TextEncoder().encode("%PDF-1.4 x")],n,{type:"application/pdf"});
      bd.addFiles([mk("Ali Veli - Adli sicil.pdf"),mk("102_Diploma.pdf"),mk("Ayşe - Diploma.pdf"),mk("scan001.pdf"),mk("Mehmet Demir Sağlık raporu.pdf")]);
      o.rows=bd.rows.map(r=>[r.f.name,r.pid,r.how,r.tur,bd.ok(r)]);
      bd.rows[4].gec="2027-01-01";bd.draw();
      await bd.upload();o.durum=bd.rows.map(r=>r.durum);
      bd.tab="dl";bd.draw();o.dlhtml=bd.root.textContent.slice(0,120);
      let got=null;const orig=window.URL.createObjectURL;
      const bl=await new Promise(async(res)=>{const ob=document.createElement;window.__zipHook=res;const old=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){res(this.download)};await bd.zip();});
      o.zip=bl;return JSON.stringify(o)})()"""))
    pg.screenshot(path="/tmp/b13d.png");print("errs",errs);b.close()
