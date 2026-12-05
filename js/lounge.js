// USS Santa Fe · lounge.js
// The crew lounge on Deck 4, rebuilt as the visual pass's showpiece (Fable, part 2, Nov 29; Designer: "a rich ship full of
// stuff to explore and interact with"). mess.js still owns the room's outline, its walls, the glass wall onto the passage
// and its collision (from shipCrewLayout); everything inside is built here by loungeBuild(K, ctx):
//   - architecture: two white portal ribs with lit edges that split the room into three zones (window lounge, bar,
//     window lounge); a designed ceiling (light trays over the lounges, a timber slat canopy with light behind it over
//     the bar, a nine-panel luminous ceiling over the middle); a polished stone floor round the bar with brass inlay, a
//     stone and brass medallion under the game table, rugs under the sofa groups;
//   - the bar: a counter fronted in backlit amber stone behind bronze fins, a back bar of three lit arched niches full
//     of bottles, pendants, a rack of hanging glasses, taps, lamps, stools;
//   - window booths (banquettes, pedestal tables, lamps), sofa groups, lit bookcases, a display wall of the ship's
//     keepsakes, the ship's bell, the lounge's music console and quiz board, an orrery turning over the game table,
//     framed star charts in the passage;
//   - things that work: order a drink (a glass appears on the bar), set the room's lighting (day, evening, night watch:
//     the whole room dims and warms), ring the bell (it strikes the watch's bells from the clock), play music, answer
//     tonight's quiz question, turn the orrery to another system, borrow a book, take a sextant sight, read each
//     keepsake's story.
// How it stays cheap: all of it is merged into one mesh per material (about a dozen draw calls for the room, fewer than
// the furniture it replaces), coloured per vertex, with one shared image (LG.atlas) for every picture, screen, rug and
// label. Light is faked: glowing surfaces, soft pools of light added over the floor and counters, shading painted into
// the vertex colours (the carpet is darker under the furniture and along the walls). No lights, nothing per room at
// runtime but loungeFrame (the orrery's turn, the lighting scene's fade, the alert colour).
// Files share one global scope and load in order (see index.html); this one loads after mess.js.
'use strict';

const LG = { root: null, atlas: null, mats: null, rings: [], sun: null, glass: null, scene: 'day', lit: 1, drink: null, quiz: 0, track: -1, sys: 0, cells: {} };
// (colours here are linear albedo, not screen colours: the deck's even light is strong, so a mid-tone is about 0.05-0.1)
const LG_PAL = { shell: [0.4, 0.38, 0.34], shellD: [0.19, 0.18, 0.16], ceil: [0.2, 0.19, 0.17], bronze: [0.035, 0.026, 0.02], brass: [0.5, 0.33, 0.12], steel: [0.3, 0.31, 0.32], char: [0.012, 0.012, 0.011], stone: [0.02, 0.018, 0.016],
  navy: [0.012, 0.022, 0.06], ox: [0.11, 0.012, 0.01], tan: [0.17, 0.08, 0.035], cream: [0.36, 0.31, 0.22], wood: [0.07, 0.028, 0.014] };
const LG_SCENES = { day: { lit: 1.0, glow: [1, 1, 1], pool: 1.0, name: 'Day' }, evening: { lit: 0.5, glow: [0.95, 0.74, 0.5], pool: 1.7, name: 'Evening' }, night: { lit: 0.28, glow: [0.6, 0.38, 0.2], pool: 1.3, name: 'Night watch' } };
const LG_TRACKS = [['Slow Orbit', [262, 330, 392, 494, 392, 330, 294, 262]], ['Kessra Tide', [220, 262, 294, 262, 330, 294, 262, 220]], ['Engine Room Blues', [196, 233, 262, 277, 262, 233, 196, 175]], ['Morning Watch', [392, 440, 494, 587, 494, 440, 392, 330]]];
const LG_QUIZ = [
  ['What is the Santa Fe\u2019s registry?', ['EV-0408', 'EV-0804', 'EV-4080'], 0],
  ['Which deck is main engineering’s floor on?', ['Deck 5', 'Deck 6', 'Deck 7'], 2],
  ['What is the ship’s motto?', ['Steady under fire', 'Ever forward', 'First to the line'], 0],
  ['Which world in the Corvan system has oceans?', ['Ashfall', 'Kessra IV', 'Mira Vey'], 1],
  ['How many bells end a four-hour watch?', ['Four', 'Six', 'Eight'], 2],
];
const LG_BOOKS = [['The Long Quiet', 'Nobody tells you how loud a ship is until the engines stop.'], ['A Navigator’s Almanac, 9th ed.', 'Trust the instrument. Check it against a star anyway.'], ['Bread for Four Hundred', 'Begin the night before. Begin every night before.'], ['Tides of Kessra', 'The sea there keeps two moons’ worth of time.'], ['Small Repairs', 'Most of what holds a ship together is somebody noticing.']];

// ---------- the shared image: rugs, the floor medallion, the bar's backlit stone, screens, charts, labels, light ----------
const LG_CELLS = { MEDAL: [0, 0, 512, 512], RUG: [512, 0, 640, 448], QUIZ: [1152, 0, 512, 320], GAME: [1664, 0, 384, 384], ONYX: [0, 512, 640, 160], MUSIC: [640, 512, 384, 256], WASH: [1024, 512, 128, 256], LIGHTS: [1152, 512, 192, 256],
  CHART0: [1344, 512, 320, 240], CHART1: [1664, 512, 320, 240], CHART2: [0, 768, 320, 240], PLAQUE: [320, 768, 640, 128], BOOKS: [960, 768, 512, 128], POOL: [1472, 768, 128, 128], STREAK: [1600, 768, 64, 128] };
