// USS Santa Fe · hudx.js
// Small helpers in the top bar and corners (Designer, Dec 2):
//   - the alert chip is a button: each tap steps the ship's condition green → yellow → red → green, from anywhere aboard
//     (setAlert, ui.js; the crew follow it through crewlive.js);
//   - a quiet corner readout: frames a second, the deck, and a short position code. The code is the plan's frame:
//     "72 S3" is 72 m aft of the bow's datum (plan m) and 3 m to starboard (P for port, C on the centreline);
//   - a Note button (shown to the page's owner only): a text box whose note is kept in the game page's own database
//     (collection `notes`, readable and writable by the owner alone: the page declares those rules) with the deck, the
//     position, the facing and the ship's time attached. Claude reads them each session (db_list notes);
//   - "Continue where you were": every few seconds the deck, spot and facing are saved for you (in the page's database,
//     under data/users/<you>/, private to you, and in this browser as a fallback); the landing screen then offers to put
//     you back there.
// Files share one global scope and load in order (see index.html); this one loads last.
'use strict';
(function () {
  const css = document.createElement('style');
  css.textContent = `#hx-read{position:fixed;z-index:3;right:max(8px,env(safe-area-inset-right,0px));bottom:calc(env(safe-area-inset-bottom,0px) + 6px);pointer-events:none;
font:500 10px var(--f-mono);letter-spacing:.04em;color:rgba(242,230,208,.55);text-shadow:0 1px 4px rgba(0,0,0,.9);white-space:nowrap}
#hx-note{position:fixed;z-index:45;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);transform:translateX(-50%);width:min(420px,calc(100vw - 24px));
background:rgba(0,0,0,.9);border:2px solid var(--signal);border-radius:14px;padding:12px;box-sizing:border-box}
#hx-note[hidden]{display:none}#hx-note h2{margin:0 0 4px;font:600 14px var(--f-display);letter-spacing:.1em;color:var(--signal)}
#hx-note .where{margin:0 0 8px;font:500 11px var(--f-mono);color:var(--ink-dim)}
#hx-note textarea{width:100%;box-sizing:border-box;min-height:110px;resize:vertical;background:#15121a;color:#F2E6D0;border:1px solid #4a3f55;border-radius:8px;padding:8px;font:16px/1.35 system-ui,sans-serif}
#hx-note .row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}
#hx-note button{min-height:40px;border:0;border-radius:20px;padding:0 16px;font:600 13px var(--f-display);letter-spacing:.06em;cursor:pointer}
#hx-note .save{background:var(--signal);color:#000}#hx-note .cancel{background:#3a2f44;color:#F2E6D0}
#hx-note .msg{margin:6px 0 0;font:500 12px var(--f-display);color:var(--ink-dim);min-height:1em}
#hx-note .past{margin-top:10px;max-height:34vh;overflow:auto;border-top:1px solid #4a3f55;padding-top:6px}#hx-note .past div{margin:6px 0;font:13px/1.35 system-ui,sans-serif;color:#F2E6D0}
#hx-note .past small{display:block;font:500 10px var(--f-mono);color:var(--ink-dim)}#hx-note .past i{display:block;font-style:normal;color:var(--signal);margin-top:2px}
.hx-continue{margin-top:12px;width:100%}
.orbiting #hx-read,.orbiting #hx-note{visibility:hidden}`;
  document.head.appendChild(css);

  // ---------- the alert button ----------
  const NEXT = { green: 'yellow', yellow: 'red', red: 'green' };
  $('alert-btn').addEventListener('click', (e) => { e.stopPropagation(); setAlert(NEXT[state.alert] || 'green'); });

  // ---------- where you are: a short code ----------
  const deckNow = () => (LIFT.inside ? LIFT.deck : LIFT.deck) || 1;
  function posCode() {
    const m = Math.round(player.z + 64), x = Math.round(player.x);
    return `${m} ${x > 0 ? 'S' + x : x < 0 ? 'P' + (-x) : 'C'}`;
  }
  function facing() {
    const h = ((-player.yaw * 180 / Math.PI) % 360 + 360) % 360, names = ['fwd', 'fwd-stbd', 'stbd', 'aft-stbd', 'aft', 'aft-port', 'port', 'fwd-port'];
    return `${names[Math.round(h / 45) % 8]} (${Math.round(h)}°)`;
  }
  const shipTime = () => { try { return window.CREWLIVE && CREWLIVE.S && CREWLIVE.S.clock ? CREWLIVE.S.clock() : ''; } catch (e) { return ''; } };
  const where = () => `Deck ${deckNow()} · ${posCode()} · facing ${facing()}${shipTime() ? ' · ship ' + shipTime() : ''}`;

  // ---------- the corner readout ----------
  const rd = document.createElement('div'); rd.id = 'hx-read'; rd.setAttribute('aria-hidden', 'true'); document.body.appendChild(rd);
  let fr = 0, t0 = performance.now();
  (function tick(now) { fr++; if (now - t0 >= 500) { const fps = Math.round(fr * 1000 / (now - t0)); fr = 0; t0 = now;
      rd.textContent = `${fps} fps · D${LIFT.inside ? '–' : deckNow()} · ${posCode()}`; }
    requestAnimationFrame(tick); })(t0);

  // ---------- the page's database (owner's notes, your saved spot) ----------
  let db = null, me = null, owner = false;
  const ready = (async () => {
    try { if (!window.claude || !claude.use) return;
      const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]); db = d;
      if (u) { owner = !!(await u.isOwner()); try { me = await u.id(); } catch (e) { me = null; } }
    } catch (e) { db = null; }
  })();

  // ---------- the Note box ----------
  const nb = document.createElement('button'); nb.type = 'button'; nb.className = 'deck-btn'; nb.id = 'hx-note-btn'; nb.textContent = 'Note ✎'; nb.hidden = true; nb.setAttribute('aria-label', 'Leave a note');
  nb.style.marginLeft = '6px'; $('deck-btn').insertAdjacentElement('afterend', nb);
  const box = document.createElement('div'); box.id = 'hx-note'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Leave a note');
  box.innerHTML = '<h2>NOTE FOR CLAUDE</h2><p class="where"></p><textarea maxlength="4000" placeholder="What did you see? What should change?"></textarea><p class="msg"></p><div class="row"><button type="button" class="cancel">Cancel</button><button type="button" class="save">Save note</button></div><div class="past" hidden></div>';
  document.body.appendChild(box);
  const ta = box.querySelector('textarea'), msg = box.querySelector('.msg'), wh = box.querySelector('.where');
  let snap = null;
  function openNote(on) {
    box.hidden = !on; msg.textContent = '';
    if (on) { snap = { deck: deckNow(), pos: posCode(), facing: facing(), ship: shipTime(), x: +player.x.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), alert: state.alert };
      wh.textContent = where(); pastNotes(); if (typeof unlockLook === 'function') unlockLook(); for (const k in keys) keys[k] = false; setTimeout(() => ta.focus(), 30); }
  }
  // your last few notes, with Claude's replies (written into each note's `reply` field)
  const past = box.querySelector('.past');
  async function pastNotes() {
    if (!db) return; try { const q = await db.collection('notes').orderBy('at', 'desc').limit(6).get(); past.textContent = ''; past.hidden = q.empty;
      q.docs.forEach((d) => { const v = d.data() || {}, el = document.createElement('div'), sm = document.createElement('small'); sm.textContent = `${(v.at || '').slice(5, 16).replace('T', ' ')} · Deck ${v.deck} · ${v.pos || ''}`;
        el.appendChild(sm); el.appendChild(document.createTextNode(String(v.text || ''))); if (v.reply) { const r = document.createElement('i'); r.textContent = 'Claude: ' + v.reply; el.appendChild(r); } past.appendChild(el); });
    } catch (e) { past.hidden = true; }
  }
  nb.addEventListener('click', (e) => { e.stopPropagation(); openNote(box.hidden); });
  box.querySelector('.cancel').addEventListener('click', () => openNote(false));
  box.addEventListener('keydown', (e) => e.stopPropagation()); // (typing must not walk the player)
  box.addEventListener('keyup', (e) => e.stopPropagation());
  box.querySelector('.save').addEventListener('click', async () => {
    const text = ta.value.trim(); if (!text) { msg.textContent = 'Write something first.'; return; }
    if (!db) { msg.textContent = 'Notes need you signed in to Claude on this browser.'; return; }
    msg.textContent = 'Saving…';
    try { const id = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await db.doc('notes/' + id).set(Object.assign({ text, at: new Date().toISOString() }, snap));
      ta.value = ''; openNote(false); toast('Note saved. Claude reads it next session.', 'Note');
    } catch (e) { msg.textContent = 'Couldn’t save: ' + ((e && e.message) || 'try again'); }
  });
  ready.then(() => { if (owner && db) nb.hidden = false; });

  // ---------- continue where you were ----------
  const KEY = 'defiance-place';
  const placeDoc = () => db && me ? db.collection('data/users/' + me).doc('place') : null;
  let lastSaved = '';
  function saveSpot() {
    if (!$('intro').hidden || LIFT.inside || LIFT.phase !== 'idle' || (window.ORBIT && ORBIT.on) || state.sitting) return;
    const n = LIFT.deck, D = window.DEFIANCE_DECKS; if (!D || !D.SPOT[n]) return;
    const p = { deck: n, x: +player.x.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3), at: Date.now() }, k = `${p.deck}:${p.x}:${p.z}:${p.yaw}`;
    if (k === lastSaved) return; lastSaved = k;
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage may be unavailable */ }
    const d = placeDoc(); if (d) d.set(p).catch(() => {});
  }
  setInterval(saveSpot, 8000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSpot(); });
  window.addEventListener('pagehide', saveSpot);

  async function loadSpot() {
    let best = null; try { best = JSON.parse(localStorage.getItem(KEY)); } catch (e) { best = null; }
    await Promise.race([ready, new Promise((r) => setTimeout(r, 4000))]);
    const d = placeDoc();
    if (d) { try { const s = await Promise.race([d.get(), new Promise((r) => setTimeout(() => r(null), 5000))]); const v = s && (typeof s.data === 'function' ? s.data() : s.data || s);
      if (v && typeof v.deck === 'number' && (!best || (v.at || 0) > (best.at || 0))) best = v; } catch (e) { /* keep the browser's */ } }
    return best && typeof best.deck === 'number' && isFinite(best.x) && isFinite(best.z) ? best : null;
  }
  loadSpot().then((p) => {
    const D = window.DEFIANCE_DECKS; if (!p || !D || !D.SPOT[p.deck] || !deckOf(p.deck) || !deckOf(p.deck).built || $('intro').hidden) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'primary hx-continue'; b.textContent = `Continue where you were · Deck ${p.deck}`;
    b.addEventListener('click', () => { if (typeof hideIntro === 'function') hideIntro(); D.go(p.deck, { x: p.x, z: p.z, yaw: p.yaw }); });
    $('board-btn').insertAdjacentElement('beforebegin', b);
  });

  window.DEFIANCE_HUDX = { where, posCode, facing, saveSpot, loadSpot };
})();
