// USS Santa Fe · roomkit.js
// Standard rooms (ship-build-plan stage C, session 1, Nov 29): the living spaces on the planned decks (4-9) opened and
// furnished from templates. Designer's picks: every door slides open as you walk up; the bright-workhorse look of Deck 2
// and the bridge; no per-room variety ("strong template pieces ... then assembly line"). So:
//   - one set of pieces (bed, bunk, desk, chair, wardrobe, locker, nightstand, toilet, basin, shower, toilet stall,
//     locker bank, benches, ceiling lights) built once and cached; almost every part takes its colour, roughness,
//     metalness and glow from one shared image (RK atlas: flat swatches plus wood, blanket, screen and stars regions),
//     so all a room's furniture is one mesh and one draw;
//   - each room's own shell (walls on its inset outline with the door's opening, floor, ceiling), merged per material:
//     a furnished room is about five draws (walls, floor, ceiling, furniture, glass);
//   - cabins, guest suites, crew quads and the marines' quads follow their shared layout (shipRoomLayout, checked by
//     tools/plan_check.js): beds or bunks, desk and chair, wardrobe or lockers, an en-suite head where it has one, and a
//     window over the beds on the hull side; washrooms and restrooms are filled along their walls by rule (toilet
//     stalls, showers, basins; changing rooms get locker banks and benches; the sauna tiered benches), keeping a clear
//     way from the door and in front of every fitting;
//   - a room is built the first time you come within 9 m of its door, one a frame, and drawn only while its door is
//     open or you're inside; its walls and fittings join the deck's collision then.
// Session 2 (Nov 30) adds the working spaces (offices, shops, labs, stores, machinery, damage-control lockers, refuse
// rooms): rkWork, below, fills them by the same wall-walk (rkAlong) plus islands in rows in the bigger rooms.
// deckshell.js marks these rooms' doors auto (rkLive), builds their frames with the sealed doors' and calls rkDeck after
// cutting the deck into sectors; deckShellCull calls rkFrame every frame.
// Files share one global scope and load in order (see index.html).
'use strict';

const RK = { live: new Set(['cabin', 'guest', 'quad', 'mquad', 'washroom', 'restroom', 'office', 'lab', 'store', 'machinery', 'dc', 'refuse']), hero: {}, decks: {}, M: null, pieces: new Map(), SW: {}, RG: {} };
function rkLive(s) { return RK.live.has(s.type) || !!RK.hero[s.id] || !!(typeof RK_FX !== 'undefined' && RK_FX.rooms[s.id]); } // (RK_FX: the sealed showpiece rooms opened with basic furnishings, fitout.js, Dec 2)
// (RK.hero: hand-built rooms that use the kit's door and build-as-you-come-near, Nov 30)
const RK_W = (p) => [p[1], p[0] - 64];

// ---------- the shared image: swatches and regions ----------
// [name, colour, roughness, metalness, glow colour]
const RK_SWATCHES = [
  ['cab', '#dcd3c4', 0.54, 0.0], ['cabDark', '#5a554c', 0.58, 0.05], ['gun', '#3b3a37', 0.42, 0.7], ['gunDark', '#262524', 0.5, 0.55],
  ['steel', '#a39d95', 0.28, 0.9], ['chrome', '#cfcfcc', 0.1, 1.0], ['sheet', '#e9e6df', 0.9, 0.0], ['pillow', '#f3f1eb', 0.85, 0.0],
  ['uph', '#424955', 0.85, 0.0], ['uphDark', '#2d323a', 0.85, 0.0], ['ceramic', '#e9e6e0', 0.2, 0.0], ['stone', '#bfbab2', 0.32, 0.0],
  ['mirror', '#a9b2b8', 0.2, 0.9], ['glow', '#fff4e2', 1.0, 0.0, '#fff1de'], ['glowWarm', '#ffdcad', 1.0, 0.0, '#ffcc90'], ['locker', '#6f757c', 0.45, 0.55],
  ['laminate', '#c9c5be', 0.38, 0.0], ['wetPanel', '#d8d6d0', 0.32, 0.0], ['black', '#0e0e10', 0.3, 0.2], ['peach', '#E8A06A', 0.5, 0.0, '#6a3a14'],
  ['lilac', '#B693C4', 0.5, 0.0], ['navy', '#2b3a57', 0.95, 0.0], ['rubber', '#1f1f20', 0.85, 0.0], ['amberLed', '#ffb466', 1.0, 0.0, '#ffa040'],
  ['greenLed', '#77e6a0', 1.0, 0.0, '#5fd38a'], ['woodLight', '#a07a54', 0.55, 0.0], ['panelGrey', '#9a958c', 0.5, 0.15], ['frame', '#55524c', 0.45, 0.5],
  // (session 2, the working spaces + shared upgrade swatches: bottom row 32-47)
  ['hazard', '#c99a2e', 0.55, 0.1], ['dcRed', '#7a332c', 0.55, 0.1], ['crate', '#8a7f68', 0.75, 0.0], ['crateDark', '#5e5747', 0.8, 0.0],
  ['binGreen', '#4f7a5a', 0.6, 0.0], ['binBlue', '#3f5f86', 0.6, 0.0], ['workPanel', '#b9b8b3', 0.5, 0.25], ['pipe', '#7d8287', 0.35, 0.8],
  ['blueLed', '#9fd0ff', 1.0, 0.0, '#7fbfff'], ['redLed', '#ff7a5f', 1.0, 0.0, '#ff5a3a'], ['plastic', '#d0d3d6', 0.4, 0.0], ['bottle', '#9fbcc6', 0.15, 0.0],
  ['resin', '#1d1f22', 0.25, 0.0], ['suit', '#a88d55', 0.85, 0.0], ['glowCool', '#e8f1ff', 1.0, 0.0, '#dbe8ff'], ['olive', '#5d634c', 0.7, 0.05],
  ['leafBright', '#5e9258', 0.65, 0.0], ['water', '#3aa8bd', 0.16, 0.08, '#195a6e'], ['bronze', '#8f7452', 0.36, 0.6], ['slatePlinth', '#434c54', 0.48, 0.25],
];
const RK_N = 1024, RK_CELL = 64;
// regions: [x, y, w, h] packed cleanly into the same 1024x1024 atlas (zero extra GPU memory)
const RK_REGIONS = {
  wood: [0, 128, 256, 128], fabric: [256, 128, 256, 128], cedar: [512, 128, 256, 128], goods: [768, 128, 256, 128],
  books: [0, 256, 256, 128], rug: [256, 256, 256, 128], hazardStrip: [512, 256, 256, 128], uphTex: [768, 256, 256, 128],
  // the six screens: 16:9 slots (the screens they go on are about that shape), three to a row; each is drawn at 512 x 288
  // and scaled down into its slot (rkInSlot, below)
  screen: [0, 384, 341, 192], sys: [341, 384, 342, 192], labScr: [683, 384, 341, 192],
  chartScr: [0, 576, 341, 192], shopScr: [341, 576, 342, 192], cinemaScr: [683, 576, 341, 192],
  stars: [0, 768, 344, 192],
};
const rkSwXY = (i) => i < 32 ? [(i % 16) * RK_CELL, Math.floor(i / 16) * RK_CELL] : [((i - 32) % 16) * RK_CELL, RK_N - RK_CELL]; // swatches 32-47 on the bottom row

