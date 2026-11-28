/* Whisker Word Defense v3 — battle logic: state, cats, foes, bosses, rounds, hazards, shortcuts, skills */
'use strict';

const STEP = 1 / 60;
const LV_COIN = [1, 1.05, 1.1, 1.15, 1.2, 1.25];
const SIM = { on: false, acc: 0.8 };
let B = null;

/* ---------- setup ---------- */
/* a flag stands where its road comes into view (top and bottom: the part of the map on screen, see fitView) */
function computeFlags(paths, top = 0, bottom = WORLD_H) {
  const out = [];
  paths.forEach((P, pi) => {
    let d = 0, p = pathPos(P, 0);
    while (d < P.len && (p.x < 60 || p.y < top + 70 || p.x > 1220 || p.y > bottom - 60)) { d += 8; p = pathPos(P, d); }
    p = pathPos(P, d + 10);
    if (!out.some(o => dist(o.x, o.y, p.x, p.y) < 60)) out.push({ x: p.x, y: p.y, pi, dx: p.dx, dy: p.dy });
  });
  return out;
}

/* ---------- build spots: three are open at the start, the rest are bought with coins ----------
   Every spot opened makes the next one dearer, and a better position (more road in reach) costs more,
   so the order in which spots are opened matters: prime spots are a bargain early and very dear late. */
const PAD_STEP = [40, 50, 60, 75, 90, 110, 130, 150, 175, 200], PAD_TIER = [0.7, 1, 1.5], PAD_OPEN = 3;
const PAD_NAME = [['Quiet spot', 'Sees little road. Cheap.'], ['Good spot', 'Sees a fair bit of road.'], ['⭐ Prime spot', 'Sees the most road.']];
function padCover(pd, P, r = 180) { let n = 0; for (let d = 0; d < P.len; d += 12) { const p = pathPos(P, d); if (p.x < 0 || p.x > WORLD_W || p.y < 0 || p.y > WORLD_H) continue; if (Math.hypot(p.x - pd.x, (p.y - pd.y) / 0.8) < r) n++; } return n; }
function setupPads(pads, paths, tut) {
  const n = pads.length;
  for (const p of pads) { p.cov = paths.map(P => padCover(p, P)); p.score = p.cov.reduce((a, b) => a + b, 0) / paths.length; }
  const order = pads.slice().sort((a, b) => b.score - a.score), nPrime = Math.max(1, Math.round(n * 0.25)), nEdge = Math.round(n * 0.3);
  order.forEach((p, i) => { p.tier = i < nPrime ? 2 : i >= n - nEdge ? 0 : 1; });
  let open = pads.slice(0, PAD_OPEN);
  if (!tut) {
    /* the free spots: never a prime one, not on top of each other, and between them they see every road */
    const cand = pads.filter(p => p.tier < 2); let bs = -1e9;
    for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) for (let c = b + 1; c < cand.length; c++) {
      const T = [cand[a], cand[b], cand[c]];
      let s = T.reduce((q, p) => q + p.score, 0);
      paths.forEach((P, pi) => { if (!T.some(p => p.cov[pi] >= 6)) s -= 500; });
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const dd = dist(T[i].x, T[i].y, T[j].x, T[j].y); if (dd < 170) s -= (170 - dd) * 0.4; }
      if (s > bs) { bs = s; open = T; }
    }
  }
  pads.forEach(p => { p.locked = !open.includes(p); });
}
const padPrice = p => Math.round(PAD_STEP[Math.min(B.padsOpened, PAD_STEP.length - 1)] * PAD_TIER[p.tier] * (1 + 0.1 * B.lv) / 5) * 5;
function unlockPad(p) {
  const cost = padPrice(p);
  if (!p.locked || B.coins < cost) return false;
  B.coins -= cost; p.locked = false; B.padsOpened++; B.padSpent += cost; B.lastAct = B.t;
  if (SIM.on) return true;
  puff(p.x, p.y, 12, 'rgba(214,190,150,0.9)', 16); burst(p.x, p.y - 10, 12, { k: 'chunk', colors: ['#a16207', '#78350f', '#fde68a'], min: 80, max: 200, grav: 600, up: 140 });
  floatText(p.x, p.y - 50, 'Open!', { size: 22, color: '#fde047' }); Audio2.sfx('build'); UI.hud();
  UI.onEvent('unlock', { pad: p });
  return true;
}

function newBattle(ii, s, team) {
  const S = makeStage(ii, s);
  const paths = S.paths.map(buildPath), covers = (S.covers || []).map(mkCover);
  const pads = S.pads.map(([x, y], i) => {
    let best = null, bp = 0;
    const [bx, by] = S.basePads[i];        // kittens rally where they did before the painted spot moved
    paths.forEach((P, pi) => { const n = nearestOnPath(P, bx, by); if (!best || n.dist < best.dist) { best = n; bp = pi; } });
    const o = openSpot(paths[bp], best.d, covers);
    // reach floor: from any spot, a cat's oval always reaches past the nearest road's middle
    return { i, x, y, cat: null, locked: false, tier: 1, reach: reachFloor(paths, x, y), rally: { x: o.x, y: o.y, d: o.d, pi: bp } };
  });
  // which spots start free (and their price tier) is decided on the layout's own spots, so moving a painted spot never changes the economy
  const base = S.basePads.map(([x, y], i) => ({ i, x, y }));
  setupPads(base, paths, ii === 0 && s === 0);
  pads.forEach((p, i) => { p.cov = base[i].cov; p.score = base[i].score; p.tier = base[i].tier; p.locked = base[i].locked; });
  const tunnels = S.tunnels.map(([a, b]) => {
    const ent = [], ex = [];
    paths.forEach((P, pi) => {
      const na = nearestOnPath(P, a[0], a[1]); if (na.dist < 10) ent.push({ pi, d: na.d });
      const nb = nearestOnPath(P, b[0], b[1]); if (nb.dist < 10) ex.push({ pi, d: nb.d });
    });
    return { a: { x: a[0], y: a[1] }, b: { x: b[0], y: b[1] }, ent, ex, n: 0 };
  }).filter(t => t.ent.length && t.ex.length);
  const R = S.rounds.length;
  B = {
    ii, lv: s, S, isl: S.isl, tut: ii === 0 && s === 0, paths, pads, tunnels, covers, cats: [], kittens: [], foes: [], shots: [], bolts: [], decals: [], gifts: [], runners: [], hero: null,
    team: team.cats.slice(), coins: S.coins + (ii === 0 && s === 0 ? 0 : SAVE.bonus || 0), hearts: S.hearts, maxHearts: S.hearts,
    rounds: S.rounds, w: -1, spawnQ: [], spawnT: 0, spawning: false, nextT: Infinity, nextMax: 20, canCall: true,
    state: 'build', clearGiven: {}, winT: 0, t: 0, clock: 0, speed: 1, slow: 1, paused: false, twist: null, shake: 0, flash: 0,
    skills: {}, stats: { asked: 0, right: 0, wrong: 0, kills: 0, leaked: 0 }, boss: null, buffT: 0, freezeT: 0, fishT: 0, napFx: 0,
    g: { catSlowT: 0, catSlowF: 1, darkT: 0, darkF: 1, fog: false, foeHasteT: 0, foeHasteF: 1, foeInvT: 0, foeRageT: 0, tint: null, tintT: 0, alarm: 0 },
    haz: null, sc: null, scT: 0, quizT: -1, giftsLeft: 1 + Math.floor(R / 6), giftT: rnd(38, 55), ambT: 0, arrowT: 5, continueUsed: false, altN: paths.map(() => 0), laneW: paths.map(P => Math.max(0.4, P.len / Math.max(...paths.map(Q => Q.len)))),
    flags: computeFlags(paths), quipT: 6, linkT: 0, lastAct: 0, gems: 0, gemCd: {}, gemUsed: 0, padsOpened: 0, padSpent: 0
  };
  HERO = heroDef();
  if (!B.tut && SAVE.bonus) { SAVE.bonus = 0; persist(); }
  team.skills.forEach(id => B.skills[id] = { cd: SKILLS[id].cd * 0.25, max: SKILLS[id].cd });
  if (hasHero() && !B.tut) B.hero = makeHero();
  FX.length = 0;
}

/* each stage has its own toughness per round (tuned with a robot player); skills keep most of their bite as foes get tougher */
const hpNow = () => B.S.hpr[Math.max(0, Math.min(B.S.hpr.length - 1, B.w))];
const powMul = () => { const a = B.S.hpr[0]; return a * Math.pow(hpNow() / a, 0.75); };
const unitMul = () => 1 + 0.22 * B.lv;

/* ---------- economy ---------- */
function addCoins(n, wx, wy) {
  n = Math.round(n); if (n <= 0) return;
  B.coins += n;
  if (wx != null) UI.coinFly(wx, wy, n);
  else UI.hud(true);
}
const catValue = c => CATS[c.type].cost * Math.pow(2, c.rank);
const sellValue = c => Math.round(catValue(c) * 0.7);

/* ---------- cats ---------- */
function buildCat(pad, type) {
  const D = CATS[type];
  if (pad.cat || pad.locked || B.coins < D.cost) return null;
  B.coins -= D.cost;
  const c = { type, rank: 0, mastery: null, pad, x: pad.x, y: pad.y, cd: 0.4, n: 0, sq: 0, flash: 0, face: 1, ph: rnd(0, 6), dropT: 0,
    dizzy: 0, immuneT: 0, debMax: DEBUFF, frozenT: 0, frozenLook: 'ice', sleepT: 0, slowT: 0, slowF: 1, hackT: 0, stormT: 3, starT: 1, ringT: 1, incT: D.incomeT || 0,
    lock: null, lockT: 0, beam: null, flame: 0, aim: 0, cheer: null, links: [], masteryAsked: -1 };
  pad.cat = c; B.cats.push(c); B.linkT = 0; B.lastAct = B.t;
  if (type === 'guard') syncKittens(c);
  Audio2.sfx('build'); setTimeout(() => Audio2.sfx('meow'), 260);
  UI.hud();
  UI.onEvent('build', { type, pad, cat: c });
  return c;
}
function removeCat(c) {
  c.pad.cat = null; B.cats.splice(B.cats.indexOf(c), 1); B.linkT = 0;
  B.kittens = B.kittens.filter(k => { if (k.owner === c) { if (k.tgt && k.tgt.blocked === k) k.tgt.blocked = null; return false; } return true; });
}
function sellCat(c) {
  const v = sellValue(c); removeCat(c);
  puff(c.x, c.y, 10); addCoins(v, c.x, c.y - 40); Audio2.sfx('sell');
  UI.onEvent('sell', {});
}
function canMerge(a, b) { return a && b && a !== b && a.type === b.type && a.rank === b.rank && a.rank < 3; }
function rankUpFx(c) {
  c.flash = 1; c.sq = 0.2;
  const cols = [['#fde047', '#fff'], ['#fde047', '#fff', '#f9a8d4'], ['#fde047', '#fff', '#a5f3fc', '#f9a8d4'], ['#fde047', '#fff', '#c4b5fd', '#f9a8d4', '#86efac']][c.rank];
  burst(c.x, c.y - 50, 18 + c.rank * 10, { k: 'star', colors: cols, min: 120, max: 300 + c.rank * 40, s0: 5, s1: 9 + c.rank, grav: 260 });
  ring(c.x, c.y, 80 + c.rank * 14, '#fde047', 0.5, 8);
  if (c.rank >= 2) ring(c.x, c.y, 130, '#fff', 0.7, 5);
  floatText(c.x, c.y - 130, '★'.repeat(c.rank + 1) + '!', { size: 30 + c.rank * 3, color: '#fde047', life: 1.1 });
  Audio2.sfx('merge'); setTimeout(() => Audio2.sfx('meow'), 380);
  if (c.type === 'guard') syncKittens(c, true);
  B.linkT = 0; B.lastAct = B.t;
  if (c.rank === 2) UI.toast(CATS[c.type].skill3.name + '!', CATS[c.type].skill3.line, catImg(c.type, 2));
  if (c.rank === 3) setTimeout(() => UI.mastery(c), 500);
}
function mergeCats(a, b) {      // a moves into b
  removeCat(a);
  b.rank++;
  for (let i = 0; i < 10; i++) fx({ k: 'star', x: lerp(a.x, b.x, i / 10), y: lerp(a.y, b.y, i / 10) - 50, vx: rnd(-40, 40), vy: rnd(-90, -30), life: 0.6, size: 7, color: '#fde047', grav: 100, drag: 2, rot: 0, vr: 4 });
  rankUpFx(b);
  UI.onEvent('merge', { cat: b });
}
const TRAIN_MUL = [2, 4.5, 10];   // training costs far more than buying a twin and merging
const trainCost = c => Math.round(CATS[c.type].cost * TRAIN_MUL[c.rank] / 5) * 5;
function trainCat(c) {      // upgrade with coins (merging twins is cheaper)
  if (c.rank >= 3) return false;
  const cost = trainCost(c);
  if (B.coins < cost) return false;
  B.coins -= cost; c.rank++;
  rankUpFx(c); UI.hud(); UI.onEvent('train', { cat: c });
  return true;
}
function moveCat(c, pad) {
  if (pad.cat) return;
  c.pad.cat = null; pad.cat = c; c.pad = pad;
  puff(c.x, c.y, 6); c.x = pad.x; c.y = pad.y; c.dropT = 0.15; puff(c.x, c.y + 10, 8);
  Audio2.sfx('pop'); B.linkT = 0; B.lastAct = B.t; c.lock = null; c.rally = null;
  if (c.type === 'guard') { B.kittens.forEach(k => { if (k.owner === c) { if (k.tgt && k.tgt.blocked === k) k.tgt.blocked = null; k.tgt = null; } }); syncKittens(c, true); }
  UI.onEvent('move', { cat: c });
}
const disabled = c => c.dizzy > 0 || c.frozenT > 0 || c.sleepT > 0 || c.hackT > 0;
/* every debuff on a cat lasts at least 10 seconds. When it ends the cat shakes it off and can't be disabled again for a moment. */
const DEBUFF = 10, SHAKE_OFF = 6;
function debuff(c, kind, dur = DEBUFF, look) {
  if (!c || c.immuneT > 0 || disabled(c)) return false;
  dur = Math.max(DEBUFF, dur); c.lock = null; c.debMax = dur;
  if (kind === 'freeze') { c.frozenT = dur; c.frozenLook = look || 'ice'; } else if (kind === 'dizzy') c.dizzy = dur; else if (kind === 'sleep') c.sleepT = dur; else c.hackT = dur;
  return true;
}
/* Kitten Guards: the Commander stays on the pad, the kittens stand at a flag you can move inside its reach */
const GUARD_REACH = [150, 160, 172, 185];
const guardReach = c => GUARD_REACH[c ? c.rank : 0] * (1 + UP.per.rng * upLv('guard', 'rng'));
const rallyOf = c => c.rally || c.pad.rally;
const inReach = (px, py, r, x, y) => Math.hypot(x - px, (y - py) / 0.75) <= r;
function setRally(c, wx, wy) {
  const r = guardReach(c); let best = null, bd = 1e9;
  B.paths.forEach((P, pi) => { for (let d = 0; d <= P.len; d += 5) { const p = pathPos(P, d); if (p.x < 30 || p.x > WORLD_W - 30 || p.y < 40 || p.y > WORLD_H - 20 || !inReach(c.x, c.y, r, p.x, p.y) || hiddenAt(p.x, p.y)) continue; const q = dist(p.x, p.y, wx, wy); if (q < bd) { bd = q; best = { x: p.x, y: p.y, d, pi }; } } });
  if (!best) return false;
  c.rally = best; B.lastAct = B.t;
  B.kittens.forEach(k => { if (k.owner === c) { if (k.tgt && k.tgt.blocked === k) k.tgt.blocked = null; k.tgt = null; } });
  syncKittens(c, false);
  ring(best.x, best.y, 46, '#86efac', 0.5, 5); puff(best.x, best.y, 6); Audio2.sfx('pop');
  UI.onEvent('rally', { cat: c });
  return true;
}

/* Bell Cat cheers its nearest cats, wherever they stand. Bells take cats with no cheer first;
   only when none are left does a second bell double up, adding half its bonus (two bells per cat at most). */
function updateLinks() {
  for (const c of B.cats) { c.cheer = null; c.links = c.type === 'bell' ? [] : c.links; }
  const others = B.cats.filter(c => c.type !== 'bell');
  const bells = B.cats.filter(b => b.type === 'bell').map(b => {
    let buff = CATS.bell.buff[b.rank] + 0.02 * upLv('bell', 'pow'), dmg = 1, crit = 0, coinMul = 1;
    if (b.mastery === 'drum') { buff = 0.7; dmg = 1.3; }
    if (b.mastery === 'lucky') { crit = 0.2; coinMul = 1.5; }
    return { b, buff, dmg, crit, coinMul, coin: b.rank >= 2 ? 2 : 0 };
  }).sort((p, q) => q.buff - p.buff || q.dmg - p.dmg);
  for (const L of bells) {
    const b = L.b, n = CATS.bell.links[b.rank] + (hasSp('bell') ? 1 : 0);
    const near = others.slice().sort((p, q) => dist(p.x, p.y, b.x, b.y) - dist(q.x, q.y, b.x, b.y));
    const take = near.filter(c => !c.cheer).slice(0, n);
    if (take.length < n) take.push(...near.filter(c => c.cheer && c.cheer.n === 1).slice(0, n - take.length));
    b.links = take;
    for (const c of take) {
      const o = c.cheer;
      if (!o) c.cheer = { buff: L.buff, dmg: L.dmg, crit: L.crit, coin: L.coin, coinMul: L.coinMul, drum: b.mastery === 'drum', n: 1 };
      else { o.buff += L.buff * 0.5; o.dmg += (L.dmg - 1) * 0.5; o.crit = Math.max(o.crit, L.crit); o.coin = Math.max(o.coin, L.coin); o.coinMul = Math.max(o.coinMul, L.coinMul); if (b.mastery === 'drum') o.drum = true; o.n = 2; }
    }
  }
}

