"""Python + Playwright. Aufruf: python werkzeug/regression.py [chrome|chromium]"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
def url(name,root=base):
    return (root/'vorlagen'/(name+'.html')).as_uri()
widths=[320,390,768,1024,1366,1920]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=sys.argv[1] if len(sys.argv)>1 else 'chrome')
    print(browser.version)
    t=browser.new_page(offline=True,reduced_motion='reduce')
    t.set_default_timeout(3000)
    errors=[]
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    def size(w): t.set_viewport_size(dict(width=w,height=768))
    def go(name):
        t.goto(url(name))
        t.evaluate('document.fonts.ready')
    l=t.locator
    key=t.keyboard.press
    for theme in ['light','dark']:
        t.emulate_media(color_scheme=theme)
        for f in sorted((base/'vorlagen').glob('*.html')):
            go(f.stem)
            for w in widths:
                size(w)
                overflow=t.evaluate('document.documentElement.scrollWidth - innerWidth')
                assert overflow<=0,(f.name,w,overflow)
                if f.stem=='arbeitsplatz' and w>=1024:
                    assert t.evaluate("""()=>{const r=[...document.querySelectorAll('.kennzahlen>*')].map(e=>e.getBoundingClientRect()), box=document.querySelector('.kennzahlen').getBoundingClientRect();return r.every(e=>e.top===r[0].top && e.bottom===r[0].bottom)&&Math.abs(r[2].right-box.right)<1}""")
    print('Layout und Karten OK')
    t.emulate_media(color_scheme='light')
    for w in widths+[660,720]:
        size(w); go('tabelle')
        a=l('.zelle-eingabe').first
        a.focus()
        for j in range(3):
            t.wait_for_timeout(75)
            assert t.evaluate("""j=>{const e=document.activeElement,r=e.getBoundingClientRect();return +e.dataset.j===j && [r.left+3,r.right-3].every(x=>document.elementFromPoint(x,r.top+r.height/2)===e)}""",j),(w,j)
            key('Tab')
        if w<768: continue
        cb=l('tbody input[type=checkbox]').first
        a.fill('7,5'); cb.click()
        assert cb.is_checked() and a.input_value()=='7,5'
        a.fill('8,5'); key('Shift+Tab')
        assert cb.evaluate('e=>e===document.activeElement')
        a.fill('5'); key('Escape')
        assert a.input_value()=='8,5'
        a.fill('9,5'); key('Enter')
        assert l('tbody tr:nth-child(2) [data-j="0"]').evaluate('e=>e===document.activeElement')
        a.fill('abc');key('Tab')
        assert a.get_attribute('aria-invalid')=='true'
        l('#namensuche').fill('Ahrens')
        assert a.input_value()=='abc'
        a.fill('0');key('Tab')
        assert not a.get_attribute('aria-invalid')
        l('#namensuche').fill('')
        l('[data-sort=name] button').click()
        assert l('[data-sort=name]').get_attribute('aria-sort')=='ascending'
    print('Eingaben, Fokus und Auswahl OK')
    size(1366);go('arbeitsplatz')
    l('[data-leiste]').click()
    assert l('.app[data-schmal]').count()
    l('a[href="archiv.html"]').hover()
    assert l('.pp-tipp').inner_text()=='Archiv'
    key('Escape')
    assert not l('.pp-tipp').count()
    l('[data-leiste]').click()
    for w in [390,1366]:
        size(w); go('archiv')
        tags=l('#tags button')
        tags.nth(0).click(); tags.nth(1).click()
        rows=l('#liste li')
        assert rows.count()==6
        l('#alle').check()
        assert rows.count()==2
        l('#archivsuche').fill('12b')
        assert rows.count()==1
        l('#reset').click()
        assert rows.count()==6
        l('#sort').focus();key('ArrowDown');key('ArrowDown');key('Enter')
        assert l('#sort').inner_text()=='Älteste zuerst'
        btn=l('#liste [data-menu]').first
        btn.click();key('Escape')
        assert btn.evaluate('e=>e===document.activeElement')
        l('.eintrag').first.click(button='right')
        assert l('#aktionen').is_visible()
        key('Enter')
        assert l('dialog').is_visible()
        key('Escape')
        t.wait_for_timeout(80)
        assert not l('dialog').is_visible()
        btn.click();key('End');key('Enter')
        assert 'markiert' in l('.hinweisleiste').first.inner_text()
    assert not errors,errors
    print('Navigation, Suche, Filter, Sortierung, Kontextmenü, Panel OK')
    browser.close()
