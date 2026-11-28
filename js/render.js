/* Whisker Word Defense v3 — battle rendering */
'use strict';

function render() {
  drawBackground(B.S.map);
  const sx = B.shake ? rnd(-B.shake, B.shake) : 0, sy = B.shake ? rnd(-B.shake, B.shake) : 0;
  const k = view.dpr * view.s, G = B.g;
  g.setTransform(k, 0, 0, k, (view.ox + sx) * view.dpr, (view.oy + sy) * view.dpr);
  g.save(); g.beginPath(); g.rect(0, 0, WORLD_W, WORLD_H); g.clip();
  drawDecals();
  if (B.sc) drawHoles();
  if (B.arrowT > 0) drawArrows();
  drawPads();
  drawLinks();
  if (UI.preview) { if (B.covers.length) drawCovers(); drawRange(UI.preview); }
  const ground = [];
  for (const c of B.cats) ground.push({ y: c.y + 16, f: () => drawCat(c) });
  for (const kk of B.kittens) if (!kk.dead) ground.push({ y: kk.y, f: () => drawUnit(kk) });
  if (B.hero && !B.hero.dead) ground.push({ y: B.hero.y, f: () => drawUnit(B.hero) });
  for (const f of B.foes) if (!f.fly) ground.push({ y: f.y, f: () => drawFoe(f) });
  for (const gf of B.gifts) ground.push({ y: gf.y, f: () => drawGift(gf) });
  for (const r of B.runners) if (r.delay <= 0) ground.push({ y: r.y, f: () => { shadow(r.x, r.y + 2, 30, 0.28); sprite('kitten1', r.x, r.y + 4 - Math.abs(Math.sin(B.t * 18 + r.ph)) * 5, 46, { flip: r.face < 0, rot: r.face * 0.12 }); } });
  ground.sort((a, b) => a.y - b.y).forEach(o => o.f());
  const air = B.foes.filter(f => f.fly).sort((a, b) => a.y - b.y);
  for (const f of air) drawFoe(f);
  drawShots();
  renderFx(false);
  g.globalCompositeOperation = 'lighter';
  drawBolts();
  drawBeams();
  renderFx(true);
  g.globalCompositeOperation = 'source-over';
  for (const f of B.foes) drawFoeBar(f);
  for (const u of B.kittens) if (!u.dead && u.hp < u.max) bar(u.x, u.y - 52, 30, u.hp / u.max, '#4ade80');
  if (B.hero && !B.hero.dead && B.hero.hp < B.hero.max) bar(B.hero.x, B.hero.y - 100, 44, B.hero.hp / B.hero.max, '#4ade80');
  if (G.darkT > 0) drawDark();
  drawFlags();
  if (UI.drag) drawDrag(UI.drag);
  if (G.tintT > 0 && G.tint) { g.globalAlpha = Math.min(1, G.tintT); g.fillStyle = G.tint; g.fillRect(0, 0, WORLD_W, WORLD_H); g.globalAlpha = 1; }
  if (B.freezeT > 0) { g.fillStyle = `rgba(186,230,253,${0.18 * Math.min(1, B.freezeT)})`; g.fillRect(0, 0, WORLD_W, WORLD_H); }
  if (B.windFx > 0) {
    const a = Math.min(1, B.windFx / 0.4), p = 1.3 - B.windFx;
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const y = (i * 97 + 40) % 720, x = 1400 - ((p * (1500 + i * 53) + i * 211) % 1700), L = 90 + (i * 37) % 120; g.strokeStyle = `rgba(240,249,255,${(0.25 + (i % 4) * 0.12) * a})`; g.lineWidth = 3 + i % 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - L / 2, y - 10 + (i % 5) * 4, x - L, y); g.stroke(); }
    g.restore();
  }
  if (B.napFx > 0) { g.fillStyle = `rgba(49,46,129,${0.22 * Math.min(1, B.napFx)})`; g.fillRect(0, 0, WORLD_W, WORLD_H); const p = 1 - B.napFx / 1.5; sprite('moon', lerp(200, 1080, p), 200 - Math.sin(p * Math.PI) * 80, 130, { alpha: Math.sin(p * Math.PI) }); }
  const edge = (col, a) => { g.strokeStyle = col.replace('A', (a * (0.6 + 0.4 * Math.sin(B.t * 8))).toFixed(2)); g.lineWidth = 14; g.strokeRect(0, 0, WORLD_W, WORLD_H); };
  if (B.buffT > 0) edge('rgba(134,239,172,A)', 0.4);
  if (B.fishT > 0) edge('rgba(253,224,71,A)', 0.4);
  if (G.catSlowT > 0) edge('rgba(96,165,250,A)', 0.4);
  if (G.foeHasteT > 0 || G.foeRageT > 0) edge('rgba(248,113,113,A)', 0.45);
  if (G.foeInvT > 0) edge('rgba(253,186,116,A)', 0.55);
  drawSpot();
  if (G.alarm > 0) { const a = 0.25 * (0.5 + 0.5 * Math.sin(B.t * 14)); const gr = g.createRadialGradient(640, 360, 260, 640, 360, 760); gr.addColorStop(0, 'rgba(239,68,68,0)'); gr.addColorStop(1, `rgba(239,68,68,${a})`); g.fillStyle = gr; g.fillRect(0, 0, WORLD_W, WORLD_H); }
  g.restore();
  if (B.flash > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,250,235,${B.flash * 0.6})`; g.fillRect(0, 0, cv.width, cv.height); }
}

/* tutorial spotlight: the map goes dim except where Mochi wants a tap (holes are joined, so two near spots make one) */
let spotCv = null, spotA = 0, spotHoles = null, spotLast = 0;
function drawSpot() {
  let want = null;
  if (TUT.active && TUT.spot && !wordOpen) { try { want = TUT.spot(); } catch (e) {} }
  const now = performance.now(), dt = Math.min(0.1, (now - spotLast) / 1000); spotLast = now;
  spotA = clamp(spotA + (want && want.length ? dt / 0.25 : -dt / 0.2), 0, 1);
  if (want && want.length) spotHoles = want;
  if (!spotA || !spotHoles) return;
  if (!spotCv) { spotCv = document.createElement('canvas'); spotCv.width = 640; spotCv.height = 360; }
  const c = spotCv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 640, 360);
  c.fillStyle = 'rgba(30,16,42,0.5)'; c.fillRect(0, 0, 640, 360);
  c.globalCompositeOperation = 'destination-out'; c.setTransform(0.5, 0, 0, 0.5, 0, 0);
  for (const [x, y, r] of spotHoles) {
    const gr = c.createRadialGradient(x, y, r * 0.7, x, y, r * 1.15);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r * 1.15, 0, Math.PI * 2); c.fill();
  }
  g.globalAlpha = spotA; g.drawImage(spotCv, 0, 0, WORLD_W, WORLD_H); g.globalAlpha = 1;
}

function bar(x, y, w, p, col) {
  g.fillStyle = 'rgba(40,24,16,0.75)'; roundRect(x - w / 2 - 2, y - 3, w + 4, 8, 4); g.fill();
  g.fillStyle = p > 0.5 ? col : p > 0.25 ? '#facc15' : '#f87171'; roundRect(x - w / 2, y - 1, w * clamp(p, 0, 1), 4, 2); g.fill();
}
function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawDecals() {
  for (const d of B.decals) {
    const a = Math.min(1, (d.life - d.t) / 0.6);
    if (d.k === 'soup') {
      const gr = g.createRadialGradient(d.x, d.y, 2, d.x, d.y, d.r);
      if (d.freeze) { gr.addColorStop(0, `rgba(224,242,254,${0.85 * a})`); gr.addColorStop(0.7, `rgba(125,211,252,${0.6 * a})`); gr.addColorStop(1, 'rgba(125,211,252,0)'); }
      else { gr.addColorStop(0, `rgba(253,186,116,${0.85 * a})`); gr.addColorStop(0.7, `rgba(234,88,12,${0.55 * a})`); gr.addColorStop(1, 'rgba(234,88,12,0)'); }
      g.fillStyle = gr; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * 0.6, 0, 0, 6.283); g.fill();
      g.fillStyle = d.freeze ? `rgba(255,255,255,${0.7 * a})` : `rgba(254,215,170,${0.8 * a})`;
      for (let i = 0; i < 4; i++) { const ph = d.t * 3 + i * 1.7 + d.seed, bx = d.x + Math.cos(i * 1.9 + d.seed) * d.r * 0.5, by = d.y + Math.sin(i * 2.3 + d.seed) * d.r * 0.3; g.beginPath(); g.arc(bx, by, 2 + 2 * Math.abs(Math.sin(ph)), 0, 6.283); g.fill(); }
    } else if (d.k === 'scorch') {
      g.fillStyle = `rgba(60,35,20,${0.35 * a})`; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * 0.55, 0, 0, 6.283); g.fill();
    } else if (d.k === 'acid') {
      g.fillStyle = `rgba(163,230,53,${0.4 * a})`; g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * 0.55, 0, 0, 6.283); g.fill();
    } else if (d.k === 'web') {
      const p = Math.min(1, d.t / 0.25), r = d.r * p;
      g.save(); g.translate(d.x, d.y); g.scale(1, 0.62); g.globalAlpha = a * 0.9;
      g.fillStyle = 'rgba(249,168,212,0.22)'; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
      g.strokeStyle = '#fbcfe8'; g.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * r, Math.sin(an) * r); g.stroke(); }
      for (let j = 1; j <= 3; j++) { g.beginPath(); for (let i = 0; i <= 8; i++) { const an = i * Math.PI / 4, rr = r * j / 3; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.stroke(); }
      g.restore(); g.globalAlpha = 1;
    } else if (d.k === 'twister') {
      const p = d.t / d.life; g.save(); g.translate(d.x, d.y); g.globalAlpha = (1 - p) * 0.9; g.strokeStyle = '#e0f2fe'; g.lineWidth = 5; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const yy = -i * 26, rr = (18 + i * 13) * (0.7 + p * 0.5), a0 = B.t * 12 + i * 1.1; g.beginPath(); g.ellipse(Math.sin(B.t * 6 + i) * 6, yy, rr, rr * 0.3, 0, a0, a0 + 4.2); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
    }
  }
}
function drawHoles() {
  const p = clamp(B.scT / 0.6, 0, 1), sc = easeOutBack(p);
  for (const T of B.sc) {
    g.strokeStyle = `rgba(255,255,255,${0.35 * p})`; g.lineWidth = 4; g.setLineDash([4, 12]); g.lineDashOffset = -B.t * 30;
    g.beginPath(); g.moveTo(T.a.x, T.a.y); g.lineTo(T.b.x, T.b.y); g.stroke(); g.setLineDash([]);
    for (const [h, lab] of [[T.a, 'IN'], [T.b, 'OUT']]) {
      const pulse = 1 + 0.05 * Math.sin(B.t * 5);
      sprite('hole', h.x, h.y + 22, 56 * sc * pulse);
      g.font = '700 13px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#3b2414'; g.fillStyle = lab === 'IN' ? '#fca5a5' : '#fde68a';
      g.strokeText(lab, h.x, h.y - 30); g.fillText(lab, h.x, h.y - 30);
    }
  }
}
function drawArrows() {
  const a = Math.min(1, B.arrowT);
  g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const P of B.paths) {
    for (let d = (B.t * 120) % 70; d < P.len; d += 70) {
      const p = pathPos(P, d);
      if (p.x < 0 || p.x > WORLD_W || p.y < 0 || p.y > WORLD_H) continue;
      g.strokeStyle = `rgba(255,255,255,${0.7 * a})`;
      g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.dy, p.dx));
      g.beginPath(); g.moveTo(-8, -12); g.lineTo(6, 0); g.lineTo(-8, 12); g.stroke(); g.restore();
    }
  }
}
/* a locked build spot: a padlock, its price, and a gold ring and star on prime spots */
function drawLock(p, pulse) {
  const cost = padPrice(p), can = B.coins >= cost, prime = p.tier === 2, open = UI.ring && UI.ring.pad === p;
  g.fillStyle = 'rgba(41,28,20,0.5)'; g.beginPath(); g.ellipse(p.x, p.y, 41, 30, 0, 0, 6.283); g.fill();
  g.strokeStyle = prime ? `rgba(250,204,21,${0.75 + 0.25 * pulse})` : open ? 'rgba(255,255,255,0.9)' : 'rgba(255,247,237,0.5)'; g.lineWidth = prime ? 4 : 2.5; g.setLineDash(prime ? [] : [7, 6]);
  g.beginPath(); g.ellipse(p.x, p.y, 41, 30, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
  const x = p.x, y = p.y - 10 - (can ? pulse * 2 : 0);
  g.strokeStyle = '#f5f5f4'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.arc(x, y - 5, 7.5, Math.PI, 0); g.stroke();
  g.fillStyle = can ? '#facc15' : '#a8a29e'; roundRect(x - 11.5, y - 5, 23, 17, 4.5); g.fill(); g.strokeStyle = '#44403c'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#44403c'; g.beginPath(); g.arc(x, y + 2, 2.6, 0, 6.283); g.fill(); g.fillRect(x - 1.1, y + 2, 2.2, 6);
  if (prime) {
    const sx = x + 27, sy = p.y - 27; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 5.5 : 12.5, a = -Math.PI / 2 + i * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#facc15'; g.fill(); g.strokeStyle = '#92400e'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  }
  const txt = String(cost); g.font = '700 19px Fredoka, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  const w = g.measureText(txt).width + 34, px = x - w / 2, py = p.y + 11;
  g.fillStyle = can ? '#16a34a' : 'rgba(41,28,20,0.88)'; roundRect(px, py, w, 25, 12.5); g.fill(); g.strokeStyle = can ? '#fff' : 'rgba(255,247,237,0.6)'; g.lineWidth = 1.8; g.stroke();
  sprite('coin', px + 14, py + 22, 20);
  g.fillStyle = can ? '#fff' : '#fde68a'; g.fillText(txt, px + 27, py + 13.5);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
}
function drawPads() {
  const minCost = Math.min(...B.team.map(t => CATS[t].cost));
  for (const p of B.pads) {
    const hl = UI.highlightPad === p.i;
    if (p.cat && !hl) continue;
    if (p.locked) { drawLock(p, 0.5 + 0.5 * Math.sin(B.t * 3 + p.i)); continue; }
    const dragOk = false;   /* cats cannot be moved to an empty spot */
    const afford = B.coins >= minCost;
    const pulse = 0.5 + 0.5 * Math.sin(B.t * 3 + p.i);
    if (hl) {
      const gr = g.createRadialGradient(p.x, p.y, 10, p.x, p.y, 70);
      gr.addColorStop(0, 'rgba(253,224,71,0.55)'); gr.addColorStop(1, 'rgba(253,224,71,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(p.x, p.y, 70, 50, 0, 0, 6.283); g.fill();
      g.strokeStyle = `rgba(253,224,71,${0.7 + 0.3 * pulse})`; g.lineWidth = 5;
      g.beginPath(); g.ellipse(p.x, p.y, 42 + pulse * 6, 30 + pulse * 4, 0, 0, 6.283); g.stroke();
      continue;
    }
    g.strokeStyle = dragOk ? `rgba(134,239,172,${0.6 + 0.3 * pulse})` : `rgba(255,255,255,${afford ? 0.25 + 0.25 * pulse : 0.15})`;
    g.lineWidth = dragOk ? 4 : 3; g.setLineDash([8, 7]);
    g.beginPath(); g.ellipse(p.x, p.y, 38, 28, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
    if (afford && !UI.drag) {
      g.fillStyle = `rgba(255,255,255,${0.5 + 0.3 * pulse})`;
      g.fillRect(p.x - 9, p.y - 2.5, 18, 5); g.fillRect(p.x - 2.5, p.y - 9, 5, 18);
    }
  }
}
/* golden music lines from each Bell Cat to the cats it cheers */
function drawLinks() {
  g.lineCap = 'round';
  for (const b of B.cats) {
    if (b.type !== 'bell' || !b.links) continue;
    const drum = b.mastery === 'drum';
    for (const c of b.links) {
      if (!B.cats.includes(c)) continue;
      const mx = (b.x + c.x) / 2, my = (b.y + c.y) / 2 - 40 - dist(b.x, b.y, c.x, c.y) * 0.12;
      g.strokeStyle = drum ? 'rgba(248,113,113,0.28)' : 'rgba(253,224,71,0.3)'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(b.x, b.y - 30); g.quadraticCurveTo(mx, my, c.x, c.y - 20); g.stroke();
      g.strokeStyle = drum ? 'rgba(254,202,202,0.95)' : 'rgba(254,249,195,0.95)'; g.lineWidth = 3; g.setLineDash([10, 12]); g.lineDashOffset = -B.t * 46;
      g.beginPath(); g.moveTo(b.x, b.y - 30); g.quadraticCurveTo(mx, my, c.x, c.y - 20); g.stroke(); g.setLineDash([]);
    }
  }
}
/* where the kittens may stand: the road inside the Commander's reach, and the flag they gather at */
function drawReach(pv) {
  const pulse = 0.5 + 0.5 * Math.sin(B.t * 5), on = !!pv.pick;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = on ? `rgba(134,239,172,${0.42 + 0.2 * pulse})` : 'rgba(134,239,172,0.3)'; g.lineWidth = 34;
  for (const P of B.paths) {
    let open = false; g.beginPath();
    for (let d = 0; d <= P.len; d += 8) { const p = pathPos(P, d); if (inReach(pv.x, pv.y, pv.r, p.x, p.y)) { if (open) g.lineTo(p.x, p.y); else { g.moveTo(p.x, p.y); open = true; } } else open = false; }
    g.stroke();
  }
  g.restore();
  const f = pv.flag; if (!f) return;
  const bob = Math.sin(B.t * 4) * 2, wave = Math.sin(B.t * 7) * 3;
  shadow(f.x, f.y + 2, 20, 0.25);
  g.strokeStyle = '#7c4a21'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x, f.y + 2); g.lineTo(f.x, f.y - 46 + bob); g.stroke();
  g.fillStyle = '#ef4444'; g.strokeStyle = '#7f1d1d'; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(f.x + 1, f.y - 46 + bob); g.lineTo(f.x + 30, f.y - 37 + bob + wave); g.lineTo(f.x + 1, f.y - 27 + bob); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#fde68a'; g.beginPath(); g.arc(f.x + 10, f.y - 36.5 + bob + wave * 0.3, 3.2, 0, 6.283); g.fill();
}
function drawRange(pv) {
  if (pv.reach) drawReach(pv);
  g.fillStyle = pv.color || 'rgba(255,255,255,0.13)'; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2.5; g.setLineDash([10, 8]);
  const rx = pv.aim ? pv.r * AIM_X : pv.r, ry = pv.aim ? pv.r * AIM_Y : pv.r * 0.75;
  g.beginPath(); g.ellipse(pv.x, pv.y, rx, ry, 0, 0, 6.283); g.fill(); g.stroke(); g.setLineDash([]);
}
/* Darkness or smog: every cat keeps a pool of light as wide as it can still see.
   In the dark, a foe outside every pool is only a pair of glowing eyes: no cat can hit it there. */
let darkCv = null;
function drawDark() {
  const G = B.g, a = Math.min(1, G.darkT / 0.6), S = 0.5, M = 80;
  if (!darkCv) { darkCv = document.createElement('canvas'); darkCv.width = (WORLD_W + 2 * M) * S; darkCv.height = (WORLD_H + 2 * M) * S; }
  const d = darkCv.getContext('2d'), pools = [];
  for (const c of B.cats) { const sh = c.type !== 'bell' && c.type !== 'guard'; pools.push([c.x, sh ? c.y : c.y - 30, c.type === 'bell' ? 70 : Math.max(60, catStats(c).range), sh]); }
  if (B.hero && !B.hero.dead) pools.push([B.hero.x, B.hero.y - 30, 80, false]);
  d.globalCompositeOperation = 'source-over'; d.fillStyle = G.fog ? '#a8a29e' : '#08061e'; d.fillRect(0, 0, darkCv.width, darkCv.height);
  d.globalCompositeOperation = 'destination-out';
  for (const [x, y, r0, sh] of pools) {
    const r = sh ? r0 * AIM_X : r0, cx = (x + M) * S, cy = (y + M) * S, R = (r + 12) * S, gr = d.createRadialGradient(cx, cy, R * 0.74, cx, cy, R);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    d.save(); d.translate(cx, cy); d.scale(1, sh ? AIM_Y / AIM_X : 1); d.translate(-cx, -cy);
    d.fillStyle = gr; d.beginPath(); d.arc(cx, cy, R, 0, 6.2832); d.fill(); d.restore();
  }
  g.globalAlpha = a * (G.fog ? 0.66 : 0.8); g.drawImage(darkCv, -M, -M, WORLD_W + 2 * M, WORLD_H + 2 * M); g.globalAlpha = 1;
  /* the edge of what each shooting cat can still reach */
  g.lineWidth = 2; g.setLineDash([7, 9]); g.strokeStyle = G.fog ? `rgba(255,255,255,${0.5 * a})` : `rgba(254,240,138,${0.55 * a})`;
  for (const [x, y, r, shoots] of pools) if (shoots) { g.beginPath(); g.ellipse(x, y, r * AIM_X, r * AIM_Y, 0, 0, 6.2832); g.stroke(); }
  g.setLineDash([]);
  if (G.fog) return;
  let i = 0;
  for (const f of B.foes) {
    i++;
    if (f.dead || f.dying > 0 || f.under === 1 || f.tunnel || f.cov || f.born > 0.2) continue;
    const fy = f.y - (f.fly ? 30 : 0);
    if (pools.some(([x, y, r, sh]) => sh ? inAim({ x, y }, f, r + 6 / AIM_Y) : Math.hypot(x - f.x, y - fy) <= r + 6)) continue;
    const h = foeH(f), s = Math.max(2.4, Math.min(7, h * 0.05)), ey = fy - h * 0.62, ex = f.x + (f.face || 1) * s * 0.8;
    const blink = (B.t * 0.45 + i * 0.37) % 1 > 0.94, ry = blink ? s * 0.18 : s * 0.8;
    g.fillStyle = `rgba(253,224,71,${0.28 * a})`;
    g.beginPath(); g.ellipse(ex - s * 1.7, ey, s * 1.9, ry * 1.9, 0, 0, 6.2832); g.ellipse(ex + s * 1.7, ey, s * 1.9, ry * 1.9, 0, 0, 6.2832); g.fill();
    g.fillStyle = `rgba(254,249,195,${a})`;
    g.beginPath(); g.ellipse(ex - s * 1.7, ey, s, ry, 0, 0, 6.2832); g.ellipse(ex + s * 1.7, ey, s, ry, 0, 0, 6.2832); g.fill();
    if (!blink) { g.fillStyle = `rgba(30,20,60,${a})`; g.beginPath(); g.ellipse(ex - s * 1.7, ey, s * 0.3, ry * 0.85, 0, 0, 6.2832); g.ellipse(ex + s * 1.7, ey, s * 0.3, ry * 0.85, 0, 0, 6.2832); g.fill(); }
  }
}

function drawStarIcon(x, y, r, fill = '#fcd34d') { g.fillStyle = fill; g.strokeStyle = '#7c2d12'; g.lineWidth = 2; drawStar(x, y, r); g.fill(); g.stroke(); }

function catH(type, rank) { const im = IMG[catImg(type, rank)]; return 86 * (im ? 1 + (im.height / 230 - 1) * 0.55 : 1); }
function drawCat(c) {
  const D = CATS[c.type], rk = c.rank, cheer = c.cheer && !disabled(c);
  let name = catImg(c.type, c.rank), h = catH(c.type, c.rank);
  const h0 = h;
  /* attack frame: a short pose change each time the cat fires (the Commander shouts while her kittens fight) */
  if (!disabled(c) && IMG[name + '_a'] && (c.act > 0 || (c.type === 'guard' && Math.floor(B.t * 2.5 + c.ph) % 2 && B.kittens.some(k => k.owner === c && k.tgt && !k.dead)))) { h *= IMG[name + '_a'].height / IMG[name].height; name += '_a'; }
  let yOff = 0;
  if (c.dropT < 0.4) { const p = c.dropT / 0.4; yOff = -170 * (1 - p) * (1 - p); }
  const fy = c.y + 16;
  /* star-level glow under the cat */
  if (rk >= 1) {
    const col = ['', '255,255,255', '253,224,71', '216,180,254'][rk], pulse = 0.5 + 0.5 * Math.sin(B.t * 3 + c.ph);
    const gr = g.createRadialGradient(c.x, fy - 2, 4, c.x, fy - 2, 48 + rk * 6);
    gr.addColorStop(0, `rgba(${col},${0.3 + rk * 0.1 + pulse * 0.1})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(c.x, fy - 2, 48 + rk * 6, 26 + rk * 3, 0, 0, 6.283); g.fill();
    if (rk === 3) { g.strokeStyle = `rgba(${col},${0.5 + 0.3 * pulse})`; g.lineWidth = 2.5; g.setLineDash([6, 8]); g.lineDashOffset = B.t * 20; g.beginPath(); g.ellipse(c.x, fy - 2, 46, 24, 0, 0, 6.283); g.stroke(); g.setLineDash([]); }
  }
  /* cheered by a Bell Cat: golden ring, happy bounce, sparkles */
  if (cheer) {
    const drum = c.cheer.drum, pulse = 0.5 + 0.5 * Math.sin(B.t * 7 + c.ph);
    g.strokeStyle = drum ? `rgba(248,113,113,${0.65 + 0.3 * pulse})` : `rgba(253,224,71,${0.65 + 0.3 * pulse})`; g.lineWidth = 5;
    g.beginPath(); g.ellipse(c.x, fy - 2, 40 + pulse * 5, 21 + pulse * 3, 0, 0, 6.283); g.stroke();
    if (c.cheer.n > 1) { g.lineWidth = 3; g.beginPath(); g.ellipse(c.x, fy - 2, 50 + pulse * 5, 27 + pulse * 3, 0, 0, 6.283); g.stroke(); }
    for (let i = 0; i < 4; i++) { const a = B.t * 2.6 + i * 1.571; drawStarIcon(c.x + Math.cos(a) * 44, fy - 4 + Math.sin(a) * 22, 4.5, drum ? '#fca5a5' : '#fde047'); }
    if (Math.random() < 0.05) fx({ k: 'note', x: c.x + rnd(-24, 24), y: c.y - h * 0.6, vx: rnd(-14, 14), vy: -46, life: 0.9, size: 15, color: drum ? '#fca5a5' : '#fde047', text: pick(['♪', '♫']), grav: 0, drag: 0 });
  }
  shadow(c.x, fy, 58 + rk * 4, 0.3);
  let sx = 1, sy = 1 + 0.018 * Math.sin(B.t * 2.4 + c.ph), rot = 0;
  if (cheer) { sy = 1 + 0.05 * Math.sin(B.t * 9 + c.ph); sx = 1 - 0.03 * Math.sin(B.t * 9 + c.ph); yOff -= Math.abs(Math.sin(B.t * 6 + c.ph)) * 6; }
  if (c.sq > 0) { const q = c.sq / 0.16; sx = 1 + 0.12 * q; sy *= 1 - 0.1 * q; }
  if (c.sleepT > 0) { rot = 0.22; sy = 0.94; }
  if (c.dizzy > 0) rot = Math.sin(B.t * 9) * 0.12;
  if (c.weakT > 0) { const k = 0.7 + 0.03 * Math.sin(B.t * 8); sx *= k; sy *= k; }      // hit by the Shrink Ray
  let dx = 0; if (c.hackT > 0 || (c.frozenT > 0 && c.frozenLook === 'glitch')) dx = (Math.random() < 0.35 ? rnd(-5, 5) : 0);
  const isDrag = UI.drag && UI.drag.cat === c;
  sprite(name, c.x + dx, fy + yOff, h, { sx, sy, rot, flip: c.face < 0, flash: c.flash, alpha: isDrag ? 0.35 : 1 });
  h = h0;
  const top = fy + yOff - h - 6;
  /* fire breath */
  if (c.flame > 0 && !FXOFF.on) {
    const ax = c.x + 20 * c.face, ay = c.y - 60, R = catStats(c).range, wide = c.mastery === 'inferno' ? 0.8 : 0.45;
    for (let i = 0; i < 2 + rk; i++) { const a = c.aim + rnd(-wide, wide), sp = R / 0.36 * rnd(0.7, 1); fx({ k: 'glow', x: ax, y: ay, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.36, size: rnd(12, 20) + rk * 4, color: pick(rk >= 3 ? ['rgba(125,211,252,0.9)', 'rgba(255,255,255,0.9)', 'rgba(251,146,60,0.9)'] : rk >= 2 ? ['rgba(250,204,21,0.95)', 'rgba(251,146,60,0.9)', 'rgba(255,255,255,0.8)'] : ['rgba(251,146,60,0.9)', 'rgba(239,68,68,0.85)', 'rgba(250,204,21,0.9)']), grav: 0, drag: 0.6, rot: 0, add: true }); }
  }
  if (c.type === 'bell' && c.sq > 0) { g.strokeStyle = 'rgba(253,224,71,0.8)'; g.lineWidth = 3; for (let i = 1; i <= 2; i++) { g.beginPath(); g.arc(c.x + 28, c.y - 40, 10 * i, -0.8, 0.8); g.stroke(); } }
  /* states */
  if (c.frozenT > 0) {
    const L = c.frozenLook, pulse = 0.5 + 0.5 * Math.sin(B.t * 8);
    if (L === 'lava') { g.fillStyle = `rgba(234,88,12,${0.75 + 0.2 * pulse})`; g.beginPath(); g.ellipse(c.x, fy - 6, 42, 22, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(250,204,21,0.9)'; g.beginPath(); g.ellipse(c.x - 8, fy - 10, 16, 8, 0, 0, 6.283); g.fill(); }
    else if (L === 'glitch') { for (let i = 0; i < 5; i++) { g.fillStyle = pick(['rgba(34,211,238,0.7)', 'rgba(240,171,252,0.7)', 'rgba(255,255,255,0.6)']); g.fillRect(c.x + rnd(-36, 20), fy - rnd(6, h), rnd(10, 30), rnd(3, 8)); } }
    else if (L === 'stars') { for (let i = 0; i < 4; i++) { const a = B.t * 6 + i * 1.571; drawStarIcon(c.x + Math.cos(a) * 28, top + 6 + Math.sin(a) * 9, 7, '#fde047'); } }
    else {
      const col = L === 'zap' ? '253,224,71' : '186,230,253';
      g.fillStyle = `rgba(${col},0.5)`; g.strokeStyle = `rgba(255,255,255,${0.7 + 0.3 * pulse})`; g.lineWidth = 3;
      roundRect(c.x - 36, fy - h - 4, 72, h + 8, 14); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c.x - 24, fy - h + 12); g.lineTo(c.x - 10, fy - h + 30); g.moveTo(c.x + 8, fy - h * 0.5); g.lineTo(c.x + 22, fy - h * 0.3); g.stroke();
    }
  }
  { const left = Math.max(c.frozenT, c.sleepT, c.hackT, c.dizzy, c.weakT || 0); if (left > 0) ringTimer(c.x, top - 22, left, c.debMax || 10); }
  if (c.immuneT > 0 && !disabled(c)) { g.strokeStyle = `rgba(187,247,208,${0.25 + 0.5 * Math.min(1, c.immuneT / 2)})`; g.lineWidth = 3; g.setLineDash([4, 7]); g.lineDashOffset = -B.t * 24; g.beginPath(); g.ellipse(c.x, fy - 2, 44, 23, 0, 0, 6.283); g.stroke(); g.setLineDash([]); }
  if (c.hackT > 0) { g.font = '700 22px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f0abfc'; g.strokeStyle = '#581c87'; g.lineWidth = 4; g.strokeText('⚠ HACKED', c.x, top - 46); g.fillText('⚠ HACKED', c.x, top - 46); }
  if ((c.slowT > 0 || B.g.catSlowT > 0) && !disabled(c) && c.type !== 'bell' && c.type !== 'guard') sprite('i_clock', c.x - 30, top + 22, 24, { rot: Math.sin(B.t * 4) * 0.2 });
  /* rank stars */
  const n = rk + 1;
  for (let i = 0; i < n; i++) drawStarIcon(c.x + (i - (n - 1) / 2) * 15, top, 7, rk === 3 ? '#f0abfc' : '#fcd34d');
  if (c.mastery) { const m = D.masteries.find(m => m.id === c.mastery); g.font = '18px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(c.x + 36, c.y - 10, 14, 0, 6.283); g.fill(); g.fillText(m.icon, c.x + 36, c.y - 9); }
  if (cheer) { g.font = '15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,251,235,0.95)'; g.beginPath(); g.arc(c.x - 34, c.y - 12, 12, 0, 6.283); g.fill(); g.fillText('🔔', c.x - 34, c.y - 11); if (c.cheer.n > 1) { g.font = '700 13px Fredoka, sans-serif'; g.fillStyle = '#7c2d12'; g.strokeStyle = '#fffbeb'; g.lineWidth = 3; g.strokeText('×2', c.x - 34, c.y + 5); g.fillText('×2', c.x - 34, c.y + 5); } }
  if (c.dizzy > 0) for (let i = 0; i < 3; i++) { const a = B.t * 5 + i * 2.09; drawStarIcon(c.x + Math.cos(a) * 26, top - 4 + Math.sin(a) * 8, 6, '#fde047'); }
  if (UI.drag && UI.drag.cat !== c && canMerge(UI.drag.cat, c)) {
    const pulse = 0.5 + 0.5 * Math.sin(B.t * 8);
    g.strokeStyle = `rgba(134,239,172,${0.6 + 0.4 * pulse})`; g.lineWidth = 5; g.beginPath(); g.ellipse(c.x, c.y + 14, 46 + pulse * 5, 28, 0, 0, 6.283); g.stroke();
  }
  if (UI.twins && UI.twins.includes(c)) { const pulse = 0.5 + 0.5 * Math.sin(B.t * 7); g.strokeStyle = `rgba(134,239,172,${0.55 + 0.4 * pulse})`; g.lineWidth = 5; g.setLineDash([9, 7]); g.beginPath(); g.ellipse(c.x, c.y + 14, 46 + pulse * 4, 27, 0, 0, 6.283); g.stroke(); g.setLineDash([]); }
}
function ringTimer(x, y, t, max) { g.fillStyle = 'rgba(30,41,59,0.8)'; g.beginPath(); g.arc(x, y, 13, 0, 6.283); g.fill(); g.strokeStyle = '#fde047'; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(t / max, 0, 1)); g.stroke(); g.font = '700 12px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(Math.ceil(t), x, y + 0.5); }

function drawUnit(u) {
  const isHero = !!u.isHero;
  const h = isHero ? 92 : (u.owner.mastery === 'knight' ? 56 : 46 + u.owner.rank * 2);
  const walk = u.walk || 0;
  const bob = Math.abs(Math.sin(walk * 12)) * 3;
  const jz = u.jz || 0;
  if (isHero && u.sel) { g.strokeStyle = `rgba(134,239,172,${0.6 + 0.3 * Math.sin(B.t * 6)})`; g.lineWidth = 4; g.beginPath(); g.ellipse(u.x, u.y + 2, 34, 14, 0, 0, 6.283); g.stroke(); }
  shadow(u.x, u.y + 2, isHero ? 52 : 30, 0.28);
  const lx = u.lunge > 0 ? u.face * 8 * (u.lunge / 0.15) : 0;
  let name = isHero ? HERO.img : 'kitten' + (u.owner.rank + 1), hh = h;
  {
    /* pose frames: idle, running frames (two for heroes, one for kittens), one attack frame */
    if (u.walk !== u._pw) { u._pw = u.walk; u._mv = B.t; }
    if (u.lunge > 0 || u.jump) u._at = B.t;
    const step = Math.floor(walk * 6.5) % 2;
    const pose = B.t - (u._at ?? -9) < 0.3 ? '_a' : B.t - (u._mv ?? -9) < 0.12 ? (isHero ? (step ? '_w2' : '_w1') : (step ? '_w' : '')) : '';
    if (pose && IMG[name + pose] && IMG[name]) { hh = h * IMG[name + pose].height / IMG[name].height; name += pose; }
  }
  sprite(name, u.x + lx, u.y + 4 - bob - jz, hh, { flip: u.face < 0, flash: u.flash, rot: u.lunge > 0 && !isHero ? u.face * 0.15 : 0 });
  if (!isHero && u.owner.mastery === 'ninja') { g.fillStyle = '#6d28d9'; g.fillRect(u.x - 12, u.y - h * 0.62 - bob, 24, 5); }
  if (!isHero && u.owner.rank >= 2 && !u.owner.mastery) { g.strokeStyle = 'rgba(147,197,253,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(u.x, u.y - h / 2 - bob, h * 0.6, 0, 6.283); g.stroke(); }
}

/* a foe passing under cover is cut off where the painted bridge, roof or log lies over it */
function polyPath(P) { g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); }
function drawFoe(f) {
  if (f.fly || !B.covers.length) return drawFoe0(f);
  const h = foeH(f), w = h * 0.7 + 30, near = B.covers.filter(c => f.x + w > c.x0 && f.x - w < c.x1 && f.y + 16 > c.y0 && f.y - h - 40 < c.y1);
  if (!near.length) return drawFoe0(f);
  g.save(); g.beginPath(); g.rect(-60, -60, WORLD_W + 120, WORLD_H + 120); near.forEach(c => polyPath(c.poly)); g.clip('evenodd');
  drawFoe0(f); g.restore();
}
function drawCovers() {
  g.save(); g.setLineDash([7, 7]); g.lineDashOffset = -B.t * 16; g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.fillStyle = 'rgba(30,20,40,0.22)';
  for (const c of B.covers) { g.beginPath(); polyPath(c.poly); g.fill(); g.stroke(); }
  g.restore();
}
/* the comic-book anger sign over an enraged boss */
function angerMark(x, y, r) {
  g.lineCap = 'round';
  for (const [col, w] of [['#fff', r * 0.75], ['#ef4444', r * 0.42]]) {
    g.strokeStyle = col; g.lineWidth = w;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25, r * 0.8, a + Math.PI - 0.85, a + Math.PI + 0.85); g.stroke(); }
  }
}
function drawFoe0(f) {
  const def = f.def, h = foeH(f);
  if (f.tunnel || f.under === 1) {       // only a moving mound of earth shows
    const wob = 1 + 0.08 * Math.sin(B.t * 16 + f.ph);
    sprite('mound', f.x, f.y + 10, 30 * wob * (f.big ? 1.8 : 1), { alpha: 0.95 });
    return;
  }
  let a = 1, sc = 1;
  if (f.dead) { const p = f.dying / 0.25; a = 1 - p; sc = 1 + p * 0.3; }
  if (f.born > 0) sc *= 1 - f.born;
  if (f.phased) a *= 0.38 + 0.1 * Math.sin(B.t * 10);
  const ph = B.t * f.speed * 0.11 + f.ph;
  let bob = f.moving ? Math.abs(Math.sin(ph)) * 4 : 0;
  let tilt = f.moving ? Math.sin(ph) * 0.07 : 0;
  let lift = 0, sy = 1;
  if (f.fly) { lift = 34 + Math.sin(B.t * 3 + f.ph) * 6; sy = 1 + Math.sin(B.t * 16 + f.ph) * 0.05; }
  if (f.balloon) { lift = 26 + Math.sin(B.t * 2 + f.ph) * 5; sy = 1; tilt = Math.sin(B.t * 2 + f.ph) * 0.06; }
  if (def.leap) bob = Math.abs(Math.sin(B.t * 5 + f.ph)) * (f.moving ? 22 : 0);
  if (f.stomp > 0) lift = Math.sin((f.stomp / 0.35) * Math.PI) * 30;
  const rolling = f.curled > 0 || (f.type === 'bigcheese' && f.bdash > 0) || (f.type === 'shellda' && f.shell > 0 && f.moving);
  if (rolling) tilt = B.t * 14 * f.face;
  shadow(f.x, f.y + 4, h * (f.fly ? 0.45 : 0.62), f.fly ? 0.18 : 0.28);
  if (def.aura && !f.dead) { g.strokeStyle = `rgba(248,113,113,${0.25 + 0.15 * Math.sin(B.t * 8)})`; g.lineWidth = 3; g.setLineDash([6, 10]); g.beginPath(); g.ellipse(f.x, f.y, def.aura.r, def.aura.r * 0.6, 0, 0, 6.283); g.stroke(); g.setLineDash([]); }
  if (f.enraged && !f.dead) {      // an angry boss: a red ring on the ground
    const p = 0.5 + 0.5 * Math.sin(B.t * 10);
    g.fillStyle = `rgba(239,68,68,${0.14 + 0.1 * p})`; g.strokeStyle = `rgba(239,68,68,${0.55 + 0.35 * p})`; g.lineWidth = 4;
    g.beginPath(); g.ellipse(f.x, f.y + 4, h * 0.55, h * 0.24, 0, 0, 6.283); g.fill(); g.stroke();
  }
  const lx = f.lunge > 0 ? f.face * 6 : 0;
  const frozen = f.freezeT > 0 || B.freezeT > 0;
  const cy0 = f.y + 6 - lift - bob;
  /* frames: idle, one walking (or flapping) frame, one attack frame */
  let name = foeImg(f), hs = h * sc;
  {
    const acting = f.act > 0 || f.dashing > 0 || f.charge > 0 || f.stomp > 0 || f.curled > 0 || f.bdash > 0 || f.repair > 0;
    const pose = f.dead || frozen || f.stunT > 0 || f.sleepT > 0 ? '' : acting ? '_a' : f.moving && (f.fly || f.balloon ? Math.floor(B.t * 7 + f.ph) : Math.floor(ph / Math.PI)) % 2 ? '_w' : '';
    if (pose && IMG[name + pose] && IMG[name]) { hs *= IMG[name + pose].height / IMG[name].height; name += pose; }
  }
  if (rolling) { g.save(); g.translate(f.x + lx, cy0 - h * sc / 2); g.rotate(tilt); const im = IMG[name]; if (im) { const w = h * sc * im.width / im.height; g.globalAlpha = a; g.drawImage(im, -w / 2, -h * sc / 2, w, h * sc); } g.restore(); g.globalAlpha = 1; }
  else sprite(name, f.x + lx, cy0, hs, { flip: f.face < 0, rot: tilt, flash: Math.max(f.flash > 0 ? 0.9 : 0, frozen ? 0.35 : 0), sy, alpha: a });
  const top = cy0 - h * sc, cy = top + h * 0.5;
  if (f.dead) return;
  if (frozen) { g.fillStyle = 'rgba(125,211,252,0.35)'; g.beginPath(); g.ellipse(f.x, top + h * 0.55, h * 0.45, h * 0.5, 0, 0, 6.283); g.fill(); }
  if (f.hat) { g.fillStyle = '#f472b6'; g.beginPath(); g.moveTo(f.x - 10, top + 8); g.lineTo(f.x + 10, top + 8); g.lineTo(f.x + 2, top - 16); g.closePath(); g.fill(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(f.x + 2, top - 16, 4, 0, 6.283); g.fill(); }
  if (f.enraged) {
    angerMark(f.x + h * 0.32, top + 10, 9 * (1 + 0.18 * Math.sin(B.t * 12)));
    if (!FXOFF.on && Math.random() < 0.25) fx({ k: 'dot', x: f.x + rnd(-h * 0.3, h * 0.3), y: f.y - rnd(8, h * 0.8), vx: 0, vy: -50, life: 0.5, size: 4, color: '#ef4444', grav: 0, drag: 0, add: true });
  }
  if (f.repair > 0) { const r = h * 0.56; g.strokeStyle = `rgba(134,239,172,${0.6 + 0.3 * Math.sin(B.t * 10)})`; g.lineWidth = 4; g.setLineDash([10, 8]); g.lineDashOffset = -B.t * 40; g.beginPath(); g.arc(f.x, cy, r, 0, 6.283); g.stroke(); g.setLineDash([]); }
  if (f.stunT > 0) for (let i = 0; i < 3; i++) { const an = B.t * 6 + i * 2.09; drawStarIcon(f.x + Math.cos(an) * h * 0.3, top + 4 + Math.sin(an) * 5, 5, '#fde047'); }
  if (f.slowT > 0 && !frozen) { g.fillStyle = 'rgba(125,211,252,0.8)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(f.x - 12 + i * 12, f.y + 2 + Math.sin(B.t * 6 + i) * 2, 3, 0, 6.283); g.fill(); } }
  if (f.poisonT > 0) { g.fillStyle = 'rgba(163,230,53,0.8)'; g.beginPath(); g.arc(f.x + h * 0.3, top + 6, 4, 0, 6.283); g.fill(); }
  if (f.lucky) { g.font = '13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🪙', f.x - h * 0.32, top + 6); }
  const hasteNow = f.auraT > 0 || f.hasteT > 0 || B.g.foeHasteT > 0 || B.g.foeRageT > 0 || f.dashing > 0 || f.bdash > 0 || (f.type === 'shellda' && f.shell > 0);
  if (hasteNow && f.moving) { g.strokeStyle = B.g.foeRageT > 0 ? 'rgba(248,113,113,0.8)' : 'rgba(255,255,255,0.7)'; g.lineWidth = 2.5; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const yy = cy - 10 + i * 10, x0 = f.x - f.face * (h * 0.45 + 4 + ((B.t * 90 + i * 9) % 14)); g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 - f.face * 12, yy); g.stroke(); } }
  if (B.g.foeInvT > 0) { g.strokeStyle = `rgba(253,186,116,${0.6 + 0.3 * Math.sin(B.t * 12)})`; g.lineWidth = 4; g.beginPath(); g.arc(f.x, cy, h * 0.6, 0, 6.283); g.stroke(); }
  /* bubbles, domes and power shields */
  if (f.shieldHits > 0 && def.hits) {
    const r = h * 0.56, pulse = 0.5 + 0.5 * Math.sin(B.t * 5 + f.ph);
    g.strokeStyle = `rgba(224,242,254,${0.55 + 0.25 * pulse})`; g.lineWidth = 2; g.beginPath(); g.arc(f.x, cy, r, 0, 6.283); g.stroke();
    for (let i = 0; i < f.shieldHits; i++) { g.fillStyle = '#e0f2fe'; g.strokeStyle = '#0369a1'; g.lineWidth = 1.5; g.beginPath(); g.arc(f.x + (i - (f.shieldHits - 1) / 2) * 9, top - 5, 3.5, 0, 6.283); g.fill(); g.stroke(); }
  }
  if (f.rechargeT > 0) { g.strokeStyle = 'rgba(134,239,172,0.9)'; g.lineWidth = 3; g.beginPath(); g.arc(f.x, top - 6, 6, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - f.rechargeT / def.recharge)); g.stroke(); }
  if (f.power > 0) {
    const r = h * 0.62; g.strokeStyle = `rgba(253,224,71,${0.7 + 0.3 * Math.sin(B.t * 9)})`; g.lineWidth = 3;
    g.beginPath(); for (let i = 0; i <= 6; i++) { const an = i * Math.PI / 3 + B.t; g.lineTo(f.x + Math.cos(an) * r, cy + Math.sin(an) * r); } g.stroke();
  }
  if (f.charge > 0) { const r = h * (0.5 + 0.3 * (1 - f.charge / 1.1)); g.strokeStyle = 'rgba(253,224,71,0.9)'; g.lineWidth = 5; g.beginPath(); g.arc(f.x, cy, r, 0, 6.283); g.stroke(); }
  if (f.shell > 0 || f.shield) {
    const pulse = 0.5 + 0.5 * Math.sin(B.t * 6), r = h * 0.62;
    const gr = g.createRadialGradient(f.x, cy, r * 0.5, f.x, cy, r);
    gr.addColorStop(0, 'rgba(165,243,252,0.05)'); gr.addColorStop(1, `rgba(103,232,249,${0.45 + 0.2 * pulse})`);
    g.fillStyle = gr; g.beginPath(); g.arc(f.x, cy, r, 0, 6.283); g.fill();
    g.strokeStyle = `rgba(207,250,254,${0.7 + 0.3 * pulse})`; g.lineWidth = 3; g.stroke();
    if (f.shield) { g.font = '700 34px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.strokeStyle = '#0e7490'; g.lineWidth = 5; g.strokeText('?', f.x, cy - r - 14); g.fillText('?', f.x, cy - r - 14); }
  }
  if (f.type === 'gold' && Math.random() < 0.3) fx({ k: 'star', x: f.x + rnd(-20, 20), y: f.y - rnd(10, 50), vx: 0, vy: -20, life: 0.5, size: 4, color: '#fde047', grav: 0, drag: 0, rot: 0, vr: 4, add: true });
  if (def.rage && f.hp < f.max * 0.7 && Math.random() < 0.25) fx({ k: 'dot', x: f.x + rnd(-10, 10), y: f.y - rnd(8, 30), vx: -f.face * 30, vy: -30, life: 0.4, size: 3, color: '#fb923c', grav: 0, drag: 0, add: true });
}
function drawFoeBar(f) {
  if (f.dead || f.hp >= f.max || f === B.boss || f.under === 1 || f.tunnel || f.cov) return;
  const h = foeH(f), lift = f.fly ? 34 : 0;
  bar(f.x, f.y - h - lift - (f.shieldHits > 0 ? 14 : 4), Math.max(28, h * 0.6), f.hp / f.max, '#4ade80');
}
function drawGift(gf) {
  const y = gf.landed ? gf.y - Math.abs(Math.sin(gf.t * 4)) * 6 : gf.fy;
  if (!gf.landed) {
    g.fillStyle = '#fef3c7'; g.strokeStyle = '#92400e'; g.lineWidth = 2;
    g.beginPath(); g.arc(gf.x, y - 80, 34, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(gf.x - 32, y - 80); g.lineTo(gf.x - 8, y - 44); g.moveTo(gf.x + 32, y - 80); g.lineTo(gf.x + 8, y - 44); g.stroke();
  } else {
    const gr = g.createRadialGradient(gf.x, y - 24, 4, gf.x, y - 24, 60);
    gr.addColorStop(0, 'rgba(253,224,71,0.5)'); gr.addColorStop(1, 'rgba(253,224,71,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(gf.x, y - 24, 60, 0, 6.283); g.fill();
    shadow(gf.x, gf.y + 2, 46, 0.25);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(gf.x, y - 26, 40, -Math.PI / 2, -Math.PI / 2 + 6.283 * (gf.life / 10)); g.stroke();
  }
  sprite('gift', gf.x, y, 56, { rot: Math.sin(gf.t * 5) * 0.08 });
}
function drawShots() {
  for (const s of B.shots) {
    const rk = s.rk || 0;
    if (s.k === 'yarn') {
      const r = (s.crit ? 10 : 7) + rk * 1.6;
      if (s.crit || rk >= 2) { g.fillStyle = rk >= 3 ? 'rgba(216,180,254,0.5)' : 'rgba(253,224,71,0.45)'; g.beginPath(); g.arc(s.x, s.y, r + 6, 0, 6.283); g.fill(); }
      g.fillStyle = s.crit ? '#fde047' : ['#f472b6', '#ec4899', '#f59e0b', '#c084fc'][rk]; g.strokeStyle = '#9d174d'; g.lineWidth = 2;
      g.beginPath(); g.arc(s.x, s.y, r, 0, 6.283); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(s.x, s.y, r * 0.6, 0.3, 2.2); g.stroke(); g.beginPath(); g.arc(s.x, s.y, r * 0.6, 3.4, 5.2); g.stroke();
    } else if (s.k === 'star') {
      const R = 10 + rk * 1.5;
      g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.fillStyle = s.poison ? '#65a30d' : ['#4b5563', '#374151', '#7c3aed', '#be185d'][rk]; g.strokeStyle = '#e5e7eb'; g.lineWidth = 1.5;
      g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 3 : R; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke(); g.restore();
    } else if (s.k === 'ice') {
      const R = 9 + rk * 2;
      g.save(); g.translate(s.x, s.y); g.rotate((s.ang || 0) + Math.PI / 2);
      if (rk >= 1) { g.fillStyle = 'rgba(186,230,253,0.45)'; g.beginPath(); g.arc(0, 0, R + 5, 0, 6.283); g.fill(); }
      g.fillStyle = s.freeze ? '#fff' : '#bae6fd'; g.strokeStyle = '#0369a1'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -R * 1.3); g.lineTo(R * 0.6, 0); g.lineTo(0, R * 0.9); g.lineTo(-R * 0.6, 0); g.closePath(); g.fill(); g.stroke(); g.restore();
    } else if (s.k === 'coin') {
      const R = 7 + rk * 1.2, w = Math.abs(Math.cos(s.rot)) * R + 1.5;
      g.fillStyle = '#fde047'; g.strokeStyle = '#a16207'; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y, w, R, 0, 0, 6.283); g.fill(); g.stroke();
    } else if (s.k === 'pot') {
      if (s.t < 0) continue;
      const p = s.t / s.dur, x = lerp(s.sx, s.tx, p), y = lerp(s.sy, s.ty, p) - Math.sin(p * Math.PI) * 140;
      shadow(lerp(s.sx, s.tx, p), lerp(s.sy, s.ty, p), 22 * (0.6 + p * 0.4), 0.2);
      g.save(); g.translate(x, y); g.rotate(s.rot);
      const ice = s.cat.mastery === 'freeze', big = (s.cat.mastery === 'giant' ? 1.5 : 1) * (1 + rk * 0.12);
      g.scale(big, big);
      g.fillStyle = ['#9ca3af', '#9ca3af', '#fbbf24', '#f472b6'][rk]; g.strokeStyle = '#374151'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, 2, 13, 10, 0, 0, Math.PI); g.lineTo(-13, -4); g.lineTo(13, -4); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = ice ? '#bae6fd' : '#fb923c'; g.beginPath(); g.ellipse(0, -4, 13, 4, 0, 0, 6.283); g.fill(); g.stroke();
      g.strokeStyle = '#374151'; g.beginPath(); g.moveTo(-13, -2); g.lineTo(-18, -4); g.moveTo(13, -2); g.lineTo(18, -4); g.stroke();
      g.restore();
    } else if (s.k === 'ball') {
      if (s.t < 0) continue;
      const p = s.t / s.dur, x = lerp(s.sx, s.tx, p), y = lerp(s.sy, s.ty, p) - Math.sin(p * Math.PI) * 170, R = 9 + rk * 2.2;
      shadow(lerp(s.sx, s.tx, p), lerp(s.sy, s.ty, p), 26 * (0.6 + p * 0.4), 0.22);
      if (rk >= 2) { g.fillStyle = rk >= 3 ? 'rgba(251,146,60,0.6)' : 'rgba(250,204,21,0.45)'; g.beginPath(); g.arc(x, y, R + 7, 0, 6.283); g.fill(); }
      g.fillStyle = '#1f2937'; g.strokeStyle = '#111827'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R, 0, 6.283); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(x - R * 0.35, y - R * 0.35, R * 0.28, 0, 6.283); g.fill();
      if (Math.random() < 0.7) fx({ k: 'puff', x, y, vx: 0, vy: 0, life: 0.3, size: 5 + rk * 2, color: 'rgba(120,113,108,0.5)', grav: 0, drag: 0 });
    } else if (s.k === 'lob') {
      const c = s.cat, p = s.t / s.dur, x = lerp(s.sx, c.x, p), y = lerp(s.sy, c.y - 40, p) - Math.sin(p * Math.PI) * 150;
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(c.x, c.y + 10, 30 * p, 14 * p, 0, 0, 6.283); g.fill();
      if (s.kind === 'lava') { g.fillStyle = 'rgba(251,146,60,0.5)'; g.beginPath(); g.arc(x, y, 20, 0, 6.283); g.fill(); g.fillStyle = '#ea580c'; g.strokeStyle = '#7c2d12'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 12, 0, 6.283); g.fill(); g.stroke(); g.fillStyle = '#fde047'; g.beginPath(); g.arc(x - 3, y - 3, 5, 0, 6.283); g.fill(); }
      else if (s.kind === 'trash') { g.save(); g.translate(x, y); g.rotate(s.t * 9); g.fillStyle = '#a8a29e'; g.strokeStyle = '#44403c'; g.lineWidth = 2; roundRect(-11, -14, 22, 28, 4); g.fill(); g.stroke(); g.fillStyle = '#78716c'; g.fillRect(-14, -18, 28, 6); g.strokeRect(-14, -18, 28, 6); g.beginPath(); g.moveTo(-4, -8); g.lineTo(-4, 9); g.moveTo(4, -8); g.lineTo(4, 9); g.stroke(); g.restore(); }
      else if (s.kind === 'sting') { g.save(); g.translate(x, y); g.rotate(Math.atan2(c.y - 40 - s.sy, c.x - s.sx)); g.fillStyle = '#fde047'; g.strokeStyle = '#854d0e'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -7); g.lineTo(-3, 0); g.lineTo(-8, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      else { g.save(); g.translate(x, y); g.rotate(Math.atan2(c.y - 40 - s.sy, c.x - s.sx)); g.fillStyle = '#ef4444'; g.strokeStyle = '#7f1d1d'; g.lineWidth = 2; roundRect(-14, -10, 28, 20, 8); g.fill(); g.stroke(); g.fillStyle = '#9ca3af'; g.fillRect(-26, -6, 12, 12); g.restore(); if (Math.random() < 0.8) fx({ k: 'glow', x, y, vx: 0, vy: 0, life: 0.3, size: 14, color: 'rgba(251,146,60,0.8)', grav: 0, drag: 0, rot: 0, add: true }); }
    } else if (s.k === 'drop') {
      if (s.t < 0) continue;
      const p = s.t / s.dur, x = s.x + 60 * (1 - p), y = s.y - 320 * (1 - p);
      g.fillStyle = '#f472b6'; g.strokeStyle = '#9d174d'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 6.283); g.fill(); g.stroke();
      if (Math.random() < 0.6) fx({ k: 'dot', x, y, vx: 0, vy: 0, life: 0.2, size: 3, color: '#fbcfe8', grav: 0, drag: 0 });
    } else if (s.k === 'meteor') {
      if (s.t < 0) continue;
      const p = Math.min(1, s.t / s.dur), x = lerp(s.sx, s.tx, p), y = lerp(s.sy, s.ty, p);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(s.tx, s.ty, s.r * p, s.r * 0.55 * p, 0, 0, 6.283); g.fill();
      const ang = Math.atan2(s.ty - s.sy, s.tx - s.sx);
      g.save(); g.translate(x, y); g.rotate(ang - Math.PI * 0.75);
      const im = IMG.meteor, sz = s.mega ? 120 : 96;
      if (im) g.drawImage(im, -sz / 2, -sz / 2, sz, sz * im.height / im.width);
      g.restore();
    }
  }
}
function drawBolts() {
  for (const b of B.bolts) {
    const a = (1 - b.t / b.life) * (0.7 + 0.3 * Math.random()), col = b.col || '147,197,253';
    const pass = (w, c) => { g.strokeStyle = c; g.lineWidth = w * b.w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); b.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    pass(14, `rgba(${col},${0.25 * a})`);
    pass(6, `rgba(${col},${0.7 * a})`);
    pass(2.2, `rgba(255,255,255,${a})`);
  }
}
/* Astro Cat lasers: thicker and whiter as they heat up */
function drawBeams() {
  for (const c of B.cats) {
    const t = c.beam; if (!t || t.dead) continue;
    const heat = c.heat || 0, rk = c.rank, h = catH(c.type, rk);
    const x0 = c.x + 18 * c.face, y0 = c.y + 16 - h * 0.72, x1 = t.x, y1 = t.y - foeH(t) * 0.5 - (t.fly ? 30 : 0);
    const w = 3 + heat * 5 + rk * 1.5, fl = 0.8 + 0.2 * Math.random();
    const col = ['34,211,238', '34,211,238', '129,140,248', '244,114,182'][rk];
    g.lineCap = 'round';
    g.strokeStyle = `rgba(${col},${0.3 * fl})`; g.lineWidth = w * 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = `rgba(${col},${0.8 * fl})`; g.lineWidth = w * 1.3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${0.6 + 0.4 * heat})`; g.lineWidth = w * 0.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const gr = g.createRadialGradient(x1, y1, 0, x1, y1, 14 + heat * 14); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x1, y1, 14 + heat * 14, 0, 6.283); g.fill();
    if (Math.random() < 0.3 + heat * 0.4) fx({ k: 'spark', x: x1, y: y1, vx: rnd(-160, 160), vy: rnd(-160, 60), life: 0.25, size: 3 + rk, color: '#a5f3fc', grav: 300, drag: 1, add: true });
  }
}
// flag grows on small screens so it stays a comfy tap target
const flagK = () => clamp(0.75 / view.s, 1, 1.6);
function drawFlags() {
  if (!B.canCall || B.state === 'won' || B.state === 'lost') return;
  const next = B.rounds[B.w + 1]; if (!next) return;
  const bonus = B.w >= 0 ? earlyBonus() : 0;
  for (const fl of B.flags) {
    const pulse = 1 + 0.06 * Math.sin(B.t * 6), k = flagK();
    const x = fl.x, y = fl.y - 6;
    g.save(); g.translate(x, y); g.scale(pulse * k, pulse * k);
    const gr = g.createRadialGradient(0, -30, 4, 0, -30, 64); gr.addColorStop(0, 'rgba(253,224,71,0.55)'); gr.addColorStop(1, 'rgba(253,224,71,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, -30, 64, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(60,30,20,0.7)'; g.beginPath(); g.arc(0, -34, 34, 0, 6.283); g.fill();
    if (isFinite(B.nextT)) { const p = B.nextT / B.nextMax; g.strokeStyle = '#fde047'; g.lineWidth = 6; g.beginPath(); g.arc(0, -34, 30, -Math.PI / 2, -Math.PI / 2 + 6.283 * clamp(p, 0, 1)); g.stroke(); }
    g.strokeStyle = '#78350f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, -6); g.lineTo(-10, -62); g.stroke();
    const wv = Math.sin(B.t * 6) * 4;
    g.fillStyle = '#f97316'; g.strokeStyle = '#7c2d12'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(-8, -60); g.quadraticCurveTo(8, -64 + wv, 24, -56); g.quadraticCurveTo(10, -46 - wv, 24, -36); g.quadraticCurveTo(8, -40 + wv, -8, -38); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(8, -48, 4, 0, 6.283); g.fill();
    /* reward for starting early */
    if (bonus > 0 && fl === B.flags[0]) {
      const txt = '+' + bonus; g.font = '700 15px Fredoka, sans-serif'; const tw = g.measureText(txt).width + 30;
      g.fillStyle = '#166534'; g.strokeStyle = '#fff'; g.lineWidth = 2; roundRect(-tw / 2, -92, tw, 22, 11); g.fill(); g.stroke();
      const im = IMG.coin; if (im) g.drawImage(im, -tw / 2 + 3, -90, 18, 18);
      g.fillStyle = '#fde047'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, -tw / 2 + 23, -80.5);
    }
    g.restore();
    const types = []; next.forEach(gr2 => { const t = gr2.type; const e = types.find(o => o.t === t); if (e) e.n += gr2.n; else types.push({ t, n: gr2.n, boss: !!gr2.boss }); });
    const w = types.length * 38 + 10;
    let px = clamp(x, w / 2 + 6, WORLD_W - w / 2 - 6), py = y + 22 + 8 * k;
    if (py > WORLD_H - 30) py = y - 80 * k - 56;
    g.fillStyle = 'rgba(60,30,20,0.78)'; roundRect(px - w / 2, py - 18, w, 40, 14); g.fill();
    types.forEach((o, i) => {
      const ix = px - w / 2 + 24 + i * 38;
      sprite(FOES[o.t].img, ix, py + 12, o.boss ? 30 : 26);
      g.font = '700 12px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fde047'; g.fillText(o.boss ? '!!' : '×' + o.n, ix + 10, py + 16);
    });
  }
}
function drawDrag(d) {
  const c = d.cat;
  sprite(catImg(c.type, c.rank), d.x, d.y + 30, catH(c.type, c.rank) * 1.06, { alpha: 0.85 });
}
