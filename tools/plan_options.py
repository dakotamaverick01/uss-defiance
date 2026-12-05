# Turns the deck-plan option sketches (tools/plan_options.js) into JPEGs for the review page (roadmap 6, stage P2).
# usage: python3 tools/plan_options.py <site_dir> <out_dir> [script, default tools/plan_options.js; tools/plan_draft.js for the draft]
# Runs plan_options.js, then shoots each SVG at 2x in headless Chrome with the Antonio font, and saves <name>.jpg.
import asyncio, sys, os, subprocess, base64, glob
from playwright.async_api import async_playwright
root, out = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
subprocess.run(['node', os.path.join(root, sys.argv[3] if len(sys.argv) > 3 else 'tools/plan_options.js'), root, out], check=True)
font = base64.b64encode(open(os.path.join(root, 'fonts/antonio-600.woff'), 'rb').read()).decode()
CHROME = '/usr/bin/google-chrome'
async def run():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path=CHROME)
    for f in sorted(glob.glob(os.path.join(out, '*.svg'))):
      svg = open(f).read(); w = int(float(svg.split('width="')[1].split('"')[0])); h = int(float(svg.split('height="')[1].split('"')[0]))
      pg = await (await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)).new_page()
      await pg.set_content(f'<html><head><style>@font-face{{font-family:Antonio;font-weight:600;src:url(data:font/woff;base64,{font}) format("woff")}}body{{margin:0;background:#000}}</style></head><body>{svg}</body></html>')
      await pg.evaluate('document.fonts.ready'); await pg.wait_for_timeout(150)
      png = f[:-4] + '.png'; await pg.screenshot(path=png, full_page=True)
      subprocess.run(['python3', '-c', f"from PIL import Image; Image.open('{png}').convert('RGB').save('{f[:-4]}.jpg', quality=84, optimize=True)"], check=True)
      os.remove(png); print('wrote', f[:-4] + '.jpg')
    await b.close()
asyncio.run(run())