function catStats(c) {
  const D = CATS[c.type], r = c.rank;
  let dmg = (D.dmg || 0) * RANK_DMG[r], rate = (D.rate || 1) * RANK_RATE[r], range = D.range + RANK_RANGE[r];
  let speedMul = 1, crit = 0, dmgMul = 1;
  if (c.weakT > 0) dmg *= 0.5;
  dmg *= 1 + UP.per.pow * upLv(c.type, 'pow'); rate /= 1 + UP.per.spd * upLv(c.type, 'spd'); range *= 1 + UP.per.rng * upLv(c.type, 'rng');
  if (hasSp(c.type)) { if (c.type === 'archer' || c.type === 'ninja') crit = 0.15; if (c.type === 'astro' || c.type === 'dragon') dmg *= 1.2; if (c.type === 'rock') range *= 1.2; }
  if (D.range && c.pad && c.pad.reach > range) range = c.pad.reach;
  if (c.cheer) { speedMul *= 1 + c.cheer.buff; crit = Math.max(crit, c.cheer.crit); dmgMul = c.cheer.dmg; }
  if (B.buffT > 0) speedMul *= 1.6;
  if (B.g.catSlowT > 0) speedMul *= B.g.catSlowF;
  if (c.slowT > 0) speedMul *= c.slowF;
  if (B.g.darkT > 0) range *= B.g.darkF;
  for (const f of B.foes) {
    if (f.dead || !f.big) continue;
    if (f.type === 'dusty' && dist(f.x, f.y, c.x, c.y) < 150) speedMul *= 0.6;
    if (f.type === 'smogsworth' && dist(f.x, f.y, c.x, c.y) < 200) range *= 0.7;
  }
  if (c.mastery === 'sniper') range *= 1.45;
  if (c.mastery === 'mortar') range *= 1.3;
  if (c.mastery === 'inferno') { range *= 1.25; dmg *= 1.4; }
  if (c.mastery === 'spark') rate *= 0.7;
  if (c.mastery === 'giant') dmg *= 1.6;
  if (c.mastery === 'metal') dmg *= 1.5;
  return { dmg: dmg * dmgMul, rate, range, speedMul, crit };
}
function guardStats(c) {
  const D = CATS.guard, r = c.rank;
  let hp = D.kittenHp[r] * unitMul() * (1 + 0.08 * upLv('guard', 'spd')), dmg = D.dmg * RANK_DMG[r] * (1 + 0.15 * B.lv) * (1 + UP.per.pow * upLv('guard', 'pow')), n = D.kittens[r], dr = r >= 2 ? 0.6 : 1, dodge = 0, rate = D.rate;
  if (c.mastery === 'knight') { hp *= 2.2; n = 3; dr = 0.5; }
  if (c.mastery === 'ninja') { dmg *= 1.8; dodge = 0.4; }
  if (c.cheer) { rate /= 1 + c.cheer.buff; dmg *= c.cheer.dmg; }
  if (hasSp('guard')) n++;
  return { hp, dmg, n, dr, dodge, rate };
}
function syncKittens(c, refresh) {
  const st = guardStats(c);
  const mine = B.kittens.filter(k => k.owner === c);
  const R = rallyOf(c), P = B.paths[R.pi];
  const offs = [[-10, -16], [16, 10], [-18, 16], [22, -14]];
  for (let i = 0; i < st.n; i++) {
    const p = pathPos(P, R.d + (i - (st.n - 1) / 2) * 30);
    const hx = p.x + offs[i][0] * 0.3, hy = p.y + offs[i][1] * 0.4;
    let k = mine[i];
    if (!k) { k = { owner: c, slot: i, x: c.x, y: c.y, hx, hy, hp: st.hp, max: st.hp, tgt: null, cd: 0, dead: false, rt: 0, flash: 0, face: 1, stun: 0, ph: rnd(0, 6), lunge: 0, isUnit: true }; B.kittens.push(k); }
    k.hx = hx; k.hy = hy;
    if (refresh) { k.max = st.hp; k.hp = st.hp; if (k.dead) { k.dead = false; k.x = hx; k.y = hy; } }
  }
}

/* ---------- hero ---------- */
function makeHero() {
  const P = B.paths[0], p = openSpot(P, P.len * 0.7);
  return { x: p.x, y: p.y + 10, hx: p.x, hy: p.y + 10, hp: HERO.hp, max: HERO.hp, tgt: null, cd: 0, dead: false, rt: 0, flash: 0, face: 1, stun: 0, moveTo: null, pcd: 4, jump: null, sel: false, ph: 0, lunge: 0, isHero: true, isUnit: true };
}
function heroStats() { const m = unitMul() * (1 + 0.04 * Math.max(0, B.w)); return { dmg: HERO.dmg * m, max: HERO.hp * m, rate: HERO.rate }; }
function heroMoveTo(x, y) {
  const h = B.hero; if (!h || h.dead) return false;
  let best = null;
  let bP = null;
  for (const P of B.paths) { const n = nearestOnPath(P, x, y); if (!best || n.dist < best.dist) { best = n; bP = P; } }
  if (!best || best.dist > 140) return false;
  if (hiddenAt(best.x, best.y)) { const o = openSpot(bP, best.d); best.x = o.x; best.y = o.y; }
  if (h.tgt && h.tgt.blocked === h) h.tgt.blocked = null;
  h.tgt = null; h.moveTo = { x: best.x, y: best.y + 6 }; h.hx = best.x; h.hy = best.y + 6;
  ring(best.x, best.y + 6, 30, '#86efac', 0.5, 4); Audio2.sfx('tap');
  UI.onEvent('heroMove', {});
  return true;
}

/* ---------- cover ---------- */
/* Things painted over the road (a bridge, a roof, a hollow log). A foe walking under one can't be seen, targeted or hurt until it comes out. Flyers pass above. */
function mkCover(poly) { const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return { poly, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }
function coverAt(x, y, L = B.covers) {
  for (const c of L) {
    if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) continue;
    let ins = false; const P = c.poly;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) ins = !ins;
    if (ins) return c;
  }
  return null;
}
const hiddenAt = (x, y, L = B.covers) => L.length ? (coverAt(x, y - 14, L) || coverAt(x, y, L)) : null;
/* the nearest spot on a road that is not under cover (kittens and the hero never stand under one) */
function openSpot(P, d, L = B.covers) {
  for (let k = 0; k < 60; k++) for (const sg of [1, -1]) { const q = clamp(d + sg * k * 8, 0, P.len), o = pathPos(P, q); if (!hiddenAt(o.x, o.y, L)) return { x: o.x, y: o.y, d: q }; }
  const o = pathPos(P, d); return { x: o.x, y: o.y, d };
}

/* ---------- foes ---------- */
function spawnFoe(type, pi, d = 0, extra = {}) {
  const def = FOES[type], big = !!(def.boss || def.mid || def.sub);
  let hp = def.hpK != null ? (extra.hpBase || B.S.bossHp) * def.hpK : def.hp * hpNow();
  let speed = def.speed * rnd(0.94, 1.06), scale = 1, coinMul = LV_COIN[B.lv];
  const tw = B.twist && !big ? B.twist.id : null;
  if (tw === 'speedy') { speed *= 1.3; coinMul *= 1.5; }
  if (tw === 'party') { hp *= 1.2; coinMul *= 2; }
  if (tw === 'sleepy') speed *= 0.75;
  if (tw === 'giant') { scale = 1.25; hp *= 1.7; coinMul *= 1.5; }
  const tier = extra.tier ?? B.lv;
  const f = {
    type, def, hp, max: hp, pi, d, off: def.fly || def.balloon ? rnd(-24, 24) : rnd(-14, 14), x: 0, y: 0, speed, scale, coinMul, fly: !!(def.fly || def.balloon), big, boss: !!extra.isBoss, mid: !!extra.isMid,
    hpBase: extra.hpBase || B.S.bossHp, tier,
    slowT: 0, slowF: 1, stunT: 0, sleepT: 0, vuln: false, freezeT: 0, frozeOnce: false, burnT: 0, burnDps: 0, wild: 0, poisonT: 0, poisonDps: 0, blocked: null, atkCd: 1, flash: 0, face: 1,
    ph: rnd(0, 6), dead: false, dying: 0, wave: B.w, ta: rnd(3, 5), tb: rnd(5, 8), tc: rnd(7, 10), shell: 0, shield: false, shieldAt: [], shieldBreakAt: 0,
    hat: tw === 'party', healT: rnd(1, 2), born: 0, moving: true, cracked: false, drops: 3,
    under: 0, burrowed: false, underLeft: 0, shieldHits: def.hits || 0, power: 0, recharged: false, rechargeT: 0, balloon: !!def.balloon,
    phased: false, phaseT: def.phase ? rnd(1.5, def.phase.cd) : 0, dashT: def.dash ? rnd(1, def.dash.cd) : 0, dashing: 0, curlT: def.curl ? rnd(2, def.curl.cd) : 0, curled: 0,
    blinkT: def.blink ? rnd(1.5, def.blink.cd) : 0, evadeLeft: def.evade ? 1 : 0, netLeft: def.net ? 1 : 0, hasteT: 0, hasteF: 1, auraT: 0, auraMul: 1, auraTick: rnd(0, 0.3),
    tunnel: null, scDone: false, lucky: false, webbed: false, charge: 0, cov: null, td: def.mid ? rnd(5, 8) : rnd(8, 11), bdash: 0, bdashF: 1, enraged: false, blockT: 0, repair: 0, ...extra
  };
  if (f.boss) f.shieldAt = type === 'king' ? [0.75, 0.5, 0.25] : tier >= 5 ? [0.66, 0.33] : tier >= 3 ? [0.5] : [];
  placeFoe(f);
  B.foes.push(f);
  if (def.tip && !SAVE.seen['foe:' + type]) { SAVE.seen['foe:' + type] = 1; persist(); UI.newFoe(type); }
  if (f.boss || f.mid) {
    B.boss = f; if (f.boss) Audio2.play('boss'); Audio2.sfx('boss'); B.shake = Math.max(B.shake, f.boss ? 8 : 5);
    UI.bossIntro(f);
  }
  if (type === 'gold') { UI.onEvent('gold', {}); Audio2.sfx('gift'); }
  return f;
}
function placeFoe(f) {
  const P = B.paths[f.pi], p = pathPos(P, f.d);
  f.x = p.x - p.dy * f.off; f.y = p.y + p.dx * f.off;
  if (Math.abs(p.dx) > 0.3) f.face = p.dx > 0 ? 1 : -1;
}
function foeSize(f) { const D = f.def; return (D.bare && bareNow(f) ? (D.bareSize || D.size) : D.size); }
function bareNow(f) { return f.def.balloon ? !f.balloon : f.shieldHits <= 0; }
function foeImg(f) { return f.def.bare && bareNow(f) ? f.def.bare : f.def.img; }
function foeH(f) { return foeSize(f) * f.scale; }
function unblock(f) { if (f.blocked) { f.blocked.tgt = null; f.blocked = null; } }
function slowFoe(f, factor, dur) {
  if (f.dead || f.def.slowImmune || f.under === 1 || f.tunnel) return;
  if (f.big) factor = lerp(1, factor, 0.5);
  f.slowT = Math.max(f.slowT, dur); f.slowF = Math.min(f.slowF, factor);
}
function stunFoe(f, dur) { if (f.dead || f.under === 1 || f.tunnel) return; f.stunT = Math.max(f.stunT, f.big ? dur * 0.4 : dur); }
function freezeFoe(f, dur) { if (f.dead || f.under === 1 || f.tunnel) return; f.freezeT = Math.max(f.freezeT, f.big ? dur * 0.35 : dur); }
function knock(f, px) { if (f.dead || f.under === 1 || f.tunnel) return; f.d = Math.max(0, f.d - (f.big ? px * 0.25 : px)); }
function miss(f, txt) { floatText(f.x + rnd(-8, 8), f.y - foeH(f) - 8, txt, { size: 15, color: '#e9d5ff' }); }

/* o: crit, critChance, src (cat), unit (kitten/hero hit), ts (true sight), aoe, quiet (no number), dot (burn/poison tick) */
function hurt(f, dmg, type, o = {}) {
  if (f.dead || dmg <= 0 || f.under === 1 || f.tunnel || (f.cov && !o.dot)) return false;
  const h = foeH(f), quiet = o.quiet || o.dot;
  if (B.g.foeInvT > 0) { if (!quiet && Math.random() < 0.25) { floatText(f.x, f.y - h - 8, 'No hurt!', { size: 15, color: '#fde68a' }); Audio2.sfx('clank'); } return false; }
  if (f.shield) { if (!quiet && Math.random() < 0.3) { floatText(f.x, f.y - h - 10, 'Shield!', { size: 16, color: '#a5f3fc' }); Audio2.sfx('clank'); } return false; }
  if (type === 'phys' && !o.ts && !o.dot) {
    if (f.evadeLeft > 0 && !o.aoe) { f.evadeLeft--; miss(f, 'Dodge!'); Audio2.sfx('flap'); return false; }
    if (f.def.dodge && !o.aoe && Math.random() < f.def.dodge) { miss(f, 'Miss!'); return false; }
    if (f.phased) { if (Math.random() < 0.3) puff(f.x, f.y - h / 2, 2, 'rgba(148,163,184,0.5)', 8); return false; }
  }
  if (type === 'phys' && (f.shell > 0 || f.curled > 0)) {
    if (!quiet && Math.random() < 0.35) { floatText(f.x, f.y - h, 'Clank!', { size: 15, color: '#cbd5e1' }); Audio2.sfx('clank'); burst(f.x, f.y - h / 2, 4, { k: 'spark', color: '#fff', add: true }); }
    return false;
  }
  if (f.power > 0 || f.shieldHits > 0) {      // bubbles, domes and power shields soak up whole hits
    if (o.dot) return false;
    f.flash = 0.1;
    if (f.power > 0) { f.power--; burst(f.x, f.y - h / 2, 5, { k: 'spark', colors: ['#fde047', '#fff'], add: true, min: 80, max: 200 }); Audio2.sfx('clank'); return false; }
    f.shieldHits--;
    burst(f.x, f.y - h / 2, 4, { colors: ['#e0f2fe', '#bae6fd', '#fff'], min: 60, max: 160, s0: 2, s1: 4 });
    if (f.shieldHits === 0) {
      floatText(f.x, f.y - h - 8, 'POP!', { size: 22, color: '#bae6fd' }); Audio2.sfx('bubble'); ring(f.x, f.y - h / 2, 44, '#bae6fd', 0.35, 5);
      if (f.def.recharge && !f.recharged) f.rechargeT = f.def.recharge;
    } else Audio2.sfx('thwip');
    return false;
  }
  if (f.balloon) {
    f.balloon = false; f.fly = false; f.stunT = Math.max(f.stunT, 0.5);
    floatText(f.x, f.y - 90, 'POP!', { size: 24, color: '#fca5a5' }); Audio2.sfx('bubble');
    burst(f.x, f.y - 80, 12, { colors: ['#f87171', '#fca5a5', '#fff'], min: 80, max: 240 });
  }
  if (type === 'phys' && f.def.armor) { dmg *= 1 - f.def.armor; if (!quiet && Math.random() < 0.15) { Audio2.sfx('clank'); burst(f.x, f.y - h / 2, 3, { k: 'spark', color: '#e2e8f0', add: true }); } }
  if (type === 'magic' && f.def.mres) dmg *= 1 - f.def.mres;
  if (f.vuln) dmg *= 1.5;
  let crit = !!o.crit;
  if (!crit && o.critChance && Math.random() < o.critChance) { crit = true; dmg *= 2; }
  f.hp -= dmg;
  if (!quiet) {
    f.flash = 0.12;
    const big = crit || dmg >= 60 * hpNow();
    if (big || Math.random() < 0.5) floatText(f.x + rnd(-10, 10), f.y - h - 6, (crit ? 'CRIT ' : '') + Math.round(dmg), { size: crit ? 26 : big ? 21 : 15, color: crit ? '#fde047' : type === 'magic' ? '#bfdbfe' : '#fff', life: crit ? 1 : 0.6 });
    if (crit) Audio2.sfx('crit');
  }
  if (o.src) f.lastSrc = o.src;
  if (f.hp <= 0) { killFoe(f, o); return true; }
  if (f.def.burrow && !f.burrowed && !o.dot) goUnder(f, rnd(170, 230));
  if (f.netLeft && !o.dot && (o.src || o.unit)) {
    f.netLeft = 0;
    if (o.src && !o.aoe && debuff(o.src, 'dizzy')) { floatText(o.src.x, o.src.y - 120, 'Chomp! Dizzy!', { size: 18, color: '#bbf7d0' }); Audio2.sfx('bonk'); }
    else floatText(f.x, f.y - h - 10, 'Chomp!', { size: 16, color: '#bbf7d0' });
  }
  return true;
}
function goUnder(f, len) {
  f.under = 1; f.burrowed = true; f.underLeft = len; unblock(f);
  f.slowT = 0; f.stunT = 0; f.freezeT = 0;
  puff(f.x, f.y, 10, 'rgba(146,104,70,0.9)', 14); burst(f.x, f.y, 8, { k: 'chunk', colors: ['#92400e', '#78350f', '#a16207'], min: 80, max: 200, grav: 600, up: 120 });
  floatText(f.x, f.y - 60, 'Dig!', { size: 18, color: '#fde68a' }); Audio2.sfx('dig');
  UI.onEvent('burrow', { f });
}