const LG_LABELS = ['U.S.S. SANTA FE · 1:500', 'KESSRA IV', 'DECK LEAGUE CUP', 'MIRA VEY ICE CRYSTAL', 'NAVIGATOR’S SEXTANT', 'HULL PLATE 0001', 'SHIP’S BELL', 'LOUNGE AUDIO'];
LG_LABELS.forEach((t, i) => { LG_CELLS['LAB' + i] = [320 + i * 144, 904, 144, 40]; });
const LG_PE = '#E8A06A', LG_LI = '#B693C4', LG_TAN = '#D9B07E', LG_PALE = '#F2E6D2';
function loungePaint(g, k) {
  const [x, y, w, h] = LG_CELLS[k], r = mulberry(k.length * 131 + k.charCodeAt(k.length - 1) * 17);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.textBaseline = 'middle'; g.textAlign = 'left';
  const tab = (tx, ty, tw, th, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(tx, ty, tw, th, th / 2); g.fill(); };
  const speck = (n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,245,225,${a})` : `rgba(0,0,0,${a * 1.5})`; g.fillRect(r() * w, r() * h, 1.4, 1.4); } };
  if (k === 'RUG') { // a navy field, a cream and brass border, a lattice of diamonds
    g.fillStyle = '#18233c'; g.fillRect(0, 0, w, h); g.fillStyle = '#d5c9ae'; g.fillRect(0, 0, w, h); g.fillStyle = '#18233c'; g.fillRect(14, 14, w - 28, h - 28);
    g.strokeStyle = '#a98450'; g.lineWidth = 5; g.strokeRect(28, 28, w - 56, h - 56); g.strokeStyle = '#d5c9ae'; g.lineWidth = 2; g.strokeRect(40, 40, w - 80, h - 80);
    g.save(); g.beginPath(); g.rect(52, 52, w - 104, h - 104); g.clip(); g.strokeStyle = 'rgba(110,135,180,0.5)'; g.lineWidth = 2;
    for (let i = -h; i < w + h; i += 46) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); }
    g.fillStyle = '#a98450'; for (let i = 0; i < w; i += 46) for (let j = 0; j < h; j += 46) { g.beginPath(); g.arc(i + 23 + (h / 2) % 23, j + 23, 2.6, 0, 7); g.fill(); } g.restore();
    g.fillStyle = '#18233c'; g.beginPath(); g.ellipse(w / 2, h / 2, 120, 84, 0, 0, 7); g.fill(); g.strokeStyle = '#a98450'; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#d5c9ae'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(w / 2, h / 2, 104, 70, 0, 0, 7); g.stroke();
    drawCrest(g, w / 2, h / 2, 48, '#d5c9ae', 3); speck(5000, 0.05);
  } else if (k === 'MEDAL') { // dark stone, brass rings, a sixteen-point compass star, the ship's crest and name
    const c = w / 2; g.fillStyle = '#1e1c1a'; g.fillRect(0, 0, w, h); speck(2500, 0.04);
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(200,190,170,${0.02 + r() * 0.04})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const a = r() * 7; g.moveTo(c + Math.cos(a) * 250, c + Math.sin(a) * 250); g.quadraticCurveTo(c + (r() - 0.5) * 300, c + (r() - 0.5) * 300, c + Math.cos(a + 2 + r()) * 250, c + Math.sin(a + 2 + r()) * 250); g.stroke(); }
    [[246, 7, '#b38a4f'], [200, 3, '#b38a4f'], [124, 3, '#d9cdb2']].forEach(([rr, lw, col]) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(c, c, rr, 0, 7); g.stroke(); });
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, L = i % 4 === 0 ? 196 : i % 2 === 0 ? 168 : 146, W2 = i % 2 ? 0.06 : 0.09; g.fillStyle = i % 2 ? '#6d5636' : i % 4 === 0 ? '#d9cdb2' : '#b38a4f';
      g.beginPath(); g.moveTo(c + Math.cos(a) * L, c + Math.sin(a) * L); g.lineTo(c + Math.cos(a - W2) * 126, c + Math.sin(a - W2) * 126); g.lineTo(c + Math.cos(a + W2) * 126, c + Math.sin(a + W2) * 126); g.fill(); }
    g.fillStyle = '#12110f'; g.beginPath(); g.arc(c, c, 122, 0, 7); g.fill(); drawCrest(g, c, c, 88, '#b38a4f', 5);
    const t = 'U.S.S. SANTA FE  ·  EV-0408  ·  STEADY UNDER FIRE  ·  '; g.fillStyle = '#b38a4f'; g.font = `600 22px ${DISP}`; g.textAlign = 'center';
    for (let i = 0; i < t.length; i++) { const a = -Math.PI / 2 + (i / t.length) * Math.PI * 2; g.save(); g.translate(c + Math.cos(a) * 223, c + Math.sin(a) * 223); g.rotate(a + Math.PI / 2); g.fillText(t[i], 0, 0); g.restore(); }
  } else if (k === 'ONYX') { // backlit amber stone: clouded, veined (drawn unlit, so it glows)
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d98a3a'); gr.addColorStop(0.5, '#f0a650'); gr.addColorStop(1, '#b8651f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const cx = r() * w, cy = r() * h, rr = 20 + r() * 70, q = g.createRadialGradient(cx, cy, 0, cx, cy, rr), lt = r() < 0.55; q.addColorStop(0, lt ? 'rgba(255,214,150,0.5)' : 'rgba(120,52,14,0.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr); }
    for (let i = 0; i < 46; i++) { g.strokeStyle = r() < 0.5 ? `rgba(255,235,190,${0.25 + r() * 0.35})` : `rgba(96,40,10,${0.3 + r() * 0.35})`; g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); let px = r() * w, py = -5; g.moveTo(px, py);
      while (py < h + 5) { px += (r() - 0.5) * 34; py += 8 + r() * 22; g.lineTo(px, py); } g.stroke(); }
  } else if (k === 'GAME') { g.drawImage(crewCanvas('game'), 0, 0, w, h);
  } else if (k === 'BOOKS') { g.drawImage(crewCanvas('books'), 0, 0, w, h);
  } else if (k === 'POOL') { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2 - 3); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgb(150,150,150)'); q.addColorStop(0.7, 'rgb(40,40,40)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  } else if (k === 'WASH') { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, 6); g.scale(1, 3.6); const q = g.createRadialGradient(0, 0, 0, 0, 0, w / 2 - 4); q.addColorStop(0, '#fff'); q.addColorStop(0.4, 'rgb(120,120,120)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(-w / 2, 0, w, h); g.restore();
  } else if (k === 'STREAK') { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(0.5, 'rgb(70,70,70)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(4, 3, w - 8, h - 6);
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, '#000'); e.addColorStop(0.3, 'rgba(0,0,0,0)'); e.addColorStop(0.7, 'rgba(0,0,0,0)'); e.addColorStop(1, '#000'); g.fillStyle = e; g.fillRect(0, 0, w, h);
  } else if (k === 'MUSIC') { g.fillStyle = '#060508'; g.fillRect(0, 0, w, h); tab(10, 10, 150, 34, LG_PE); g.fillStyle = '#060508'; g.font = `700 22px ${DISP}`; g.fillText('LOUNGE AUDIO', 24, 28); tab(170, 10, w - 180, 34, LG_LI);
    g.fillStyle = '#060508'; g.font = `600 18px ${DISP}`; g.fillText(LG.track < 0 ? 'STANDING BY' : 'NOW PLAYING', 186, 28);
    LG_TRACKS.forEach(([n], i) => { const on = i === LG.track, ty = 58 + i * 34; tab(10, ty, 34, 26, on ? LG_PE : '#3a3346'); g.fillStyle = on ? LG_PALE : LG_TAN; g.font = `${on ? 700 : 500} 21px ${DISP}`; g.fillText(n.toUpperCase(), 56, ty + 14); });
    for (let i = 0; i < 30; i++) { const bh = LG.track < 0 ? 4 : 6 + Math.abs(Math.sin(i * 1.7 + LG.track * 2.1)) * 44; g.fillStyle = i % 5 === 0 ? LG_LI : LG_PE; g.fillRect(12 + i * 12, h - 12 - bh, 8, bh); }
  } else if (k === 'QUIZ') { g.fillStyle = '#060508'; g.fillRect(0, 0, w, h); tab(12, 12, 210, 40, LG_PE); g.fillStyle = '#060508'; g.font = `700 26px ${DISP}`; g.fillText('DECK LEAGUE', 30, 33); tab(232, 12, w - 244, 40, LG_LI); g.font = `600 20px ${DISP}`; g.fillText('QUIZ NIGHT · 2000 · ALL WATCHES', 250, 33);
    [['ENGINEERING', 14], ['SCIENCES', 12], ['OPERATIONS', 11], ['COMMAND', 9]].forEach(([n, s], i) => { const ty = 72 + i * 44; tab(12, ty, 52, 32, i ? '#3a3346' : LG_PE); g.fillStyle = i ? LG_TAN : '#060508'; g.font = `700 22px ${DISP}`; g.fillText(String(i + 1), 32, ty + 17);
      g.fillStyle = LG_PALE; g.font = `600 26px ${DISP}`; g.fillText(n, 80, ty + 17); g.fillStyle = LG_TAN; g.fillRect(280, ty + 8, s * 11, 16); g.fillStyle = LG_PALE; g.fillText(String(s), 290 + s * 11, ty + 17); });
    tab(12, h - 58, w - 24, 44, '#3a3346'); g.fillStyle = LG_PE; g.font = `600 22px ${DISP}`; g.fillText('TONIGHT’S QUESTION: STEP UP AND ANSWER', 32, h - 35);
  } else if (k === 'LIGHTS') { g.fillStyle = '#060508'; g.fillRect(0, 0, w, h); tab(8, 8, w - 16, 30, LG_LI); g.fillStyle = '#060508'; g.font = `700 19px ${DISP}`; g.fillText('LIGHTING', 22, 24);
    Object.keys(LG_SCENES).forEach((s, i) => { const on = s === LG.scene, ty = 52 + i * 64; tab(8, ty, w - 16, 50, on ? LG_PE : '#3a3346'); g.fillStyle = on ? '#060508' : LG_TAN; g.font = `${on ? 700 : 600} 24px ${DISP}`; g.fillText(LG_SCENES[s].name.toUpperCase(), 26, ty + 26); });
  } else if (k.startsWith('CHART')) { // a star chart: deep blue paper, a graticule, a constellation picked out in gold
    g.fillStyle = '#0d1626'; g.fillRect(0, 0, w, h); const q = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); q.addColorStop(0, 'rgba(60,90,140,0.35)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,175,215,0.22)'; g.lineWidth = 1; for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(w / 2, h * 1.5, i * 70, i * 70, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(w / 2, h * 1.5); g.lineTo(w / 2 + Math.cos(-Math.PI / 2 + (i - 3) * 0.3) * 600, h * 1.5 + Math.sin(-Math.PI / 2 + (i - 3) * 0.3) * 600); g.stroke(); }
    for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(235,240,255,${0.3 + r() * 0.6})`; const s = r() < 0.9 ? 1 : 2; g.fillRect(r() * w, r() * h, s, s); }
    const P = []; for (let i = 0; i < 7; i++) P.push([40 + r() * (w - 80), 36 + r() * (h - 90)]); P.sort((a, b) => a[0] - b[0]); g.strokeStyle = '#c9a25c'; g.lineWidth = 1.6; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke();
    P.forEach((p, i) => { g.fillStyle = '#f2dfb4'; g.beginPath(); g.arc(p[0], p[1], i % 3 ? 3 : 5, 0, 7); g.fill(); });
    g.strokeStyle = '#c9a25c'; g.lineWidth = 2; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#c9a25c'; g.font = `600 17px ${DISP}`; g.fillText(['CORVAN APPROACHES', 'THE IRALIS BANDS', 'THESSALY DRIFT'][+k.slice(5)] + ' · SURVEY SHEET ' + (12 + +k.slice(5) * 7), 22, h - 26);
  } else if (k === 'PLAQUE') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c9a467'); gr.addColorStop(0.5, '#a67f45'); gr.addColorStop(1, '#8a6734'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,200,0.06)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * w, r() * h, 6 + r() * 30, 1); }
    g.strokeStyle = 'rgba(40,26,10,0.7)'; g.lineWidth = 3; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = 'rgba(34,22,8,0.9)'; g.textAlign = 'center'; g.font = `700 46px ${DISP}`; g.fillText('U.S.S. SANTA FE  ·  EV-0408', w / 2, 50); g.font = `600 22px ${DISP}`; g.fillText('CREW LOUNGE  ·  HER KEEPSAKES, KEPT BY HER CREW', w / 2, 96);
  } else if (k.startsWith('LAB')) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c4a064'); gr.addColorStop(1, '#93713b'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,26,10,0.6)'; g.lineWidth = 1.5; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = 'rgba(30,20,8,0.92)'; g.textAlign = 'center'; let s = 15; g.font = `700 ${s}px ${DISP}`; const t = LG_LABELS[+k.slice(3)]; while (s > 9 && g.measureText(t).width > w - 14) { s--; g.font = `700 ${s}px ${DISP}`; } g.fillText(t, w / 2, h / 2 + 1); }
  g.restore();
}
function loungeAtlas() {
  if (LG.atlas) return LG.atlas;
  const AW = 2048, AH = 1024, cv = cnv(AW, AH), g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, AW, AH);
  Object.keys(LG_CELLS).forEach((k) => loungePaint(g, k));
  const t = tex(cv), uv = (k, p) => { const [x, y, w, h] = LG_CELLS[k]; p = p === undefined ? 2 : p; return [(x + p) / AW, 1 - (y + h - p) / AH, (x + w - p) / AW, 1 - (y + p) / AH]; };
  return (LG.atlas = { cv, g, t, uv, redraw: (k) => { loungePaint(g, k); t.needsUpdate = true; } });
}
function loungeCarpet() { const S = 256, c = cnv(S, S), g = c.getContext('2d'), r = mulberry(404); g.fillStyle = '#161c2a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(170,190,225,0.07)' : 'rgba(0,0,0,0.13)'; g.fillRect(r() * S, r() * S, 1.4, 1.4); }
  g.strokeStyle = 'rgba(0,0,0,0.07)'; g.lineWidth = 1; for (let i = -S; i < S; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = 'rgba(190,160,110,0.16)'; g.fillRect(i * 64 + 30, j * 64 + 30, 4, 4); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// ---------- the builder: buckets of triangles per material, coloured per vertex ----------
function loungeBuilder() {
  const B = {}, bk = (k) => B[k] || (B[k] = { p: [], n: [], c: [], u: [] }), _c = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  const C = (c, k) => { if (Array.isArray(c)) return k === undefined ? c : [c[0] * k, c[1] * k, c[2] * k]; _c.setHex(c); k = k === undefined ? 1 : k; return [_c.r * k, _c.g * k, _c.b * k]; };
  const M = (x, y, z, ry, rx, rz, s) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), s ? new THREE.Vector3(...s) : new THREE.Vector3(1, 1, 1));
  // any geometry, placed by a matrix; c: a colour, or (x, y, z, normal) => [r, g, b]; uvr: the image cell its uvs map into
  const add = (k, geo, m4, c, uvr) => { const b = bk(k), g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, fn = typeof c === 'function', cc = fn ? null : C(c);
    if (m4) nm.getNormalMatrix(m4);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); if (m4) { v.applyMatrix4(m4); n.applyMatrix3(nm).normalize(); }
      b.p.push(v.x, v.y, v.z); b.n.push(n.x, n.y, n.z); const q = fn ? c(v.x, v.y, v.z, n) : cc; b.c.push(q[0], q[1], q[2]);
      if (uvr && U) b.u.push(uvr[0] + (uvr[2] - uvr[0]) * U.getX(i), uvr[1] + (uvr[3] - uvr[1]) * U.getY(i)); else b.u.push(0, 0); } };
  // a flat patch from O along U and V, nu x nv squares; its face looks along U x V; c as above, or (s, t, p) => colour
  const grid = (k, O, U, V, nu, nv, c, uvr) => { const b = bk(k), fn = typeof c === 'function', cc = fn ? null : C(c), nn = new THREE.Vector3(...U).cross(new THREE.Vector3(...V)).normalize();
    const put = (s, t) => { const p = [O[0] + U[0] * s + V[0] * t, O[1] + U[1] * s + V[1] * t, O[2] + U[2] * s + V[2] * t]; b.p.push(p[0], p[1], p[2]); b.n.push(nn.x, nn.y, nn.z); const q = fn ? c(s, t, p) : cc; b.c.push(q[0], q[1], q[2]);
      if (uvr) b.u.push(uvr[0] + (uvr[2] - uvr[0]) * s, uvr[1] + (uvr[3] - uvr[1]) * t); else b.u.push(0, 0); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const s0 = i / nu, s1 = (i + 1) / nu, t0 = j / nv, t1 = (j + 1) / nv; put(s0, t0); put(s1, t0); put(s1, t1); put(s0, t0); put(s1, t1); put(s0, t1); } };
  const box = (k, x0, x1, y0, y1, z0, z1, c) => add(k, new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c);
  const floor = (k, x0, x1, z0, z1, y, c, uvr, nu, nv) => grid(k, [x0, y, z0], [0, 0, z1 - z0], [x1 - x0, 0, 0], nu || 1, nv || 1, c, uvr); // faces up; s along z, t along x
  const ceil = (k, x0, x1, z0, z1, y, c, uvr, nu, nv) => grid(k, [x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], nu || 1, nv || 1, c, uvr); // faces down; s along x, t along z
  const wall = (k, a, b, y0, y1, c, uvr, nu, nv) => grid(k, [a[0], y0, a[1]], [b[0] - a[0], 0, b[1] - a[1]], [0, y1 - y0, 0], nu || 1, nv || 1, c, uvr); // a to b along the floor: it faces (-dz, dx)
  const cyl = (k, x, y0, y1, z, rTop, rBot, c, seg) => add(k, new THREE.CylinderGeometry(rTop, rBot, y1 - y0, seg || 14), M(x, (y0 + y1) / 2, z), c);
  const rodZ = (k, x, y, z0, z1, r, c, seg) => add(k, new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), seg || 8), M(x, y, (z0 + z1) / 2, 0, Math.PI / 2), c);
  const rodX = (k, x0, x1, y, z, r, c, seg) => add(k, new THREE.CylinderGeometry(r, r, Math.abs(x1 - x0), seg || 8), M((x0 + x1) / 2, y, z, 0, 0, Math.PI / 2), c);
  const lathe = (k, pts, x, y, z, c, seg, s) => add(k, new THREE.LatheGeometry(pts.map(([a, b2]) => new THREE.Vector2(a, b2)), seg || 12), M(x, y, z, 0, 0, 0, s), c);
  // a frame turned ry about (x, z): local +z faces out, local +x to its left as you face it
  const frame = (x, z, ry) => { const cs = Math.cos(ry), sn = Math.sin(ry), W = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    return { W, m: (lx, ly, lz, ry2, rx, rz, s) => { const q = W(lx, lz); return M(q[0], ly, q[1], ry + (ry2 || 0), rx, rz, s); },
      box(k, lx, ly, lz, w, h, d, c, r) { add(k, r ? RBOX(w, h, d, r) : new THREE.BoxGeometry(w, h, d), this.m(lx, ly, lz), c); },
      cyl(k, lx, y0, y1, lz, rT, rB, c, seg) { const q = W(lx, lz); cyl(k, q[0], y0, y1, q[1], rT, rB, c, seg); },
      lathe(k, pts, lx, ly, lz, c, seg, s) { const q = W(lx, lz); lathe(k, pts, q[0], ly, q[1], c, seg, s); } }; };
  const geo = (k) => { const b = B[k]; if (!b || !b.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.computeBoundingSphere(); return g; };
  return { B, C, M, add, grid, box, floor, ceil, wall, cyl, rodZ, rodX, lathe, frame, geo };
}

