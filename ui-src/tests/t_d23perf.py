src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
import time
pg,e=run("yonetici",'[{"kod":"edit"},{"kod":"reveal"}]')
print(pg.evaluate("""(()=>{const c=__ozlukApp.ctx;const t=performance.now();for(let i=0;i<5;i++)c.repo.vesikalikAdaylari();const a=(performance.now()-t)/5;
const t2=performance.now();c.repo.analytics();return 'vesik ms='+a.toFixed(1)+' analytics ms='+(performance.now()-t2).toFixed(1)+' belge='+c.database.all('SELECT COUNT(*) n FROM belgeler')[0].n})()"""))
print(e)
