from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1400,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    pg.evaluate('''()=>{const c=__ctx,d=c.database;
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES ('A1','Aktif Kisi','x')");
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES ('H1','Hasc Kisi','y')");
      const id=d.get("SELECT id FROM personeller WHERE sicil_no='H1'").id;
      c.sgroups.save([{id:"g1",ad:"HASC",aktif:true,units:[],persons:[id]}]);
      c.bus.emit("db:changed",{})}''')
    pg.wait_for_timeout(300)
    # ayar popup: kan_grubu -> Görünürlük
    pg.evaluate('''()=>{const c=__ctx;const pn=new CustomFieldsPanel(c);const h=document.createElement("div");document.body.appendChild(h);pn.mount(h);window.__pn=pn;window.__h=h}''') if False else None
    pg.click('[data-nav=ayarlar]') if pg.locator('[data-nav=ayarlar]').count() else None
    pg.click('text=Ayarlar');pg.wait_for_timeout(500)
    print('tabs',pg.evaluate('()=>[...document.querySelectorAll(".modal [role=tab], .modal .tabs button, .modal .set-tab")].map(x=>x.textContent.trim()).slice(0,20)'))
    pg.click('.modal .set-tab:has-text("Özel alanlar"), .modal button:has-text("Özel alanlar")');pg.wait_for_timeout(400)
    btn=pg.locator('button[data-cf="scope:kan_grubu"]');print('scope btn',btn.count())
    btn.first.scroll_into_view_if_needed();btn.first.click();pg.wait_for_timeout(300)
    print('popup',pg.evaluate('()=>[...document.querySelectorAll(".modal-title")].map(x=>x.textContent)'))
    pg.click('input[name=sc][value=only]');pg.click('[data-sc="grp:g1"]');pg.click('.modal [data-s=ok]');pg.wait_for_timeout(400)
    print('tag',pg.evaluate('()=>[...document.querySelectorAll(".tag.t-amb")].map(x=>x.textContent)'))
    pg.screenshot(path='/tmp/s1.png')
    for _ in range(3): pg.keyboard.press('Escape');pg.wait_for_timeout(100)
    # kart: Aktif kisi -> kan grubu gorunmez ; HASC -> gorunur
    pg.click('[data-nav=liste]');pg.wait_for_timeout(500)
    for nm in ('Aktif Kisi','Hasc Kisi'):
        pg.click('#twrap tbody tr:has-text("%s")'%nm);pg.wait_for_timeout(400)
        pg.click('.modal [data-tab="2"]') if pg.locator('.modal [data-tab="2"]').count() else None
        pg.wait_for_timeout(200)
        print(nm,'Kan grubu görünür:',pg.evaluate('()=>document.querySelector(".modal").innerText.includes("Kan grubu")'),'tablar',pg.evaluate('()=>[...document.querySelectorAll(".modal [data-tab]")].map(x=>x.textContent.trim())'))
        for _ in range(2): pg.keyboard.press('Escape');pg.wait_for_timeout(100)
    # sihirbaz: org yok -> kan grubu adim1 gorunmemeli
    pg.click('button:has-text("Yeni personel")');pg.wait_for_timeout(600)
    print('wiz step1 kan:',pg.evaluate('()=>document.querySelector(".modal").innerText.includes("Kan grubu")'))
    pg.screenshot(path='/tmp/s2.png')
    b.close(); print(errs)
