/* Whisker Word Defense v2 — engine: assets, view, path maths, particles, save */
'use strict';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[(Math.random() * a.length) | 0];
const easeOutBack = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- images ---------- */
const IMG = {}, WHITE = {};
const CORE = ['hero', 'gem', 'i_wind', 'i_freeze', 'i_cake', 'coin', 'heart', 'star', 'gift', 'meteor', 'moon', 'bolt', 'mochi', 'mochi_point', 'mochi_cheer', 'mochi_worry', 'logo', 'hole', 'mound',
  'i_catnip', 'i_web', 'i_horn', 'i_tornado', 'i_fish', 'i_storm', 'i_ice', 'i_warn', 'i_clock', 'i_starbreak', 'i_note', 'mouse', 'goldmouse', 'title', 'sea',
  ...CAT_ORDER.map(t => t + '1'), 'kitten1', ...ISLANDS.map(i => i.icon)];
const loading = {};

function loadImg(name) {
  if (IMG[name]) return Promise.resolve(IMG[name]);
  if (loading[name]) return loading[name];
  return loading[name] = new Promise(res => {
    const im = new Image();
    im.onload = () => { IMG[name] = im; res(im); };
    im.onerror = () => res(null);
    im.src = 'img/' + name + '.webp?v=' + ASSET_V;
  });
}
function whiteOf(name) {
  if (WHITE[name]) return WHITE[name];
  const im = IMG[name]; if (!im) return null;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); x.drawImage(im, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  return (WHITE[name] = c);
}

/* ---------- view ---------- */
const cv = document.getElementById('game');
const g = cv.getContext('2d');
/* box: the strip of the map (world y from, to) that must stay in view; on a wide phone screen the map then fills the
   width and only the empty top and bottom edges are cut off. k (at most 1) shrinks it back when a build spot would
   end up under the buttons, and dy moves it up or down a little for the same reason. top: screen pixels the top bar
   needs, kept clear of the box (fitView in ui.js). */
const view = { w: 1, h: 1, dpr: 1, s: 1, ox: 0, oy: 0, ui: 1, box: null, k: 1, dy: 0, top: 0 };
function resizeView() {
  const w = window.innerWidth, h = window.innerHeight;
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = w; view.h = h;
  cv.width = Math.round(w * view.dpr); cv.height = Math.round(h * view.dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const fit = Math.min(w / WORLD_W, h / WORLD_H), [y0, y1] = view.box || [0, WORLD_H], top = view.box ? view.top : 0;
  view.s = Math.max(fit, Math.min(w / WORLD_W, (h - top) / (y1 - y0)) * view.k);
  view.ox = (w - WORLD_W * view.s) / 2;
  const mh = WORLD_H * view.s;
  view.oy = mh <= h ? (h - mh) / 2 : clamp((h + top) / 2 - (y0 + y1) / 2 * view.s + view.dy, h - mh, 0);
  view.ui = clamp(fit * 1.6, 0.72, 1.15);
  document.documentElement.style.setProperty('--s', view.ui.toFixed(3));
  bgCache.key = '';
}
const toScreen = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
const toWorld = (px, py) => [(px - view.ox) / view.s, (py - view.oy) / view.s];

/* blurred side fill + map, cached per size and map */
const bgCache = { key: '', c: document.createElement('canvas') };
function drawBackground(mapName) {
  const key = mapName + view.w + 'x' + view.h + '@' + view.dpr + ':' + view.s.toFixed(4) + ':' + view.oy.toFixed(1);
  const c = bgCache.c;
  if (bgCache.key !== key) {
    bgCache.key = key;
    c.width = cv.width; c.height = cv.height;
    const x = c.getContext('2d');
    const im = IMG[mapName];
    x.fillStyle = '#2b2440'; x.fillRect(0, 0, c.width, c.height);
    if (im) {
      // cover fill, blurred by drawing small then large
      const sc = Math.max(c.width / im.width, c.height / im.height);
      const tw = Math.max(8, Math.round(c.width / 24)), th = Math.max(8, Math.round(c.height / 24));
      const t = document.createElement('canvas'); t.width = tw; t.height = th;
      const tx = t.getContext('2d');
      tx.drawImage(im, (tw - im.width * sc / 24) / 2, (th - im.height * sc / 24) / 2, im.width * sc / 24, im.height * sc / 24);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(t, 0, 0, c.width, c.height);
      x.fillStyle = 'rgba(20,14,40,0.45)'; x.fillRect(0, 0, c.width, c.height);
      const d = view.dpr;
      x.save(); x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 30 * d;
      x.drawImage(im, view.ox * d, view.oy * d, WORLD_W * view.s * d, WORLD_H * view.s * d);
      x.restore();
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(c, 0, 0);
}

/* ---------- path maths ---------- */
function buildPath(pts) {
  const segs = []; let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const l = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, l, s: len, dx: (bx - ax) / l, dy: (by - ay) / l });
    len += l;
  }
  return { pts, segs, len };
}
function pathPos(P, d) {
  d = clamp(d, 0, P.len);
  let lo = 0, hi = P.segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (P.segs[m].s <= d) lo = m; else hi = m - 1; }
  const sg = P.segs[lo], t = d - sg.s;
  return { x: sg.ax + sg.dx * t, y: sg.ay + sg.dy * t, dx: sg.dx, dy: sg.dy };
}
function nearestOnPath(P, x, y) {
  let best = null;
  for (const sg of P.segs) {
    let t = ((x - sg.ax) * sg.dx + (y - sg.ay) * sg.dy); t = clamp(t, 0, sg.l);
    const px = sg.ax + sg.dx * t, py = sg.ay + sg.dy * t, dd = Math.hypot(px - x, py - y);
    if (!best || dd < best.dist) best = { x: px, y: py, d: sg.s + t, dist: dd };
  }
  return best;
}

