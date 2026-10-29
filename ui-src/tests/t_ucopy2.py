from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':800})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/user_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(600)
    r=pg.evaluate('''()=>{const c=__ctx,o={};o.flag=!!window.OZLUK_USER;o.cls=document.body.classList.contains("user-copy");
      o.brand=document.querySelector(".brand-s").textContent;o.role=c.access.role;
      o.can={edit:c.access.can("edit"),backup:c.access.can("backup"),admin:c.access.can("admin"),delete:c.access.can("delete")};
      o.vis={backups:getComputedStyle(document.getElementById("b_backups")).display,settings:getComputedStyle(document.getElementById("b_settings")).display,lock:document.getElementById("b_lock").hidden};
      c.bus.emit("ui:settings");o.modal=!!document.querySelector(".modal");
      // roller tanimli olsa bile PIN istenmez
      c.database.run("INSERT INTO ayarlar (anahtar,deger) VALUES ('roller',?) ON CONFLICT(anahtar) DO UPDATE SET deger=excluded.deger",[JSON.stringify({yonetici:{h:"aa",s:"bb"}})]);
      c.access.reload();o.afterReload={role:c.access.role,locked:c.access.locked};
      o.srcEmpty=window.__SRC0===""; return o}''')
    print(r)
    # OPFS ile baglanti: yedek klasoru olusmamali
    try:
        res=pg.evaluate('''async()=>{const c=__ctx;const root=await navigator.storage.getDirectory();const d=await root.getDirectoryHandle("ucdb"+Date.now(),{create:true});
          await c.fileStore.connect(d,{silent:true});const names=[];for await(const [n] of d.entries())names.push(n);
          return {names,backupDir:!!c.fileStore.backupDir,connected:c.store.get("connected"),tooOld:c.store.get("tooOld")}}''')
        print('opfs',res)
    except Exception as e: print('opfs fail',str(e)[:200])
    print(errs)
    b.close()