function rkAtlasPaint() {
  const N = RK_N, c = cnv(N, N), g = c.getContext('2d'), o = cnv(N, N), go = o.getContext('2d'), e = cnv(N, N), ge = e.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); go.fillStyle = 'rgb(255,200,0)'; go.fillRect(0, 0, N, N); ge.fillStyle = '#000'; ge.fillRect(0, 0, N, N);
  RK_SWATCHES.forEach(([k, col, r, m, em], i) => { const [x, y] = rkSwXY(i);
    g.fillStyle = col; g.fillRect(x, y, RK_CELL, RK_CELL); go.fillStyle = `rgb(255,${Math.round(r * 255)},${Math.round(m * 255)})`; go.fillRect(x, y, RK_CELL, RK_CELL);
    if (em) { ge.fillStyle = em; ge.fillRect(x, y, RK_CELL, RK_CELL); }
    RK.SW[k] = [(x + RK_CELL / 2) / N, 1 - (y + RK_CELL / 2) / N]; });
  const rnd = mulberry(29);
  // dark hardwood: grain along x
  { const [x0, y0, w, h] = RK_REGIONS.wood; g.fillStyle = '#3f2617'; g.fillRect(x0, y0, w, h);
    for (let i = 0; i < 180; i++) { const y = y0 + rnd() * h, a = 0.06 + rnd() * 0.13; g.fillStyle = rnd() < 0.5 ? `rgba(20,10,4,${a})` : `rgba(130,80,44,${a})`; g.fillRect(x0, y, w, 0.6 + rnd() * 1.8); }
    for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(25,12,5,0.28)'; g.lineWidth = 1; g.beginPath(); const yy = y0 + rnd() * h; g.moveTo(x0, yy); for (let x = 0; x <= w; x += 12) g.lineTo(x0 + x, yy + Math.sin(x / 28 + i) * 2.5); g.stroke(); }
    go.fillStyle = 'rgb(255,115,0)'; go.fillRect(x0, y0, w, h); }
  // the blanket: navy weave with a sand & peach stripe near each end
  { const [x0, y0, w, h] = RK_REGIONS.fabric; g.fillStyle = '#2b3a57'; g.fillRect(x0, y0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.025 + rnd() * 0.03})`; g.fillRect(x0, y0 + y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(0,0,0,${0.035 + rnd() * 0.04})`; g.fillRect(x0 + x, y0, 1, h); }
    [0.12, 0.88].forEach((f) => { g.fillStyle = '#b89a6a'; g.fillRect(x0, y0 + h * f - 4, w, 5); g.fillStyle = '#E8A06A'; g.fillRect(x0, y0 + h * f + 2, w, 2); });
    go.fillStyle = 'rgb(255,245,0)'; go.fillRect(x0, y0, w, h); }
  // light cedar (sauna & chapel backdrop)
  { const [x0, y0, w, h] = RK_REGIONS.cedar; g.fillStyle = '#b88a5c'; g.fillRect(x0, y0, w, h);
    for (let i = 0; i < 180; i++) { const y = y0 + rnd() * h, a = 0.05 + rnd() * 0.1; g.fillStyle = rnd() < 0.5 ? `rgba(110,70,36,${a})` : `rgba(230,190,140,${a})`; g.fillRect(x0, y, w, 0.6 + rnd() * 1.6); }
    for (let y = y0; y < y0 + h; y += 20) { g.fillStyle = 'rgba(70,40,18,0.5)'; g.fillRect(x0, y, w, 1.5); }
    go.fillStyle = 'rgb(255,148,0)'; go.fillRect(x0, y0, w, h); }
  // textured labeled supply crates & retail packs (Exchange, Stores, Cargo)
  { const [x0, y0, w, h] = RK_REGIONS.goods, r = mulberry(67);
    g.fillStyle = '#7c7870'; g.fillRect(x0, y0, w, h);
    const cols = ['#8c8372', '#646d78', '#a6876a', '#6d7764', '#9c968b', '#7b6b7e', '#58626b', '#b89d7c'];
    const cw = 32, ch = 32;
    for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 8; gx++) {
      const bx = x0 + gx * cw, by = y0 + gy * ch, col = cols[(gx * 3 + gy * 5) % cols.length];
      g.fillStyle = col; g.fillRect(bx + 1, by + 1, cw - 2, ch - 2);
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(bx + 1, by + ch - 4, cw - 2, 3); g.fillRect(bx + 1, by + 1, cw - 2, 1);
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(bx + 2, by + 2, cw - 4, 2);
      // subtle label sticker & stripe
      g.fillStyle = '#e7e1d5'; g.fillRect(bx + 5, by + 9, 13, 8);
      g.fillStyle = (gx + gy) % 3 === 0 ? '#E8A06A' : (gx + gy) % 3 === 1 ? '#5b7fa6' : '#586068';
      g.fillRect(bx + 5, by + 9, 13, 2);
      for (let k = 0; k < 4; k++) { g.fillStyle = '#2a2826'; g.fillRect(bx + 7 + k * 2.5, by + 13, 1.2, 3); }
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(bx + 22, by + 6, 4, ch - 12);
    }
    go.fillStyle = 'rgb(255,165,0)'; go.fillRect(x0, y0, w, h); }
  // library & office book/binder spines
  { const [x0, y0, w, h] = RK_REGIONS.books, r = mulberry(73);
    g.fillStyle = '#252320'; g.fillRect(x0, y0, w, h);
    const pal = ['#2d4059', '#6e3b3b', '#4d5d4e', '#7e6651', '#5a4d66', '#8a7962', '#3c4952', '#a07d5a', '#46525c', '#695246'];
    for (let row = 0; row < 2; row++) {
      const yBase = y0 + row * 64;
      for (let x = 2; x < w - 6;) {
        const bw = 6 + Math.floor(r() * 9), bh = 42 + Math.floor(r() * 18);
        if (r() < 0.08) { x += 6; continue; }
        g.fillStyle = pal[Math.floor(r() * pal.length)];
        g.fillRect(x0 + x, yBase + (62 - bh), bw - 1, bh);
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x0 + x, yBase + (62 - bh), 1.5, bh);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 + x + bw - 2, yBase + (62 - bh), 1, bh);
        g.fillStyle = r() < 0.5 ? '#d9c5a0' : '#E8A06A';
        g.fillRect(x0 + x + 1, yBase + (62 - bh) + 8, Math.max(2, bw - 3), 3);
        if (bh > 48) { g.fillStyle = 'rgba(255,245,230,0.45)'; g.fillRect(x0 + x + 1, yBase + 50, Math.max(2, bw - 3), 2); }
        x += bw;
      }
    }
    go.fillStyle = 'rgb(255,195,0)'; go.fillRect(x0, y0, w, h); }
  // woven hospitality / cabin area rug with double architectural border
  { const [x0, y0, w, h] = RK_REGIONS.rug, r = mulberry(79);
    g.fillStyle = '#584e49'; g.fillRect(x0, y0, w, h);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 4) { g.fillStyle = r() < 0.5 ? 'rgba(255,245,235,0.04)' : 'rgba(20,16,14,0.05)'; g.fillRect(x0 + x, y0 + y, 3, 1); }
    g.strokeStyle = '#9c8670'; g.lineWidth = 5; g.strokeRect(x0 + 8, y0 + 8, w - 16, h - 16);
    g.strokeStyle = '#c89b6e'; g.lineWidth = 2; g.strokeRect(x0 + 16, y0 + 16, w - 32, h - 32);
    go.fillStyle = 'rgb(255,242,0)'; go.fillRect(x0, y0, w, h); }
  // work-room deck safety border strip (subtle industrial amber & charcoal chevron)
  { const [x0, y0, w, h] = RK_REGIONS.hazardStrip;
    g.fillStyle = '#333638'; g.fillRect(x0, y0, w, h);
    g.fillStyle = '#b48a34'; g.fillRect(x0, y0 + 8, w, 14); g.fillRect(x0, y0 + h - 22, w, 14);
    g.fillStyle = '#252728';
    for (let x = -h; x < w + h; x += 28) { g.beginPath(); g.moveTo(x0 + x, y0 + 8); g.lineTo(x0 + x + 12, y0 + 8); g.lineTo(x0 + x + 2, y0 + 22); g.lineTo(x0 + x - 10, y0 + 22); g.fill();
      g.beginPath(); g.moveTo(x0 + x, y0 + h - 22); g.lineTo(x0 + x + 12, y0 + h - 22); g.lineTo(x0 + x + 2, y0 + h - 8); g.lineTo(x0 + x - 10, y0 + h - 8); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x0, y0 + 24, w, 2); g.fillRect(x0, y0 + h - 26, w, 2);
    go.fillStyle = 'rgb(255,155,40)'; go.fillRect(x0, y0, w, h); }
  // woven tufted upholstery (sofas, armchairs, theatre/lounge seating)
  { const [x0, y0, w, h] = RK_REGIONS.uphTex, r = mulberry(89);
    g.fillStyle = '#404856'; g.fillRect(x0, y0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.03})`; g.fillRect(x0, y0 + y, w, 1); }
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.04})`; g.fillRect(x0 + x, y0, 1, h); }
    for (let x = 32; x < w; x += 32) { g.fillStyle = 'rgba(15,18,24,0.28)'; g.fillRect(x0 + x, y0, 2, h); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x0 + x + 2, y0, 1, h); }
    go.fillStyle = 'rgb(255,228,0)'; go.fillRect(x0, y0, w, h); }

  const P = { a: '#E8A06A', b: '#D9B07E', c: '#B693C4', d: '#7E5C8E', e: '#F2C88F', t: '#F5E6CF', dim: '#9A8678', teal: '#79B8C2', ice: '#C4E4EC', ok: '#8DBF84' };
  const rkPill = (q, x, y, w, h, col) => { q.fillStyle = col; q.beginPath(); q.roundRect(x, y, w, h, h / 2); q.fill(); };
  const rkSeg = (q, x, y, w, h, f, col) => { const n = Math.max(5, Math.min(12, Math.floor(w / 9))), gap = 2, sw = (w - (n - 1) * gap) / n, lit = Math.round(n * f);
    for (let i = 0; i < n; i++) { q.fillStyle = i < lit ? col : '#181420'; q.fillRect(x + i * (sw + gap), y, sw, h); } };
  // (ckMark writes pixels directly, so a mark drawn inside a scaled slot is carried through the canvas's transform here)
  const rkMark = (q, x, y, w, h, kind, ph) => { if (q !== ge || typeof ckMark !== 'function') return; const t = q.getTransform(); ckMark(q, t.a * x + t.e, t.d * y + t.f, w * t.a, h * t.d, kind, ph); };
  // a screen's picture is laid out 512 wide and 192 tall (D), centred in a 512 x 288 (16:9) black field, and that field is
  // scaled into the screen's slot: the screens show it at its own shape instead of squeezed sideways
  const D = [0, 48, 512, 192];
  const rkInSlot = (k, draw) => { const [sx, sy, sw, sh] = RK_REGIONS[k];
    [g, ge].forEach((q) => { q.save(); q.beginPath(); q.rect(sx, sy, sw, sh); q.clip(); q.fillStyle = '#040407'; q.fillRect(sx, sy, sw, sh); q.translate(sx, sy); q.scale(sw / 512, sh / 288); draw(q); q.restore(); });
    go.fillStyle = 'rgb(255,65,0)'; go.fillRect(sx, sy, sw, sh); };
  const lcarsFrame = (q, x0, y0, w, h, title, code, cTop, cSide, seed) => {
    const r = mulberry(seed || 17);
    q.fillStyle = '#040407'; q.fillRect(x0, y0, w, h);
    q.fillStyle = cTop || P.a; q.beginPath(); q.moveTo(x0 + 8, y0 + 8); q.lineTo(x0 + 136, y0 + 8); q.lineTo(x0 + 136, y0 + 24); q.lineTo(x0 + 48, y0 + 24);
    q.quadraticCurveTo(x0 + 38, y0 + 24, x0 + 38, y0 + 34); q.lineTo(x0 + 38, y0 + 68); q.lineTo(x0 + 8, y0 + 68); q.lineTo(x0 + 8, y0 + 24); q.quadraticCurveTo(x0 + 8, y0 + 8, x0 + 24, y0 + 8); q.fill();
    q.fillStyle = P.b; q.fillRect(x0 + 140, y0 + 8, 56, 16);
    q.fillStyle = cSide || P.c; q.fillRect(x0 + 200, y0 + 8, Math.max(24, w - 336), 16);
    q.fillStyle = P.e; q.beginPath(); q.roundRect(x0 + w - 18, y0 + 8, 10, 16, [0, 7, 7, 0]); q.fill();
    q.fillStyle = cTop || P.a; q.font = `600 17px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'top'; q.fillText(title, x0 + w - 24, y0 + 6);
    // coded sidebar blocks
    [[P.b, 34], [P.d, 32], [cSide || P.c, Math.max(18, h - 146)]].reduce((yy, [col, bh], idx) => {
      q.fillStyle = col; q.fillRect(x0 + 8, yy, 30, bh - 3);
      q.fillStyle = '#000'; q.font = `700 9px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'bottom';
      q.fillText(String(10 + Math.floor(r() * 88)), x0 + 35, yy + bh - 5);
      if (idx === 0) { q.fillStyle = P.e; q.fillRect(x0 + 11, yy + 3, 10, 3); rkMark(q, x0 + 11, yy + 3, 10, 3, 'pulse', ((seed || 1) % 7) / 7); }
      return yy + bh; }, y0 + 71);
    // footer bar with sweeping diagnostic strip & code pill
    q.fillStyle = P.d; q.fillRect(x0 + 46, y0 + h - 18, w - 122, 10);
    q.fillStyle = cTop || P.a; q.fillRect(x0 + 48, y0 + h - 16, w - 126, 6);
    rkMark(q, x0 + 48, y0 + h - 16, w - 126, 6, 'sweep');
    q.fillStyle = P.b; q.beginPath(); q.roundRect(x0 + w - 72, y0 + h - 18, 64, 10, [0, 5, 5, 0]); q.fill();
    q.fillStyle = '#000'; q.font = `700 9px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'middle'; q.fillText(code || '47-A', x0 + w - 12, y0 + h - 12);
    q.textAlign = 'left'; q.textBaseline = 'top';
  };
  // 1. PERSONAL ACCESS (cabins, offices, library carrels, replicators)
  { const [x0, y0, w, h] = D; // (screen)
    const draw = (q) => { lcarsFrame(q, x0, y0, w, h, 'PERSONAL ACCESS', 'LC-01', P.a, P.c, 11);
      const rows = [['DUTY', 'BETA WATCH · 1600', P.a], ['COMMS', '3 UNREAD PACKETS', P.c], ['ALERT', 'CONDITION GREEN', P.ok], ['ATMO', '21.5 C · 41% RH', P.b], ['DECK', 'SAUCER · NOMINAL', P.e]];
      rows.forEach(([k, v, col], i) => { const y = y0 + 34 + i * 26;
        rkPill(q, x0 + 46, y, 56, 19, col);
        q.fillStyle = '#000'; q.font = `700 11px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'middle'; q.fillText(k, x0 + 97, y + 10);
        q.fillStyle = col === P.ok ? '#9EE095' : P.t; q.font = `600 13px ${DISP}`; q.textAlign = 'left'; q.fillText(v, x0 + 110, y + 10); });
      // right status card + mini waveform
      q.fillStyle = '#0b0910'; q.fillRect(x0 + 322, y0 + 34, 178, 128);
      rkPill(q, x0 + 330, y0 + 40, 86, 16, P.b);
      q.fillStyle = '#000'; q.font = `700 10px ${DISP}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('STARDATE 51428', x0 + 373, y0 + 49);
      q.fillStyle = P.ok; q.beginPath(); q.arc(x0 + 486, y0 + 48, 4.5, 0, 7); q.fill(); rkMark(q, x0 + 480, y0 + 42, 12, 12, 'blink', 0.2);
      q.fillStyle = P.e; q.font = `600 12px ${DISP}`; q.textAlign = 'left'; q.fillText('LOCAL TIME · 2214', x0 + 330, y0 + 70);
      q.fillStyle = P.dim; q.font = `600 11px ${DISP}`; q.fillText('QUARTERS LIGHTING: AUTO', x0 + 330, y0 + 88);
      rkSeg(q, x0 + 330, y0 + 102, 160, 8, 0.78, P.a);
      q.strokeStyle = P.c; q.lineWidth = 1.6; q.beginPath();
      for (let i = 0; i <= 32; i++) { const px = x0 + 330 + i * 5, py = y0 + 134 + Math.sin(i * 0.45) * 12 * Math.cos(i * 0.14); i ? q.lineTo(px, py) : q.moveTo(px, py); } q.stroke();
      q.textAlign = 'left'; q.textBaseline = 'top'; };
    rkInSlot('screen', draw); }
  // 2. SYSTEMS MONITOR + MINI MSD (machinery, DC, brig, engineering consoles)
  { const [x0, y0, w, h] = D; // (sys)
    const draw = (q) => { lcarsFrame(q, x0, y0, w, h, 'SYSTEMS · MSD', 'SY-04', P.c, P.a, 23);
      const r3 = mulberry(41), lab = [['EPS FLOW', 0.84, P.a], ['COOLANT', 0.62, P.teal], ['PRESSURE', 0.76, P.b], ['SIF LOAD', 0.91, P.c], ['WARP BUS', 0.88, P.e]];
      lab.forEach(([k, f, col], i) => { const y = y0 + 34 + i * 26;
        rkPill(q, x0 + 46, y, 66, 18, col);
        q.fillStyle = '#000'; q.font = `700 11px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'middle'; q.fillText(k, x0 + 107, y + 10);
        rkSeg(q, x0 + 118, y + 4, 134, 10, f, col);
        q.fillStyle = P.t; q.font = `600 12px ${DISP}`; q.textAlign = 'right'; q.fillText(Math.round(f * 100) + '%', x0 + 286, y + 10); });
      // right miniature Bastion-class USS Santa Fe (EV-0408) cutaway from shipSide / SHIPGEO
      q.fillStyle = '#08080e'; q.fillRect(x0 + 296, y0 + 34, 204, 128);
      q.strokeStyle = 'rgba(182,147,196,0.12)'; q.lineWidth = 1;
      for (let i = 1; i < 4; i++) { q.beginPath(); q.moveTo(x0 + 296, y0 + 34 + i * 32); q.lineTo(x0 + 500, y0 + 34 + i * 32); q.stroke(); }
      for (let i = 1; i < 5; i++) { q.beginPath(); q.moveTo(x0 + 296 + i * 41, y0 + 34); q.lineTo(x0 + 296 + i * 41, y0 + 162); q.stroke(); }
      q.fillStyle = P.e; q.font = `700 10px ${DISP}`; q.textAlign = 'left'; q.textBaseline = 'top'; q.fillText('USS SANTA FE · EV-0408', x0 + 304, y0 + 40);
      q.fillStyle = P.ok; q.beginPath(); q.arc(x0 + 488, y0 + 45, 4.2, 0, 7); q.fill(); rkMark(q, x0 + 482, y0 + 39, 12, 12, 'blink', 0.45);
      if (typeof shipSide === 'function' && typeof SHIPGEO !== 'undefined') {
        const sc = 0.91, X = (m) => x0 + 306 + m * sc, Y = (d) => y0 + 74 + (d + 7) * sc;
        const Sside = shipSide(X, Y);
        const pHull = new Path2D(Sside.hull), pSpine = new Path2D(Sside.spine), pArch = new Path2D(Sside.arch);
        const pTur = new Path2D(Sside.pod); pTur.addPath(new Path2D(Sside.launchers));
        const pSpar = new Path2D(Sside.spar), pNac = new Path2D(Sside.nacelle);
        const union = [pNac, pHull, pSpine, pArch, pTur];
        q.save();
        q.lineJoin = 'round'; q.strokeStyle = P.t; q.lineWidth = 2.2; union.forEach((p) => q.stroke(p));
        q.fillStyle = '#120d12'; union.forEach((p) => q.fill(p));
        const kc = { w: P.a, l: P.teal, s: P.c, x: P.b, e: P.e };
        const paintDecks = () => {
          q.fillStyle = '#1b141c'; q.fillRect(X(-2), Y(-8), 206 * sc, 52 * sc);
          SHIPGEO.rooms.forEach((rs, di) => {
            const ry0 = Y(di * 3.5) + 0.5, ry1 = Y((di + 1) * 3.5) - 0.4, mid = (ry0 + ry1) * 0.5;
            rs.forEach(([a, b, , st, kind, side]) => {
              const c0 = side === 'p' ? mid + 0.25 : ry0, c1 = side === 's' ? mid - 0.25 : ry1;
              q.fillStyle = st === 'w' ? P.a : (kc[kind] || P.c);
              q.globalAlpha = st === 'w' ? 0.92 : 0.62;
              q.fillRect(X(a) + 0.25, c0, Math.max(0.8, (b - a) * sc - 0.5), Math.max(0.8, c1 - c0));
            });
          });
          q.globalAlpha = 1;
          q.fillStyle = '#060508'; for (let d = 0; d <= 10; d++) q.fillRect(X(-2), Y(d * 3.5) - 0.4, 206 * sc, 0.8);
          q.fillStyle = P.t; q.fillRect(X(70.3), Y(0.4), 2.1 * sc, Y(21) - Y(0.4)); q.fillRect(X(125.4), Y(7), 2.2 * sc, Y(35) - Y(7));
          q.fillStyle = P.teal; q.fillRect(X(108), Y(8.2), 14 * sc, 9 * sc);
          q.fillStyle = P.e; q.fillRect(X(20), Y(19.2), 123 * sc, 0.7 * sc);
          q.fillStyle = P.teal; q.fillRect(X(144.2), Y(14.5), 3.6 * sc, Y(34.2) - Y(14.5));
        };
        [pHull, pSpine].forEach((p) => { q.save(); q.clip(p); paintDecks(); q.restore(); });
        q.save(); q.globalAlpha = 0.28; q.fillStyle = P.c; q.fill(pSpar); q.restore();
        q.save(); q.setLineDash([2.5, 2]); q.strokeStyle = P.teal; q.lineWidth = 0.85; q.stroke(pSpar); q.restore();
        q.save(); q.clip(pArch); q.fillStyle = P.c; q.fillRect(X(102), Y(-4), 34 * sc, 22 * sc); q.restore();
        q.save(); q.clip(pTur); const WP = SHIPGEO.wpod;
        q.fillStyle = P.teal; q.fillRect(X(WP.m[0]), Y(WP.d - WP.h), (WP.m[1] - WP.m[0]) * sc, 2 * WP.h * sc);
        q.fillStyle = P.b; SHIPGEO.launchers.forEach(([a, b, , d, , lh]) => q.fillRect(X(a), Y(d - lh), (b - a) * sc, 2 * lh * sc));
        q.restore();
        q.save(); q.clip(pNac); const N = SHIPGEO.nacelle;
        q.fillStyle = P.teal; q.fillRect(X(N.m0 - 2), Y(N.d - 4.5), 94 * sc, 9 * sc);
        q.fillStyle = P.c; q.fillRect(X(N.m0 - 2), Y(N.d + 1.4), 94 * sc, 3.2 * sc);
        q.fillStyle = P.e; for (let i = 0; i < 10; i++) q.fillRect(X(N.m0 + 11 + i * 7.2), Y(N.d - 2.2), 3.0 * sc, 3.2 * sc);
        q.fillStyle = P.a; q.fillRect(X(N.m0 - 2), Y(N.d - 4.5), 6.5 * sc, 9 * sc);
        q.restore();
        q.fillStyle = P.a; q.fillRect(X(196.4), Y(17), 3.0 * sc, Y(21) - Y(17));
        q.fillStyle = P.e; q.beginPath(); q.ellipse(X(9), Y(21.4), 4.2 * sc, 1.3 * sc, -0.25, 0, Math.PI * 2); q.fill();
        q.restore();
        rkMark(q, X(143.5), Y(14), 5.0 * sc, Y(34.5) - Y(14), 'pulse', 0.3);
        rkMark(q, X(N.m0 - 1), Y(N.d - 4), 8 * sc, 8 * sc, 'pulse', 0.7);
      }
      q.fillStyle = P.e; q.font = `600 10px ${DISP}`; q.textAlign = 'left'; q.textBaseline = 'top'; q.fillText('CORE OUTPUT: 98.4%', x0 + 304, y0 + 145);
      q.fillStyle = P.dim; q.textAlign = 'right'; q.fillText('BASTION CLASS', x0 + 494, y0 + 145); };
    rkInSlot('sys', draw); }
  // 3. SCIENCE / BIO-ANALYSIS (labs, fume hoods, aid station biobeds, hydroponics)
  { const [x0, y0, w, h] = D; // (labScr)
    const draw = (q) => { lcarsFrame(q, x0, y0, w, h, 'SPECTRAL · BIO LAB', 'SC-09', P.teal, P.c, 37);
      q.fillStyle = '#070b10'; q.fillRect(x0 + 46, y0 + 34, 286, 128);
      q.strokeStyle = 'rgba(121,184,194,0.2)'; q.lineWidth = 1;
      for (let gx = 1; gx < 6; gx++) { q.beginPath(); q.moveTo(x0 + 46 + gx * 48, y0 + 34); q.lineTo(x0 + 46 + gx * 48, y0 + 162); q.stroke(); }
      for (let gy = 1; gy < 4; gy++) { q.beginPath(); q.moveTo(x0 + 46, y0 + 34 + gy * 32); q.lineTo(x0 + 332, y0 + 34 + gy * 32); q.stroke(); }
      // dual waveforms (vital / spectral trace) + sweeping highlight
      q.strokeStyle = P.teal; q.lineWidth = 2.2; q.beginPath();
      for (let i = 0; i <= 70; i++) { const x = x0 + 48 + i * 4.02, y = y0 + 78 + Math.sin(i * 0.42) * 20 * Math.cos(i * 0.11); i ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke();
      q.strokeStyle = P.a; q.lineWidth = 1.8; q.beginPath();
      for (let i = 0; i <= 70; i++) { const x = x0 + 48 + i * 4.02, y = y0 + 130 + Math.sin(i * 0.25 + 1.1) * 14; i ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke();
      rkPill(q, x0 + 54, y0 + 40, 74, 15, P.ok);
      q.fillStyle = '#000'; q.font = `700 10px ${DISP}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('SAMPLE LOCK', x0 + 91, y0 + 48);
      rkMark(q, x0 + 54, y0 + 40, 74, 15, 'pulse', 0.2);
      // right-side molecular ring + spectral histogram
      q.fillStyle = '#080b10'; q.fillRect(x0 + 342, y0 + 34, 158, 128);
      q.strokeStyle = P.teal; q.lineWidth = 1.5; q.beginPath(); q.arc(x0 + 420, y0 + 76, 28, 0, Math.PI * 2); q.stroke();
      q.beginPath(); q.arc(x0 + 420, y0 + 76, 13, 0, Math.PI * 2); q.stroke();
      q.fillStyle = P.ice; q.beginPath(); q.arc(x0 + 442, y0 + 60, 4, 0, Math.PI * 2); q.arc(x0 + 398, y0 + 90, 4, 0, Math.PI * 2); q.fill();
      rkMark(q, x0 + 436, y0 + 54, 12, 12, 'blink', 0.6);
      for (let i = 0; i < 8; i++) { const bh = 12 + ((i * 19 + 7) % 28); q.fillStyle = i % 2 ? P.teal : P.b; q.fillRect(x0 + 350 + i * 18, y0 + 156 - bh, 12, bh); }
      q.textAlign = 'left'; q.textBaseline = 'top'; };
    rkInSlot('labScr', draw); }
  // 4. STELLAR CARTOGRAPHY / TACTICAL BRIEFING (cartography, ready room, torpedo, armory, security)
  { const [x0, y0, w, h] = D; // (chartScr)
    const draw = (q) => { lcarsFrame(q, x0, y0, w, h, 'SECTOR PLOT · TACTICAL', 'TC-08', P.b, P.a, 49);
      q.fillStyle = '#070e1a'; q.fillRect(x0 + 46, y0 + 34, 308, 128);
      q.strokeStyle = 'rgba(121,184,194,0.24)'; q.lineWidth = 1;
      for (let gx = 1; gx < 6; gx++) { q.beginPath(); q.moveTo(x0 + 46 + gx * 51, y0 + 34); q.lineTo(x0 + 46 + gx * 51, y0 + 162); q.stroke(); }
      for (let gy = 1; gy < 4; gy++) { q.beginPath(); q.moveTo(x0 + 46, y0 + 34 + gy * 32); q.lineTo(x0 + 354, y0 + 34 + gy * 32); q.stroke(); }
      // concentric range rings, scan wedge, plotted course arc & blinking contacts
      const cx = x0 + 200, cy = y0 + 98;
      q.fillStyle = 'rgba(232,160,106,0.16)'; q.beginPath(); q.moveTo(cx, cy); q.arc(cx, cy, 56, -0.95, -0.35); q.closePath(); q.fill();
      q.strokeStyle = 'rgba(232,160,106,0.48)'; [20, 40, 58].forEach((rr) => { q.beginPath(); q.arc(cx, cy, rr, 0, Math.PI * 2); q.stroke(); });
      q.strokeStyle = P.a; q.lineWidth = 2; q.beginPath(); q.moveTo(x0 + 62, y0 + 144); q.quadraticCurveTo(x0 + 190, y0 + 66, x0 + 338, y0 + 72); q.stroke();
      [[94, 120, P.ice, 0.1], [200, 98, P.a, 0.35], [272, 74, P.teal, 0.65], [316, 126, P.c, 0.85]].forEach(([sx, sy, col, ph]) => {
        q.fillStyle = col; q.beginPath(); q.arc(x0 + sx, y0 + sy, 4.2, 0, Math.PI * 2); q.fill(); rkMark(q, x0 + sx - 5, y0 + sy - 5, 10, 10, 'blink', ph); });
      // right tactical pills
      [['SECTOR', '004-DELTA', P.a], ['BEARING', '214 MARK 4', P.c], ['RANGE', '4.2 LY', P.b], ['THREAT', 'NONE', P.ok]].forEach(([k, v, col], i) => {
        const yy = y0 + 36 + i * 32; rkPill(q, x0 + 364, yy, 54, 16, col);
        q.fillStyle = '#000'; q.font = `700 10px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'middle'; q.fillText(k, x0 + 414, yy + 9);
        q.fillStyle = col === P.ok ? '#9EE095' : P.t; q.font = `600 12px ${DISP}`; q.textAlign = 'right'; q.fillText(v, x0 + 498, yy + 9);
        rkSeg(q, x0 + 364, yy + 19, 134, 5, 0.45 + i * 0.15, col); });
      q.textAlign = 'left'; q.textBaseline = 'top'; };
    rkInSlot('chartScr', draw); }
  // 5. CREW SERVICES / MENU BOARD (Exchange, Cafe, Bar, Arrivals)
  { const [x0, y0, w, h] = D; // (shopScr)
    const draw = (q) => { lcarsFrame(q, x0, y0, w, h, 'SHIP SERVICES', 'SV-02', P.b, P.a, 61);
      [['BREW', 'ESPRESSO · EARL GREY', P.a], ['GALLEY', 'HOT MEALS · PASTRIES', P.b], ['EXCH', 'UNIFORMS · SUPPLIES', P.c], ['PORT', 'ARRIVALS · CUSTOMS', P.ok]].forEach(([k, v, col], i) => {
        const y = y0 + 36 + i * 31; rkPill(q, x0 + 46, y, 54, 20, col);
        q.fillStyle = '#000'; q.font = `700 11px ${DISP}`; q.textAlign = 'right'; q.textBaseline = 'middle'; q.fillText(k, x0 + 95, y + 11);
        q.fillStyle = P.t; q.font = `600 13px ${DISP}`; q.textAlign = 'left'; q.fillText(v, x0 + 108, y + 11); });
      q.fillStyle = P.ok; q.beginPath(); q.arc(x0 + w - 18, y0 + 44, 4.5, 0, 7); q.fill(); rkMark(q, x0 + w - 24, y0 + 38, 12, 12, 'pulse', 0.35);
      q.textAlign = 'left'; q.textBaseline = 'top'; };
    rkInSlot('shopScr', draw); }
  // 6. CINEMA / RECREATION SCREEN (Theatre stage & Games Room big screen: sunlit ringed planet horizon)
  { const [x0, y0, w, h] = D; // (cinemaScr)
    const draw = (q) => {
      const sky = q.createLinearGradient(x0, y0, x0, y0 + h); sky.addColorStop(0, '#050816'); sky.addColorStop(0.55, '#15223e'); sky.addColorStop(0.84, '#6e473b'); sky.addColorStop(1, '#d8925a');
      q.fillStyle = sky; q.fillRect(x0, y0, w, h);
      const r4 = mulberry(109); for (let i = 0; i < 120; i++) { const b = 170 + Math.round(r4() * 85); q.fillStyle = `rgba(${b},${b},255,${0.32 + r4() * 0.65})`; q.fillRect(x0 + r4() * w, y0 + r4() * h * 0.65, 1.4, 1.4); }
      q.save(); q.beginPath(); q.rect(x0, y0, w, h); q.clip();
      const pg = q.createRadialGradient(x0 + w * 0.64, y0 + h * 0.40, 8, x0 + w * 0.56, y0 + h * 0.52, 62);
      pg.addColorStop(0, '#f0cca0'); pg.addColorStop(0.5, '#8c6452'); pg.addColorStop(1, '#161a2a');
      q.fillStyle = pg; q.beginPath(); q.arc(x0 + w * 0.56, y0 + h * 0.52, 54, 0, Math.PI * 2); q.fill();
      q.strokeStyle = 'rgba(236,200,158,0.6)'; q.lineWidth = 6; q.beginPath(); q.ellipse(x0 + w * 0.56, y0 + h * 0.54, 98, 18, -0.22, 0, Math.PI * 2); q.stroke();
      q.strokeStyle = 'rgba(180,196,225,0.35)'; q.lineWidth = 2; q.beginPath(); q.ellipse(x0 + w * 0.56, y0 + h * 0.54, 108, 21, -0.22, 0, Math.PI * 2); q.stroke();
      q.fillStyle = '#0a0d16'; q.beginPath(); q.ellipse(x0 + w * 0.5, y0 + h + 96, w * 0.72, 128, 0, 0, Math.PI * 2); q.fill();
      q.strokeStyle = 'rgba(244,186,124,0.72)'; q.lineWidth = 2.2; q.beginPath(); q.ellipse(x0 + w * 0.5, y0 + h + 96, w * 0.72, 128, 0, Math.PI * 1.15, Math.PI * 1.85); q.stroke();
      q.fillStyle = 'rgba(0,0,0,0.62)'; q.fillRect(x0, y0, w, 16); q.fillRect(x0, y0 + h - 18, w, 18);
      q.fillStyle = P.b; q.font = `600 11px ${DISP}`; q.textAlign = 'left'; q.textBaseline = 'top'; q.fillText('USS SANTA FE · RECREATION ARCHIVE · ACTIVE', x0 + 12, y0 + h - 14);
      q.fillStyle = P.ok; q.beginPath(); q.arc(x0 + w - 14, y0 + h - 9, 3.5, 0, 7); q.fill(); rkMark(q, x0 + w - 19, y0 + h - 14, 10, 10, 'pulse', 0.5);
      q.restore(); };
    rkInSlot('cinemaScr', draw); }
  // 7. STARS THROUGH CABIN & LOUNGE WINDOWS (deep cosmic dust band, spectral stars, bright hero halos & gentle twinkle)
  { const [x0, y0, w, h] = RK_REGIONS.stars, draw = (q, mark) => {
      q.save(); q.beginPath(); q.rect(x0, y0, w, h); q.clip();
      const bg = q.createLinearGradient(x0, y0, x0, y0 + h); bg.addColorStop(0, '#010207'); bg.addColorStop(1, '#040610');
      q.fillStyle = bg; q.fillRect(x0, y0, w, h);
      const r2 = mulberry(5), twk = [];
      // diagonal cosmic dust & subtle warm/indigo star clouds
      for (let i = 0; i < 8; i++) {
        const cx = x0 + (i / 7) * w + (r2() - 0.5) * 32, cy = y0 + h * (0.25 + 0.5 * (1 - i / 7)) + (r2() - 0.5) * 24;
        const rad = 36 + r2() * 58, gr = q.createRadialGradient(cx, cy, 0, cx, cy, rad);
        const col = i % 3 === 0 ? '68,94,158' : i % 3 === 1 ? '144,104,78' : '92,78,136';
        gr.addColorStop(0, `rgba(${col},0.13)`); gr.addColorStop(0.55, `rgba(${col},0.03)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = gr; q.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      // distant warm-core galaxy smudge
      q.save(); q.translate(x0 + w * 0.68, y0 + h * 0.36); q.rotate(-0.38); q.scale(2.2, 0.6);
      const gg = q.createRadialGradient(0, 0, 1, 0, 0, 18); gg.addColorStop(0, 'rgba(255,242,216,0.45)'); gg.addColorStop(0.4, 'rgba(176,198,238,0.16)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = gg; q.beginPath(); q.arc(0, 0, 18, 0, 7); q.fill(); q.restore();
      // 720 multi-magnitude stars with spectral tints
      for (let i = 0; i < 720; i++) {
        const sx = x0 + r2() * w, sy = y0 + r2() * h, b = Math.pow(r2(), 3.0), t = r2();
        const rgb = t < 0.2 ? '255,212,172' : t < 0.4 ? '184,210,255' : t < 0.52 ? '255,238,205' : '244,248,255';
        q.fillStyle = `rgba(${rgb},${(0.26 + b * 0.74).toFixed(2)})`;
        const s = 0.75 + b * 1.75; q.fillRect(sx, sy, s, s);
      }
      // 11 bright twinkling hero stars with halos & delicate spikes
      for (let i = 0; i < 11; i++) {
        const sx = x0 + 10 + r2() * (w - 20), sy = y0 + 10 + r2() * (h - 20), warm = r2() < 0.4, rad = 4 + r2() * 4.5;
        const gr = q.createRadialGradient(sx, sy, 0, sx, sy, rad);
        gr.addColorStop(0, 'rgba(255,255,255,0.98)'); gr.addColorStop(0.3, warm ? 'rgba(255,220,178,0.52)' : 'rgba(184,214,255,0.52)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = gr; q.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
        if (rad > 6.2) { q.strokeStyle = warm ? 'rgba(255,235,204,0.34)' : 'rgba(208,228,255,0.34)'; q.lineWidth = 0.7;
          q.beginPath(); q.moveTo(sx - rad * 1.3, sy); q.lineTo(sx + rad * 1.3, sy); q.moveTo(sx, sy - rad * 1.3); q.lineTo(sx, sy + rad * 1.3); q.stroke(); }
        twk.push([sx, sy, rad]);
      }
      q.restore();
      if (mark) twk.forEach(([sx, sy, rad], i) => rkMark(q, sx - rad, sy - rad, rad * 2, rad * 2, 'pulse', (i * 0.41) % 1)); };
    draw(g, false); draw(ge, true); go.fillStyle = 'rgb(255,255,0)'; go.fillRect(x0, y0, w, h); }
  Object.entries(RK_REGIONS).forEach(([k, [x, y, w, h]]) => { RK.RG[k] = [(x + 3) / N, 1 - (y + h - 3) / N, (x + w - 3) / N, 1 - (y + 3) / N]; }); // [u0, v0, u1, v1]
  return { c, o, e };
}

// ---------- materials ----------
// The rooms' wall images: 1.2 m wide (192 px), the room's full height; a lit line under the ceiling takes the alert
// colour (ROOM_WALL_MATS, ui.js) like every other room's walls.
function rkWallCanvas(kind, H) {
  const Wd = 192, Hp = Math.round(H * 160), Y = (m) => Hp - m * 160, c = cnv(Wd, Hp), g = c.getContext('2d'), e = cnv(Wd, Hp), ge = e.getContext('2d'), r = mulberry(kind === 'wet' ? 13 : kind === 'hosp' ? 19 : kind === 'sci' ? 23 : 7);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, Wd, Hp);
  if (kind === 'live') {
    g.fillStyle = '#dad1c1'; g.fillRect(0, 0, Wd, Hp);
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,240,0.05)' : 'rgba(60,50,40,0.05)'; g.fillRect(r() * Wd, r() * Hp, 1.3, 1.3); } // the fabric's tooth
    // upper panels 0.6 m wide, a reveal at 2.0 m
    g.fillStyle = 'rgba(70,60,50,0.42)'; [0, 96].forEach((x) => g.fillRect(x, Y(2.5), 2, Y(0.92) - Y(2.5))); g.fillRect(0, Y(2.0), Wd, 2);
    g.fillStyle = 'rgba(255,255,255,0.35)'; [0, 96].forEach((x) => g.fillRect(x + 2, Y(2.5), 1, Y(0.92) - Y(2.5))); g.fillRect(0, Y(2.0) + 2, Wd, 1);
    // wainscot: warm taupe with fine vertical grooves
    g.fillStyle = '#756d65'; g.fillRect(0, Y(0.86), Wd, Y(0.12) - Y(0.86));
    for (let x = 0; x < Wd; x += 24) { g.fillStyle = 'rgba(30,26,22,0.35)'; g.fillRect(x, Y(0.86), 2, Y(0.12) - Y(0.86)); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 2, Y(0.86), 1, Y(0.12) - Y(0.86)); }
    g.fillStyle = '#3c3630'; g.fillRect(0, Y(0.92), Wd, Y(0.86) - Y(0.92)); g.fillStyle = 'rgba(232,188,136,0.42)'; g.fillRect(0, Y(0.91), Wd, 2); // warm chair rail accent
    g.fillStyle = '#242220'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12)); // kick
  } else if (kind === 'hosp') {
    // hospitality & culture (lounges, bars, cafes, library, chapel, theatre, music, games, arrivals): warm alabaster upper
    // acoustic panels over rich slatted walnut wainscot and a bronze-peach dado trim
    g.fillStyle = '#d8cdba'; g.fillRect(0, 0, Wd, Hp);
    for (let i = 0; i < 8000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,248,236,0.05)' : 'rgba(65,48,32,0.05)'; g.fillRect(r() * Wd, r() * Hp, 1.3, 1.3); }
    [0, 96].forEach((x) => { g.fillStyle = 'rgba(72,54,38,0.38)'; g.fillRect(x, Y(2.5), 2, Y(0.96) - Y(2.5)); g.fillStyle = 'rgba(255,248,238,0.32)'; g.fillRect(x + 2, Y(2.5), 1, Y(0.96) - Y(2.5)); });
    g.fillStyle = 'rgba(72,54,38,0.35)'; g.fillRect(0, Y(2.08), Wd, 2); g.fillStyle = 'rgba(255,248,238,0.28)'; g.fillRect(0, Y(2.08) + 2, Wd, 1);
    // walnut slatted wainscot
    g.fillStyle = '#533928'; g.fillRect(0, Y(0.9), Wd, Y(0.12) - Y(0.9));
    for (let x = 0; x < Wd; x += 16) { const v = Math.round((r() - 0.5) * 14); g.fillStyle = `rgb(${84 + v},${57 + Math.round(v * 0.7)},${40 + Math.round(v * 0.5)})`; g.fillRect(x + 2, Y(0.9), 13, Y(0.12) - Y(0.9));
      g.fillStyle = 'rgba(18,10,5,0.48)'; g.fillRect(x, Y(0.9), 2, Y(0.12) - Y(0.9)); g.fillStyle = 'rgba(220,175,130,0.14)'; g.fillRect(x + 2, Y(0.9), 1, Y(0.12) - Y(0.9)); }
    g.fillStyle = '#33241a'; g.fillRect(0, Y(0.97), Wd, Y(0.9) - Y(0.97)); g.fillStyle = '#b48a5a'; g.fillRect(0, Y(0.955), Wd, 3); // bronze rail
    g.fillStyle = '#231d19'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12));
  } else if (kind === 'sci') {
    // science, cartography, medical aid & hydroponics: calm cool pearl-sage upper panels (no glare) over slate-teal wainscot
    g.fillStyle = '#cfd7d6'; g.fillRect(0, 0, Wd, Hp);
    for (let i = 0; i < 7000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(35,50,55,0.045)'; g.fillRect(r() * Wd, r() * Hp, 1.2, 1.2); }
    [0, 96].forEach((x) => { g.fillStyle = 'rgba(42,58,64,0.4)'; g.fillRect(x, Y(2.5), 2, Y(1.02) - Y(2.5)); g.fillStyle = 'rgba(255,255,255,0.38)'; g.fillRect(x + 2, Y(2.5), 1, Y(1.02) - Y(2.5)); });
    g.fillStyle = 'rgba(42,58,64,0.35)'; g.fillRect(0, Y(1.92), Wd, 2); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, Y(1.92) + 2, Wd, 1);
    g.fillStyle = '#52636b'; g.fillRect(0, Y(0.96), Wd, Y(0.12) - Y(0.96));
    for (let x = 0; x < Wd; x += 48) { g.fillStyle = 'rgba(20,30,36,0.4)'; g.fillRect(x, Y(0.96), 2, Y(0.12) - Y(0.96)); g.fillStyle = 'rgba(220,245,250,0.12)'; g.fillRect(x + 2, Y(0.96), 1, Y(0.12) - Y(0.96)); }
    g.fillStyle = '#36434a'; g.fillRect(0, Y(1.03), Wd, Y(0.96) - Y(1.03)); g.fillStyle = '#86b4be'; g.fillRect(0, Y(1.01), Wd, 2); // teal anodized rail
    g.fillStyle = '#252c30'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12));
  } else if (kind === 'work') {
    // the working spaces (stores, machinery, damage control, refuse): pale grey service panels 0.6 m wide over a gunmetal
    // lower band, fastener heads at the corners, a grey kick (the bright workhorse, but plainer than the cabins)
    g.fillStyle = '#c4c2bc'; g.fillRect(0, 0, Wd, Hp);
    for (let i = 0; i < 7000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(40,40,40,0.05)'; g.fillRect(r() * Wd, r() * Hp, 1.2, 1.2); }
    [0, 96].forEach((x, k) => { const v = k ? -6 : 4; g.fillStyle = `rgb(${196 + v},${194 + v},${188 + v})`; g.fillRect(x + 3, Y(2.45), 90, Y(1.12) - Y(2.45));
      g.fillStyle = 'rgba(40,40,40,0.45)'; g.fillRect(x, Y(2.5), 3, Y(1.05) - Y(2.5)); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x + 3, Y(2.5), 1, Y(1.05) - Y(2.5));
      [[x + 10, Y(2.38)], [x + 84, Y(2.38)], [x + 10, Y(1.2)], [x + 84, Y(1.2)]].forEach(([fx, fy]) => { g.fillStyle = '#7d7b76'; g.fillRect(fx - 2, fy - 2, 4, 4); }); });
    g.fillStyle = 'rgba(40,40,40,0.5)'; g.fillRect(0, Y(1.8), Wd, 2); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, Y(1.8) + 2, Wd, 1);
    g.fillStyle = '#4b4d4f'; g.fillRect(0, Y(1.05), Wd, Y(0.12) - Y(1.05));
    for (let x = 0; x < Wd; x += 96) { g.fillStyle = 'rgba(20,20,20,0.5)'; g.fillRect(x, Y(1.05), 2, Y(0.12) - Y(1.05)); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 2, Y(1.05), 1, Y(0.12) - Y(1.05)); }
    for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * Wd, Y(1.05) + r() * (Y(0.12) - Y(1.05)), 1.2, 1.2); }
    g.fillStyle = '#2f3032'; g.fillRect(0, Y(1.1), Wd, Y(1.05) - Y(1.1)); g.fillStyle = 'rgba(201,154,46,0.45)'; g.fillRect(0, Y(1.08), Wd, 2); // subtle industrial stripe
    g.fillStyle = '#262728'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12));
  } else {
    // wet rooms: large porcelain panels, 0.6 m square, calm spa-stone tones (toned down to avoid pure-white glare)
    g.fillStyle = '#d8d7d1'; g.fillRect(0, 0, Wd, Hp);
    for (let ty = 0; ty < 5; ty++) for (let tx = 0; tx < 2; tx++) { const y1 = Y(0.12 + ty * 0.6), y0 = Y(0.12 + (ty + 1) * 0.6), low = ty < 2;
      const v = Math.round((r() - 0.5) * 6); g.fillStyle = low ? `rgb(${182 + v},${180 + v},${176 + v})` : `rgb(${216 + v},${215 + v},${210 + v})`; g.fillRect(tx * 96, y0, 96, y1 - y0);
      for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)'; g.fillRect(tx * 96 + r() * 96, y0 + r() * (y1 - y0), 1.2, 1.2); }
      g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(tx * 96 + 6, y0 + 4, 40, (y1 - y0) * 0.5); } // a soft sheen
    g.fillStyle = '#97948d'; for (let x = 0; x < Wd; x += 96) g.fillRect(x, 0, 2, Y(0.12)); for (let k = 0; k <= 5; k++) g.fillRect(0, Y(0.12 + k * 0.6) - 1, Wd, 2); // grout
    g.fillStyle = 'rgba(255,255,255,0.45)'; for (let x = 0; x < Wd; x += 96) g.fillRect(x + 2, 0, 1, Y(0.12)); for (let k = 0; k <= 5; k++) g.fillRect(0, Y(0.12 + k * 0.6) + 1, Wd, 1);
    g.fillStyle = '#848685'; g.fillRect(0, Y(1.24), Wd, Y(1.2) - Y(1.24)); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(0, Y(1.24), Wd, 1); // steel line
    g.fillStyle = '#2a2928'; g.fillRect(0, Y(0.12), Wd, Hp - Y(0.12));
  }
  // all: a shade under the ceiling, the lit line, a dark soffit; a little darkening into the floor and ceiling corners
  g.fillStyle = kind === 'hosp' ? '#3d3026' : kind === 'sci' ? '#36434a' : '#4a453f';
  g.fillRect(0, Y(H), Wd, Y(H - 0.1) - Y(H));
  g.fillStyle = kind === 'hosp' ? '#e8cfa6' : kind === 'sci' ? '#d4e8ec' : '#d9cdb8';
  g.fillRect(0, Y(H - 0.1), Wd, 5); ge.fillStyle = '#fff'; ge.fillRect(0, Y(H - 0.1), Wd, 5);
  { const gr = g.createLinearGradient(0, Y(H - 0.1) + 5, 0, Y(H - 0.45)); gr.addColorStop(0, 'rgba(30,24,18,0.28)'); gr.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = gr; g.fillRect(0, Y(H - 0.1) + 5, Wd, Y(H - 0.45) - Y(H - 0.1) - 5); }
  { const gr = g.createLinearGradient(0, Y(0.12), 0, Y(0.4)); gr.addColorStop(0, 'rgba(20,16,12,0.25)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = gr; g.fillRect(0, Y(0.4), Wd, Y(0.12) - Y(0.4)); }
  return [c, e];
}
function rkMats() {
  if (RK.M) return RK.M;
  const A = rkAtlasPaint(), map = tex(A.c), orm = tex(A.o, false), em = tex(A.e);
  const fit = new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 1, metalness: 1, envMapIntensity: 0.6 });
  fit.name = 'room kit';
  // zero-VRAM tactile micro-grain + live screen/star animation (CK_T) + close-up LCD pixel grid strictly on room LCARS screens
  if (typeof patchMat === 'function') patchMat(fit, 'rkMicro', {
    world: true,
    uniforms: { uCkT: typeof CK_T !== 'undefined' ? CK_T : { value: 0 } },
    decl: `uniform float uCkT;
float rkHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rkNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(rkHash(i),rkHash(i+vec2(1.0,0.0)),f.x),mix(rkHash(i+vec2(0.0,1.0)),rkHash(i+vec2(1.0,1.0)),f.x),f.y);}
float rkTriN(vec3 p,vec3 n){vec3 w=abs(n);w/=max(0.001,w.x+w.y+w.z);return rkNoise(p.zy)*w.x+rkNoise(p.xz)*w.y+rkNoise(p.xy)*w.z;}
`,
    at: {
      map_fragment: `float rkMask = 1.0, rkKf = 1.0; vec3 rkPix = vec3(1.0);
#ifdef USE_EMISSIVEMAP
vec4 rkEm4 = texture2D(emissiveMap, vMapUv);
rkMask = 1.0 - smoothstep(0.02, 0.08, max(rkEm4.r, max(rkEm4.g, rkEm4.b)));
float rkA = rkEm4.a * 255.0;
if (rkA < 253.5) {
  if (rkA >= 229.5) rkKf = 0.28 + 0.72 * step(0.38, fract(uCkT * 0.55 + (rkA - 230.0) / 24.0));
  else if (rkA >= 204.5) rkKf = 0.66 + 0.34 * sin(uCkT * 1.85 + (rkA - 205.0) / 24.0 * 6.2832);
  else if (rkA >= 159.5) { float rkx = (rkA - 160.0) / 44.0, rkp = fract(uCkT * 0.22) * 1.4 - 0.2; rkKf = 0.72 + 0.9 * exp(-pow((rkx - rkp) * 7.5, 2.0)); }
}
if (vMapUv.y > 0.25 && vMapUv.y < 0.625) { // (the six screens' slots)
  vec2 rtp = vMapUv * vec2(textureSize(emissiveMap, 0)); vec2 rfw = fwidth(rtp);
  float rfade = 1.0 - smoothstep(0.16, 0.52, max(rfw.x, rfw.y));
  if (rfade > 0.01) {
    vec2 rf2 = fract(rtp);
    float rcell = smoothstep(0.0, 0.16, rf2.x) * smoothstep(1.0, 0.84, rf2.x) * smoothstep(0.0, 0.2, rf2.y) * smoothstep(1.0, 0.8, rf2.y);
    vec3 rsub = vec3(step(rf2.x, 0.333), step(0.333, rf2.x) * step(rf2.x, 0.667), step(0.667, rf2.x));
    rkPix = mix(vec3(1.0), (0.38 + 0.84 * rcell) * mix(vec3(1.0), 0.55 + 1.35 * rsub, 0.32), rfade * 0.68);
  }
}
#endif
float rkGrain = ((rkTriN(vWP * 16.0, vWN) - 0.5) * 0.06 + (rkTriN(vWP * 58.0, vWN) - 0.5) * 0.032) * rkMask;
diffuseColor.rgb *= (1.0 + rkGrain) * rkKf * rkPix;`,
      roughnessmap_fragment: 'roughnessFactor = clamp(roughnessFactor + rkGrain * 1.35, 0.06, 1.0);',
      emissivemap_fragment: 'totalEmissiveRadiance *= rkKf * rkPix;',
    },
  });
  const H = STD.room.h, wall = (kind) => { const [c, e] = rkWallCanvas(kind, H), m = tex(c), me = tex(e); m.wrapS = me.wrapS = THREE.RepeatWrapping; const nm = normalTex(c, kind === 'wet' ? 1.4 : kind === 'work' ? 1.8 : 2.1); nm.wrapS = THREE.RepeatWrapping;
    const M = new THREE.MeshStandardMaterial({ map: m, emissiveMap: me, emissive: new THREE.Color(ALERTS.green.slot), emissiveIntensity: kind === 'hosp' ? 0.72 : 0.65, normalMap: nm, roughness: kind === 'wet' ? 0.34 : kind === 'work' ? 0.6 : kind === 'sci' ? 0.55 : 0.88, metalness: kind === 'work' ? 0.15 : kind === 'sci' ? 0.08 : 0.02, envMapIntensity: kind === 'wet' ? 0.65 : kind === 'work' || kind === 'sci' ? 0.45 : 0.32 });
    M.name = 'room walls ' + kind; ROOM_WALL_MATS.push(M); return M; };
  // the wet rooms' floor: 30 cm slate-grey tiles (the image is 1.2 m square)
  const fc = cnv(192, 192), fg = fc.getContext('2d'), r = mulberry(3);
  fg.fillStyle = '#34322f'; fg.fillRect(0, 0, 192, 192);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = Math.round((r() - 0.5) * 10); fg.fillStyle = `rgb(${88 + v},${85 + v},${80 + v})`; fg.fillRect(i * 48 + 1, j * 48 + 1, 46, 46);
    for (let k = 0; k < 120; k++) { fg.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; fg.fillRect(i * 48 + 1 + r() * 46, j * 48 + 1 + r() * 46, 1.3, 1.3); } }
  const ft = tex(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; const fn = normalTex(fc, 1.6); fn.wrapS = fn.wrapT = THREE.RepeatWrapping;
  const wetFloor = new THREE.MeshStandardMaterial({ map: ft, normalMap: fn, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.6 }); wetFloor.name = 'room floor wet';
  const sciFloor = wetFloor.clone(); sciFloor.color.setHex(0xd4e2e0); sciFloor.roughness = 0.42; sciFloor.name = 'room floor sci'; // zero extra textures
  // the working spaces' floor: 0.6 m deck plates, mid grey, seams and corner fasteners (the image is 1.2 m square)
  const pc = cnv(192, 192), pg = pc.getContext('2d'), r2 = mulberry(9);
  pg.fillStyle = '#4a4b4c'; pg.fillRect(0, 0, 192, 192);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = Math.round((r2() - 0.5) * 8), x0 = i * 96 + 1, y0 = j * 96 + 1; pg.fillStyle = `rgb(${132 + v},${134 + v},${135 + v})`; pg.fillRect(x0, y0, 94, 94);
    for (let k = 0; k < 600; k++) { pg.fillStyle = r2() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; pg.fillRect(x0 + r2() * 94, y0 + r2() * 94, 1.4, 1.4); }
    for (let k = 0; k < 10; k++) { pg.fillStyle = 'rgba(0,0,0,0.04)'; pg.fillRect(x0 + r2() * 80, y0 + r2() * 94, 10 + r2() * 30, 1); } // fine scuffs
    pg.fillStyle = 'rgba(255,255,255,0.18)'; pg.fillRect(x0, y0, 94, 1); pg.fillRect(x0, y0, 1, 94);
    [[6, 6], [88, 6], [6, 88], [88, 88]].forEach(([fx, fy]) => { pg.fillStyle = '#6c6e70'; pg.fillRect(x0 + fx - 2, y0 + fy - 2, 4, 4); pg.fillStyle = 'rgba(255,255,255,0.3)'; pg.fillRect(x0 + fx - 2, y0 + fy - 2, 2, 1); }); }
  const pt = tex(pc); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; const pn = normalTex(pc, 1.4); pn.wrapS = pn.wrapT = THREE.RepeatWrapping;
  const plate = new THREE.MeshStandardMaterial({ map: pt, normalMap: pn, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.6 }); plate.name = 'room floor plate';
  RK.A = { c: A.c, e: A.e, map, em }; if (state.alert === 'red') rkAlertScreens(true); // (red alert on the rooms' screens, below)
  // (shaped light, below: every lit room material carries the light worked out for its room in its vertex colours; the
  // carpet and the ceiling are shared with other decks, so the rooms get copies of their own)
  const vc = (m) => { const c = copyPatches(m, m.clone()); c._patches = c._patches.filter((q) => !q.key.startsWith('bk-')); if (c._patches.length) installPatches(c); c.userData = {}; c.name = (m.name || 'room') + ' vc'; return c; };
  const carpet = vc(MAT.roomCarpet), hospCarpet = vc(MAT.roomCarpet), ceil = vc(MAT.ceiling);
  carpet.name = 'room carpet'; hospCarpet.name = 'room carpet hosp'; hospCarpet.color.setHex(0xd6c7bc); ceil.name = 'room ceiling';
  RK.M = { fit, live: wall('live'), hosp: wall('hosp'), sci: wall('sci'), wet: wall('wet'), work: wall('work'), wetFloor, sciFloor, plate, carpet, hospCarpet, ceil, glass: GLASS };
  ['fit', 'live', 'hosp', 'sci', 'wet', 'work', 'wetFloor', 'sciFloor', 'plate', 'carpet', 'hospCarpet', 'ceil'].forEach((k) => { RK.M[k].vertexColors = true; });
  return RK.M;
}

// ---------- pieces: parts in the piece's own frame (x across, y up, z out from the wall: the back is at -z) ----------
// P(geo, swatch or { rg, proj } or { mat }, x, y, z, { rx, ry, rz })
const RKP = (geo, sw, x, y, z, rot) => ({ geo, sw, x: x || 0, y: y || 0, z: z || 0, rot: rot || null });
function rkPiece(key, make) {
  if (RK.pieces.has(key)) return RK.pieces.get(key);
  rkMats(); const by = new Map(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), bb = new THREE.Box3();
  make().forEach((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone(); if (!g.attributes.normal) g.computeVertexNormals();
    e.set(p.rot ? p.rot.rx || 0 : 0, p.rot ? p.rot.ry || 0 : 0, p.rot ? p.rot.rz || 0 : 0); m4.makeRotationFromEuler(e).setPosition(p.x, p.y, p.z); g.applyMatrix4(m4);
    const mat = typeof p.sw === 'object' && p.sw.mat ? p.sw.mat : 'fit';
    if (!by.has(mat)) by.set(mat, { p: [], n: [], u: [] }); const B = by.get(mat), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    let uvf;
    if (typeof p.sw === 'string') { const s = RK.SW[p.sw] || RK.SW.cab; uvf = () => s; }
    else if (p.sw && p.sw.rg) { const R = RK.RG[p.sw.rg]; if (p.sw.proj === 'uv') uvf = (i) => [R[0] + (R[2] - R[0]) * U.getX(i), R[1] + (R[3] - R[1]) * U.getY(i)];
      else { g.computeBoundingBox(); bb.copy(g.boundingBox); const ax = p.sw.proj === 'xy' ? ['x', 'y'] : ['x', 'z'], lo = [bb.min[ax[0]], bb.min[ax[1]]], sz = [Math.max(1e-3, bb.max[ax[0]] - lo[0]), Math.max(1e-3, bb.max[ax[1]] - lo[1])];
        uvf = (i) => { const a = (ax[0] === 'x' ? P.getX(i) : P.getY(i)) - lo[0], b = (ax[1] === 'z' ? P.getZ(i) : P.getY(i)) - lo[1]; return [R[0] + (R[2] - R[0]) * a / sz[0], R[1] + (R[3] - R[1]) * b / sz[1]]; }; } }
    else { const s = RK.SW.cab; uvf = () => s; }
    for (let i = 0; i < P.count; i++) { B.p.push(P.getX(i), P.getY(i), P.getZ(i)); B.n.push(N.getX(i), N.getY(i), N.getZ(i)); const uv = uvf(i); B.u.push(uv[0], uv[1]); }
  });
  const piece = new Map(); by.forEach((B, mat) => piece.set(mat, { p: new Float32Array(B.p), n: new Float32Array(B.n), u: new Float32Array(B.u) }));
  RK.pieces.set(key, piece); return piece;
}
// a room's buffers: Map(material key -> { p, n, u }); 'fit' is the shared furniture material
const rkBuf = (B, mat) => { if (!B.has(mat)) B.set(mat, { p: [], n: [], u: [] }); return B.get(mat); };
function rkPlace(B, piece, x, y, z, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  piece.forEach((A, mat) => { const D = rkBuf(B, mat), P = A.p, N = A.n, U = A.u;
    for (let i = 0; i < P.length; i += 3) { const px = P[i], pz = P[i + 2], nx = N[i], nz = N[i + 2];
      D.p.push(c * px + s * pz + x, P[i + 1] + y, -s * px + c * pz + z); D.n.push(c * nx + s * nz, N[i + 1], -s * nx + c * nz); }
    for (let i = 0; i < U.length; i++) D.u.push(U[i]); });
}
// a flat quad A-B (world x, z) from y0 to y1 facing n, uv for the room's wall images (u in 1.2 m, v over the height)
function rkQuad(B, mat, A, Bp, y0, y1, n, uo, H, R) {
  const L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L < 1e-4 || y1 - y0 < 1e-4) return;
  const D = rkBuf(B, mat), a0 = [A[0], y0, A[1]], b0 = [Bp[0], y0, Bp[1]], b1 = [Bp[0], y1, Bp[1]], a1 = [A[0], y1, A[1]];
  const ua = R ? [R[0], R[1]] : [uo / 1.2, y0 / H], ub = R ? [R[2], R[1]] : [(uo + L) / 1.2, y0 / H], ub1 = R ? [R[2], R[3]] : [(uo + L) / 1.2, y1 / H], ua1 = R ? [R[0], R[3]] : [uo / 1.2, y1 / H];
  // winding so the face looks along n: (b0 - a0) x (a1 - a0) points along n when n = (dz, -dx)-ish; test and flip
  const cx = (b0[1] - a0[1]) * (a1[2] - a0[2]) - (b0[2] - a0[2]) * (a1[1] - a0[1]), cz = (b0[0] - a0[0]) * (a1[1] - a0[1]) - (b0[1] - a0[1]) * (a1[0] - a0[0]);
  const flip = cx * n[0] + cz * n[1] < 0, T = flip ? [[a0, ua], [a1, ua1], [b1, ub1], [a0, ua], [b1, ub1], [b0, ub]] : [[a0, ua], [b0, ub], [b1, ub1], [a0, ua], [b1, ub1], [a1, ua1]];
  T.forEach(([v, uv]) => { D.p.push(v[0], v[1], v[2]); D.n.push(n[0], 0, n[1]); D.u.push(uv[0], uv[1]); });
}
// an axis-aligned box of the shared image's swatch, turned by ry, at world (x, y, z)
function rkBox(B, sw, x, y, z, w, h, d, ry) { rkPlace(B, rkPiece('box:' + sw + ':' + [w, h, d].map((v) => v.toFixed(3)).join(','), () => [RKP(BOX(w, h, d), sw)]), x, y, z, ry || 0); }

// ---------- the pieces ----------
function rkBedParts(w, d, y0, head) {
  const L = [], my = y0 || 0, hb = head ? 0.07 : 0;
  if (!y0) L.push(RKP(BOX(w - 0.12, 0.1, d - 0.12), 'gunDark', 0, 0.05, 0.02));
  L.push(RKP(RBOX(w, y0 ? 0.12 : 0.26, d - hb, 0.02), y0 ? 'gun' : 'cab', 0, y0 ? my - 0.06 : 0.23, hb / 2));
  if (!y0) L.push(RKP(BOX(w + 0.004, 0.012, d - hb + 0.004), 'gunDark', 0, 0.355, hb / 2)); // the line where the mattress sits in
  const top = y0 ? my : 0.36, ml = d - hb - 0.06;
  L.push(RKP(RBOX(w - 0.06, 0.17, ml, 0.05), 'sheet', 0, top + 0.085, hb / 2));
  const bl = ml * 0.64; L.push(RKP(RBOX(w - 0.02, 0.05, bl, 0.02), { rg: 'fabric', proj: 'xz' }, 0, top + 0.17, d / 2 - 0.03 - bl / 2));
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.012, 0.15, bl), 'navy', sx * (w / 2 - 0.004), top + 0.1, d / 2 - 0.03 - bl / 2))); // the blanket's sides, tucked in
  L.push(RKP(RBOX(w - 0.02, 0.065, 0.2, 0.025), 'sheet', 0, top + 0.18, d / 2 - 0.03 - bl - 0.08)); // the turned-down sheet
  L.push(RKP(RBOX(w - 0.26, 0.1, 0.38, 0.05), 'pillow', 0, top + 0.215, -d / 2 + hb + 0.27));
  return L;
}
function rkBed(w, d) {
  return rkPiece(`bed:${w.toFixed(2)}:${d.toFixed(2)}`, () => rkBedParts(w, d, 0, true).concat([
    RKP(RBOX(w + 0.04, 0.95, 0.07, 0.02), 'uph', 0, 0.575, -d / 2 + 0.035), // padded headboard
    RKP(BOX(w + 0.04, 0.02, 0.071), 'uphDark', 0, 0.36, -d / 2 + 0.035),
    RKP(RBOX(w + 0.08, 0.04, 0.17, 0.01), 'cab', 0, 1.07, -d / 2 + 0.085), // its shelf, a reading light under the lip
    RKP(BOX(w - 0.1, 0.01, 0.03), 'glow', 0, 1.046, -d / 2 + 0.15)]));
}
function rkBunk(w, d) {
  return rkPiece(`bunk:${w.toFixed(2)}:${d.toFixed(2)}`, () => {
    const L = rkBedParts(w, d, 0, true).concat(rkBedParts(w, d, 1.42, true)), px = w / 2 - 0.03, pz = d / 2 - 0.03;
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => L.push(RKP(CYL(0.025, 0.025, 1.95, 10), 'steel', sx * px, 0.975, sz * pz))));
    L.push(RKP(RBOX(w, 0.5, 0.05, 0.015), 'uph', 0, 0.62, -d / 2 + 0.025), RKP(RBOX(w, 0.32, 0.05, 0.015), 'uph', 0, 1.66, -d / 2 + 0.025));
    [-1, 1].forEach((sx) => { L.push(RKP(BOX(0.03, 0.03, d * 0.62), 'steel', sx * (w / 2 - 0.02), 1.76, -d / 2 + d * 0.31 + 0.05)); L.push(RKP(BOX(0.03, 0.22, 0.03), 'steel', sx * (w / 2 - 0.02), 1.66, -d / 2 + d * 0.62 + 0.05)); });
    [-1, 1].forEach((sx) => L.push(RKP(BOX(0.035, 1.5, 0.035), 'steel', sx * 0.18, 0.75, pz))); // the ladder at the foot
    [0.42, 0.72, 1.02, 1.3].forEach((y) => L.push(RKP(BOX(0.36, 0.025, 0.03), 'steel', 0, y, pz)));
    L.push(RKP(BOX(w - 0.2, 0.01, 0.03), 'glow', 0, 1.235, -d / 2 + 0.3)); // a reading light under the top bunk
    return L; });
}
function rkDesk(w, d) {
  return rkPiece(`desk:${w.toFixed(2)}:${d.toFixed(2)}`, () => {
    const L = [RKP(RBOX(w, 0.04, d - 0.02, 0.012), { rg: 'wood', proj: 'xz' }, 0, 0.745, 0), RKP(RBOX(0.42, 0.72, d - 0.08, 0.01), 'cab', w / 2 - 0.23, 0.36, -0.01),
      RKP(RBOX(0.04, 0.72, d - 0.08, 0.01), 'gun', -w / 2 + 0.04, 0.36, -0.01)];
    [0.56, 0.3].forEach((y) => { L.push(RKP(BOX(0.38, 0.008, 0.006), 'gunDark', w / 2 - 0.23, y, d / 2 - 0.045)); L.push(RKP(BOX(0.16, 0.02, 0.02), 'steel', w / 2 - 0.23, y + 0.07, d / 2 - 0.04)); });
    L.push(RKP(RBOX(w, 0.03, 0.26, 0.01), 'cab', 0, 1.62, -d / 2 + 0.13), RKP(BOX(w - 0.1, 0.008, 0.03), 'glow', 0, 1.6, -d / 2 + 0.2)); // the shelf and the light under it
    L.push(RKP(BOX(0.06, 0.16, 0.05), 'gun', 0.05, 0.84, -d / 2 + 0.12), RKP(RBOX(0.58, 0.37, 0.03, 0.01), 'gunDark', 0.05, 0.99, -d / 2 + 0.15, { rx: -0.2 })); // the console
    L.push(RKP(new THREE.PlaneGeometry(0.53, 0.3), { rg: 'screen', proj: 'uv' }, 0.05, 0.99 + 0.003, -d / 2 + 0.167, { rx: -0.2 }));
    L.push(RKP(RBOX(0.17, 0.012, 0.23, 0.005), 'black', -w / 2 + 0.3, 0.771, 0.05), RKP(new THREE.PlaneGeometry(0.14, 0.19), { rg: 'screen', proj: 'uv' }, -w / 2 + 0.3, 0.778, 0.05, { rx: -Math.PI / 2 })); // a PADD
    return L; });
}
function rkChair() {
  return rkPiece('chair', () => { const L = [RKP(RBOX(0.48, 0.07, 0.46, 0.03), 'uph', 0, 0.47, 0.02), RKP(RBOX(0.46, 0.48, 0.06, 0.03), 'uph', 0, 0.79, -0.2, { rx: -0.1 }),
    RKP(BOX(0.05, 0.2, 0.04), 'gun', 0, 0.56, -0.2), RKP(CYL(0.03, 0.03, 0.36, 10), 'steel', 0, 0.26, 0)];
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; L.push(RKP(BOX(0.05, 0.03, 0.3), 'gunDark', Math.sin(a) * 0.14, 0.045, Math.cos(a) * 0.14, { ry: a })); L.push(RKP(CYL(0.025, 0.025, 0.04, 8), 'rubber', Math.sin(a) * 0.28, 0.02, Math.cos(a) * 0.28)); }
    return L; });
}
function rkWardrobe(w, d) {
  return rkPiece(`wardrobe:${w.toFixed(2)}:${d.toFixed(2)}`, () => { const L = [RKP(BOX(w - 0.06, 0.08, d - 0.08), 'gunDark', 0, 0.04, -0.02), RKP(RBOX(w, 2.12, d - 0.02, 0.015), 'cab', 0, 1.14, -0.01), RKP(BOX(w, 0.04, d), 'gun', 0, 2.22, 0)];
    const doors = w > 0.8 ? 2 : 1; if (doors === 2) L.push(RKP(BOX(0.006, 2.0, 0.006), 'gunDark', 0, 1.14, d / 2 - 0.016));
    (doors === 2 ? [-0.05, 0.05] : [w / 2 - 0.08]).forEach((x) => L.push(RKP(BOX(0.014, 0.5, 0.025), 'steel', x, 1.15, d / 2 - 0.005)));
    L.push(RKP(BOX(w - 0.04, 0.006, 0.006), 'gunDark', 0, 0.3, d / 2 - 0.016)); return L; }); // a drawer line
}
function rkLockerParts(x, w, d) {
  const L = [RKP(RBOX(w - 0.02, 1.9, d - 0.04, 0.01), 'locker', x, 1.03, -0.01), RKP(BOX(w - 0.04, 0.08, d - 0.08), 'gunDark', x, 0.04, -0.02)];
  for (let k = 0; k < 5; k++) L.push(RKP(BOX(w * 0.55, 0.012, 0.006), 'black', x, 1.74 + k * 0.026, d / 2 - 0.028));
  L.push(RKP(BOX(0.02, 0.18, 0.03), 'steel', x + w / 2 - 0.08, 1.05, d / 2 - 0.02), RKP(BOX(0.16, 0.04, 0.004), 'peach', x, 1.6, d / 2 - 0.029));
  return L;
}
const rkLocker = (w, d) => rkPiece(`locker:${w.toFixed(2)}:${d.toFixed(2)}`, () => rkLockerParts(0, w, d));
const rkLockerBank = (w, d) => rkPiece(`lockers:${w.toFixed(2)}:${d.toFixed(2)}`, () => rkLockerParts(-w / 4, w / 2, d).concat(rkLockerParts(w / 4, w / 2, d)));
const rkNightstand = () => rkPiece('nightstand', () => [RKP(RBOX(0.44, 0.5, 0.4, 0.015), 'cab', 0, 0.27, 0), RKP(BOX(0.44, 0.02, 0.4), 'gunDark', 0, 0.01, 0), RKP(BOX(0.36, 0.006, 0.006), 'gunDark', 0, 0.36, 0.197),
  RKP(CYL(0.05, 0.06, 0.03, 14), 'steel', 0.08, 0.535, -0.05), RKP(CYL(0.012, 0.012, 0.16, 8), 'steel', 0.08, 0.62, -0.05), RKP(CYL(0.07, 0.09, 0.11, 18), 'glowWarm', 0.08, 0.73, -0.05)]);
// recessed architectural ceiling light troffer: stepped dark bezel, warm diffuser, twin center baffles (origin at ceiling)
const rkCeilLight = (w, d) => rkPiece(`clight:${w}:${d}`, () => [
  RKP(RBOX(w + 0.14, 0.032, d + 0.14, 0.01), 'frame', 0, -0.016, 0),
  RKP(BOX(w + 0.04, 0.016, d + 0.04), 'gunDark', 0, -0.032, 0),
  RKP(BOX(w, 0.006, d), 'glow', 0, -0.039, 0),
  RKP(BOX(w + 0.01, 0.012, 0.018), 'frame', 0, -0.043, -d * 0.18),
  RKP(BOX(w + 0.01, 0.012, 0.018), 'frame', 0, -0.043, d * 0.18),
]);
const rkDownlight = () => rkPiece('downlight', () => [RKP(CYL(0.16, 0.16, 0.02, 20), 'frame', 0, -0.01, 0), RKP(CYL(0.115, 0.115, 0.006, 20), 'glow', 0, -0.022, 0)]);
// wet-room fittings
function rkToiletParts(z0) {
  return [RKP(RBOX(0.46, 0.9, 0.12, 0.02), 'wetPanel', 0, 0.6, z0 + 0.06), RKP(BOX(0.2, 0.13, 0.01), 'chrome', 0, 1.0, z0 + 0.125),
    RKP(RBOX(0.38, 0.32, 0.52, 0.12), 'ceramic', 0, 0.42, z0 + 0.38), RKP(RBOX(0.39, 0.03, 0.48, 0.1), 'ceramic', 0, 0.595, z0 + 0.39), RKP(BOX(0.3, 0.02, 0.1), 'ceramic', 0, 0.62, z0 + 0.15)];
}
const rkToilet = () => rkPiece('toilet', () => rkToiletParts(-0.3));
function rkBasin(w, d) {
  return rkPiece(`basin:${w.toFixed(2)}:${d.toFixed(2)}`, () => [RKP(RBOX(w, 0.05, d, 0.01), 'stone', 0, 0.86, 0), RKP(RBOX(w - 0.04, 0.6, d - 0.06, 0.01), 'cabDark', 0, 0.53, -0.02),
    RKP(BOX(w - 0.08, 0.006, 0.006), 'gunDark', 0, 0.55, d / 2 - 0.05), RKP(RBOX(0.42, 0.12, 0.34, 0.06), 'ceramic', 0, 0.94, 0.03),
    RKP(CYL(0.015, 0.015, 0.2, 8), 'chrome', 0, 0.98, -d / 2 + 0.07), RKP(BOX(0.025, 0.025, 0.14), 'chrome', 0, 1.07, -d / 2 + 0.13),
    RKP(BOX(w - 0.02, 0.84, 0.012), 'gunDark', 0, 1.55, -d / 2 + 0.006), RKP(new THREE.PlaneGeometry(w - 0.06, 0.8), 'mirror', 0, 1.55, -d / 2 + 0.013),
    RKP(BOX(w - 0.1, 0.03, 0.04), 'glow', 0, 2.0, -d / 2 + 0.03)]);
}
function rkShower(w, d, glassW) {
  return rkPiece(`shower:${w.toFixed(2)}:${d.toFixed(2)}:${glassW || 0}`, () => { const gw = glassW || w - 0.06;
    return [RKP(RBOX(w - 0.02, 0.06, d - 0.02, 0.02), 'ceramic', 0, 0.03, 0), RKP(BOX(0.12, 0.004, 0.12), 'chrome', 0, 0.062, 0.05),
      ...[-1, 1].map((sx) => RKP(BOX(0.03, 2.1, d), 'wetPanel', sx * (w / 2 - 0.015), 1.05, 0)),
      RKP(CYL(0.1, 0.1, 0.02, 18), 'chrome', 0, 2.05, -d / 2 + 0.28), RKP(BOX(0.02, 0.02, 0.24), 'chrome', 0, 2.08, -d / 2 + 0.14),
      RKP(BOX(0.18, 0.26, 0.02), 'chrome', w / 2 - 0.2, 1.15, -d / 2 + 0.012), RKP(BOX(0.06, 0.02, 0.006), 'amberLed', w / 2 - 0.2, 1.22, -d / 2 + 0.024),
      RKP(BOX(gw, 1.95, 0.012), { mat: 'glass' }, w / 2 - 0.03 - gw / 2, 1.04, d / 2 - 0.01), RKP(BOX(gw, 0.03, 0.03), 'chrome', w / 2 - 0.03 - gw / 2, 2.02, d / 2 - 0.01)]; });
}
function rkStall(w, d) {
  return rkPiece(`stall:${w.toFixed(2)}:${d.toFixed(2)}`, () => { const L = rkToiletParts(-d / 2), zf = d / 2 - 0.0125, a = -0.55, hx = w / 2 - 0.15, dw = w - 0.31;
    [-1, 1].forEach((sx) => { L.push(RKP(BOX(0.025, 1.85, d - 0.02), 'laminate', sx * (w / 2 - 0.0125), 1.045, -0.01)); L.push(RKP(BOX(0.05, 0.12, 0.05), 'chrome', sx * (w / 2 - 0.0125), 0.06, zf - 0.05)); });
    L.push(RKP(BOX(0.15, 1.85, 0.025), 'laminate', -w / 2 + 0.075, 1.045, zf), RKP(BOX(0.15, 1.85, 0.025), 'laminate', w / 2 - 0.075, 1.045, zf), RKP(BOX(w, 0.03, 0.03), 'chrome', 0, 1.985, zf));
    L.push(RKP(BOX(dw, 1.75, 0.025), 'laminate', hx - (dw / 2) * Math.cos(a), 1.02, zf + (dw / 2) * Math.sin(a), { ry: a })); // the door, ajar
    return L; });
}
function rkBench(w, d, wall) {
  return rkPiece(`bench:${w.toFixed(2)}:${d.toFixed(2)}:${wall ? 1 : 0}`, () => { const L = [];
    [-1, 0, 1].forEach((k) => L.push(RKP(BOX(w, 0.03, d / 3 - 0.02), { rg: 'wood', proj: 'xz' }, 0, 0.45, k * d / 3)));
    [-1, 1].forEach((sx) => L.push(RKP(BOX(0.04, 0.43, d - 0.06), 'steel', sx * (w / 2 - 0.1), 0.215, 0)));
    if (wall) { L.push(RKP(BOX(w, 0.04, 0.03), 'chrome', 0, 1.7, -d / 2 + 0.015)); for (let x = -w / 2 + 0.15; x < w / 2; x += 0.3) L.push(RKP(BOX(0.02, 0.08, 0.07), 'chrome', x, 1.66, -d / 2 + 0.05)); }
    return L; });
}
const rkSaunaBench = (w, d) => rkPiece(`sbench:${w.toFixed(2)}:${d.toFixed(2)}`, () => { const C = { rg: 'cedar', proj: 'xz' }, V = { rg: 'cedar', proj: 'xy' };
  return [RKP(BOX(w, 0.04, d / 2), C, 0, 0.45, d / 4), RKP(BOX(w, 0.43, 0.03), V, 0, 0.215, d / 2 - 0.02), RKP(BOX(w, 0.04, d / 2), C, 0, 0.9, -d / 4), RKP(BOX(w, 0.45, 0.03), V, 0, 0.675, 0.01),
    RKP(BOX(w, 1.4, 0.03), V, 0, 0.7, -d / 2 + 0.015), RKP(BOX(w - 0.1, 0.02, 0.03), 'glowWarm', 0, 1.38, -d / 2 + 0.04)]; }); // panelled back, a warm light along its top

// ---------- geometry of a room ----------
const rkInPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const A = P[i], B = P[j]; if ((A[1] > z) !== (B[1] > z) && x < (B[0] - A[0]) * (z - A[1]) / (B[1] - A[1]) + A[0]) c = !c; } return c; };
function rkFlat(B, mat, P, y, up, s) {
  const tri = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), []), D = rkBuf(B, mat);
  tri.forEach(([a, b, c]) => { let t = [a, b, c]; const A = P[a], Bq = P[b], C = P[c], cr = (Bq[0] - A[0]) * (C[1] - A[1]) - (Bq[1] - A[1]) * (C[0] - A[0]); if ((cr < 0) !== (up > 0)) t = [a, c, b];
    t.forEach((k) => { D.p.push(P[k][0], y, P[k][1]); D.n.push(0, up, 0); D.u.push(P[k][0] / s, P[k][1] / s); }); });
}
// oriented rectangles for the fill: corners [[x, z] x4], overlap by separating axes
const rkRect = (c, t, nI, w, d) => { const hw = w / 2, hd = d / 2; return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => [c[0] + t[0] * a + nI[0] * b, c[1] + t[1] * a + nI[1] * b]); };
function rkOverlap(A, B) {
  for (const Q of [A, B]) for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4], ax = [q[1] - p[1], p[0] - q[0]];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; A.forEach((v) => { const s = v[0] * ax[0] + v[1] * ax[1]; a0 = Math.min(a0, s); a1 = Math.max(a1, s); }); B.forEach((v) => { const s = v[0] * ax[0] + v[1] * ax[1]; b0 = Math.min(b0, s); b1 = Math.max(b1, s); });
    if (a1 <= b0 + 1e-3 || b1 <= a0 + 1e-3) return false; }
  return true;
}
// collision for a rectangle of furniture: circles along its long side
function rkObsRect(R, c, t, nI, w, d) {
  if (R.rects) R.rects.push([c[0], c[1], t[0], t[1], nI[0], nI[1], w / 2, d / 2]); // (its footprint, for the floor's shade: rkShade)
  const r = Math.min(w, d) / 2, L = Math.max(w, d), ax = w >= d ? t : nI, k = Math.max(1, Math.ceil(L / (r * 1.6)));
  for (let i = 0; i < k; i++) { const o = k === 1 ? 0 : -L / 2 + r + (L - 2 * r) * i / (k - 1); R.obs.push({ x: c[0] + ax[0] * o, z: c[1] + ax[1] * o, r: Math.max(0.15, r - 0.05) }); }
}

// plan real cut-out hull viewports for exterior-facing walls on Decks 4-9 (replaces static star quads with live 3D space)
const RK_NO_WIN = /washroom|restroom|machin|store|dc|refuse|brig|armou|torpedo|holodeck|cooler|server|battery|core|reactor|air|vault|cargo/i;
const RK_TALL_FIT = new Set(['wardrobe', 'locker', 'lockers', 'shelf', 'rack', 'cab', 'fridge', 'hood', 'console', 'screen', 'stall', 'shower']);
function rkPlanWindows(R, Lay) {
  R.winMap = new Map(); R.winSpans = [];
  const s = R.s, idStr = (s.type || '') + ' ' + (s.n || '') + ' ' + (s.id || '');
  if (!s.win && RK_NO_WIN.test(idStr)) return;
  if (typeof shipDeckOutline !== 'function' || typeof SHELL === 'undefined' || !SHELL[R.n]) return;
  const O = shipDeckOutline(R.n), SH = SHELL[R.n], pcs = SH.F.corr.pieces, spaces = SH.F.spaces;
  const inPl = (Q, m, x) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j]; if ((A[1] > x) !== (B[1] > x) && m < (B[0] - A[0]) * (x - A[1]) / (B[1] - A[1]) + A[0]) c = !c; } return c; };
  const otherAt = (x, z) => { const m = z + 64;
    if (pcs.some((q) => SH.inQ(q, m, x))) return true;
    return spaces.some((sp) => sp !== s && sp.poly && sp.poly.length > 2 && sp.t !== 'c' && sp.t !== 'v' && inPl(sp.poly, m, x)); };
  const isHullOut = (x, z, out) => {
    for (let d = 0.25; d <= 3.6; d += 0.25) {
      const px = x + out[0] * d, pz = z + out[1] * d, pm = pz + 64;
      if (otherAt(px, pz)) return false;
      if (Math.abs(px) > O.at(pm, 4) - 0.08) return true;
    }
    return false;
  };
  const wp = R.wp, n = wp.length, dW = R.dW, sg = R.sg;
  const isHosp = /lounge|bar|cafe|mess|dining|club|rec|chapel|library|arrival|obs|music|game|cinema|theatre|theater|guest|vip|suite/i.test(idStr);
  const head = Lay && Lay.items.find((it) => it.k === 'head');
  const bunks = Lay ? Lay.items.filter((it) => it.k === 'bunk') : [];
  const headBox = head ? (() => {
    const pts = [[head.u0, head.v0], [head.u1 + 0.2, head.v0], [head.u1 + 0.2, head.v1 + 0.5], [head.u0, head.v1 + 0.5]].map(([u, v]) => RK_W(Lay.at(u, v)));
    return [Math.min(...pts.map((p) => p[0])) - 0.15, Math.max(...pts.map((p) => p[0])) + 0.15, Math.min(...pts.map((p) => p[1])) - 0.15, Math.max(...pts.map((p) => p[1])) + 0.15];
  })() : null;
  wp.forEach((A, i) => {
    const Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
    if (L < 1.15) return;
    const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], nI = [-u[1] * sg, u[0] * sg], out = [-nI[0], -nI[1]];
    // skip the door wall
    const ax = A[0] - dW[0], az = A[1] - dW[1], perp = Math.abs(u[0] * az - u[1] * ax);
    if (perp < 0.35) return;
    const P = (t) => [A[0] + u[0] * t, A[1] + u[1] * t];
    // require the edge to genuinely face open space beyond the hull skin
    const m50 = P(L * 0.5);
    if (!isHullOut(m50[0], m50[1], out)) return;
    // trim edge ends if either end runs near another room/en-suite head
    let tMin = 0.26, tMax = L - 0.26;
    if (headBox) {
      // avoid cutting into the en-suite head zone
      const samples = [];
      for (let t = tMin; t <= tMax; t += 0.15) {
        const p = P(t);
        const inHead = p[0] >= headBox[0] && p[0] <= headBox[1] && p[1] >= headBox[2] && p[1] <= headBox[3];
        if (!inHead && isHullOut(p[0], p[1], out)) samples.push(t);
      }
      if (samples.length < 5) return;
      tMin = samples[0]; tMax = samples[samples.length - 1];
    }
    if (bunks.length) { tMin = Math.max(tMin, 0.42); tMax = Math.min(tMax, L - 0.42); }
    const avail = tMax - tMin; if (avail < 0.75) return;
    const y0 = isHosp ? 0.90 : bunks.length ? 1.08 : 1.12;
    const y1 = isHosp ? 2.22 : 2.08;
    const wins = [];
    if (Lay) {
      const ww = Math.min(2.25, avail), tc = (tMin + tMax) / 2;
      wins.push({ t0: tc - ww / 2, t1: tc + ww / 2, y0, y1 });
    } else {
      const nb = Math.max(1, Math.min(4, Math.floor((avail + 0.45) / 2.25)));
      const gap = nb > 1 ? 0.48 : 0, bw = Math.min(2.25, (avail - gap * (nb - 1)) / nb);
      if (bw < 0.72) return;
      const tot = nb * bw + (nb - 1) * gap, start = (tMin + tMax - tot) / 2;
      for (let k = 0; k < nb; k++) {
        const wa = start + k * (bw + gap), wb = wa + bw, pm = P((wa + wb) / 2);
        if (isHullOut(pm[0], pm[1], out)) wins.push({ t0: wa, t1: wb, y0, y1 });
      }
    }
    if (wins.length) {
      R.winMap.set(i, wins);
      wins.forEach((w) => { const pA = P(w.t0), pB = P(w.t1); R.winSpans.push({ A: pA, B: pB, c: [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2], r: Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) / 2 + 0.15 }); });
    }
  });
}

// the room's walls: its inset outline, the door's opening (every stretch of wall within 0.62 m of the door's point on
// the wall that runs past it), real cut-out glazed hull viewports, a frame round the opening, collision lines
function rkWalls(R, B, mat) {
  const wp = R.wp, n = wp.length, H = STD.room.h, dW = R.dW, sg = R.sg, winMap = R.winMap;
  wp.forEach((A, i) => {
    const Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L < 1e-4) return;
    const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], nI = [-u[1] * sg, u[0] * sg], ax = A[0] - dW[0], az = A[1] - dW[1], b = u[0] * ax + u[1] * az, perp = Math.abs(u[0] * az - u[1] * ax);
    let h0 = null, h1 = null; if (perp < 0.25) { const c = ax * ax + az * az - 0.6 * 0.6, disc = b * b - c; if (disc > 0) { h0 = Math.max(0, -b - Math.sqrt(disc)); h1 = Math.min(L, -b + Math.sqrt(disc)); if (h1 - h0 < 0.02) h0 = h1 = null; } }
    const P = (t) => [A[0] + u[0] * t, A[1] + u[1] * t], seg = (t0, t1) => { if (t1 - t0 > 0.01) R.segs.push([...P(t0), ...P(t1), 0.2]); };
    const wins = h0 === null && winMap && winMap.get(i);
    if (wins && wins.length) {
      // cut real glazed viewports into the hull wall while keeping full solid collision across the wall
      let cur = 0;
      wins.forEach((w) => {
        if (w.t0 > cur + 0.01) rkQuad(B, mat, P(cur), P(w.t0), 0, H, nI, R.uo + cur, H);
        const wA = P(w.t0), wB = P(w.t1), wL = w.t1 - w.t0;
        rkQuad(B, mat, wA, wB, 0, w.y0, nI, R.uo + w.t0, H);
        rkQuad(B, mat, wA, wB, w.y1, H, nI, R.uo + w.t0, H);
        // deep 3D Starfleet viewport reveal sleeve, beveled frame, sill, mullion & real transparent glass looking out to live space
        const ry = Math.atan2(nI[0], nI[1]), cx = (wA[0] + wB[0]) / 2, cz = (wA[1] + wB[1]) / 2;
        const dd = 0.26, fr = 0.065, out = [-nI[0], -nI[1]];
        const rcx = cx + out[0] * (dd * 0.5), rcz = cz + out[1] * (dd * 0.5);
        // 4-sided hull-thickness dark reveal tunnel
        rkBox(B, 'gunDark', rcx, w.y1 + 0.02, rcz, wL + 0.06, 0.04, dd, ry);
        rkBox(B, 'gunDark', rcx, w.y0 - 0.02, rcz, wL + 0.06, 0.04, dd, ry);
        [wA, wB].forEach((p) => rkBox(B, 'gunDark', p[0] + out[0] * (dd * 0.5), (w.y0 + w.y1) / 2, p[1] + out[1] * (dd * 0.5), 0.04, w.y1 - w.y0 + 0.04, dd, ry));
        // interior trim bezel, sill & central mullion on wide bays
        rkBox(B, 'frame', cx + nI[0] * 0.02, w.y1 + fr / 2, cz + nI[1] * 0.02, wL + 2 * fr, fr, 0.055, ry);
        rkBox(B, 'frame', cx + nI[0] * 0.02, w.y0 - fr / 2, cz + nI[1] * 0.02, wL + 2 * fr, fr, 0.055, ry);
        [wA, wB].forEach((p) => rkBox(B, 'frame', p[0] + nI[0] * 0.02, (w.y0 + w.y1) / 2, p[1] + nI[1] * 0.02, fr, w.y1 - w.y0, 0.055, ry));
        if (wL > 1.45) rkBox(B, 'gunDark', cx + out[0] * 0.06, (w.y0 + w.y1) / 2, cz + out[1] * 0.06, 0.036, w.y1 - w.y0, 0.14, ry);
        rkBox(B, 'cab', cx + nI[0] * 0.075, w.y0 - fr - 0.015, cz + nI[1] * 0.075, wL + 0.18, 0.03, 0.17, ry);
        // real transparent viewport glass recessed inside the hull reveal
        const gA = [wA[0] + out[0] * 0.14, wA[1] + out[1] * 0.14], gB = [wB[0] + out[0] * 0.14, wB[1] + out[1] * 0.14];
        rkQuad(B, 'glass', gA, gB, w.y0, w.y1, nI, 0, H);
        if (R.lights) R.lights.push([cx + nI[0] * 0.45, cz + nI[1] * 0.45, 0.24, -1]);
        cur = w.t1;
      });
      if (cur < L - 0.01) rkQuad(B, mat, P(cur), Bp, 0, H, nI, R.uo + cur, H);
      seg(0, L);
    } else if (h0 === null) { rkQuad(B, mat, A, Bp, 0, H, nI, R.uo, H); seg(0, L); }
    else { rkQuad(B, mat, A, P(h0), 0, H, nI, R.uo, H); rkQuad(B, mat, P(h1), Bp, 0, H, nI, R.uo + h1, H); rkQuad(B, mat, P(h0), P(h1), STD.door.h, H, nI, R.uo + h0, H); seg(0, h0); seg(h1, L);
      R.doorWall = true; }
    R.uo += L;
  });
  // the door's frame on the room side, from the door itself (its opening can span a corner of the outline): jambs and a
  // head deep enough to reach the room's outline (the wall stands 6 cm in), a threshold
  if (R.doorWall) { const uW = [R.d.u[1], R.d.u[0]], nIn = [-R.d.n[1], -R.d.n[0]], ry = Math.atan2(uW[0], uW[1]), o = [dW[0] + nIn[0] * 0.04, dW[1] + nIn[1] * 0.04];
    [-0.63, 0.63].forEach((t) => rkBox(B, 'gun', o[0] + uW[0] * t, STD.door.h / 2, o[1] + uW[1] * t, 0.06, STD.door.h, 0.16, ry + Math.PI / 2));
    rkBox(B, 'gun', o[0], STD.door.h + 0.04, o[1], 0.16, 0.08, 1.32, ry); rkBox(B, 'gunDark', o[0], 0.004, o[1], 0.14, 0.008, 1.2, ry); }
}

// ---------- cabins, guest suites and quads: their shared layout ----------
function rkFurnish(R, B, Lay) {
  const s = R.s, H = STD.room.h, at = (u, v) => RK_W(Lay.at(u, v)), UX = [Lay.ux[1], Lay.ux[0]], UY = [Lay.uy[1], Lay.uy[0]], neg = (v) => [-v[0], -v[1]];
  const ryOf = (f) => Math.atan2(f[0], f[1]), mid = (it) => at((it.u0 + it.u1) / 2, (it.v0 + it.v1) / 2);
  const inside = (u, v) => { const p = at(u, v); return rkInPoly(R.wp, p[0], p[1]); };
  const vFar = (u) => { let v = Lay.d; while (v < Lay.d + 2.5 && inside(u, v)) v += 0.02; return v - 0.02; }; // the far wall at u
  const put = (piece, it, f, y) => { const c = mid(it); rkPlace(B, piece, c[0], y || 0, c[1], ryOf(f)); return c; };
  const head = Lay.items.find((i) => i.k === 'head');
  Lay.items.forEach((it) => {
    const du = it.u1 - it.u0, dv = it.v1 - it.v0;
    if (it.k === 'bed' || it.k === 'bunk') { const c = put(it.k === 'bed' ? rkBed(du, dv) : rkBunk(du, dv), it, neg(UY)); rkObsRect(R, c, UX, UY, du, dv); R.lights.push([c[0] + UY[0] * (dv * 0.35), c[1] + UY[1] * (dv * 0.35), 0.24, 1]); }
    if (it.k === 'desk') { const c = put(rkDesk(dv, du), it, UX); (R.hits = R.hits || []).push({ k: 'desk', p: [c[0], 1.0, c[1]] }); rkObsRect(R, c, UY, UX, dv, du); R.lights.push([c[0], c[1], 0.28, 1]); }
    if (it.k === 'chair') put(rkChair(), it, neg(UX));
    if (it.k === 'wardrobe') { const c = put(rkWardrobe(dv, du), it, neg(UX)); rkObsRect(R, c, UY, UX, dv, du); }
    if (it.k === 'locker') { const c = put(rkLocker(dv, du), it, neg(UX)); rkObsRect(R, c, UY, UX, dv, du); }
  });
  // a nightstand between two beds against the far wall (plus warm bedside lamp glow pool)
  const beds = Lay.items.filter((i) => i.k === 'bed').sort((a, b) => a.u0 - b.u0);
  if (beds.length === 2 && beds[1].u0 - beds[0].u1 >= 0.5) { const u = (beds[0].u1 + beds[1].u0) / 2, v = beds[0].v1 - 0.22, c = at(u, v); rkPlace(B, rkNightstand(), c[0], 0, c[1], ryOf(neg(UY))); R.lights.push([c[0], c[1], 0.34, 1]); }
  // the en-suite head: a partition across the front (its sliding door open beside the opening) and down the left side,
  // room wall outside, wet panels inside, a tiled floor, the room's own walls lined with wet panels inside it; toilet,
  // basin with its mirror, shower across the back, a downlight
  if (head) {
    const I = STD.inset, t = 0.04, ur = Math.max(head.u1, Lay.span(head.v0)[1] - I), u0 = head.u0, v0 = head.v0, vf0 = vFar(u0 + 0.05), vfr = vFar(ur - 0.05);
    const off = (P, v, k) => [P[0] + v[0] * k, P[1] + v[1] * k], A = at(u0, v0), Bf = at(ur + 0.04, v0), C = at(u0, vf0 + 0.04);
    const part = (P0, P1, along, nOut, hole) => { // two faces t either side of the line P0-P1; nOut faces the room; corner P0 mitered to meet the perpendicular wall
      const pts = (k) => [off(off(P0, nOut, k), along, -k), off(P1, nOut, k)];
      [[t, nOut, M.live], [-t, neg(nOut), M.wet]].forEach(([k, nn, mat]) => { const [a, b] = pts(k);
        if (!hole) rkQuad(B, mat, a, b, 0, H, nn, 0, H);
        else { const s0 = hole[0] + k, s1 = hole[1] + k, P = (s) => [a[0] + along[0] * s, a[1] + along[1] * s]; rkQuad(B, mat, a, P(s0), 0, H, nn, 0, H); rkQuad(B, mat, P(s1), b, 0, H, nn, s1, H); rkQuad(B, mat, P(s0), P(s1), 2.1, H, nn, s0, H); } });
      if (hole) { R.segs.push([...P0, ...off(P0, along, hole[0]), 0.12], [...off(P0, along, hole[1]), ...P1, 0.12]);
        hole.forEach((s) => { const p = off(P0, along, s); rkBox(B, 'gun', p[0], 1.05, p[1], 0.04, 2.1, 2 * t + 0.02, Math.atan2(along[0], along[1]) + Math.PI / 2); });
        const pm = off(P0, along, (hole[0] + hole[1]) / 2); rkBox(B, 'gun', pm[0], 2.12, pm[1], hole[1] - hole[0] + 0.04, 0.04, 2 * t + 0.02, Math.atan2(along[0], along[1]) + Math.PI / 2); }
      else R.segs.push([...P0, ...P1, 0.12]); };
    const M = RK.M;
    part(A, Bf, UX, neg(UY), [0.15, 0.85]); part(A, C, UY, neg(UX), null);
    // the sliding door, open over the partition to the right of the opening
    { const p = at(u0 + 0.85 + 0.37, v0 - t - 0.035); rkBox(B, 'cab', p[0], 1.05, p[1], 0.74, 2.1, 0.03, ryOf(neg(UY))); const q = at(u0 + 0.85 + 0.08, v0 - t - 0.055); rkBox(B, 'steel', q[0], 1.05, q[1], 0.02, 0.4, 0.02, ryOf(neg(UY))); }
    // floor; the room's own far and right walls lined inside the head
    { const Q = [at(u0 + t, v0 + t), at(ur + 0.1, v0 + t), at(ur + 0.1, vfr + 0.1), at(u0 + t, vf0 + 0.1)].filter(Boolean); rkFlat(B, 'wetFloor', Q, 0.006, 1, 1.2); }
    rkQuad(B, M.wet, at(u0 + t, vf0 - 0.008), at(ur, vfr - 0.008), 0, H, neg(UY), 0, H);
    { const sr0 = Lay.span(v0 + t)[1] - I - 0.008, sr1 = Lay.span(Math.min(vfr, head.v1) - 0.02)[1] - I - 0.008; rkQuad(B, M.wet, at(sr0, v0 + t), at(sr1, vfr), 0, H, neg(UX), 0, H); }
    // fittings (against the right wall, the shower across the back)
    const hw = ur - u0, sd = Math.min(0.95, vfr - v0 - 1.15);
    { const p = at(ur - 0.3, v0 + 0.95); rkPlace(B, rkToilet(), p[0], 0, p[1], ryOf(neg(UX))); R.obs.push({ x: p[0] - UX[0] * 0.1, z: p[1] - UX[1] * 0.1, r: 0.25 }); }
    { const p = at(ur - 0.24, v0 + 0.36); rkPlace(B, rkBasin(0.6, 0.46), p[0], 0, p[1], ryOf(neg(UX))); }
    if (sd > 0.7) { const p = at(u0 + t + (hw - t) / 2, vf0 - sd / 2); rkPlace(B, rkShower(hw - t - 0.02, sd, 0.6), p[0], 0, p[1], ryOf(neg(UY))); }
    { const p = at(u0 + hw / 2, v0 + 1.0); rkPlace(B, rkDownlight(), p[0], H, p[1], 0); R.lights.push([p[0], p[1], 0.45]); }
  }
  // (hull-side windows are now real cut-out glazed viewports built directly in rkWalls via rkPlanWindows!)
  // ceiling lights: down the open floor, and over the beds beside the head
  const lights = []; for (let v = 1.4; v <= (head ? head.v0 - 0.5 : Lay.d - 0.8); v += 2.6) lights.push([Lay.w / 2, v]);
  if (head && head.u0 > 1.4) lights.push([head.u0 / 2, (head.v0 + Lay.d) / 2]);
  lights.forEach(([u, v]) => { const p = at(u, v); rkPlace(B, rkCeilLight(1.1, 0.42), p[0], H, p[1], ryOf(UY)); R.lights.push([p[0], p[1], 1]); });
}

// ---------- washrooms and restrooms: fittings along the walls by rule ----------
const RK_FIT = { stall: [0.95, 1.5], shower: [1.0, 1.0], basin: [0.75, 0.55], lockers: [0.9, 0.5], bench: [1.2, 0.45], sbench: [1.4, 0.9] };
const RK_FALL = { stall: ['basin'], shower: ['basin'], lockers: ['bench', 'basin'], bench: [], basin: [], sbench: [] };
// fittings along a room's walls, round from the door: prog [[fraction of the way round, kind], ...]; FIT kind -> [w, d];
// FALL kind -> kinds to try where it doesn't fit; placed: anything already standing (its Q is kept clear)
function rkAlong(R, prog, FIT, FALL, placed) {
  const wp = R.wp, n = wp.length, sg = R.sg, dW = R.dW;
  const cum = [0]; for (let i = 0; i < n; i++) { const A = wp[i], Bp = wp[(i + 1) % n]; cum.push(cum[i] + Math.hypot(Bp[0] - A[0], Bp[1] - A[1])); } const Lt = cum[n];
  const Pt = (s0) => { let s1 = ((s0 % Lt) + Lt) % Lt, i = 0; while (i < n - 1 && cum[i + 1] < s1) i++; const A = wp[i], Bp = wp[(i + 1) % n], L = cum[i + 1] - cum[i], f = L > 0 ? (s1 - cum[i]) / L : 0; return [A[0] + (Bp[0] - A[0]) * f, A[1] + (Bp[1] - A[1]) * f]; };
  // where the door is round the outline
  let sd = 0, bd = 1e9; for (let i = 0; i < n; i++) { const A = wp[i], Bp = wp[(i + 1) % n], L = cum[i + 1] - cum[i]; if (L < 1e-6) continue; const t = Math.max(0, Math.min(L, ((dW[0] - A[0]) * (Bp[0] - A[0]) + (dW[1] - A[1]) * (Bp[1] - A[1])) / L));
    const p = [A[0] + (Bp[0] - A[0]) * t / L, A[1] + (Bp[1] - A[1]) * t / L], d = Math.hypot(p[0] - dW[0], p[1] - dW[1]); if (d < bd) { bd = d; sd = cum[i] + t; } }
  const inside = (p) => rkInPoly(wp, p[0], p[1]), inRect = (p, Q) => rkInPoly(Q, p[0], p[1]);
  const nIn = [-R.d.n[1], -R.d.n[0]], lane = rkRect([dW[0] + nIn[0] * 1.5, dW[1] + nIn[1] * 1.5], [nIn[1], -nIn[0]], nIn, 1.3, 3.0); // a clear way in from the door
  const tryFit = (k, s0) => {
    const [w, d] = FIT[k], A = Pt(s0), Bp = Pt(s0 + w), cl = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (cl < w * 0.97) return null;
    const t = [(Bp[0] - A[0]) / cl, (Bp[1] - A[1]) / cl], nI = [-t[1] * sg, t[0] * sg], M = Pt(s0 + w / 2), bow = (M[0] - A[0]) * nI[0] + (M[1] - A[1]) * nI[1], sh = Math.max(0, bow) + 0.01;
    const c = [(A[0] + Bp[0]) / 2 + nI[0] * (sh + d / 2), (A[1] + Bp[1]) / 2 + nI[1] * (sh + d / 2)], Q = rkRect(c, t, nI, w, d);
    if (!Q.every((p) => inside([p[0] - nI[0] * 0.0, p[1] - nI[1] * 0.0]))) return null;
    if (!inside([c[0] - nI[0] * (d / 2 - 0.03), c[1] - nI[1] * (d / 2 - 0.03)])) return null;
    if (Q.concat([c]).some((p) => Math.hypot(p[0] - dW[0], p[1] - dW[1]) < 1.3)) return null;
    if (RK_TALL_FIT.has(k) && R.winSpans && R.winSpans.some((ws) => Math.hypot(c[0] - ws.c[0], c[1] - ws.c[1]) < ws.r + w * 0.45)) return null;
    if (placed.some((o) => rkOverlap(Q, o.Q)) || rkOverlap(Q, lane)) return null;
    const fr = [c[0] + nI[0] * (d / 2 + 0.8), c[1] + nI[1] * (d / 2 + 0.8)]; if (!inside(fr) || placed.some((o) => inRect(fr, o.Q))) return null; // a clear way in front
    return { k, w, d, c, t, nI, Q };
  };
  for (let s0 = sd + 1.0; s0 < sd + Lt - 1.0;) {
    const f = (s0 - sd - 1.0) / Math.max(1, Lt - 2.0), k = (prog.find(([q]) => f <= q) || prog[prog.length - 1])[1];
    let got = null; for (const kk of [k, ...(FALL[k] || [])]) { got = tryFit(kk, s0); if (got) break; }
    if (got) { placed.push(got); s0 += got.w; } else s0 += 0.15;
  }
  return { placed, inside, lane };
}

function rkWet(R, B) {
  const s = R.s, wp = R.wp, n = wp.length, dW = R.dW, H = STD.room.h, id = s.id || '';
  const prog = /sauna/.test(id) ? [[1, 'sbench']] : /change/.test(id) ? [[0.45, 'lockers'], [0.75, 'shower'], [1, 'basin']] : s.type === 'restroom' ? [[0.6, 'stall'], [1, 'basin']] : [[0.34, 'stall'], [0.68, 'shower'], [1, 'basin']];
  const { placed, inside } = rkAlong(R, prog, RK_FIT, RK_FALL, []);
  // changing rooms: benches down the middle
  if (/change/.test(id)) { let ax = [1, 0], bl = 0; for (let i = 0; i < n; i++) { const A = wp[i], Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L > bl) { bl = L; ax = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L]; } }
    const c0 = wp.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), nI = [-ax[1], ax[0]];
    [-2.4, 0, 2.4].forEach((o) => [-1.6, 1.6].forEach((q) => { const c = [c0[0] + ax[0] * o + nI[0] * q, c0[1] + ax[1] * o + nI[1] * q], Q = rkRect(c, ax, nI, 1.8, 0.45), Qb = rkRect(c, ax, nI, 3.2, 1.9);
      if (!Q.every(inside) || placed.some((p) => rkOverlap(Qb, p.Q)) || Math.hypot(c[0] - dW[0], c[1] - dW[1]) < 2) return; placed.push({ k: 'cbench', w: 1.8, d: 0.45, c, t: ax, nI, Q }); })); }
  placed.forEach((o) => { const ry = Math.atan2(o.nI[0], o.nI[1]);
    const piece = o.k === 'stall' ? rkStall(o.w, o.d) : o.k === 'shower' ? rkShower(o.w, o.d) : o.k === 'basin' ? rkBasin(o.w, o.d) : o.k === 'lockers' ? rkLockerBank(o.w, o.d) : o.k === 'sbench' ? rkSaunaBench(o.w, o.d) : rkBench(o.w, o.d, o.k === 'bench');
    rkPlace(B, piece, o.c[0], 0, o.c[1], ry); rkObsRect(R, o.c, o.t, o.nI, o.w, o.d); });
  R.fit = placed.map((o) => o.k);
  // ceiling lights on a 2.6 m grid along the room's longest wall, each at least 0.5 m in from the walls
  let ax = [1, 0], bl = 0; for (let i = 0; i < n; i++) { const A = wp[i], Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L > bl) { bl = L; ax = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L]; } }
  const ny = [-ax[1], ax[0]], c0 = wp.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]); let lit = 0;
  for (let a = -12; a <= 12; a += 2.6) for (let b = -12; b <= 12; b += 2.6) { const p = [c0[0] + ax[0] * a + ny[0] * b, c0[1] + ax[1] * a + ny[1] * b];
    if (!rkRect(p, ax, ny, 1.6, 1.0).every(inside)) continue; rkPlace(B, rkCeilLight(1.1, 0.42), p[0], H, p[1], Math.atan2(ax[0], ax[1])); R.lights.push([p[0], p[1], 1]); lit++; }
  if (!lit) { rkPlace(B, rkDownlight(), c0[0], H, c0[1], 0); R.lights.push([c0[0], c0[1], 0.6]); }
}

// ---------- the working spaces (session 2, Nov 30): offices, shops, labs, stores, machinery, damage control, refuse ----------
// Designer's picks: walls and floors split by use (offices, shops and labs the cabins' cream walls, on carpet or, in labs,
// tiles; stores, machinery, damage-control and refuse rooms pale grey service panels on deck plate); big rooms get rows
// of islands with clear aisles by rule; one shop template for the Deck 4 shops; the showpiece-sounding machinery rooms
// (computer core, shields, phaser capacitors, antimatter) get the standard fill now, and Fable can claim any of them.
// Same method as the wet rooms: fittings round the walls from the door by programme (rkAlong), then islands in rows
// along the room's long axis, then ceiling lights on a grid. Corridor alcoves let into a store's or machinery room's
// wall (SHELL[n].kitAlcoves) get a boxed-out casing on the room side and nothing stands in front of them.
const f2 = (v) => v.toFixed(2);
// a row of boxes on a shelf (goods, binders, crates), seeded so every copy of a piece is the same
function rkGoods(L, r, x0, x1, y, zb, dmax, hmax, sws) {
  for (let x = x0; x < x1 - 0.08;) { const w = Math.min(x1 - x, 0.12 + r() * 0.34), h = 0.07 + r() * (hmax - 0.07), dd = dmax * (0.55 + r() * 0.45);
    if (r() < 0.14) { x += w * 0.6; continue; }
    L.push(RKP(BOX(w - 0.02, h, dd), sws[Math.floor(r() * sws.length)], x + w / 2, y + h / 2, zb + dd / 2)); x += w; }
}
const RK_GOODS = ['crate', 'crateDark', 'olive', 'binBlue', 'plastic', 'gunDark', 'sheet'];
// a screen in its bezel; the face stands off along the bezel's own facing
const rkScreen = (L, w, h, x, y, z, rot, rg) => { const nv = new THREE.Vector3(0, 0, 0.018).applyEuler(new THREE.Euler(rot ? rot.rx || 0 : 0, rot ? rot.ry || 0 : 0, rot ? rot.rz || 0 : 0));
  L.push(RKP(RBOX(w + 0.04, h + 0.04, 0.03, 0.008), 'gunDark', x, y, z, rot), RKP(new THREE.PlaneGeometry(w, h), { rg: rg || 'sys', proj: 'uv' }, x + nv.x, y + nv.y, z + nv.z, rot)); };
const rkCabinet = (w, d) => rkPiece(`cabinet:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w - 0.04, 0.08, d - 0.06), 'gunDark', 0, 0.04, -0.02), RKP(RBOX(w, 1.92, d - 0.02, 0.01), 'cab', 0, 1.04, -0.01), RKP(BOX(w + 0.01, 0.03, d), 'gun', 0, 2.0, 0),
  RKP(BOX(0.006, 1.8, 0.006), 'gunDark', 0, 1.04, d / 2 - 0.017)];
  [-0.05, 0.05].forEach((x) => L.push(RKP(BOX(0.014, 0.36, 0.022), 'steel', x, 1.1, d / 2 - 0.006)));
  L.push(RKP(BOX(0.16, 0.05, 0.004), 'peach', -w / 4, 1.74, d / 2 - 0.018), RKP(BOX(0.16, 0.05, 0.004), 'lilac', w / 4, 1.74, d / 2 - 0.018)); return L; });
