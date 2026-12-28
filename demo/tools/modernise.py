"""Applies the modern storefront markup to demo/app.js. Every patch must match exactly once.
Run once from demo/:  python3 tools/modernise.py   (the styles live in modern.css)"""
import pathlib
PLUS = '(0,St.jsx)("svg",{className:"m-plus",width:"20",height:"20",viewBox:"0 0 20 20",fill:"none",stroke:"currentColor",strokeWidth:"2.4",strokeLinecap:"round","aria-hidden":!0,children:(0,St.jsx)("path",{d:"M10 3v14M3 10h14"})})'
PATCHES = [
    # Heroes sit under the floating header
    ('className:"relative isolate bg-hero text-onhero"', 'className:"m-hero relative isolate bg-hero text-onhero"'),
    ('className:"rays @container', 'className:"m-hero rays @container'),
    ('className:"bg-soft text-ink",children:(0,Jt.jsx)("ul"', 'className:"m-facts text-ink",children:(0,Jt.jsx)("ul"'),
    # Craving tiles: a cut-out meal on a half-disc
    ('className:"crave group flex h-full flex-col overflow-hidden rounded-xl","data-tone":n%4+1,style:{background:`var(--t${n%4+1})`}', 'className:"m-crave group","data-tone":n%4+1,style:{"--tone":`var(--t${n%4+1})`}'),
    ('className:"mt-auto block overflow-hidden bg-photo",children:(0,qt.jsx)("img",{src:`media/${a}.webp`,alt:"",loading:"lazy",className:"dish aspect-4/3 w-full object-cover transition-transform duration-300 group-hover:scale-105"})', 'className:"m-dome",children:(0,qt.jsx)("img",{src:`media/cut-${a}.webp`,alt:"",loading:"lazy"})'),
    # Menu meals: cut-outs, and a round button (its accessible name is unchanged)
    ('className:"block overflow-hidden rounded-xl bg-photo",children:(0,St.jsx)("img",{src:`media/${m.imageId}.webp`,alt:"",loading:"lazy",className:`dish aspect-square w-full object-cover sm:aspect-4/3 ', 'className:"m-plate",children:(0,St.jsx)("img",{src:`media/cut-${m.imageId}.webp`,alt:"",loading:"lazy",className:`'),
    ('"Added"]}):"Add"}):', '"Added"]}):' + PLUS + '}):'),
    ("Tap Add on any meal to start", "Tap + on any meal to start"),
    ('className:"btn btn-main min-h-11 min-w-24 px-5 py-1.5 text-lg"', 'className:"m-add btn btn-main"'),
]
if __name__ == '__main__':
    f = pathlib.Path(__file__).parent.parent / 'app.js'
    s = f.read_text(encoding='utf8')
    for a, b in PATCHES:
        assert s.count(a) == 1, (s.count(a), a)
        s = s.replace(a, b)
    f.write_text(s, encoding='utf8')
