// USS Santa Fe · crew.js
// Crew figures (an item on several "later" lists: engineering, the CIC, the transporter room, the mess hall, the
// shuttlebay). An original, simple figure: a one-piece charcoal working uniform with a darker yoke across the shoulders
// and a coloured band round the chest for the department (command a muted red, operations gold, sciences teal); skin
// and hair in a spread of tones. Two poses: standing at a console (hands forward on it) and seated (hands on a desk or
// table). Each pose is a handful of merged parts drawn as instances (kitProps), with the skin, band and hair tinted per
// person, so a room's whole crew costs about five draws a pose. These are the hand-placed static crews; the roster's
// people (crewlive.js) use crewLiveGeo below: each pose merged into one mesh drawn once for everyone.
// Files share one global scope and load in order (see index.html).
'use strict';

const CREWM = {
  suit: new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.75, metalness: 0.05, envMapIntensity: 0.25 }),
  yoke: new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.58, metalness: 0.12, envMapIntensity: 0.3 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, envMapIntensity: 0.25 }),
  band: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.1, envMapIntensity: 0.35 }),
  hair: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, envMapIntensity: 0.2 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe2bf6c, roughness: 0.28, metalness: 0.78, envMapIntensity: 0.65 }),
};
// the shoulder colours: the static crews' three (command, operations, sciences) are the roster's red, gold and blue
const CREW_DEPT = { command: 0xa8402f, ops: 0xc39a2f, sci: 0x2f6f96 };
const CREW_SKIN = [0xf2cbb0, 0xe8b996, 0xd99e77, 0xc78962, 0xb0724c, 0x925b3b, 0x73452c, 0x563421];
const CREW_HAIR = [0x191513, 0x2a221c, 0x3f2c1e, 0x5a3d26, 0x765132, 0xa87d4e, 0xc4a472, 0x8e8c89, 0x52281a];

// a limb from A to B (radius r0 at A, r1 at B), as geometry
function crewSeg(A, B, r0, r1) {
  const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), L = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, L, 9);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}