const rkBookcase = (w, d) => rkPiece(`bookcase:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 2.0, 0.02), 'cabDark', 0, 1.0, -d / 2 + 0.01)], BK = { rg: 'books', proj: 'xy' };
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.03, 2.0, d), 'cab', sx * (w / 2 - 0.015), 1.0, 0)));
  [0.05, 0.45, 0.85, 1.25, 1.65, 1.985].forEach((y, i) => { L.push(RKP(BOX(w - 0.06, 0.025, d - 0.02), 'cab', 0, y, 0));
    if (i < 5) L.push(RKP(BOX(w - 0.1, 0.29, d - 0.1), BK, 0, y + 0.158, -0.02)); });
  return L; });
const rkDisplayShelf = (w, d) => rkPiece(`dshelf:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 2.05, 0.03), 'cabDark', 0, 1.025, -d / 2 + 0.015), RKP(BOX(w, 0.1, d), 'gunDark', 0, 0.05, 0)], r = mulberry(17), GD = { rg: 'goods', proj: 'xy' };
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.04, 2.2, d), 'gun', sx * (w / 2 - 0.02), 1.1, 0)));
  [0.1, 0.55, 1.0, 1.45].forEach((y, i) => { L.push(RKP(BOX(w - 0.08, 0.025, d - 0.04 - i * 0.05), 'cab', 0, y, -i * 0.025)); L.push(RKP(BOX(w - 0.12, 0.008, 0.02), 'glow', 0, y + 0.42, -d / 2 + 0.06));
    rkGoods(L, r, -w / 2 + 0.05, w / 2 - 0.05, y + 0.0125, -d / 2 + 0.04, d - 0.12 - i * 0.05, 0.28, [GD, GD, GD, 'bottle', 'plastic', 'navy']); });
  L.push(RKP(BOX(w, 0.22, 0.05), 'bronze', 0, 2.05, d / 2 - 0.1), RKP(BOX(w - 0.3, 0.06, 0.006), 'black', 0, 2.05, d / 2 - 0.072)); return L; });
