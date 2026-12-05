# Copies the SHIPGEO block from js/shipgeo.js into docs/master-systems-display.html (roadmap 6: edit shipgeo.js, then run this).
# usage: python3 tools/sync_shipgeo.py <site_dir>
import sys, os
root = sys.argv[1] if len(sys.argv) > 1 else '.'
A, B = '// SHIPGEO-BEGIN', '// SHIPGEO-END'
src = open(os.path.join(root, 'js/shipgeo.js'), encoding='utf-8').read(); blk = src[src.index(A):src.index(B)]
p = os.path.join(root, 'docs/master-systems-display.html'); page = open(p, encoding='utf-8').read()
page = page[:page.index(A)] + blk + page[page.index(B):]; open(p, 'w', encoding='utf-8').write(page); print('synced', len(blk), 'chars')
