import pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
PAGE=(ROOT/'dist'/'index.html').as_uri()
(ROOT/'test'/'shots').mkdir(exist_ok=True)
OUT=str(ROOT/'test'/'shots')+'/'
errs=[]
def ok(c,m): print(('  ok  : ' if c else '  FAIL: ')+m)
with sync_playwright() as p:
    b=p.chromium.launch(); page=b.new_page(viewport={'width':1280,'height':960})
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    page.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'font' not in m.text.lower() else None)
    page.goto(PAGE); page.wait_for_timeout(400)
    # placement has 5 cards; Expert starts at 27
    ok(page.locator('.pcard').count()==5, '5 placement cards')
    page.click('[data-place="4"]'); page.wait_for_timeout(200)
    page.screenshot(path=OUT+'p1_skip.png')
    page.click('[data-place-go="27"]'); page.wait_for_timeout(300)
    st=page.evaluate("({start:__spark.S().start,placed:__spark.S().placed})")
    ok(st['start']==27 and st['placed'], 'Expert -> start 27: %s'%st)
    ok(page.locator('[data-level="27"]').is_enabled() and page.locator('[data-level="28"]').is_disabled(), 'levels 1-27 open, 28 locked')
    ok(page.locator('[data-level="free"]').is_enabled(), 'free build open')
    page.screenshot(path=OUT+'p2_map.png', full_page=True)
    # free build
    page.evaluate("__spark.S().reviewer=true")
    page.click('[data-act="map"]'); page.wait_for_timeout(100)
    page.click('[data-level="free"]'); page.wait_for_timeout(500)
    info=page.evaluate("({z:__spark.ui.zoom, w:document.querySelector('#board').style.width, vb:document.querySelector('#board').getAttribute('viewBox'), tray:[...document.querySelectorAll('.titem b')].map(x=>x.textContent)})")
    print(info)
    ok(info['z']==1.6 and '160' in info['w'], 'zoom 160 by default')
    ok(len(info['tray'])>=15, 'tray has all unlocked parts: %d'%len(info['tray']))
    # place battery and lamp by clicking tray then board
    def board_xy(gx,gy):
        return page.evaluate("""([gx,gy])=>{const svg=document.querySelector('#board');const m=svg.getScreenCTM();const pt=svg.createSVGPoint();pt.x=22+gx*44;pt.y=22+gy*44;const r=pt.matrixTransform(m);return [r.x,r.y];}""",[gx,gy])
    def place(name,gx,gy,rot=0):
        page.click('.titem:has-text("%s")'%name, timeout=3000); page.evaluate("window.scrollTo(0,0)"); x,y=board_xy(gx,gy)
        for _ in range(rot): page.keyboard.press('r')
        page.mouse.move(x,y); page.mouse.click(x,y); page.wait_for_timeout(80)
    place('Battery 6 V',3,6,3); place('Lamp',9,3); place('Resistor',9,9)
    n=page.evaluate("__spark.cur.parts.length"); ok(n==3,'3 parts placed by mouse')
    def term(pid,t): return page.evaluate("""([pid,t])=>{const p=__spark.cur.parts.find(q=>q.id===pid);const o=termPos(p,t);const svg=document.querySelector('#board');const m=svg.getScreenCTM();const pt=svg.createSVGPoint();pt.x=22+o[0]*44;pt.y=22+o[1]*44;const r=pt.matrixTransform(m);return [r.x,r.y];}""",[pid,t])
    def wire(a,t1,c,t2):
        x1,y1=term(a,t1);x2,y2=term(c,t2); page.mouse.move(x1,y1);page.mouse.down();page.mouse.move((x1+x2)/2,(y1+y2)/2,steps=3);page.mouse.move(x2,y2,steps=3);page.mouse.up(); page.wait_for_timeout(60)
    ids=page.evaluate("__spark.cur.parts.map(p=>p.type+':'+p.id)"); print(ids)
    bat,lamp,res=[i.split(':')[1] for i in ids]
    wire(bat,'b',lamp,'a'); wire(lamp,'b',res,'a'); wire(res,'b',bat,'a')
    ok(page.evaluate("__spark.cur.wires.length")==3,'3 wires drawn')
    # select the first wire by clicking on its hit path, check handles
    page.evaluate("__spark.cur.wires.length")
    mid=page.evaluate("""()=>{const el=document.querySelector('.whit');const L=el.getTotalLength();const q=el.getPointAtLength(L/2);const m=el.getScreenCTM();const pt=document.querySelector('#board').createSVGPoint();pt.x=q.x;pt.y=q.y;const r=pt.matrixTransform(m);return [r.x,r.y];}""")
    page.mouse.click(mid[0],mid[1]); page.wait_for_timeout(100)
    nh=page.locator('[data-lh]').count(); ok(nh>=1,'selected wire shows + bend handles (%d)'%nh)
    page.screenshot(path=OUT+'p3_sel.png')
    # drag a + handle to a new place
    h=page.locator('[data-lh]').first; bb=h.bounding_box(); hx,hy=bb['x']+bb['width']/2,bb['y']+bb['height']/2
    tx,ty=board_xy(6,12)
    page.mouse.move(hx,hy);page.mouse.down();page.mouse.move(hx+10,hy+30,steps=3);page.mouse.move(tx,ty,steps=8);page.mouse.up(); page.wait_for_timeout(100)
    via=page.evaluate("__spark.cur.wires[0].via"); R=page.evaluate("(()=>{const r=__spark.route();return {fb:r.fallbacks,ov:r.overlaps}})()")
    ok(via and len(via)==1 and via[0]==[6,12], 'bend created at (6,12): %s'%via); ok(not R['fb'] and R['ov']==0,'routing clean with bend: %s'%R)
    page.screenshot(path=OUT+'p4_bend.png')
    # click the bend dot: removes it
    vb=page.locator('[data-vh]').first.bounding_box(); page.mouse.click(vb['x']+vb['width']/2, vb['y']+vb['height']/2); page.wait_for_timeout(100)
    ok(page.evaluate("__spark.cur.wires[0].via")==None,'click on bend dot removes it')
    # make two bends then Auto-route
    page.evaluate("__spark.cur.wires[0].via=[[6,12],[12,12]]; __spark.refresh()"); page.wait_for_timeout(50)
    ok(page.locator('button[data-act="unbend"]').count()==1,'Auto-route button shows with bends')
    page.click('button[data-act="unbend"]'); ok(page.evaluate("__spark.cur.wires[0].via")==None,'Auto-route clears bends')
    # invalid bend position is refused
    ok(page.evaluate("__spark.viaOK(18,6)")==False,'bend on a part body refused') 
    # zoom
    page.click('[data-act="zoomin"]'); w1=page.evaluate("document.querySelector('#board').style.width")
    page.click('[data-act="zoomfit"]'); w2=page.evaluate("document.querySelector('#board').style.width")
    ok(w1=='180%' and w2=='100%','zoom in/fit: %s %s'%(w1,w2))
    page.screenshot(path=OUT+'p5_fit.png')
    # sensors and gates in the sandbox: place light sensor, click it
    place('Light sensor',14,3); place('AND gate',16,7); place('Transistor',20,7); place('XOR gate',16,11)
    ls=page.evaluate("__spark.cur.parts.find(p=>p.type==='ldr').id")
    x,y=board_xy(14,3); page.mouse.click(x,y); page.wait_for_timeout(100)
    ok(page.evaluate("__spark.cur.parts.find(p=>p.type==='ldr').state")==1,'clicking the light sensor makes it bright')
    ok(page.locator('button[data-act="flip"]:has-text("dark")').count()==1,'inspector offers Make it dark')
    page.screenshot(path=OUT+'p6_parts.png')
    # all levels still win in the browser
    page.evaluate("__spark.S().reviewer=true"); page.click('[data-act="map"]'); page.wait_for_timeout(200)
    fails=0
    for lid in range(1,35):
        page.evaluate("(id)=>__spark.startLevel(id)", lid); page.wait_for_timeout(100)
        page.evaluate("""()=>{const c=__spark.cur;const L=c.L;
          L.solution.parts.forEach(sp=>c.parts.push(Object.assign({state:0,fixed:false},sp)));
          L.solution.wires.forEach((w,i)=>c.wires.push({id:'w'+(c.nextW++),from:w[0],to:w[1],fixed:false}));
          __spark.refresh();}""")
        page.click('[data-act="test"]'); page.wait_for_timeout(120)
        if 'Fixed it' not in page.inner_text('#sheet'): fails+=1; print('NOT WIN',lid)
        page.keyboard.press('Escape')
    ok(fails==0,'all 34 levels win in the browser (failures %d)'%fails)
    b.close()
print('ERRORS:', errs if errs else 'none')
