from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();ctx=b.new_context(accept_downloads=True);pg=ctx.new_page()
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    pg.goto('file:///tmp/test_ctx.html');pg.wait_for_function('window.__ctx');pg.wait_for_timeout(600)
    print('src len',pg.evaluate('window.__SRC0.length'), 'user flag',pg.evaluate('!!window.OZLUK_USER'))
    pg.click('text=Ayarlar');pg.wait_for_timeout(400)
    pg.click('.modal button:has-text("Veri koruma")');pg.wait_for_timeout(300)
    pg.check('#ucOld')
    with pg.expect_download() as d: pg.click('button[data-a=ucopy]')
    d.value.save_as('/tmp/ozluk-kullanici.html');print('saved',d.value.suggested_filename)
    print('min_surum',pg.evaluate('__ctx.database.get("SELECT deger FROM ayarlar WHERE anahtar=\'min_surum\'")?.deger'))
    b.close()