// the parts of one pose, facing +z, feet on y 0 (seated: hips at chair height). Poses: 'stand' (hands forward on a
// console), 'sit' (hands on a desk), 'walk' (arms at the sides: walking and standing about; crewlive.js swings its limbs),
// 'lie' (the walk pose on its back, head toward -z, back at y 0: in a bunk). The uniform (crew stage 3, Designer's pick):
// charcoal with the department colour across the shoulders (the 'band' material, tinted per person), a dark collar line,
// waist belt and collar rank bar. Each part carries limb: 'L'/'R' leg or arm and its pivot height.
function crewParts(pose) {
  if (pose === 'lie') return crewParts('walk').map((q) => { const g = q.geo.clone(); g.rotateX(-Math.PI / 2); g.translate(0, 0.13, 0.86); return Object.assign({}, q, { geo: g, limb: null }); });
  const P = (geo, mat, limb, piv) => ({ geo, mat, limb: limb || null, piv: piv || 0 }), M = CREWM, sit = pose === 'sit', walk = pose === 'walk', dy = sit ? -0.42 : 0, dz = sit ? -0.06 : 0;
  const tor = (r0, r1, h, y, mat) => { const g = new THREE.CylinderGeometry(r1, r0, h, 14); g.scale(1, 1, 0.62); g.translate(0, y + dy, dz); return P(g, mat); };
  const head = new THREE.SphereGeometry(0.105, 14, 10); head.scale(0.88, 1.1, 0.98); head.translate(0, 1.665 + dy, dz + 0.005);
  const hair = new THREE.SphereGeometry(0.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56); hair.scale(0.9, 1.06, 1.0); hair.translate(0, 1.685 + dy, dz - 0.012);
  // a rank bar on the right collar (-x) and a waist-belt clasp (no chest badge: the ship carries no franchise insignia)
  const pips = new THREE.BoxGeometry(0.032, 0.009, 0.011); pips.rotateY(-0.55); pips.translate(-0.044, 1.522 + dy, dz + 0.038);
  const clasp = new THREE.BoxGeometry(0.048, 0.03, 0.016); clasp.translate(0, 1.01 + dy, dz + 0.095);
  const out = [tor(0.15, 0.17, 0.44, 1.22, M.suit), tor(0.174, 0.192, 0.14, 1.43, M.band), tor(0.176, 0.176, 0.02, 1.35, M.yoke),
    tor(0.068, 0.064, 0.048, 1.52, M.yoke), tor(0.153, 0.153, 0.042, 1.01, M.yoke),
    P(pips, M.gold), P(clasp, M.gold),
    P(crewSeg([0, 1.5 + dy, dz], [0, 1.6 + dy, dz], 0.05, 0.045), M.skin), P(head, M.skin), P(hair, M.hair)];
  { const h = new THREE.BoxGeometry(0.33, 0.18, 0.21); h.translate(0, (sit ? 0.5 : 0.93), sit ? -0.05 : 0); out.push(P(h, M.suit)); }
  [-1, 1].forEach((s) => {
    const side = s < 0 ? 'L' : 'R', sh = [s * 0.2, 1.44 + dy, dz], apiv = 1.44 + dy;
    const el = sit ? [s * 0.22, 1.0 + dy + 0.18, 0.12] : walk ? [s * 0.225, 1.17, 0.015] : [s * 0.235, 1.16, 0.1];
    const wr = sit ? [s * 0.16, 0.78, 0.36] : walk ? [s * 0.215, 0.92, 0.04] : [s * 0.18, 1.03, 0.36];
    // the shoulder in the department colour, the arm charcoal
    const cap = new THREE.SphereGeometry(0.066, 10, 8); cap.scale(1, 0.85, 1); cap.translate(sh[0], sh[1] + 0.005, sh[2]); out.push(P(cap, M.band, 'a' + side, apiv));
    out.push(P(crewSeg(sh, el, 0.055, 0.046), M.suit, 'a' + side, apiv), P(crewSeg(el, wr, 0.045, 0.036), M.suit, 'a' + side, apiv));
    const hd = new THREE.SphereGeometry(0.042, 8, 6); hd.scale(0.8, walk ? 1.3 : 0.6, walk ? 0.8 : 1.3); hd.translate(wr[0], wr[1] - (walk ? 0.05 : 0.01), wr[2] + (walk ? 0 : 0.04)); out.push(P(hd, M.skin, 'a' + side, apiv));
    if (sit) { out.push(P(crewSeg([s * 0.1, 0.5, -0.06], [s * 0.1, 0.49, 0.33], 0.078, 0.065), M.suit), P(crewSeg([s * 0.1, 0.47, 0.33], [s * 0.1, 0.08, 0.36], 0.06, 0.05), M.suit));
      const bt = new THREE.BoxGeometry(0.11, 0.08, 0.26); bt.translate(s * 0.1, 0.04, 0.42); out.push(P(bt, M.yoke)); }
    else { out.push(P(crewSeg([s * 0.1, 0.9, 0], [s * 0.1, 0.46, 0.01], 0.078, 0.064), M.suit, 'l' + side, 0.9), P(crewSeg([s * 0.1, 0.46, 0.01], [s * 0.1, 0.08, 0], 0.062, 0.05), M.suit, 'l' + side, 0.9));
      const bt = new THREE.BoxGeometry(0.11, 0.08, 0.26); bt.translate(s * 0.1, 0.04, 0.05); out.push(P(bt, M.yoke, 'l' + side, 0.9)); }
  });
  return out;
}
const CREW_PARTS = {};
// people: [{ x, z, ry, y?, pose: 'stand' | 'sit', dept: 'command' | 'ops' | 'sci' }] in K.root's frame (ry turns the
// figure's front, +z, as kitProps does). Each person gets a skin and hair tone from `seed`.
// Hero rooms' places for the live crew (crew stage 3 part 2): a builder that passes the room's plan id hands its spots to
// crewlive.js, which seats the ledger's people there; the posed static crew is drawn only when the live crew isn't loaded.
// CREW_HERO[room] = [{ root, spots: [{ x, z, y, ry, pose }] }] (x, z in the world; y above root's height)
const CREW_HERO = {};
function crewHeroSpots(room, root, spots, statics) { const h = { root, statics: statics || [], spots: spots.map((p) => ({ x: p.x, z: p.z, y: p.y || 0, ry: p.ry || 0, pose: p.pose || 'stand', post: !!p.post })) }; (CREW_HERO[room] = CREW_HERO[room] || []).push(h); return h; }
function crewPlace(K, people, name, seed, room) {
  const r = mulberry(seed || 7), col = new THREE.Color(), out = [];
  // a hero room's posed crew is drawn until the live crew is running (crewlive.js hides these and seats the ledger's people)
  if (room) { const h = crewHeroSpots(room, K.root, people, out); K = Object.assign({}, K, { obs: null }); h.name = name; }
  if (K.obs) people.forEach((p) => K.obs.push({ x: p.x, z: p.z, r: 0.28 })); // you walk round them
  ['stand', 'sit'].forEach((pose) => { const list = people.filter((p) => (p.pose || 'stand') === pose); if (!list.length) return;
    const parts = CREW_PARTS[pose] || (CREW_PARTS[pose] = crewParts(pose));
    const ims = kitProps(K, parts, list.map((p) => ({ x: p.x, z: p.z, y: p.y || 0, ry: p.ry })), (name || 'crew') + ' ' + pose);
    const tone = list.map(() => [CREW_SKIN[Math.floor(r() * CREW_SKIN.length)], CREW_HAIR[Math.floor(r() * CREW_HAIR.length)]]);
    ims.forEach((im) => { const m = im.material; if (m !== CREWM.skin && m !== CREWM.band && m !== CREWM.hair) return;
      list.forEach((p, i) => { col.setHex(m === CREWM.skin ? tone[i][0] : m === CREWM.hair ? tone[i][1] : CREW_DEPT[p.dept || 'ops']); im.setColorAt(i, col); }); im.instanceColor.needsUpdate = true; });
    out.push(...ims); });
  if (room) out.forEach((m) => { m.userData.noBatch = true; }); // kept apart so crewlive.js can hide them
  return out;
}
// someone working at a layout item (plan c [m, x], f its front): standing just in front of it, facing it
function crewAt(it, dept, extra) {
  const o = it.d / 2 + (extra === undefined ? 0.4 : extra), m = it.c[0] + it.f[0] * o, x = it.c[1] + it.f[1] * o;
  return { x, z: m - 64, ry: Math.atan2(-it.f[1], -it.f[0]), pose: 'stand', dept };
}