// ---------- the build ----------
function loungeBuild(K, ctx) {
  const t0 = performance.now();
  const R0 = ctx.R, Ld = ctx.L, H = D4H, P = LG_PAL, A = loungeAtlas(), b = loungeBuilder(), { C, M, add, grid, box, floor, ceil, wall, cyl, rodZ, rodX, lathe, frame } = b;
  const X0 = -9, X1 = -1.3, Z0 = 8.6, Z1 = 22, XW = X0 + 0.06, ZA = Z0 + 0.06, ZB = Z1 - 0.06, XG = X1 - 0.03, RZ = [12.44, 18.16], BZ = 15.3; // walls' faces, the ribs, the bar's middle
  const root = LG.root = new THREE.Group(); root.name = 'crew lounge'; root.userData.noBatch = true; R0.add(root); // (kept out of batch.js: it would drop the vertex colours)
  const W2 = (m, x) => [x, m - 64], its = (k) => Ld.items.filter((i) => i.k === k && (i.room || 'lounge') === 'lounge'), sofas = its('sofagroup').map((i) => W2(...i.c)), gt = W2(...its('gametable')[0].c);
  const glowW = [1, 1, 1], G = (k, t) => (t || glowW).map((q) => q * k); // glow levels: 1 is a bare strip
  const hit = (id, x, y, z, w, h, d) => { addHit(BOX(w, h, d), { station: id }, root, x, y, z); FUNC[id] = 'acc'; };
  const pool = (x, z, y, rx, rz, k, tint) => floor('add', x - rx, x + rx, z - rz, z + rz, y, G(k, tint || [1, 0.86, 0.68]), A.uv('POOL', 3));

  // ---- floor: the carpet (shaded along the walls and under the furniture), stone round the bar, the medallion, rugs ----
  const shade = [[XW, -8.3, 9.2, 12.2], [XW, -8.3, 18.4, 21.4], [-7.55, -6.9, 12.8, 17.8], [XW, -8.4, 12.6, 18.0], [-8.7, -6.3, ZA, 9.2], [-8.7, -6.3, 21.4, ZB], [-6.15, -2.55, ZA, 9.0], [-6.15, -2.55, 21.6, ZB]];
  sofas.forEach(([sx, sz]) => shade.push([sx + 0.65, sx + 1.55, sz - 1.3, sz + 1.3], [sx - 1.45, sx - 0.55, sz - 1.7, sz - 0.8], [sx - 1.45, sx - 0.55, sz + 0.8, sz + 1.7], [sx - 0.45, sx + 0.15, sz - 0.6, sz + 0.6]));
  const occ = (x, z) => { let k = Math.min(1, 0.6 + 0.4 * Math.min(x - X0, X1 - x, z - Z0, Z1 - z) / 0.8); shade.forEach(([a, c, d, e]) => { const dx = Math.max(a - x, 0, x - c), dz = Math.max(d - z, 0, z - e), dd = Math.hypot(dx, dz); k *= 0.5 + 0.5 * Math.min(1, dd / 0.45); }); return k; };
  grid('carpet', [X0, 0.002, Z0], [0, 0, Z1 - Z0], [X1 - X0, 0, 0], 54, 31, (s, t, p) => { const k = occ(p[0], p[2]); return [k, k, k]; });
  floor('gloss', XW, -5.5, 12.56, 18.04, 0.006, (s, t, p) => C(P.stone, 0.75 + 0.25 * occ(p[0], p[2])), null, 12, 8);
  [[-5.62, -5.595, 12.68, 17.92], [-8.4, -5.6, 12.68, 12.705], [-8.4, -5.6, 17.895, 17.92]].forEach(([a, c, d, e]) => floor('metal', a, c, d, e, 0.0085, P.brass));
  add('artlit', new THREE.CircleGeometry(1.2, 48), M(gt[0], 0.0065, gt[1], 0, -Math.PI / 2), [1, 1, 1], A.uv('MEDAL', 8)); add('metal', new THREE.RingGeometry(1.2, 1.235, 48), M(gt[0], 0.0085, gt[1], 0, -Math.PI / 2), P.brass);
  sofas.forEach(([sx, sz]) => floor('artlit', sx - 1.3, sx + 1.3, sz - 1.72, sz + 1.72, 0.0065, (s, t, p) => { const k = 0.55 + 0.45 * occ(p[0], p[2]); return [k, k, k]; }, A.uv('RUG', 3), 10, 10));
  pool(gt[0], gt[1], 0.012, 2.6, 2.6, 0.1, [0.9, 0.95, 1.0]); // the luminous ceiling's light on the floor

  // ---- the ceiling: a plain field, light trays over the two lounges, slats over the bar, the luminous ceiling ----
  ceil('matte', X0, X1, Z0, Z1, H, P.ceil);
  [[ZA, RZ[0] - 0.12], [RZ[1] + 0.12, ZB]].forEach(([za, zb]) => { const s = 0.5, y = 2.5, xa = XW, xb = XG;
    box('matte', xa, xb, y, H, za, za + s, P.shell); box('matte', xa, xb, y, H, zb - s, zb, P.shell); box('matte', xa, xa + s, y, H, za + s, zb - s, P.shell); box('matte', xb - s, xb, y, H, za + s, zb - s, P.shell);
    const ia = xa + s, ib = xb - s, ja = za + s, jb = zb - s; // the tray: its top washed by the hidden cove, a lit line round its rim
    ceil('matte', ia, ib, ja, jb, H - 0.004, (u, t) => { const d = Math.min(u * (ib - ia), (1 - u) * (ib - ia), t * (jb - ja), (1 - t) * (jb - ja)), k = 0.7 + 0.9 * Math.exp(-d / 0.4); return C(P.cream, k); }, null, 12, 8);
    box('glow', ia, ib, 2.535, 2.56, ja, ja + 0.004, G(1)); box('glow', ia, ib, 2.535, 2.56, jb - 0.004, jb, G(1)); box('glow', ia, ia + 0.004, 2.535, 2.56, ja, jb, G(1)); box('glow', ib - 0.004, ib, 2.535, 2.56, ja, jb, G(1));
    [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].forEach(([u, t]) => { const x = ia + (ib - ia) * u, z = ja + (jb - ja) * t; add('glow', new THREE.CircleGeometry(0.06, 16), M(x, H - 0.008, z, 0, Math.PI / 2), G(1.1)); add('metal', new THREE.TorusGeometry(0.072, 0.012, 6, 18), M(x, H - 0.01, z, 0, Math.PI / 2), P.brass); pool(x, z, 0.012, 1.0, 1.0, 0.085); }); });
  { const xa = XW, xb = -6.1, za = RZ[0] + 0.12, zb = RZ[1] - 0.12; // the slat canopy over the bar: timber slats, light behind them
    ceil('glow', xa, xb, za, zb, 2.7, (u) => G(0.42 - 0.16 * u, [1, 0.74, 0.46]), null, 4, 1);
    for (let z = za + 0.09; z < zb - 0.02; z += 0.15) box('wood', xa, xb, 2.46, 2.58, z - 0.022, z + 0.022, P.wood);
    box('metal', xb, xb + 0.06, 2.42, H, za, zb, P.bronze); box('glow', xb + 0.06, xb + 0.064, 2.44, 2.465, za + 0.1, zb - 0.1, G(0.9)); }
  { const xa = -5.85, xb = -1.75, za = 13.0, zb = 17.6, nx = 3, nz = 3; // the luminous ceiling: nine backlit panels in a bronze grid
    ceil('glow', xa, xb, za, zb, 2.665, (u, t) => { const fu = (u * nx) % 1, ft = (t * nz) % 1, e = Math.min(fu, 1 - fu, ft, 1 - ft); return G(0.3 + 0.3 * Math.min(1, e / 0.3), [0.92, 0.96, 1.05]); }, null, 18, 18);
    for (let i = 0; i <= nx; i++) { const x = xa + (xb - xa) * i / nx; box('metal', x - 0.035, x + 0.035, 2.61, H, za - 0.035, zb + 0.035, P.bronze); } for (let j = 0; j <= nz; j++) { const z = za + (zb - za) * j / nz; box('metal', xa, xb, 2.61, H, z - 0.035, z + 0.035, P.bronze); } }

  // ---- the ribs: two white portal frames with a line of light down their inner faces ----
  RZ.forEach((rz) => { const z0 = rz - 0.12, z1 = rz + 0.12, ya = 2.45, cp = XW + 0.28, cg = XG - 0.26;
    box('gloss', XW, cp, 0.12, ya, z0, z1, P.shell); box('gloss', cg, XG, 0.12, ya, z0, z1, P.shell); box('gloss', XW, XG, ya, H, z0, z1, P.shell);
    box('metal', XW, cp + 0.015, 0, 0.12, z0 - 0.015, z1 + 0.015, P.bronze); box('metal', cg - 0.015, XG, 0, 0.12, z0 - 0.015, z1 + 0.015, P.bronze);
    [[cp, 1], [cg, -1]].forEach(([x, s]) => { add('gloss', new THREE.BoxGeometry(0.4, 0.4, 0.24), M(x, ya, rz, 0, 0, Math.PI / 4), P.shell); // the haunch
      box('glow', x, x + s * 0.004, 0.3, 2.14, rz - 0.02, rz + 0.02, G(1)); add('glow', new THREE.BoxGeometry(0.39, 0.004, 0.04), M(x + s * 0.143, ya - 0.143, rz, 0, 0, s * Math.PI / 4), G(1)); });
    box('glow', cp + 0.29, cg - 0.29, ya - 0.004, ya, rz - 0.02, rz + 0.02, G(1)); });

  // ---- the star windows: the view, a deep white reveal, a stone sill; a banquette booth under each ----
  [[9.2, 12.2, 0.51], [18.4, 21.4, 0.68]].forEach(([za, zb, u0]) => { const y0 = 1.0, y1 = 2.3, zc = (za + zb) / 2;
    wall('stars', [XW + 0.03, zb], [XW + 0.03, za], y0, y1, [1, 1, 1], [u0, 0.04, u0 + 0.388, 0.96]);
    box('gloss', XW, XW + 0.22, y1, y1 + 0.14, za - 0.14, zb + 0.14, P.shell); box('gloss', XW, XW + 0.22, y0 - 0.1, y0, za - 0.14, zb + 0.14, P.shell); box('gloss', XW, XW + 0.22, y0, y1, za - 0.14, za, P.shell); box('gloss', XW, XW + 0.22, y0, y1, zb, zb + 0.14, P.shell);
    box('glow', XW + 0.06, XW + 0.2, y1 - 0.004, y1, za + 0.1, zb - 0.1, G(0.5, [0.75, 0.86, 1.1])); // a cool line in the reveal's head
    box('gloss', XW, XW + 0.3, y0 - 0.14, y0 - 0.1, za - 0.2, zb + 0.2, P.stone);
    // the banquette: a timber plinth with a lit toe, an oxblood seat and channelled back, timber ends
    box('wood', XW, -8.36, 0.07, 0.4, za, zb, P.wood); box('metal', XW, -8.4, 0, 0.07, za + 0.03, zb - 0.03, P.char); box('glow', -8.4, -8.396, 0.02, 0.045, za + 0.1, zb - 0.1, G(0.9));
    add('matte', RBOX(0.62, 0.13, zb - za - 0.08, 0.04), M(-8.61, 0.46, zc), P.ox);
    for (let i = 0; i < 10; i++) { const z = za + 0.19 + i * (zb - za - 0.38) / 9; add('matte', RBOX(0.11, 0.4, 0.285, 0.045), M(-8.86, 0.72, z), C(P.ox, 0.92 + 0.08 * (i % 2))); }
    box('wood', XW, -8.28, 0, 0.98, za - 0.06, za, P.wood); box('wood', XW, -8.28, 0, 0.98, zb, zb + 0.06, P.wood);
    kitSeg(K, -8.5, za, -8.5, zb, 0.22);
    [zc - 0.78, zc + 0.78].forEach((z) => { const x = -7.78; cyl('gloss', x, 0.715, 0.75, z, 0.32, 0.32, P.stone, 28); add('metal', new THREE.TorusGeometry(0.32, 0.01, 6, 28), M(x, 0.733, z, 0, Math.PI / 2), P.brass); cyl('metal', x, 0.03, 0.715, z, 0.028, 0.034, P.brass, 10); cyl('metal', x, 0, 0.03, z, 0.2, 0.23, P.bronze, 22);
      cyl('metal', x, 0.75, 0.86, z, 0.008, 0.02, P.brass, 8); add('glow', new THREE.SphereGeometry(0.06, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(x, 0.86, z), G(0.9, [1, 0.8, 0.55])); cyl('metal', x, 0.853, 0.862, z, 0.064, 0.064, P.brass, 14);
      pool(x, z, 0.756, 0.3, 0.3, 0.35, [1, 0.74, 0.45]); kitObs(K, x, z, 0.4); }); });

  // ---- the bar ----
  { const z0 = 12.8, z1 = 17.8, fx = -6.95; // the counter (its front faces the room at x = fx)
    box('wood', -7.5, fx, 0.1, 1.02, z0, z1, P.wood); box('metal', -7.48, fx - 0.05, 0, 0.1, z0 + 0.03, z1 - 0.03, P.char);
    box('gloss', -7.62, -6.78, 1.02, 1.07, z0 - 0.08, z1 + 0.08, P.stone); box('gloss', -7.56, fx + 0.03, 0, 1.02, z0 - 0.08, z0 - 0.03, P.stone); box('gloss', -7.56, fx + 0.03, 0, 1.02, z1 + 0.03, z1 + 0.08, P.stone); // the stone top, falling to the floor at both ends
    const ou = A.uv('ONYX', 3); wall('art', [fx + 0.004, BZ], [fx + 0.004, z0 + 0.18], 0.3, 0.88, [1, 1, 1], ou); wall('art', [fx + 0.004, z1 - 0.18], [fx + 0.004, BZ], 0.3, 0.88, [1, 1, 1], [ou[2], ou[1], ou[0], ou[3]]); // backlit amber stone (two halves, mirrored)
    for (let z = z0 + 0.18; z <= z1 - 0.17; z += 0.22) box('metal', fx, fx + 0.05, 0.28, 0.9, z - 0.011, z + 0.011, P.bronze); // bronze fins across it
    box('metal', fx, fx + 0.03, 0.88, 0.905, z0 + 0.1, z1 - 0.1, P.brass); box('metal', fx, fx + 0.03, 0.275, 0.3, z0 + 0.1, z1 - 0.1, P.brass);
    box('glow', -6.8, -6.79, 0.995, 1.012, z0, z1, G(0.95, [1, 0.8, 0.55])); // light under the stone's lip
    rodZ('metal', -6.72, 0.2, z0 + 0.1, z1 - 0.1, 0.022, P.brass, 10); for (let z = z0 + 0.3; z < z1; z += 1.1) box('metal', fx, -6.71, 0.19, 0.21, z - 0.012, z + 0.012, P.brass);
    floor('add', fx + 0.02, -5.7, z0 + 0.1, z1 - 0.1, 0.011, G(0.3, [1, 0.6, 0.25]), (() => { const u = A.uv('STREAK', 3); return [u[0], u[3], u[2], u[1]]; })()); // the amber front, mirrored in the polished floor
    // on the counter: the taps, two lamps, the drink you order
    cyl('metal', -7.2, 1.07, 1.4, BZ, 0.03, 0.04, P.brass, 12); rodZ('metal', -7.2, 1.4, BZ - 0.26, BZ + 0.26, 0.022, P.brass, 10); [-0.2, 0, 0.2].forEach((o) => { cyl('metal', -7.13, 1.33, 1.4, BZ + o, 0.008, 0.008, P.brass, 6); rodX('metal', -7.2, -7.13, 1.4, BZ + o, 0.008, P.brass, 6); cyl('gloss', -7.2, 1.42, 1.56, BZ + o, 0.016, 0.011, [P.ox, P.char, P.navy][Math.round(o / 0.2) + 1], 8); cyl('gloss', -7.2, 1.56, 1.575, BZ + o, 0.018, 0.018, P.cream, 8); });
    box('metal', -7.18, -7.02, 1.07, 1.082, BZ - 0.3, BZ + 0.3, P.steel);
    [z0 + 0.45, z1 - 0.45].forEach((z) => { cyl('metal', -7.3, 1.07, 1.085, z, 0.07, 0.08, P.bronze, 16); cyl('metal', -7.3, 1.085, 1.34, z, 0.01, 0.012, P.brass, 8); add('glow', new THREE.CylinderGeometry(0.06, 0.1, 0.13, 18, 1, true), M(-7.3, 1.39, z), G(0.85, [1, 0.8, 0.56])); pool(-7.3, z, 1.076, 0.34, 0.34, 0.4, [1, 0.72, 0.42]); });
    // pendants over it, hung from the canopy
    [BZ - 1.6, BZ, BZ + 1.6].forEach((z) => { cyl('metal', -7.2, 1.98, 2.46, z, 0.005, 0.005, P.bronze, 6); lathe('metal', [[0.105, 0], [0.1, 0.02], [0.05, 0.12], [0.022, 0.2], [0.012, 0.22]], -7.2, 1.78, z, P.brass, 18); add('glow', new THREE.CircleGeometry(0.095, 18), M(-7.2, 1.784, z, 0, Math.PI / 2), G(1.15, [1, 0.84, 0.6])); pool(-7.2, z, 1.077, 0.62, 0.62, 0.5, [1, 0.74, 0.44]); });
    // a rack of hanging glasses over the back of the counter
    [-7.58, -7.46, -7.34].forEach((x) => rodZ('metal', x, 2.08, BZ - 1.15, BZ + 1.15, 0.008, P.brass, 6)); [BZ - 1.1, BZ, BZ + 1.1].forEach((z) => { rodX('metal', -7.6, -7.32, 2.09, z, 0.006, P.brass, 6); cyl('metal', -7.46, 2.09, 2.46, z, 0.005, 0.005, P.brass, 6); });
    const stem = [[0.03, 0], [0.004, 0.012], [0.004, 0.07], [0.022, 0.1], [0.034, 0.15], [0.031, 0.19]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) add('glass', new THREE.LatheGeometry(stem.map(([a, c]) => new THREE.Vector2(a, c)), 9), M(-7.58 + i * 0.12, 2.075, BZ - 1.0 + j * 0.25 + (i % 2) * 0.06, 0, Math.PI), [1, 1, 1]);
    // stools: a brass stem, an oxblood seat with a low back
    for (let j = 0; j < 5; j++) { const z = BZ - 1.8 + j * 0.9, x = -6.36; cyl('metal', x, 0, 0.02, z, 0.2, 0.22, P.bronze, 20); cyl('metal', x, 0.02, 0.72, z, 0.028, 0.036, P.brass, 10); add('metal', new THREE.TorusGeometry(0.16, 0.011, 6, 20), M(x, 0.3, z, 0, Math.PI / 2), P.brass);
      cyl('matte', x, 0.72, 0.8, z, 0.19, 0.17, P.ox, 20); add('matte', RBOX(0.05, 0.2, 0.3, 0.02), M(x + 0.17, 0.94, z, 0, 0, -0.12), P.ox); cyl('metal', x + 0.16, 0.79, 0.87, z, 0.008, 0.008, P.brass, 6); }
    // the back bar: a timber counter with brass pulls, and over it three lit arches of bottles in a white surround
    const bx0 = XW, bx1 = -8.42, sx = -8.6, a0 = 12.62, a1 = 17.98;
    box('wood', bx0, bx1, 0.08, 0.92, a0, a1, P.wood); box('metal', bx0, bx1 - 0.04, 0, 0.08, a0 + 0.03, a1 - 0.03, P.char); box('gloss', bx0, bx1 + 0.03, 0.92, 0.96, a0 - 0.02, a1 + 0.02, P.stone);
    for (let i = 0; i < 6; i++) { const z = a0 + (i + 0.5) * (a1 - a0) / 6; box('metal', bx1, bx1 + 0.004, 0.14, 0.86, z - 0.44, z - 0.436, P.char); cyl('metal', bx1 + 0.02, 0.5, 0.66, z + (i % 2 ? -0.36 : 0.36), 0.008, 0.008, P.brass, 6); }
    const sh = new THREE.Shape(); sh.moveTo(-2.68, 0.96); sh.lineTo(2.68, 0.96); sh.lineTo(2.68, 2.42); sh.lineTo(-2.68, 2.42); sh.closePath();
    const arches = [-1.7, 0, 1.7], ar = 0.7, ys = 1.55;
    arches.forEach((cx) => { const h = new THREE.Path(); h.moveTo(cx - ar, 1.0); h.lineTo(cx + ar, 1.0); h.lineTo(cx + ar, ys); h.absarc(cx, ys, ar, 0, Math.PI, false); h.lineTo(cx - ar, 1.0); sh.holes.push(h); });
    add('gloss', new THREE.ShapeGeometry(sh, 14), M(sx, 0, BZ, Math.PI / 2), P.shell); box('gloss', bx0, sx, 2.42, 2.46, a0, a1, P.shell); box('gloss', bx0, sx, 0.96, 2.42, a0 - 0.0, a0 + 0.02, P.shell); box('gloss', bx0, sx, 0.96, 2.42, a1 - 0.02, a1, P.shell);
    arches.forEach((cx, ai) => { const zc = BZ - cx, za = zc - ar, zb = zc + ar, xb = XW + 0.02, N = 14;
      wall('glow', [xb, zb], [xb, za], 1.0, 2.26, (s, t) => G(0.62 - 0.4 * t, [1, 0.6, 0.27]), null, 1, 6); // the niche's lit back, brightest at the counter
      grid('matte', [xb, 1.0, za], [sx - xb, 0, 0], [0, ys - 1.0, 0], 1, 1, C(P.shell, 0.9)); grid('matte', [xb, 1.0, zb], [0, ys - 1.0, 0], [sx - xb, 0, 0], 1, 1, C(P.shell, 0.9)); // its cheeks
      for (let i = 0; i < N; i++) { const t0 = Math.PI * i / N, t1 = Math.PI * (i + 1) / N, p0 = [zc + Math.cos(t0) * ar, ys + Math.sin(t0) * ar], p1 = [zc + Math.cos(t1) * ar, ys + Math.sin(t1) * ar]; // and the arch's soffit
        grid('matte', [xb, p0[1], p0[0]], [0, p1[1] - p0[1], p1[0] - p0[0]], [sx - xb, 0, 0], 1, 1, C(P.shell, 0.8)); }
      [1.38, 1.8].forEach((y, lv) => { const hw = lv ? 0.44 : 0.66; if (ai === 1 && lv) return; box('glass', xb + 0.02, sx - 0.04, y - 0.018, y, zc - hw, zc + hw, [1, 1, 1]); box('glow', sx - 0.045, sx - 0.04, y - 0.016, y - 0.002, zc - hw, zc + hw, G(0.7, [1, 0.8, 0.56])); });
      // bottles: four shapes, six colours; one in three is drawn glowing, as glass with the light behind it
      const shapes = [[[0.036, 0], [0.036, 0.17], [0.014, 0.24], [0.014, 0.3]], [[0.05, 0], [0.058, 0.08], [0.02, 0.16], [0.018, 0.22], [0.03, 0.235]], [[0.042, 0], [0.042, 0.13], [0.022, 0.16], [0.022, 0.2]], [[0.03, 0], [0.055, 0.06], [0.045, 0.14], [0.015, 0.19], [0.015, 0.26]]];
      const cols = [[0.14, 0.04, 0.006], [0.01, 0.06, 0.02], [0.01, 0.025, 0.14], [0.14, 0.008, 0.008], [0.3, 0.24, 0.1], [0.04, 0.02, 0.07]], lit = [[1, 0.45, 0.08], [0.15, 0.7, 0.25], [0.12, 0.3, 1.0], [1, 0.1, 0.08], [1, 0.8, 0.4], [0.5, 0.2, 0.8]], rr = mulberry(77 + ai * 13);
      [[0.96, 0.62, 6], [1.38, 0.6, 6], [1.8, 0.4, 4]].forEach(([y, hw, n], lv) => { if (ai === 1 && lv === 2) return; for (let i = 0; i < n; i++) { const z = zc - hw + (i + 0.5) * 2 * hw / n + (rr() - 0.5) * 0.04, x = XW + 0.1 + rr() * 0.1, s = Math.floor(rr() * 4), c = Math.floor(rr() * 6), gl = rr() < 0.36, sc = 0.9 + rr() * 0.25;
        if (ai === 1 && lv === 0 && Math.abs(z - zc) < 0.3) continue;
        lathe(gl ? 'glow' : 'gloss', shapes[s], x, y, z, gl ? G(0.4, lit[c]) : cols[c], 10, [1, sc, 1]); const top = shapes[s][shapes[s].length - 1]; cyl('metal', x, y + top[1] * sc, y + top[1] * sc + 0.03, z, top[0] * 0.9, top[0] * 0.9, rr() < 0.5 ? P.brass : P.char, 8); } });
      if (ai === 1) { // the middle arch: the lounge's brass clock, and the ship's name under it
        add('metal', new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), M(xb + 0.05, 1.86, zc, 0, 0, Math.PI / 2), P.brass); add('glow', new THREE.CircleGeometry(0.17, 32), M(xb + 0.077, 1.86, zc, Math.PI / 2), G(0.55, [1, 0.9, 0.72]));
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; add('metal', new THREE.BoxGeometry(0.004, i % 3 ? 0.02 : 0.035, 0.008), M(xb + 0.079, 1.86 + Math.cos(a) * 0.145, zc + Math.sin(a) * 0.145, 0, a), P.char); }
        const d = shipDate(), hA = (d.getHours() % 12 + d.getMinutes() / 60) * Math.PI / 6, mA = d.getMinutes() * Math.PI / 30; [[hA, 0.085, 0.012], [mA, 0.13, 0.008]].forEach(([a, len, w]) => add('metal', new THREE.BoxGeometry(0.004, len, w), M(xb + 0.081, 1.86 + Math.cos(a) * len / 2, zc - Math.sin(a) * len / 2, 0, -a), P.char)); } });
    hit('mess:bar', -7.2, 1.25, BZ, 0.9, 0.7, 5.0); }

  // ---- the game table (its board lit under glass, pieces in play) and the orrery turning over it ----
  { const [x, z] = gt; cyl('gloss', x, 0.725, 0.765, z, 0.56, 0.56, P.stone, 36); add('metal', new THREE.TorusGeometry(0.56, 0.012, 6, 36), M(x, 0.745, z, 0, Math.PI / 2), P.brass); add('art', new THREE.CircleGeometry(0.48, 36), M(x, 0.768, z, 0, -Math.PI / 2), [1, 1, 1], A.uv('GAME', 3));
    cyl('metal', x, 0.03, 0.725, z, 0.05, 0.065, P.bronze, 12); cyl('metal', x, 0, 0.03, z, 0.3, 0.33, P.bronze, 24);
    const rr = mulberry(8); for (let i = 0; i < 10; i++) { const a = rr() * Math.PI * 2, d = (60 + rr() * 170) / 256 * 0.48, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (i % 2) cyl('metal', px, 0.769, 0.81, pz, 0.004, 0.017, P.brass, 8); else cyl('glow', px, 0.769, 0.795, pz, 0.014, 0.016, G(0.8, [0.4, 0.8, 1.2]), 8); }
    for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4, f = frame(x + 0.8 * Math.sin(t), z + 0.8 * Math.cos(t), t + Math.PI); // four tan chairs, facing the table
      f.box('matte', 0, 0.47, 0, 0.46, 0.07, 0.44, P.tan, 0.025); add('matte', RBOX(0.44, 0.42, 0.05, 0.02), f.m(0, 0.74, -0.215, 0, -0.14), P.tan); f.cyl('metal', 0, 0.02, 0.44, 0, 0.022, 0.026, P.brass, 8); f.cyl('metal', 0, 0, 0.02, 0, 0.2, 0.22, P.bronze, 18); }
    pool(x, z, 0.771, 0.5, 0.5, 0.2, [0.5, 0.8, 1.1]); hit('mess:game', x, 0.95, z, 1.2, 0.5, 1.2);
    // the orrery: a sun, three brass rings each carrying a world, hung from the luminous ceiling (loungeFrame turns them)
    const oy = 2.02; cyl('metal', x, oy + 0.1, 2.61, z, 0.006, 0.006, P.bronze, 6); cyl('metal', x, oy + 0.06, oy + 0.1, z, 0.012, 0.03, P.brass, 10);
    LG.orr = [x, oy, z]; hit('lounge:orrery', x, oy, z, 1.3, 0.5, 1.3); }

  // ---- the sofa groups: a navy sofa with its back to the glass, two tan armchairs, a stone table, floor lamps ----
  sofas.forEach(([sx, sz]) => { const f = frame(sx, sz, -Math.PI / 2); // local +z is toward the windows
    f.box('metal', 0, 0.05, -1.1, 2.5, 0.1, 0.75, P.char); f.box('matte', 0, 0.26, -1.1, 2.6, 0.34, 0.86, P.navy, 0.05); [-0.82, 0, 0.82].forEach((lx) => { f.box('matte', lx, 0.48, -1.04, 0.8, 0.13, 0.7, C(P.navy, 1.12), 0.05); f.box('matte', lx, 0.72, -1.4, 0.8, 0.4, 0.2, C(P.navy, 1.06), 0.07); });
    [-1.3, 1.3].forEach((lx) => f.box('matte', lx, 0.4, -1.1, 0.2, 0.6, 0.86, P.navy, 0.06)); add('matte', RBOX(0.38, 0.38, 0.12, 0.05), f.m(-0.95, 0.72, -1.22, 0.25, -0.3), P.cream); add('matte', RBOX(0.36, 0.36, 0.12, 0.05), f.m(1.0, 0.72, -1.22, -0.2, -0.3), P.ox);
    [-1.25, 1.25].forEach((lx) => { f.cyl('metal', lx, 0, 0.03, 1.0, 0.26, 0.28, P.bronze, 20); f.cyl('metal', lx, 0.03, 0.2, 1.0, 0.035, 0.04, P.brass, 10); f.box('matte', lx, 0.33, 1.0, 0.8, 0.26, 0.8, P.tan, 0.06); f.box('matte', lx, 0.5, 0.97, 0.62, 0.1, 0.62, C(P.tan, 1.1), 0.04); f.box('matte', lx, 0.7, 1.33, 0.78, 0.5, 0.16, P.tan, 0.06);
      [-0.36, 0.36].forEach((o) => f.box('matte', lx + o, 0.52, 1.0, 0.13, 0.3, 0.74, P.tan, 0.05)); });
    f.box('gloss', 0, 0.4, 0.05, 1.2, 0.04, 0.6, P.stone); f.box('metal', 0, 0.372, 0.05, 1.22, 0.02, 0.62, P.brass); [-0.54, 0.54].forEach((lx) => [-0.24, 0.24].forEach((lz) => f.box('metal', lx, 0.18, 0.05 + lz, 0.03, 0.36, 0.03, P.brass))); f.box('gloss', 0, 0.14, 0.05, 1.0, 0.015, 0.46, P.char);
    f.cyl('metal', -0.25, 0.42, 0.47, 0.05, 0.11, 0.07, P.bronze, 16); for (let i = 0; i < 7; i++) { const a = i * 0.9, q = f.W(-0.25 + Math.cos(a) * 0.05 * (i ? 1 : 0), 0.05 + Math.sin(a) * 0.05 * (i ? 1 : 0)); add('matte', new THREE.SphereGeometry(0.035, 7, 5), M(q[0], 0.485, q[1], a, 0, 0, [1, 0.8, 1]), [0.03, 0.1, 0.03]); } // a bowl of succulents
    f.box('gloss', 0.3, 0.427, 0.1, 0.24, 0.012, 0.17, P.char); add('glow', new THREE.PlaneGeometry(0.2, 0.13), f.m(0.3, 0.4345, 0.1, 0, -Math.PI / 2), G(0.4, [0.55, 0.8, 1.1])); // a data slate
    [-1.52, 1.52].forEach((lx) => { f.cyl('metal', lx, 0, 0.02, -1.42, 0.15, 0.17, P.bronze, 16); f.cyl('metal', lx, 0.02, 1.36, -1.42, 0.012, 0.012, P.brass, 8); const q = f.W(lx, -1.42); add('glow', new THREE.CylinderGeometry(0.14, 0.17, 0.26, 20, 1, true), M(q[0], 1.49, q[1]), G(0.8, [1, 0.82, 0.58])); cyl('metal', q[0], 1.355, 1.365, q[1], 0.172, 0.172, P.brass, 20); pool(q[0], q[1], 0.012, 0.9, 0.9, 0.12, [1, 0.74, 0.45]); }); });
  if (typeof crewPlace === 'function' && sofas.length) { const f = frame(sofas[0][0], sofas[0][1], -Math.PI / 2), q = [f.W(-0.55, -1.0), f.W(0.6, -1.0)];
    crewPlace(K, [{ x: q[0][0], z: q[0][1], ry: -Math.PI / 2, pose: 'sit', dept: 'ops' }, { x: q[1][0], z: q[1][1], ry: -Math.PI / 2, pose: 'sit', dept: 'sci' }, { x: -8.58, z: 19.25, ry: Math.PI / 2, pose: 'sit', dept: 'command' }, { x: -8.58, z: 20.5, ry: Math.PI / 2, pose: 'sit', dept: 'ops' },
      { x: -7.98, z: BZ + 0.75, ry: Math.PI / 2, pose: 'stand', dept: 'ops' }].concat(typeof crewLiveFrame === 'function' ? sofas.slice(1).flatMap(([sx, sz]) => { const g = frame(sx, sz, -Math.PI / 2); return [g.W(-0.55, -1.0), g.W(0.6, -1.0)].map((w) => ({ x: w[0], z: w[1], ry: -Math.PI / 2, pose: 'sit' })); }) : []), 'lounge crew', 61, '4-lounge'); } // (the live crew gets every sofa)

  // ---- the bookcases: timber, a line of light under every shelf, books, a few things between them ----
  [[-7.5, ZA, 0], [-7.5, ZB, Math.PI]].forEach(([x, z, ry], bi) => { const f = frame(x, z, ry), bu = A.uv('BOOKS', 2);
    f.box('wood', 0, 1.06, 0.03, 2.4, 2.12, 0.06, P.wood); [-1.18, 1.18].forEach((lx) => f.box('wood', lx, 1.06, 0.25, 0.05, 2.12, 0.5, P.wood)); f.box('wood', 0, 2.12, 0.25, 2.46, 0.06, 0.52, P.wood); f.box('metal', 0, 0.04, 0.24, 2.3, 0.08, 0.44, P.char);
    [0.1, 0.5, 0.9, 1.3, 1.7].forEach((y, i) => { f.box('wood', 0, y, 0.25, 2.32, 0.03, 0.46, P.wood); add('glow', new THREE.BoxGeometry(2.24, 0.008, 0.012), f.m(0, y + 0.37, 0.44), G(0.75, [1, 0.8, 0.56]));
      const w = i % 2 ? 1.5 : 2.2, cx = i % 2 ? (bi ? 0.35 : -0.35) : 0, q = f.W(cx, 0.36), d = f.W(1, 0), o = f.W(0, 0), dir = [d[0] - o[0], d[1] - o[1]]; // the books' spines face out (+z)
      if (i < 4 || bi) grid('artlit', [q[0] - dir[0] * w / 2, y + 0.016, q[1] - dir[1] * w / 2], [dir[0] * w, 0, dir[1] * w], [0, 0.31, 0], 1, 1, [1, 1, 1], [bu[0], bu[1], bu[0] + (bu[2] - bu[0]) * w / 2.3, bu[3]]);
      if (i < 4 || bi) { const t = f.W(cx, 0.2); add('matte', new THREE.BoxGeometry(w, 0.004, 0.3), M(t[0], y + 0.325, t[1], ry), [0.3, 0.27, 0.2]); } });
    const sgn = bi ? -1 : 1; f.lathe('gloss', [[0.05, 0], [0.085, 0.07], [0.06, 0.2], [0.03, 0.26], [0.04, 0.3]], sgn * 0.82, 0.515, 0.26, bi ? P.navy : P.ox, 14); add('metal', new THREE.IcosahedronGeometry(0.1, 0), f.m(sgn * 0.85, 1.42, 0.26, 0.4, 0.3), P.brass);
    f.box('metal', sgn * 0.8, 1.86, 0.2, 0.34, 0.26, 0.02, P.bronze); add('artlit', new THREE.PlaneGeometry(0.3, 0.22), f.m(sgn * 0.8, 1.86, 0.212), [1, 1, 1], A.uv('CHART' + (bi ? 1 : 2), 3));
    const hq = f.W(0, 0.3); hit('lounge:books', hq[0], 1.1, hq[1], bi ? 2.3 : 2.3, 1.9, 0.5); });

  // ---- the keepsake wall (forward end): five lit niches in a white surround over a timber base ----
  { const xa = -6.15, xb = -2.55, zf = ZA + 0.32, zw = ZA + 0.02, fr = (x0, x1, y0, y1) => box('gloss', x0, x1, y0, y1, ZA, zf, P.shell);
    box('wood', xa, xb, 0.08, 0.86, ZA, ZA + 0.42, P.wood); box('metal', xa + 0.03, xb - 0.03, 0, 0.08, ZA, ZA + 0.38, P.char); box('gloss', xa - 0.02, xb + 0.02, 0.86, 0.9, ZA, ZA + 0.45, P.stone);
    for (let i = 0; i < 4; i++) { const x = xa + (i + 0.5) * (xb - xa) / 4; box('metal', x - 0.44, x - 0.436, 0.14, 0.8, ZA + 0.42, ZA + 0.424, P.char); rodX('metal', x - 0.1, x + 0.1, 0.72, ZA + 0.44, 0.008, P.brass, 6); }
    fr(xa, xb, 0.9, 0.96); fr(xa, xb, 1.58, 1.66); fr(xa, xb, 2.28, 2.5); fr(xa, xa + 0.1, 0.96, 2.28); fr(xb - 0.1, xb, 0.96, 2.28); fr(-3.85, -3.75, 0.96, 2.28); fr(-5.0, -4.9, 0.96, 1.58); // (top row: one wide niche and one small; bottom row: three)
    const pu = A.uv('PLAQUE', 2); wall('artlit', [-5.1, zf + 0.004], [-3.6, zf + 0.004], 2.31, 2.47, [1, 1, 1], pu);
    const niche = (x0, x1, y0, y1, tint) => { wall('glow', [x0, zw], [x1, zw], y0, y1, (s, t) => G(0.5 - 0.3 * Math.abs(t - 0.35), tint || [0.95, 0.9, 0.82]), null, 1, 4); box('glow', x0, x1, y1 - 0.012, y1 - 0.004, zf - 0.06, zf - 0.03, G(1)); };
    const N = [[-6.05, -3.85, 1.66, 2.28], [-3.75, -2.65, 1.66, 2.28], [-6.05, -5.0, 0.96, 1.58], [-4.9, -3.85, 0.96, 1.58], [-3.75, -2.65, 0.96, 1.58]];
    N.forEach(([x0, x1, y0, y1], i) => { niche(x0, x1, y0, y1, i === 3 ? [0.45, 0.7, 1.0] : [1, 0.8, 0.56]); const lu = A.uv('LAB' + i, 1), cx = (x0 + x1) / 2; wall('artlit', [cx - 0.16, zf + 0.004], [cx + 0.16, zf + 0.004], y0 - 0.075, y0 - 0.008, [1, 1, 1], lu);
      hit('lounge:k' + i, cx, (y0 + y1) / 2, zf - 0.1, x1 - x0, y1 - y0, 0.4); });
    const zc = ZA + 0.17;
    { const [x0, x1, y0] = N[0], x = (x0 + x1) / 2, y = y0 + 0.34, hull = (xx, yy, zz, n) => C(P.shell, 0.75 + 0.25 * n.y), dk = C(P.shellD, 0.7); // the model: the ship herself (her swept saucer, the hull under and aft of it, low nacelles, the pod over her back), on a brass stand
      add('gloss', new THREE.SphereGeometry(0.3, 30, 12), M(x - 0.22, y + 0.03, zc, 0, 0, 0, [1.25, 0.1, 0.44]), hull); add('gloss', new THREE.SphereGeometry(0.1, 16, 8), M(x - 0.2, y + 0.06, zc, 0, 0, 0, [1.3, 0.25, 0.5]), dk);
      add('gloss', new THREE.SphereGeometry(0.1, 18, 10), M(x + 0.3, y - 0.07, zc, 0, 0, 0, [3.4, 0.55, 0.62]), (xx, yy, zz, n) => C(P.shellD, 0.6 + 0.4 * n.y)); add('gloss', new THREE.BoxGeometry(0.2, 0.07, 0.05), M(x + 0.08, y - 0.02, zc, 0, 0, -0.3), dk);
      [-1, 1].forEach((s) => { add('gloss', new THREE.CylinderGeometry(0.017, 0.02, 0.46, 10), M(x + 0.5, y - 0.1, zc + s * 0.115, 0, 0, Math.PI / 2), dk); add('gloss', new THREE.BoxGeometry(0.13, 0.008, 0.1), M(x + 0.42, y - 0.09, zc + s * 0.065, s * 0.35, 0, 0), dk);
        add('glow', new THREE.SphereGeometry(0.019, 8, 6), M(x + 0.27, y - 0.1, zc + s * 0.115), G(0.9, [1, 0.42, 0.16])); add('glow', new THREE.BoxGeometry(0.26, 0.012, 0.004), M(x + 0.52, y - 0.1, zc + s * 0.115 + s * 0.019), G(0.6, [0.4, 0.7, 1.2])); });
      add('gloss', new THREE.SphereGeometry(0.05, 12, 8), M(x + 0.2, y + 0.12, zc, 0, 0, 0, [2.2, 0.5, 0.8]), hull); add('gloss', new THREE.BoxGeometry(0.05, 0.1, 0.02), M(x + 0.22, y + 0.07, zc), dk); add('glow', new THREE.SphereGeometry(0.014, 8, 6), M(x + 0.09, y + 0.12, zc), G(0.9, [1, 0.42, 0.16]));
      add('glow', new THREE.SphereGeometry(0.022, 10, 8), M(x - 0.02, y - 0.085, zc, 0, 0, 0, [0.5, 1, 1]), G(0.9, [0.4, 0.75, 1.2])); cyl('metal', x + 0.25, y0, y - 0.11, zc, 0.006, 0.006, P.brass, 6); cyl('metal', x + 0.25, y0, y0 + 0.02, zc, 0.09, 0.1, P.bronze, 16); }
    { const [x0, x1, y0] = N[1], x = (x0 + x1) / 2, y = y0 + 0.3; // a globe of Kessra IV in a brass meridian
      add('gloss', new THREE.SphereGeometry(0.17, 28, 18), M(x, y, zc, 0.4, 0, 0.3), (xx, yy, zz) => { const f = Math.sin(xx * 23) + Math.sin(yy * 19 + 1.3) + Math.sin(zz * 27 + 0.7) + 0.6 * Math.sin((xx + zz) * 41), ice = Math.abs(yy - y) > 0.145; return ice ? [0.5, 0.55, 0.6] : f > 0.9 ? [0.04, 0.1, 0.03] : f > 0.6 ? [0.16, 0.12, 0.06] : C([0.01, 0.05, 0.16], 0.8 + 0.1 * f); });
      add('metal', new THREE.TorusGeometry(0.185, 0.008, 6, 36), M(x, y, zc, 0, 0, 0.3), P.brass); cyl('metal', x, y0 + 0.02, y - 0.18, zc, 0.01, 0.014, P.brass, 8); cyl('metal', x, y0, y0 + 0.02, zc, 0.085, 0.1, P.bronze, 18); }
    { const [x0, x1, y0] = N[2], x = (x0 + x1) / 2; // the deck league cup
      cyl('gloss', x, y0, y0 + 0.05, zc, 0.075, 0.085, P.stone, 4); lathe('metal', [[0.05, 0], [0.05, 0.012], [0.014, 0.03], [0.012, 0.1], [0.028, 0.125], [0.07, 0.2], [0.086, 0.32], [0.09, 0.33]], x, y0 + 0.05, zc, P.brass, 22);
      [-1, 1].forEach((s) => add('metal', new THREE.TorusGeometry(0.045, 0.007, 6, 14, Math.PI), M(x + s * 0.088, y0 + 0.3, zc, 0, 0, s * -Math.PI / 2), P.brass)); }
    { const [x0, x1, y0] = N[3], x = (x0 + x1) / 2, rr = mulberry(31); // the ice crystal: a cluster that glows
      cyl('gloss', x, y0, y0 + 0.04, zc, 0.12, 0.13, P.stone, 6); for (let i = 0; i < 7; i++) { const a = rr() * 7, d = i ? 0.035 + rr() * 0.04 : 0, hh = i ? 0.1 + rr() * 0.12 : 0.26;
        add('glow', new THREE.OctahedronGeometry(0.035, 0), M(x + Math.cos(a) * d, y0 + 0.04 + hh * 0.5, zc + Math.sin(a) * d * 0.7, a, (rr() - 0.5) * 0.5, (rr() - 0.5) * 0.6, [1, hh / 0.07, 1]), (xx, yy) => G(0.35 + 2.2 * (yy - y0 - 0.04), [0.45, 0.85, 1.15])); } }
    { const [x0, x1, y0] = N[4], x = (x0 + x1) / 2, y = y0 + 0.24; // the sextant, on a timber block
      box('wood', x - 0.14, x + 0.14, y0, y0 + 0.04, zc - 0.07, zc + 0.07, P.wood); add('metal', new THREE.TorusGeometry(0.2, 0.01, 6, 20, Math.PI / 3), M(x, y + 0.06, zc, 0, 0, -Math.PI / 2 - Math.PI / 6), P.brass);
      [-Math.PI / 6, Math.PI / 6, 0].forEach((a, i) => add('metal', new THREE.BoxGeometry(0.012, i === 2 ? 0.24 : 0.2, 0.006), M(x + Math.sin(a) * 0.1, y + 0.06 - Math.cos(a) * 0.1, zc + (i === 2 ? 0.008 : 0), 0, 0, a), i === 2 ? P.bronze : P.brass));
      add('metal', new THREE.CylinderGeometry(0.014, 0.018, 0.13, 10), M(x - 0.03, y + 0.07, zc + 0.02, 0, 0, Math.PI / 2), P.brass); cyl('metal', x, y0 + 0.04, y - 0.05, zc, 0.006, 0.006, P.brass, 6); }
    kitSeg(K, xa, zf, xb, zf, 0.12); }

  // ---- the aft end wall: the ship's bell, the music console between its speakers, the quiz board, the first hull plate ----
  { const zw = ZB, zf = ZB - 0.07, pan = (x0, x1, y0, y1, c) => box('gloss', x0, x1, y0, y1, zf, zw, c || P.shell);
    pan(-6.15, -2.55, 0.5, 2.5); box('metal', -6.15, -2.55, 0.42, 0.5, zf - 0.02, zw, P.bronze); box('glow', -6.1, -2.6, 0.385, 0.41, zf, zf + 0.004, G(0.8)); box('glow', -6.1, -2.6, 2.5, 2.525, zf, zf + 0.004, G(0.8));
    // the music console: its screen, a speaker either side with a lit ring
    const mu = A.uv('MUSIC', 2); box('metal', -4.75, -3.95, 1.2, 1.78, zf - 0.03, zf, P.bronze); wall('art', [-3.98, zf - 0.032], [-4.72, zf - 0.032], 1.24, 1.74, [1, 1, 1], mu);
    [-5.05, -3.65].forEach((x) => { box('matte', x - 0.16, x + 0.16, 0.7, 2.2, zf - 0.05, zf, [0.02, 0.018, 0.016]); [1.0, 1.45, 1.9].forEach((y) => { add('metal', new THREE.TorusGeometry(0.11, 0.012, 6, 24), M(x, y, zf - 0.052, 0, 0, 0), P.bronze); add('matte', new THREE.CircleGeometry(0.1, 20), M(x, y, zf - 0.053, Math.PI), [0.006, 0.006, 0.005]); add('glow', new THREE.TorusGeometry(0.094, 0.004, 4, 24), M(x, y, zf - 0.056), G(0.7, [1, 0.7, 0.4])); }); });
    wall('artlit', [-4.19, zf - 0.004], [-4.51, zf - 0.004], 1.08, 1.15, [1, 1, 1], A.uv('LAB7', 1)); hit('lounge:music', -4.35, 1.5, zf - 0.2, 1.8, 1.3, 0.4);
    // the bell on its timber board
    { const x = -5.72, y = 1.55; box('wood', x - 0.24, x + 0.24, y - 0.42, y + 0.36, zf - 0.03, zf, P.wood); box('metal', x - 0.02, x + 0.02, y + 0.2, y + 0.24, zf - 0.2, zf - 0.03, P.brass);
      lathe('metal', [[0.115, 0], [0.105, 0.02], [0.072, 0.07], [0.058, 0.15], [0.04, 0.2], [0.012, 0.215]], x, y - 0.02, zf - 0.17, P.brass, 22); cyl('metal', x, y - 0.03, y + 0.02, zf - 0.17, 0.014, 0.02, P.bronze, 8); cyl('matte', x, y - 0.3, y - 0.03, zf - 0.17, 0.008, 0.008, P.cream, 6); cyl('matte', x, y - 0.33, y - 0.3, zf - 0.17, 0.016, 0.012, P.cream, 6);
      wall('artlit', [x + 0.16, zf - 0.034], [x - 0.16, zf - 0.034], y - 0.4, y - 0.333, [1, 1, 1], A.uv('LAB6', 1)); hit('lounge:bell', x, y, zf - 0.2, 0.5, 0.8, 0.4); }
    // the quiz board, and under it the first plate of the hull
    box('metal', -3.4, -2.66, 1.38, 1.9, zf - 0.03, zf, P.bronze); wall('art', [-2.69, zf - 0.032], [-3.37, zf - 0.032], 1.42, 1.86, [1, 1, 1], A.uv('QUIZ', 2)); hit('lounge:quiz', -3.03, 1.64, zf - 0.2, 0.8, 0.6, 0.4);
    add('metal', new THREE.BoxGeometry(0.5, 0.3, 0.025), M(-3.03, 1.0, zf - 0.03, 0, 0.12, 0), (xx, yy, zz) => C(P.steel, 0.8 + 0.5 * Math.sin(xx * 60) * Math.sin(yy * 50))); [[-0.21, 0.11], [0.21, 0.11], [-0.21, -0.11], [0.21, -0.11]].forEach(([dx, dy]) => cyl('metal', -3.03 + dx, 1.0 + dy - 0.01, 1.0 + dy + 0.01, zf - 0.048, 0.012, 0.012, P.bronze, 6));
    wall('artlit', [-2.87, zf - 0.004], [-3.19, zf - 0.004], 0.74, 0.807, [1, 1, 1], A.uv('LAB5', 1)); hit('lounge:plate', -3.03, 1.0, zf - 0.2, 0.6, 0.45, 0.4);
    grid('add', [-6.1, 0.012, zf], [3.5, 0, 0], [0, 0, -0.9], 1, 1, G(0.12), (() => { const u = A.uv('STREAK', 3); return [u[0], u[3], u[2], u[1]]; })()); }

  // ---- the lighting panel on the forward rib, by the door ----
  { const x = XG - 0.26, z = RZ[0]; box('metal', x - 0.012, x, 1.24, 1.56, z - 0.1, z + 0.1, P.bronze); wall('art', [x - 0.014, z - 0.085], [x - 0.014, z + 0.085], 1.265, 1.535, [1, 1, 1], A.uv('LIGHTS', 2)); hit('lounge:lights', x - 0.1, 1.4, z, 0.3, 0.5, 0.4); }

  // ---- the planters in the passage-side corners, and framed star charts along the passage ----
  its('planter').forEach((i) => { const [x, z] = W2(...i.c); lathe('metal', [[0.2, 0], [0.24, 0.05], [0.3, 0.55], [0.31, 0.62], [0.27, 0.62]], x, 0, z, P.bronze, 20); cyl('matte', x, 0.58, 0.6, z, 0.27, 0.27, [0.01, 0.008, 0.006], 18); });
  { const pr = [], r = mulberry(9); for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, t = 0.35 + r() * 0.9, g = new THREE.PlaneGeometry(0.16, 0.75 + r() * 0.5); g.translate(0, 0.4, 0); g.rotateX(-t * 0.7); g.rotateY(a); pr.push({ geo: g, mat: LEAF }); }
    const ims = kitProps({ root }, pr, its('planter').map((i) => { const [x, z] = W2(...i.c); return { x, z, y: 0.6, ry: 0 }; }), 'lounge planters'); }
  [16.6, 18.5, 20.4].forEach((z, i) => { const x = 1.34; box('metal', x - 0.025, x, 1.18, 1.92, z - 0.5, z + 0.5, P.bronze); wall('artlit', [x - 0.027, z - 0.46], [x - 0.027, z + 0.46], 1.22, 1.88, [1, 1, 1], A.uv('CHART' + i, 3));
    rodZ('metal', x - 0.1, 2.0, z - 0.3, z + 0.3, 0.012, P.brass, 8); box('metal', x - 0.1, x, 1.99, 2.01, z - 0.01, z + 0.01, P.brass); box('glow', x - 0.112, x - 0.088, 1.985, 1.989, z - 0.28, z + 0.28, G(1)); wall('add', [x - 0.03, z - 0.6], [x - 0.03, z + 0.6], 1.0, 1.99, G(0.16), A.uv('WASH', 3)); });

  // ---- the meshes: one per material ----
  const mk = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, o)), ct = loungeCarpet();
  const mats = LG.mats = { carpet: mk({ map: ct, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 }), matte: mk({ roughness: 0.86, metalness: 0, envMapIntensity: 0.22 }), gloss: mk({ roughness: 0.2, metalness: 0.04, envMapIntensity: 0.85 }),
    metal: mk({ roughness: 0.32, metalness: 0.88, envMapIntensity: 1.1 }), artlit: mk({ map: A.t, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.3 }), wood: WOOD, stars: MS.stars, glass: MM.glass,
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), art: new THREE.MeshBasicMaterial({ map: A.t, toneMapped: false }),
    add: new THREE.MeshBasicMaterial({ map: A.t, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  { const u = b.B.carpet.u, p = b.B.carpet.p; for (let i = 0; i < p.length / 3; i++) { u[i * 2] = p[i * 3] / 0.9; u[i * 2 + 1] = p[i * 3 + 2] / 0.9; } } // the carpet's weave repeats every 0.9 m
  Object.keys(b.B).forEach((k) => { const g = b.geo(k); if (!g || !mats[k]) return; const m = mesh(g, mats[k], 0, 0, 0, root); m.name = 'lounge ' + k; if (k === 'add') m.renderOrder = 2; });
  mats.artlit.userData.lgBase = 0.42; // (its pictures are painted as screen colours)
  LG.lit = [mats.carpet, mats.matte, mats.gloss, mats.metal, mats.artlit]; if (ctx.wall) LG.lit.push(ctx.wall);
  // the orrery's moving parts: three rings (each its own small mesh, turned by loungeFrame) and the sun
  { const [x, y, z] = LG.orr, tilt = [[0.32, 0.1], [-0.2, 0.5], [0.12, -0.35]], rad = [0.24, 0.38, 0.52], wc = [[0.03, 0.12, 0.3], [0.3, 0.13, 0.04], [0.3, 0.33, 0.38]];
    LG.sun = mesh(new THREE.SphereGeometry(0.06, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), x, y, z, root); LG.sun.name = 'lounge orrery sun';
    rad.forEach((rr, i) => { const ob = loungeBuilder(); ob.add('m', new THREE.TorusGeometry(rr, 0.006, 6, 56), ob.M(0, 0, 0, 0, Math.PI / 2), P.brass); ob.add('m', new THREE.SphereGeometry(0.026 + i * 0.008, 14, 10), ob.M(rr, 0, 0), wc[i]); if (i === 2) ob.add('m', new THREE.SphereGeometry(0.012, 8, 6), ob.M(rr + 0.06, 0.02, 0), [0.4, 0.38, 0.35]);
      const gp = new THREE.Group(); gp.position.set(x, y, z); gp.rotation.set(tilt[i][0], 0, tilt[i][1]); root.add(gp); const m = mesh(ob.geo('m'), mats.metal, 0, 0, 0, gp); m.name = 'lounge orrery ring'; LG.rings.push(m); }); }
  // the glass you are served: hidden until you order
  { const gm = new THREE.MeshStandardMaterial({ color: 0xb06a20, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.0, transparent: true, opacity: 0.9 }); LG.glass = mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.1, 14), gm, -6.98, 1.122, BZ - 0.75, root); LG.glass.name = 'lounge drink'; LG.glass.visible = false; }
  loungeStations(); loungeScene(LG.scene, true); LG.ms = Math.round(performance.now() - t0);
}