const rkCounter = (w, d) => rkPiece(`counter:${f2(w)}:${f2(d)}`, () => { const L = [], zc = d / 2 - 0.32, r = mulberry(23), GD = { rg: 'goods', proj: 'xy' };
  L.push(RKP(BOX(w - 0.06, 0.1, 0.5), 'gunDark', 0, 0.05, zc - 0.02), RKP(RBOX(w, 0.9, 0.56, 0.01), 'cab', 0, 0.55, zc), RKP(RBOX(w + 0.06, 0.05, 0.66, 0.01), 'stone', 0, 1.025, zc + 0.02),
    RKP(BOX(w - 0.1, 0.06, 0.006), 'bronze', 0, 0.86, zc + 0.282), RKP(BOX(w - 0.1, 0.01, 0.006), 'glowWarm', 0, 0.98, zc + 0.282));
  rkScreen(L, 0.36, 0.22, -w / 4, 1.2, zc - 0.05, { rx: -0.25 }, 'shopScr'); L.push(RKP(BOX(0.06, 0.14, 0.06), 'gun', -w / 4, 1.11, zc - 0.07));
  // the back shelves against the wall
  L.push(RKP(BOX(w, 2.0, 0.03), 'cabDark', 0, 1.0, -d / 2 + 0.015)); [0.1, 0.9, 1.35, 1.8].forEach((y) => { L.push(RKP(BOX(w, 0.025, 0.36), 'cab', 0, y, -d / 2 + 0.18)); rkGoods(L, r, -w / 2 + 0.04, w / 2 - 0.04, y + 0.0125, -d / 2 + 0.04, 0.3, 0.3, [GD, GD, 'bottle', 'plastic', 'navy']); });
  rkScreen(L, 1.15, 0.34, 0, 2.28, -d / 2 + 0.03, null, 'shopScr'); return L; });
