from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    print(pg.evaluate("""(async()=>{const c=__ozlukApp.ctx,d=c.docs,o={};c.access.apply();
      let pid=c.database.get("SELECT id FROM personeller LIMIT 1")?.id;if(!pid){c.database.run("INSERT INTO personeller (sicil_no,adi_soyadi) VALUES (?,?)",["T1","Test Kisi"]);pid=c.database.get("SELECT id FROM personeller LIMIT 1").id}o.pid=pid;
      const mk=(t)=>new File([new TextEncoder().encode("%PDF-1.4 "+t)],"v"+t+".pdf",{type:"application/pdf"});
      await d.add(pid,mk("1"),{tur:"Diploma",baslik:"Test"});
      const id=d.list(pid)[0].id;
      for(const t of ["2","3","4"]) await d.newVersion(id,mk(t),{});
      o.surum=d.list(pid)[0].surum;o.eski=(await d.versions(id)).map(v=>v.surum+":"+v.dosya_adi);
      const vb=await d.versionBlob((await d.versions(id))[0].id);o.blob=new TextDecoder().decode(vb.bytes).slice(0,12);
      d.remove(id);o.kalan=c.database.get("SELECT COUNT(*) n FROM belge_surumleri").n;return JSON.stringify(o)})()"""))
    print("errs",errs);b.close()
