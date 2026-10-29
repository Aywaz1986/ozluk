from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={'width':1300,'height':900})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(500)
    r=pg.evaluate('''()=>{const c=__ctx,d=c.database,o={};
      for(const s of ['1','2','10','9','100'])d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum,dahili) VALUES (?,?,?,?)",[s,'K'+s,'x',s]);
      o.nn=c.cfields.nonNumCount('sicil_no');
      const ord=()=>c.repo.list?c.repo.list({sort:{col:'sicil_no',dir:'asc'},pageSize:100}):null;
      let q=null;try{q=ord()}catch(e){o.lerr=e.message}
      o.before=q&&(q.rows||q).map(x=>x.sicil_no);
      c.cfields.setStdView('sicil_no',{l:'Sicil no',tab:1,t:'num'});
      o.f=FIELDS.find(f=>f.k==='sicil_no');o.ft=o.f.t;o.tNum=o.f.tNum;
      q=ord();o.after=q&&(q.rows||q).map(x=>x.sicil_no);
      // custom type change
      const k=c.cfields.add({etiket:'Test X',tur:'text',secenekler:'',sekme:7});
      const id=+k.slice(3);
      c.cfields.update(id,{etiket:'Test X',tur:'num',sekme:7});
      o.ct=FIELDS.find(f=>f.k===k).t;
      // group card
      d.run("INSERT INTO personeller (sicil_no,adi_soyadi,bolum) VALUES ('G1','Grp','x')");
      const gid=d.get("SELECT id FROM personeller WHERE sicil_no='G1'").id;
      c.sgroups.save([{id:'g9',ad:'Alt Yuklenici',aktif:true,units:[],persons:[gid],kart:true}]);
      o.cnt=c.sgroups.count('g9');return o}''')
    print(r)
    pg.evaluate('()=>{__ctx.bus.emit("db:changed",{})}');pg.wait_for_timeout(1200)
    print('kart:',pg.evaluate('()=>[...document.querySelectorAll(".kgrp")].map(x=>x.textContent.replace(/\\s+/g," ")).slice(0,2)'))
    print(errs);b.close()
