from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///tmp/idx.html");pg.wait_for_timeout(3000)
    print(pg.evaluate("""(()=>{const c=__ozlukApp.ctx,d=c.docs,o={};
      o.norm=[d.normGecerlilik("2026-12-01"),d.normGecerlilik("")];
      try{d.normGecerlilik("2026-02-31")}catch(e){o.hata=e.message}
      c.access.apply();
      d.saveTypes([{ad:"Sağlık raporu",zorunlu:true,sureli:true,aktif:true,aciklama:"yıllık"},{ad:"Eski",aktif:false},{ad:"Diploma",zorunlu:true}]);
      o.cfg=JSON.stringify(d.typeCfg());o.types="-";o.req=JSON.stringify(d.required());o.sureli=[...d.sureliTurler()];
      o.kapsam=d.kapsamda({id:1,durum:"aktif"});return JSON.stringify(o)})()"""))
    print("errs",errs);b.close()
