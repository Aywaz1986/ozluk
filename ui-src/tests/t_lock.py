from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    print(pg.evaluate('''()=>{const c=__ctx,d=c.database,o={};
      const a=c.org.add("Dir A"),m=c.org.add("Mud 1",a),z=c.org.add("Dir Z");
      c.org.setCodes(a,{ana_hesap:"770",masraf_yeri:"MY-A"});
      const id=c.repo.create({sicil_no:'1',adi_soyadi:'K1',ana_hesap:'ELLE',masraf_yeri:'ELLE'},{org:m});
      const g=()=>d.get("SELECT ana_hesap,masraf_yeri FROM personeller WHERE id=?",[id]);
      o.create=g();
      c.repo.update(id,{ana_hesap:'X',masraf_yeri:'Y',unvan:'u'});o.upd=g();
      const id2=c.repo.create({sicil_no:'2',adi_soyadi:'K2',ana_hesap:'FREE'},{org:z});
      c.repo.update(id2,{ana_hesap:'FREE2'});o.free=d.get("SELECT ana_hesap FROM personeller WHERE id=?",[id2]).ana_hesap;
      c.repo.bulkUpdate([id,id2],{unvan:'t'},{});o.bulkFree=d.get("SELECT ana_hesap FROM personeller WHERE id=?",[id2]).ana_hesap;o.bulkLock=g();
      window.__id=id;c.bus.emit("personel:open",{id});return JSON.stringify(o)}'''))
    pg.wait_for_timeout(500)
    pg.evaluate('()=>document.querySelector("[data-act=edit]").click()');pg.wait_for_timeout(300)
    pg.evaluate('()=>{for(const t of document.querySelectorAll("[data-tab]")){if(/Bilişim/.test(t.textContent))t.click()}}');pg.wait_for_timeout(300)
    print(pg.evaluate('()=>({ro:document.querySelector("#f_ana_hesap")?.readOnly,v:document.querySelector("#f_masraf_yeri")?.value})'))
    print(errs);b.close()
