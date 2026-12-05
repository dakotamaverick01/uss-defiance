import sys
from PIL import Image, ImageDraw
d = sys.argv[1]; out = sys.argv[2]; names = sys.argv[3:]; cols = 2; w, h = 960, 540
rows = (len(names) + cols - 1) // cols; S = Image.new('RGB', (cols * w, rows * h))
for i, n in enumerate(names):
  im = Image.open(f'{d}/{n}.png').convert('RGB').resize((w, h), Image.LANCZOS); S.paste(im, ((i % cols) * w, (i // cols) * h))
S.save(out, quality=86)