const rkGondola = (w, d) => rkPiece(`gondola:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 0.1, d), 'gunDark', 0, 0.05, 0), RKP(BOX(w - 0.04, 1.35, 0.06), 'cab', 0, 0.775, 0)], r = mulberry(31), GD = { rg: 'goods', proj: 'xy' };
  [-1, 1].forEach((sz) => [0.12, 0.55, 0.98].forEach((y) => { L.push(RKP(BOX(w - 0.04, 0.025, d / 2 - 0.05), 'cab', 0, y, sz * d / 4));
    const G = []; rkGoods(G, r, -w / 2 + 0.04, w / 2 - 0.04, y + 0.0125, 0.04, d / 2 - 0.12, 0.28, [GD, GD, GD, 'bottle', 'plastic', 'crate']); G.forEach((p) => { p.z *= sz; L.push(p); }); }));
  L.push(RKP(BOX(w, 0.14, 0.08), 'bronze', 0, 1.52, 0), RKP(BOX(w - 0.1, 0.012, 0.09), 'glowWarm', 0, 1.45, 0)); return L; });
const rkLabBench = (w, d) => rkPiece(`lbench:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w - 0.04, 0.08, d - 0.1), 'slatePlinth', 0, 0.04, -0.03), RKP(RBOX(w, 0.8, d - 0.06, 0.01), 'cab', 0, 0.48, -0.03), RKP(BOX(w + 0.02, 0.04, d), 'resin', 0, 0.9, 0)], r = mulberry(37);
  for (let x = -w / 2 + 0.45; x < w / 2; x += 0.45) L.push(RKP(BOX(0.006, 0.7, 0.006), 'gunDark', x, 0.48, d / 2 - 0.058));
  L.push(RKP(BOX(w, 0.8, 0.03), 'workPanel', 0, 1.32, -d / 2 + 0.015), RKP(BOX(w, 0.025, 0.26), 'cab', 0, 1.5, -d / 2 + 0.13), RKP(BOX(w - 0.1, 0.008, 0.03), 'glowCool', 0, 1.485, -d / 2 + 0.22));
  for (let x = -w / 2 + 0.1; x < w / 2 - 0.08; x += 0.11 + r() * 0.08) { const h = 0.1 + r() * 0.14; L.push(RKP(CYL(0.035, 0.04, h, 10), r() < 0.7 ? 'bottle' : 'plastic', x, 1.5125 + h / 2, -d / 2 + 0.12)); }
  rkScreen(L, 0.5, 0.3, -w / 4, 1.18, -d / 2 + 0.09, { rx: -0.1 }, 'labScr'); L.push(RKP(BOX(0.06, 0.2, 0.05), 'gun', -w / 4, 1.0, -d / 2 + 0.07));
  L.push(RKP(RBOX(0.36, 0.3, 0.34, 0.03), 'plastic', w / 4, 1.07, 0.0), RKP(BOX(0.2, 0.12, 0.005), 'black', w / 4, 1.1, 0.172), RKP(BOX(0.04, 0.012, 0.004), 'greenLed', w / 4 + 0.12, 0.98, 0.172),
    RKP(CYL(0.05, 0.07, 0.04, 14), 'gunDark', 0.06, 0.94, 0.08), RKP(CYL(0.02, 0.02, 0.3, 8), 'gun', 0.06, 1.09, 0.06), RKP(CYL(0.035, 0.025, 0.1, 12), 'gunDark', 0.06, 1.17, 0.12, { rx: 0.5 })); // an analyser and a scope
  return L; });
const rkFumeHood = (w, d) => rkPiece(`fhood:${f2(w)}:${f2(d)}`, () => { const L = [RKP(RBOX(w, 0.86, d - 0.04, 0.01), 'slatePlinth', 0, 0.43, -0.02), RKP(BOX(w + 0.02, 0.04, d), 'resin', 0, 0.9, 0)];
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.04, 1.5, d), 'plastic', sx * (w / 2 - 0.02), 1.67, 0)));
  L.push(RKP(BOX(w, 1.5, 0.03), 'workPanel', 0, 1.67, -d / 2 + 0.015), RKP(RBOX(w, 0.32, d, 0.01), 'plastic', 0, 2.58, 0), RKP(BOX(w - 0.12, 0.01, 0.06), 'glowCool', 0, 2.41, d / 2 - 0.12),
    RKP(BOX(w - 0.08, 0.75, 0.01), { mat: 'glass' }, 0, 1.4, d / 2 - 0.04), RKP(BOX(w - 0.06, 0.04, 0.03), 'steel', 0, 1.02, d / 2 - 0.04), RKP(BOX(w - 0.06, 0.03, 0.03), 'steel', 0, 1.78, d / 2 - 0.04));
  rkScreen(L, 0.28, 0.14, w / 2 - 0.25, 2.58, d / 2 + 0.002, null, 'labScr'); L.push(RKP(BOX(0.05, 0.02, 0.004), 'amberLed', -w / 2 + 0.2, 2.58, d / 2 + 0.003)); return L; });
const rkStool = (L, x, z) => L.push(RKP(CYL(0.17, 0.17, 0.06, 16), 'uph', x, 0.66, z), RKP(CYL(0.025, 0.025, 0.6, 8), 'steel', x, 0.34, z), RKP(CYL(0.2, 0.22, 0.03, 16), 'gunDark', x, 0.015, z), RKP(CYL(0.15, 0.15, 0.015, 16), 'steel', x, 0.28, z));
const rkLabIsland = (w, d) => rkPiece(`lisland:${f2(w)}:${f2(d)}`, () => { const bd = 1.2, L = [RKP(BOX(w - 0.06, 0.08, bd - 0.1), 'slatePlinth', 0, 0.04, 0), RKP(RBOX(w, 0.8, bd - 0.06, 0.01), 'cab', 0, 0.48, 0), RKP(BOX(w + 0.02, 0.04, bd), 'resin', 0, 0.9, 0),
    RKP(BOX(w - 0.2, 0.7, 0.05), 'workPanel', 0, 1.27, 0), RKP(BOX(w - 0.2, 0.025, 0.4), 'cab', 0, 1.62, 0)], r = mulberry(43);
  [-1, 1].forEach((sz) => { L.push(RKP(BOX(w - 0.3, 0.008, 0.03), 'glowCool', 0, 1.605, sz * 0.17)); for (let x = -w / 2 + 0.6; x < w / 2; x += 0.6) L.push(RKP(BOX(0.006, 0.7, 0.006), 'gunDark', x, 0.48, sz * (bd / 2 - 0.028)));
    for (let x = -w / 2 + 0.18; x < w / 2 - 0.15; x += 0.12 + r() * 0.1) { const h = 0.1 + r() * 0.14; L.push(RKP(CYL(0.035, 0.04, h, 10), r() < 0.7 ? 'bottle' : 'plastic', x, 1.6325 + h / 2, sz * (0.1 + r() * 0.08))); }
    rkScreen(L, 0.42, 0.24, sz * w / 4, 1.25, sz * 0.045, { ry: sz > 0 ? 0 : Math.PI }, 'labScr');
    [-w / 4, w / 4].forEach((x) => rkStool(L, x, sz * (bd / 2 + 0.3))); });
  L.push(RKP(RBOX(0.36, 0.3, 0.34, 0.03), 'plastic', -w / 4, 1.07, 0.36), RKP(BOX(0.2, 0.12, 0.005), 'black', -w / 4, 1.1, 0.532)); return L; });
function rkRackParts(w, d, two) {
  const L = [], r = mulberry(two ? 53 : 47), ys = [0.12, 0.62, 1.12, 1.62, 2.1], GD = { rg: 'goods', proj: 'xy' };
  const SWS = [GD, GD, 'crate', 'crateDark', 'olive', 'binBlue', 'gunDark'];
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => L.push(RKP(BOX(0.04, 2.16, 0.04), 'steel', sx * (w / 2 - 0.02), 1.08, sz * (d / 2 - 0.02)))));
  ys.forEach((y, i) => { L.push(RKP(BOX(w, 0.03, d), 'pipe', 0, y, 0)); [-1, 1].forEach((sz) => { if (sz < 0 && !two) return; L.push(RKP(BOX(w - 0.06, 0.05, 0.012), 'gun', 0, y - 0.01, sz * (d / 2 - 0.006))); });
    if (i < 4) { rkGoods(L, r, -w / 2 + 0.05, w / 2 - 0.05, y + 0.015, -d / 2 + 0.03, (two ? d / 2 : d) - 0.06, 0.42, SWS);
      if (two) { const G = []; rkGoods(G, r, -w / 2 + 0.05, w / 2 - 0.05, y + 0.015, 0.03, d / 2 - 0.06, 0.42, SWS); G.forEach((p) => L.push(p)); }
      for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) L.push(RKP(BOX(0.08, 0.035, 0.004), 'sheet', x, y - 0.01, d / 2 + 0.001)); } });
  if (!two) L.push(RKP(BOX(0.012, 2.1, w - 0.1), 'gunDark', 0, 1.08, -d / 2 + 0.006, { ry: Math.PI / 2 })); // a mesh back
  return L;
}
const rkRack = (w, d) => rkPiece(`rack:${f2(w)}:${f2(d)}`, () => rkRackParts(w, d, false));
const rkRack2 = (w, d) => rkPiece(`rack2:${f2(w)}:${f2(d)}`, () => rkRackParts(w, d, true));
const rkCrates = (w, d) => rkPiece(`crates:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 0.12, d), { rg: 'wood', proj: 'xz' }, 0, 0.06, 0)], GD = { rg: 'goods', proj: 'xy' };
  [[-w / 4, -d / 4, 0.55, GD], [w / 4, -d / 4, 0.55, 'olive'], [-w / 4, d / 4, 0.55, 'crateDark'], [w / 4, d / 4, 0.4, GD], [-w / 4, 0, 0.45, 'olive']].forEach(([x, z, h, sw], i) => {
    const y = i < 4 ? 0.12 : 0.67, cw = w / 2 - 0.04, cd = i < 4 ? d / 2 - 0.04 : d - 0.3; L.push(RKP(RBOX(cw, h, cd, 0.015), sw, x, y + h / 2, z), RKP(BOX(cw + 0.006, 0.05, cd + 0.006), 'hazard', x, y + h - 0.08, z), RKP(BOX(0.025, h + 0.004, cd + 0.008), 'black', x, y + h / 2, z)); });
  return L; });
const rkMachCab = (w, d) => rkPiece(`mcab:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [RKP(BOX(w, 0.1, d - 0.04), 'gunDark', 0, 0.05, -0.02), RKP(BOX(w, 0.04, 0.006), 'hazard', 0, 0.06, d / 2 - 0.037), RKP(RBOX(w, 1.95, d - 0.06, 0.015), 'gun', 0, 1.075, -0.03)];
  const zf = d / 2 - 0.06; [-w / 4, w / 4].forEach((x) => { L.push(RKP(BOX(w / 2 - 0.06, 1.1, 0.012), 'workPanel', x, 0.76, zf + 0.006)); for (let k = 0; k < 6; k++) L.push(RKP(BOX(w / 2 - 0.2, 0.018, 0.008), 'gunDark', x, 0.4 + k * 0.05, zf + 0.014)); L.push(RKP(BOX(0.02, 0.2, 0.025), 'steel', x + w / 4 - 0.08, 0.86, zf + 0.018)); });
  rkScreen(L, 0.36, 0.2, -w / 4, 1.62, zf - 0.008, null, 'sys'); for (let k = 0; k < 5; k++) L.push(RKP(BOX(0.03, 0.015, 0.006), k % 3 ? 'greenLed' : 'amberLed', w / 4 - 0.12 + k * 0.06, 1.62, zf + 0.004));
  L.push(RKP(BOX(0.3, H - 2.05, 0.3), 'pipe', -w / 4, 2.05 + (H - 2.05) / 2, -d / 2 + 0.2), RKP(BOX(0.32, 0.05, 0.32), 'gunDark', -w / 4, 2.08, -d / 2 + 0.2), RKP(CYL(0.05, 0.05, H - 2.05, 10), 'binBlue', w / 4, 2.05 + (H - 2.05) / 2, -d / 2 + 0.12));
  return L; });
