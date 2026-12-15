import sys; sys.path.insert(0, '.')
from sprites import SPR, P, S, INK, inner
from textpath import text_path
LF = lambda x, y, r, c, l=14, w=7: f'<path d="M0 0q{l*0.5} {-w} {l} 0q{-l*0.5} {w} {-l} 0z" transform="translate({x} {y}) rotate({r})" fill="{c}" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round"/>'
def build():
    d, w = text_path("Plant It", 320, 156, 140, width=470, track=2)
    t, _ = text_path("TOWER DEFENSE!", 320, 255, 40, width=300, track=1)
    ext = "".join(f'<path d="{d}" transform="translate(0 {k})" fill="#1f5a2b" stroke="{INK}" stroke-width="12" stroke-linejoin="round"/>' for k in (10, 7, 4))
    grain = "".join(f'<path d="M{150+i*37} {222+(i%3)*12}q20 -3 34 0" fill="none" stroke="#8a5a33" stroke-width="2.2" opacity=".55" stroke-linecap="round"/>' for i in range(9))
    vine = (f'<path d="M70 176C150 200 250 206 330 198S480 186 572 164" fill="none" stroke="{INK}" stroke-width="10" stroke-linecap="round"/>'
            f'<path d="M70 176C150 200 250 206 330 198S480 186 572 164" fill="none" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="round"/>'
            + "".join(LF(x, y, r, c, 20, 9) for x, y, r, c in [(110, 186, -150, P["leaf300"]), (200, 200, 160, P["leaf500"]), (420, 196, -20, P["leaf300"]), (520, 176, 20, P["leaf500"])]))
    sprout = (f'<g transform="translate(546 36) rotate(12)"><path d="M0 40V10" stroke="{INK}" stroke-width="10" stroke-linecap="round"/><path d="M0 40V10" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="round"/>'
              + LF(0, 14, -150, P["leaf300"], 30, 13) + LF(0, 10, -30, P["leaf500"], 30, 13) + '</g>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" width="640" height="300">
<defs>
<linearGradient id="lgF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b6ec7e"/><stop offset=".45" stop-color="#6fcb52"/><stop offset="1" stop-color="#3f9a3a"/></linearGradient>
<linearGradient id="lgW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d08a4c"/><stop offset=".5" stop-color="#b06c38"/><stop offset="1" stop-color="#8a5229"/></linearGradient>
<clipPath id="lgC"><path d="{d}"/></clipPath>
</defs>
<ellipse cx="320" cy="282" rx="250" ry="12" fill="#000" opacity=".18"/>
{vine}
{ext}
<path d="{d}" fill="url(#lgF)" stroke="{INK}" stroke-width="12" stroke-linejoin="round" paint-order="stroke"/>
<g clip-path="url(#lgC)"><ellipse cx="320" cy="70" rx="300" ry="34" fill="#fff" opacity=".38"/><path d="M60 150H600" stroke="#1f5a2b" stroke-width="10" opacity=".18"/></g>
{sprout}
<g transform="rotate(-3 320 240)">
<path d="M128 214h384l-14 30 14 30H128l14-30z" transform="translate(0 6)" fill="{INK}" opacity=".35"/>
<path d="M128 214h384l-14 30 14 30H128l14-30z" fill="url(#lgW)" stroke="{INK}" stroke-width="6" stroke-linejoin="round"/>
{grain}
<path d="M150 222h340" stroke="#fff" stroke-width="4" opacity=".3" stroke-linecap="round"/>
<circle cx="158" cy="244" r="6" fill="#5e3a1f" stroke="{INK}" stroke-width="2.5"/><circle cx="482" cy="244" r="6" fill="#5e3a1f" stroke="{INK}" stroke-width="2.5"/>
<path d="{t}" transform="translate(0 4)" fill="{INK}" opacity=".45"/>
<path d="{t}" fill="{P["cream"]}" stroke="{INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>
</g>
<svg x="14" y="168" width="116" height="116" viewBox="0 0 64 64">{inner(SPR["tower_thornling"])}</svg>
<svg x="520" y="196" width="96" height="96" viewBox="0 0 64 64">{inner(SPR["enemy_aphid"])}</svg>
</svg>'''
if __name__ == "__main__":
    open('/tmp/logo.svg', 'w').write(build())
