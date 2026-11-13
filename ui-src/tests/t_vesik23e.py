src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,e=run("yonetici",'[{"kod":"edit"},{"kod":"reveal"}]')
print(pg.evaluate("""(()=>{const c=__ozlukApp.ctx,d=c.database;
const p=d.all('SELECT id,foto IS NULL n FROM personeller LIMIT 3');
const id=p[0].id; d.run('UPDATE personeller SET foto=NULL WHERE id=?',[id]);
d.run("INSERT INTO belgeler (personel_id,tur,baslik,dosya_adi,mime,boyut,asil_boyut,tarih,yukleyen,gecerlilik,veri) VALUES (?,?,?,?,?,?,?,?,?,?,?)",[id,'Vesikalık','v','v.jpg','image/jpeg',3,3,'2026-01-01','x',null,new Uint8Array([255,216,255])]);
return JSON.stringify([p, d.all("SELECT TRFOLD('Vesikalık') t"), c.repo.vesikalikAdaylari(), c.repo.analytics().kalite?.vesikalik, Object.keys(c.repo.analytics())])})()"""))
print(e)
pg.evaluate("__ozlukApp.ctx.bus.emit('db:changed')");pg.wait_for_timeout(500)
pg.evaluate("document.querySelector('[data-nav=analiz]').click()");pg.wait_for_timeout(800)
print('kart:',pg.evaluate("[...document.querySelectorAll('.attn')].map(a=>a.textContent.trim().slice(0,60)).join(' || ')"))
pg.evaluate("document.querySelector('[data-nav=saglik]')?.click()||document.querySelector('[data-ui=health]')?.click()");pg.wait_for_timeout(1500)
print('saglik:',pg.evaluate("document.body.innerText.match(/[^\\n]*esikal[^\\n]*/g)"))