const rkConsole = (w, d, scr) => rkPiece(`console:${f2(w)}:${f2(d)}:${scr || 'sys'}`, () => { const sg = scr || 'sys', L = [RKP(BOX(w - 0.1, 0.08, d - 0.16), 'gunDark', 0, 0.04, -0.06), RKP(RBOX(w, 0.82, d - 0.12, 0.015), 'gun', 0, 0.49, -0.06), RKP(RBOX(w + 0.02, 0.06, d, 0.015), 'gunDark', 0, 0.93, 0, { rx: -0.3 })];
  rkScreen(L, w - 0.2, d - 0.24, 0, 0.97, 0.01, { rx: -0.3 - Math.PI / 2 }, sg); // (lying back on the desk)
  L.push(RKP(BOX(w - 0.1, 0.012, 0.006), 'peach', 0, 0.86, d / 2 - 0.115)); rkScreen(L, w - 0.24, 0.52, 0, 1.62, -d / 2 + 0.04, null, sg); L.push(RKP(BOX(w - 0.1, 0.62, 0.02), 'gun', 0, 1.62, -d / 2 + 0.01));
  return L; });
const rkPipes = (w, d) => rkPiece(`pipes:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [], n = Math.max(2, Math.round(w / 0.26)), z0 = -d / 2 + 0.16;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.13 + i * (w - 0.26) / Math.max(1, n - 1), rr = i % 2 ? 0.06 : 0.085, band = ['binBlue', 'hazard', 'dcRed', 'olive'][i % 4];
    L.push(RKP(CYL(rr, rr, H, 12), 'pipe', x, H / 2, z0 + (i % 2) * 0.08), RKP(CYL(rr + 0.008, rr + 0.008, 0.12, 12), band, x, 1.55, z0 + (i % 2) * 0.08), RKP(CYL(rr + 0.02, rr + 0.02, 0.04, 12), 'gunDark', x, 0.3, z0 + (i % 2) * 0.08), RKP(CYL(rr + 0.02, rr + 0.02, 0.04, 12), 'gunDark', x, 2.3, z0 + (i % 2) * 0.08));
    if (i % 2 === 0) L.push(RKP(CYL(0.025, 0.025, 0.16, 8), 'steel', x, 1.15, z0 + rr + 0.08, { rx: Math.PI / 2 }), RKP(CYL(0.13, 0.13, 0.025, 14), 'dcRed', x, 1.15, z0 + rr + 0.16, { rx: Math.PI / 2 })); }
  [0.55, 2.0].forEach((y) => L.push(RKP(BOX(w, 0.06, 0.05), 'gunDark', 0, y, -d / 2 + 0.03)));
  L.push(RKP(CYL(0.07, 0.07, 0.03, 14), 'plastic', w / 2 - 0.2, 1.7, d / 2 - 0.03, { rx: Math.PI / 2 }), RKP(BOX(0.05, 0.008, 0.004), 'black', w / 2 - 0.2, 1.72, d / 2 - 0.013));
  return L; });
const rkMachBlock = (w, d) => rkPiece(`mblock:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [RKP(BOX(w + 0.1, 0.12, d + 0.1), 'gunDark', 0, 0.06, 0), RKP(RBOX(w, 1.6, d, 0.03), 'gun', 0, 0.92, 0), RKP(RBOX(w - 0.4, 0.32, d - 0.4, 0.03), 'workPanel', 0, 1.88, 0)];
  [-1, 1].forEach((sz) => { L.push(RKP(BOX(w + 0.1, 0.04, 0.012), 'hazard', 0, 0.1, sz * (d / 2 + 0.052)), RKP(BOX(w - 0.3, 1.0, 0.02), 'workPanel', 0, 0.82, sz * (d / 2 + 0.006)));
    for (let k = 0; k < 8; k++) L.push(RKP(BOX(w * 0.35, 0.02, 0.01), 'gunDark', -w / 4, 0.5 + k * 0.05, sz * (d / 2 + 0.018)));
    rkScreen(L, 0.42, 0.24, w / 4, 1.0, sz * (d / 2 + 0.02), { ry: sz > 0 ? 0 : Math.PI }); for (let k = 0; k < 4; k++) L.push(RKP(BOX(0.03, 0.015, 0.006), k % 2 ? 'greenLed' : 'blueLed', w / 4 - 0.1 + k * 0.07, 0.8, sz * (d / 2 + 0.019))); });
  [-w / 3, w / 3].forEach((x, i) => L.push(RKP(CYL(0.1, 0.1, H - 2.0, 12), i ? 'pipe' : 'binBlue', x, 2.0 + (H - 2.0) / 2, 0), RKP(CYL(0.15, 0.15, 0.05, 14), 'gunDark', x, 2.06, 0), RKP(CYL(0.15, 0.15, 0.05, 14), 'gunDark', x, H - 0.04, 0)));
  return L; });
const rkTank = (w) => rkPiece(`tank:${f2(w)}`, () => { const H = STD.room.h, r0 = w / 2 - 0.08, L = [RKP(BOX(w, 0.12, w), 'gunDark', 0, 0.06, 0), RKP(CYL(r0, r0, 1.9, 24), 'workPanel', 0, 1.07, 0), RKP(CYL(r0, r0 * 0.55, 0.22, 24), 'workPanel', 0, 2.13, 0)];
  [0.4, 1.0, 1.65].forEach((y) => L.push(RKP(CYL(r0 + 0.015, r0 + 0.015, 0.06, 24), 'gun', 0, y, 0))); L.push(RKP(CYL(r0 + 0.02, r0 + 0.02, 0.05, 24), 'hazard', 0, 0.16, 0));
  L.push(RKP(CYL(0.09, 0.09, H - 2.24, 12), 'pipe', 0, 2.24 + (H - 2.24) / 2, 0), RKP(BOX(0.24, 0.16, 0.02), 'black', 0, 1.32, r0 + 0.012), RKP(BOX(0.06, 0.02, 0.006), 'amberLed', -0.05, 1.32, r0 + 0.024), RKP(BOX(0.06, 0.02, 0.006), 'greenLed', 0.05, 1.32, r0 + 0.024));
  return L; });
function rkBenchParts(w, d, peg) {
  const L = [RKP(BOX(w, 0.05, d), 'steel', 0, 0.9, 0), RKP(BOX(w - 0.1, 0.03, d - 0.1), 'gun', 0, 0.25, 0), RKP(RBOX(0.5, 0.62, d - 0.06, 0.01), 'locker', w / 2 - 0.3, 0.56, 0)];
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => L.push(RKP(BOX(0.05, 0.88, 0.05), 'gunDark', sx * (w / 2 - 0.05), 0.44, sz * (d / 2 - 0.05)))));
  [0.4, 0.6, 0.8].forEach((y) => L.push(RKP(BOX(0.4, 0.006, 0.006), 'gunDark', w / 2 - 0.3, y + 0.03, d / 2 - 0.026)));
  L.push(RKP(BOX(0.16, 0.12, 0.2), 'gunDark', -w / 2 + 0.2, 0.985, d / 2 - 0.12), RKP(RBOX(0.42, 0.18, 0.22, 0.01), 'dcRed', w / 4 - 0.2, 1.015, -d / 4), RKP(CYL(0.08, 0.08, 0.3, 14), 'pipe', -0.1, 0.99, 0.05, { rz: Math.PI / 2 }));
  L.push(RKP(BOX(0.03, 0.5, 0.03), 'gunDark', 0.35, 1.17, -d / 2 + 0.1), RKP(BOX(0.03, 0.03, 0.34), 'gunDark', 0.35, 1.42, -d / 2 + 0.25), RKP(BOX(0.18, 0.04, 0.1), 'gun', 0.35, 1.4, -d / 2 + 0.42), RKP(BOX(0.14, 0.006, 0.06), 'glowCool', 0.35, 1.378, -d / 2 + 0.42));
  if (peg) { L.push(RKP(BOX(w, 0.95, 0.02), 'workPanel', 0, 1.42, -d / 2 + 0.01)); const r = mulberry(59); for (let k = 0; k < 14; k++) L.push(RKP(BOX(0.03 + r() * 0.05, 0.12 + r() * 0.2, 0.02), r() < 0.3 ? 'dcRed' : 'steel', -w / 2 + 0.15 + r() * (w - 0.3), 1.2 + r() * 0.5, -d / 2 + 0.03)); }
  return L;
}
const rkWorkbench = (w, d, peg) => rkPiece(`wbench:${f2(w)}:${f2(d)}:${peg ? 1 : 0}`, () => rkBenchParts(w, d, peg));
const rkDcRack = (w, d) => rkPiece(`dcrack:${f2(w)}:${f2(d)}`, () => { const L = [RKP(BOX(w, 2.1, 0.03), 'dcRed', 0, 1.05, -d / 2 + 0.015), RKP(BOX(w, 0.08, 0.035), 'hazard', 0, 2.02, -d / 2 + 0.02), RKP(BOX(w, 0.06, d), 'gunDark', 0, 0.03, 0)];
  [-1, 1].forEach((sx) => L.push(RKP(BOX(0.05, 2.2, d), 'gun', sx * (w / 2 - 0.025), 1.1, 0))); L.push(RKP(BOX(w, 0.03, d), 'gun', 0, 1.88, 0), RKP(BOX(w - 0.1, 0.025, 0.025), 'steel', -0.15, 1.78, 0));
  [-w / 2 + 0.3, -w / 2 + 0.75].forEach((x) => { L.push(RKP(RBOX(0.42, 0.62, 0.22, 0.06), 'suit', x, 1.38, 0.02), RKP(RBOX(0.38, 0.7, 0.2, 0.05), 'suit', x, 0.72, 0.02), RKP(BOX(0.44, 0.05, 0.23), 'gunDark', x, 1.06, 0.02),
    RKP(BOX(0.3, 0.14, 0.006), 'gunDark', x, 1.5, 0.132), RKP(BOX(0.1, 0.025, 0.004), 'amberLed', x, 1.5, 0.136), RKP(CYL(0.13, 0.13, 0.24, 16), 'plastic', x, 2.01, 0.0)); }); // suits, their helmets on the shelf
  [w / 2 - 0.36, w / 2 - 0.18].forEach((x) => L.push(RKP(CYL(0.075, 0.075, 0.52, 14), 'dcRed', x, 0.32, 0.02), RKP(CYL(0.03, 0.03, 0.08, 8), 'gunDark', x, 0.62, 0.02)));
  L.push(RKP(BOX(0.4, 0.6, 0.02), 'gunDark', w / 2 - 0.27, 1.35, -d / 2 + 0.04)); const r = mulberry(61); for (let k = 0; k < 6; k++) L.push(RKP(BOX(0.04, 0.12 + r() * 0.15, 0.02), r() < 0.4 ? 'hazard' : 'steel', w / 2 - 0.42 + k * 0.06, 1.35 + (r() - 0.5) * 0.2, -d / 2 + 0.06));
  L.push(RKP(BOX(0.3, 0.22, 0.12), 'sheet', w / 2 - 0.27, 0.9, -d / 2 + 0.09), RKP(BOX(0.08, 0.02, 0.004), 'dcRed', w / 2 - 0.27, 0.9, -d / 2 + 0.152), RKP(BOX(0.02, 0.08, 0.004), 'dcRed', w / 2 - 0.27, 0.9, -d / 2 + 0.152));
  return L; });
const rkBins = (w, d) => rkPiece(`bins:${f2(w)}:${f2(d)}`, () => { const L = [], bw = w / 3 - 0.04;
  ['binGreen', 'binBlue', 'gun'].forEach((sw, i) => { const x = -w / 2 + w / 6 + i * w / 3; L.push(RKP(RBOX(bw, 0.95, d - 0.04, 0.03), sw, x, 0.475, 0), RKP(RBOX(bw + 0.02, 0.05, d - 0.02, 0.015), 'gunDark', x, 0.97, 0), RKP(BOX(bw * 0.6, 0.02, 0.12), 'black', x, 0.996, 0.05),
    RKP(BOX(bw * 0.5, 0.14, 0.006), 'sheet', x, 0.72, d / 2 - 0.018), RKP(BOX(bw * 0.3, 0.03, 0.004), sw === 'gun' ? 'hazard' : sw, x, 0.72, d / 2 - 0.013)); });
  L.push(RKP(BOX(w, 0.2, 0.02), 'gunDark', 0, 1.6, -d / 2 + 0.01)); return L; });
const rkCompactor = (w, d) => rkPiece(`compactor:${f2(w)}:${f2(d)}`, () => { const H = STD.room.h, L = [RKP(BOX(w, 0.1, d), 'gunDark', 0, 0.05, 0), RKP(RBOX(w, 1.5, d - 0.04, 0.02), 'workPanel', 0, 0.85, -0.02)];
  for (let k = 0; k < Math.floor(w / 0.2); k++) L.push(RKP(BOX(0.1, 0.1, 0.008), k % 2 ? 'black' : 'hazard', -w / 2 + 0.1 + k * 0.2, 0.2, d / 2 - 0.036));
  L.push(RKP(RBOX(w * 0.55, 0.5, 0.04, 0.01), 'gun', -w / 8, 1.0, d / 2 - 0.04), RKP(BOX(0.3, 0.03, 0.03), 'steel', -w / 8, 1.2, d / 2 - 0.01), RKP(BOX(0.24, 0.34, 0.02), 'gunDark', w / 2 - 0.2, 1.15, d / 2 - 0.035),
    RKP(BOX(0.04, 0.02, 0.006), 'greenLed', w / 2 - 0.24, 1.26, d / 2 - 0.022), RKP(BOX(0.04, 0.02, 0.006), 'redLed', w / 2 - 0.16, 1.26, d / 2 - 0.022), RKP(CYL(0.035, 0.035, 0.02, 12), 'dcRed', w / 2 - 0.2, 1.08, d / 2 - 0.02, { rx: Math.PI / 2 }),
    RKP(BOX(0.55, H - 1.6, 0.5), 'pipe', -w / 8, 1.6 + (H - 1.6) / 2, -d / 2 + 0.28), RKP(BOX(0.6, 0.06, 0.55), 'gunDark', -w / 8, 1.62, -d / 2 + 0.28));
  return L; });
const rkTable = (w, d) => rkPiece(`table:${f2(w)}:${f2(d)}`, () => [RKP(RBOX(w, 0.04, d, 0.02), { rg: 'wood', proj: 'xz' }, 0, 0.75, 0), RKP(BOX(w * 0.55, 0.68, 0.12), 'gun', 0, 0.38, 0), RKP(BOX(w * 0.7, 0.04, 0.5), 'gunDark', 0, 0.02, 0),
  RKP(BOX(0.5, 0.01, 0.3), 'black', 0, 0.772, 0), RKP(new THREE.PlaneGeometry(0.46, 0.26), { rg: 'sys', proj: 'uv' }, 0, 0.778, 0, { rx: -Math.PI / 2 })]);

const RK_WK = {
  office: { wall: [[0.3, 'cabinet'], [0.75, 'wdesk'], [1, 'bookcase']], isl: [['meet', 1], ['deskpair', 99]], min: 40 },
  shop: { wall: [[0.3, 'dshelf'], [0.55, 'counter'], [1, 'dshelf']], isl: [['gondola', 99]], min: 25 },
  lab: { wall: [[0.2, 'cabinet'], [0.8, 'lbench'], [1, 'fhood']], isl: [['lisland', 99]], min: 40, floor: 'sciFloor', walls: 'sci' },
  store: { wall: [[1, 'rack']], isl: [['rack2', 99]], alt: 'crates', min: 28, work: true },
  mach: { wall: [[0.12, 'console'], [0.55, 'mcab'], [0.72, 'pipes'], [1, 'mcab']], isl: [['mblock', 99]], alt: 'tank', min: 40, work: true },
  wshop: { wall: [[0.15, 'console'], [0.7, 'wpeg'], [1, 'rack']], isl: [['wbench', 99]], alt: 'mblock', min: 40, work: true },
  dc: { wall: [[0.45, 'dcrack'], [0.6, 'console'], [1, 'dcrack']], isl: [['meet', 1]], min: 40, work: true },
  refuse: { wall: [[0.2, 'compactor'], [0.45, 'bins'], [0.6, 'rack'], [0.8, 'bins'], [1, 'compactor']], isl: [], min: 1e9, work: true },
};
const RK_WFIT = { cabinet: [0.9, 0.5], bookcase: [1.0, 0.4], wdesk: [1.4, 1.3], dshelf: [1.2, 0.5], counter: [2.0, 1.7], lbench: [1.8, 0.75], fhood: [1.3, 0.85], rack: [1.8, 0.6], rackS: [1.0, 0.5],
  mcab: [1.2, 0.8], console: [1.2, 0.6], pipes: [1.0, 0.45], wpeg: [2.0, 0.9], dcrack: [1.4, 0.6], bins: [1.6, 0.65], compactor: [1.4, 1.0] };
const RK_WFALL = { wdesk: ['cabinet', 'bookcase'], bookcase: ['cabinet'], dshelf: ['cabinet'], counter: ['dshelf', 'cabinet'], lbench: ['cabinet'], fhood: ['cabinet'], rack: ['rackS'], mcab: ['pipes', 'console'],
  console: ['pipes'], wpeg: ['rack', 'rackS'], dcrack: ['console', 'cabinet'], compactor: ['bins'], bins: ['cabinet'] };
// islands: [w, d of the piece, W, D the floor it takes with its chairs or stools]
const RK_ISL = { meet: [2.4, 1.0, 3.4, 2.4], deskpair: [1.4, 1.4, 1.6, 2.6], gondola: [1.4, 0.9, 1.4, 0.9], lisland: [2.4, 1.2, 2.4, 2.0], rack2: [2.4, 1.2, 2.4, 1.2], crates: [1.6, 1.2, 1.6, 1.2],
  mblock: [2.4, 1.6, 2.4, 1.6], tank: [1.4, 1.4, 1.4, 1.4], wbench: [2.0, 0.9, 2.4, 1.6] };
function rkWorkKind(s) {
  const t = s.type, id = s.id || ''; if (typeof RK_FX !== 'undefined' && RK_FX.rooms[id]) return RK_FX.rooms[id];
  if (t === 'office') return /shop/.test(id) ? 'shop' : 'office';
  if (t === 'machinery') return /fab|coil|fmaint/.test(id) ? 'wshop' : 'mach';
  return t === 'lab' || t === 'store' || t === 'dc' || t === 'refuse' ? t : null;
}
// the room's long axis (its longest wall) and its extent along it and across
function rkAxes(wp) {
  const n = wp.length; let ax = [1, 0], bl = 0; for (let i = 0; i < n; i++) { const A = wp[i], Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (L > bl) { bl = L; ax = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L]; } }
  const ny = [-ax[1], ax[0]], e = [1e9, -1e9, 1e9, -1e9]; wp.forEach((p) => { const a = p[0] * ax[0] + p[1] * ax[1], b = p[0] * ny[0] + p[1] * ny[1]; e[0] = Math.min(e[0], a); e[1] = Math.max(e[1], a); e[2] = Math.min(e[2], b); e[3] = Math.max(e[3], b); });
  return { ax, ny, e, at: (a, b) => [ax[0] * a + ny[0] * b, ax[1] * a + ny[1] * b] };
}
const rkArea = (P) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); };
// a rectangle well inside the room: its corners and edge midpoints
const rkRectIn = (Q, inside) => Q.every(inside) && Q.every((p, i) => { const q = Q[(i + 1) % 4]; return inside([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); });
function rkIslands(R, spec, placed, inside, lane) {
  const out = []; if (!spec.isl.length || rkArea(R.wp) < spec.min) return out;
  const X = rkAxes(R.wp), { ax, ny, e } = X, dW = R.dW;
  const fronts = placed.filter((o) => o.k !== 'alc').map((o) => rkRect([o.c[0] + o.nI[0] * (o.d / 2 + 0.45), o.c[1] + o.nI[1] * (o.d / 2 + 0.45)], o.t, o.nI, o.w, 0.9));
  spec.isl.forEach(([k, max]) => { const [, , W, D] = RK_ISL[k]; let cnt = 0;
    const nb = Math.max(0, Math.floor((e[3] - e[2] - 1.8 + 1.3) / (D + 1.3))), na = Math.max(0, Math.floor((e[1] - e[0] - 1.8 + 1.1) / (W + 1.1)));
    const b0 = e[2] + (e[3] - e[2] - (nb * (D + 1.3) - 1.3)) / 2 + D / 2, a0 = e[0] + (e[1] - e[0] - (na * (W + 1.1) - 1.1)) / 2 + W / 2;
    for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { if (cnt >= max || out.length >= 40) return;
      const c = X.at(a0 + i * (W + 1.1), b0 + j * (D + 1.3));
      if (!inside(c) || !rkRectIn(rkRect(c, ax, ny, W + 1.6, D + 1.6), inside)) continue;
      const Qk = rkRect(c, ax, ny, W + 0.4, D + 0.4), Qa = rkRect(c, ax, ny, W + 2.0, D + 2.0);
      if (placed.some((o) => rkOverlap(Qk, o.Q)) || fronts.some((F) => rkOverlap(Qk, F)) || out.some((o) => rkOverlap(Qa, o.Q)) || rkOverlap(Qk, lane) || Math.hypot(c[0] - dW[0], c[1] - dW[1]) < 2.4) continue;
      const kk = spec.alt && (i + j) % 3 === 2 ? spec.alt : k, [w, d] = RK_ISL[kk];
      out.push({ k: kk, c, t: ax, nI: ny, w, d, Q: rkRect(c, ax, ny, W, D) }); cnt++; } });
  return out;
}
// a fitting into the room's buffers, and its collision
function rkWorkPut(R, B, o) {
  if (/^(console|mcab|lbench|fhood|counter|wdesk|deskpair|mblock|dcrack|wpeg|wbench|meet|compactor|lisland|pipes)$/.test(o.k) && (R.hits = R.hits || []).filter((h) => h.k === 'work').length < 8) R.hits.push({ k: 'work', p: [o.c[0], 1.1, o.c[1]] });
  const ryOf = (f) => Math.atan2(f[0], f[1]), ry = ryOf(o.nI), nI = o.nI, c = o.c, off = (k) => [c[0] + nI[0] * k, c[1] + nI[1] * k], neg = [-nI[0], -nI[1]];
  const put = (piece, p, r) => rkPlace(B, piece, p[0], 0, p[1], r === undefined ? ry : r), obs = (p, w, d) => rkObsRect(R, p, o.t, nI, w, d);
  const cScr = /^(carto|torpedo|magazine|armory|security|ready)$/.test(R.kind || '') ? 'chartScr' : /^(lab|aid|hydro)$/.test(R.kind || '') ? 'labScr' : 'sys';
  const P = { cabinet: () => rkCabinet(o.w, o.d), bookcase: () => rkBookcase(o.w, o.d), dshelf: () => rkDisplayShelf(o.w, o.d), counter: () => rkCounter(o.w, o.d), lbench: () => rkLabBench(o.w, o.d),
    fhood: () => rkFumeHood(o.w, o.d), rack: () => rkRack(o.w, o.d), rackS: () => rkRack(o.w, o.d), rack2: () => rkRack2(o.w, o.d), crates: () => rkCrates(o.w, o.d), mcab: () => rkMachCab(o.w, o.d),
    console: () => rkConsole(o.w, o.d, cScr), pipes: () => rkPipes(o.w, o.d), mblock: () => rkMachBlock(o.w, o.d), tank: () => rkTank(o.w), wbench: () => rkWorkbench(o.w, o.d, false), wpeg: () => rkWorkbench(o.w, o.d, true),
    dcrack: () => rkDcRack(o.w, o.d), bins: () => rkBins(o.w, o.d), compactor: () => rkCompactor(o.w, o.d), gondola: () => rkGondola(o.w, o.d), lisland: () => rkLabIsland(o.w, 1.2) };
  // local glow pools from bars, armchairs, carrels, grow beds & lab benches
  if (/^(bar|arm|carrels)$/.test(o.k)) R.lights.push([c[0], c[1], o.k === 'bar' ? 0.55 : 0.34, 1]);
  else if (o.k === 'grow') R.lights.push([c[0], c[1], 0.42, 1]);
  else if (/^(lbench|lisland|bio)$/.test(o.k)) R.lights.push([c[0], c[1], 0.28, -1]);
  if (o.k === 'wdesk') { const p = off(-o.d / 2 + 0.35); put(rkDesk(o.w, 0.7), p); put(rkChair(), off(-o.d / 2 + 0.95), ryOf(neg)); obs(p, o.w, 0.7); return; }
  if (o.k === 'deskpair') { [1, -1].forEach((sd) => { const f = [nI[0] * sd, nI[1] * sd]; put(rkDesk(o.w, 0.7), off(sd * 0.35), ryOf(f)); put(rkChair(), off(sd * 0.98), ryOf([-f[0], -f[1]])); });
    rkBox(B, 'uph', c[0], 0.83, c[1], o.w, 1.66, 0.04, ry); obs(c, o.w, 1.4); return; }
  if (o.k === 'meet') { put(rkTable(o.w, o.d), c); [-0.8, 0, 0.8].forEach((a) => [1, -1].forEach((sd) => { const p = [c[0] + o.t[0] * a + nI[0] * sd * 0.82, c[1] + o.t[1] * a + nI[1] * sd * 0.82]; put(rkChair(), p, ryOf([-nI[0] * sd, -nI[1] * sd])); }));
    obs(c, o.w, o.d); return; }
  if (o.k === 'lisland') { put(P.lisland(), c); obs(c, o.w, 1.2); return; }
  put(P[o.k] ? P[o.k]() : RK_FX.piece[o.k](o, R), c); obs(c, o.w, o.d);
}
// corridor alcoves let into this room's wall: a boxed-out casing round each on the room side, kept clear
function rkAlcoves(R, B, H) {
  const out = [], A = (typeof SHELL !== 'undefined' && SHELL[R.n] && SHELL[R.n].kitAlcoves) || [];
  A.forEach((a) => { const nn = a.n, t = [-nn[1], nn[0]], dep = a.d + 0.12, c = [a.x - nn[0] * dep / 2, a.z - nn[1] * dep / 2], into = [-nn[0], -nn[1]], Q = rkRect(c, t, into, 2.7, dep);
    if (!Q.concat([c]).some((p) => rkIn(R, p[0], p[1]))) return;
    const ry = Math.atan2(nn[0], nn[1]), bk = [a.x - nn[0] * (a.d + 0.065), a.z - nn[1] * (a.d + 0.065)];
    rkBox(B, 'workPanel', bk[0], H / 2, bk[1], 2.74, H, 0.1, ry);
    [-1, 1].forEach((sd) => { const p = [c[0] + t[0] * sd * 1.35, c[1] + t[1] * sd * 1.35]; rkBox(B, 'workPanel', p[0], H / 2, p[1], 0.04, H, dep, ry); });
    rkBox(B, 'gunDark', bk[0] - nn[0] * 0.052, 0.06, bk[1] - nn[1] * 0.052, 2.74, 0.12, 0.004, ry);
    rkObsRect(R, c, t, into, 2.7, dep); out.push({ k: 'alc', Q, c, t, nI: into, w: 2.7, d: dep }); });
  return out;
}
// ceiling lights on a grid along the room's long axis, each well inside the walls
function rkGridLights(R, B, H, inside) {
  const X = rkAxes(R.wp), { ax, ny, e } = X, na = Math.max(1, Math.floor((e[1] - e[0] - 1.0) / 2.6) + 1), nb = Math.max(1, Math.floor((e[3] - e[2] - 1.0) / 2.4) + 1);
  const a0 = (e[0] + e[1]) / 2 - (na - 1) * 1.3, b0 = (e[2] + e[3]) / 2 - (nb - 1) * 1.2; let lit = 0;
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const p = X.at(a0 + i * 2.6, b0 + j * 2.4); if (!rkRect(p, ax, ny, 1.6, 1.0).every(inside)) continue; rkPlace(B, rkCeilLight(1.1, 0.42), p[0], H, p[1], Math.atan2(ax[0], ax[1])); R.lights.push([p[0], p[1], 1]); lit++; }
  if (!lit) { const c = R.wp.reduce((a, p) => [a[0] + p[0] / R.wp.length, a[1] + p[1] / R.wp.length], [0, 0]); rkPlace(B, rkDownlight(), c[0], H, c[1], 0); R.lights.push([c[0], c[1], 0.6]); }
  return lit;
}
function rkWork(R, B, kind) {
  R.kind = kind;
  const spec = RK_WK[kind], H = STD.room.h, alc = rkAlcoves(R, B, H), pre = spec.centre ? spec.centre(R, B, H) || [] : []; // (a feature laid out first: fitout.js)
  const { placed, inside, lane } = rkAlong(R, spec.wall, RK_WFIT, RK_WFALL, alc.concat(pre));
  const wall = placed.filter((o) => o.k !== 'alc'), isl = rkIslands(R, spec, placed, inside, lane);
  wall.concat(isl).forEach((o) => rkWorkPut(R, B, o));
  R.fit = wall.map((o) => o.k); R.isl = isl.map((o) => o.k); R.alc = alc.length;
  rkGridLights(R, B, H, inside);
}

