import json
import pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
PAGE=(ROOT/'dist'/'index.html').as_uri()
(ROOT/'test'/'shots').mkdir(exist_ok=True)
OUT=str(ROOT/'test'/'shots')+'/'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1280,'height':900}); page=ctx.new_page()
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    page.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'font' not in m.text.lower() else None)
    page.goto(PAGE); page.wait_for_timeout(400)
    # 1. first run asks for the level
    print('placement shown:', page.locator('.pcard').count(), 'cards')
    page.screenshot(path=OUT+'s1_place.png')
    page.click('[data-place="3"]'); page.wait_for_timeout(200)
    print('confirm text:', page.inner_text('#sheet').replace('\n',' | ')[:170])
    page.screenshot(path=OUT+'s2_skip.png')
    page.click('[data-place-go="19"]'); page.wait_for_timeout(500)
    st=page.evaluate('({start:__spark.S().start,placed:__spark.S().placed})'); print('state:', st)
    opens=page.evaluate("[...document.querySelectorAll('.lcard')].map(c=>c.dataset.level+':'+(c.disabled?'locked':'open'))")
    print('open levels:', [o for o in opens if 'open' in o][:30])
    print('locked:', [o for o in opens if 'locked' in o])
    print('next tag on:', page.evaluate("[...document.querySelectorAll('.lcard.next')].map(c=>c.dataset.level)"))
    print('parts shelf locked chips:', page.locator('.pchip.locked').count())
    page.screenshot(path=OUT+'s3_map_adv.png', full_page=True)
    # 2. save menu
    page.click('#saveBtn'); page.wait_for_timeout(200)
    page.screenshot(path=OUT+'s4_savemenu.png')
    page.fill('#slotName','Alex'); page.dispatch_event('#slotName','change')
    page.click('[data-act="slotplay"][data-n="2"]'); page.wait_for_timeout(400)
    print('slot 2 placement shown:', page.locator('.pcard').count(), '| active', page.evaluate("localStorage.getItem('sparkhelper.v3.active')"))
    page.click('[data-place="0"]'); page.wait_for_timeout(500)
    print('after beginner: intro?', 'Welcome, helper' in page.inner_text('#sheet'), '| start', page.evaluate('__spark.S().start'))
    page.keyboard.press('Escape')
    page.evaluate("__spark.S().coins=77"); 
    # back to slot 1
    page.click('#saveBtn'); page.click('[data-act="slotplay"][data-n="1"]'); page.wait_for_timeout(400)
    print('slot1 name/start/coins:', page.evaluate('[__spark.S().name,__spark.S().start,__spark.S().coins]'))
    # 3. export / import
    page.evaluate("__spark.S().coins=123"); page.click('#saveBtn'); page.click('[data-act="savecode"]'); page.wait_for_timeout(150)
    code=page.input_value('#codeBox'); print('code prefix:', code[:12], 'len', len(code))
    page.screenshot(path=OUT+'s5_code.png')
    page.click('[data-act="savemain"]'); page.click('[data-act="slotplay"][data-n="2"]'); page.wait_for_timeout(300); page.keyboard.press('Escape')
    page.click('#saveBtn'); page.click('[data-act="saveload"]'); page.fill('#codeBox','garbage'); page.click('[data-act="saveapply"]'); page.wait_for_timeout(100)
    print('bad code error:', page.inner_text('#loadErr'))
    page.fill('#codeBox', code); page.click('[data-act="saveapply"]'); page.wait_for_timeout(400)
    print('loaded into slot 2 -> name/start/coins:', page.evaluate('[__spark.S().name,__spark.S().start,__spark.S().coins]'))
    # erase slot 1 is the other one: go to menu, erase slot 1? it is not current now
    page.click('#saveBtn'); page.click('[data-act="sloterase"][data-n="1"]'); page.screenshot(path=OUT+'s6_erase.png'); page.click('[data-act="sloterase2"]'); page.wait_for_timeout(200)
    print('slot1 after erase:', page.evaluate("localStorage.getItem('sparkhelper.v3')===null"), '| slot cards:', page.locator('.slotc').count(), page.locator('.slotc .btn.primary').all_inner_texts())
    page.keyboard.press('Escape')
    # 4. reset flow
    page.evaluate("__spark.S().reviewer=true"); 
    page.click('[data-act="wipe"]'); page.wait_for_timeout(100); print('wipe confirm:', page.inner_text('#sheet').replace('\n',' | ')[:90])
    page.click('[data-act="close"]'); print('coins still:', page.evaluate('__spark.S().coins'))
    # 5. L18 loose dots
    page.evaluate("__spark.S().placed=true; __spark.S().reviewer=true"); page.evaluate("__spark.startLevel(18)"); page.wait_for_timeout(300)
    page.evaluate("""()=>{const c=__spark.cur; // wire everything except B and the buzzer (what the screenshot showed)
      [['bat.b','M.a'],['M.b','A.a'],['M.b','lamp.a'],['A.b','fan.a']].forEach(w=>c.wires.push({id:'w'+(c.nextW++),from:w[0],to:w[1],fixed:false})); __spark.refresh();}""")
    print('loose:', page.evaluate('__spark.loose()'))
    page.click('[data-act="test"]'); page.wait_for_timeout(300)
    print('fail text:', page.inner_text('#sheet').replace('\n',' | ')[-260:])
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    print('pulsing dots:', page.locator('#board .term.pulse').count())
    page.screenshot(path=OUT+'s7_l18_loose.png')
    b.close()
print('ERRORS:', errs if errs else 'none')
