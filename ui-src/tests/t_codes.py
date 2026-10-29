from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    r=pg.evaluate('''()=>{const c=__ctx,d=c.database,o={};
      const a=c.org.add("Direktorluk A"),m=c.org.add("Mudurluk 1",a),m2=c.org.add("Mudurluk 2",a);
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,org_id,ana_hesap) VALUES ('1','P1','x',?,'ESKI')",[m]);
      const id1=d.get("SELECT id FROM personeller").id;
      o.upd=c.org.setCodes(a,{ana_hesap:"770",masraf_yeri:"MY-A"});
      const g=(id)=>d.get("SELECT ana_hesap,masraf_yeri FROM personeller WHERE id=?",[id]);
      o.p1=g(id1);
      c.org.setCodes(m2,{ana_hesap:"",masraf_yeri:"MY-2"});
      const id2=c.repo.create({sicil_no:'2',adi_soyadi:'P2',bolum:''},{org:m2});
      o.p2=g(id2);o.eff=c.org.effective(m2);
      const id3=c.repo.create({sicil_no:'3',adi_soyadi:'P3',bolum:'z'});
      o.p3=g(id3);
      c.repo.update(id3,{sicil_no:'3',adi_soyadi:'P3'},{org:m});
      o.p3b=g(id3);
      c.org.move(m2,null);o.afterMove=g(id2);
      d.run("UPDATE personeller SET kronik_rahatsizlik=? WHERE id=?",["a\\nb\\nc\\nd\\ne",id1]);
      c.bus.emit("personel:open",{id:id1});
      return o}''')
    print(r);pg.wait_for_timeout(600)
    pg.evaluate('()=>{document.querySelector("[data-tab=\\"2\\"]")?.click()}');pg.wait_for_timeout(300)
    print(pg.evaluate('()=>{const f=[...document.querySelectorAll(".tabpanel .fld")].find(x=>/Kronik/.test(x.textContent));return f?{w:f.getBoundingClientRect().width,pw:document.querySelector(".tabpanel").getBoundingClientRect().width,h:f.getBoundingClientRect().height}:null}'))
    pg.evaluate('()=>document.querySelector("[data-act=edit]").click()');pg.wait_for_timeout(300)
    print(pg.evaluate('()=>{const t=document.querySelector("#f_kronik_rahatsizlik");return t?{h:t.getBoundingClientRect().height,sh:t.scrollHeight,w:t.getBoundingClientRect().width}:null}'))
    print(errs);b.close()