// red alert on all room screens: save & paint RED ALERT banner across all 6 LCARS screen regions in one upload
function rkAlertScreens(red) {
  const A = RK.A; if (!A || A.red === red) return; A.red = red; const gc = A.c.getContext('2d'), ge = A.e.getContext('2d');
  const keys = ['screen', 'sys', 'labScr', 'chartScr', 'shopScr', 'cinemaScr'];
  if (!A.save) A.save = keys.map((k) => { const [x, y, w, h] = RK_REGIONS[k]; return [x, y, w, h, gc.getImageData(x, y, w, h), ge.getImageData(x, y, w, h)]; });
  const B = [['RED ALERT · ALL HANDS', 'RA-01', [['CONDITION', 'RED ALERT · ALL DECKS'], ['ORDERS', 'REPORT TO YOUR BATTLE STATION'], ['SHIP', 'SHIELDS UP · WEAPONS ARMED']]],
    ['COMBAT READINESS', 'RA-02', [['POWER', 'EPS ROUTED TO COMBAT SYSTEMS'], ['STATIONS', 'MANNED AND READY'], ['DAMAGE CTRL', 'PARTIES STANDING BY']]]];
  A.save.forEach(([x, y, w, h, ic, ie], i) => { gc.putImageData(ic, x, y); ge.putImageData(ie, x, y);
    if (red) [gc, ge].forEach((q) => { const b = B[i % B.length]; if (typeof ckScrBoard === 'function') ckScrBoard(q, x, y, w, h, CK_SCR_PAL.red, b[0], b[1], 3 + (i % 2), b[2]); else ckAlertPaint(q, x, y, w, h, false); }); });
  A.map.needsUpdate = A.em.needsUpdate = true;
}
// ---------- life in the rooms (Nov 30, Designer's picks): cabin desk terminals, wall replicators, working screens ----------
// One template per kind, filled in with the room's own name, deck and people (seeded from its id, so a room always shows
// the same crew until stage I gives the ship a real roster). Stations are made when a room is first built: rk:<id>:desk
// (cabins, guest suites, quads), rk:<id>:repl (cabins, guest suites, quads, offices), rk:<id> (every working room's
// screens). Hit boxes ride in the room's group, so they work only while you can see the room.
const RK_RANKS = ['Crewman', 'Crewman', 'Petty Officer', 'Petty Officer', 'Chief Petty Officer', 'Ensign', 'Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander'];
const RK_MRANKS = ['Private', 'Private', 'Lance Corporal', 'Corporal', 'Sergeant', 'Staff Sergeant'];
const RK_FIRST = ['A.', 'B.', 'C.', 'D.', 'E.', 'F.', 'G.', 'H.', 'J.', 'K.', 'L.', 'M.', 'N.', 'P.', 'R.', 'S.', 'T.', 'V.', 'W.', 'Y.'];
const RK_LAST = ['Okafor', 'Reyes', 'Lindqvist', 'Tanaka', 'Haddad', 'Novak', 'Mbeki', 'Castillo', 'Ivanova', 'Brennan', 'Sato', 'Dubois', 'Kowalski', 'Achebe', 'Moreau', 'Park', 'Fitzgerald', 'Nakamura', 'Alvarez', 'Petrov', 'Osei', 'Larsen', 'Quinn', 'Varga', 'Mendez', 'Holloway', 'Chen', 'Abara', 'Sorensen', 'Ruiz', 'Kaur', 'Whitfield', 'Ferreira', 'Yildiz', 'Duarte', 'Hale', 'Nair', 'Vasquez', 'Tremblay', 'Kimura'];
const RK_DEPTS = ['Engineering', 'Operations', 'Security', 'Science', 'Medical', 'Flight control', 'Tactical', 'Damage control', 'Communications', 'Supply'];
const rkSeed = (id) => { let h = 2166136261; for (const ch of id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return mulberry(h >>> 0); };
function rkPeople(s) {
  const r = rkSeed(s.id || s.n), mar = s.type === 'mquad', k = s.type === 'guest' ? 0 : s.type === 'quad' || mar ? 4 : Math.max(1, s.b || 1), pick = (A) => A[Math.floor(r() * A.length)];
  return Array.from({ length: k }, () => ({ rank: pick(mar ? RK_MRANKS : RK_RANKS), name: pick(RK_FIRST) + ' ' + pick(RK_LAST), dept: mar ? 'Marines' : pick(RK_DEPTS), watch: ['Alpha', 'Beta', 'Gamma'][Math.floor(r() * 3)] }));
}
const RK_LOGS = [(p) => `Personal log. Double shift in ${p.dept.toLowerCase()} again. Slept through the chime, made it with a minute to spare.`,
  (p) => `Personal log. Letter from home came in with the last relay packet. Saving it for after ${p.watch} watch.`,
  (p) => `Personal log. Qualified on the new damage-control drill today. The chief said "adequate". I'll take it.`,
  (p) => `Personal log. Somebody in this section keeps ordering cinnamon tea at 0300. The whole corridor smells of it.`,
  (p) => `Personal log. Watched the stars go by from the aft viewport on my break. Still not used to it.`];
const rkShip = () => { const st = typeof simStats === 'function' && sim ? simStats() : null, sys = typeof sysCur === 'function' ? sysCur() : null;
  return [['Condition', state.alert[0].toUpperCase() + state.alert.slice(1)], ['Ship', state.speed === 'warp' ? 'At warp' + (sys ? ', heading for ' + sysCur().star : '') : sys ? 'In the ' + sys.star + ' system' : 'Holding']]
    .concat(st ? [['Hull', Math.round(st.hull) + '%'], ['Reactor', Math.round(st.reactor) + '%']] : []); };
function rkDeskStation(R) {
  const s = R.s, P = rkPeople(s), key = 'rklog:' + s.id; return { title: R.name, role: 'Deck ' + R.n + ' · personal terminal', panel: () => {
    const i = state[key] || 0, p = P[i % Math.max(1, P.length)];
    const read = P.length ? P.map((q, j) => [P.length > 1 ? 'Berth ' + (j + 1) : 'Assigned', `${q.rank} ${q.name}, ${q.dept}, ${q.watch} watch`]) : [['Assigned', 'Guest quarters: vacant, made up for the next arrival']];
    return { read: read.concat(rkShip()), note: p ? RK_LOGS[(i + (s.id.length % 5)) % RK_LOGS.length](p) : 'Welcome aboard the USS Santa Fe. Your steward can be reached from this terminal.',
      acts: [{ label: 'Next log entry', disabled: !p, fn: () => { state[key] = i + 1; renderPanel(); } }, { label: 'Find my way', fn: () => { closePanel(); if (typeof navOpen === 'function') navOpen(); } }] }; } };
}
const RK_MENU = { live: ['Coffee, black', 'Tea, Earl Grey, hot', 'Water, cold', 'Soup of the day', 'Ration bar, chocolate'], office: ['Coffee, black', 'Tea, green', 'Water, cold', 'Ration bar'] };
function rkReplStation(R, menu) {
  const key = 'rkcup:' + R.s.id; return { title: 'Replicator', role: R.name + ' · Deck ' + R.n, panel: () => ({ read: [['Last order', state[key] || 'None'], ['Reserve', state.alert === 'red' ? 'Rationed at Red Alert' : '92%']],
    note: 'A wall replicator. What you order appears in the niche.', acts: menu.map((n) => ({ label: n, on: state[key] === n, disabled: state.alert === 'red' && /Soup|bar/.test(n), fn: () => { state[key] = n; beep([660, 990], 0.08, 0.04); toast(`${n}. Ready in the niche.`, 'Replicator'); renderPanel(); } })) }) };
}
// the working screens: one readout per kind of room, with that room's name and live ship readings
function rkWorkStation(R) {
  const s = R.s, k = R.kind, r = rkSeed(s.id || s.n), pct = () => 40 + Math.floor(r() * 55), P = rkPeople({ id: s.id + 'w', b: 3 }), red = () => state.alert === 'red', yel = () => state.alert === 'yellow';
  const sysName = s.n.replace(/[,(].*$/, '').replace(/\b(room|plant|bay|station|stores?)\b/gi, '').trim() || s.n, ld = pct(), inv = pct(), exp = 1 + Math.floor(r() * 5), rep = 2 + Math.floor(r() * 7), item = 1000 + Math.floor(r() * 8999);
  const duty = () => P.map((q) => `${q.rank} ${q.name}`).slice(0, red() ? 3 : 2).join('; ');
  const ship = () => (typeof simStats === 'function' && sim ? simStats() : { hull: 100, reactor: 100 });
  const T = {
    office: () => ({ role: 'Department office', read: [['On duty', duty()], ['Reports', (state['rkrep:' + s.id] ?? rep) ? (state['rkrep:' + s.id] ?? rep) + ' waiting' : 'All filed'], ['Condition', state.alert[0].toUpperCase() + state.alert.slice(1)]], note: 'Duty rosters, reports and requisitions for the department.',
      acts: [{ label: 'File a report', disabled: !(state['rkrep:' + s.id] ?? rep), fn: () => { state['rkrep:' + s.id] = Math.max(0, (state['rkrep:' + s.id] ?? rep) - 1); toast('Report filed.', s.n); renderPanel(); } }] }),
    shop: () => ({ role: 'Ship’s services', read: [['Open', red() ? 'Closed for Red Alert' : 'Open, ' + (yel() ? 'essential services only' : 'all watches')], ['Attending', P[0].rank + ' ' + P[0].name], ['Orders waiting', String(exp)]], note: 'Crew services counter. Orders are charged to your ration of replicator credits.',
      acts: [{ label: 'Place an order', disabled: red(), fn: () => toast('Order placed. Ready by the end of the watch.', s.n) }] }),
    lab: () => ({ role: 'Science lab', read: [['Experiments', red() ? 'All secured for Red Alert' : exp + ' running'], ['Sensor feed', state.scanning ? 'Live from the long-range scan' : 'Standing by'], ['Containment', 'Nominal'], ['On duty', duty()]], note: 'Experiments, samples and sensor analysis.',
      acts: [{ label: 'Request a scan', fn: () => toast(state.scanning ? 'A scan is already running.' : 'Request sent to the bridge science station.', s.n) }] }),
    store: () => ({ role: 'Stores', read: [['Stock', inv + '% of capacity'], ['Next issue', red() ? 'Damage-control stores only' : 'At the turn of the watch'], ['Storekeeper', P[0].rank + ' ' + P[0].name]], note: 'Racks are numbered by bay; the computer keeps the inventory.',
      acts: [{ label: 'Find an item', fn: () => { const b = 1 + Math.floor(Math.random() * 12), sh = 1 + Math.floor(Math.random() * 4); toast(`Item ${item}: rack ${b}, shelf ${sh}.`, s.n); } }] }),
    mach: () => { const st = ship(), load = Math.min(100, Math.round(ld * (state.speed === 'warp' ? 1.3 : 1) * (red() ? 1.25 : 1))); return { role: 'Machinery space', read: [['System', sysName], ['Load', load + '%'], ['Reactor', Math.round(st.reactor) + '%'], ['Status', st.hull < 60 ? 'Running on backup' : red() ? 'Full readiness' : 'Nominal'], ['On watch', duty()]],
      note: 'Plant readings for this space. Faults go straight to the damage-control board in main engineering.', acts: [{ label: 'Run a diagnostic', fn: () => { beep([880, 1320], 0.06, 0.03); toast(`${sysName}: level 3 diagnostic, no faults.`, 'Engineering'); } }] }; },
    wshop: () => ({ role: 'Workshop', read: [['Work orders', rep + ' open'], ['Fabricators', red() ? 'Damage-control parts first' : 'Running'], ['On duty', duty()]], note: 'Parts and repairs for the whole ship.',
      acts: [{ label: 'Next work order', fn: () => toast(`Work order ${item}: replace a coupling, Deck ${2 + Math.floor(Math.random() * 7)}.`, s.n) }] }),
    dc: () => { const st = ship(); return { role: 'Damage control', read: [['Repair party', red() ? 'Mustered, ready to deploy' : yel() ? 'Standing by' : 'Off watch, on call'], ['Hull', Math.round(st.hull) + '%'], ['Suits', '4 of 4 ready'], ['Party leader', P[0].rank + ' ' + P[0].name]],
      note: 'A repair party station: suits, tools, extinguishers and first aid.', acts: [{ label: 'Muster drill', fn: () => toast('Repair party, muster at your station. This is a drill.', 'Damage control') }] }; },
    refuse: () => ({ role: 'Refuse and recycling', read: [['Bins', inv + '% full'], ['Reclaimed this watch', (20 + exp * 11) + ' kg'], ['Compactor', 'Ready']], note: 'Everything goes back to the reclamation plant.',
      acts: [{ label: 'Run the compactor', fn: () => { beep([220, 180], 0.12, 0.05); toast('Compacting.', s.n); } }] }),
  };
  const FX = typeof RK_FX !== 'undefined' && RK_FX.info[k]; if (FX) T[k] = () => ({ role: FX.role, read: [['Condition', state.alert[0].toUpperCase() + state.alert.slice(1)]], note: FX.note, acts: [] });
  return { title: R.name, get role() { return (T[k] || T.office)().role + ' · Deck ' + R.n; }, panel: () => (T[k] || T.office)() };
}
// a wall replicator by the door, where nothing stands in front of it
const rkReplicator = () => rkPiece('repl', () => { const L = [RKP(RBOX(0.62, 0.8, 0.2, 0.02), 'gun', 0, 1.42, 0), RKP(BOX(0.46, 0.34, 0.12), 'black', 0, 1.34, 0.045), RKP(BOX(0.42, 0.012, 0.1), 'glowCool', 0, 1.5, 0.05), RKP(BOX(0.36, 0.015, 0.1), 'steel', 0, 1.18, 0.05)];
  L.push(RKP(new THREE.PlaneGeometry(0.4, 0.14), { rg: 'screen', proj: 'uv' }, 0, 1.68, 0.101), RKP(BOX(0.44, 0.012, 0.006), 'peach', 0, 1.78, 0.1)); return L; });
function rkReplPlace(R, B) {
  const nW = [R.d.n[1], R.d.n[0]], nIn = [-nW[0], -nW[1]], t = [-nIn[1], nIn[0]];
  for (const s of [1.0, -1.0, 1.45, -1.45, 1.9, -1.9]) {
    const p = [R.dW[0] + t[0] * s + nIn[0] * 0.17, R.dW[1] + t[1] * s + nIn[1] * 0.17], f = [p[0] + nIn[0] * 0.45, p[1] + nIn[1] * 0.45];
    const edge = [-0.35, 0.35].every((e) => rkIn(R, p[0] + t[0] * e + nIn[0] * 0.05, p[1] + t[1] * e + nIn[1] * 0.05));
    if (!edge || !rkIn(R, f[0], f[1]) || R.obs.some((o) => Math.hypot(o.x - f[0], o.z - f[1]) < o.r + 0.35 || Math.hypot(o.x - p[0], o.z - p[1]) < o.r + 0.4)) continue;
    rkPlace(B, rkReplicator(), p[0], 0, p[1], Math.atan2(nIn[0], nIn[1])); return [p[0], 1.4, p[1]];
  }
  return null;
}
// after a room is built: its stations and the hit boxes that open them
function rkInteract(R, B) {
  const s = R.s, id = s.id || s.n, live = ['cabin', 'guest', 'quad', 'mquad'].includes(s.type), hits = R.hits || [];
  if (live) STATIONS['rk:' + id + ':desk'] = rkDeskStation(R);
  if (live || R.kind === 'office') { const p = rkReplPlace(R, B); if (p) { hits.push({ k: 'repl', p }); STATIONS['rk:' + id + ':repl'] = rkReplStation(R, live ? RK_MENU.live : RK_MENU.office); } }
  if (R.kind) STATIONS['rk:' + id] = rkWorkStation(R);
  R.hitList = hits.slice(0, 10);
}
function rkHits(R) {
  const id = R.s.id || R.s.n; (R.hitList || []).forEach((h) => { if (h.st) { if (STATIONS[h.st]) addHit(BOX(...h.s), { station: h.st }, R.g, h.p[0], h.p[1], h.p[2]); return; } // (a hero room's own stations)
    const st = h.k === 'desk' ? 'rk:' + id + ':desk' : h.k === 'repl' ? 'rk:' + id + ':repl' : 'rk:' + id;
    if (STATIONS[st]) addHit(BOX(h.k === 'repl' ? 0.7 : 0.9, h.k === 'repl' ? 0.9 : 1.0, h.k === 'repl' ? 0.5 : 0.9), { station: st }, R.g, h.p[0], h.p[1], h.p[2]); });
}

// ---------- shaped light (light pass part 1, Nov 30) ----------
// The deck's light is one even recipe (deckshell.js deckShellLight). A room's own light is worked out once, as it is
// built, into the vertex colours of its merged meshes, so it costs nothing to draw: a pool under each ceiling fixture
// that falls off across the floor and scallops down the walls, a ceiling lit only by what bounces up, shade where
// walls meet the floor and the ceiling, in the corners and under and round the furniture. Direct light is a little warm
// and what's left a little cool. The shell (floor, ceiling, walls) is cut into pieces of about half a metre first, so
// the colours have points to sit on (rkSplit).
function rkSplit(D, L) {
  const p = D.p, n = D.n, u = D.u, L2 = L * L, V = [], P = [], N = [], U = []; let nx = 0, ny = 0, nz = 0; // V: a pool of points (x, y, z, u, v)
  const mid = (i, j) => { i *= 5; j *= 5; V.push((V[i] + V[j]) / 2, (V[i + 1] + V[j + 1]) / 2, (V[i + 2] + V[j + 2]) / 2, (V[i + 3] + V[j + 3]) / 2, (V[i + 4] + V[j + 4]) / 2); return V.length / 5 - 1; };
  const long = (i, j) => { i *= 5; j *= 5; const dx = V[i] - V[j], dy = V[i + 1] - V[j + 1], dz = V[i + 2] - V[j + 2]; return dx * dx + dy * dy + dz * dz > L2; };
  const out = (i) => { i *= 5; P.push(V[i], V[i + 1], V[i + 2]); N.push(nx, ny, nz); U.push(V[i + 3], V[i + 4]); };
  // (an edge is cut at its middle whenever it is longer than L, whichever triangle it is seen from, so neighbours agree)
  const go = (a, b, c, dep) => {
    const ab = dep < 8 && long(a, b), bc = dep < 8 && long(b, c), ca = dep < 8 && long(c, a), k = ab + bc + ca, d = dep + 1;
    if (!k) { out(a); out(b); out(c); return; }
    if (k === 3) { const m1 = mid(a, b), m2 = mid(b, c), m3 = mid(c, a); go(a, m1, m3, d); go(m1, b, m2, d); go(m3, m2, c, d); go(m1, m2, m3, d); return; }
    if (k === 1) { if (bc) { const t = a; a = b; b = c; c = t; } else if (ca) { const t = c; c = b; b = a; a = t; } const m = mid(a, b); go(a, m, c, d); go(m, b, c, d); return; }
    if (!ab) { const t = c; c = b; b = a; a = t; } else if (!ca) { const t = a; a = b; b = c; c = t; } // two cut: turned so the whole edge is b-c
    const m1 = mid(a, b), m3 = mid(c, a); go(a, m1, m3, d); go(m1, b, c, d); go(m1, c, m3, d);
  };
  for (let i = 0; i < p.length; i += 9) { const j = i / 3 * 2; V.length = 0; for (let k = 0; k < 3; k++) V.push(p[i + k * 3], p[i + k * 3 + 1], p[i + k * 3 + 2], u[j + k * 2], u[j + k * 2 + 1]);
    nx = n[i]; ny = n[i + 1]; nz = n[i + 2]; go(0, 1, 2, 0); }
  D.p = P; D.n = N; D.u = U;
}
// Per-room-family lighting moods: subtle TNG warmth and clear variety across spaces, always bright and readable.
// Local glow pools (R.lights[i][3]: 1 = warm lamp/bar/altar, -1 = cool aqua/lab glow) blend gently at zero runtime cost.
const RK_LIGHT = { IP: 2.0, AMB: 0.27, WARM: [1.06, 1.0, 0.9], COOL: [0.95, 0.98, 1.05], MAX: 0.85, STEP: 0.7 };
const RK_MOODS = {
  cabin: { IP: 2.02, AMB: 0.28, WARM: [1.08, 1.01, 0.90], COOL: [0.95, 0.97, 1.03], MAX: 0.86, STEP: 0.7 },
  hosp:  { IP: 2.08, AMB: 0.26, WARM: [1.12, 1.00, 0.85], COOL: [0.94, 0.94, 1.00], MAX: 0.86, STEP: 0.7 },
  sci:   { IP: 2.05, AMB: 0.29, WARM: [0.99, 1.02, 1.06], COOL: [0.92, 0.98, 1.05], MAX: 0.85, STEP: 0.7 },
  work:  { IP: 2.15, AMB: 0.24, WARM: [1.04, 1.02, 0.97], COOL: [0.90, 0.95, 1.04], MAX: 0.86, STEP: 0.7 },
  aqua:  { IP: 2.00, AMB: 0.27, WARM: [0.96, 1.04, 1.07], COOL: [0.86, 1.00, 1.08], MAX: 0.86, STEP: 0.7 },
  wet:   { IP: 1.98, AMB: 0.28, WARM: [1.02, 1.02, 0.99], COOL: [0.94, 0.98, 1.04], MAX: 0.84, STEP: 0.7 },
  dim:   { IP: 1.60, AMB: 0.21, WARM: [1.08, 0.99, 0.88], COOL: [0.89, 0.93, 1.02], MAX: 0.79, STEP: 0.7 },
};
function rkMoodKey(R) {
  const k = R.kind || '', t = (R.s && R.s.type) || '';
  if (k === 'pool') return 'aqua';
  if (t === 'washroom' || t === 'restroom') return 'wet';
  if (k === 'theatre' || k === 'holo') return 'dim';
  if (/^(lounge|arrivals|cafe|bar|games|music|library|chapel)$/.test(k)) return 'hosp';
  if (/^(lab|carto|aid|hydro)$/.test(k)) return 'sci';
  if (/^(store|mach|wshop|dc|refuse|torpedo|magazine|armory|range|cargo|brig|gym|tport)$/.test(k)) return 'work';
  return 'cabin';
}
function rkShade(R, B, M) {
  const H = STD.room.h, wp = R.wp, nw = wp.length, Ls = R.lights, Rc = R.rects;
  const { IP, AMB, WARM, COOL, MAX, STEP } = RK_MOODS[R.mood || 'cabin'] || RK_LIGHT;
  const x0 = R.bb[0] - 0.1, z0 = R.bb[2] - 0.1, NX = Math.ceil((R.bb[1] - R.bb[0] + 0.2) / STEP) + 1, NZ = Math.ceil((R.bb[3] - R.bb[2] + 0.2) / STEP) + 1, NY = 4, y0 = 0.03, dy = (H - 0.06) / (NY - 1);
  const G = new Float32Array(NX * NZ * NY * 5), Bn = new Float32Array(NX * NZ), Tint = new Float32Array(NX * NZ);
  for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) { const x = x0 + ix * STEP, z = z0 + iz * STEP; let bo = 0, tt = 0;
    for (let l = 0; l < Ls.length; l++) { const q = Ls[l], dx = q[0] - x, dz = q[1] - z, h2 = dx * dx + dz * dz; bo += q[2] / (h2 + 2.2);
      if (q[3]) tt += q[3] * q[2] / (h2 + 1.4);
      if (h2 > 50) continue;
      for (let iy = 0; iy < NY; iy++) { const ddy = H - 0.03 - (y0 + iy * dy), r2 = h2 + ddy * ddy, r = Math.sqrt(r2), cl = ddy / r, a = IP * q[2] * cl * Math.sqrt(Math.sqrt(cl)) / ((r2 + 0.5) * r), o = ((iz * NX + ix) * NY + iy) * 5;
        G[o] += a * ddy; if (dx > 0) G[o + 1] += a * dx; else G[o + 2] -= a * dx; if (dz > 0) G[o + 3] += a * dz; else G[o + 4] -= a * dz; } }
    Bn[iz * NX + ix] = bo; Tint[iz * NX + ix] = Math.max(-0.6, Math.min(0.6, tt)); }
  const SX = NY * 5, SZ = NX * NY * 5, iS = 1 / STEP, iY = 1 / dy, mx = NX - 1.001, mz = NZ - 1.001, my = NY - 1.001;
  const wallD = (x, z) => { let best = 1e9; for (let i = 0; i < nw; i++) { const a = wp[i], b = wp[i + 1 === nw ? 0 : i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; if (t < 0) t = 0; else if (t > 1) t = 1;
    const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez; if (d < best) best = d; } return Math.sqrt(best); };
  const cornerD = (x, z) => { let best = 1e9; for (let i = 0; i < nw; i++) { const ex = x - wp[i][0], ez = z - wp[i][1], d = ex * ex + ez * ez; if (d < best) best = d; } return Math.sqrt(best); };
  const fitD = (x, z) => { let best = 1; for (let i = 0; i < Rc.length; i++) { const q = Rc[i], rx = x - q[0], rz = z - q[1]; let a = rx * q[2] + rz * q[3]; if (a < 0) a = -a; a -= q[6]; if (a > 0.8) continue; let b = rx * q[4] + rz * q[5]; if (b < 0) b = -b; b -= q[7]; if (b > 0.8) continue;
    if (a < 0) a = 0; if (b < 0) b = 0; const d = a * a + b * b; if (d < best) best = d; } return Math.sqrt(best); };
  const big = Math.max(1, Math.min(3, Math.sqrt((R.bb[1] - R.bb[0]) * (R.bb[3] - R.bb[2])) / 8));
  B.forEach((D, key) => {
    if (!D.p.length || key === 'glass') return; const mat = typeof key === 'string' ? M[key] : key; if (!mat || !mat.vertexColors) return;
    const kind = key === 'fit' ? 3 : key === 'ceil' ? 1 : typeof key === 'string' ? 0 : 2;
    if (kind !== 3) rkSplit(D, (kind === 0 ? 0.66 : kind === 1 ? 1.3 : 0.8) * big);
    const p = D.p, n = D.n, C = D.c = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2], nx = n[i], ny = n[i + 1], nz = n[i + 2];
      let gx = (x - x0) * iS, gz = (z - z0) * iS, gy = (y - y0) * iY; if (gx < 0) gx = 0; else if (gx > mx) gx = mx; if (gz < 0) gz = 0; else if (gz > mz) gz = mz; if (gy < 0) gy = 0; else if (gy > my) gy = my;
      const ix = gx | 0, iz = gz | 0, iy = gy | 0, fx = gx - ix, fz = gz - iz, fy = gy - iy, o = ((iz * NX + ix) * NY + iy) * 5, ob = iz * NX + ix;
      let ao = 1, dir = 0, am = AMB;
      const tn = (Tint[ob] * (1 - fx) + Tint[ob + 1] * fx) * (1 - fz) + (Tint[ob + NX] * (1 - fx) + Tint[ob + NX + 1] * fx) * fz;
      if (kind === 0) { dir = rkTri(G, o, SX, SZ, fx, fy, fz); ao = 1 - 0.36 * Math.exp(-wallD(x, z) / 0.28); const f = fitD(x, z); if (f <= 0) { ao *= 0.40; dir *= 0.24; } else if (f < 0.8) { ao *= 1 - 0.60 * Math.exp(-f / 0.16); dir *= 1 - 0.62 * Math.exp(-f / 0.2); } }
      else { const bo = kind === 3 && (ny < -0.5 || y > H - 0.2) ? 0 : (Bn[ob] * (1 - fx) + Bn[ob + 1] * fx) * (1 - fz) + (Bn[ob + NX] * (1 - fx) + Bn[ob + NX + 1] * fx) * fz;
        if (kind === 1) { ao = 1 - 0.24 * Math.exp(-wallD(x, z) / 0.32); dir = 0.34 * bo; am = AMB * 0.83; }
        else { if (kind === 2) ao = (1 - 0.32 * Math.exp(-y / 0.22)) * (1 - 0.22 * Math.exp(-(H - y) / 0.18)) * (1 - 0.18 * Math.exp(-cornerD(x, z) / 0.32)); else { ao = y < 0.45 ? 0.68 + 0.32 * y / 0.45 : 1; if (ny < -0.5) ao *= 0.58; }
          if (kind === 2 || ny >= -0.5) { if (ny > 0.1) dir += ny * ny * rkTri(G, o, SX, SZ, fx, fy, fz); if (nx > 0.1) dir += nx * nx * rkTri(G, o + 1, SX, SZ, fx, fy, fz); else if (nx < -0.1) dir += nx * nx * rkTri(G, o + 2, SX, SZ, fx, fy, fz);
            if (nz > 0.1) dir += nz * nz * rkTri(G, o + 3, SX, SZ, fx, fy, fz); else if (nz < -0.1) dir += nz * nz * rkTri(G, o + 4, SX, SZ, fx, fy, fz); dir += (kind === 2 ? 0.1 : 0.08) * bo; } } }
      const wr = WARM[0] + tn * 0.14, wg = WARM[1] + (tn > 0 ? tn * 0.02 : -tn * 0.06), wb = WARM[2] - tn * 0.16;
      const a = am * ao, r = a * COOL[0] + dir * wr, g = a * COOL[1] + dir * wg, b = a * COOL[2] + dir * wb;
      C[i] = r < MAX ? r : MAX; C[i + 1] = g < MAX ? g : MAX; C[i + 2] = b < MAX ? b : MAX; }
  });
}
// ---------- architectural framing (zero extra draw calls: merged into the room's 'fit' buffer) ----------
// Adds physical wall pilasters/ribs (auto-skipping doors, corners and furniture), polygon-clipped ceiling beams framing
// the light fixtures, and floor zone accents (woven rugs in hospitality/cabins, safety aisle trim in work spaces).
function rkClipSpan(wp, ax, ny, aVal) {
  const hits = [], n = wp.length;
  for (let i = 0; i < n; i++) {
    const P = wp[i], Q = wp[(i + 1) % n], pa = P[0] * ax[0] + P[1] * ax[1] - aVal, qa = Q[0] * ax[0] + Q[1] * ax[1] - aVal;
    if ((pa <= 0 && qa > 0) || (qa <= 0 && pa > 0)) {
      const t = -pa / (qa - pa), x = P[0] + (Q[0] - P[0]) * t, z = P[1] + (Q[1] - P[1]) * t;
      hits.push(x * ny[0] + z * ny[1]);
    }
  }
  hits.sort((u, v) => u - v); return hits;
}
function rkArch(R, B, style) {
  const wp = R.wp, n = wp.length, H = STD.room.h, dW = R.dW, sg = R.sg, Rc = R.rects || [];
  const isWork = style === 'work', isHosp = style === 'hosp', isSci = style === 'sci', isWet = style === 'wet';
  const hitFit = (x, z, pad) => Rc.some((q) => { const rx = x - q[0], rz = z - q[1]; return Math.abs(rx * q[2] + rz * q[3]) < q[6] + pad && Math.abs(rx * q[4] + rz * q[5]) < q[7] + pad; });
  // 1. Structural wall pilasters along straight walls >= 2.6 m (skipping doors, corners, furniture & holodecks)
  if (R.kind !== 'holo' && !isWet) {
    const pSw = isHosp ? 'bronze' : isWork ? 'gun' : isSci ? 'steel' : 'cabDark';
    const bSw = isHosp ? 'cabDark' : isWork ? 'gunDark' : isSci ? 'slatePlinth' : 'gunDark';
    const spacing = isWork ? 2.8 : 3.1;
    for (let i = 0; i < n; i++) {
      const A = wp[i], Bp = wp[(i + 1) % n], L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]);
      if (L < 2.6) continue;
      const u = [(Bp[0] - A[0]) / L, (Bp[1] - A[1]) / L], nI = [-u[1] * sg, u[0] * sg], ry = Math.atan2(nI[0], nI[1]);
      const count = Math.max(1, Math.floor((L - 1.1) / spacing));
      for (let k = 1; k <= count; k++) {
        const t = k * L / (count + 1);
        if (t < 0.65 || L - t < 0.65) continue;
        const px = A[0] + u[0] * t + nI[0] * 0.022, pz = A[1] + u[1] * t + nI[1] * 0.022;
        if (Math.hypot(px - dW[0], pz - dW[1]) < 1.1) continue;
        if (hitFit(px + nI[0] * 0.05, pz + nI[1] * 0.05, 0.14)) continue;
        rkBox(B, bSw, px, H / 2, pz, 0.095, H - 0.02, 0.036, ry);
        rkBox(B, pSw, px + nI[0] * 0.012, H / 2, pz + nI[1] * 0.012, 0.048, H - 0.18, 0.022, ry);
        if (isHosp) { rkBox(B, 'glowWarm', px + nI[0] * 0.024, 1.92, pz + nI[1] * 0.024, 0.018, 0.44, 0.008, ry); R.lights.push([px + nI[0] * 0.25, pz + nI[1] * 0.25, 0.22, 1]); }
        else if (isSci) rkBox(B, 'glowCool', px + nI[0] * 0.024, 2.02, pz + nI[1] * 0.024, 0.014, 0.34, 0.008, ry);
      }
    }
  }
  // 2. Ceiling transverse structural ribs / soffit beams for rooms >= 14 m^2, clipped flush to walls
  const area = rkArea(wp);
  if (area >= 14 && R.kind !== 'holo') {
    const X = rkAxes(wp), { ax, ny, e } = X, len = e[1] - e[0];
    const step = 2.6, na = Math.max(1, Math.floor((len - 1.0) / step) + 1);
    const a0 = (e[0] + e[1]) / 2 - (na - 1) * (step / 2), beamSw = isWork ? 'gun' : isSci ? 'slatePlinth' : 'cabDark', trimSw = isHosp ? 'bronze' : isWork ? 'gunDark' : 'frame';
    const ry = Math.atan2(ax[0], ax[1]);
    for (let i = 0; i < na - 1; i++) {
      const aMid = a0 + (i + 0.5) * step;
      const hs = rkClipSpan(wp, ax, ny, aMid);
      for (let j = 0; j + 1 < hs.length; j += 2) {
        const bL = hs[j] + 0.06, bR = hs[j + 1] - 0.06, span = bR - bL;
        if (span < 1.8) continue;
        const c = X.at(aMid, (bL + bR) / 2);
        rkBox(B, beamSw, c[0], H - 0.04, c[1], span, 0.08, 0.14, ry);
        rkBox(B, trimSw, c[0], H - 0.082, c[1], span - 0.06, 0.012, 0.06, ry);
      }
    }
  }
  // 3. Floor zone trim: woven area rug in hospitality/cabins, or safety aisle strip in larger work rooms
  if ((isHosp || style === 'live') && R.kind !== 'theatre' && R.kind !== 'pool' && area >= 10) {
    const X = rkAxes(wp), { ax, ny, e } = X, c = X.at((e[0] + e[1]) / 2, (e[2] + e[3]) / 2);
    const rw = Math.min(3.4, Math.max(1.4, (e[1] - e[0]) * 0.42)), rd = Math.min(2.4, Math.max(1.1, (e[3] - e[2]) * 0.42));
    const Q = rkRect(c, ax, ny, rw, rd);
    if (Q.every((p) => rkInPoly(wp, p[0], p[1])) && Math.hypot(c[0] - dW[0], c[1] - dW[1]) > 1.2) {
      rkPlace(B, rkPiece(`rug:${f2(rw)}:${f2(rd)}`, () => [RKP(BOX(rw, 0.005, rd), { rg: 'rug', proj: 'xz' }, 0, 0.008, 0)]), c[0], 0, c[1], Math.atan2(ny[0], ny[1]));
    }
  } else if (isWork && R.kind !== 'holo' && area >= 22) {
    const nIn = [-R.d.n[1], -R.d.n[0]], t = [nIn[1], -nIn[0]], ry = Math.atan2(nIn[0], nIn[1]);
    const c = [dW[0] + nIn[0] * 1.15, dW[1] + nIn[1] * 1.15], Q = rkRect(c, t, nIn, 1.35, 1.5);
    if (Q.every((p) => rkInPoly(wp, p[0], p[1])) && !hitFit(c[0], c[1], 0.1)) {
      rkPlace(B, rkPiece('hstrip:entry', () => [RKP(BOX(1.3, 0.004, 1.25), { rg: 'hazardStrip', proj: 'xz' }, 0, 0.007, 0)]), c[0], 0, c[1], ry);
    }
  }
}
// Run the light step a few times on a made-up room while the deck is still arriving (rkDeck calls this when the
// browser is idle), so the first real room isn't built by code the browser hasn't made fast yet: without it the first
// room on a deck took four times as long as the rest.
function rkWarm() {
  if (RK.warm) return; RK.warm = true; const M = rkMats(), H = STD.room.h, wp = [[0, 0], [6, 0], [6, 5], [0, 5]];
  for (let it = 0; it < 4; it++) { const R = { bb: [0, 6, 0, 5], wp, mood: 'cabin', lights: [[1.5, 2.5, 1], [4.5, 2.5, 1]], rects: [[1, 1, 1, 0, 0, 1, 0.5, 1], [4, 4, 1, 0, 0, 1, 0.8, 0.4]] }, B = new Map();
    rkFlat(B, 'carpet', wp, 0.003, 1, 1); rkFlat(B, 'ceil', wp, H, -1, 1.2);
    wp.forEach((a, i) => { const b = wp[(i + 1) % 4]; rkQuad(B, M.live, a, b, 0, H, [-(b[1] - a[1]) / 6, (b[0] - a[0]) / 6], 0, H); });
    for (let k = 0; k < 160; k++) rkBox(B, 'cab', 0.5 + (k % 10) * 0.5, 0.2 + (k % 7) * 0.3, 0.5 + Math.floor(k / 10) * 0.25, 0.4, 0.3, 0.2, k * 0.4);
    rkShade(R, B, M); }
}
// one value of the lattice at a point between its eight neighbours (o: the cell's first corner; SX, SZ: the steps to the next in x and z)
function rkTri(G, o, SX, SZ, fx, fy, fz) {
  const a = G[o] + (G[o + 5] - G[o]) * fy, b = G[o + SX] + (G[o + SX + 5] - G[o + SX]) * fy, c = G[o + SZ] + (G[o + SZ + 5] - G[o + SZ]) * fy, d = G[o + SZ + SX] + (G[o + SZ + SX + 5] - G[o + SZ + SX]) * fy;
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
}