/* diamonds: a small chance from every foe, a sure handful from golden mice and bosses. They are banked at once. */
function dropGems(f, h) {
  if (B.tut || f.noGem) return;
  let n = f.boss ? GEM.boss : f.mid ? GEM.mid : f.type === 'gold' ? GEM.gold : (Math.random() < GEM.drop * Math.min(2.5, Math.max(0.6, f.def.w || 1)) ? 1 : 0);
  if (!n) return;
  B.gems += n;
  if (SIM.on) return;
  addGems(n); UI.gemFly(f.x, f.y - h, n);
}
function killFoe(f, o = {}) {
  if (f.dead) return;
  f.dead = true; f.dying = 0.001;
  unblock(f);
  B.stats.kills++;
  const h = foeH(f);
  let coins = f.def.coin * f.coinMul;
  const src = o.src || f.lastSrc;
  if (src && src.cheer) { coins = (coins + src.cheer.coin) * src.cheer.coinMul; }
  if (f.lucky) coins *= 1.4;
  if (B.fishT > 0) coins *= 2;
  puff(f.x, f.y - h * 0.4, f.big ? 24 : 9, 'rgba(255,255,255,0.95)', f.big ? 30 : 13);
  burst(f.x, f.y - h * 0.5, f.big ? 30 : 7, { k: 'star', colors: ['#fde047', '#fff', '#fbcfe8'], min: 80, max: 240, s0: 4, s1: 8, grav: 200 });
  const goo = { slime: ['#a3e635', '#65a30d', '#d9f99d'], slimelet: ['#a3e635', '#65a30d', '#d9f99d'], puddle: ['#60a5fa', '#93c5fd', '#2563eb'], puddle2: ['#60a5fa', '#93c5fd', '#2563eb'], puddle3: ['#60a5fa', '#93c5fd'],
    oilblob: ['#1f2937', '#4b5563', '#111827'], oildrop: ['#1f2937', '#4b5563'], amoeba: ['#2dd4bf', '#99f6e4', '#0d9488'], amoebit: ['#2dd4bf', '#99f6e4'], aciddrop: ['#a3e635', '#d9f99d', '#65a30d'] }[f.type];
  if (goo) { burst(f.x, f.y - h * 0.3, 12, { colors: goo, min: 60, max: 200, grav: 500 }); Audio2.sfx('squish'); }
  else Audio2.sfx('poof');
  addCoins(coins, f.x, f.y - h);
  dropGems(f, h);
  if (f.type === 'gold') { Audio2.sfx('bigcoin'); floatText(f.x, f.y - h - 20, 'JACKPOT!', { size: 28, color: '#fde047', life: 1.2 }); }
  if (f.def.split) {
    const [t, n] = f.def.split;
    for (let i = 0; i < n; i++) { const c = spawnFoe(t, f.pi, Math.max(0, f.d + (i - (n - 1) / 2) * 22), { wave: f.wave, hpBase: f.hpBase, tier: f.tier }); c.off = clamp(f.off + rnd(-18, 18), -22, 22); c.born = 0.35; }
  }
  if (f.def.bomb) {
    const r = f.def.bomb.r;
    ring(f.x, f.y, r, '#a3e635', 0.5, 8); B.decals.push({ k: 'acid', x: f.x, y: f.y, r: r * 0.6, t: 0, life: 2.5 });
    for (const c of B.cats) if (dist(c.x, c.y, f.x, f.y) < r) { c.slowT = DEBUFF; c.slowF = 0.6; floatText(c.x, c.y - 110, 'Slowed!', { size: 15, color: '#d9f99d' }); }
    for (const u of [...B.kittens, B.hero]) if (u && !u.dead && dist(u.x, u.y, f.x, f.y) < r) u.stun = Math.max(u.stun, 1.5);
  }
  if (f.wild > 0 && f.burnT > 0) {
    for (const o2 of B.foes) if (!o2.dead && o2 !== f && dist(o2.x, o2.y, f.x, f.y) < 75) { o2.burnT = 3; o2.burnDps = Math.max(o2.burnDps, f.wild * 0.8); o2.wild = f.wild; }
    burst(f.x, f.y - 20, 10, { colors: ['#fb923c', '#facc15', '#ef4444'], min: 80, max: 220, add: true });
  }
  if (f.big) {
    if (f.boss || f.mid) {
      B.shake = Math.max(B.shake, 12); B.flash = 0.5; Audio2.sfx('boom');
      floatText(f.x, f.y - h - 30, f.boss ? 'BOSS DEFEATED!' : 'MID-BOSS DOWN!', { size: f.boss ? 34 : 28, color: '#fde047', life: 1.6, vy: -40 });
      if (f.mid && !f.boss) { addCoins(20 + 10 * B.lv, f.x, f.y - h); Audio2.play(B.S.music); }
    }
    if (B.boss === f) B.boss = null;
    if (!B.boss) for (const o2 of B.foes) if (!o2.dead && o2.big) { B.boss = o2; break; }
    UI.bossBar();
  }
  if (Math.random() < 0.06 && B.cats.length) UI.quip(pick(B.cats));
}

function leak(f) {
  f.dead = true; f.dying = 0;
  unblock(f);
  const lives = f.mid ? Math.min(6, f.def.lives) : f.def.lives;      // a mid-boss that gets through never costs more than 6 hearts
  puff(f.x, f.y - 20, 8);
  if (lives > 0) {
    B.hearts = Math.max(0, B.hearts - lives); B.stats.leaked += lives;
    Audio2.sfx('bonk'); UI.hud(); UI.heartHit();
    floatText(f.x - 30, f.y - 40, '-' + lives + '❤', { size: 22, color: '#fca5a5' });
    if (B.hearts <= 0 && B.state !== 'lost') { B.state = 'lost'; setTimeout(() => UI.defeat(), 700); }
  }
  if (B.boss === f) { B.boss = null; for (const o2 of B.foes) if (!o2.dead && o2.big) { B.boss = o2; break; } UI.bossBar(); }
}

function hitUnit(u, dmg) {
  if (u.dead) return;
  if (u.owner) { const st = guardStats(u.owner); if (st.dodge && Math.random() < st.dodge) { floatText(u.x, u.y - 50, 'Miss!', { size: 14, color: '#e9d5ff' }); return; } dmg *= st.dr; }
  u.hp -= dmg; u.flash = 0.12;
  if (u.hp <= 0) {
    u.dead = true; u.rt = u.isHero ? HERO.respawn : 8; u.hp = 0;
    if (u.tgt && u.tgt.blocked === u) u.tgt.blocked = null; u.tgt = null;
    puff(u.x, u.y - 20, 8); Audio2.sfx('poof');
    if (u.isHero) { u.sel = false; UI.hud(); }
  }
}

/* ---------- rounds ---------- */
function earlyBonus() {
  const alive = B.foes.reduce((n, f) => n + (f.dead ? 0 : 1), 0);
  return Math.round((isFinite(B.nextT) ? B.nextT * 1.2 : 0) + 3 * alive);
}
function startWave(early) {
  if (B.w >= B.rounds.length - 1 || B.state === 'won' || B.state === 'lost') return;
  if (early) {
    const bonus = earlyBonus();
    if (bonus > 0) { const fl = B.flags[0]; addCoins(bonus, fl.x, fl.y - 60); floatText(fl.x + 40, fl.y - 80, 'Brave! +' + bonus, { size: 22, color: '#fde047', life: 1.2 }); Audio2.sfx('bigcoin'); UI.onEvent('early', { bonus }); }
  }
  B.w++; B.state = 'wave'; B.nextT = Infinity; B.canCall = false; B.spawning = true; B.arrowT = 0;
  const r = B.w, R = B.rounds.length, S = B.S, isBoss = r === R - 1, midIdx = S.mids.indexOf(r), nP = B.paths.length;
  const hazId = S.hazRounds[r], isSc = S.scRounds.includes(r) && B.tunnels.length > 0;
  const special = isBoss || midIdx >= 0 || hazId || isSc || r === S.quizRound;
  B.twist = (!special && !B.tut && r > 0 && Math.random() < 0.22) ? pick(TWISTS) : null;
  const q = []; let t = 0.4, prev = 0.4;
  for (const gr of B.rounds[r]) {
    const start = gr.sync ? prev : t; prev = start;
    let n = gr.n;
    if (B.twist && B.twist.id === 'giant' && !gr.boss) n = Math.max(1, Math.ceil(n * 0.65));
    for (let i = 0; i < n; i++) {
      let pi = Math.min(+gr.path, nP - 1);
      if (gr.path === 'a') { pi = 0; for (let k = 1; k < nP; k++) if ((B.altN[k] + 0.5) / B.laneW[k] < (B.altN[pi] + 0.5) / B.laneW[pi]) pi = k; B.altN[pi]++; }      // foes take turns on the roads; a short road gets a smaller share
      q.push({ t: start + i * gr.gap, type: gr.type, pi, boss: !!gr.boss && !gr.mid, mid: !!gr.mid, midIdx });
    }
    t = Math.max(t, start + n * gr.gap + 1.3);
  }
  q.sort((a, b) => a.t - b.t);
  B.spawnQ = q; B.spawnT = 0;
  B.haz = hazId ? { id: hazId, t: rnd(6, 9) } : null;
  B.sc = isSc ? B.tunnels : null; B.scT = 0; B.tunnels.forEach(T => T.n = 0);
  B.quizT = r === S.quizRound ? 5 : -1;
  if (B.hero) { const hs = heroStats(); const k = hs.max / B.hero.max; B.hero.max = hs.max; B.hero.hp = Math.min(hs.max, B.hero.hp * k + 30); }
  for (const c of B.cats) if (c.mastery === 'banker') { const n = Math.min(60, Math.round(B.coins * 0.08)); if (n > 0) { addCoins(n, c.x, c.y - 90); floatText(c.x, c.y - 120, 'Interest +' + n, { size: 16, color: '#fde047' }); } }
  if (!isBoss) Audio2.play(S.music);
  Audio2.sfx('wave');
  const sub = B.twist ? B.twist.icon + ' ' + B.twist.name + ' ' + B.twist.line : isSc ? '🕳️ Shortcut open!' : '';
  UI.banner(isBoss ? 'Boss Round!' : midIdx >= 0 ? 'Mid-Boss Round!' : 'Round ' + (r + 1) + ' / ' + R, sub, isBoss);
  UI.hud(); UI.onEvent('waveStart', { w: r, sc: isSc, mid: midIdx >= 0, boss: isBoss });
}

function updateWaves(dt) {
  if (B.spawning) {
    B.spawnT += dt;
    while (B.spawnQ.length && B.spawnQ[0].t <= B.spawnT) {
      const s = B.spawnQ.shift();
      if (s.boss) spawnFoe(s.type, s.pi, 0, { isBoss: true, hpBase: B.S.bossHp });
      else if (s.mid) spawnFoe(s.type, s.pi, 0, { isMid: true, hpBase: B.S.midHp[s.midIdx > 0 ? 1 : 0], tier: Math.max(0, B.lv - 2) });
      else spawnFoe(s.type, s.pi);
    }
    if (!B.spawnQ.length) {
      B.spawning = false;
      if (B.w < B.rounds.length - 1 && !B.tut) { B.nextT = B.nextMax; B.canCall = true; UI.onEvent('canCall', {}); }
    }
  }
  const alive = B.foes.some(f => !f.dead);
  if (!B.spawning && !alive && B.w >= 0 && !B.clearGiven[B.w] && B.state === 'wave') {
    B.clearGiven[B.w] = true;
    const bonus = 12 + 3 * B.w;
    addCoins(bonus); UI.toast('Round clear!', '+' + bonus + ' coins', 'coin');
    UI.onEvent('waveClear', { w: B.w });
    if (B.w < B.rounds.length - 1 && B.tut) { B.canCall = true; B.nextT = Infinity; UI.onEvent('canCall', {}); }
  }
  if (B.canCall && isFinite(B.nextT) && B.state === 'wave') {
    B.nextT -= dt;
    if (B.nextT <= 0) startWave(false);
  }
  if (B.state === 'wave' && B.w === B.rounds.length - 1 && !B.spawning && !alive) {
    B.winT += dt;
    if (B.winT > 1.2) { B.state = 'won'; UI.victory(); }
  }
}

/* ---------- island hazards & wrong-answer penalties ---------- */
const someCats = n => shuffle(B.cats.filter(c => !disabled(c) && !(c.immuneT > 0))).slice(0, n);
function freezeCats(n, dur, look = 'ice') {
  const L = someCats(n);
  L.forEach(c => { debuff(c, 'freeze', dur, look); burst(c.x, c.y - 40, 10, { colors: look === 'lava' ? ['#fb923c', '#ef4444', '#facc15'] : look === 'glitch' ? ['#22d3ee', '#f0abfc', '#fff'] : ['#e0f2fe', '#7dd3fc', '#fff'], min: 60, max: 180 }); });
  if (L.length) Audio2.sfx('freeze');
  return L.length;
}
/* Darkness (Lights Out) and smog: every cat sees less far, so foes slip past in the gloom.
   Casting any skill switches the lights back on; a Strong Wind blows smog away. */
function goDark(dur, f, fog) { const G = B.g; G.darkT = dur; G.darkF = f; G.fog = !!fog; UI.onEvent('dark', { fog: !!fog }); }
function lightsOn() {
  const G = B.g; if (G.darkT <= 0.6) return;
  G.darkT = 0.6; B.flash = Math.max(B.flash, G.fog ? 0.12 : 0.3);
  if (SIM.on) return;
  floatText(640, 235, G.fog ? 'Smog blown away!' : 'Lights on!', { size: 38, color: G.fog ? '#e7e5e4' : '#fef08a', stroke: G.fog ? '#44403c' : '#713f12', life: 1.4, vy: -26, grav: 0 });
  Audio2.sfx(G.fog ? 'whoosh' : 'ding'); Audio2.sfx('star');
  for (const c of B.cats) burst(c.x, c.y - 50, 5, { colors: G.fog ? ['#e7e5e4', '#fff'] : ['#fef08a', '#fde047', '#fff'], min: 60, max: 150, grav: 160 });
}
function applyHazard(id) {
  const H = HAZARDS[id], G = B.g;
  Audio2.sfx('curse'); B.shake = Math.max(B.shake, 6);
  if (H.tint) { G.tint = H.tint; G.tintT = H.dur || 4; }
  switch (H.fx) {
    case 'catSlow': G.catSlowT = Math.max(DEBUFF, H.dur); G.catSlowF = H.v; break;
    case 'sleepCats': someCats(H.n).forEach(c => debuff(c, 'sleep', H.dur)); break;
    case 'foeHaste': G.foeHasteT = H.dur; G.foeHasteF = H.v; break;
    case 'dark': goDark(H.dur, H.v, false); break;
    case 'fog': goDark(H.dur, H.v, true); break;
    case 'foeShield': for (const f of B.foes) if (!f.dead && !f.big) { f.power += H.n; ring(f.x, f.y - 20, 40, '#fde047', 0.4, 4); } break;
    case 'hurtUnits': for (const u of [...B.kittens, B.hero]) if (u && !u.dead) { hitUnit(u, u.max * H.v); } break;
    case 'dizzyAll': someCats(H.n || 4).forEach(c => { debuff(c, 'dizzy', H.dur); floatText(c.x, c.y - 110, 'Dizzy!', { size: 18, color: '#fde68a' }); }); B.shake = 14; for (const u of [...B.kittens, B.hero]) if (u && !u.dead) u.stun = 3; break;
    case 'freezeCats': freezeCats(H.n, H.dur, H.look || 'ice'); break;
    case 'dizzyCats': someCats(H.n).forEach(c => { debuff(c, 'dizzy', H.dur); floatText(c.x, c.y - 110, 'Achoo!', { size: 18, color: '#fde68a' }); }); break;
    case 'grow': for (const f of B.foes) if (!f.dead && !f.big) { f.max *= H.v; f.hp *= H.v; f.scale *= 1.18; ring(f.x, f.y - 20, 50, '#c084fc', 0.5, 5); } break;
    case 'healAll': for (const f of B.foes) if (!f.dead) { f.hp = Math.min(f.max, f.hp + f.max * H.v); fx({ k: 'plus', x: f.x, y: f.y - 30, vx: 0, vy: -40, life: 0.7, size: 10, grav: 0, drag: 0 }); } break;
    case 'coins': { const n = Math.round(B.coins * H.v); B.coins -= n; UI.hud(true); floatText(640, 120, '-' + n + ' coins', { size: 30, color: '#fca5a5', life: 1.4 }); break; }
  }
}
/* a wrong answer helps the mice: harsher as the English gets harder */
function punish() {
  const tier = B.lv < 2 ? 0 : B.lv < 4 ? 1 : 2, G = B.g;
  const foes = B.foes.some(f => !f.dead) || B.spawning, cats = B.cats.length > 0;
  const table = [
    [['freeze', 2, 10], ['slow', 0.75, 10], ['haste', 1.25, 10]],
    [['freeze', 3, 10], ['slow', 0.6, 11], ['haste', 1.4, 10], ['inv', 2.5], ['heal', 0.25]],
    [['freeze', 4, 12], ['slow', 0.5, 12], ['haste', 1.5, 12], ['inv', 3.5], ['heal', 0.4], ['star'], ['rage', 10]]
  ][tier];
  const ok = table.filter(p => {
    if (p[0] === 'freeze' || p[0] === 'slow') return cats;
    if (p[0] === 'star') return B.cats.some(c => c.rank > 0) && Math.random() < 0.6;
    if (p[0] === 'heal') return B.foes.some(f => !f.dead && f.hp < f.max * 0.9);
    return foes;
  });
  const p = ok.length ? pick(ok) : ['haste', 1.25, 10];
  Audio2.sfx('curse');
  let title, line, icon = 'i_warn';
  switch (p[0]) {
    case 'freeze': { const n = freezeCats(p[1], p[2]); title = 'Brrr! Frozen!'; line = n + (n === 1 ? ' cat is' : ' cats are') + ' frozen'; icon = 'i_ice'; break; }
    case 'slow': G.catSlowT = p[2]; G.catSlowF = p[1]; title = 'Sleepy paws!'; line = 'Cats attack slower'; icon = 'i_clock'; break;
    case 'haste': G.foeHasteT = p[2]; G.foeHasteF = p[1]; title = 'Mice speed up!'; line = 'Foes run faster'; break;
    case 'inv': G.foeInvT = p[1]; title = 'Can’t touch this!'; line = 'Foes can’t be hurt for a moment'; break;
    case 'heal': for (const f of B.foes) if (!f.dead) { f.hp = Math.min(f.max, f.hp + f.max * p[1]); fx({ k: 'plus', x: f.x, y: f.y - 30, vx: 0, vy: -40, life: 0.7, size: 10, grav: 0, drag: 0 }); } title = 'Snack time!'; line = 'Foes heal up'; break;
    case 'rage': G.foeRageT = p[1]; title = 'Angry mice!'; line = 'Faster, and they bite harder'; break;
    case 'star': {
      const c = pick(B.cats.filter(c => c.rank > 0)); c.rank--; if (c.rank < 3) c.mastery = null; c.flash = 1;
      fx({ k: 'img', img: 'i_starbreak', x: c.x, y: c.y - 110, vx: 0, vy: -30, life: 1.4, size: 60, grav: 0, drag: 0 });
      if (c.type === 'guard') syncKittens(c, true);
      B.linkT = 0; title = 'Star lost!'; line = CATS[c.type].name + ' dropped one ★'; icon = 'i_starbreak'; break;
    }
  }
  UI.toast(title, line, icon);
  UI.onEvent('punish', {});
}