// ---------- each frame on Deck 4 (messFrame): the orrery turns, the lighting scene fades, the glow takes the alert's colour ----------
const _lgC = new THREE.Color();
function loungeFrame(t) {
  if (!LG.mats) return; const S = LG_SCENES[LG.scene], M = LG.mats, red = state.alert === 'red', pk = red ? 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4)) : 1;
  if (!reduceMotion) LG.rings.forEach((m, i) => { m.rotation.y = t * [0.5, 0.31, 0.19][i] + i * 2; });
  const cur = LG.cur || (LG.cur = { lit: S.lit, glow: S.glow.slice(), pool: S.pool }), k = LG.snap ? 1 : 0.06; LG.snap = false;
  cur.lit += (S.lit - cur.lit) * k; cur.pool += (S.pool - cur.pool) * k; for (let i = 0; i < 3; i++) cur.glow[i] += (S.glow[i] - cur.glow[i]) * k;
  LG.lit.forEach((m) => m.color.setScalar(cur.lit * (m.userData.lgBase || 1)));
  _lgC.setHex(ALERTS[state.alert].strip); const a = 1.55 * pk; M.glow.color.setRGB(_lgC.r * a * cur.glow[0], _lgC.g * a * cur.glow[1], _lgC.b * a * cur.glow[2]);
  M.add.color.setRGB(_lgC.r * 1.4 * pk * cur.pool * cur.glow[0], _lgC.g * 1.4 * pk * cur.pool * cur.glow[1], _lgC.b * 1.4 * pk * cur.pool * cur.glow[2]);
}
function loungeScene(s, snap) { LG.scene = s; LG.snap = !!snap; if (LG.atlas) LG.atlas.redraw('LIGHTS'); if (snap) loungeFrame(0); }

