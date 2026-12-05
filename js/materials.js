// USS Santa Fe · materials.js
// Emblem, procedural surface textures, reflection environment and the material library.
// Files share one global scope and load in order (see index.html).
'use strict';

// ---------- emblem (original: hexagon + compass star) ----------
function drawCrest(g, cx, cy, s, color, lw) {
  g.save(); g.translate(cx, cy); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = lw;
  g.beginPath();
  for (let i = 0; i < 6; i++) { const a = (60 * i - 90) * D2R; const px = s * Math.cos(a), py = s * Math.sin(a); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath(); g.stroke();
  const star = (L, W, rot) => {
    g.save(); g.rotate(rot); g.beginPath();
    g.moveTo(0, -L); g.lineTo(W, -W); g.lineTo(L * 0.62, 0); g.lineTo(W, W); g.lineTo(0, L); g.lineTo(-W, W); g.lineTo(-L * 0.62, 0); g.lineTo(-W, -W);
    g.closePath(); g.fill(); g.restore();
  };
  star(s * 0.78, s * 0.11, 0);
  g.globalAlpha *= 0.55; star(s * 0.42, s * 0.07, Math.PI / 4);
  g.restore();
}

// ---------- surface textures ----------
function noise(g, W, H, n, a, seed) { const r = mulberry(seed); for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,240,220,${a})` : `rgba(0,0,0,${a * 1.4})`; g.fillRect(r() * W, r() * H, 1.4, 1.4); } }
function fastener(g, x, y, r) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(x + 1, y + 1, r, 0, 7); g.fill(); g.fillStyle = '#8f8880'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 7); g.fill(); }
// Wall: one 1.2 m bay x 3.3 m at 160 px/m. Canvas top = ceiling.
function wallCanvases() {
  const W = 192, H = 528, Y = (m) => H - m * 160;
  const c = cnv(W, H), g = c.getContext('2d'), e = cnv(W, H), ge = e.getContext('2d');
  // upper service band with recessed louver shadow depth
  g.fillStyle = '#565049'; g.fillRect(0, 0, W, Y(2.72));
  g.fillStyle = 'rgba(255,250,242,0.08)'; g.fillRect(0, 2, W, 2);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(0,0,0,0.52)'; g.fillRect(22, 16 + i * 11, W - 44, 4.5);
    g.fillStyle = 'rgba(255,248,236,0.12)'; g.fillRect(22, 20.5 + i * 11, W - 44, 1.2);
  }
  // main panel: warm TNG matte sandstone paint with faint horizontal satin brush
  const gr = g.createLinearGradient(0, Y(2.72), 0, Y(1.02)); gr.addColorStop(0, '#dbd3c6'); gr.addColorStop(0.55, '#d1c8ba'); gr.addColorStop(1, '#c6bdb0');
  g.fillStyle = gr; g.fillRect(0, Y(2.72), W, Y(1.02) - Y(2.72));
  for (let yy = Y(2.72); yy < Y(1.02); yy += 3) { g.fillStyle = (yy % 6 === 0) ? 'rgba(255,250,240,0.025)' : 'rgba(40,32,24,0.022)'; g.fillRect(0, yy, W, 1); }
  [[2.62, 1.92], [1.86, 1.1]].forEach(([top, bot]) => {
    const x0 = 14, x1 = W - 14, y0 = Y(top), y1 = Y(bot);
    g.fillStyle = 'rgba(116,108,96,0.075)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(255,250,242,0.55)'; g.fillRect(x0, y1 - 2, x1 - x0, 2); g.fillRect(x1 - 2, y0, 2, y1 - y0);
    g.fillStyle = 'rgba(40,28,18,0.42)'; g.fillRect(x0, y0, x1 - x0, 2); g.fillRect(x0, y0, 2, y1 - y0);
    g.strokeStyle = 'rgba(255,250,242,0.14)'; g.lineWidth = 1; g.strokeRect(x0 + 3.5, y0 + 3.5, x1 - x0 - 7, y1 - y0 - 7);
    [[x0 + 8, y0 + 8], [x1 - 8, y0 + 8], [x0 + 8, y1 - 8], [x1 - 8, y1 - 8]].forEach(([fx, fy]) => fastener(g, fx, fy, 2.2));
  });
  // crisp Starfleet ID badge on upper panel & subtle technical stencil on lower panel
  { const tx = 22, ty = Y(2.62) + 13;
    g.fillStyle = '#4e191e'; g.beginPath(); g.roundRect(tx, ty, 52, 12, 3); g.fill();
    g.fillStyle = '#e8b074'; g.beginPath(); g.roundRect(tx + 2, ty + 2, 12, 8, 2); g.fill();
    g.fillStyle = 'rgba(242,226,204,0.82)'; g.fillRect(tx + 17, ty + 3, 29, 2); g.fillRect(tx + 17, ty + 7, 20, 1.5);
    g.fillStyle = 'rgba(70,62,54,0.38)'; g.font = `600 8px ${MONO}`; g.textBaseline = 'top'; g.fillText('WL-A4', W - 46, Y(1.86) + 10); }
  // brushed steel & warm bronze-champagne chair rail
  const rg = g.createLinearGradient(0, Y(1.02), 0, Y(0.95)); rg.addColorStop(0, '#968f86'); rg.addColorStop(0.45, '#7c766e'); rg.addColorStop(1, '#58534d');
  g.fillStyle = rg; g.fillRect(0, Y(1.02), W, Y(0.95) - Y(1.02));
  g.fillStyle = 'rgba(255,248,236,0.52)'; g.fillRect(0, Y(1.02), W, 2);
  g.fillStyle = 'rgba(232,188,136,0.35)'; g.fillRect(0, Y(1.02) + 3, W, 1.5);
  g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, Y(0.95) - 2, W, 2);
  // armored dado with beveled perimeter & subtle vertical rib seam
  g.fillStyle = '#4c4641'; g.fillRect(0, Y(0.95), W, Y(0.12) - Y(0.95));
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(W / 2 - 1, Y(0.9), 2, Y(0.17) - Y(0.9));
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(W / 2 + 1, Y(0.9), 1, Y(0.17) - Y(0.9));
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.strokeRect(10, Y(0.9), W - 20, Y(0.17) - Y(0.9));
  g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1; g.strokeRect(12, Y(0.88), W - 24, Y(0.19) - Y(0.88));
  [[20, Y(0.84)], [W - 20, Y(0.84)], [20, Y(0.24)], [W - 20, Y(0.24)], [W / 2, Y(0.84)], [W / 2, Y(0.24)]].forEach(([x, y]) => fastener(g, x, y, 2.6));
  // kick plate with subtle metallic top lip
  g.fillStyle = '#252321'; g.fillRect(0, Y(0.12), W, H - Y(0.12));
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, Y(0.12), W, 1.5);
  noise(g, W, H, 1500, 0.02, 5);
  // light seams
  g.fillStyle = '#1e1a16'; g.fillRect(0, Y(2.62), 3, Y(1.1) - Y(2.62)); g.fillRect(W - 3, Y(2.62), 3, Y(1.1) - Y(2.62)); g.fillRect(0, Y(2.72) - 3, W, 5);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  ge.fillStyle = 'rgba(255,255,255,0.75)'; ge.fillRect(0, Y(2.62), 2, Y(1.1) - Y(2.62)); ge.fillRect(W - 2, Y(2.62), 2, Y(1.1) - Y(2.62));
  ge.fillStyle = '#fff'; ge.fillRect(0, Y(2.72) - 2, W, 3);
  // height for the bump map, same layout at twice the resolution: panels inset, seams and louvres cut in, rail and fasteners proud
  const hc = cnv(W * 2, H * 2), hg = hc.getContext('2d'); hg.scale(2, 2);
  const hv = (v) => `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`;
  hg.fillStyle = hv(0.45); hg.fillRect(0, 0, W, Y(2.72));
  for (let i = 0; i < 6; i++) { hg.fillStyle = hv(0.2); hg.fillRect(24, 18 + i * 11, W - 48, 4); }
  hg.fillStyle = hv(0.58); hg.fillRect(0, Y(2.72), W, Y(1.02) - Y(2.72));
  [[2.62, 1.92], [1.86, 1.1]].forEach(([top, bot]) => {
    const x0 = 14, x1 = W - 14, y0 = Y(top), y1 = Y(bot);
    hg.fillStyle = hv(0.36); hg.fillRect(x0, y0, x1 - x0, y1 - y0); hg.fillStyle = hv(0.48); hg.fillRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
    [[x0 + 8, y0 + 8], [x1 - 8, y0 + 8], [x0 + 8, y1 - 8], [x1 - 8, y1 - 8]].forEach(([fx, fy]) => { hg.fillStyle = hv(0.8); hg.beginPath(); hg.arc(fx, fy, 2.2, 0, 7); hg.fill(); });
  });
  hg.fillStyle = hv(0.82); hg.fillRect(0, Y(1.02), W, Y(0.95) - Y(1.02));
  hg.fillStyle = hv(0.62); hg.fillRect(0, Y(0.95), W, Y(0.12) - Y(0.95));
  hg.strokeStyle = hv(0.42); hg.lineWidth = 2; hg.strokeRect(10, Y(0.9), W - 20, Y(0.17) - Y(0.9));
  [[20, Y(0.84)], [W - 20, Y(0.84)], [20, Y(0.24)], [W - 20, Y(0.24)], [W / 2, Y(0.84)], [W / 2, Y(0.24)]].forEach(([x, y]) => { hg.fillStyle = hv(0.85); hg.beginPath(); hg.arc(x, y, 2.6, 0, 7); hg.fill(); });
  hg.fillStyle = hv(0.5); hg.fillRect(0, Y(0.12), W, H - Y(0.12));
  hg.fillStyle = hv(0.15); hg.fillRect(0, Y(2.62), 3, Y(1.1) - Y(2.62)); hg.fillRect(W - 3, Y(2.62), 3, Y(1.1) - Y(2.62)); hg.fillRect(0, Y(2.72) - 3, W, 5);
  const hb = cnv(W * 2, H * 2), hbg = hb.getContext('2d'); hbg.filter = 'blur(1.2px)'; hbg.drawImage(hc, 0, 0);
  return [c, e, hb];
}
function carpetTile() {
  const S = 256, c = cnv(S, S), g = c.getContext('2d');
  g.fillStyle = '#342f2b'; g.fillRect(0, 0, S, S);
  const r = mulberry(9);
  for (let i = 0; i < 4200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(180,140,110,0.08)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * S, r() * S, 1.3, 1.3); }
  g.strokeStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < S; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(0, 0, S, S);
  return c;
}
function plateTile() {
  const S = 256, c = cnv(S, S), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#5a5550'); gr.addColorStop(1, '#4b4742'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.07)';
  for (let y = 8; y < S; y += 16) for (let x = (y / 16) % 2 ? 16 : 8; x < S; x += 16) { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-5, -1.5, 10, 3); g.restore(); }
  noise(g, S, S, 2200, 0.04, 33);
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; g.strokeRect(1, 1, S - 2, S - 2);
  [[12, 12], [S - 12, 12], [12, S - 12], [S - 12, S - 12]].forEach(([x, y]) => fastener(g, x, y, 3));
  return c;
}
function ceilingTile() {
  const S = 256, c = cnv(S, S), g = c.getContext('2d');
  // warm architectural sandstone-grey coffered ceiling tile (normal map auto-derived from luminance)
  const bg = g.createLinearGradient(0, 0, S, S); bg.addColorStop(0, '#c0b9ae'); bg.addColorStop(1, '#b2aba0');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // outer recessed T-bar grid seam & crisp inner chamfered coffer bezel
  g.strokeStyle = 'rgba(32,28,24,0.58)'; g.lineWidth = 4; g.strokeRect(1, 1, S - 2, S - 2);
  g.fillStyle = 'rgba(0,0,0,0.065)'; g.fillRect(14, 14, S - 28, S - 28);
  g.strokeStyle = 'rgba(255,250,242,0.34)'; g.lineWidth = 2; g.strokeRect(6, 6, S - 12, S - 12);
  g.strokeStyle = 'rgba(42,36,30,0.28)'; g.lineWidth = 2; g.strokeRect(15, 15, S - 30, S - 30);
  g.strokeStyle = 'rgba(255,250,242,0.22)'; g.lineWidth = 1; g.strokeRect(17, 17, S - 34, S - 34);
  // subtle acoustic micro-perforation field inside the coffer
  g.fillStyle = 'rgba(48,42,36,0.09)';
  for (let py = 28; py < S - 24; py += 10) for (let px = 28; px < S - 24; px += 10) {
    if (px > 56 && px < 200 && py > 84 && py < 176) continue;
    g.fillRect(px, py, 1.5, 1.5);
  }
  // corner mounting fasteners
  [[24, 24], [S - 24, 24], [24, S - 24], [S - 24, S - 24]].forEach(([fx, fy]) => fastener(g, fx, fy, 2.4));
  // recessed environmental HVAC diffuser grille with chamfered surround & angled slats
  g.fillStyle = 'rgba(30,26,22,0.14)'; g.fillRect(62, 88, 132, 80);
  g.strokeStyle = 'rgba(30,26,22,0.38)'; g.lineWidth = 1.5; g.strokeRect(62.5, 88.5, 131, 79);
  g.strokeStyle = 'rgba(255,250,242,0.26)'; g.lineWidth = 1; g.strokeRect(64.5, 90.5, 127, 75);
  for (let i = 0; i < 5; i++) {
    const sy = 98 + i * 13;
    g.fillStyle = 'rgba(22,18,16,0.48)'; g.fillRect(72, sy, 112, 5);
    g.fillStyle = 'rgba(255,250,242,0.22)'; g.fillRect(72, sy + 5, 112, 1.5);
  }
  noise(g, S, S, 1500, 0.032, 44);
  return c;
}
function daisTexture() {
  const S = 512, m = S / 2, c = cnv(S, S), g = c.getContext('2d');
  g.fillStyle = '#2e2926'; g.fillRect(0, 0, S, S);
  noise(g, S, S, 9000, 0.06, 71);
  g.strokeStyle = 'rgba(150,175,215,0.55)'; g.lineWidth = 3;
  [0.95, 0.9].forEach((f) => { g.beginPath(); g.arc(m, m, f * m, 0, 7); g.stroke(); });
  g.strokeStyle = 'rgba(150,175,215,0.25)'; g.lineWidth = 2;
  for (let a = 0; a < 360; a += 15) { const t = a * D2R; g.beginPath(); g.moveTo(m + Math.cos(t) * 0.9 * m, m + Math.sin(t) * 0.9 * m); g.lineTo(m + Math.cos(t) * 0.82 * m, m + Math.sin(t) * 0.82 * m); g.stroke(); }
  drawCrest(g, m, m + 0.56 * m, 36, 'rgba(150,175,215,0.45)', 3);
  return c;
}
function lightDiscTexture() {
  const S = 512, m = S / 2, c = cnv(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(m, m, 24, m, m, m);
  gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.42, '#ffedd4'); gr.addColorStop(0.76, '#f2d0a4'); gr.addColorStop(1, '#ba8f64');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // subtle frosted diffuser radial ribs & concentric brass/bronze rings
  for (let i = 1; i < 6; i++) {
    g.strokeStyle = 'rgba(62,44,28,0.44)'; g.lineWidth = 6; g.beginPath(); g.arc(m, m, i * 44, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,244,224,0.32)'; g.lineWidth = 1.5; g.beginPath(); g.arc(m, m, i * 44 - 3, 0, 7); g.stroke();
  }
  for (let a = 0; a < 360; a += 45) {
    const t = a * D2R;
    g.lineWidth = 10; g.strokeStyle = 'rgba(48,36,24,0.62)';
    g.beginPath(); g.moveTo(m + Math.cos(t) * 46, m + Math.sin(t) * 46); g.lineTo(m + Math.cos(t) * m, m + Math.sin(t) * m); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,232,196,0.24)';
    g.beginPath(); g.moveTo(m + Math.cos(t) * 48, m + Math.sin(t) * 48); g.lineTo(m + Math.cos(t) * (m - 4), m + Math.sin(t) * (m - 4)); g.stroke();
  }
  g.fillStyle = '#362a21'; g.beginPath(); g.arc(m, m, 48, 0, 7); g.fill();
  g.strokeStyle = 'rgba(232,178,118,0.65)'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, 44, 0, 7); g.stroke();
  drawCrest(g, m, m, 28, 'rgba(255,198,128,0.88)', 3);
  return c;
}
function radialTex(inner, outer) { const S = 128, c = cnv(S, S), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, S, S); return tex(c); }
function linearTex(top, bottom) { const c = cnv(4, 64), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); return tex(c); }

// ---------- environment (reflections) ----------
{
  const env = new THREE.Scene(); env.background = new THREE.Color(0x15110d);
  const eb = (col, k, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); env.add(m); };
  eb(0x2a241e, 1, 16, 0.2, 16, 0, -1, 0);
  eb(0x4a4038, 1, 16, 0.2, 16, 0, 3.4, 0);
  eb(0xffd6a8, 3, 3.4, 0.1, 3.4, 0, 3.3, 0);
  eb(0x86a8e0, 2.2, 5, 2.2, 0.1, 0, 1.8, FWD_Z + 0.2);
  eb(0xffe2c8, 3, 13.6, 0.08, 0.3, 0, 3.1, AFT_Z - 0.2);
  eb(0xffe2c8, 3, 0.3, 0.08, 11.6, SIDE_X - 0.2, 3.1, 0);
  eb(0xffe2c8, 3, 0.3, 0.08, 11.6, -(SIDE_X - 0.2), 3.1, 0);
  eb(0x6a5e52, 1, 0.2, 3, 13.6, SIDE_X + 0.2, 1.5, 0);
  eb(0x6a5e52, 1, 0.2, 3, 13.6, -(SIDE_X + 0.2), 1.5, 0);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.04).texture;
  scene.environmentIntensity = window.ENV_I ?? 0.65; // the newer reflection prefilter comes out brighter than r128's
  pm.dispose();
}

// ---------- materials ----------
const [wallC, wallE, wallHt] = wallCanvases();
const wallMap = tex(wallC), wallEm = tex(wallE), wallN = normalTex(wallHt, 3.5); wallMap.wrapS = wallEm.wrapS = wallN.wrapS = THREE.RepeatWrapping;
const ceilC = ceilingTile(), daisC = daisTexture();
function tile(c, m) { const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / m, 1 / m); return t; }
let MAT_CONSOLE_N = null;
const MAT = {
  wall: new THREE.MeshStandardMaterial({ map: wallMap, emissiveMap: wallEm, emissive: new THREE.Color(ALERTS.green.slot), emissiveIntensity: 0.7, normalMap: wallN, roughness: 1.55, metalness: 0.08, envMapIntensity: 0.32 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x33322f, metalness: 0.78, roughness: 0.38, envMapIntensity: 0.55 }),
  gunDark: new THREE.MeshStandardMaterial({ color: 0x242322, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.7 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9a948c, metalness: 0.9, roughness: 0.26, envMapIntensity: 1.1 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.6, metalness: 0.15, envMapIntensity: 0.45 }),
  console: new THREE.MeshStandardMaterial({ map: (() => {
    const S = 512, c = cnv(S, S), g = c.getContext('2d');
    g.fillStyle = '#2f2c29'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 2) { g.fillStyle = y % 4 === 0 ? 'rgba(255,250,242,0.018)' : 'rgba(0,0,0,0.02)'; g.fillRect(0, y, S, 1); }
    noise(g, S, S, 6000, 0.03, 91);
    g.fillStyle = 'rgba(0,0,0,0.58)'; [0, 256].forEach((x) => g.fillRect(x, 0, 3, S)); [0, 300].forEach((y) => g.fillRect(0, y, S, 3));
    g.fillStyle = 'rgba(255,248,238,0.08)'; [3, 259].forEach((x) => g.fillRect(x, 0, 1, S)); [3, 303].forEach((y) => g.fillRect(0, y, S, 1));
    [16, 272].forEach((bx) => { g.strokeStyle = 'rgba(0,0,0,0.34)'; g.lineWidth = 1.5; g.strokeRect(bx, 18, 224, 264); g.strokeStyle = 'rgba(255,250,240,0.05)'; g.strokeRect(bx + 2, 20, 220, 260); });
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(0,0,0,0.64)'; g.fillRect(40, 340 + i * 14, 150, 6); g.fillStyle = 'rgba(255,250,242,0.08)'; g.fillRect(40, 346 + i * 14, 150, 1.2); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(0,0,0,0.64)'; g.fillRect(296, 340 + i * 14, 150, 6); g.fillStyle = 'rgba(255,250,242,0.08)'; g.fillRect(296, 346 + i * 14, 150, 1.2); }
    [[14, 14], [242, 14], [14, 286], [242, 286], [270, 14], [498, 14], [270, 286], [498, 286], [14, 316], [242, 316], [270, 316], [498, 316]].forEach(([x, y]) => fastener(g, x, y, 3));
    [40, 296].forEach((px, idx) => {
      g.fillStyle = '#181614'; g.beginPath(); g.roundRect(px, 58, 128, 28, 4); g.fill();
      g.fillStyle = idx ? '#78b0d8' : '#e8a06a'; g.fillRect(px + 6, 65, 5, 14);
      g.fillStyle = 'rgba(218,228,242,0.68)'; g.font = `600 13px ${MONO}`; g.textBaseline = 'middle'; g.fillText(idx ? 'SVC 14-B' : 'SVC 14-A', px + 18, 72);
      g.fillStyle = idx ? 'rgba(130,210,150,0.75)' : 'rgba(232,160,106,0.75)'; g.beginPath(); g.arc(px + 114, 72, 3, 0, 7); g.fill();
    });
    const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; MAT_CONSOLE_N = normalTex(c, 2.5); MAT_CONSOLE_N.wrapS = MAT_CONSOLE_N.wrapT = THREE.RepeatWrapping; return t; })(), roughness: 0.48, metalness: 0.4, envMapIntensity: 0.75 }),
  cap: new THREE.MeshStandardMaterial({ color: 0x5e5852, roughness: 0.4, metalness: 0.55, envMapIntensity: 0.7 }),
  glassTop: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.15, metalness: 0.5, envMapIntensity: 1.2 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4a2416, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.3 }),
  leatherDark: new THREE.MeshStandardMaterial({ color: 0x2a140a, roughness: 0.55, envMapIntensity: 0.2 }),
  // Stage 3: photographed surface sets (textures/, from ambientCG) for the floors
  floorCarpet: uvSet(new THREE.MeshStandardMaterial({ envMapIntensity: 0.25 }), 'carpet', 0.9),
  floorPlate: uvSet(new THREE.MeshStandardMaterial({ envMapIntensity: 0.8 }), 'plate', 0.6, { metal: true }),
  roomCarpet: uvSet(new THREE.MeshStandardMaterial({ envMapIntensity: 0.2 }), 'roomcarpet', 0.7),
  ceiling: new THREE.MeshStandardMaterial({ map: tile(ceilC, 1.2), normalMap: (() => { const t = normalTex(ceilC, 2.5); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.2, 1 / 1.2); return t; })(), roughness: 0.85, metalness: 0.2, side: THREE.DoubleSide, envMapIntensity: 0.25 }),
  dais: new THREE.MeshStandardMaterial({ map: tex(daisC), normalMap: normalTex(daisC, 0.5), roughness: 0.9, envMapIntensity: 0.3 }),
  hazard: null,
  hit: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
};
{ const c = cnv(128, 16), g = c.getContext('2d'); g.fillStyle = '#d9a12a'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#1a1714'; for (let x = -16; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 8, 0); g.lineTo(x + 16, 0); g.lineTo(x + 8, 16); g.fill(); } const t = tex(c); t.wrapS = THREE.RepeatWrapping; MAT.hazard = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); }
MAT.console.normalMap = MAT_CONSOLE_N;
// world-mapped detail and wear on the hard surfaces (surfaces.js)
triSurface(MAT.gun, { set: 'paint', metres: 0.7, ns: 0.8, rv: 0.75, edge: 0.6 });
triSurface(MAT.gunDark, { set: 'paint', metres: 0.7, ns: 0.8, rv: 0.75, edge: 0.5 });
triSurface(MAT.panel, { set: 'paint', metres: 0.7, ns: 1.0, rv: 0.7, edge: 0.4 });
triSurface(MAT.console, { set: 'paint', metres: 0.7, ns: 1.0, rv: 0.9, edge: 0.8 });
triSurface(MAT.cap, { set: 'paint', metres: 0.6, ns: 1.1, rv: 1.0, edge: 1.0 });
triSurface(MAT.steel, { set: 'steel', metres: 0.45, ns: 0.6, rv: 0.8, low: 0.5 });
triSurface(MAT.leather, { set: 'leather', metres: 0.25, ns: 2.2, rv: 1.0, low: 0 });
triSurface(MAT.leatherDark, { set: 'leather', metres: 0.25, ns: 2.2, rv: 1.0, low: 0 });
// crushed carpet pile and polished tread plate along the walkways
// bright workhorse: lift the photographed carpets to a mid blue-grey (colour above 1 brightens the texture)
MAT.floorCarpet.color.setRGB(1.75, 1.85, 2.05); MAT.roomCarpet.color.setRGB(1.35, 1.35, 1.4);
walkWear(MAT.floorCarpet, { amt: 0.8, rough: 1.0, flat: 0.6, tint: [1.3, 1.27, 1.22] });
walkWear(MAT.floorPlate, { amt: 0.85, rough: 0.5, flat: 0.25, tint: [1.25, 1.25, 1.25] });
// painted-metal roughness variation on the bridge walls (wall UVs: one unit per 1.2 m bay across, wall height up)
TX('paint_orm.jpg', 'orm', (t) => { if (t.isDataTexture) { MAT.wall.roughnessMap = t; return; } const r = t.clone(); r.repeat.set(1.5, 4.1); r.needsUpdate = true; MAT.wall.roughnessMap = r; });
const stripMats = [], slotMats = [];
function stripMat() { const m = new THREE.MeshBasicMaterial({ color: ALERTS.green.strip, toneMapped: false }); stripMats.push(m); return m; }
function slotMat() { const m = new THREE.MeshBasicMaterial({ color: ALERTS.green.slot, toneMapped: false }); slotMats.push(m); return m; }
const STRIP = stripMat(), SLOT = slotMat();
const lightDiscMat = new THREE.MeshBasicMaterial({ map: tex(lightDiscTexture()), toneMapped: false });
const downlightMat = new THREE.MeshBasicMaterial({ color: 0xfff0dc, toneMapped: false });
const aoTex = radialTex('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)');
const poolTex = radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
const wallAoTex = linearTex('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
// Painted-on shadow and light-pool decals. Stage 1 bakes real shadows and pools, so these are hidden once the bake loads.
const DECALS = [];
function decal(x, y, z, w, d, map, color, op, additive, rot) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, color: color || 0xffffff, transparent: true, opacity: op, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = rot || 0; m.position.set(x, y, z); scene.add(m); DECALS.push(m); return m;
}
const ao = (x, z, w, d, op, y) => decal(x, (y || 0) + 0.004, z, w, d, aoTex, 0xffffff, op === undefined ? 0.7 : op, false);
const poolMats = [];
const pool = (x, z, w, d, color, op, y) => { const m = decal(x, (y || 0) + 0.006, z, w, d, poolTex, color, op, true); poolMats.push({ m, op }); return m; };