/* ---------- skills & surprises ---------- */
function castMeteor(x, y, mega) {
  const n = mega ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const tx = x + (n > 1 ? Math.cos(i * 2.1) * 60 : 0), ty = y + (n > 1 ? Math.sin(i * 2.1) * 40 : 0);
    B.shots.push({ k: 'meteor', sx: tx + 300, sy: ty - 620, tx, ty, t: -i * 0.18, dur: 0.75, mega, r: mega ? 100 : 85, dmg: (mega ? 125 : 100) * powMul() });
  }
  Audio2.sfx('whoosh');
}
function castNap(mega) {
  const dur = mega ? 6 : 3.5;
  for (const f of B.foes) if (!f.dead && f.under !== 1 && !f.tunnel) { f.sleepT = f.big ? dur / 2 : dur; f.vuln = mega; }
  B.flash = 0.25; B.napFx = 1.5;
  Audio2.sfx('nap');
  floatText(640, 300, mega ? 'MEGA NAP!' : 'Nap Time!', { size: 40, color: '#c7d2fe', stroke: '#312e81', life: 1.4, vy: -30, grav: 0 });
}
/* power skills: paid with diamonds, no question asked, and very strong */
function castGem(id) {
  const D = GEM_SKILLS[id];
  B.gemCd[id] = D.cd; B.gemUsed += D.gems;
  const big = (txt, col) => floatText(640, 300, txt, { size: 44, color: col, life: 1.6, vy: -30, grav: 0 });
  if (B.g.darkT > 0 && (id === 'wind' || !B.g.fog)) lightsOn();      // any skill relights the dark; only the wind clears smog
  if (id === 'wind') {
    big('Strong Wind!', '#bae6fd'); Audio2.sfx('gust'); setTimeout(() => Audio2.sfx('whoosh'), 180); B.shake = Math.max(B.shake, 9); B.windFx = 1.3;
    const by = {};
    for (const f of B.foes) { if (f.dead || f.under === 1 || f.tunnel) continue; (by[f.pi] = by[f.pi] || []).push(f); }
    for (const L of Object.values(by)) {
      L.sort((a, b) => a.d - b.d);
      let n = 0;
      for (const f of L) {
        unblock(f); f.stunT = Math.max(f.stunT, f.big ? 1 : 1.8);
        const to = f.big ? f.d * (f.boss ? 0.7 : 0.5) : Math.min(f.d, 30 + Math.min(n++ * 14, 380));
        if (to < f.d) f.blown = { from: f.d, to, t: 0 };
      }
    }
  } else if (id === 'freeze') {
    big('Big Freeze!', '#a5f3fc'); Audio2.sfx('freeze'); setTimeout(() => Audio2.sfx('ice'), 150); B.flash = Math.max(B.flash, 0.35);
    for (const f of B.foes) { if (f.dead) continue; unblock(f); f.freezeT = Math.max(f.freezeT, f.big ? 4 : 8); puff(f.x, f.y - 20, 5, 'rgba(186,230,253,0.9)', 12); }
  } else {
    B.hearts = Math.min(B.maxHearts, B.hearts + 5); big('+5 hearts!', '#fda4af'); Audio2.sfx('heal');
    const e = B.paths[0].pts[B.paths[0].pts.length - 1];
    burst(e[0] - 30, e[1] - 40, 18, { k: 'leaf', colors: ['#fb7185', '#fda4af', '#fff'], min: 80, max: 220, grav: 260, up: 160 });
    UI.hud(true);
  }
}
function castSkill(id, mega, x, y) {
  if (B.g.darkT > 0 && !B.g.fog) lightsOn();       // the flash of a skill switches the lights back on
  const big = (txt, col = '#fde047') => floatText(640, 300, (mega ? 'MEGA ' : '') + txt, { size: 40, color: col, life: 1.4, vy: -30, grav: 0 });
  switch (id) {
    case 'meteor': castMeteor(x, y, mega); break;
    case 'nap': castNap(mega); break;
    case 'catnip':
      B.buffT = mega ? 16 : 8; big('Catnip Party!', '#86efac'); Audio2.sfx('merge');
      for (const c of B.cats) burst(c.x, c.y - 50, 8, { k: 'leaf', colors: ['#86efac', '#4ade80', '#bbf7d0'], min: 60, max: 160, grav: 200 });
      break;
    case 'yarn':
      B.decals.push({ k: 'web', x, y, r: mega ? 125 : 95, t: 0, life: mega ? 9 : 7, slow: 0.45, root: mega ? 2.5 : 0 });
      ring(x, y, mega ? 125 : 95, '#f9a8d4', 0.5, 6); Audio2.sfx('splash');
      break;
    case 'rush': {
      const n = mega ? 8 : 4;
      for (let i = 0; i < n; i++) { const pi = i % B.paths.length; B.runners.push({ pi, d: B.paths[pi].len - 10, delay: Math.floor(i / B.paths.length) * 0.4, hits: 5, dmg: 45 * powMul(), x: -99, y: -99, face: -1, ph: rnd(0, 6), seen: new Set() }); }
      big('Kitten Rush!', '#fdba74'); Audio2.sfx('horn');
      break;
    }
    case 'tornado': {
      const r = mega ? 140 : 110;
      B.decals.push({ k: 'twister', x, y, r, t: 0, life: 1.3 });
      for (const f of targetsIn(x, y, r, true)) { unblock(f); knock(f, mega ? 190 : 150); stunFoe(f, 1); if (mega) hurt(f, 60 * powMul(), 'magic'); }
      Audio2.sfx('gust'); B.shake = Math.max(B.shake, 5);
      break;
    }
    case 'fish': B.fishT = mega ? 26 : 13; big('Lucky Fish! Coins ×2'); Audio2.sfx('bigcoin'); break;
    case 'thunder':
      for (const f of B.foes) {
        if (f.dead || f.under === 1 || f.tunnel) continue;
        B.bolts.push({ pts: jagged(f.x + rnd(-30, 30), f.y - 520, f.x, f.y - 10, 12, 24), t: 0, life: 0.35, w: 1.6 });
        hurt(f, (mega ? 110 : 70) * powMul(), 'magic'); stunFoe(f, mega ? 3 : 1.5);
      }
      B.flash = Math.max(B.flash, 0.35); B.shake = Math.max(B.shake, 8); Audio2.sfx('thunder'); big('Thunder Purr!', '#bfdbfe');
      break;
  }
  UI.onEvent('skill', { id });
}
function spawnGift() {
  const P = B.paths[0];
  for (let tries = 0; tries < 30; tries++) {
    const p = pathPos(P, P.len * rnd(0.15, 0.8)), side = Math.random() < 0.5 ? 1 : -1;
    const x = p.x - p.dy * 70 * side, y = p.y + p.dx * 70 * side;
    if (x < 80 || x > 1200 || y < 110 || y > 650) continue;
    if (B.pads.some(pd => dist(pd.x, pd.y, x, y) < 70)) continue;
    B.gifts.push({ x, y, fy: y - 420, t: 0, life: 10, landed: false });
    UI.onEvent('gift', {}); Audio2.sfx('gift');
    return;
  }
}
function giftReward(right) {
  const opts = [
    () => { addCoins(50 + 10 * B.lv, 640, 360); return ['Fish rain!', '+' + (50 + 10 * B.lv) + ' coins']; },
    () => { B.buffT = 8; return ['Catnip rush!', 'Cats attack faster!']; },
    () => { B.freezeT = 3; return ['Freeze!', 'All foes frozen!']; },
    () => { for (const s of Object.values(B.skills)) s.cd = 0; return ['Fresh paws!', 'Skills are ready!']; }
  ];
  if (!Object.keys(B.skills).length) opts.pop();
  const [t, l] = right ? pick(opts)() : (addCoins(10, 640, 360), ['Nice try!', '+10 coins']);
  UI.toast(t, l, 'gift');
}

/* ---------- update ---------- */
function update(dt) {
  B.t += dt;
  if (B.state === 'lost') { updateFx(dt); return; }
  const G = B.g;
  if (B.arrowT > 0) B.arrowT -= dt;
  if (B.buffT > 0) B.buffT -= dt;
  if (B.freezeT > 0) B.freezeT -= dt;
  if (B.napFx > 0) B.napFx -= dt;
  if (B.windFx > 0) B.windFx -= dt;
  if (B.fishT > 0) B.fishT -= dt;
  for (const k of ['catSlowT', 'darkT', 'foeHasteT', 'foeInvT', 'foeRageT', 'tintT', 'alarm']) if (G[k] > 0) G[k] -= dt;
  const alive = B.foes.some(f => !f.dead);
  if (B.state === 'wave') {
    for (const s of Object.values(B.skills)) if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
    for (const k in B.gemCd) if (B.gemCd[k] > 0) B.gemCd[k] = Math.max(0, B.gemCd[k] - dt);
    if (!B.tut || alive || B.spawning) B.clock += dt;
    if (B.haz) { B.haz.t -= dt; if (B.haz.t <= 0) { const id = B.haz.id; B.haz = null; UI.hazard(id); } }
    if (B.quizT > 0) { B.quizT -= dt; if (B.quizT <= 0) { B.quizT = -1; UI.quiz(); } }
    if (B.sc) B.scT += dt;
  }
  updateWaves(dt);
  if (B.state === 'wave' && B.giftsLeft > 0 && !B.tut) { B.giftT -= dt; if (B.giftT <= 0) { B.giftsLeft--; B.giftT = rnd(45, 70); spawnGift(); } }
  for (let i = B.gifts.length - 1; i >= 0; i--) {
    const gf = B.gifts[i]; gf.t += dt;
    if (!gf.landed) { gf.fy += 260 * dt; if (gf.fy >= gf.y) { gf.fy = gf.y; gf.landed = true; puff(gf.x, gf.y, 6); } }
    else { gf.life -= dt; if (gf.life <= 0) { puff(gf.x, gf.y - 20, 8); B.gifts.splice(i, 1); } }
  }
  updateFoes(dt);
  updateCats(dt);
  updateUnits(dt);
  updateRunners(dt);
  updateShots(dt);
  for (let i = B.bolts.length - 1; i >= 0; i--) { B.bolts[i].t += dt; if (B.bolts[i].t > B.bolts[i].life) B.bolts.splice(i, 1); }
  for (let i = B.decals.length - 1; i >= 0; i--) {
    const d = B.decals[i]; d.t += dt;
    if (d.t > d.life) { B.decals.splice(i, 1); continue; }
    if (d.k === 'soup') for (const f of B.foes) {
      if (f.dead || f.fly || dist(f.x, f.y, d.x, d.y) > d.r) continue;
      slowFoe(f, d.slow, 0.3);
      if (d.burn) { f.burnT = 0.5; f.burnDps = Math.max(f.burnDps, d.burn); }
      if (d.freeze && !f.frozeOnce && !f.big) { f.frozeOnce = true; freezeFoe(f, 1.2); burst(f.x, f.y - 20, 6, { colors: ['#e0f2fe', '#7dd3fc'], min: 40, max: 120 }); }
    }
    if (d.k === 'web') for (const f of B.foes) {
      if (f.dead || f.fly || dist(f.x, f.y, d.x, d.y) > d.r) continue;
      slowFoe(f, d.slow, 0.3);
      if (d.root && !f.webbed) { f.webbed = true; stunFoe(f, d.root); }
    }
  }
  B.foes = B.foes.filter(f => { if (f.dead) { if (f.dying > 0 && f.dying < 0.25) { f.dying += dt; return true; } return false; } return true; });
  B.ambT -= dt;
  if (B.ambT <= 0) { B.ambT = 0.35; ambient(); }
  if (B.shake > 0) B.shake = Math.max(0, B.shake - dt * 30);
  if (B.flash > 0) B.flash = Math.max(0, B.flash - dt * 2);
  B.quipT -= dt;
  if (B.quipT <= 0) { B.quipT = rnd(14, 24); if (B.cats.length && B.state === 'wave') UI.quip(pick(B.cats)); }
  updateFx(dt);
}

function ambient() {
  const a = B.S.ambient;
  if (FXOFF.on || FX.filter(p => p.amb).length > 26) return;
  const x = rnd(0, 1280), y = rnd(0, 720);
  if (a === 'petal') fx({ k: 'leaf', amb: 1, x: -10, y: rnd(0, 600), vx: rnd(30, 60), vy: rnd(5, 25), life: 18, size: rnd(4, 6), color: pick(['#fbcfe8', '#f9a8d4', '#fff1f2']), grav: 0, drag: 0, rot: rnd(0, 6), vr: rnd(-2, 2) });
  if (a === 'leaf') fx({ k: 'leaf', amb: 1, x: rnd(0, 1280), y: -10, vx: rnd(-10, 25), vy: rnd(25, 45), life: 18, size: rnd(5, 7), color: pick(['#f59e0b', '#ea580c', '#facc15', '#84cc16']), grav: 0, drag: 0, rot: rnd(0, 6), vr: rnd(-3, 3) });
  if (a === 'wind') fx({ k: 'spark', amb: 1, x: -20, y: rnd(40, 700), vx: rnd(260, 380), vy: 0, life: 4, size: 3, color: 'rgba(255,255,255,0.5)', grav: 0, drag: 0 });
  if (a === 'bubble') fx({ k: 'glow', amb: 1, x, y, vx: 0, vy: -8, life: rnd(2, 4), size: rnd(6, 12), color: pick(['rgba(167,243,208,0.8)', 'rgba(244,114,182,0.7)', 'rgba(147,197,253,0.7)']), grav: 0, drag: 0, rot: rnd(0, 6), add: true });
  if (a === 'firefly') fx({ k: 'glow', amb: 1, x, y, vx: rnd(-15, 15), vy: rnd(-15, 15), life: rnd(3, 5), size: rnd(7, 12), color: 'rgba(253,224,71,0.9)', grav: 0, drag: 0, rot: rnd(0, 6), add: true });
  if (a === 'ember') fx({ k: 'glow', amb: 1, x, y: 720, vx: rnd(-10, 10), vy: rnd(-40, -20), life: rnd(5, 9), size: rnd(4, 7), color: 'rgba(251,146,60,0.9)', grav: 0, drag: 0, rot: rnd(0, 6), add: true });
  if (a === 'spark') fx({ k: 'glow', amb: 1, x, y, vx: rnd(-30, 30), vy: rnd(-30, 30), life: rnd(0.5, 1.2), size: rnd(5, 9), color: pick(['rgba(253,224,71,0.95)', 'rgba(125,211,252,0.95)']), grav: 0, drag: 0, rot: rnd(0, 6), add: true });
  if (a === 'smog') fx({ k: 'puff', amb: 1, x: -30, y: rnd(40, 680), vx: rnd(14, 30), vy: rnd(-4, 4), life: 16, size: rnd(26, 46), color: 'rgba(120,113,108,0.16)', grav: 0, drag: 0 });
}

