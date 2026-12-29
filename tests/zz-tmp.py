import glob, itertools, numpy as np
from PIL import Image
fs = sorted(glob.glob('/tmp/png/*.png')); im = {f[-10:-4]: np.array(Image.open(f).convert('RGB')).astype(int) for f in fs}
base = np.array(Image.open('baselines/linux/phone/tscore-inSeasonTab.png').convert('RGB')).astype(int); im['BASE'] = base
for (n, a), (m, b) in itertools.combinations(im.items(), 2):
    if a.shape != b.shape: print(n, m, a.shape, b.shape); continue
    d = np.abs(a - b).sum(2) > 0
    if not d.any(): print(n, m, 'SAME'); continue
    ys, xs = np.where(d.any(1))[0], np.where(d.any(0))[0]
    print(n, m, 'px', int(d.sum()), 'y', ys[0], ys[-1], 'x', xs[0], xs[-1])
    y0, y1 = 776, 1984
    for k in (1, -1): print('   shift', k, 'columns that match shifted but not plain:', [x for x in range(390) if d[y0:y1, x].any() and (np.roll(a, k, 0)[y0:y1, x] == b[y0:y1, x]).all()][:400:12])
