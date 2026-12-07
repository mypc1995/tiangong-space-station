# 用法：python crop_ref.py <源图> <x0> <y0> <x1> <y1> <放大倍数> <输出>
import sys
from PIL import Image

src, x0, y0, x1, y1, k, out = sys.argv[1], *map(int, sys.argv[2:6]), float(sys.argv[6]), sys.argv[7]
im = Image.open(src).convert('RGB')
box = (x0, y0, x1, y1)
c = im.crop(box)
c = c.resize((int(c.width * k), int(c.height * k)), Image.LANCZOS)
c.save(out)
print('src', im.size, 'box', box, 'out', c.size)