// ---------- building a room, the first time you come near ----------
function rkBuildRoom(R) {
  if (R.g) return R.g; const t0 = performance.now(), M = rkMats(), s = R.s, H = STD.room.h, B = new Map();
  R.segs = []; R.obs = []; R.hits = []; R.uo = 0; R.lights = []; R.rects = []; R.extra = [];
  const wet = s.type === 'washroom' || s.type === 'restroom', wk = rkWorkKind(s), spec = wk && RK_WK[wk];
  const hero = RK.hero[s.id], extra = hero ? hero(R, B, M) || [] : []; // a hero room builds itself (its own meshes, and anything it puts in B)
  if (!hero) {
  const wallStyle = wet || (spec && spec.walls === 'wet') ? 'wet' : spec && spec.walls ? spec.walls : spec && spec.work ? 'work' : 'live';
  const floor = wet ? 'wetFloor' : spec ? spec.floor || (spec.work ? 'plate' : wallStyle === 'hosp' ? 'hospCarpet' : 'carpet') : 'carpet';
  rkFlat(B, floor, R.wp, 0.003, 1, floor === 'carpet' || floor === 'hospCarpet' ? 1 : 1.2); rkFlat(B, 'ceil', R.wp, H, -1, 1.2);
  const Lay = s.b ? shipRoomLayout(s) : null;
  rkPlanWindows(R, Lay);
  rkWalls(R, B, M[wallStyle] || M.live);
  if (Lay) rkFurnish(R, B, Lay); else if (spec) rkWork(R, B, wk); else rkWet(R, B);
  R.mood = rkMoodKey(R);
  rkArch(R, B, wallStyle);
  rkInteract(R, B); { const ts = performance.now(); rkShade(R, B, M); R.shadeMs = +(performance.now() - ts).toFixed(1); } } // (standard rooms only; a hero room paints its own)
  // the meshes: one per material
  const g = new THREE.Group(); g.name = 'room ' + (s.id || s.n); g.userData.noBatch = true; g.visible = false;
  const lit = BAKE.decks[R.n] && BAKE.decks[R.n].ok;
  let tris = 0;
  B.forEach((D, key) => { if (!D.p.length) return; const mat = typeof key === 'string' ? (key === 'fit' ? M.fit : key === 'glass' ? M.glass : M[key]) : key;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(D.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(D.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(D.u, 2)); if (D.c) geo.setAttribute('color', new THREE.BufferAttribute(D.c, 3)); geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, lit && mat.isMeshStandardMaterial ? bakeFor(mat, 'pr') : mat); m.name = g.name + ' ' + (mat.name || key); if (mat.transparent) m.renderOrder = 1; g.add(m); tris += D.p.length / 9; });
  extra.concat(R.extra).forEach((m) => { g.add(m); const P = m.geometry && m.geometry.attributes.position; if (P) tris += (m.geometry.index ? m.geometry.index.count : P.count) / 3; });
  R.K.root.add(g); R.g = g; rkHits(R); g.updateMatrixWorld(true); R.tris = tris;
  R.segs.forEach((sg) => R.K.segs.push(sg)); R.obs.forEach((o) => R.K.obs.push(o));
  R.ms = Math.round(performance.now() - t0); RK.decks[R.n].built++;
  return g;
}

// ---------- a deck's standard rooms (deckshell.js, after the sectors): door leaves, the rooms, the readout ----------
function rkDeck(n, K, S) {
  const doors = S.doors.filter((d) => d.auto); if (!doors.length) return;
  const D = RK.decks[n] = { n, rooms: [], built: 0 };
  // the doors' leaves: two instanced sets for the whole deck (panels, the light slit down each leaf's inner edge), not
  // cut into sectors; render.js eases each door open as you come within reach (DOORS), rkFrame moves its leaves
  // (light pass part 2: the leaf is the shared door's, deckshell.js shellLeafGeo, in the saucer's finish or the
  // engineering hull's: a second instanced set, only on a deck that has such doors; a leaf not in a set is scaled to
  // nothing there. The slit is now a short touch light on each leaf's inner stile at hand height.)
  const slit = BOX(0.014, 0.2, 0.050).translate(0, -0.1, -0.030), N2 = doors.length * 2, anyE = doors.some(shellDoorEng), none = new THREE.Matrix4().makeScale(0, 0, 0);
  D.leafIM = new THREE.InstancedMesh(shellLeafGeo('c', 0.58), SHELL_DOORM, N2); D.leafIME = anyE ? new THREE.InstancedMesh(shellLeafGeo('e', 0.58), SHELL_DOORM, N2) : null; D.slitIM = new THREE.InstancedMesh(slit, SLOT, N2);
  [D.leafIM, D.leafIME, D.slitIM].forEach((im) => { if (!im) return; im.name = 'room door leaves'; im.userData.noBatch = true; im.frustumCulled = false; for (let i = 0; i < N2; i++) im.setMatrixAt(i, none); K.root.add(im); });
  doors.forEach((d, i) => {
    const s = d.s, [x, z] = RK_W(d.p), nW = [d.n[1], d.n[0]], uW = [d.u[1], d.u[0]], ry = Math.atan2(nW[0], nW[1]), wp = rkInset(rkClean(s.poly.map(RK_W)), STD.inset);
    let a2 = 0; wp.forEach((p, k) => { const q = wp[(k + 1) % wp.length]; a2 += p[0] * q[1] - q[0] * p[1]; });
    const dd = { L: { position: { x: -0.295 } }, Rr: { position: { x: 0.295 } }, open: 0, station: 'rk:' + (s.id || s.n), auto: true, room: true, wx: x, wz: z, reveal: [], deck: n, q: 0.295, slide: 0.56, reach: 1.7,
      seg: [x - uW[0] * 0.7, z - uW[1] * 0.7, x + uW[0] * 0.7, z + uW[1] * 0.7, 0.25] };
    DOORS.push(dd);
    const bb = wp.reduce((b, p) => [Math.min(b[0], p[0]), Math.max(b[1], p[0]), Math.min(b[2], p[1]), Math.max(b[3], p[1])], [1e9, -1e9, 1e9, -1e9]);
    D.rooms.push({ n, K, s, d, door: dd, i, x, z, ry, wp, bb, eng: anyE && shellDoorEng(d), sg: a2 > 0 ? 1 : -1, dW: RK_W(s.door), name: d.name, g: null, lo: -1 });
  });
  D.rooms.forEach((R) => rkLeaves(D, R));
  // the readout: inside a room, its name
  K.rooms.unshift({ test: (x, z) => { D.at = D.rooms.find((R) => rkIn(R, x, z)) || null; return !!D.at; }, get label() { return D.at ? D.at.name : 'Room'; } });
  S.stats.rooms = { auto: doors.length };
  (window.requestIdleCallback || setTimeout)(() => { rkMats(); rkWarm(); }); // paint the shared image (and warm the light step up) while you're still at the lift, not at the first door
}
const _rkM = new THREE.Matrix4(), _rkQ = new THREE.Quaternion(), _rkV = new THREE.Vector3(), _rkUp = new THREE.Vector3(0, 1, 0), _rk1 = new THREE.Vector3(1, 1, 1), _rkLeafS = new THREE.Vector3(1, 1, 0.68);
function rkLeaves(D, R) {
  const c = Math.cos(R.ry), s = Math.sin(R.ry); _rkQ.setFromAxisAngle(_rkUp, R.ry);
  // keep sliding leaves (0.071 * 0.68 = 0.048 m thick) strictly inside the 0.00..-0.06 m wall pocket so opening doors never clip room walls
  [R.door.L.position.x, R.door.Rr.position.x].forEach((lx, k) => { const at = (ox, oz) => _rkV.set(R.x + c * ox + s * oz, 1.15, R.z - s * ox + c * oz);
    _rkM.compose(at(lx, -0.03), _rkQ, _rkLeafS); (R.eng ? D.leafIME : D.leafIM).setMatrixAt(R.i * 2 + k, _rkM);
    _rkM.compose(at(lx + (k ? -0.27 : 0.27), 0), _rkQ, _rk1); D.slitIM.setMatrixAt(R.i * 2 + k, _rkM); });
  (R.eng ? D.leafIME : D.leafIM).instanceMatrix.needsUpdate = true; D.slitIM.instanceMatrix.needsUpdate = true;
}
// a room's outline without repeated points or points on a straight line (insetPoly divides by the turn at each corner)
function rkClean(P) {
  let Q = P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-3; });
  for (let again = true; again && Q.length > 3;) { again = false;
    for (let i = 0; i < Q.length; i++) { const a = Q[(i - 1 + Q.length) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length], ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
      if (Math.abs(ux * vz - uz * vx) < 1e-3 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) { Q.splice(i, 1); again = true; break; } } } // straight on, or doubling back
  return Q;
}
// the outline moved d inward (insetPoly's corners, but a corner that would fly off at a very sharp or nearly straight
// turn is moved along its two edges' mean normal instead)
function rkInset(P, d) {
  const n = P.length; let a2 = 0; P.forEach((p, i) => { const q = P[(i + 1) % n]; a2 += p[0] * q[1] - q[0] * p[1]; }); const sg = a2 > 0 ? 1 : -1;
  const N = P.map((A, i) => { const B = P[(i + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; return [-(B[1] - A[1]) / L * sg, (B[0] - A[0]) / L * sg]; });
  const Q = insetPoly(P, d);
  return Q.map((q, i) => { const p = P[i], m = N[(i - 1 + n) % n], l = N[i];
    if (isFinite(q[0]) && isFinite(q[1]) && Math.hypot(q[0] - p[0], q[1] - p[1]) < d * 3) return q;
    const a = [m[0] + l[0], m[1] + l[1]], L = Math.hypot(a[0], a[1]) || 1; return [p[0] + a[0] / L * d, p[1] + a[1] / L * d]; });
}
function rkIn(R, x, z) { const b = R.bb; return x > b[0] && x < b[1] && z > b[2] && z < b[3] && rkInPoly(R.wp, x, z); }
// every frame (deckShellCull): build the nearest unbuilt room within 9 m (one a frame), move door leaves that moved,
// show a room only while its door is open or you're inside
const RK_FREE_M = 30, RK_FREE_MS = 20000;
function rkFreeRoom(R) {
  const g = R.g; if (!g) return; const K = R.K, sg = new Set(R.segs), ob = new Set(R.obs);
  K.root.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); // (materials are shared by every room: kept)
  for (let i = hitVolumes.length - 1; i >= 0; i--) { let q = hitVolumes[i]; while (q && q !== g) q = q.parent; if (q === g) hitVolumes.splice(i, 1); } // its look-at targets
  for (let i = K.segs.length - 1; i >= 0; i--) if (sg.has(K.segs[i])) K.segs.splice(i, 1);
  for (let i = K.obs.length - 1; i >= 0; i--) if (ob.has(K.obs[i])) K.obs.splice(i, 1);
  R.g = null; R.hid = 0; R.segs = []; R.obs = []; R.hits = []; RK.decks[R.n].built--; RK.freed = (RK.freed || 0) + 1;
}
// leaving a deck (lift.js liftSetDeck, eng.js engSwitch): its standard rooms are freed at once, before the next deck is
// built, so the two never sit in memory together (Designer's phone, Dec 2: a crash switching decks from main engineering;
// decks.js deckEvict frees a hidden deck's graphics copies but kept the rooms' own data)
function rkFreeDeck(n) { const D = RK.decks[n]; if (!D) return 0; let k = 0; for (const R of D.rooms) if (R.g && !RK.hero[R.s.id] && !RK_LINK[R.s.id]) { rkFreeRoom(R); k++; } return k; }
function rkFrame() {
  const D = RK.decks[LIFT.deck]; if (!D) return; const px = player.x, pz = player.z; let best = null, bd = 9;
  for (const R of D.rooms) {
    if (!R.g) { const d = Math.hypot(px - R.x, pz - R.z); if (d < bd || R.door.open > 0) { bd = d; best = R; } }
    if (R.door.open !== R.lo) { R.lo = R.door.open; rkLeaves(D, R); }
  }
  if (best && !LIFT.inside) rkBuildRoom(best);
  // (phone memory, Dec 1: rooms used to stay built once you'd passed them, so a walk round a deck kept adding 1-10 MB a
  // room until iOS killed the page. A standard room hidden for 20 s and over 30 m away is freed, one a frame; walking back
  // builds it again as you come near.)
  const now = performance.now();
  for (const R of D.rooms) if (R.g && !R.g.visible && !RK.hero[R.s.id] && !RK_LINK[R.s.id]) {
    if (Math.hypot(px - R.x, pz - R.z) < RK_FREE_M) { R.hid = 0; continue; }
    if (!R.hid) R.hid = now; else if (now - R.hid > (window.DEFIANCE_RKFREE_MS || RK_FREE_MS)) { rkFreeRoom(R); break; } }
  const see = (R) => R.door.open > 0.01 || rkIn(R, px, pz);
  for (const R of D.rooms) if (R.g) { const L = RK_LINK[R.s.id], O = L && (R.link || (R.link = D.rooms.find((o) => o.s.id === L)));
    const v = see(R) || !!(O && see(O)); if (R.g.visible !== v) R.g.visible = v;
    if (v && O && !O.g && !LIFT.inside) rkBuildRoom(O); } // (a linked room is built as soon as its partner shows)
}
// rooms that see into each other (galley.js: the mess hall's pass): each is shown while the other is
const RK_LINK = { '4-mess': '4-galley', '4-galley': '4-mess' };
