src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,e=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
print(pg.evaluate("JSON.stringify(__ozlukApp.ctx.repo.analizKapsamOzet())"),e)