// ---------- the roster's people (crewlive.js): one merged mesh a pose, one material for all ----------
// Each vertex carries its part's material slot (0 suit, 1 collar/belt, 2 skin, 3 shoulders, 4 hair, 5 gold rank bar and clasp)
// and how its limb swings (swing: ±1 legs, ±0.8 arms, pivot: hip or shoulder height). Positive iWalk.y drives walking
// stride; negative iWalk.y drives subtle console-working arm motion and calm breathing while keeping legs planted.
const CREW_SLOT = new Map([[CREWM.suit, 0], [CREWM.yoke, 1], [CREWM.skin, 2], [CREWM.band, 3], [CREWM.hair, 4], [CREWM.gold, 5]]);
function crewLiveGeo(pose) {
  const parts = crewParts(pose), geos = [];
  parts.forEach((q) => { const g = (q.geo.index ? q.geo.toNonIndexed() : q.geo.clone()); g.deleteAttribute('uv'); const n = g.attributes.position.count;
    const sw = q.limb ? (q.limb === 'lL' || q.limb === 'aR' ? 1 : -1) : 0;
    g.setAttribute('slot', new THREE.Float32BufferAttribute(new Float32Array(n).fill(CREW_SLOT.get(q.mat)), 1));
    g.setAttribute('swing', new THREE.Float32BufferAttribute(new Float32Array(n).fill(q.limb && q.limb[0] === 'a' ? sw * 0.8 : sw), 1));
    g.setAttribute('pivot', new THREE.Float32BufferAttribute(new Float32Array(n).fill(q.piv || 0), 1)); geos.push(g); });
  const out = new THREE.BufferGeometry(); ['position', 'normal', 'slot', 'swing', 'pivot'].forEach((k) => {
    const sz = geos[0].attributes[k].itemSize, arr = new Float32Array(geos.reduce((a, g) => a + g.attributes[k].array.length, 0)); let o = 0;
    geos.forEach((g) => { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new THREE.Float32BufferAttribute(arr, sz)); });
  out.computeBoundingSphere(); return out;
}
let CREW_LIVE_MAT = null;
function crewLiveMat() {
  if (CREW_LIVE_MAT) return CREW_LIVE_MAT;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, metalness: 0.05, envMapIntensity: 0.28 }); m.name = 'crew (live)';
  const U = { crewSuit: { value: new THREE.Color(0x1c1e22) }, crewCollar: { value: new THREE.Color(0x101114) }, crewGold: { value: new THREE.Color(0xe6c36e) } };
  patchMat(m, 'crew', { uniforms: U,
    vdecl: 'attribute float slot; attribute float swing; attribute float pivot; attribute vec3 iSkin; attribute vec3 iHair; attribute vec3 iBand; attribute vec2 iWalk; attribute float iFade;\nuniform vec3 crewSuit; uniform vec3 crewCollar; uniform vec3 crewGold; varying vec3 vCrewCol; varying float vCrewGold; varying float vCrewFade;\n',
    decl: 'varying vec3 vCrewCol; varying float vCrewGold; varying float vCrewFade;\n',
    vat: {
      beginnormal_vertex: 'float crewIdle = step(iWalk.y, -0.0001), crewArm = step(0.5, abs(swing)) * step(abs(swing), 0.9);\nfloat crewA = crewIdle > 0.5 ? (crewArm * (-iWalk.y) * sin(iWalk.x + (swing > 0.0 ? 0.0 : 1.7))) : (swing * iWalk.y * sin(iWalk.x));\nfloat crewC = cos(crewA), crewS = sin(crewA);\nobjectNormal = vec3(objectNormal.x, objectNormal.y * crewC - objectNormal.z * crewS, objectNormal.y * crewS + objectNormal.z * crewC);',
      begin_vertex: '{ vec3 q = transformed - vec3(0.0, pivot, 0.0); transformed = vec3(q.x, q.y * crewC - q.z * crewS, q.y * crewS + q.z * crewC) + vec3(0.0, pivot, 0.0); if (crewIdle > 0.5 && abs(swing) < 0.5 && transformed.y > 0.58) transformed.y += 0.005 * sin(iWalk.x * 0.85); }\nvCrewCol = slot < 0.5 ? crewSuit : slot < 1.5 ? crewCollar : slot < 2.5 ? iSkin : slot < 3.5 ? iBand : slot < 4.5 ? iHair : crewGold; vCrewGold = step(4.5, slot); vCrewFade = iFade;' },
    at: {
      color_fragment: 'diffuseColor.rgb *= vCrewCol;\nif (vCrewFade < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > vCrewFade) discard;',
      emissivemap_fragment: 'totalEmissiveRadiance += vCrewCol * vCrewGold * 0.16;' } });
  // the deck's baked light, as every other movable thing gets (bake.js), once it has loaded
  const bk = () => { if (BAKE.ok) bakeFor(m, 'pr'); }; bk(); if (BAKE.ready) BAKE.ready.then(bk);
  return (CREW_LIVE_MAT = m);
}
