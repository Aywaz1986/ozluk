src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
D='/tmp/claude-0/-home-claude/5caabf8f-f54f-51af-b925-472aa4d946c1/scratchpad/'
pg,e=run("yonetici",'[{"kod":"edit"}]')
pg.evaluate("__ozlukApp.fonts.open()");pg.wait_for_timeout(300)
pg.click('[data-th="sec:gokmavi"]')
pg.click('[data-a=kv-set]');pg.wait_for_timeout(300)
print('satirlar:',pg.evaluate("document.querySelectorAll('[data-kv]').length"))
pg.screenshot(path=D+'kv_dialog.png')
pg.check('[data-kv=tema]');pg.click('[data-ok]');pg.wait_for_timeout(300)
print('kurum:',pg.evaluate("JSON.stringify(window.__ozlukApp.ctx.database.get(\"SELECT deger FROM ayarlar WHERE anahtar='kurum_varsayilan'\"))"))
# kisisel secim kurumu ezer
pg.click('[data-th="sec:celik"]');print('kisisel celik:',pg.evaluate("document.documentElement.dataset.tema"))
pg.click('[data-a=kv-reset]');pg.wait_for_timeout(300);print('donus:',pg.evaluate("document.documentElement.dataset.tema"))
# kapsam: yalniz zoom isaretlenmedi -> tema'ya dokunulmaz
pg.click('[data-a=kv-set]');pg.wait_for_timeout(200);pg.check('[data-kv=boyut]');pg.click('[data-ok]');pg.wait_for_timeout(200)
print('tema korundu:',pg.evaluate("JSON.parse(window.__ozlukApp.ctx.database.get(\"SELECT deger FROM ayarlar WHERE anahtar='kurum_varsayilan'\").deger).tema"))
print(e)
