import pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
PAGE=(ROOT/'dist'/'index.html').as_uri()
(ROOT/'test'/'shots').mkdir(exist_ok=True)
OUT=str(ROOT/'test'/'shots')+'/'
errs=[]
def ok(c,m): print(('  ok  : ' if c else '  FAIL: ')+m)
with sync_playwright() as p:
    b=p.chromium.launch(); page=b.new_page(viewport={'width':1280,'height':900})
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    page.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'font' not in m.text.lower() else None)
    page.goto(PAGE); page.wait_for_timeout(400)
    page.click('[data-place="0"]'); page.wait_for_timeout(200); page.keyboard.press('Escape')
    # hints
    H=page.evaluate("[1,3,13,18,26,29,34].map(id=>{const L=__spark.cur;return id})")
    hs=page.evaluate("""()=>{const out={};for(const id of [1,2,13,18,26,29,34]){__spark.startLevel(id);out[id]=__spark.hintsFor(__spark.cur.L);}return out;}""")
    for k,v in hs.items(): print(k,len(v)); [print('    -',x) for x in v[2:]]
    ok(len(hs['18'])==5 and len(hs['34'])==5 and len(hs['1'])==3,'complex levels have 5 hints, simple have 3')
    # level 18: show all hints by clicking
    page.evaluate("__spark.startLevel(18)"); page.wait_for_timeout(200)
    for i in range(5): page.click('#hintBtn')
    ok(page.locator('#hints .hint').count()==5 and page.locator('#hintBtn').is_hidden(),'5 hints shown, button hides')
    page.screenshot(path=OUT+'h1_hints.png', full_page=True)
    # buy solution without coins
    page.click('#solBtn'); ok('Not enough coins' in page.inner_text('#sheet'),'not enough coins message'); page.keyboard.press('Escape')
    page.evaluate("__spark.S().coins=100"); page.click('#solBtn'); page.wait_for_timeout(100)
    ok('Buy the answer?' in page.inner_text('#sheet'),'buy confirm shows')
    page.click('[data-act="buysol2"]'); page.wait_for_timeout(200)
    ok(page.evaluate("__spark.S().coins")==70,'30 coins taken for chapter 2')
    page.click('[data-act="test"]'); page.wait_for_timeout(300)
    t=page.inner_text('#sheet'); ok('Fixed it' in t and 'no coins' in t,'bought answer wins with no coins')
    r=page.evaluate("__spark.S().levels[18]"); ok(r['solved'] and not r['smart'],'level solved, no smart star: %s'%r)
    page.keyboard.press('Escape')
    # tooltips
    page.evaluate("__spark.startLevel(29)"); page.wait_for_timeout(300)
    bb=page.locator('[data-part="bat"]').bounding_box(); page.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); page.mouse.move(bb['x']+bb['width']/2+2, bb['y']+bb['height']/2+2)
    tip=page.inner_text('#tip'); ok(page.is_visible('#tip') and 'Battery' in tip,'hover battery tooltip: '+tip.replace('\n',' | '))
    page.screenshot(path=OUT+'t1_tip.png')
    tb=page.locator('[data-term="bat.b"]').bounding_box(); page.mouse.move(tb['x']+tb['width']/2, tb['y']+tb['height']/2); page.mouse.move(tb['x']+tb['width']/2+1, tb['y']+tb['height']/2)
    ok('+ side' in page.inner_text('#tip'),'hover dot tooltip: '+page.inner_text('#tip').replace('\n',' | '))
    ti=page.locator('[data-tray="0"]').bounding_box(); page.mouse.move(ti['x']+20, ti['y']+20); page.mouse.move(ti['x']+22, ti['y']+20)
    ok('Transistor' in page.inner_text('#tip'),'hover tray tooltip')
    # glossary
    page.click('#glossBtn'); page.wait_for_timeout(200)
    n=page.locator('.gent').count(); ok(n>=35,'glossary entries: %d'%n)
    page.screenshot(path=OUT+'g1_gloss.png')
    page.fill('#glossQ','series'); page.wait_for_timeout(100)
    vis=page.evaluate("[...document.querySelectorAll('.gent')].filter(e=>!e.hidden).map(e=>e.querySelector('b').textContent)")
    ok(len(vis)>=2 and 'Series (in a row)' in vis,'search series: %s'%vis)
    page.fill('#glossQ','zzzz'); ok(page.is_visible('#gnone'),'no results message')
    page.fill('#glossQ','xor'); page.wait_for_timeout(50); page.screenshot(path=OUT+'g2_xor.png')
    page.keyboard.press('Escape')
    # free build: size, full, pan, keep
    page.evaluate("__spark.S().reviewer=true"); page.click('[data-act="map"]'); page.wait_for_timeout(100)
    page.click('[data-level="free"]'); page.wait_for_timeout(300)
    page.evaluate("""()=>{const c=__spark.cur;c.parts.push({id:'p1',type:'battery',x:3,y:6,rot:3,value:6,state:0},{id:'p2',type:'bulb',x:9,y:3,rot:0,state:0});c.nextP=3;c.wires.push({id:'w1',from:'p1.b',to:'p2.a'},{id:'w2',from:'p2.b',to:'p1.a'});c.nextW=3;__spark.refresh();}""")
    page.click('[data-act="sbbigger"]'); page.wait_for_timeout(200)
    vb=page.evaluate("document.querySelector('#board').getAttribute('viewBox')"); ok(vb.endswith('1628 968'),'board 36x21 viewBox: '+vb)
    page.click('[data-act="sbbigger"]'); page.click('[data-act="sbbigger"]'); page.wait_for_timeout(200)
    ok(page.locator('[data-act="sbbigger"]').is_disabled(),'max size reached (60x36)')
    page.click('[data-act="full"]'); page.wait_for_timeout(200)
    ok(page.evaluate("document.querySelector('#screenLevel').classList.contains('full')"),'full screen on')
    page.screenshot(path=OUT+'f1_full.png')
    bw=page.locator('#bw').bounding_box()
    s0=page.evaluate("[document.querySelector('#bw').scrollLeft,document.querySelector('#bw').scrollTop]")
    x,y=bw['x']+bw['width']-60, bw['y']+bw['height']-60
    page.mouse.move(x,y); page.mouse.down(); page.mouse.move(x-200,y-150,steps=6); page.mouse.up()
    s1=page.evaluate("[document.querySelector('#bw').scrollLeft,document.querySelector('#bw').scrollTop]")
    ok(s1[0]>s0[0]+100 and s1[1]>s0[1]+80,'drag empty spot pans: %s -> %s'%(s0,s1))
    # shrink back is fine (parts near origin)
    for i in range(3): page.click('[data-act="sbsmaller"]'); page.wait_for_timeout(100)
    ok(page.evaluate("__spark.S().sbSize")==0,'shrink back to smallest')
    # place a part at far edge on big board, then shrink is refused
    page.click('[data-act="sbbigger"]'); page.wait_for_timeout(100)
    page.evaluate("__spark.cur.parts.push({id:'p9',type:'bulb',x:33,y:18,rot:0,state:0}); __spark.refresh()")
    page.click('[data-act="sbsmaller"]'); page.wait_for_timeout(100)
    ok(page.evaluate("__spark.S().sbSize")==1,'shrink refused when a part would be outside')
    # leave and come back: build kept
    page.click('[data-act="map"]'); page.wait_for_timeout(100); page.click('[data-level="free"]'); page.wait_for_timeout(200)
    ok(page.evaluate("__spark.cur.parts.length")==3 and page.evaluate("__spark.cur.wires.length")==2,'free build kept after leaving')
    ok(not page.evaluate("document.querySelector('#screenLevel').classList.contains('full')"),'full screen resets when leaving')
    # clear asks first
    page.click('[data-act="reset"]'); ok('Clear the whole board' in page.inner_text('#sheet'),'clear asks to confirm')
    page.click('[data-sure="1"]'); page.wait_for_timeout(100); ok(page.evaluate("__spark.cur.parts.length")==0,'cleared')
    # all levels win
    fails=0
    for lid in range(1,35):
        page.evaluate("(id)=>__spark.startLevel(id)", lid); page.wait_for_timeout(80)
        page.evaluate("""()=>{const c=__spark.cur;const L=c.L;
          L.solution.parts.forEach(sp=>c.parts.push(Object.assign({state:0,fixed:false},sp)));
          L.solution.wires.forEach((w,i)=>c.wires.push({id:'w'+(c.nextW++),from:w[0],to:w[1],fixed:false}));
          __spark.refresh();}""")
        page.click('[data-act="test"]'); page.wait_for_timeout(100)
        if 'Fixed it' not in page.inner_text('#sheet'): fails+=1; print('NOT WIN',lid)
        page.keyboard.press('Escape')
    ok(fails==0,'all 34 levels win (failures %d)'%fails)
    b.close()
print('ERRORS:', errs if errs else 'none')
