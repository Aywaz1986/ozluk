src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,e=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
print(pg.evaluate("""(()=>{const c=__ozlukApp.ctx,r=c.repo;const ids=c.org.flat().map(x=>x.node.id);
const out=[];const set=(d)=>r.setSayacAyar({bagsiz:false,org:ids.slice(0,1),analizDahil:d});
set(false);out.push(['haric',r.analizKapsamOzet().kapsamda,c.health?1:0]);
const sc=()=>__ozlukApp.health.svc.scan().total;
out.push(['saglik haric',sc()]);set(true);out.push(['analiz dahil',r.analizKapsamOzet().kapsamda,'saglik dahil',sc()]);return JSON.stringify([ids.length,out])})()"""),e)
