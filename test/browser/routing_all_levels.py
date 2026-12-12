import pathlib
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
PAGE=(ROOT/'dist'/'index.html').as_uri()
(ROOT/'test'/'shots').mkdir(exist_ok=True)
OUT=str(ROOT/'test'/'shots')+'/'
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); page=b.new_page(viewport={'width':1280,'height':960})
    page.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
    page.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and 'font' not in m.text.lower() else None)
    page.goto(PAGE); page.wait_for_timeout(400)
    page.click('[data-place="0"]'); page.wait_for_timeout(200); page.keyboard.press('Escape')
    page.click('[data-act="reviewer"]')
    bad=0
    for lid in range(1,35):
        page.evaluate("(id)=>__spark.startLevel(id)", lid); page.wait_for_timeout(150)
        r=page.evaluate("""()=>{const c=__spark.cur;const L=c.L;
          L.solution.parts.forEach(sp=>c.parts.push(Object.assign({state:0,fixed:false},sp)));
          L.solution.wires.forEach((w,i)=>c.wires.push({id:'w'+(c.nextW++),from:w[0],to:w[1],fixed:false}));
          __spark.refresh(); const R=__spark.route();
          return {fallbacks:R.fallbacks, overlaps:R.overlaps, junc:R.junc.length, wires:c.wires.length};}""")
        if r['fallbacks'] or r['overlaps']: bad+=1; print('PROBLEM',lid,r)
        if lid>=27:
            page.wait_for_timeout(700); page.screenshot(path=OUT+'c4_l%d.png'%lid)
    print('levels with routing problems:',bad)
    b.close()
print('ERRORS:', errs if errs else 'none')