// ---------- the stations: what each thing says, and what it does ----------
function loungeStations() {
  const role = 'Crew lounge · Deck 4', st = (id, title, panel) => { STATIONS[id] = { title, role, panel }; };
  const drinks = [['Synthehol ale', 0xb06a20, 'Synthehol ale, cold. It tastes like it should.'], ['Ginger beer', 0xd9b45a, 'A ginger beer slides down the bar.'], ['Kessran tea', 0x5a7a3a, 'Tea, because someone has to stay sharp.']];
  st('mess:bar', 'Lounge bar', () => ({ read: [['On tap', 'Synthehol ale, ginger beer'], ['Your glass', LG.drink || 'Empty'], ['Tonight', 'Quiz at 2000, both watches welcome']], note: 'Off-watch crew drift in here after the evening meal.',
    acts: drinks.map(([n, c, line]) => ({ label: n, on: LG.drink === n, fn: () => { LG.drink = n; LG.glass.material.color.setHex(c); LG.glass.visible = true; beep([420, 520], 0.08, 0.03); toast(line, 'Crew lounge'); renderPanel(); } }))
      .concat([{ label: 'Hand the glass back', disabled: !LG.drink, fn: () => { LG.drink = null; LG.glass.visible = false; beep([520, 420], 0.06, 0.02); renderPanel(); } }]) }));
  st('mess:game', 'Game table', () => ({ read: [['Game', 'Four rings, twelve sectors, ten pieces'], ['Standing', 'Engineering leads the deck league']], note: 'A strategy game played on a lit board under the glass.',
    acts: [{ label: 'Play a round', fn: () => { beep([660, 880, 990], 0.1, 0.03); toast(Math.random() < 0.5 ? 'You win, narrowly. Somebody from engineering demands a rematch.' : 'You lose in nine moves. The table chimes politely.', 'Crew lounge'); } }] }));
  st('lounge:lights', 'Lounge lighting', () => ({ read: [['Scene', LG_SCENES[LG.scene].name]], note: 'The lounge keeps its own light, whatever the watch.', acts: Object.keys(LG_SCENES).map((s) => ({ label: LG_SCENES[s].name, on: LG.scene === s, fn: () => { loungeScene(s); beep([700, 880], 0.05, 0.025); renderPanel(); } })) }));
  st('lounge:orrery', 'Orrery', () => { const s = SYSTEMS[LG.sys]; return { read: [['Showing', s.star], ['Worlds', String(s.planets)], ['Of note', s.planet + ': ' + s.cls.toLowerCase()], ['We are at', sysCur().star]], note: 'Brass rings turn the worlds of a system round its star. It was a gift from the yard that built her.',
    acts: [{ label: 'Next system', fn: () => { LG.sys = (LG.sys + 1) % SYSTEMS.length; LG.sun.material.color.setHex(SYSTEMS[LG.sys].starColor); beep([523, 659, 784], 0.07, 0.025); renderPanel(); } },
      { label: 'Show where we are', disabled: SYSTEMS[LG.sys] === sysCur(), fn: () => { LG.sys = SYSTEMS.indexOf(sysCur()); LG.sun.material.color.setHex(sysCur().starColor); beep([784, 659], 0.07, 0.025); renderPanel(); } }] }; });
  st('lounge:bell', 'Ship’s bell', () => { const d = shipDate(), n = ((d.getHours() % 4) * 2 + (d.getMinutes() >= 30 ? 1 : 0)) || 8; return { read: [['Cast', 'From the yard’s first pour of her hull alloy'], ['This half hour', n + (n === 1 ? ' bell' : ' bells')]], note: 'Struck on the half hour through each four-hour watch: one bell to eight.',
    acts: [{ label: 'Strike the watch', fn: () => { for (let i = 0; i < n; i++) setTimeout(() => beep([1568, 1046], 0.16, 0.05), i * (i % 2 ? 330 : 620) + Math.floor(i / 2) * 300); toast(n + (n === 1 ? ' bell.' : ' bells.') + (n === 8 ? ' The watch is relieved.' : ''), 'Crew lounge'); } }] }; });
  st('lounge:music', 'Lounge audio', () => ({ read: [['Playing', LG.track < 0 ? 'Nothing' : LG_TRACKS[LG.track][0]]], note: 'The crew’s own recordings. Requests go to whoever is nearest.',
    acts: LG_TRACKS.map(([n, notes], i) => ({ label: n, on: LG.track === i, fn: () => { LG.track = i; LG.atlas.redraw('MUSIC'); beep(notes, 0.22, 0.03); renderPanel(); } })).concat([{ label: 'Stop', disabled: LG.track < 0, fn: () => { LG.track = -1; LG.atlas.redraw('MUSIC'); renderPanel(); } }]) }));
  st('lounge:quiz', 'Deck league quiz', () => { const [q, ans, right] = LG_QUIZ[LG.quiz % LG_QUIZ.length]; return { read: [['Question ' + (LG.quiz % LG_QUIZ.length + 1), q], ['League', 'Engineering 14 · Sciences 12 · Operations 11 · Command 9']], note: 'Answer for your department. The board keeps score until 2000.',
    acts: ans.map((a, i) => ({ label: a, fn: () => { const ok = i === right; beep(ok ? [660, 880, 1046] : [330, 262], 0.09, 0.03); toast(ok ? 'Correct. A point for your department.' : 'Not that one. It was: ' + ans[right] + '.', 'Deck league'); LG.quiz++; renderPanel(); } })) }; });
  st('lounge:books', 'Lounge library', () => ({ read: [['Shelves', 'Paper books, lent on trust'], ['Rule', 'Take one, leave one']], note: 'Every ship gathers a library. This one runs to sea stories and manuals.', acts: [{ label: 'Borrow a book', fn: () => { const [t, l] = LG_BOOKS[Math.floor(Math.random() * LG_BOOKS.length)]; beep([392, 494], 0.06, 0.02); toast(t + ': “' + l + '”', 'Lounge library'); } }] }));
  st('lounge:plate', 'Hull plate 0001', () => ({ read: [['What', 'The first plate cut for the hull'], ['Kept', 'Never fitted: the yard held it back for the crew']], note: 'Signed on the back by everyone who built her.', acts: [] }));
  st('lounge:k0', 'Model of the Santa Fe', () => ({ read: [['Scale', '1 to 500'], ['Made by', 'The commissioning crew, from yard offcuts'], ['The real one', state.speed === 'warp' ? 'At warp' : state.speed === 'stop' ? 'Holding station' : 'Under way']], note: 'Its nacelles are lit whenever the lounge is open, which is always.', acts: [] }));
  st('lounge:k1', 'Globe of Kessra IV', () => ({ read: [['World', SYSTEMS[0].planet + ', ' + SYSTEMS[0].star + ' system'], ['Kind', SYSTEMS[0].cls], ['Life', SYSTEMS[0].life]], note: 'The first world the ship charted. Sciences turned the survey into a globe.', acts: [] }));
  st('lounge:k2', 'Deck league cup', () => ({ read: [['Holders', 'Engineering, three seasons running'], ['Played for', 'Quiz, the game table, the sparring mat']], note: 'The handles have been mended twice.', acts: [{ label: 'Read the engraving', fn: () => toast('“Won fairly, mostly.”', 'Deck league cup') }] }));
  st('lounge:k3', 'Mira Vey ice crystal', () => ({ read: [['From', SYSTEMS[2].planet + ', ' + SYSTEMS[2].star], ['Found', 'Under the ice shelf, by a survey team'], ['Note', 'It glows on its own. Sciences has three theories.']], note: 'Cleared by sickbay before it was allowed in here.', acts: [] }));
  st('lounge:k4', 'Navigator’s sextant', () => ({ read: [['Use', 'Measures a star’s angle by hand'], ['Custom', 'Every new navigator takes one sight with it']], note: 'It has never once disagreed with the computer by more than a degree.',
    acts: [{ label: 'Take a sight', fn: () => { beep([880, 988], 0.06, 0.025); toast('You bring ' + sysDest().star + ' down to the horizon line. Bearing ' + sysDest().heading + ', near enough.', 'Sextant'); } }] }));
}
// paint the shared image while the ship loads, not when the deck is first built
(window.requestIdleCallback || ((f) => setTimeout(f, 2500)))(() => { try { loungeAtlas(); } catch (e) { console.warn('lounge image', e); } });
