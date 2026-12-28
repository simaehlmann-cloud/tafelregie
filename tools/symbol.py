# Zeichnet das App-Symbol: zwei Hefte, der gekoppelte Schritt ist abgedeckt.
import os
from PIL import Image, ImageDraw
out = os.path.join(os.path.dirname(__file__), '../res/android')
def sheets(size, box):
    im = Image.new('RGBA', (size * 4, size * 4)); d = ImageDraw.Draw(im); a, w = (size - box) / 2 * 4, box * 4
    for k in (0, 0.53):
        x = a + w * k
        d.rounded_rectangle([x, a + w * .08, x + w * .47, a + w * .92], w * .04, fill='#ffffff')
        for y in (.24, .76): d.rounded_rectangle([x + w * .07, a + w * y - w * .025, x + w * .36, a + w * y + w * .025], w * .025, fill='#1d4237')
        d.rectangle([x + w * .05, a + w * .4, x + w * .42, a + w * .6], fill='#f8bd8f')
    return im.resize((size, size), Image.LANCZOS)
sheets(432, 220).save(f'{out}/vordergrund.png'); Image.new('RGB', (432, 432), '#1d4237').save(f'{out}/hintergrund.png')
s = Image.new('RGBA', (192, 192)); ImageDraw.Draw(s).rounded_rectangle([8, 8, 183, 183], 36, fill='#1d4237'); s.alpha_composite(sheets(192, 122)); s.save(f'{out}/symbol.png')

# iOS: volles Quadrat ohne Alphakanal, die Ecken rundet das System. Eine Größe genügt, Xcode leitet die übrigen ab.
ios = os.path.join(os.path.dirname(__file__), '../res/ios'); os.makedirs(ios, exist_ok=True)
i = Image.new('RGBA', (1024, 1024), '#1d4237'); i.alpha_composite(sheets(1024, 700)); i.convert('RGB').save(f'{ios}/symbol-1024.png')
# Startbild: nur die mittleren rund 40 Prozent sind auf jedem Gerät zu sehen
b = Image.new('RGBA', (2732, 2732), '#1d4237'); k = sheets(700, 600); b.alpha_composite(k, (1016, 1016)); b.convert('RGB').save(f'{ios}/Default@2x~universal~anyany.png')