function updateFoes(dt) {
  const G = B.g, rage = G.foeRageT > 0;
  const atkMul = (1 + 0.3 * B.lv) * (rage ? 1.5 : 1);
  for (const f of B.foes) {
    if (f.dead) continue;
    if (f.flash > 0) f.flash -= dt;
    if (f.act > 0) f.act -= dt;
    if (f.born > 0) f.born -= dt;
    const def = f.def, P = B.paths[f.pi];
    /* shortcut: travelling through the tunnel */
    if (f.tunnel) {
      const T = f.tunnel; T.t += dt;
      if (T.t >= T.dur) { f.pi = T.pi; f.d = T.d; f.tunnel = null; f.born = 0.25; placeFoe(f); puff(f.x, f.y, 8, 'rgba(146,104,70,0.9)', 12); Audio2.sfx('pop'); }
      else { const p = T.t / T.dur; f.x = lerp(T.x0, T.x1, p); f.y = lerp(T.y0, T.y1, p); if (Math.random() < dt * 10) puff(f.x, f.y, 1, 'rgba(146,104,70,0.6)', 8); }
      continue;
    }
    /* shrew (and Queen Quake) underground */
    if (f.under === 1) {
      const st = f.speed * 1.5 * dt; f.d += st; f.underLeft -= st;
      if (Math.random() < dt * 14) puff(f.x + rnd(-8, 8), f.y, 1, 'rgba(146,104,70,0.7)', 9);
      if (f.d >= P.len) { leak(f); continue; }
      placeFoe(f);
      if (f.underLeft <= 0) { f.under = 2; f.born = 0.25; puff(f.x, f.y, 10, 'rgba(146,104,70,0.9)', 14); burst(f.x, f.y, 6, { k: 'chunk', colors: ['#92400e', '#78350f'], min: 80, max: 180, grav: 600, up: 120 }); Audio2.sfx('pop'); }
      continue;
    }
    let sp = f.speed;
    if (f.auraT > 0) { f.auraT -= dt; sp *= f.auraMul; }
    if (f.hasteT > 0) { f.hasteT -= dt; sp *= f.hasteF; }
    if (G.foeHasteT > 0) sp *= G.foeHasteF;
    if (rage) sp *= 1.25;
    if (def.rage) sp *= 1 + (1 - f.hp / f.max) * 0.9;
    if (f.enraged) sp *= 1.3;
    if (f.slowT > 0) { f.slowT -= dt; sp *= f.slowF; } else f.slowF = 1;
    if (f.freezeT > 0) { f.freezeT -= dt; sp = 0; }
    if (f.stunT > 0) { f.stunT -= dt; sp = 0; }
    if (f.sleepT > 0) { f.sleepT -= dt; sp = 0; if (Math.random() < dt * 2.5) fx({ k: 'zzz', x: f.x + 10, y: f.y - foeH(f), vx: 18, vy: -30, life: 1.2, size: rnd(14, 20), grav: 0, drag: 0 }); }
    else f.vuln = false;
    if (B.freezeT > 0) sp = 0;
    const frozen = sp === 0 && !f.blocked;
    const still = f.stunT > 0 || f.sleepT > 0 || f.freezeT > 0 || B.freezeT > 0;
    if (f.bdash > 0 && !still) { f.bdash -= dt; sp *= f.bdashF; if (Math.random() < dt * 24) fx({ k: 'spark', x: f.x, y: f.y - rnd(8, foeH(f) * 0.7), vx: -f.face * 220, vy: rnd(-30, 30), life: 0.25, size: 4, color: '#fde047', grav: 0, drag: 0, add: true }); }
    if (f.type === 'shellda' && f.shell > 0) sp *= 1.9;
    if (f.shield && f.shieldBreakAt && B.t >= f.shieldBreakAt) breakShield(f, false);
    if (f.burnT > 0) { f.burnT -= dt; hurt(f, f.burnDps * dt, 'magic', { dot: true }); if (f.dead) continue; if (Math.random() < dt * 6) fx({ k: 'dot', x: f.x + rnd(-10, 10), y: f.y - rnd(5, 30), vx: 0, vy: -40, life: 0.5, size: 3, color: '#fb923c', grav: 0, drag: 0, add: true }); }
    if (f.poisonT > 0) { f.poisonT -= dt; hurt(f, f.poisonDps * dt, 'magic', { dot: true }); if (f.dead) continue; if (Math.random() < dt * 5) fx({ k: 'dot', x: f.x + rnd(-10, 10), y: f.y - rnd(5, 30), vx: 0, vy: -30, life: 0.5, size: 3, color: '#a3e635', grav: 0, drag: 0 }); }
    if (def.regen && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * def.regen * dt);
    if (f.rechargeT > 0) { f.rechargeT -= dt; if (f.rechargeT <= 0) { f.shieldHits = def.hits; f.recharged = true; ring(f.x, f.y - 20, 40, '#86efac', 0.4, 4); floatText(f.x, f.y - foeH(f) - 8, 'Recharged!', { size: 15, color: '#86efac' }); Audio2.sfx('shield'); } }
    /* timed tricks */
    if (!still) {
      if (def.phase) { f.phaseT -= dt; if (f.phaseT <= 0) { f.phased = !f.phased; f.phaseT = f.phased ? def.phase.dur : def.phase.cd; puff(f.x, f.y - 24, 6, 'rgba(148,163,184,0.7)', 12); } }
      if (def.dash) { if (f.dashing > 0) { f.dashing -= dt; sp *= def.dash.mul; if (Math.random() < dt * 20) fx({ k: 'spark', x: f.x, y: f.y - 16, vx: -f.face * 200, vy: rnd(-30, 30), life: 0.25, size: 4, color: '#fde047', grav: 0, drag: 0, add: true }); } else if (!f.blocked) { f.dashT -= dt; if (f.dashT <= 0) { f.dashT = def.dash.cd; f.dashing = def.dash.dur; Audio2.sfx('dash'); } } }
      if (def.curl) { if (f.curled > 0) { f.curled -= dt; sp *= 1.5; } else { f.curlT -= dt; if (f.curlT <= 0) { f.curlT = def.curl.cd; f.curled = def.curl.dur; } } }
      if (def.blink) { f.blinkT -= dt; if (f.blinkT <= 0) { f.blinkT = def.blink.cd; unblock(f); burst(f.x, f.y - 20, 8, { k: 'chunk', colors: ['#22d3ee', '#f0abfc', '#fff'], min: 60, max: 160, grav: 0 }); f.d += def.blink.dist; placeFoe(f); burst(f.x, f.y - 20, 8, { k: 'chunk', colors: ['#22d3ee', '#f0abfc', '#fff'], min: 60, max: 160, grav: 0 }); Audio2.sfx('blink'); } }
      if (def.aura) { f.auraTick -= dt; if (f.auraTick <= 0) { f.auraTick = 0.3; for (const o of B.foes) if (!o.dead && o !== f && !o.def.aura && dist(o.x, o.y, f.x, f.y) < def.aura.r) { o.auraT = 0.5; o.auraMul = def.aura.mul; } } if (Math.random() < dt * 1.2) fx({ k: 'note', x: f.x + rnd(-14, 14), y: f.y - foeH(f), vx: rnd(-20, 20), vy: -40, life: 0.9, size: 16, color: '#fca5a5', grav: 0, drag: 0 }); }
      if (def.heal) {
        f.healT -= dt;
        if (f.healT <= 0) {
          f.healT = def.heal.cd; let any = false;
          for (const o of B.foes) if (!o.dead && o !== f && o.hp < o.max && dist(o.x, o.y, f.x, f.y) < def.heal.r) { o.hp = Math.min(o.max, o.hp + def.heal.amt * hpNow()); any = true; for (let i = 0; i < 3; i++) fx({ k: 'plus', x: o.x + rnd(-12, 12), y: o.y - rnd(10, 40), vx: 0, vy: -40, life: 0.7, size: 9, grav: 0, drag: 0 }); }
          if (any) { f.act = 0.45; ring(f.x, f.y - 20, def.heal.r, 'rgba(134,239,172,0.8)', 0.5, 3); Audio2.sfx('heal'); }
        }
      }
    }
    if (f.blocked && noBlock(f)) unblock(f);
    if (f.blocked && (f.blocked.dead || f.blocked.tgt !== f)) f.blocked = null;
    if (f.blocked) {
      sp = 0;
      f.atkCd -= dt;
      if (f.atkCd <= 0 && !still) { f.atkCd = 1; hitUnit(f.blocked, def.atk * atkMul); f.lunge = 0.15; f.act = 0.32; if (f.blocked && f.blocked.dead) f.blocked = null; }
    }
    if (f.born > 0) sp *= 0.3;
    f.moving = sp > 0;
    const d0 = f.d;
    if (f.blown) { const b = f.blown; b.t = Math.min(1, b.t + dt / 0.9); f.d = lerp(b.from, b.to, 1 - (1 - b.t) ** 3); f.face = -1; if (b.t >= 1) f.blown = null; else if (Math.random() < dt * 14) fx({ k: 'dot', x: f.x + rnd(-14, 14), y: f.y - rnd(4, 40), vx: -220, vy: rnd(-20, 20), life: 0.35, size: 3, color: '#e0f2fe', grav: 0, drag: 0 }); }
    else f.d += sp * dt;
    if (f.d >= P.len) { leak(f); continue; }
    placeFoe(f);
    if (B.covers.length) { const was = f.cov; f.cov = f.fly ? null : coverAt(f.x, f.y - 14); if (f.cov && !was) { unblock(f); UI.onEvent('cover', { f }); } }
    if (f.blocked) f.face = f.blocked.x > f.x ? 1 : -1;
    if (f.lunge > 0) f.lunge -= dt;
    /* shortcut entrance: about one foe in three dives in */
    if (B.sc && !f.big && !f.fly && !f.scDone && B.scT > 1.2) {
      for (const T of B.sc) for (const e of T.ent) {
        if (e.pi !== f.pi || d0 >= e.d || f.d < e.d) continue;
        f.scDone = true;
        if (++T.n % 3 === 2) {
          const ex = T.ex.find(x => x.pi === f.pi && x.d > e.d) || T.ex[0];
          const len = dist(T.a.x, T.a.y, T.b.x, T.b.y);
          unblock(f);
          f.tunnel = { x0: T.a.x, y0: T.a.y, x1: T.b.x, y1: T.b.y, t: 0, dur: len / (f.speed * 1.25), pi: ex.pi, d: ex.d };
          puff(f.x, f.y, 8, 'rgba(146,104,70,0.9)', 12); Audio2.sfx('dig');
          UI.onEvent('dive', { T });
        }
      }
    }
    if (f.big) {
      if (f.boss && !f.shield && f.shieldAt.length && f.hp < f.max * f.shieldAt[0]) {
        f.shieldAt.shift(); f.shield = true; f.shieldBreakAt = B.t + 14; Audio2.sfx('shield');
        floatText(f.x, f.y - foeH(f) - 20, 'Word Shield!', { size: 26, color: '#a5f3fc', life: 1.3 });
        UI.bossShield(f);
      }
      bossAI(f, dt, still);
    }
  }
}

/* boss helpers */
function minions(f, type, n, gap = 24) { for (let i = 0; i < n; i++) { const m = spawnFoe(type, f.pi, Math.max(0, f.d - 26 - i * gap), { tier: f.tier }); m.born = 0.4; } }
function shout(f, txt, col = '#fff', size = 22) { f.act = 0.7; floatText(f.x, f.y - foeH(f) - 12, txt, { size, color: col, life: 1.1 }); }
function nearestCats(f, n) { return B.cats.filter(c => !disabled(c) && !(c.immuneT > 0)).sort((a, b) => dist(a.x, a.y, f.x, f.y) - dist(b.x, b.y, f.x, f.y)).slice(0, n); }
function foeShot(f, c, kind, cb) { B.shots.push({ k: 'lob', kind, sx: f.x, sy: f.y - foeH(f) * 0.7, cat: c, t: 0, dur: 0.8, cb }); }

/* a boss that is rolling, spinning or swooping can't be held by kittens */
const noBlock = f => f.bdash > 0 || (f.type === 'shellda' && f.shell > 0);
function bossDash(f, dur, mul) { unblock(f); f.bdash = dur; f.bdashF = mul; Audio2.sfx('dash'); }
/* kittens and the hero near a boss: knocked out of the fight for a moment, and hurt by a share of their health */
function bashUnits(f, r, stun, frac = 0, fresh) {
  let n = 0;
  for (const u of [...B.kittens, B.hero]) {
    if (!u || u.dead || u.jump || (fresh && u.stun > 0) || dist(u.x, u.y, f.x, f.y) > r) continue;
    n++; if (u.tgt && u.tgt.blocked === u) u.tgt.blocked = null; u.tgt = null;
    if (frac) hitUnit(u, u.max * frac);
    if (!u.dead && stun) { u.stun = Math.max(u.stun || 0, stun); floatText(u.x, u.y - 50, 'Stunned!', { size: 14, color: '#fde68a' }); }
  }
  return n;
}
const dizzyCat = (c, txt = 'Dizzy!') => { if (debuff(c, 'dizzy')) floatText(c.x, c.y - 110, txt, { size: 18, color: '#fde68a' }); };

