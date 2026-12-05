// USS Santa Fe · shut.js
// Don't draw what a shut door hides (Fable, feel track part 2). While you stand in a closed room with every one of its
// doors shut, nothing outside its walls can be seen, so nothing outside them is drawn: each drawn object on the deck
// whose bounds lie wholly outside the room's box (plus a margin, and the deck's own height) is switched off until a
// door starts to open. It is done by clearing the object's layer mask (three.js draws and ray-tests an object only
// if its layers match the camera's), not its `visible` flag, so the other systems that show and hide things (sectors,
// standard rooms, the engineering side rooms, sleeping doors and chairs) are left exactly as they were.
// A "closed room" is one known to be a sealed box with doors: every standard room (roomkit.js), and the hero rooms
// named in SHUT.names. A new hero room that is a closed box joins by adding its location name there, provided the
// deck's rooms() list gives it a box (x0, x1, z0, z1); its doors are found from the DOORS list. A room with an open
// archway and no door (the crew lounge) is never treated as closed.
// shutFrame() runs once a frame from render.js, after the doors have moved. SHUT.off = true turns it off.
// Files share one global scope and load in order (see index.html).
'use strict';

const SHUT = { names: /^(Transporter room|Combat information center|Gym)$/, eps: 0.004, margin: 0.6, off: false,
  cur: null, hid: [], doors: new Map(), rk: null, count: 0 };
const _shutB = new THREE.Box3();
// the closed room you are standing in, if any: { id, box: [x0, x1, z0, z1], doors }
function shutFind(n, x, z) {
  if (typeof RK !== 'undefined' && RK.decks[n]) { let R = SHUT.rk; if (!R || R.n !== n || !rkIn(R, x, z)) R = SHUT.rk = RK.decks[n].rooms.find((q) => q.g && rkIn(q, x, z)) || null;
    if (R) return { id: R, box: R.bb, doors: [R.door] }; }
  const D = deckOf(n), q = D && D.rooms().find((r) => r.x0 !== undefined && SHUT.names.test(r.label) && x > r.x0 + 0.15 && x < r.x1 - 0.15 && z > r.z0 + 0.15 && z < r.z1 - 0.15); if (!q) return null;
  let ds = SHUT.doors.get(q); // the doors in its walls: within a metre of the box's edge
  if (!ds) { ds = DOORS.filter((d) => d.deck === n && d.wx > q.x0 - 1 && d.wx < q.x1 + 1 && d.wz > q.z0 - 1 && d.wz < q.z1 + 1 && Math.min(Math.abs(d.wx - q.x0), Math.abs(d.wx - q.x1), Math.abs(d.wz - q.z0), Math.abs(d.wz - q.z1)) < 1); SHUT.doors.set(q, ds); }
  return ds.length ? { id: q, box: [q.x0, q.x1, q.z0, q.z1], doors: ds } : null; // no door found: not a room this knows how to close
}
function shutShow() { const H = SHUT.hid; for (let i = 0; i < H.length; i += 2) H[i].layers.mask = H[i + 1]; H.length = 0; SHUT.count = 0; }
function shutHide(n, b) {
  const root = deckOf(n).root(); if (!root) return; const m = SHUT.margin, y0 = deckY(n) - 0.3, y1 = deckY(n) + STD.deck - 0.3, H = SHUT.hid, B = _shutB;
  const walk = (o) => { if (!o.visible) return;
    if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.layers.mask !== 0 && o.geometry) { const g = o.geometry; let bb;
      if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); bb = o.boundingBox; } else { if (!g.boundingBox) g.computeBoundingBox(); bb = g.boundingBox; }
      if (bb && !bb.isEmpty() && isFinite(bb.min.x + bb.max.x + bb.min.y + bb.max.y + bb.min.z + bb.max.z)) { B.copy(bb).applyMatrix4(o.matrixWorld);
        if (B.max.x < b[0] - m || B.min.x > b[1] + m || B.max.z < b[2] - m || B.min.z > b[3] + m || B.max.y < y0 || B.min.y > y1) { H.push(o, o.layers.mask); o.layers.mask = 0; } } }
    const c = o.children; for (let i = 0; i < c.length; i++) walk(c[i]); };
  walk(root); SHUT.count = H.length / 2;
}
function shutFrame() {
  const n = LIFT.deck; let r = null;
  if (!SHUT.off && !LIFT.inside && n >= 4 && !(typeof ORBIT !== 'undefined' && ORBIT.on)) { r = shutFind(n, player.x, player.z); if (r && r.doors.some((d) => d.open > SHUT.eps)) r = null; }
  const id = r ? r.id : null; if (id === SHUT.cur) return;
  shutShow(); SHUT.cur = id; if (r) shutHide(n, r.box);
}