/* ---------- particles ---------- */
const FX = [], FXOFF = { on: false };
function fx(p) { if (FXOFF.on) return p; if (FX.length > 700) FX.shift(); p.t = 0; FX.push(p); return p; }
function burst(x, y, n, o = {}) {
  if (FXOFF.on) return;
  for (let i = 0; i < n; i++) {
    const a = o.ang != null ? o.ang + rnd(-o.spread || -0.6, o.spread || 0.6) : rnd(0, Math.PI * 2);
    const sp = rnd(o.min || 60, o.max || 220);
    fx({ k: o.k || 'dot', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: rnd(o.l0 || 0.35, o.l1 || 0.7),
      size: rnd(o.s0 || 3, o.s1 || 7), color: o.colors ? pick(o.colors) : (o.color || '#fff'), grav: o.grav ?? 300, drag: o.drag ?? 2,
      add: !!o.add, rot: rnd(0, 6), vr: rnd(-8, 8) });
  }
}
function ring(x, y, r, color = '#fff', life = 0.45, w = 6) { fx({ k: 'ring', x, y, r0: r * 0.2, r1: r, color, life, w }); }
function puff(x, y, n = 8, color = 'rgba(255,255,255,0.9)', s = 14) {
  if (FXOFF.on) return;
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(30, 110);
    fx({ k: 'puff', x: x + rnd(-8, 8), y: y + rnd(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 20, life: rnd(0.4, 0.7), size: rnd(s * 0.6, s * 1.2), color, grav: -30, drag: 3 }); }
}
function floatText(x, y, text, o = {}) {
  fx({ k: 'text', x, y, vx: rnd(-15, 15), vy: o.vy ?? -70, life: o.life || 0.8, text, size: o.size || 20, color: o.color || '#fff',
    stroke: o.stroke || '#3b2414', grav: o.grav ?? 60, drag: 1.5, pop: 1 });
}
function updateFx(dt) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const p = FX[i]; p.t += dt;
    if (p.t >= p.life) { FX.splice(i, 1); continue; }
    if (p.vx != null) {
      const dr = Math.exp(-(p.drag || 0) * dt);
      p.vx *= dr; p.vy = p.vy * dr + (p.grav || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (p.vr) p.rot += p.vr * dt;
  }
}
function drawStar(x, y, r, rot = 0) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
function renderFx(additive) {
  for (const p of FX) {
    if (!!p.add !== additive) continue;
    const f = p.t / p.life, a = 1 - f;
    switch (p.k) {
      case 'dot': g.globalAlpha = a; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size * (1 - f * 0.5), 0, 6.283); g.fill(); break;
      case 'spark': g.globalAlpha = a; g.strokeStyle = p.color; g.lineWidth = p.size * 0.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); break;
      case 'puff': g.globalAlpha = a * 0.85; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size * (0.6 + f * 0.8), 0, 6.283); g.fill(); break;
      case 'star': g.globalAlpha = a; g.fillStyle = p.color; drawStar(p.x, p.y, p.size * (1 - f * 0.4), p.rot); g.fill(); break;
      case 'chunk': g.globalAlpha = a; g.fillStyle = p.color; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7); g.restore(); break;
      case 'ring': { const r = lerp(p.r0, p.r1, 1 - Math.pow(1 - f, 3)); g.globalAlpha = a; g.strokeStyle = p.color; g.lineWidth = p.w * a + 1; g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.62, 0, 0, 6.283); g.stroke(); break; }
      case 'text': {
        const sc = f < 0.15 ? lerp(0.4, 1.25, f / 0.15) : f < 0.3 ? lerp(1.25, 1, (f - 0.15) / 0.15) : 1;
        g.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
        g.font = `700 ${Math.round(p.size * sc)}px Fredoka, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 4; g.strokeStyle = p.stroke; g.lineJoin = 'round'; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.color; g.fillText(p.text, p.x, p.y); break; }
      case 'zzz': g.globalAlpha = a; g.font = `700 ${p.size}px Fredoka, sans-serif`; g.fillStyle = '#c7d2fe'; g.strokeStyle = '#312e81'; g.lineWidth = 3; g.strokeText('z', p.x, p.y); g.fillText('z', p.x, p.y); break;
      case 'plus': g.globalAlpha = a; g.fillStyle = '#4ade80'; g.fillRect(p.x - p.size / 2, p.y - p.size / 6, p.size, p.size / 3); g.fillRect(p.x - p.size / 6, p.y - p.size / 2, p.size / 3, p.size); break;
      case 'img': { const im = IMG[p.img]; if (!im) break; g.globalAlpha = a; const sz = p.size; g.save(); g.translate(p.x, p.y); g.rotate(p.rot || 0); g.drawImage(im, -sz / 2, -sz / 2 * im.height / im.width, sz, sz * im.height / im.width); g.restore(); break; }
      case 'leaf': { g.globalAlpha = Math.min(1, a * 2) * 0.9; g.fillStyle = p.color; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, 6.283); g.fill(); g.restore(); break; }
      case 'note': g.globalAlpha = a; g.font = `700 ${p.size}px Fredoka, sans-serif`; g.textAlign = 'center'; g.fillStyle = p.color; g.strokeStyle = '#7c2d12'; g.lineWidth = 3; g.strokeText(p.text || '♪', p.x, p.y); g.fillText(p.text || '♪', p.x, p.y); break;
      case 'wave': { const r = lerp(p.r0, p.r1, f); g.globalAlpha = a * 0.8; g.strokeStyle = p.color; g.lineWidth = p.w; g.beginPath(); g.arc(p.x, p.y, r, p.a0, p.a1); g.stroke(); break; }
      case 'glow': { g.globalAlpha = a * (0.5 + 0.5 * Math.sin(p.t * 6 + p.rot)); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); gr.addColorStop(0, p.color); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 6.283); g.fill(); break; }
    }
  }
  g.globalAlpha = 1;
}

/* ---------- sprite drawing ---------- */
// draws a sprite with its feet at (x,y); h = height in world px
function sprite(name, x, y, h, o = {}) {
  const im = IMG[name]; if (!im) return;
  const w = h * im.width / im.height;
  g.save();
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  g.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha != null) g.globalAlpha = o.alpha;
  g.drawImage(im, -w / 2, -h, w, h);
  if (o.flash > 0) { const wi = whiteOf(name); if (wi) { g.globalAlpha = Math.min(1, o.flash); g.drawImage(wi, -w / 2, -h, w, h); } }
  g.restore();
}
function shadow(x, y, w, a = 0.25) { g.fillStyle = `rgba(30,20,10,${a})`; g.beginPath(); g.ellipse(x, y, w / 2, w / 6, 0, 0, 6.283); g.fill(); }

/* ---------- save ---------- */
const SAVE_KEY = 'wwd3_save';
function loadSave() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
  if (!s) { try { const o = JSON.parse(localStorage.getItem('wwd2_save') || 'null'); if (o && o.by) s = { by: o.by, child: !!o.child, music: o.music, sfx: o.sfx, voice: o.voice }; } catch (e) {} }
  return Object.assign({ by: null, child: false, st: {}, clear: {}, music: true, sfx: true, voice: true, bonus: 0, seen: {}, words: { right: 0, asked: 0 }, team: null, dev: false, gems: 0, own: {}, up: {}, hero: 'hero' }, s || {});
}
let SAVE = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }

/* ---------- progress helpers ---------- */
const bits = n => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
const stageStars = (id, s) => bits((SAVE.st[id] || [])[s] || 0);
const islandStars = id => (SAVE.st[id] || []).reduce((a, b) => a + bits(b || 0), 0);
const totalStars = () => ISLANDS.reduce((a, i) => a + islandStars(i.id), 0);
const cleared = id => SAVE.clear[id] || 0;
const islandOpen = ii => SAVE.dev || ii === 0 || cleared(ISLANDS[ii - 1].id) >= 2;      // win A1 and A2 to sail on
const stageOpen = (ii, s) => SAVE.dev || (islandOpen(ii) && s <= cleared(ISLANDS[ii].id));
function unlockOpen(u) {
  if (SAVE.dev) return true;
  if (u.gems) return !!SAVE.own[u.k + ':' + u.id];
  if (u.clear) return cleared(u.clear[0]) >= u.clear[1];
  if (u.stars) return totalStars() >= u.stars;
  return true;
}
function unlockText(u) {
  if (u.gems) return 'buy for ' + u.gems + ' 💎 in the Shop';
  if (u.clear) { const isl = ISLANDS.find(i => i.id === u.clear[0]); return 'win ' + isl.name + ' ' + CEFR[u.clear[1] - 1]; }
  if (u.stars) return 'collect ' + u.stars + ' ⭐';
  return '';
}
function unlockShort(u) {
  if (u.gems) return u.gems + ' 💎';
  if (u.clear) { const isl = ISLANDS.find(i => i.id === u.clear[0]); return (isl.id === 'home' ? 'Home' : isl.topic) + ' ' + CEFR[u.clear[1] - 1]; }
  return u.stars ? u.stars + ' ⭐' : '';
}
const unlockOf = (k, id) => UNLOCKS.find(u => u.k === k && u.id === id);
const hasCat = t => unlockOpen(unlockOf('cat', t));
const hasSkill = t => unlockOpen(unlockOf('skill', t));
const hasHero = () => unlockOpen(unlockOf('hero', 'hero'));
const ownsHero = id => hasHero() && unlockOpen(unlockOf('hero', id));
const heroDef = () => HEROES[ownsHero(SAVE.hero) ? SAVE.hero : 'hero'];
/* diamonds and Cat Gym levels (robots in SIM mode get the level a player is expected to have at that stage) */
const upLv = (type, tr) => SIM.on ? (SIM.up || 0) : ((SAVE.up[type] || {})[tr] || 0);
const hasSp = type => !SIM.on && !!(SAVE.up[type] || {}).sp;
function addGems(n) { SAVE.gems = Math.max(0, (SAVE.gems || 0) + Math.round(n)); persist(); }
function spendGems(n) { if ((SAVE.gems || 0) < n) return false; SAVE.gems -= n; persist(); return true; }
/* players who earned a cat under the old star rules keep it */
(function keepOldCats() {
  if (SAVE.v4) return;
  for (const u of UNLOCKS) if (u.old && (u.old.clear ? cleared(u.old.clear[0]) >= u.old.clear[1] : totalStars() >= u.old.stars)) SAVE.own[u.k + ':' + u.id] = 1;
  SAVE.v4 = 1; persist();
})();
function currentTeam() {
  const t = SAVE.team || { cats: [], skills: [] };
  let cats = t.cats.filter(hasCat), skills = t.skills.filter(hasSkill);
  for (const c of CAT_ORDER) if (cats.length < 5 && hasCat(c) && !cats.includes(c)) cats.push(c);
  for (const k of SKILL_ORDER) if (skills.length < 3 && hasSkill(k) && !skills.includes(k)) skills.push(k);
  return { cats: cats.slice(0, 5), skills: skills.slice(0, 3) };
}
