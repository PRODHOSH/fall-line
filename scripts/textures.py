# Turns the generated source art into game textures. Run: python3 scripts/textures.py
import os, sys, numpy as np
from PIL import Image, ImageFilter
def branch():
    a = np.asarray(Image.open('art/branch-source.png').convert('RGB')).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; key = np.clip((np.minimum(r, b) - g) / .8, 0, 1); al = np.clip((1 - key - .12) / .62, 0, 1)
    spill = np.clip(np.minimum(r, b) - g, 0, 1); a = a.copy(); a[..., 0] -= spill; a[..., 2] -= spill
    ys, xs = np.where(al > .5); cx = 512; hw = max(cx - xs.min(), xs.max() - cx) + 4; box = (int(cx - hw), int(ys.min() - 3), int(cx + hw), 1536)
    # bleed needle colour outward so distant mips never pick up a halo
    im = Image.fromarray((np.dstack([a, al]) * 255).astype('uint8'), 'RGBA').crop(box); c = np.asarray(im).astype(float) / 255
    rgb, w = c[..., :3] * c[..., 3:], c[..., 3:].copy(); out, tot = rgb.copy(), w.copy()
    for rad in (2, 5, 12, 30, 80):
        k = [np.asarray(Image.fromarray((x * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(rad))).astype(float) / 255 for x in (rgb[..., 0], rgb[..., 1], rgb[..., 2], w[..., 0])]
        m = 1 - np.clip(tot, 0, 1); out += np.dstack(k[:3]) * m; tot += k[3][..., None] * m
    out = np.clip(out / np.maximum(tot, 1e-3), 0, 1); im = Image.fromarray((np.dstack([out, c[..., 3]]) * 255).astype('uint8'), 'RGBA').resize((704, 1152), Image.LANCZOS)
    im.save('public/tex/branch.webp', quality=88, exact=True); print('branch', box, os.path.getsize('public/tex/branch.webp'))
def rock():
    a = np.asarray(Image.open('art/rock-source.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(float)
    for ax in (0, 1):  # cross-fade opposite edges so it repeats
        n = 1024; s = np.roll(a, n // 2, ax); t = np.abs(np.linspace(-1, 1, n)); t = np.clip((t - .55) / .4, 0, 1); t = t * t * (3 - 2 * t); t = t[:, None, None] if ax == 0 else t[None, :, None]; a = a * (1 - t) + s * t
    lo = np.dstack([np.asarray(Image.fromarray(np.tile(a[..., i], (3, 3)).astype('uint8')).filter(ImageFilter.GaussianBlur(130)))[1024:2048, 1024:2048] for i in range(3)]).astype(float)
    a = np.clip(a - lo * .75 + lo.mean() * .75, 0, 255); Image.fromarray(a.astype('uint8')).save('public/tex/rock.webp', quality=82); print('rock', os.path.getsize('public/tex/rock.webp'))
def range_():
    a = np.fromfile('art/range-light.raw', 'uint8').reshape(2048, 2048, 3)
    Image.fromarray(a).save('public/tex/range.jpg', quality=84, subsampling=0, optimize=True); print('range', os.path.getsize('public/tex/range.jpg'))
want = sys.argv[1:] or ['branch', 'rock', 'range']
if 'branch' in want: branch()
if 'rock' in want: rock()
if 'range' in want: range_()
