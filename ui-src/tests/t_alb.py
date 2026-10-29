from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':950})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx,d=c.database;
      const a=c.org.add("Dir A"),m1=c.org.add("Mud 1",a),m2=c.org.add("Mud 2",a),u1=c.org.add("Birim X",m1),u2=c.org.add("Birim Y",m1),u3=c.org.add("Alt Z",u1),u4=c.org.add("Alt W",u3),u5=c.org.add("Ek V",u4);
      c.org.add("Dir B");
      for(const [s,o] of [['1',u1],['2',u2],['3',m2]])c.repo.create({sicil_no:s,adi_soyadi:'K'+s},{org:o});
      c.store.set({view:"album"})}''')
    pg.wait_for_timeout(1500)
    print(pg.evaluate('()=>({opts:[...document.querySelectorAll("#alGroup option")].map(o=>o.textContent)})'))
    for g in ['org0','org1','org2','bolum']:
        pg.select_option('#alGroup',g);pg.wait_for_timeout(700)
        print(g,pg.evaluate('()=>[...document.querySelectorAll(".merge-row")].map(r=>r.querySelector(".merge-raw").textContent)'))
    print(pg.evaluate('()=>[...document.querySelector(".merge-input").options].length'))
    print(errs);b.close()