function bossAI(f, dt, still) {
  if (still) return;
  const h = foeH(f), T = f.tier;
  /* every boss turns angry when its health runs low: faster feet, faster tricks */
  if (f.boss && f.def.boss && !f.enraged && f.hp < f.max * 0.35) {
    f.enraged = true; shout(f, 'ENRAGED!', '#fca5a5', 34); B.shake = Math.max(B.shake, 9); Audio2.sfx('boss');
    ring(f.x, f.y - h / 2, 160, '#ef4444', 0.6, 9); burst(f.x, f.y - h / 2, 18, { colors: ['#ef4444', '#fb923c', '#fde047'], min: 120, max: 300, add: true });
    UI.onEvent('enrage', { f });
  }
  const dk = dt * (f.enraged ? 1.4 : 1);
  switch (f.type) {
    case 'chub':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 8; shout(f, 'CHARGE!', '#fde68a', 24); Audio2.sfx('horn'); ring(f.x, f.y - 20, 200, '#fde68a', 0.6, 6);
        for (const o of B.foes) if (!o.dead && !o.big && dist(o.x, o.y, f.x, f.y) < 200) { o.hasteT = 3; o.hasteF = 1.5; }
        minions(f, 'mouse', 2 + (T >= 1 ? 1 : 0));
      }
      /* Helmet Bash: held up for a moment, he knocks the blockers flat and runs on */
      if (f.blocked) {
        f.blockT += dt;
        if (f.blockT >= 1.5) { f.blockT = 0; shout(f, 'HELMET BASH!', '#fde68a', 24); Audio2.sfx('bonk'); B.shake = Math.max(B.shake, 5); ring(f.x, f.y - 10, 90, '#fde68a', 0.4, 6); bashUnits(f, 90, 2.5, 0.25); bossDash(f, 1.2, 2.2); }
      } else f.blockT = 0;
      break;
    case 'bigcheese':
      if (!f.cracked && f.hp < f.max * 0.5) {
        f.cracked = true; f.speed *= 1.5; minions(f, 'mouse', 5, 18);
        burst(f.x + 20, f.y - h * 0.4, 22, { k: 'chunk', colors: ['#fcd34d', '#fbbf24', '#f59e0b'], min: 120, max: 300, s0: 6, s1: 12, grav: 600 });
        shout(f, 'CRACK!', '#fde047', 36); B.shake = 7; Audio2.sfx('boom');
      }
      /* Cheese Roll: rolls down the road, flattening kittens */
      f.td -= dk;
      if (f.td <= 0 && f.bdash <= 0) { f.td = 12; shout(f, 'CHEESE ROLL!', '#fde047', 28); Audio2.sfx('whoosh'); bossDash(f, 2, 2.2); }
      if (f.bdash > 0 && bashUnits(f, 60, 2, 0.4, true)) { Audio2.sfx('bonk'); B.shake = Math.max(B.shake, 4); }
      break;
    case 'puddle':
      /* Splash: the nearest cats get soaked and attack at half speed */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 11; const L = nearestCats(f, T >= 3 ? 3 : 2).filter(c => !(c.slowT > 0) && c.type !== 'bell' && c.type !== 'guard');
        if (L.length) {
          shout(f, 'SPLASH!', '#7dd3fc', 28); Audio2.sfx('bubble'); ring(f.x, f.y - 10, 220, '#7dd3fc', 0.6, 8);
          L.forEach(c => { c.slowT = DEBUFF; c.slowF = 0.5; burst(c.x, c.y - 40, 10, { colors: ['#7dd3fc', '#bae6fd', '#fff'], min: 60, max: 180 }); floatText(c.x, c.y - 110, 'Soaked!', { size: 16, color: '#bae6fd' }); });
        }
      }
      break;
    case 'shellda':
      /* Shell Spin: inside her shell she spins down the road, and kittens can't hold her */
      if (f.shell > 0) {
        f.shell -= dt;
        if (bashUnits(f, 55, 1.5, 0.25, true)) Audio2.sfx('bonk');
        if (f.shell <= 0) shout(f, 'Shell down!', '#bae6fd', 18);
      } else { f.ta -= dk; if (f.ta <= 0) { f.ta = 9; f.shell = 3.5; unblock(f); shout(f, 'SHELL SPIN!', '#a5f3fc', 26); Audio2.sfx('shield'); Audio2.sfx('dash'); ring(f.x, f.y - h / 2, 90, '#67e8f9', 0.5, 6); } }
      break;
    case 'caw':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 14; const ok = someCats(T >= 2 ? 2 : 1);
        ok.forEach(c => {
          debuff(c, 'dizzy');
          for (let i = 0; i < 12; i++) fx({ k: 'leaf', x: lerp(f.x, c.x, i / 12), y: lerp(f.y - 60, c.y - 40, i / 12), vx: rnd(-40, 40), vy: rnd(-40, 40), life: 0.9, size: 6, color: '#1f2937', grav: 80, drag: 1, rot: rnd(0, 6), vr: 6 });
          floatText(c.x, c.y - 110, 'Dizzy!', { size: 20, color: '#fde68a' });
        });
        if (ok.length) { Audio2.sfx('flap'); Audio2.sfx('bonk'); }
      }
      f.tb -= dk;
      if (f.tb <= 0) { f.tb = 12; minions(f, 'crow', 3, 35); shout(f, 'Caw! Caw!'); }
      /* Swoop: a sudden dive far down the road */
      f.td -= dk;
      if (f.td <= 0) { f.td = 13; shout(f, 'SWOOP!', '#e5e7eb', 28); Audio2.sfx('flap'); bossDash(f, 1.5, 2.6); bashUnits(f, 130, 2.5); }
      break;
    case 'dusty':
      if (Math.random() < dt * 10) fx({ k: 'puff', x: f.x + rnd(-110, 110), y: f.y - 40 + rnd(-60, 60), vx: rnd(-10, 10), vy: -10, life: 1.4, size: rnd(10, 18), color: 'rgba(216,180,254,0.35)', grav: 0, drag: 0 });
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 3; let any = false;
        for (const o of B.foes) if (!o.dead && o !== f && o.hp < o.max && dist(o.x, o.y, f.x, f.y) < 160) { o.hp = Math.min(o.max, o.hp + 30 * hpNow()); any = true; fx({ k: 'plus', x: o.x, y: o.y - 30, vx: 0, vy: -40, life: 0.7, size: 10, grav: 0, drag: 0 }); }
        if (any) { ring(f.x, f.y - 40, 160, 'rgba(216,180,254,0.9)', 0.6, 4); Audio2.sfx('heal'); }
      }
      /* Sleep Dust: the nearest cats nod off */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 15; const L = nearestCats(f, T >= 4 ? 3 : 2);
        if (L.length) {
          shout(f, 'SLEEP DUST!', '#e9d5ff', 26); Audio2.sfx('curse'); ring(f.x, f.y - 40, 220, 'rgba(216,180,254,0.9)', 0.7, 8);
          L.forEach(c => { if (debuff(c, 'sleep')) { puff(c.x, c.y - 50, 8, 'rgba(216,180,254,0.8)', 14); floatText(c.x, c.y - 110, 'Asleep!', { size: 18, color: '#e9d5ff' }); } });
        }
      }
      break;
    case 'king':
      f.ta -= dk;
      if (f.ta <= 0) { f.ta = 9; minions(f, 'mouse', 4, 22); shout(f, 'Minions!'); Audio2.sfx('boss'); }
      f.tb -= dk;
      if (f.tb <= 0) {
        f.tb = 11; f.stomp = 0.35; B.shake = 10; Audio2.sfx('stomp');
        ring(f.x, f.y, 170, '#fde68a', 0.6, 10); puff(f.x, f.y, 14, 'rgba(214,190,150,0.9)', 18);
        bashUnits(f, 170, 2.5, 0.2);
        nearestCats(f, 2).filter(c => dist(c.x, c.y, f.x, f.y) < 280).forEach(c => dizzyCat(c));
      }
      if (f.stomp > 0) f.stomp -= dt;
      /* Royal Decree: at half health the whole army runs */
      if (!f.decree && f.hp < f.max * 0.5) { f.decree = true; B.g.foeHasteT = 8; B.g.foeHasteF = 1.4; minions(f, 'beetle', 2, 30); shout(f, 'ROYAL DECREE!', '#fde047', 30); Audio2.sfx('horn'); B.shake = Math.max(B.shake, 8); }
      break;
    /* ---- Energy ---- */
    case 'dynamo':
    case 'blackout': {
      const boss = f.type === 'blackout';
      if (f.charge > 0) {
        f.charge -= dt;
        if (Math.random() < dt * 30) fx({ k: 'spark', x: f.x + rnd(-40, 40), y: f.y - rnd(10, h), vx: rnd(-80, 80), vy: rnd(-80, 80), life: 0.25, size: 4, color: '#fde047', grav: 0, drag: 0, add: true });
        if (f.charge <= 0) {
          const L = nearestCats(f, boss ? (T >= 4 ? 3 : T >= 2 ? 2 : 1) : T >= 2 ? 2 : 1);
          L.forEach(c => { debuff(c, 'freeze', DEBUFF, 'zap'); B.bolts.push({ pts: jagged(f.x, f.y - h * 0.6, c.x, c.y - 40, 9, 20), t: 0, life: 0.3, w: 1.4 }); floatText(c.x, c.y - 110, 'Zapped!', { size: 18, color: '#fde047' }); });
          shout(f, 'ZAP!', '#fde047', 30); Audio2.sfx('zap'); Audio2.sfx('thunder'); B.flash = Math.max(B.flash, 0.2);
          if (!boss) bossDash(f, 1.5, 2.2);      // Wheel Spin: the hamster sprints off after every zap
        }
      } else { f.ta -= dk; if (f.ta <= 0) { f.ta = boss ? 18 : 14; f.charge = 1.1; shout(f, 'Charging…', '#fef08a', 18); Audio2.sfx('shield'); } }
      if (boss) {
        f.tb -= dk; if (f.tb <= 0) { f.tb = 11; minions(f, 'sparkrat', 3, 30); shout(f, 'Sparks, go!'); }
        f.tc -= dk; if (f.tc <= 0) { f.tc = 20; goDark(DEBUFF, 0.7, false); shout(f, 'LIGHTS OUT!', '#c4b5fd', 28); Audio2.sfx('curse'); }
        /* Power Cut: your skills take longer to come back */
        f.td -= dk;
        if (f.td <= 0) {
          f.td = 22; for (const id in B.skills) { const s = B.skills[id]; s.cd = Math.min(s.max, s.cd + 6); }
          shout(f, 'POWER CUT!', '#fca5a5', 28); Audio2.sfx('curse'); B.flash = Math.max(B.flash, 0.15);
          floatText(640, 610, 'Skills +6 s', { size: 26, color: '#fca5a5', life: 1.6 });
        }
      }
      break;
    }
    /* ---- Environment ---- */
    case 'trashtitan':
      if (f.drops > 0 && f.hp < f.max * [0, 0.25, 0.5, 0.75][f.drops]) {
        f.drops--; minions(f, 'litterbug', 2, 30); shout(f, 'CLATTER!', '#d6d3d1', 24); Audio2.sfx('clank');
        burst(f.x, f.y - h * 0.5, 16, { k: 'chunk', colors: ['#a8a29e', '#78716c', '#fbbf24'], min: 120, max: 280, grav: 600 });
      }
      /* Trash Toss: a flying bin makes one cat dizzy */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 12; const c = someCats(1)[0];
        if (c) { shout(f, 'Trash toss!', '#d6d3d1'); Audio2.sfx('lob'); foeShot(f, c, 'trash', () => { dizzyCat(c); burst(c.x, c.y - 40, 12, { k: 'chunk', colors: ['#a8a29e', '#78716c', '#fbbf24'], min: 80, max: 220, grav: 600 }); Audio2.sfx('clank'); }); }
      }
      break;
    case 'smogsworth':
      if (Math.random() < dt * 12) fx({ k: 'puff', x: f.x + rnd(-170, 170), y: f.y - 40 + rnd(-110, 110), vx: rnd(-10, 10), vy: -8, life: 1.6, size: rnd(14, 26), color: 'rgba(87,83,78,0.3)', grav: 0, drag: 0 });
      f.ta -= dk; if (f.ta <= 0) { f.ta = 10; minions(f, 'smogpuff', 2, 34); shout(f, 'Cough, cough!'); }
      f.tb -= dk; if (f.tb <= 0) { f.tb = 20; goDark(DEBUFF, T >= 3 ? 0.65 : 0.8, true); shout(f, 'SMOG BURST!', '#d6d3d1', 26); Audio2.sfx('curse'); }
      /* Toxic Cough: kittens and the hero near him choke */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 13; shout(f, 'TOXIC COUGH!', '#bef264', 26); Audio2.sfx('curse'); ring(f.x, f.y - 10, 150, '#a3e635', 0.6, 8);
        for (let i = 0; i < 14; i++) fx({ k: 'puff', x: f.x + rnd(-120, 120), y: f.y - 30 + rnd(-70, 50), vx: rnd(-20, 20), vy: -14, life: 1.2, size: rnd(12, 22), color: 'rgba(163,230,53,0.45)', grav: 0, drag: 0 });
        bashUnits(f, 150, 2.5, 0.3);
      }
      break;
    /* ---- Geography ---- */
    case 'rumbly':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 13; const L = someCats(T >= 2 ? 2 : 1);
        if (L.length) { shout(f, 'Lava bomb!', '#fdba74'); Audio2.sfx('lob'); }
        L.forEach(c => foeShot(f, c, 'lava', () => { debuff(c, 'freeze', DEBUFF, 'lava'); burst(c.x, c.y - 30, 16, { colors: ['#fb923c', '#ef4444', '#facc15'], min: 80, max: 240, add: true }); Audio2.sfx('boom'); floatText(c.x, c.y - 110, 'Stuck!', { size: 18, color: '#fdba74' }); }));
      }
      /* Rock Armour: at half health a stone coat soaks up the next hits */
      if (!f.armored && f.hp < f.max * 0.5) { f.armored = true; f.power = 6 + 3 * T; shout(f, 'ROCK ARMOUR!', '#e7e5e4', 26); Audio2.sfx('shield'); ring(f.x, f.y - h / 2, 80, '#d6d3d1', 0.5, 7); }
      break;
    case 'quake':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 16; f.stomp = 0.35; B.shake = 12; Audio2.sfx('stomp'); shout(f, 'QUAKE!', '#fde68a', 30);
        ring(f.x, f.y, 240, '#fde68a', 0.7, 10);
        nearestCats(f, 2 + (T >= 4 ? 1 : 0)).filter(c => dist(c.x, c.y, f.x, f.y) < 300 + 30 * T).forEach(c => dizzyCat(c));
        bashUnits(f, 220, 2.5, 0.2);
      }
      if (f.stomp > 0) f.stomp -= dt;
      f.tb -= dk; if (f.tb <= 0) { f.tb = 13; minions(f, 'shrew', 2, 30); shout(f, 'Dig, my shrews!'); }
      f.tc -= dk; if (f.tc <= 0 && f.under !== 1) { f.tc = 12; f.under = 1; f.underLeft = 150 + 10 * T; unblock(f); puff(f.x, f.y, 16, 'rgba(146,104,70,0.9)', 20); Audio2.sfx('dig'); floatText(f.x, f.y - 80, 'She dug under!', { size: 20, color: '#fde68a' }); }
      break;
    /* ---- Biology ---- */
    case 'baroness':
      f.ta -= dk; if (f.ta <= 0) { f.ta = 6; minions(f, 'pollenbee', 3, 22); shout(f, 'Bzzzz!', '#fde047'); Audio2.sfx('flap'); }
      /* Royal Sting: the nearest cat gets dizzy */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 12; const c = nearestCats(f, 1)[0];
        if (c) { shout(f, 'Royal sting!', '#fde047'); Audio2.sfx('thwip'); foeShot(f, c, 'sting', () => { dizzyCat(c, 'Stung!'); burst(c.x, c.y - 40, 8, { k: 'spark', colors: ['#fde047', '#fff'], add: true, min: 80, max: 200 }); Audio2.sfx('bonk'); }); }
      }
      break;
    case 'mutagen':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 9; shout(f, 'Grow, my pets!', '#d8b4fe'); Audio2.sfx('lob');
        B.foes.filter(o => !o.dead && !o.big && !o.grown).sort((a, b) => dist(a.x, a.y, f.x, f.y) - dist(b.x, b.y, f.x, f.y)).slice(0, 3 + (T >= 3 ? 1 : 0)).forEach(o => {
          o.grown = true; o.max *= 1.35; o.hp = Math.min(o.max, o.hp * 1.35 + o.max * 0.2); o.scale *= 1.25;
          ring(o.x, o.y - 20, 50, '#c084fc', 0.5, 5); burst(o.x, o.y - 30, 8, { colors: ['#c084fc', '#86efac', '#fff'], min: 60, max: 160 });
        });
      }
      /* Shrink Ray: shrunken cats hit half as hard */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 15; const L = shuffle(B.cats.filter(c => !(c.weakT > 0) && c.type !== 'bell' && c.type !== 'guard')).slice(0, T >= 4 ? 3 : 2);
        if (L.length) {
          shout(f, 'SHRINK RAY!', '#86efac', 28); Audio2.sfx('blink');
          L.forEach(c => { c.weakT = DEBUFF; B.bolts.push({ pts: jagged(f.x, f.y - h * 0.7, c.x, c.y - 40, 6, 8), t: 0, life: 0.35, w: 1.2, col: '134,239,172' }); puff(c.x, c.y - 40, 8, 'rgba(134,239,172,0.8)', 12); floatText(c.x, c.y - 110, 'Shrunk!', { size: 18, color: '#86efac' }); });
        }
      }
      if (!f.cracked && f.hp < f.max * 0.5) { f.cracked = true; f.speed *= 1.4; f.scale *= 1.15; minions(f, 'amoeba', 2, 36); shout(f, 'MUTATION!', '#86efac', 32); B.shake = 8; Audio2.sfx('boom'); burst(f.x, f.y - h / 2, 24, { colors: ['#86efac', '#c084fc', '#fff'], min: 120, max: 320 }); }
      break;
    /* ---- Technology ---- */
    case 'mecha':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 13; const c = someCats(1)[0];
        if (c) { shout(f, 'Rocket punch!', '#fca5a5'); Audio2.sfx('whoosh'); foeShot(f, c, 'punch', () => { debuff(c, 'freeze', DEBUFF, 'stars'); B.shake = Math.max(B.shake, 5); Audio2.sfx('boom'); burst(c.x, c.y - 40, 14, { k: 'star', colors: ['#fde047', '#fff'], min: 80, max: 240 }); floatText(c.x, c.y - 110, 'Bonk!', { size: 20, color: '#fde047' }); }); }
      }
      /* Repair Mode: once, when badly hurt, it welds itself back together (a stun pauses the repair) */
      if (!f.repaired && f.hp < f.max * 0.4) { f.repaired = true; f.repair = 4; shout(f, 'REPAIR MODE!', '#86efac', 26); Audio2.sfx('heal'); ring(f.x, f.y - h / 2, 70, '#86efac', 0.5, 6); }
      if (f.repair > 0) { f.repair -= dt; f.hp = Math.min(f.max, f.hp + f.max * 0.055 * dt); if (Math.random() < dt * 9) fx({ k: 'plus', x: f.x + rnd(-24, 24), y: f.y - rnd(10, h), vx: 0, vy: -40, life: 0.7, size: 10, grav: 0, drag: 0 }); }
      break;
    case 'cheddar':
      f.ta -= dk;
      if (f.ta <= 0) {
        f.ta = 16; const L = someCats(T >= 4 ? 2 : 1);
        L.forEach(c => { debuff(c, 'hack'); B.bolts.push({ pts: jagged(f.x, f.y - h * 0.7, c.x, c.y - 40, 9, 16), t: 0, life: 0.3, w: 1.2 }); floatText(c.x, c.y - 110, 'Hacked!', { size: 18, color: '#f0abfc' }); });
        if (L.length) { shout(f, 'HACKING…', '#f0abfc'); Audio2.sfx('blink'); }
      }
      f.tb -= dk; if (f.tb <= 0) { f.tb = 18; B.g.foeHasteT = 6; B.g.foeHasteF = 1.5; shout(f, 'OVERCLOCK!', '#fca5a5', 26); Audio2.sfx('curse'); minions(f, 'robobare', 3, 24); }
      if (f.shell > 0) f.shell -= dt; else { f.tc -= dk; if (f.tc <= 0) { f.tc = 12; f.shell = T >= 3 ? 3 : 2; shout(f, 'Firewall!', '#a5f3fc', 24); Audio2.sfx('shield'); } }
      /* Laser: burns kittens and the hero in reach, or singes the nearest cat */
      f.td -= dk;
      if (f.td <= 0) {
        f.td = 16; shout(f, 'LASER!', '#fca5a5', 28); Audio2.sfx('zap'); B.flash = Math.max(B.flash, 0.12);
        const beam = (x, y) => B.bolts.push({ pts: jagged(f.x, f.y - h * 0.7, x, y, 3, 3), t: 0, life: 0.4, w: 1.3, col: '248,113,113' });
        for (const u of [...B.kittens, B.hero]) if (u && !u.dead && dist(u.x, u.y, f.x, f.y) < 220) beam(u.x, u.y - 20);
        if (!bashUnits(f, 220, 1.5, 0.5)) { const c = nearestCats(f, 1)[0]; if (c) { beam(c.x, c.y - 40); c.slowT = DEBUFF; c.slowF = 0.5; floatText(c.x, c.y - 110, 'Singed!', { size: 18, color: '#fca5a5' }); } }
      }
      break;
  }
}
function breakShield(f, right) {
  if (!f.shield) return;
  f.shield = false; f.shieldBreakAt = 0;
  Audio2.sfx('shatter'); B.shake = 6;
  burst(f.x, f.y - foeH(f) / 2, 30, { k: 'chunk', colors: ['#a5f3fc', '#e0f2fe', '#67e8f9'], min: 150, max: 380, s0: 5, s1: 10, grav: 500 });
  if (right) { f.stunT = 2.5; hurt(f, f.max * 0.06, 'magic', { crit: true }); floatText(f.x, f.y - foeH(f) - 40, 'SHATTERED!', { size: 32, color: '#fde047', life: 1.3 }); }
}

