src=open('t_degisiklik14b.py',encoding='utf-8').read()
exec(src.split("pg,errs=run(")[0])
pg,e=run("yonetici",'[{"kod":"edit"},{"kod":"admin"}]')
print('srvMax var mi',pg.evaluate("!!document.getElementById('srvMax')"))
pg.evaluate("document.querySelector('[data-nav=liste]')?.click()");pg.wait_for_timeout(500)
pg.click('[data-act=colmenu]');pg.wait_for_timeout(100)
M="document.querySelector('.colmenu')&&!document.querySelector('.colmenu').classList.contains('hidden')"
print('acik',pg.evaluate(M))
for i in range(3):
    pg.locator('.colmenu input[data-col]').nth(i+2).click();pg.wait_for_timeout(150)
    print('islem',i,pg.evaluate(M))
pg.mouse.click(5,5);pg.wait_for_timeout(100)
print('disari sonrasi',pg.evaluate(M))
print(e)