/* ---------- cats & units ---------- */
/* A cat hits what is inside the oval drawn around its feet (the range ring): AIM_X * range wide, AIM_Y * range tall. */
const AIM_X = 1.15, AIM_Y = 0.86;
function inAim(c, f, r) { const dx = (f.x - c.x) / (r * AIM_X), dy = (f.y - c.y) / (r * AIM_Y); return dx * dx + dy * dy <= 1; }   // flyers count by their shadow on the ground
function catTargets(c, r, air) {
  const out = [];
  for (const f of B.foes) if (!f.dead && (air || !f.fly) && f.born <= 0.2 && f.under !== 1 && !f.tunnel && !f.cov && inAim(c, f, r)) out.push(f);
  out.sort((a, b) => (b.d / B.paths[b.pi].len) - (a.d / B.paths[a.pi].len));
  return out;
}
/* range a spot needs so its oval reaches 30 range-units past the nearest road's middle */
function reachFloor(paths, x, y) {
  let m = Infinity;
  for (const P of paths) for (const sg of P.segs) for (let t = 0; t <= sg.l; t += 6) {
    const px = sg.ax + sg.dx * t, py = sg.ay + sg.dy * t, e = Math.hypot((px - x) / AIM_X, (py - y) / AIM_Y); if (e < m) m = e;
  }
  return Math.round(m + 30);
}
function targetsIn(x, y, r, air) {
  const out = [];
  for (const f of B.foes) if (!f.dead && (air || !f.fly) && f.born <= 0.2 && f.under !== 1 && !f.tunnel && !f.cov && dist(x, y, f.x, f.y - (f.fly ? 30 : 0)) <= r) out.push(f);
  out.sort((a, b) => (b.d / B.paths[b.pi].len) - (a.d / B.paths[a.pi].len));
  return out;
}
const weak = f => f.stunT > 0 || f.slowT > 0 || f.freezeT > 0 || f.sleepT > 0;

function updateCats(dt) {
  B.linkT -= dt; if (B.linkT <= 0) { B.linkT = 0.4; updateLinks(); }
  const active = B.state === 'wave' && (B.spawning || B.foes.length > 0);
  for (const c of B.cats) {
    if (c.dropT < 0.4) c.dropT += dt;
    if (c.sq > 0) c.sq -= dt;
    if (c.act > 0) c.act -= dt;
    if (c.flash > 0) c.flash -= dt * 2;
    if (c.slowT > 0) c.slowT -= dt;
    if (c.weakT > 0) c.weakT -= dt;
    if (c.flame > 0) c.flame -= dt;
    c.beam = null;
    if (c.immuneT > 0) c.immuneT -= dt;
    if (disabled(c)) {
      if (c.frozenT > 0) c.frozenT -= dt;
      else if (c.sleepT > 0) { c.sleepT -= dt; if (Math.random() < dt * 2) fx({ k: 'zzz', x: c.x + 14, y: c.y - 90, vx: 18, vy: -30, life: 1.2, size: rnd(16, 22), grav: 0, drag: 0 }); }
      else if (c.hackT > 0) c.hackT -= dt;
      else c.dizzy -= dt;
      if (!disabled(c)) { c.immuneT = SHAKE_OFF; c.flash = 0.6; burst(c.x, c.y - 40, 8, { colors: ['#e0f2fe', '#fff'], min: 60, max: 160 }); floatText(c.x, c.y - 110, 'Shook it off!', { size: 15, color: '#bbf7d0' }); }
      continue;
    }
    const D = CATS[c.type];
    if (c.type === 'guard') {
      for (const k of B.kittens) if (k.owner === c && k.dead) { k.rt -= dt; if (k.rt <= 0) { k.dead = false; k.hp = k.max; k.x = c.x; k.y = c.y; puff(c.x, c.y, 5); } }
      if (c.mastery === 'ninja') {
        c.starT -= dt;
        if (c.starT <= 0) { const rl = rallyOf(c), t = targetsIn(rl.x, rl.y, 140, true)[0]; if (t) { c.starT = 1.1; B.shots.push({ k: 'star', x: c.x, y: c.y - 50, tgt: t, dmg: guardStats(c).dmg * 1.3, sp: 600, rot: 0, type: 'phys', ts: true, rk: 3, src: c, lx: t.x, ly: t.y }); Audio2.sfx('thwip'); } }
      }
      continue;
    }
    const st = catStats(c), rk = c.rank;
    if (c.type === 'bell') {
      c.ringT -= dt * (1 + rk * 0.15);
      if (c.ringT <= 0) {
        c.ringT = 1.6; c.sq = 0.15; c.act = 0.45; if (active && Math.random() < 0.3) Audio2.sfx('ding');
        for (const o of c.links) fx({ k: 'note', x: lerp(c.x, o.x, 0.15), y: c.y - 70, vx: (o.x - c.x) * 0.9, vy: (o.y - c.y) * 0.9 - 20, life: 0.95, size: 15 + rk * 2, color: c.mastery === 'drum' ? '#fca5a5' : '#fde047', text: pick(['♪', '♫']), grav: 0, drag: 0 });
      }
      continue;
    }
    if (D.income && active) {
      c.incT -= dt;
      if (c.incT <= 0) {
        c.incT = D.incomeT; let n = D.income[rk] * (hasSp('fortune') ? 1.4 : 1); c.sq = 0.2; c.act = 0.5;
        if (c.mastery === 'jackpot' && Math.random() < 0.14) { n *= 5; floatText(c.x, c.y - 130, 'JACKPOT!', { size: 24, color: '#fde047', life: 1.1 }); burst(c.x, c.y - 60, 24, { k: 'star', colors: ['#fde047', '#fff'], min: 100, max: 300 }); Audio2.sfx('bigcoin'); }
        else Audio2.sfx('cash');
        addCoins(n, c.x, c.y - 90);
      }
    }
    c.cd -= dt * st.speedMul;
    const T = catTargets(c, st.range, D.air);
    if (T.length) c.face = T[0].x >= c.x ? 1 : -1;
    /* mastery powers on their own timers */
    if (T.length && (c.mastery === 'storm' || c.mastery === 'stormcaller' || c.mastery === 'blizzard' || c.mastery === 'orbital' || c.mastery === 'phoenix')) {
      c.stormT -= dt * st.speedMul;
      if (c.stormT <= 0) {
        const t = T[0];
        if (c.mastery === 'storm') { c.stormT = 4; for (let i = 0; i < 8; i++) { const a = rnd(0, 6.28), rr = rnd(0, 70); B.shots.push({ k: 'drop', x: t.x + Math.cos(a) * rr, y: t.y + Math.sin(a) * rr * 0.6, t: -i * 0.07, dur: 0.45, dmg: st.dmg * 0.8, src: c }); } Audio2.sfx('whoosh'); }
        if (c.mastery === 'stormcaller') {
          c.stormT = 6;
          B.bolts.push({ pts: jagged(t.x + rnd(-30, 30), t.y - 520, t.x, t.y - 10, 14, 26), t: 0, life: 0.35, w: 2.2 });
          for (const f of targetsIn(t.x, t.y, 95, true)) { hurt(f, st.dmg * 4, 'magic', { src: c, aoe: true }); stunFoe(f, 1); }
          ring(t.x, t.y, 95, '#bfdbfe', 0.5, 8); burst(t.x, t.y - 10, 20, { k: 'spark', colors: ['#fff', '#93c5fd'], add: true, min: 150, max: 380 });
          B.shake = Math.max(B.shake, 4); B.flash = Math.max(B.flash, 0.18); Audio2.sfx('thunder');
        }
        if (c.mastery === 'blizzard') { c.stormT = 7; for (const f of T) { hurt(f, st.dmg * 2, 'magic', { src: c, aoe: true }); freezeFoe(f, 1.6); } ring(c.x, c.y, st.range, '#bae6fd', 0.7, 10); burst(c.x, c.y - 40, 30, { colors: ['#e0f2fe', '#7dd3fc', '#fff'], min: 150, max: 420, grav: 60 }); Audio2.sfx('freeze'); floatText(c.x, c.y - 130, 'Blizzard!', { size: 22, color: '#bae6fd' }); }
        if (c.mastery === 'orbital') {
          c.stormT = 9; const s = T.slice().sort((a, b) => b.hp - a.hp)[0];
          B.bolts.push({ pts: [[s.x, s.y - 700], [s.x, s.y - 10]], t: 0, life: 0.45, w: 3.2, col: '34,211,238' });
          for (const f of targetsIn(s.x, s.y, 70, true)) hurt(f, st.dmg * (f === s ? 30 : 12), 'magic', { src: c, aoe: f !== s, crit: f === s });
          ring(s.x, s.y, 80, '#67e8f9', 0.5, 9); B.shake = Math.max(B.shake, 5); Audio2.sfx('boom'); floatText(c.x, c.y - 130, 'Orbital Strike!', { size: 20, color: '#67e8f9' });
        }
        if (c.mastery === 'phoenix') { c.stormT = 10; const n = nearestOnPath(B.paths[t.pi], c.x, c.y); B.shots.push({ k: 'firewave', pi: t.pi, d: Math.min(B.paths[t.pi].len - 5, n.d + 60), left: 460, dmg: st.dmg * 7, src: c, seen: new Set() }); Audio2.sfx('whoosh'); floatText(c.x, c.y - 130, 'Phoenix Wave!', { size: 20, color: '#fdba74' }); }
      }
    }
    /* Astro Cat: one long laser that heats up */
    if (c.type === 'astro') {
      let t = c.lock && !c.lock.dead && T.includes(c.lock) ? c.lock : null;
      if (!t) { t = T.slice().sort((a, b) => b.max - a.max)[0] || null; c.lock = t; c.lockT = 0; }
      if (!t) continue;
      c.lockT += dt * st.speedMul; c.beam = t; c.face = t.x >= c.x ? 1 : -1; c.act = 0.15;
      if (c.cd <= 0) {
        c.cd = st.rate; const cap = rk >= 2 ? 6 : D.ramp, m = 1 + cap * Math.min(1, c.lockT / 4);
        c.heat = Math.min(1, c.lockT / 4);
        hurt(t, st.dmg * m, 'magic', { src: c, quiet: Math.random() < 0.7, critChance: st.crit });
        if (c.mastery === 'prism') T.filter(f => f !== t).slice(0, 2).forEach(f => hurt(f, st.dmg * m * 0.5, 'magic', { src: c, quiet: true }));
        Audio2.sfx('laser');
      }
      continue;
    }
    /* Ember Dragon Cat: a cone of fire */
    if (c.type === 'dragon') {
      if (!T.length) continue;
      const t = T[0], ax = c.x + 20 * c.face, ay = c.y - 60;
      c.aim = Math.atan2(t.y - 20 - ay, t.x - ax); c.flame = 0.18; c.act = 0.2;
      if (c.cd <= 0) {
        c.cd = st.rate; const half = c.mastery === 'inferno' ? 1.0 : 0.6;
        for (const f of T) {
          let da = Math.abs(Math.atan2(f.y - 20 - ay, f.x - ax) - c.aim); if (da > Math.PI) da = 6.283 - da;
          if (da > half) continue;
          if (hurt(f, st.dmg, 'magic', { src: c, aoe: true, quiet: Math.random() < 0.7 }) && !f.dead) { f.burnT = 2; f.burnDps = Math.max(f.burnDps, st.dmg * 0.8); if (rk >= 2) f.wild = st.dmg; }
        }
        Audio2.sfx('flame');
      }
      continue;
    }
    if (c.cd > 0 || !T.length) continue;
    c.cd = st.rate; c.n++; c.sq = 0.16; c.act = Math.min(0.3, st.rate * 0.55);
    const sx = c.x + 14 * c.face, sy = c.y - 58;
    if (c.type === 'archer') {
      const n = rk >= 2 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const t = T[i] || T[0]; if (i > 0 && !T[i]) break;
        const crit = c.mastery === 'sniper' && c.n % 4 === 0;
        B.shots.push({ k: 'yarn', x: c.x + (i ? 14 : -6) * c.face, y: sy, tgt: t, dmg: st.dmg * (crit ? 4 : 1), crit, critChance: st.crit, sp: crit ? 900 : 560 + rk * 40, type: 'phys', lx: t.x, ly: t.y, rk, src: c });
      }
      Audio2.sfx('pew');
    } else if (c.type === 'ninja') {
      const n = c.mastery === 'shadow' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const t = T[i] || T[0]; if (i > 0 && !T[i]) break;
        B.shots.push({ k: 'star', x: sx, y: sy + i * 8, tgt: t, dmg: st.dmg, critChance: st.crit, sp: 760, rot: 0, type: 'phys', ts: true, back: rk >= 2, poison: c.mastery === 'poison' ? st.dmg * 0.7 / st.rate * 0.4 : 0, lx: t.x, ly: t.y, rk, src: c });
      }
      Audio2.sfx('thwip');
    } else if (c.type === 'frost') {
      const t = T.find(f => f.slowT <= 0.3 && !f.def.slowImmune) || T[0];
      B.shots.push({ k: 'ice', x: sx, y: sy - 10, tgt: t, dmg: st.dmg, critChance: st.crit, sp: 520, type: 'magic', slow: D.slow[rk] * (hasSp('frost') ? 0.85 : 1), freeze: rk >= 2 && c.n % 5 === 0, shatter: c.mastery === 'shatter', lx: t.x, ly: t.y, rk, src: c });
      Audio2.sfx('ice');
    } else if (c.type === 'fortune') {
      const t = T[0];
      B.shots.push({ k: 'coin', x: sx, y: sy, tgt: t, dmg: st.dmg, critChance: st.crit, sp: 520, type: 'phys', lucky: rk >= 2, lx: t.x, ly: t.y, rk, src: c, rot: 0 });
      Audio2.sfx('pew');
    } else if (c.type === 'chef' || c.type === 'cannon') {
      const cannon = c.type === 'cannon', n = c.mastery === 'twin' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const t = T[i] || T[0], dur = cannon ? 0.6 : 0.75;
        const lead = t.moving ? t.speed * dur * t.slowF : 0;
        const p = pathPos(B.paths[t.pi], t.d + lead + (i && !T[i] ? 40 : 0));
        const tx = p.x - p.dy * t.off, ty = p.y + p.dx * t.off;
        const r = (cannon ? D.splash * (c.mastery === 'mortar' ? 1.4 : 1) + rk * 5 : D.splash * (c.mastery === 'giant' ? 1.6 : 1) + rk * 4) * (hasSp(c.type) ? 1.25 : 1);
        B.shots.push({ k: cannon ? 'ball' : 'pot', sx: c.x + 18 * c.face, sy: c.y - 50, tx, ty, t: -i * 0.16, dur, dmg: st.dmg, r, cat: c, rot: 0, rk, stun: cannon && rk >= 2 ? 0.5 : 0 });
      }
      if (cannon) { Audio2.sfx('cannon'); puff(c.x + 26 * c.face, c.y - 56, 4, 'rgba(120,113,108,0.7)', 10); } else Audio2.sfx('lob');
    } else if (c.type === 'wizard') {
      const chains = (c.mastery === 'spark' ? 6 : D.chains + (rk >= 1 ? 1 : 0)) + (hasSp('wizard') ? 2 : 0);
      let from = { x: c.x + 22 * c.face, y: c.y - 82 }, cur = T[0], dmg = st.dmg; const hit = new Set();
      for (let i = 0; i < chains && cur; i++) {
        hit.add(cur);
        const ty = cur.y - foeH(cur) * 0.5 - (cur.fly ? 30 : 0);
        B.bolts.push({ pts: jagged(from.x, from.y, cur.x, ty, 7, 14), t: 0, life: 0.2, w: 1 + rk * 0.3, col: rk >= 3 ? '216,180,254' : null });
        burst(cur.x, ty, 5 + rk * 2, { k: 'spark', colors: ['#fff', '#bfdbfe', '#60a5fa'], add: true, min: 100, max: 260, l0: 0.15, l1: 0.3 });
        hurt(cur, dmg, 'magic', { src: c, critChance: st.crit });
        if (rk >= 2 && Math.random() < 0.22 && !cur.dead) stunFoe(cur, 0.7);
        from = { x: cur.x, y: ty }; dmg *= 0.88;
        let nx = null, nd = 120;
        for (const f of B.foes) if (!f.dead && !hit.has(f) && f.under !== 1 && !f.tunnel) { const d2 = dist(f.x, f.y, from.x, from.y); if (d2 < nd) { nd = d2; nx = f; } }
        cur = nx;
      }
      Audio2.sfx('zap');
    } else if (c.type === 'rock') {
      const stun = rk >= 2 && c.n % 4 === 0;
      for (const f of T) {
        hurt(f, st.dmg, 'magic', { src: c, aoe: true, critChance: st.crit });
        if (stun) stunFoe(f, 0.8);
        if (c.mastery === 'metal') knock(f, 12);
        if (c.mastery === 'lullaby') slowFoe(f, 0.5, 1.6);
      }
      const col = c.mastery === 'lullaby' ? '#a5b4fc' : stun ? '#fde047' : ['#d8b4fe', '#c084fc', '#e879f9', '#f0abfc'][rk];
      for (let i = 0; i <= Math.min(2, rk); i++) fx({ k: 'ring', x: c.x, y: c.y, r0: 20, r1: st.range * AIM_X * (1 - i * 0.22), color: col, life: 0.4 + i * 0.1, w: 5 + rk * 1.5 });
      for (let i = 0; i < 3 + rk; i++) { const a = rnd(0, 6.28); fx({ k: 'note', x: c.x + Math.cos(a) * 20, y: c.y - 50 + Math.sin(a) * 14, vx: Math.cos(a) * 110, vy: Math.sin(a) * 70 - 30, life: 0.7, size: 16 + rk * 2, color: col, text: pick(['♪', '♫', '♬']), grav: 0, drag: 1 }); }
      if (stun) B.shake = Math.max(B.shake, 3);
      Audio2.sfx('chord');
    }
  }
}

function jagged(x1, y1, x2, y2, n, amp) {
  const pts = [[x1, y1]], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) { const t = i / n, o = rnd(-amp, amp) * Math.sin(t * Math.PI); pts.push([x1 + dx * t + nx * o, y1 + dy * t + ny * o]); }
  pts.push([x2, y2]); return pts;
}

function updateUnits(dt) {
  const units = B.kittens.slice();
  if (B.hero) units.push(B.hero);
  for (const u of units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
    if (u.dead) {
      if (u.isHero) { u.rt -= dt; if (u.rt <= 0) { const P = B.paths[0], p = openSpot(P, P.len * 0.85); u.dead = false; u.hp = u.max; u.x = p.x; u.y = p.y; u.hx = p.x; u.hy = p.y + 6; u.moveTo = null; puff(u.x, u.y, 10); UI.hud(); } }
      continue;
    }
    if (u.stun > 0) { u.stun -= dt; if (Math.random() < dt * 4) fx({ k: 'star', x: u.x + rnd(-10, 10), y: u.y - 50, vx: rnd(-20, 20), vy: -10, life: 0.5, size: 5, color: '#fde047', grav: 0, drag: 0, rot: 0, vr: 5 }); continue; }
    const isHero = !!u.isHero;
    if (!isHero && disabled(u.owner) && u.owner.frozenT > 0) continue;
    const st = isHero ? heroStats() : guardStats(u.owner);
    if (isHero) {
      if (u.jump) {
        const j = u.jump; j.t += dt; const p = Math.min(1, j.t / j.dur);
        u.x = lerp(j.sx, j.tx, p); u.y = lerp(j.sy, j.ty, p); u.jz = Math.sin(p * Math.PI) * 90;
        if (p >= 1) {
          u.jump = null; u.jz = 0; B.shake = Math.max(B.shake, 4);
          ring(u.x, u.y, HERO.pounceR, HERO.col, 0.45, 7); puff(u.x, u.y, 10, 'rgba(214,190,150,0.9)', 14); Audio2.sfx('boom');
          if (HERO.stun > 1) { B.bolts.push({ pts: jagged(u.x + 20, u.y - 420, u.x, u.y - 6, 10, 22), t: 0, life: 0.35, w: 1.8 }); B.flash = Math.max(B.flash, 0.15); }
          for (const f of targetsIn(u.x, u.y, HERO.pounceR, false)) { hurt(f, HERO.pounceDmg * unitMul(), 'phys', { unit: true, aoe: true }); stunFoe(f, HERO.stun); }
          u.hx = u.x; u.hy = u.y;
        }
        continue;
      }
      if (u.moveTo) {
        const dx = u.moveTo.x - u.x, dy = u.moveTo.y - u.y, dd = Math.hypot(dx, dy);
        if (dd < 4) u.moveTo = null;
        else { const s = Math.min(dd, HERO.speed * dt); u.x += dx / dd * s; u.y += dy / dd * s; u.face = dx >= 0 ? 1 : -1; u.walk = (u.walk || 0) + dt; }
        continue;
      }
      u.pcd -= dt;
      if (u.pcd <= 0) {
        const cand = targetsIn(u.x, u.y, 220, false).sort((a, b) => b.hp - a.hp)[0];
        if (cand) { u.pcd = HERO.pounceCd; if (u.tgt && u.tgt.blocked === u) u.tgt.blocked = null; u.tgt = null; u.jump = { sx: u.x, sy: u.y, tx: cand.x - 20 * (cand.x > u.x ? 1 : -1), ty: cand.y + 4, t: 0, dur: 0.45 }; u.face = cand.x > u.x ? 1 : -1; Audio2.sfx('pounce'); continue; }
      }
    }
    if (u.tgt && (u.tgt.dead || u.tgt.blocked !== u || u.tgt.under === 1 || u.tgt.tunnel || u.tgt.cov || noBlock(u.tgt))) { if (u.tgt.blocked === u) u.tgt.blocked = null; u.tgt = null; }
    if (!u.tgt) {
      let best = null, bd = isHero ? 90 : 80;
      for (const f of B.foes) {
        if (f.dead || f.fly || f.def.leap || f.under === 1 || f.tunnel || f.cov || f.born > 0.2 || noBlock(f)) continue;
        if (f.blocked && f.blocked !== u) continue;
        const d2 = dist(f.x, f.y, u.hx, u.hy);
        if (d2 < bd) { bd = d2; best = f; }
      }
      if (best) { u.tgt = best; best.blocked = u; best.atkCd = Math.max(best.atkCd, 0.5); }
    }
    const tx = u.tgt ? u.tgt.x - 26 * (u.tgt.x >= u.x ? 1 : -1) : u.hx, ty = u.tgt ? u.tgt.y + 2 : u.hy;
    const dx = tx - u.x, dy = ty - u.y, dd = Math.hypot(dx, dy);
    if (dd > 3) { const s = Math.min(dd, 150 * dt); u.x += dx / dd * s; u.y += dy / dd * s; if (Math.abs(dx) > 2) u.face = dx > 0 ? 1 : -1; u.walk = (u.walk || 0) + dt; }
    if (u.tgt) {
      u.face = u.tgt.x >= u.x ? 1 : -1;
      if (dd < 14) {
        u.cd -= dt;
        if (u.cd <= 0) { const tg = u.tgt; u.cd = st.rate; u.lunge = 0.15; hurt(tg, st.dmg, 'phys', { unit: true }); Audio2.sfx(isHero ? 'slash' : 'hit'); burst(tg.x, tg.y - 20, 3, { k: 'spark', color: '#fff', add: true, min: 80, max: 160, l0: 0.1, l1: 0.2 }); }
      }
    } else if (u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * (isHero ? 0.06 : 0.1) * dt);
  }
}

/* Kitten Rush: brave kittens charge from the café back up the road */
function updateRunners(dt) {
  for (let i = B.runners.length - 1; i >= 0; i--) {
    const r = B.runners[i];
    if (r.delay > 0) { r.delay -= dt; continue; }
    r.d -= 280 * dt;
    const P = B.paths[r.pi], p = pathPos(P, r.d);
    r.x = p.x; r.y = p.y; if (Math.abs(p.dx) > 0.3) r.face = p.dx > 0 ? -1 : 1;
    if (Math.random() < dt * 14) puff(r.x, r.y, 1, 'rgba(214,190,150,0.7)', 8);
    for (const f of B.foes) {
      if (f.dead || f.fly || f.under === 1 || f.tunnel || r.seen.has(f) || dist(f.x, f.y, r.x, r.y) > 30) continue;
      r.seen.add(f); hurt(f, r.dmg, 'phys', { aoe: true, unit: true }); knock(f, 34); stunFoe(f, 0.5); Audio2.sfx('hit');
      burst(f.x, f.y - 20, 5, { k: 'star', colors: ['#fde047', '#fff'], min: 80, max: 180 });
      if (--r.hits <= 0) break;
    }
    if (r.hits <= 0 || r.d <= 0) { puff(r.x, r.y - 10, 6); B.runners.splice(i, 1); }
  }
}

const HOMING = { yarn: 1, star: 1, ice: 1, coin: 1 };
const SHOT_COL = { yarn: ['#f9a8d4', '#f472b6', '#fff'], star: ['#e5e7eb', '#6b7280'], ice: ['#e0f2fe', '#7dd3fc', '#fff'], coin: ['#fde047', '#facc15', '#fff'] };
function updateShots(dt) {
  for (let i = B.shots.length - 1; i >= 0; i--) {
    const s = B.shots[i];
    if (HOMING[s.k]) {
      const t = s.tgt;
      if (t && !t.dead && t.under !== 1 && !t.tunnel) { s.lx = t.x; s.ly = t.y - foeH(t) * 0.5 - (t.fly ? 30 : 0); }
      const dx = s.lx - s.x, dy = s.ly - s.y, dd = Math.hypot(dx, dy), step = s.sp * dt, rk = s.rk || 0;
      if (s.rot != null) s.rot += dt * 20;
      if (Math.random() < 0.6 + rk * 0.13) fx({ k: rk >= 3 ? 'star' : 'dot', x: s.x, y: s.y, vx: rnd(-10, 10) * rk, vy: rnd(-10, 10) * rk, life: 0.2 + rk * 0.06, size: (s.crit ? 4 : 2.5) + rk * 0.8, color: s.crit ? '#fde047' : pick(SHOT_COL[s.k]), grav: 0, drag: 0, rot: 0, vr: 6, add: rk >= 2 });
      if (dd <= step + 6) {
        if (t && !t.dead && t.under !== 1 && !t.tunnel) {
          let dmg = s.dmg;
          if (s.back && weak(t)) dmg *= 3;
          if (s.shatter && (t.slowT > 0 || t.freezeT > 0)) dmg *= 2.5;
          const hit = hurt(t, dmg, s.type, { crit: s.crit, critChance: s.critChance, src: s.src, ts: s.ts });
          if (hit && !t.dead) {
            if (s.slow) slowFoe(t, s.slow, 2.2);
            if (s.freeze) { freezeFoe(t, 1.5); burst(t.x, t.y - 20, 8, { colors: ['#e0f2fe', '#7dd3fc', '#fff'], min: 60, max: 160 }); Audio2.sfx('freeze'); }
            if (s.poison) { t.poisonT = 3; t.poisonDps = Math.max(t.poisonDps, s.poison); }
            if (s.lucky) t.lucky = true;
          }
          burst(s.lx, s.ly, (s.crit ? 12 : 5) + rk * 3, { colors: SHOT_COL[s.k], min: 60, max: 180 + rk * 40, s0: 2, s1: 4 + rk, l0: 0.2, l1: 0.4 });
          if (rk >= 3) ring(s.lx, s.ly, 34, SHOT_COL[s.k][0], 0.3, 4);
          Audio2.sfx('thwip');
        }
        B.shots.splice(i, 1); continue;
      }
      s.x += dx / dd * step; s.y += dy / dd * step; s.ang = Math.atan2(dy, dx);
    } else if (s.k === 'pot' || s.k === 'ball') {
      s.t += dt; if (s.t < 0) continue; s.rot += dt * 10;
      if (s.t >= s.dur) {
        B.shots.splice(i, 1);
        const c = s.cat, rk = s.rk || 0;
        if (s.k === 'pot') {
          const freeze = c.mastery === 'freeze';
          for (const f of B.foes) if (!f.dead && !f.fly && f.under !== 1 && !f.tunnel && dist(f.x, f.y, s.tx, s.ty) <= s.r) { hurt(f, s.dmg, 'phys', { src: c, aoe: true }); if (c.mastery === 'giant') knock(f, 26); }
          B.decals.push({ k: 'soup', x: s.tx, y: s.ty, r: s.r * 0.9, t: 0, life: 2.6, slow: freeze ? 0.4 : 0.65, burn: rk >= 2 ? CATS.chef.dmg * RANK_DMG[rk] * 0.35 : 0, freeze, seed: Math.random() * 10 });
          burst(s.tx, s.ty - 6, 18 + rk * 5, { colors: freeze ? ['#e0f2fe', '#7dd3fc', '#fff'] : ['#fb923c', '#fdba74', '#facc15', '#ea580c'], min: 80, max: 260 + rk * 30, s0: 3, s1: 6 + rk, grav: 600, up: 120 });
          ring(s.tx, s.ty, s.r, freeze ? '#bae6fd' : '#fed7aa', 0.35, 5);
          Audio2.sfx('splash');
        } else {
          for (const f of B.foes) if (!f.dead && !f.fly && f.under !== 1 && !f.tunnel && dist(f.x, f.y, s.tx, s.ty) <= s.r) { hurt(f, s.dmg, 'phys', { src: c, aoe: true }); if (s.stun) stunFoe(f, s.stun); }
          ring(s.tx, s.ty, s.r * 1.1, '#fde68a', 0.45, 8 + rk * 2); if (rk >= 2) ring(s.tx, s.ty, s.r * 0.7, '#fb923c', 0.35, 6);
          burst(s.tx, s.ty - 8, 20 + rk * 6, { colors: ['#fb923c', '#facc15', '#fff', '#78716c'], min: 120, max: 340 + rk * 40, s0: 3, s1: 7 + rk, grav: 500, up: 140 });
          burst(s.tx, s.ty, 8 + rk * 2, { k: 'chunk', colors: ['#78350f', '#a16207'], min: 100, max: 260, s0: 4, s1: 7, grav: 700, up: 180 });
          puff(s.tx, s.ty, 8 + rk * 2, 'rgba(120,100,90,0.7)', 18);
          B.decals.push({ k: 'scorch', x: s.tx, y: s.ty, r: s.r * 0.6, t: 0, life: 4 });
          B.shake = Math.max(B.shake, 2 + rk); Audio2.sfx('boom');
        }
      }
    } else if (s.k === 'drop') {
      s.t += dt;
      if (s.t >= s.dur) {
        B.shots.splice(i, 1);
        for (const f of targetsIn(s.x, s.y, 36, true)) hurt(f, s.dmg, 'phys', { quiet: Math.random() < 0.5, src: s.src, aoe: true });
        burst(s.x, s.y, 6, { colors: ['#f9a8d4', '#f472b6'], min: 60, max: 160, s0: 2, s1: 4 });
        Audio2.sfx('thwip');
      }
    } else if (s.k === 'lob') {        // something a boss throws at a cat
      s.t += dt;
      if (s.t >= s.dur) { B.shots.splice(i, 1); if (B.cats.includes(s.cat)) s.cb(); }
    } else if (s.k === 'firewave') {
      const step = 420 * dt; s.d = Math.max(0, s.d - step); s.left -= step;
      const P = B.paths[s.pi], p = pathPos(P, s.d); s.x = p.x; s.y = p.y;
      for (let k = 0; k < 3; k++) fx({ k: 'glow', x: p.x + rnd(-26, 26), y: p.y + rnd(-22, 10), vx: rnd(-30, 30), vy: rnd(-70, -20), life: rnd(0.3, 0.6), size: rnd(16, 30), color: pick(['rgba(251,146,60,0.9)', 'rgba(250,204,21,0.9)', 'rgba(239,68,68,0.85)']), grav: 0, drag: 1, rot: 0, add: true });
      for (const f of B.foes) if (!f.dead && !s.seen.has(f) && f.under !== 1 && !f.tunnel && dist(f.x, f.y, p.x, p.y) < 52) { s.seen.add(f); hurt(f, s.dmg, 'magic', { src: s.src, aoe: true }); if (!f.dead) { f.burnT = 3; f.burnDps = Math.max(f.burnDps, s.dmg * 0.12); } }
      if (s.left <= 0 || s.d <= 0) B.shots.splice(i, 1);
    } else if (s.k === 'meteor') {
      s.t += dt;
      if (s.t > 0) {
        const p = Math.min(1, s.t / s.dur), x = lerp(s.sx, s.tx, p), y = lerp(s.sy, s.ty, p);
        for (let k = 0; k < 3; k++) fx({ k: 'glow', x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: rnd(-20, 20), vy: rnd(-40, 0), life: rnd(0.3, 0.55), size: rnd(14, 26), color: pick(['rgba(251,146,60,0.9)', 'rgba(250,204,21,0.9)', 'rgba(244,114,182,0.8)']), grav: 0, drag: 1, rot: 0, add: true });
      }
      if (s.t >= s.dur) {
        B.shots.splice(i, 1);
        for (const f of targetsIn(s.tx, s.ty, s.r, true)) { hurt(f, s.dmg, 'magic', { crit: s.mega, aoe: true }); if (s.mega && !f.dead) { f.burnT = 3; f.burnDps = Math.max(f.burnDps, 25 * powMul()); } }
        B.shake = Math.max(B.shake, s.mega ? 14 : 10); B.flash = Math.max(B.flash, 0.35);
        ring(s.tx, s.ty, s.r * 1.3, '#fde68a', 0.6, 12); ring(s.tx, s.ty, s.r * 0.8, '#fb923c', 0.45, 8);
        burst(s.tx, s.ty - 10, 34, { colors: ['#fb923c', '#facc15', '#f472b6', '#fff'], min: 150, max: 460, s0: 4, s1: 9, grav: 500, up: 160 });
        burst(s.tx, s.ty, 14, { k: 'chunk', colors: ['#78350f', '#a16207'], min: 120, max: 300, s0: 4, s1: 8, grav: 700, up: 200 });
        puff(s.tx, s.ty, 14, 'rgba(120,100,90,0.7)', 22);
        B.decals.push({ k: 'scorch', x: s.tx, y: s.ty, r: s.r * 0.7, t: 0, life: 6 });
        Audio2.sfx('boom');
      }
    }
  }
}
