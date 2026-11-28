/* Whisker Word Defense v3 — UI: screens, HUD, mentor, ring menu, tutorial, word cards, input, main loop */
'use strict';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
let screen = 'loading';
let pendingCoins = 0, pendingGems = 0;
const overlays = new Set();
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const seenN = k => SAVE.seen[k] || 0;
const bumpSeen = k => { SAVE.seen[k] = seenN(k) + 1; persist(); };
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const SKILL_LBL = { meteor: 'Meteor', nap: 'Nap', catnip: 'Catnip', yarn: 'Yarn', rush: 'Rush', tornado: 'Wind', fish: 'Fish', thunder: 'Thunder' };
const POSE = { point: 'mochi_point', cheer: 'mochi_cheer', worry: 'mochi_worry', tea: 'mochi' };
const goalsNow = () => [B.stats.leaked === 0, B.stats.wrong === 0, B.tut || B.clock <= B.S.par];

const UI = {
  preview: null, drag: null, highlightPad: null, ring: null, aim: null, queue: [], twins: null, mAt: null, hintFx: null,

  /* ---------- HUD ---------- */
  hud(bump) {
    if (!B) return;
    const R = B.rounds.length;
    $('vHeart').textContent = B.hearts;
    $('vCoin').textContent = Math.max(0, B.coins - pendingCoins);
    $('vGem').textContent = Math.max(0, (SAVE.gems || 0) - pendingGems);
    $('vWave').textContent = B.w < 0 ? B.S.name : (B.w === R - 1 ? 'Boss Round' : 'Round ' + (B.w + 1) + ' / ' + R);
    $('bSpeed').textContent = B.speed === 1 ? '1×' : '2×';
    if (bump) { const c = $('cCoin'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  },
  heartHit() { const c = $('cHeart'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); },
  coinFly(wx, wy, n) {
    if (SIM.on) return;
    const [sx, sy] = toScreen(wx, wy);
    const tgt = $('cCoin').getBoundingClientRect();
    if (document.querySelectorAll('.cfly').length > 18) { UI.hud(true); Audio2.sfx('coin'); return; }
    pendingCoins += n;
    const im = el('img', 'cfly'); im.src = 'img/coin.webp';
    Object.assign(im.style, { position: 'fixed', left: '0', top: '0', width: '28px', height: '28px', zIndex: 15, pointerEvents: 'none' });
    document.body.appendChild(im);
    const tx = tgt.left + 18, ty = tgt.top + 8, mx = (sx + tx) / 2 + rnd(-60, 60), my = Math.min(sy, ty) - 80;
    const a = im.animate([
      { transform: `translate(${sx - 14}px,${sy - 14}px) scale(.6)` },
      { transform: `translate(${sx - 14}px,${sy - 44}px) scale(1.1)`, offset: 0.2 },
      { transform: `translate(${mx - 14}px,${my - 14}px) scale(1)`, offset: 0.55 },
      { transform: `translate(${tx - 14}px,${ty - 14}px) scale(.7)` }
    ], { duration: 750, easing: 'ease-in' });
    const done = () => { im.remove(); pendingCoins = Math.max(0, pendingCoins - n); UI.hud(true); Audio2.sfx('coin'); };
    a.onfinish = done; a.oncancel = done;
  },
  gemFly(wx, wy, n) {
    if (SIM.on) return;
    const [sx, sy] = toScreen(wx, wy), tgt = $('cGem').getBoundingClientRect();
    floatText(wx, wy - 26, '+' + n, { size: 22, color: '#67e8f9' });
    pendingGems += n;
    const im = el('img', 'cfly'); im.src = 'img/gem.webp';
    Object.assign(im.style, { position: 'fixed', left: '0', top: '0', width: '34px', height: '32px', zIndex: 15, pointerEvents: 'none' });
    document.body.appendChild(im);
    const tx = tgt.left + 18, ty = tgt.top + 10, mx = (sx + tx) / 2 + rnd(-40, 40), my = Math.min(sy, ty) - 110;
    const a = im.animate([
      { transform: `translate(${sx - 17}px,${sy - 16}px) scale(.5)` },
      { transform: `translate(${sx - 17}px,${sy - 60}px) scale(1.5)`, offset: 0.25 },
      { transform: `translate(${mx - 17}px,${my - 16}px) scale(1.2)`, offset: 0.6 },
      { transform: `translate(${tx - 17}px,${ty - 16}px) scale(.7)` }
    ], { duration: 1000, easing: 'ease-in' });
    const done = () => { im.remove(); pendingGems = Math.max(0, pendingGems - n); UI.hud(); const c = $('cGem'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); Audio2.sfx('ding'); };
    a.onfinish = done; a.oncancel = done;
  },
  bossBar() {
    const f = B && B.boss;
    $('bossBar').hidden = !f || f.dead;
    $('vWave').hidden = !!f && !f.dead; // the boss bar takes the round pill's spot, so it covers less road
    if (f && !f.dead) { $('bossImg').src = 'img/' + f.def.img + '.webp'; $('bossName').textContent = f.def.name; }
  },
  banner(title, sub, boss) {
    if (SIM.on) return;
    const b = $('banner'); b.hidden = true; void b.offsetWidth;
    $('bnTitle').textContent = title; $('bnSub').textContent = sub || '';
    b.classList.toggle('boss', !!boss); b.hidden = false;
    clearTimeout(b._t); b._t = setTimeout(() => b.hidden = true, 2400);
  },
  toast(title, line, img = 'star') {
    if (SIM.on) return;
    const t = $('toast'); t.hidden = true; void t.offsetWidth;
    $('tImg').src = 'img/' + img + '.webp'; $('tTitle').textContent = title; $('tLine').textContent = line || '';
    t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => t.hidden = true, 2400);
  },
  quip(c) { if (!c || B.state !== 'wave') return; floatText(c.x, c.y - 110, pick(QUIPS), { size: 17, color: '#fff', stroke: '#7c2d12', life: 1.3, vy: -25, grav: 0 }); if (Math.random() < 0.5) Audio2.sfx('meow'); },

  /* ---------- mentor & hand ----------
     at: a function returning the screen point she is talking about ([x, y] or [x, y, 'L'|'R']). She stands beside it. */
  say(text, dur, at, pose) {
    if (SIM.on) return;
    const m = $('mentor');
    UI.mAt = at || null;
    $('mImg').src = 'img/' + (POSE[pose] || (at ? POSE.point : POSE.tea)) + '.webp';
    $('mText').textContent = text; m.hidden = true; void m.offsetWidth; m.hidden = false;
    placeMentor();
    clearTimeout(m._t); if (dur) m._t = setTimeout(() => { m.hidden = true; }, dur * 1000);
  },
  hush() { $('mentor').hidden = true; clearTimeout($('mentor')._t); },
  point(fn) { UI.handFn = fn; UI.handDrag = null; $('hand').hidden = !fn; },
  pointDrag(fromFn, toFn) { UI.handFn = null; UI.handDrag = { fromFn, toFn, t: 0 }; $('hand').hidden = false; },
  unpoint() { UI.handFn = null; UI.handDrag = null; $('hand').hidden = true; },
  /* a short lesson shown only the first `max` times */
  hint(key, text, o = {}) {
    if (SIM.on || TUT.active || seenN('hint:' + key) >= (o.max || 1)) return false;
    bumpSeen('hint:' + key);
    const dur = o.dur || 4;
    UI.say(text, dur, o.at, o.pose);
    if (o.hand && o.at) UI.point(o.at);
    UI.hintFx = { until: performance.now() + dur * 1000, hand: !!o.hand, pad: o.pad, twins: o.twins };
    if (o.pad != null) UI.highlightPad = o.pad;
    if (o.twins) UI.twins = o.twins;
    return true;
  },

  /* ---------- events from battle ---------- */
  onEvent(name, data) {
    tutEvent(name, data);
    if (name === 'build' || name === 'merge' || name === 'train' || name === 'sell' || name === 'move') clearHint();
    if (TUT.active || SIM.on) return;
    const flagScr = () => { const f = B.flags[0]; return toScreen(f.x, f.y - 6 - 34 * flagK()); };
    switch (name) {
      case 'gold': UI.say(MOCHI.gold, 2.5, null, 'cheer'); break;
      case 'gift': setTimeout(() => { const gf = B && B.gifts[B.gifts.length - 1]; if (gf) UI.hint('gift', MOCHI.gift, { at: () => toScreen(gf.x, gf.y - 40), dur: 3.5, hand: true }); }, 900); break;
      case 'build': if (data.type === 'bell') UI.hint('bell', MOCHI.bell, { at: () => toScreen(data.cat.x, data.cat.y - 40), dur: 4.5, max: 2 }); break;
      case 'canCall': if (!B.tut && B.w >= 1) UI.hint('early', MOCHI.early, { at: flagScr, dur: 4.5, max: 2 }); break;
      case 'waveStart':
        clearHint();
        if (data.sc) {            // she always warns about a shortcut round
          const T = B.sc[0], first = !seenN('hint:shortcut'); bumpSeen('hint:shortcut');
          UI.say(first ? MOCHI.shortcut : MOCHI.shortcut2, first ? 6.5 : 4.5, () => toScreen(T.a.x, T.a.y - 6), 'worry');
        } else if (data.mid) UI.hint('mid', MOCHI.mid, { pose: 'worry', max: 2 });
        else if (B.hero && data.w === 0) setTimeout(() => B && B.hero && UI.hint('hero', MOCHI.hero, { at: () => toScreen(B.hero.x, B.hero.y - 60), dur: 4.5, hand: true }), 1500);
        break;
      case 'dark': setTimeout(() => B && B.g.darkT > 2 && UI.hint(data.fog ? 'smog' : 'dark', data.fog ? MOCHI.smog : MOCHI.dark, { pose: 'worry', dur: 4.5, max: 3 }), 1300); break;
      case 'enrage': UI.hint('enrage', MOCHI.enrage, { at: () => data.f.dead ? null : toScreen(data.f.x, data.f.y - 60), pose: 'worry', dur: 4, max: 2 }); break;
      case 'cover': UI.hint('cover', MOCHI.cover, { at: () => data.f.dead ? null : toScreen(data.f.x, data.f.y - 40), pose: 'worry', dur: 4.5, max: 3 }); break;
      case 'burrow': UI.hint('shrew', MOCHI.shrew, { at: () => data.f.dead ? null : toScreen(data.f.x, data.f.y - 16), pose: 'worry', max: 2 }); break;
      case 'punish': UI.hint('wrong', MOCHI.wrong, { pose: 'worry', dur: 3.5, max: 2 }); break;
      case 'merge': if (data.cat.rank === 2 && B.cats.some(c => c !== data.cat && c.type === data.cat.type && c.rank === 2)) UI.hint('merge4', MOCHI.merge4, { at: () => toScreen(data.cat.x, data.cat.y - 40) }); break;
    }
  },
  newFoe(type) {
    if (SIM.on) return;
    const D = FOES[type], chips = [];
    const flags = [['fly', '✈️ Flies'], ['armor', '🛡️ Hard shell'], ['heal', '💚 Heals friends'], ['split', '✂️ Splits'], ['burrow', '🕳️ Digs under'], ['hits', '🫧 Blocks hits'], ['aura', '🥁 Speeds up friends'],
      ['balloon', '🎈 Floats'], ['phase', '🌫️ Turns to gas'], ['dodge', '💨 Hard to hit'], ['bomb', '☣️ Acid pop'], ['rage', '😡 Gets faster'], ['curl', '🪨 Rolls up'], ['leap', '🐸 Hops over guards'],
      ['evade', '💨 Dodges once'], ['net', '😵 Bites back'], ['blink', '✨ Blinks forward'], ['mres', '🔮 Resists magic'], ['dash', '⚡ Dashes'], ['slowImmune', '🧈 Can’t be slowed']];
    for (const [k, t] of flags) if (D[k] && chips.length < 2) chips.push(t);
    if (D.tip) chips.push(D.tip);
    showCard({ img: D.img, tag: 'NEW FOE!', tagCls: 'foe', title: D.name, line: D.line, chips, buttons: [{ label: 'Got it!', cls: 'green' }] });
  },
  bossIntro(f) {
    UI.bossBar();
    if (SIM.on) return;
    if (SAVE.seen['boss:' + f.type]) { UI.banner(f.def.name, f.def.line, true); return; }
    SAVE.seen['boss:' + f.type] = 1; persist();
    showCard({ img: f.def.img, tag: f.boss ? 'BOSS!' : 'MID-BOSS!', tagCls: 'boss', title: f.def.name, line: f.def.line, buttons: [{ label: 'Bring it on!', cls: '' }] });
  },
  bossShield(f) {
    const ask = () => askWord({ title: 'Break the shield!', icon: 'bolt', sub: seenN('hint:shieldQ') <= 3 ? MOCHI.shieldSub : '', good: 'Shield shattered!' }, right => {
      if (!B || f.dead) return;
      if (right) breakShield(f, true); else { f.shieldBreakAt = B.t + 6; punish(); }
    });
    if (SIM.on) ask(); else { bumpSeen('hint:shieldQ'); setTimeout(ask, 500); }
  },
  mastery(c) {
    const D = CATS[c.type];
    c.masteryAsked = B.w;
    askWord({ title: 'Mastery Challenge!', icon: 'star', good: 'Mastery unlocked!' }, right => {
      if (!B || !B.cats.includes(c) || c.rank < 3) return;
      if (!right) { punish(); return; }
      const choose = m => { c.mastery = m.id; c.flash = 1; B.linkT = 0; if (c.type === 'guard') syncKittens(c, true); burst(c.x, c.y - 50, 30, { k: 'star', colors: ['#fde047', '#fff'], min: 100, max: 300 }); Audio2.sfx('merge'); floatText(c.x, c.y - 120, m.name + '!', { size: 26, color: '#fde047', life: 1.3 }); };
      if (SIM.on) { choose(D.masteries[0]); return; }
      showCard({ img: catImg(c.type, 3), tag: 'MASTERY', tagCls: 'win', title: 'Choose a form', line: D.name + ' ★★★★',
        choices: D.masteries.map(m => ({ icon: m.icon, label: m.name, line: m.line, fn: () => choose(m) })) });
    });
  },
  /* island hazard: answer right to stop it */
  hazard(id) {
    const H = HAZARDS[id];
    B.g.alarm = 2.5; Audio2.sfx('siren');
    askWord({ title: H.icon + ' ' + H.name + '! ' + H.ask, icon: 'i_warn', warn: true, sub: SIM.on || seenN('hint:hazard') >= 3 ? '' : MOCHI.hazard, good: 'Danger stopped! +15 coins' }, right => {
      if (!B) return;
      if (right) { addCoins(15, 640, 300); UI.toast('Phew! Danger stopped', H.name + ' · +15 coins', 'star'); Audio2.sfx('ding'); }
      else { applyHazard(id); UI.toast(H.icon + ' ' + H.name + '!', H.bad, 'i_warn'); }
    });
    if (!SIM.on) bumpSeen('hint:hazard');
  },
  quiz() {
    askWord({ title: 'Pop quiz!', icon: 'star', sub: 'Right: +25 coins', good: '+25 coins!' }, right => {
      if (!B) return;
      if (right) { addCoins(25, 640, 300); UI.toast('Clever cat!', '+25 coins', 'coin'); } else punish();
    });
  },
  victory() {
    if (SIM.on) return;
    if (wordOpen) { UI.queue = []; setTimeout(() => B && B.state === 'won' && UI.victory(), 500); return; }
    const I = B.isl, s = B.lv, ii = B.ii, S = B.S, G = goalsNow();
    const mask = (G[0] ? 1 : 0) | (G[1] ? 2 : 0) | (G[2] ? 4 : 0);
    const before = unlockSnapshot();
    const arr = SAVE.st[I.id] || (SAVE.st[I.id] = [0, 0, 0, 0, 0, 0]);
    arr[s] = (arr[s] || 0) | mask; SAVE.clear[I.id] = Math.max(cleared(I.id), s + 1); persist();
    const fresh = unlockSnapshot().filter(k => !before.includes(k));
    /* diamonds: what the foes dropped plus a prize for the win and for each star */
    const bonus = GEM.win[s] + GEM.star * G.filter(Boolean).length, won = B.gems + bonus;
    addGems(bonus);
    Audio2.stinger('win');
    G.forEach((ok, i) => ok && setTimeout(() => Audio2.sfx('star'), 500 + i * 300));
    const go = fn => () => showUnlocks(fresh.slice(), fn);
    const btns = [{ label: 'Islands', cls: 'plain', fn: go(() => showSea()) }];
    if (s < 5) btns.push({ label: 'Next ▶', cls: 'green', fn: go(() => { showSea(); openIsle(ii, s + 1); }) });
    if (!B.tut) btns.push({ label: `▶ Ad: double 💎 (+${won})`, cls: 'ad', keep: true, fn: btn => showAd('Double diamonds: +' + won + ' 💎', () => { addGems(won); btn.remove(); const c = document.querySelector('#cChips .gem'); if (c) c.textContent = '💎 +' + won * 2 + ' diamonds'; UI.toast('Diamonds doubled!', '+' + won + ' 💎 more', 'gem'); }) });
    const chips = [[G[0], '❤️ No hearts lost'], [G[1], '📚 No wrong answers'], [G[2], '⏱️ Won in ' + fmtTime(S.par)]].map(([ok, t]) => ({ cls: ok ? 'ok' : 'no', t: t + (ok ? ' ✓' : ' ✗') }));
    chips.push({ cls: 'gem', t: '💎 +' + won + ' diamonds' });
    showCard({ starMask: mask, tag: 'VICTORY!', tagCls: 'win', title: S.name, line: `English ${S.cefr}: ${B.stats.right} right, ${B.stats.wrong} wrong`, chips, buttons: btns, noResume: true });
  },
  defeat() {
    if (SIM.on) return;
    if (wordOpen) { UI.queue = []; setTimeout(() => B && B.state === 'lost' && UI.defeat(), 500); return; }
    Audio2.stinger('lose');
    const ii = B.ii, s = B.lv, tut = B.tut, kept = B.gems;
    const btns = [{ label: 'Retry', cls: 'green', fn: () => { if (tut) startStage(ii, s); else { showSea(); openIsle(ii, s); } } }, { label: 'Islands', cls: 'plain', fn: () => showSea() }];
    if (!B.tut && !B.continueUsed) btns.unshift({ label: '▶ Ad: continue +5 ❤', cls: 'ad', fn: () => showAd('Continue with 5 hearts', () => {
      B.continueUsed = true; B.hearts = 5; B.state = B.w >= 0 ? 'wave' : 'build'; B.paused = false;
      for (const f of B.foes) if (!f.dead && !f.big && dist(f.x, f.y, ...pathEnd(f)) < 260) { f.dead = true; puff(f.x, f.y, 6); }
      UI.hud(); Audio2.play(B.boss && B.boss.boss ? 'boss' : B.S.music);
    }) });
    showCard({ img: 'mochi_worry', tag: 'OH NO!', tagCls: 'boss', title: 'The mice got the cakes!', line: pick(['Try more cats on the corners.', 'Merge twins for stronger cats.', 'Train your cats in the Shop.']), chips: kept ? [{ cls: 'gem', t: '💎 +' + kept + ' kept' }] : [], buttons: btns, noResume: true });
  }
};
function pathEnd(f) { const P = B.paths[f.pi]; const p = P.pts[P.pts.length - 1]; return [p[0], p[1]]; }
function rectCenter(e) { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
function clearHint() {
  if (!UI.hintFx) return;
  const h = UI.hintFx; UI.hintFx = null;
  if (TUT.active) return;
  if (h.hand) UI.unpoint();
  if (h.pad != null && UI.highlightPad === h.pad) UI.highlightPad = null;
  if (h.twins) { UI.twins = null; UI.unpoint(); }
}

/* the mentor stands beside the thing she is pointing at, never on top of it */
function placeMentor() {
  const m = $('mentor'); if (m.hidden) return;
  const pad = 6, vw = view.w, vh = view.h;
  let p = null;
  if (UI.mAt) { try { p = UI.mAt(); } catch (e) { p = null; } }
  if (!p) {
    if (m.className !== 'free') m.className = 'free';
    m.style.transform = `translate(${pad}px,${Math.round(vh - m.offsetHeight - pad)}px)`;
    return;
  }
  if (m.className === 'free') m.className = 'L';
  const im = $('mImg'), bub = $('mText'), iw = im.offsetWidth || 110, ih = im.offsetHeight || 140, bw = bub.offsetWidth, bh = bub.offsetHeight, gap = 20 * view.ui;
  const roomL = p[0] - gap - iw - pad, roomR = vw - (p[0] + gap + iw) - pad;
  let side = p[2] || 'L';
  if ((side === 'L' ? roomL : roomR) < 0) side = (side === 'L' ? roomR : roomL) >= 0 ? (side === 'L' ? 'R' : 'L') : (roomL > roomR ? 'L' : 'R');
  if (m.className !== side) m.className = side;
  const x = clamp(side === 'L' ? p[0] - gap - iw : p[0] + gap, pad, vw - iw - pad);
  const y = clamp(p[1] - ih * 0.36, Math.min(pad + bh + 14 * view.ui, vh - ih - pad), vh - ih - pad);
  // the speech bubble leans away from the target and stays on screen
  const bx = clamp(side === 'L' ? iw - bw : 0, pad - x, Math.max(pad - x, vw - pad - bw - x));
  bub.style.setProperty('--bx', Math.round(bx) + 'px'); bub.style.setProperty('--tail', Math.round(clamp(iw / 2 - bx, 20, bw - 20)) + 'px');
  m.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}

/* ---------- generic card ---------- */
const cardQ = [];
function showCard(o) {
  if (SIM.on) return;
  if (overlays.has('card')) { cardQ.push(o); return; }
  const ov = $('card');
  ov.classList.toggle('top', screen !== 'battle'); $('cPic').hidden = !!o.noPic;
  $('cPic').innerHTML = ''; $('cPic').classList.toggle('st', o.starMask != null);
  if (o.starMask != null) { const r = el('div', 'starrow'); for (let i = 0; i < 3; i++) { const s = el('i', (o.starMask >> i) & 1 ? '' : 'off', '⭐'); s.style.animationDelay = (0.4 + i * 0.3) + 's'; r.appendChild(s); } $('cPic').appendChild(r); }
  else if (o.img) { const im = el('img', o.imgCls || ''); im.src = 'img/' + o.img + '.webp'; $('cPic').appendChild(im); }
  else if (o.emoji) $('cPic').appendChild(el('div', 'em', o.emoji));
  $('cTag').textContent = o.tag || ''; $('cTag').className = 'ctag ' + (o.tagCls || ''); $('cTag').hidden = !o.tag;
  $('cTitle').textContent = o.title || ''; $('cLine').textContent = o.line || ''; $('cLine').hidden = !o.line;
  $('cChips').innerHTML = (o.chips || []).map(c => typeof c === 'string' ? `<span>${c}</span>` : `<span class="${c.cls}">${c.t}</span>`).join('');
  const ex = $('cExtra'); ex.innerHTML = '';
  if (o.choices) {
    const row = el('div', 'choices');
    o.choices.forEach(ch => { const b = el('button', 'choice', `<i>${ch.icon}</i><b>${ch.label}</b><span>${ch.line}</span>`); if (ch.off) b.classList.add('off'); b.onclick = () => { closeCard(); ch.fn(); }; row.appendChild(b); });
    ex.appendChild(row);
  }
  if (o.toggles) ex.appendChild(o.toggles);
  const bt = $('cBtns'); bt.innerHTML = '';
  (o.buttons || []).forEach(b => {
    const e = el('button', 'big sm ' + (b.cls || ''), b.label);
    e.onclick = () => { Audio2.sfx('tap'); if (!b.keep) closeCard(o.noResume); if (b.fn) b.fn(e); };
    bt.appendChild(e);
  });
  ov.hidden = false; overlays.add('card');
  if (B && screen === 'battle') B.paused = true;
  Audio2.sfx('pop');
}
function closeCard(noResume) {
  $('card').hidden = true; overlays.delete('card');
  if (cardQ.length) { const nx = cardQ.shift(); setTimeout(() => showCard(nx), 160); return; }
  if (B && screen === 'battle' && !noResume && !overlays.size) B.paused = false;
}
/* what a win just opened: cats, skills, the hero, the next island */
function unlockSnapshot() {
  const out = [];
  UNLOCKS.forEach(u => { if (unlockOpen(u)) out.push(u.k + ':' + u.id); });
  ISLANDS.forEach((I, i) => { if (islandOpen(i)) out.push('isl:' + I.id); });
  return out;
}
function showUnlocks(list, then) {
  if (!list.length) { then(); return; }
  const [k, id] = list.shift().split(':'), next = () => showUnlocks(list, then);
  Audio2.sfx('unlock');
  if (k === 'cat') { const D = CATS[id]; showCard({ img: catImg(id, 0), tag: 'NEW CAT!', tagCls: 'cat', title: D.name, line: D.line, chips: [D.roleIcon + ' ' + D.role, '🐾 Add it in Team'], buttons: [{ label: 'Yay!', cls: 'green', fn: next }], noResume: true }); }
  else if (k === 'skill') { const D = SKILLS[id]; showCard({ img: D.img, tag: 'NEW SKILL!', tagCls: 'cat', title: D.name, line: D.line, chips: ['📚 Needs a right answer'], buttons: [{ label: 'Yay!', cls: 'green', fn: next }], noResume: true }); }
  else if (k === 'hero') showCard({ img: 'hero', tag: 'HERO JOINS!', tagCls: 'cat', title: HEROES.hero.name, line: HEROES.hero.line, chips: ['🐾 Pounce attack', '🚧 Blocks foes', '💤 Comes back'], buttons: [{ label: 'Aye aye!', cls: 'green', fn: next }], noResume: true });
  else { const I = ISLANDS.find(i => i.id === id); showCard({ img: I.icon, tag: 'NEW ISLAND!', tagCls: 'win', title: I.name, line: 'Topic: ' + I.topic, chips: ['📚 A1 to C2', '👑 New foes and a boss'], buttons: [{ label: 'Set sail!', cls: 'green', fn: next }], noResume: true }); }
}

/* ---------- word card (English inside the action) ---------- */
const usedQ = {};
function pickQuestion() {
  const id = B ? B.isl.id : 'home', lv = B ? B.lv : 0;
  let ci = lv; if (lv > 0 && Math.random() < 0.3) ci = lv - 1;   // mostly this stage's level, sometimes the one below
  const cefr = CEFR[ci], bank = BANK[id][cefr], key = id + cefr;
  const used = usedQ[key] || (usedQ[key] = []);
  if (used.length >= bank.length) used.length = 0;
  let i; do { i = (Math.random() * bank.length) | 0; } while (used.includes(i));
  used.push(i);
  return { ...bank[i], cefr };
}
let wordOpen = false;
function askWord(ctx, cb) {
  if (SIM.on) { const right = Math.random() < SIM.acc; B.stats.asked++; if (right) B.stats.right++; else B.stats.wrong++; cb(right); return; }
  if (wordOpen) { UI.queue.push([ctx, cb]); return; }
  wordOpen = true;
  const q = pickQuestion(), forB = B;
  $('wCard').classList.toggle('warn', !!ctx.warn);
  $('wIcon').src = 'img/' + (ctx.icon || 'star') + '.webp';
  $('wTitle').textContent = ctx.title;
  $('wSub').textContent = ctx.sub || '';
  const tip = SIM.on ? null : wordTip(ctx);
  $('wTip').hidden = !tip; if (tip) $('wTipT').textContent = tip;
  $('wTime').hidden = !!ctx.untimed;
  $('wCefr').textContent = q.cefr;
  $('wPic').textContent = q.pic || ''; $('wPic').hidden = !q.pic;
  const parts = q.q.split('___');
  $('wQ').innerHTML = parts.length > 1 ? esc(parts[0]) + '<span class="gap" id="wGap">?</span>' + esc(parts[1]) : esc(q.q) + ' <span class="gap" id="wGap">?</span>';
  $('wQ').classList.toggle('long', q.q.length > 52);
  $('wFeed').textContent = ''; $('wFeed').className = 'wfeed';
  const opts = shuffle([q.a, ...q.o]);
  const box = $('wOpts'); box.innerHTML = '';
  box.classList.toggle('col', opts.some(o => o.length > 13));
  let answered = false;
  const full = q.say || q.q.replace('___', q.a);
  $('wSay').onclick = () => speak(answered ? full : q.q.replace('___', '…'));
  const answer = (o, b) => {
      if (answered) return; answered = true; stopQTimer();
      const right = o === q.a, late = o === null;
      if (B && B === forB) { B.stats.asked++; if (right) B.stats.right++; else B.stats.wrong++; }
      SAVE.words.asked++; if (right) SAVE.words.right++; persist();
      [...box.children].forEach(x => { if (x.textContent === q.a) x.classList.add('ok'); });
      if (!right && b) b.classList.add('bad');
      $('wGap').textContent = q.a; $('wGap').classList.add('ok');
      $('wFeed').textContent = right ? pick(['Purr-fect!', 'Meow-velous!', 'Brilliant!', 'Super!']) + ' ' + (ctx.good || '') : (late ? 'Time’s up! ' : '') + 'Answer: ' + q.a;
      $('wFeed').className = 'wfeed ' + (right ? 'ok' : 'bad');
      Audio2.sfx(right ? 'right' : 'wrong');
      speak(full);
      setTimeout(() => {
        $('word').hidden = true; overlays.delete('word'); wordOpen = false;
        if (B !== forB) { UI.queue = []; return; }
        if (B) B.slow = 1;
        cb(right);
        const nx = UI.queue.shift(); if (nx) setTimeout(() => askWord(nx[0], nx[1]), 300);
      }, right ? 1100 : 2000);
  };
  opts.forEach(o => {
    const b = el('button', 'wopt', esc(o));
    b.onclick = () => answer(o, b);
    box.appendChild(b);
  });
  $('word').hidden = false; overlays.add('word');
  if (B) B.slow = 0.06;
  Audio2.sfx('pop');
  if (!ctx.untimed) startQTimer(() => answer(null, null), QTIME[q.cefr] || 15);
}
/* Mochi's tip on the question card, for the first questions only: what to tap, then the timer, then the listen button */
function wordTip(ctx) {
  const k = ctx.tip ? null : seenN('tip:gap') < 1 ? 'gap' : !ctx.untimed && seenN('tip:time') < 2 ? 'time' : seenN('tip:say') < 1 && seenN('tip:time') >= 2 ? 'say' : null;
  if (k) bumpSeen('tip:' + k);
  return ctx.tip || (k && MOCHI['tip' + k[0].toUpperCase() + k.slice(1)]) || null;
}
/* a question has 15 seconds at A1, one more for each level up to 20 at C2; running out counts as a wrong answer */
const QTIME = { A1: 15, A2: 16, B1: 17, B2: 18, C1: 19, C2: 20 };
let qTimer = 0;
function stopQTimer() { if (qTimer) cancelAnimationFrame(qTimer); qTimer = 0; $('wTime').classList.remove('run', 'low'); }
function startQTimer(onOut, secs) {
  stopQTimer();
  let left = secs, last = performance.now(), shown = -1;
  const bar = $('wBar'), num = $('wSec'), box = $('wTime');
  box.classList.add('run'); bar.style.transform = 'scaleX(1)'; num.textContent = secs;
  const tick = now => {
    left -= Math.min(0.25, (now - last) / 1000); last = now;   // a hidden tab stops the clock
    const n = Math.max(0, Math.ceil(left));
    bar.style.transform = `scaleX(${Math.max(0, left / secs)})`;
    if (n !== shown) { shown = n; num.textContent = n; if (n <= 3) { box.classList.add('low'); if (n > 0) Audio2.sfx('tap'); } }
    if (left <= 0) { qTimer = 0; onOut(); return; }
    qTimer = requestAnimationFrame(tick);
  };
  qTimer = requestAnimationFrame(tick);
}
let voiceEn = null;
function speak(text) {
  if (!SAVE.voice || !SAVE.sfx || !('speechSynthesis' in window)) return;
  try {
    const s = window.speechSynthesis; s.cancel();
    if (!voiceEn) { const vs = s.getVoices(); voiceEn = vs.find(v => /en-GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
    const u = new SpeechSynthesisUtterance(text.replace(/→/g, ', ').replace(/___/g, ' blank ')); u.lang = 'en-GB'; u.rate = 0.92; if (voiceEn) u.voice = voiceEn; s.speak(u);
  } catch (e) {}
}

/* ---------- ads ----------
   In the phone apps (app/native/native.js) a real rewarded video from Google AdMob plays. On the website, or when the
   phone has no video to show (offline, none available), a short card plays and the reward is still given. */
function adCard(head, secs, reward, cb) {
  $('adH').textContent = head; $('adR').textContent = 'Reward: ' + reward; $('ad').hidden = false; overlays.add('ad');
  let n = secs; $('adN').textContent = n; $('adN').hidden = false;
  const t = setInterval(() => { n--; $('adN').textContent = n; if (n <= 0) { clearInterval(t); $('ad').hidden = true; overlays.delete('ad'); Audio2.sfx('bigcoin'); cb(); } }, 1000);
}
function showAd(reward, cb) {
  if (overlays.has('ad')) return;
  const N = window.NativeAds;
  if (!N || !N.on) { adCard('Ad playing (demo)', 3, reward, cb); return; }
  $('adH').textContent = 'Loading video…'; $('adR').textContent = 'Reward: ' + reward; $('adN').hidden = true; $('ad').hidden = false; overlays.add('ad');
  Audio2.pause();
  N.rewarded().then(r => r, () => null).then(r => {
    Audio2.resume(); $('ad').hidden = true; overlays.delete('ad');
    if (r === true) { Audio2.sfx('bigcoin'); cb(); }
    else if (r === null) adCard('No video right now', 3, reward, cb);
    else UI.toast('No reward this time', 'Watch the video to the end', 'star');
  });
}

/* ---------- ring menu & info ---------- */
function closeRing() {
  $('ring').hidden = true; $('ring').innerHTML = ''; $('info').hidden = true;
  UI.ring = null; UI.preview = null;
}
/* moving the kittens: pick a spot on the road inside the Commander's reach */
const reachView = (pad, c, pick) => ({ x: pad.x, y: pad.y, r: guardReach(c), color: 'rgba(134,239,172,0.12)', reach: true, pick: !!pick, flag: c ? rallyOf(c) : pad.rally });
function startRally(c) {
  closeRing(); clearHint(); UI.hush(); setAim(null); if (B.hero) B.hero.sel = false;
  UI.rally = c; UI.preview = reachView(c.pad, c, true);
  $('aim').textContent = 'Tap the road in the circle!'; $('aim').hidden = false; Audio2.sfx('tap');
}
function endRally() {
  if (!UI.rally) return;
  UI.rally = null; UI.preview = null; $('aim').hidden = true; $('aim').textContent = 'Tap the road!';
}
/* buttons light up the moment there are enough coins, also while the ring is open */
function refreshRing() {
  if (!UI.ring || !B) return;
  for (const b of $('ring').children) { const cost = +b.dataset.cost; if (!cost) continue; const can = B.coins >= cost; b.classList.toggle('poor', !can); b.classList.toggle('can', can); }
}
function ringPos(pad, n, i) {
  const [sx, sy] = toScreen(pad.x, pad.y);
  const R = [82, 82, 82, 94, 100, 114][Math.min(5, n)] * view.ui;
  const up = sy > 190 * view.ui;
  const spread = Math.min(3, 0.75 * (n - 1));
  const base = up ? -Math.PI / 2 : Math.PI / 2;
  const a = n === 1 ? base : base + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1)) * (up ? 1 : -1);
  let x = sx + Math.cos(a) * R, y = sy + Math.sin(a) * R * 0.95;
  x = clamp(x, 40 * view.ui, view.w - 40 * view.ui); y = clamp(y, 40 * view.ui, view.h - 60 * view.ui);
  return [x, y];
}
function openBuildRing(pad) {
  endRally(); closeRing(); Audio2.sfx('pop'); clearHint(); if (!TUT.active) UI.hush();
  UI.ring = { pad, sel: null };
  const r = $('ring'); r.hidden = false;
  const types = B.team;
  types.forEach((t, i) => {
    const D = CATS[t];
    const b = el('button', 'ropt'); b.dataset.t = t;
    b.style.backgroundImage = `url(img/${catImg(t, 0)}.webp)`;
    b.innerHTML = `<span class="role">${D.roleIcon}</span><span class="price"><img src="img/coin.webp" alt="">${D.cost}</span>`;
    const [x, y] = ringPos(pad, types.length, i); b.style.left = x + 'px'; b.style.top = y + 'px';
    b.style.animationDelay = (i * 0.03) + 's';
    b.dataset.cost = D.cost;
    b.onclick = e => { e.stopPropagation(); pickBuild(t, b); };
    r.appendChild(b);
  });
  refreshRing(); UI.onEvent('padTap', { pad });
}
/* a locked spot: one button opens it for coins, then the usual build ring follows */
function openLockRing(pad) {
  endRally(); closeRing(); Audio2.sfx('pop'); clearHint(); if (!TUT.active) UI.hush();
  UI.ring = { pad, lock: true };
  const r = $('ring'); r.hidden = false;
  const cost = padPrice(pad), b = el('button', 'ropt icon', `🔓<span class="price"><img src="img/coin.webp" alt="">${cost}</span>`);
  const [x, y] = ringPos(pad, 1, 0); b.style.left = x + 'px'; b.style.top = y + 'px'; b.dataset.cost = cost;
  b.onclick = e => {
    e.stopPropagation();
    if (!unlockPad(pad)) { Audio2.sfx('deny'); UI.toast('Need more coins', cost + ' coins to open this spot', 'coin'); return; }
    openBuildRing(pad);
  };
  r.appendChild(b); refreshRing();
  const i = $('info'), N = PAD_NAME[pad.tier];
  i.innerHTML = `<div class="lockpic">🔒</div><div><div class="iname">${N[0]}</div><div class="chips"><span>🪙 ${cost} coins</span><span>📈 The next spot costs more</span></div><div class="iline">${N[1]}</div></div>`;
  infoShown(i);
}
function pickBuild(t, b) {
  const pad = UI.ring.pad, D = CATS[t];
  if (!tutAllow('select', { type: t })) { Audio2.sfx('deny'); return; }
  if (UI.ring.sel === t) {
    if (B.coins < D.cost) { Audio2.sfx('deny'); UI.toast('Need more coins', D.cost + ' coins', 'coin'); return; }
    if (!tutAllow('build', { type: t, pad })) { Audio2.sfx('deny'); return; }
    closeRing(); buildCat(pad, t); return;
  }
  UI.ring.sel = t; Audio2.sfx('tap');
  [...$('ring').children].forEach(x => x.classList.toggle('sel', x === b));
  UI.preview = t === 'guard' ? reachView(pad, null) : t === 'bell' ? null : { x: pad.x, y: pad.y, r: Math.max(D.range, pad.reach || 0), aim: true, color: 'rgba(255,255,255,0.13)' };
  showInfo(t, 0, null);
  UI.onEvent('select:' + t, {});
}
function openCatRing(pad) {
  endRally(); closeRing(); Audio2.sfx('pop'); clearHint(); if (!TUT.active) UI.hush();
  const c = pad.cat; UI.ring = { pad, sel: null, cat: c };
  const r = $('ring'); r.hidden = false;
  const opts = [];
  if (c.type === 'guard') opts.push({ id: 'rally', icon: '🚩', html: '<span class="price">Move</span>' });
  if (c.rank < 3) opts.push({ id: 'train', html: `<span class="price"><img src="img/coin.webp" alt="">${trainCost(c)}</span>`, icon: '⬆️', cost: trainCost(c) });
  opts.push({ id: 'sell', html: `<span class="price"><img src="img/coin.webp" alt="">+${sellValue(c)}</span>`, icon: '💰' });
  if (c.rank === 3 && !c.mastery && B.w > c.masteryAsked) opts.push({ id: 'mastery', icon: '🌟', html: '<span class="price">Mastery</span>' });
  opts.forEach((o, i) => {
    const b = el('button', 'ropt icon', o.icon + o.html); if (o.cost) b.dataset.cost = o.cost;
    const [x, y] = ringPos(pad, opts.length, i); b.style.left = x + 'px'; b.style.top = y + 'px';
    b.onclick = e => {
      e.stopPropagation();
      if (o.id === 'sell') { if (UI.ring.sel === 'sell') { closeRing(); sellCat(c); } else { UI.ring.sel = 'sell'; [...r.children].forEach(x => x.classList.toggle('sel', x === b)); Audio2.sfx('tap'); } }
      if (o.id === 'mastery') { closeRing(); UI.mastery(c); }
      if (o.id === 'rally') startRally(c);
      if (o.id === 'train') {
        if (UI.ring.sel !== 'train') { UI.ring.sel = 'train'; [...r.children].forEach(x => x.classList.toggle('sel', x === b)); Audio2.sfx('tap'); showInfo(c.type, c.rank, c.mastery, c, 'train'); return; }
        if (!trainCat(c)) { Audio2.sfx('deny'); UI.toast('Need more coins', trainCost(c) + ' coins · merging is cheaper!', 'coin'); return; }
        closeRing();
      }
    };
    r.appendChild(b);
  });
  refreshRing();
  UI.preview = c.type === 'guard' ? reachView(pad, c) : c.type === 'bell' ? null : { x: pad.x, y: pad.y, r: catStats(c).range, aim: true, color: 'rgba(255,255,255,0.13)' };
  showInfo(c.type, c.rank, c.mastery, c);
  if (c.type === 'guard') UI.hint('rally', MOCHI.rally, { at: () => { const [x, y] = ringPos(pad, opts.length, 0); return [x, y - 26 * view.ui]; }, dur: 4.5, max: 2 });
}
function showInfo(type, rank, mastery, cat, mode) {
  const D = CATS[type];
  const chips = [`<span>${D.roleIcon} ${D.role}</span>`];
  if (type === 'bell') chips.push(`<span class="cheer">🔔 Cheers ${D.links[rank]} cats +${Math.round(D.buff[rank] * 100)}%</span>`);
  else if (type === 'guard') chips.push('<span>🚧 Blocks road</span>');
  else chips.push(D.air ? '<span>✈️ Hits flyers</span>' : '<span class="no">Ground only</span>');
  if (D.dmgType === 'magic') chips.push('<span>⚡ Beats shells</span>');
  if (cat && cat.cheer) chips.push(`<span class="cheer">🔔${cat.cheer.n > 1 ? '×2' : ''} Cheered +${Math.round(cat.cheer.buff * 100)}%</span>`);
  let next = '';
  if (rank === 0 && !cat) next = 'Merge 2 same cats to rank up!';
  if (rank === 0 && cat) next = B.cats.some(o => o !== cat && o.type === type && o.rank === 0) ? '👉 Drag it onto its twin to merge!' : 'Buy a twin, then drag to merge!';
  if (rank === 1) next = `Merge 2 ★★ → ★★★ ${D.skill3.name}: ${D.skill3.line}`;
  if (rank === 2) next = `${D.skill3.name} ✓ · Merge 2 ★★★ → ★★★★ Mastery`;
  if (rank === 3) { const m = D.masteries.find(m => m.id === mastery); next = m ? `${m.icon} ${m.name}: ${m.line}` : 'Mastery: answer to choose a form'; }
  if (mode === 'train') next = `⬆️ Train to ${'★'.repeat(rank + 2)} for ${trainCost(cat)} coins (merging twins is cheaper)`;
  const i = $('info');
  i.innerHTML = `<img src="img/${catImg(type, rank)}.webp" alt=""><div><div class="iname">${D.name} <span class="stars">${'★'.repeat(rank + 1)}</span></div><div class="chips">${chips.join('')}</div><div class="iline">${D.line}${D.line2 ? ' ' + D.line2 : ''}</div><div class="inext">${next}</div></div>`;
  infoShown(i);
}
// outside the tutorial the info strip replaces a free-standing mentor bubble
function infoShown(i) { if (!TUT.active && !UI.mAt) UI.hush(); i.hidden = false; }
function showHeroInfo() {
  const i = $('info');
  i.innerHTML = `<img src="img/${HERO.img}.webp" alt=""><div><div class="iname">${HERO.name}</div><div class="chips"><span>🦸 Hero</span>${HERO.chips.map(c => `<span>${c}</span>`).join('')}</div><div class="iline">${HERO.line}</div></div>`;
  infoShown(i);
}

/* ---------- tutorial (Whisker Home, stage 1) ----------
   Driven by the state of the game, not by a script of events: every frame the current lesson looks at the board to decide
   whether it is already done and what to point at. A player who is faster than the mentor just skips ahead. */
const TUT = { active: false, name: '', steps: [], i: 0, t: 0, key: null, entered: -1, lastPad: null, lastCat: null, merged: false, asked: null, dragPads: null, spot: null, slow: 1 };
const padSpot = i => () => { const p = B.pads[i]; return p ? [[p.x, p.y - 14, 82]] : null; };
const flagSpot = () => B.flags.map(f => [f.x, f.y - 6 - 34 * flagK(), 72]);
function tutL1() {
  const optScr = t => () => { const b = document.querySelector(`.ropt[data-t="${t}"]`); if (!b) return null; const c = rectCenter(b), px = UI.ring ? toScreen(UI.ring.pad.x, 0)[0] : c[0]; return [c[0], c[1], c[0] > px ? 'R' : 'L']; };
  const flagScr = () => { const f = B.flags[0]; return toScreen(f.x, f.y - 6 - 34 * flagK()); };
  const cafe = () => { const e = pathEnd({ pi: 0 }); return toScreen(e[0] - 70, e[1] - 30); };
  const coinScr = () => { const r = $('cCoin').getBoundingClientRect(); return [r.right, r.bottom, 'R']; };
  const lastCat = () => { const c = TUT.lastCat; return c && B.cats.includes(c) ? toScreen(c.x, c.y - 40) : null; };
  const count = t => B.cats.filter(c => c.type === t).length;
  const twins = () => B.cats.filter(c => c.type === 'archer' && c.rank === 0);
  const cleared = w => !!B.clearGiven[w] || B.w > w;
  const freePad = home => { const h = B.pads[home]; return h.cat ? B.pads.filter(q => !q.cat && !q.locked).sort((a, b) => dist(a.x, a.y, h.x, h.y) - dist(b.x, b.y, h.x, h.y))[0] || null : h; };
  const talk = (say, wait, at, pose, done) => ({ kind: 'talk', wait, done, view: () => ({ key: 'talk', say: typeof say === 'function' ? say() : say, at, pose }) });
  const free = w => ({ kind: 'free', done: () => cleared(w), view: () => ({ key: 'free' }) });
  const flag = (w, say) => ({ kind: 'flag', done: () => B.w >= w, view: () => ({ key: 'flag', say, hand: flagScr, spot: flagSpot }) });
  const buy = (type, home, intro, enough) => ({
    kind: 'buy', type, pad: () => freePad(home),
    done: () => enough() || !freePad(home),
    view() {
      const r = UI.ring && !UI.ring.cat ? UI.ring : null;
      if (r) { const again = r.sel === type; return { key: 'opt:' + r.pad.i + ':' + again, say: again ? MOCHI.confirm : type === 'guard' ? MOCHI.pickGuard : MOCHI.pickArcher, hand: optScr(type), pad: r.pad.i, spot: padSpot(r.pad.i) }; }
      const p = freePad(home);
      return { key: 'pad:' + p.i, say: intro, pad: p.i, hand: () => toScreen(B.pads[p.i].x, B.pads[p.i].y - 10), spot: padSpot(p.i) };
    }
  });
  const merge = say => ({
    kind: 'merge', done: () => TUT.merged || twins().length < 2,
    view() {
      const tw = twins(), lp = TUT.lastPad;
      const from = lp && tw.some(c => c.pad === lp) ? lp : tw[tw.length - 1].pad, to = tw.find(c => c.pad !== from).pad;
      const at = () => toScreen(B.pads[to.i].x, B.pads[to.i].y - 34), spot = () => [...padSpot(from.i)(), ...padSpot(to.i)()];
      if (UI.drag) return { key: 'dragging', say, at, pad: UI.drag.cat.pad === to ? from.i : to.i, drag: [from.i, to.i], held: true, spot };
      return { key: 'drag:' + from.i + ':' + to.i, say, at, pad: to.i, drag: [from.i, to.i], spot };
    }
  });
  /* the first English question: no timer, coins for a right answer; a wrong answer gets one more try */
  const ask = () => {
    const st = {
      kind: 'ask', done: () => TUT.asked === 'right' || TUT.tries >= 2 || B.w >= 2,
      enter() {
        askWord({ title: MOCHI.firstQ, icon: 'star', sub: 'Right: +25 coins', good: '+25 coins!', untimed: true }, right => {
          if (!B) return;
          TUT.asked = right ? 'right' : 'wrong'; TUT.tries++;
          if (right) { addCoins(25, 640, 300); Audio2.sfx('ding'); }
          else if (TUT.tries < 2) setTimeout(() => { if (B && tutStep() === st) { TUT.asked = null; TUT.key = null; UI.hush(); st.enter(); } }, 2600);
          tutSync();
        });
      },
      view: () => TUT.asked === 'wrong' ? { key: 'retry', say: MOCHI.askWrong, pose: 'worry' } : { key: 'ask' }
    };
    return st;
  };
  return [
    talk(MOCHI.hello, 2.6, cafe, 'worry', () => B.cats.length > 0 || B.w >= 0 || !!UI.ring),
    buy('archer', 0, MOCHI.tapPad, () => count('archer') >= 1),
    flag(0, MOCHI.flag),
    talk(MOCHI.coins, 3.2, coinScr, 'cheer', () => cleared(0)),
    free(0),
    buy('guard', 1, MOCHI.guards, () => count('guard') >= 1),
    flag(1, MOCHI.flag),
    free(1),
    buy('archer', 2, MOCHI.another, () => TUT.merged || twins().length >= 2),
    merge(MOCHI.drag),
    talk(MOCHI.merged, 3, lastCat, 'cheer', () => B.w >= 2),
    talk(MOCHI.english, 2.6, null, 'cheer', () => B.w >= 2),
    ask(),
    talk(() => TUT.asked === 'wrong' ? MOCHI.askWrong2 : MOCHI.askRight, 2.8, null, 'cheer', () => B.w >= 2),
    flag(2, MOCHI.go)
  ];
}
/* the first game with a skill: time slows down while Mochi shows the button, the road and the question */
function tutSkill(id) {
  const D = SKILLS[id], sk = () => B.skills[id];
  const btn = () => { const b = document.querySelector(`.spell[data-id="${id}"]`); if (!b) return null; const c = rectCenter(b); return [c[0], c[1] - b.offsetHeight * 0.2, 'L']; };
  const front = () => B.foes.filter(f => !f.dead && f.x > 40 && f.x < WORLD_W - 40 && f.y > 40 && f.y < WORLD_H - 40).sort((a, b) => b.d / B.paths[b.pi].len - a.d / B.paths[a.pi].len)[0] || null;
  const foeScr = () => { const f = front(); return f ? toScreen(f.x, f.y - 20) : null; };
  const foeSpot = () => { const f = front(); return f ? [[f.x, f.y - 20, 130]] : null; };
  return [
    { kind: 'skill', id, slow: 0.15, done: () => sk().cd > 0, abort: () => B.state !== 'wave' || !B.foes.some(f => !f.dead),
      view: () => UI.aim === id && D.aim ? { key: 'aim', say: MOCHI.skillAim, at: foeScr, hand: foeScr, spot: foeSpot } : { key: 'btn', say: D.name + ' ' + MOCHI.skillTap, at: btn, hand: btn, spot: foeSpot } },
    { kind: 'wait', done: () => !wordOpen, view: () => ({ key: 'wait' }) },
    { kind: 'talk', wait: 3, done: () => false, view: () => ({ key: 'talk', say: MOCHI.recharge, at: btn, pose: 'cheer' }) }
  ];
}
function tutStart(steps, name = 'tut1') { Object.assign(TUT, { active: true, name, steps, i: 0, t: 0, key: null, entered: -1, merged: false, asked: null, tries: 0, dragPads: null, spot: null, slow: 1 }); tutSync(); }
function tutStep() { return TUT.active ? TUT.steps[TUT.i] : null; }
/* a lesson cut short (the round ended first) comes back another time */
function tutStop() { TUT.active = false; TUT.key = null; TUT.dragPads = null; TUT.spot = null; TUT.slow = 1; UI.highlightPad = null; UI.unpoint(); UI.hush(); }
function tutEnd() {
  TUT.active = false; TUT.key = null; TUT.dragPads = null; TUT.spot = null; TUT.slow = 1;
  UI.highlightPad = null; UI.unpoint(); UI.hush(); SAVE.seen[TUT.name] = 1; persist();
}
/* move past every lesson the board already satisfies, then show the one that is left */
function tutSync() {
  if (!TUT.active || !B) return;
  let s, moved = false;
  while ((s = TUT.steps[TUT.i]) && (s.done() || (s.kind === 'talk' && TUT.t >= s.wait))) { TUT.i++; TUT.t = 0; moved = true; }
  if (!s) { tutEnd(); return; }
  if (s.abort && s.abort()) { tutStop(); return; }
  if (moved && UI.ring && (s.kind === 'flag' || s.kind === 'merge' || s.kind === 'ask' || (s.kind === 'buy' && UI.ring.cat))) closeRing();
  TUT.slow = s.slow || 1;
  if (s.kind === 'buy') { const need = CATS[s.type].cost - B.coins; if (need > 0) { addCoins(need, 640, 360); UI.toast('Gift from Mochi!', '+' + need + ' coins', 'coin'); } }
  if (TUT.entered !== TUT.i) { TUT.entered = TUT.i; if (s.enter) { UI.unpoint(); UI.hush(); UI.highlightPad = null; TUT.spot = null; TUT.key = null; s.enter(); if (!TUT.active || tutStep() !== s) return; } }
  const v = s.view(), m = $('mentor'), key = TUT.i + ':' + v.key;
  TUT.spot = v.spot || null;
  if (wordOpen) { if (!m.hidden || UI.handFn || UI.handDrag) { UI.hush(); UI.unpoint(); UI.highlightPad = null; TUT.key = null; } return; }
  const lost = (v.say && m.hidden) || (!v.say && !m.hidden && s.kind !== 'free') || (v.hand && !UI.handFn) || (v.drag && !v.held && !UI.handDrag);
  if (key === TUT.key && !lost) return;
  TUT.key = key; TUT.dragPads = v.drag || null;
  UI.highlightPad = v.pad != null ? v.pad : null; UI.unpoint();
  if (v.say) UI.say(v.say, 0, v.at || v.hand || null, v.pose); else UI.hush();
  if (v.hand) UI.point(v.hand);
  if (v.drag && !v.held) { const [a, b] = v.drag; UI.pointDrag(() => toScreen(B.pads[a].x, B.pads[a].y - 30), () => toScreen(B.pads[b].x, B.pads[b].y - 30)); }
}
function tutEvent(name, data) {
  if (name === 'build' && data) { TUT.lastPad = data.pad; TUT.lastCat = data.cat; }
  if (name === 'merge' && data) { TUT.lastCat = data.cat; TUT.merged = true; }
  tutSync();
}
/* her lines wait while a question card is open */
function tutTick(dt) { if (TUT.active) { if (!wordOpen) TUT.t += dt; tutSync(); } }
/* a tap during one of her lines cuts it short and counts for the lesson after it */
function tutSkipTalk() { const s = tutStep(); if (s && s.kind === 'talk' && TUT.t > 0.25) { TUT.t = s.wait; tutSync(); } }
function tutAllow(action, d = {}) {
  if (!TUT.active) return true;
  tutSkipTalk();
  const s = tutStep(); if (!s || s.kind === 'free' || s.kind === 'talk' || s.kind === 'wait') return true;
  if (s.kind === 'buy') {
    if (action === 'pad') { const p = s.pad(); return !!p && d.pad.i === p.i; }
    return (action === 'select' || action === 'build') && d.type === s.type;
  }
  if (s.kind === 'flag') return action === 'flag';
  if (s.kind === 'merge') return action === 'drop' || (action === 'drag' && !!d.from && !!d.from.cat && d.from.cat.type === 'archer' && d.from.cat.rank === 0);
  if (s.kind === 'skill') return action === 'skill' && d.id === s.id;
  return false;
}
/* starts the skill lesson once a skill is ready and a foe is in sight */
function tutSkillCheck() {
  if (SIM.on || TUT.active || SAVE.seen.tutSkill || B.tut || B.state !== 'wave' || wordOpen || overlays.size || UI.ring || UI.drag) return false;
  const id = Object.keys(B.skills).find(k => B.skills[k].cd <= 0);
  if (!id || !B.foes.some(f => !f.dead && f.x > 80 && f.x < WORLD_W - 80 && f.y > 60 && f.y < WORLD_H - 60)) return false;
  setAim(null); endRally(); clearHint(); bumpSeen('hint:skill:' + id);
  tutStart(tutSkill(id), 'tutSkill');
  return true;
}

/* ---------- lessons that appear when they are useful: buying, merging, training, skills ---------- */
const HINT = { t: 0, gap: 4 };
function hintTick(dt) {
  if (!B || SIM.on || TUT.active || overlays.size || B.state === 'won' || B.state === 'lost' || UI.ring || UI.drag || UI.aim || UI.rally) return;
  if (UI.hintFx && performance.now() > UI.hintFx.until) clearHint();
  if (tutSkillCheck()) return;
  HINT.gap -= dt; HINT.t -= dt;
  if (HINT.t > 0 || HINT.gap > 0 || UI.hintFx) return;
  HINT.t = 0.8;
  const idle = B.t - B.lastAct, foes = B.foes.some(f => !f.dead);
  let pair = null;
  for (const a of B.cats) { const b = B.cats.find(c => canMerge(a, c)); if (b) { pair = [a, b]; break; } }
  const free = B.pads.filter(p => !p.cat && !p.locked), minCost = Math.min(...B.team.map(t => CATS[t].cost));
  if (pair && idle > 6 && UI.hint('merge', MOCHI.merge, { at: () => toScreen(pair[1].x, pair[1].y - 34), dur: 5.5, max: 3, twins: pair })) {
    UI.pointDrag(() => toScreen(pair[0].x, pair[0].y - 30), () => toScreen(pair[1].x, pair[1].y - 30)); HINT.gap = 22; return;
  }
  if (free.length && B.coins >= minCost && idle > 7) {
    const p = free.slice().sort((a, b) => a.rally.d - b.rally.d)[Math.min(free.length - 1, 1)];
    if (UI.hint('buy', MOCHI.buy, { at: () => toScreen(p.x, p.y - 10), dur: 5.5, max: 3, pad: p.i, hand: true })) { HINT.gap = 25; return; }
  }
  if (!free.length && !pair && idle > 5) {
    const lk = B.pads.filter(p => p.locked && B.coins >= padPrice(p) + minCost).sort((a, b) => b.score / padPrice(b) - a.score / padPrice(a))[0];
    if (lk && UI.hint('lock', MOCHI.lock, { at: () => toScreen(lk.x, lk.y - 10), dur: 5.5, max: 3, hand: true })) { HINT.gap = 25; return; }
  }
  if (!free.length && !pair && idle > 8) {
    const c = B.cats.filter(c => c.rank < 3 && B.coins >= trainCost(c)).sort((a, b) => trainCost(a) - trainCost(b))[0];
    if (c && UI.hint('train', MOCHI.train, { at: () => toScreen(c.x, c.y - 34), dur: 5, max: 2 })) { HINT.gap = 25; return; }
  }
  const gd = B.cats.find(c => c.type === 'guard');
  if (gd && B.w >= 1 && idle > 4 && !seenN('hint:rally') && UI.hint('rallyTip', MOCHI.rallyTip, { at: () => toScreen(gd.x, gd.y - 34), dur: 4.5, hand: true })) { HINT.gap = 18; return; }
  if (B.state === 'wave' && foes) for (const [id, s] of Object.entries(B.skills)) {
    if (s.cd > 0) continue;
    const D = SKILLS[id], b = document.querySelector(`.spell[data-id="${id}"]`); if (!b) continue;
    const text = id === 'meteor' ? MOCHI.meteor : id === 'nap' ? MOCHI.nap : 'Tap ' + D.name + (D.aim ? ', then tap the road!' : '!');
    if (UI.hint('skill:' + id, text, { at: () => { const c = rectCenter(b); return [c[0], c[1] - b.offsetHeight * 0.2, 'L']; }, dur: 4.5, hand: true })) { HINT.gap = 15; return; }
  }
}

/* ---------- input ---------- */
let down = null;
function padAt(wx, wy) { return B.pads.find(p => ((wx - p.x) / 46) ** 2 + ((wy - p.y + 12) / 52) ** 2 <= 1) || null; }
function flagAt(wx, wy) { const k = flagK(); return B.canCall && B.flags.some(f => dist(wx, wy, f.x, f.y - 6 - 34 * k) < 46 * k + 8); }
function heroAt(wx, wy) { const h = B.hero; return h && !h.dead && dist(wx, wy, h.x, h.y - 40) < 46; }
function giftAt(wx, wy) { return B.gifts.find(gf => gf.landed && dist(wx, wy, gf.x, gf.y - 26) < 48); }

cv.addEventListener('pointerdown', e => {
  if (screen !== 'battle' || !B || overlays.size) return;
  Audio2.init();
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  const pad = padAt(wx, wy);
  down = { sx: e.clientX, sy: e.clientY, wx, wy, pad, cat: pad && pad.cat, id: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
});
cv.addEventListener('pointermove', e => {
  if (!down || down.id !== e.pointerId) return;
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  if (!UI.drag && down.cat && !UI.aim && !UI.rally && Math.hypot(e.clientX - down.sx, e.clientY - down.sy) > 14) {
    /* cats stay on their spot: a drag only ever merges twins */
    if (!B.cats.some(o => canMerge(down.cat, o))) { if (!down.warned) { down.warned = true; Audio2.sfx('deny'); UI.toast('Cats stay on their spot', 'Drag a cat only onto its twin to merge', catImg(down.cat.type, down.cat.rank)); } return; }
    if (!tutAllow('drag', { from: down.pad })) return;
    UI.drag = { cat: down.cat, x: wx, y: wy }; closeRing(); Audio2.sfx('tap');
    if (TUT.active) tutSync(); else { clearHint(); UI.hush(); }
  }
  if (UI.drag) { UI.drag.x = wx; UI.drag.y = wy; }
});
cv.addEventListener('pointerup', e => {
  if (!down || down.id !== e.pointerId) return;
  const [wx, wy] = toWorld(e.clientX, e.clientY);
  down = null;
  if (UI.drag) {
    const c = UI.drag.cat; UI.drag = null;
    if (!B.cats.includes(c)) return;
    const to = padAt(wx, wy);
    if (to && to.cat && canMerge(c, to.cat) && tutAllow('drop', { to })) { mergeCats(c, to.cat); return; }
    if (to && to !== c.pad && !TUT.active) { Audio2.sfx('deny'); UI.toast('Cats stay on their spot', 'Drag a cat only onto its twin to merge', catImg(c.type, c.rank)); return; }
    Audio2.sfx('close');
    tutSync();
    return;
  }
  tap(wx, wy);
});
cv.addEventListener('pointercancel', () => { down = null; UI.drag = null; });

function tap(wx, wy) {
  if (TUT.active) tutSkipTalk();
  if (UI.rally) {
    const c = UI.rally; endRally();
    if (!B.cats.includes(c) || padAt(wx, wy) === c.pad) { Audio2.sfx('close'); return; }
    if (!setRally(c, wx, wy)) Audio2.sfx('deny');
    return;
  }
  if (UI.aim) {
    const id = UI.aim; setAim(null);
    if (wx < 0 || wy < 0 || wx > WORLD_W || wy > WORLD_H) return;
    ring(wx, wy, 85, '#fde68a', 0.6, 4);
    fireSkill(id, wx, wy);
    return;
  }
  const gf = giftAt(wx, wy);
  if (gf) {
    B.gifts.splice(B.gifts.indexOf(gf), 1); closeRing(); Audio2.sfx('gift'); burst(gf.x, gf.y - 30, 20, { k: 'star', colors: ['#fde047', '#f9a8d4', '#fff'] });
    askWord({ title: 'Open the gift!', icon: 'gift', good: 'A lovely surprise!' }, right => { if (!B) return; if (right) giftReward(true); else punish(); });
    return;
  }
  if (flagAt(wx, wy)) {
    if (!tutAllow('flag')) { Audio2.sfx('deny'); return; }
    closeRing(); startWave(B.w >= 0); return;
  }
  if (heroAt(wx, wy) && !TUT.active) { selectHero(!B.hero.sel); return; }
  const pad = padAt(wx, wy);
  if (pad) {
    if (!tutAllow(pad.cat ? 'cat' : 'pad', { pad })) { Audio2.sfx('deny'); return; }
    if (B.hero) B.hero.sel = false;
    if (UI.ring && UI.ring.pad === pad) { closeRing(); Audio2.sfx('close'); return; }
    if (pad.cat) openCatRing(pad); else if (pad.locked) openLockRing(pad); else openBuildRing(pad);
    return;
  }
  if (B.hero && B.hero.sel) { if (heroMoveTo(wx, wy)) { selectHero(false); return; } }
  if (UI.ring) { if (TUT.active && tutStep() && tutStep().kind === 'buy') return; closeRing(); Audio2.sfx('close'); }
}
function selectHero(on) {
  if (!B.hero || B.hero.dead) { if (B.hero && B.hero.dead) UI.toast(HERO.short + ' is resting', Math.ceil(B.hero.rt) + 's', HERO.img); return; }
  endRally(); closeRing(); B.hero.sel = on; Audio2.sfx(on ? 'pop' : 'close');
  if (on) { showHeroInfo(); UI.say('Tap the road to move!', 2.5, () => B && B.hero ? toScreen(B.hero.x, B.hero.y - 50) : null); } else { $('info').hidden = true; UI.hush(); }
}
function setAim(a) {
  if (a) endRally();
  UI.aim = a; $('aim').hidden = !a;
  document.querySelectorAll('.spell').forEach(b => b.classList.toggle('aim', !!a && b.dataset.id === a));
  if (a) { closeRing(); clearHint(); UI.hush(); }
}

/* ---------- skills dock ---------- */
function buildDock() {
  const d = $('dock'); d.innerHTML = '';
  const mk = (id, img, lbl, name) => {
    const b = el('button', 'spell', `<img src="img/${img}.webp" alt=""><i class="cd"></i><span class="t"></span><span class="lbl">${lbl}</span>`);
    b.dataset.id = id; b.setAttribute('aria-label', name);
    b.onclick = () => { if (!B || overlays.size) return; Audio2.init(); if (id === 'hero') selectHero(!B.hero.sel); else tapSkill(id); };
    d.appendChild(b);
  };
  if (!B.tut) {
    const b = el('button', 'spell gemb', '<img src="img/gem.webp" alt=""><span class="lbl">Power</span>');
    b.dataset.id = 'gems'; b.setAttribute('aria-label', 'Power skills');
    b.onclick = () => { if (!B || overlays.size) return; Audio2.init(); Audio2.sfx('tap'); setAim(null); openPower(); };
    d.appendChild(b);
  }
  if (B.hero) mk('hero', HERO.img, HERO.short, HERO.name);
  for (const id of Object.keys(B.skills)) mk(id, SKILLS[id].img, SKILL_LBL[id], SKILLS[id].name);
  d.hidden = !d.children.length;
}
function tapSkill(id) {
  const s = B.skills[id], D = SKILLS[id]; if (!s) return;
  if (UI.aim === id) { setAim(null); return; }
  if (!tutAllow('skill', { id }) || B.state === 'won' || B.state === 'lost') { Audio2.sfx('deny'); return; }
  if (s.cd > 0) { Audio2.sfx('deny'); UI.toast(D.name, B.state === 'wave' ? 'Ready in ' + Math.ceil(s.cd) + 's' : 'Recharges during rounds', D.img); return; }
  if (!B.foes.some(f => !f.dead)) { Audio2.sfx('deny'); UI.toast('No foes yet', 'Save it for a round', D.img); return; }
  Audio2.sfx('tap');
  if (D.aim) { setAim(id); return; }
  setAim(null); fireSkill(id);
}
/* the question gates the skill: a right answer casts it, a wrong one wastes it (the recharge still starts) */
function fireSkill(id, x, y) {
  const s = B.skills[id], D = SKILLS[id];
  s.cd = s.max;
  askWord({ title: 'Cast ' + D.name + '?', icon: D.img, sub: 'Right answer casts it!', good: D.name + '!' }, right => {
    if (!B) return;
    if (right) { castSkill(id, true, x, y); return; }
    Audio2.sfx('deny'); B.stats.fizzled = (B.stats.fizzled || 0) + 1;
    floatText(640, 300, 'Fizzled!', { size: 38, color: '#fca5a5', life: 1.3, vy: -30, grav: 0 });
    UI.toast(D.name + ' fizzled', 'Wrong answer: no skill this time', D.img);
  });
}

$('bSpeed').onclick = () => { if (!B) return; B.speed = B.speed === 1 ? 2 : 1; Audio2.sfx('tap'); UI.hud(); };
$('bPause').onclick = () => { if (!B || overlays.size) return; Audio2.sfx('tap'); openPause(); };
$('goals').onclick = () => { if (!B || overlays.size) return; const G = goalsNow(); UI.toast('Three goals, three stars', `${G[0] ? '✓' : '✗'} No hearts lost · ${G[1] ? '✓' : '✗'} No wrong answers (${B.stats.wrong} so far) · ${G[2] ? '✓' : '✗'} In time`, 'star'); };

function soundToggles() {
  const wrap = el('div', 'toggles');
  const mk = (key, on, off) => { const b = el('button', 'ib' + (SAVE[key] ? '' : ' off'), SAVE[key] ? on : off); b.onclick = () => { SAVE[key] = !SAVE[key]; persist(); b.textContent = SAVE[key] ? on : off; b.classList.toggle('off', !SAVE[key]); Audio2.setOpts({ sfx: SAVE.sfx, music: SAVE.music }); Audio2.sfx('tap'); }; return b; };
  wrap.appendChild(mk('music', '🎵', '🎵')); wrap.appendChild(mk('sfx', '🔊', '🔇')); wrap.appendChild(mk('voice', '🗣️', '🗣️'));
  return wrap;
}
function openPause() {
  const ii = B.ii, s = B.lv;
  showCard({ emoji: '😺', tag: 'PAUSED', title: 'Cat nap break', line: 'Music · Sounds · Voice', toggles: soundToggles(),
    buttons: [{ label: 'Resume', cls: 'green' }, { label: 'Restart', cls: 'plain', fn: () => startStage(ii, s) }, { label: 'Islands', cls: 'plain', fn: () => showSea() }, ...(window.NativeAds && NativeAds.privacyNeeded() ? [{ label: 'Ad choices', cls: 'plain', fn: () => NativeAds.showPrivacy() }] : [])] });
}

/* ---------- screens ---------- */
function hideAll() {
  ['title', 'world', 'hud', 'dock', 'ring', 'info', 'mentor', 'banner', 'toast', 'aim', 'card', 'book', 'isle', 'team', 'word', 'shop'].forEach(id => $(id).hidden = true);
  overlays.clear(); cardQ.length = 0; wordOpen = false; UI.queue = []; UI.unpoint(); UI.hintFx = null; UI.twins = null; UI.highlightPad = null; UI.preview = null; UI.aim = null; UI.rally = null; UI.mAt = null;
}
function showTitle() { hideAll(); screen = 'title'; $('title').hidden = false; }
const starStr = n => '⭐'.repeat(n) + '<span class="dim">' + '⭐'.repeat(3 - n) + '</span>';
function showSea() {
  hideAll(); screen = 'world'; B = null; TUT.active = false;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  $('world').hidden = false; Audio2.play('menu');
  const row = $('isles'); row.innerHTML = '';
  let focus = null;
  ISLANDS.forEach((I, ii) => {
    const open = islandOpen(ii), st = islandStars(I.id), isNext = open && cleared(I.id) < 6 && (ii === ISLANDS.length - 1 || !islandOpen(ii + 1) || cleared(I.id) === 0);
    const b = el('button', 'isle' + (open ? '' : ' locked') + (ii % 2 ? ' low' : '') + (isNext && !focus ? ' next' : ''),
      `<img src="img/${I.icon}.webp" alt=""><b>${I.name}</b><span class="topic">${I.topic}</span><span class="ist">${open ? '⭐ ' + st + ' / 18' : '🔒 Win ' + ISLANDS[ii - 1].name + ' A2'}</span>`);
    if (isNext && !focus) focus = b;
    b.onclick = () => { Audio2.init(); if (!open) { Audio2.sfx('deny'); UI.toast('Locked', 'Win ' + ISLANDS[ii - 1].name + ' A2 first', I.icon); return; } Audio2.sfx('tap'); openIsle(ii); };
    row.appendChild(b);
  });
  COMING.forEach(([name, icon], i) => {
    const b = el('button', 'isle soon' + ((ISLANDS.length + i) % 2 ? ' low' : ''), `<img src="img/${icon}.webp" alt="" loading="lazy"><b>${name}</b><span class="topic">Coming soon</span>`);
    b.onclick = () => { Audio2.sfx('deny'); UI.toast(name + ' Island', 'Coming soon!', icon); };
    row.appendChild(b);
  });
  $('wStars').textContent = totalStars(); refreshGems();
  if (focus) row.scrollLeft = Math.max(0, focus.offsetLeft - view.w / 2 + focus.offsetWidth / 2);
}
$('isles').addEventListener('wheel', e => { $('isles').scrollLeft += e.deltaY + e.deltaX; e.preventDefault(); }, { passive: false });

function openIsle(ii, sel) {
  const I = ISLANDS[ii];
  if (sel == null) sel = Math.min(5, cleared(I.id));
  UI.isle = { ii, s: sel };
  $('isle').hidden = false; overlays.add('isle');
  $('iIcon').src = 'img/' + I.icon + '.webp'; $('iName').textContent = I.name;
  $('iTopic').textContent = I.topic + ' · ⭐ ' + islandStars(I.id) + ' / 18';
  const sb = $('iStages'); sb.innerHTML = '';
  for (let s = 0; s < 6; s++) {
    const open = stageOpen(ii, s);
    const b = el('button', 'stg' + (s === sel ? ' on' : '') + (open ? '' : ' locked'), `<b>${CEFR[s]}</b><span>${open ? starStr(stageStars(I.id, s)) : '🔒'}</span>`);
    b.onclick = () => { if (!open) { Audio2.sfx('deny'); UI.toast('Locked', 'Win ' + CEFR[s - 1] + ' first', 'star'); return; } Audio2.sfx('tap'); openIsle(ii, s); };
    sb.appendChild(b);
  }
  const S = makeStage(ii, sel), mask = (SAVE.st[I.id] || [])[sel] || 0;
  $('iMap').src = 'img/' + S.map + '.webp'; $('iStage').textContent = S.name; $('iTag').textContent = 'STAGE ' + (sel + 1) + ' · ENGLISH ' + S.cefr;
  const chips = [`🌊 ${S.rounds.length} rounds`, `👑 ${FOES[S.boss].name}`];
  if (S.mids.length) chips.push(`⚔️ ${S.mids.length} mid-boss${S.mids.length > 1 ? 'es' : ''}`);
  [...new Set(Object.values(S.hazRounds))].forEach(h => chips.push(`${HAZARDS[h].icon} ${HAZARDS[h].name}`));
  if (S.scRounds.length && S.tunnels.length) chips.push('🕳️ Shortcut rounds');
  $('iChips').innerHTML = chips.map(c => `<span>${c}</span>`).join('');
  $('iGoals').innerHTML = [['No hearts lost', 1], ['No wrong answers', 2], [ii === 0 && sel === 0 ? 'Win the game' : 'Win in ' + fmtTime(S.par), 4]].map(([t, bit]) => `<div><i class="${mask & bit ? '' : 'dim'}">⭐</i>${t}</div>`).join('');
  teamRow();
  /* one optional ad before a game: +100 coins to start with (never on the first lesson) */
  const ad = $('iAd'), ready = SAVE.bonus > 0;
  ad.hidden = ii === 0 && sel === 0; ad.classList.toggle('got', ready);
  ad.textContent = ready ? '✓ +100 coins ready' : '▶ Ad: +100 coins';
  ad.onclick = () => { if (SAVE.bonus > 0) { Audio2.sfx('deny'); return; } Audio2.sfx('tap'); showAd('+100 coins at the start of this game', () => { SAVE.bonus = 100; persist(); if (!$('isle').hidden) openIsle(ii, sel); UI.toast('Bonus ready!', '+100 coins when you press Play', 'coin'); }); };
  $('iPlay').onclick = () => { Audio2.sfx('tap'); startStage(ii, sel); };
}
function teamRow() {
  const T = currentTeam();
  $('iTeam').innerHTML = T.cats.map(t => `<img src="img/${catImg(t, 0)}.webp" alt="${CATS[t].name}">`).join('') + (T.skills.length ? '<span>+</span>' + T.skills.map(k => `<img class="sk" src="img/${SKILLS[k].img}.webp" alt="${SKILLS[k].name}">`).join('') : '');
}
$('iX').onclick = () => { $('isle').hidden = true; overlays.delete('isle'); Audio2.sfx('close'); };
$('iTeamBtn').onclick = () => { Audio2.sfx('tap'); openTeam(); };
$('wTeam').onclick = () => { Audio2.init(); Audio2.sfx('tap'); openTeam(); };

/* team picker: 5 cats and 3 skills per game */
function openTeam() {
  const T = currentTeam(), sel = { cats: T.cats.slice(), skills: T.skills.slice() };
  $('team').hidden = false; overlays.add('team');
  const info = (t, l) => { $('tmInfo').innerHTML = `<b>${t}</b> ${l}`; };
  const draw = () => {
    $('tmCount').textContent = `${sel.cats.length} / 5 cats · ${sel.skills.length} / 3 skills`;
    const cg = $('tmCats'); cg.innerHTML = '';
    CAT_ORDER.forEach(t => {
      const D = CATS[t], u = unlockOf('cat', t), ok = hasCat(t), on = sel.cats.includes(t);
      const b = el('button', 'tile' + (on ? ' on' : '') + (ok ? '' : ' locked'), `<span class="role">${D.roleIcon}</span><span class="nm">${ok ? D.name : unlockShort(u)}</span>`);
      b.style.backgroundImage = `url(img/${catImg(t, 0)}.webp)`;
      b.onclick = () => {
        if (!ok) { info('🔒 ' + D.name, '· ' + (u.gems ? u.gems + ' 💎 · ' + D.line : 'Unlock: ' + unlockText(u))); if (u.gems) buyUnlock(u, draw); else Audio2.sfx('deny'); return; }
        info(D.name, `· ${D.roleIcon} ${D.role} · ${D.cost} coins · ${D.line}`);
        if (on) { if (sel.cats.length <= 1) { Audio2.sfx('deny'); return; } sel.cats.splice(sel.cats.indexOf(t), 1); Audio2.sfx('close'); }
        else { if (sel.cats.length >= 5) { Audio2.sfx('deny'); info('Team is full!', 'Tap a picked cat to take it out first.'); return; } sel.cats.push(t); Audio2.sfx('pop'); }
        draw();
      };
      cg.appendChild(b);
    });
    const sg = $('tmSkills'); sg.innerHTML = '';
    SKILL_ORDER.forEach(k => {
      const D = SKILLS[k], u = unlockOf('skill', k), ok = hasSkill(k), on = sel.skills.includes(k);
      const b = el('button', 'tile' + (on ? ' on' : '') + (ok ? '' : ' locked'), `<span class="nm">${ok ? SKILL_LBL[k] : unlockShort(u)}</span>`);
      b.style.backgroundImage = `url(img/${D.img}.webp)`;
      b.onclick = () => {
        if (!ok) { Audio2.sfx('deny'); info('🔒 ' + D.name, '· Unlock: ' + unlockText(u)); return; }
        info(D.name, `· ${D.line} Recharge ${D.cd}s. Needs a right answer.`);
        if (on) { sel.skills.splice(sel.skills.indexOf(k), 1); Audio2.sfx('close'); }
        else { if (sel.skills.length >= 3) { Audio2.sfx('deny'); info('Three skills only!', 'Tap a picked skill to take it out first.'); return; } sel.skills.push(k); Audio2.sfx('pop'); }
        draw();
      };
      sg.appendChild(b);
    });
  };
  info('Pick 5 cats and 3 skills.', 'More cats cost 💎. Tap a locked cat to buy it.' + (hasHero() ? ' ' + heroDef().name + ' always comes along.' : ''));
  draw();
  $('tmDone').onclick = () => {
    SAVE.team = { cats: CAT_ORDER.filter(t => sel.cats.includes(t)), skills: SKILL_ORDER.filter(k => sel.skills.includes(k)) }; persist();
    $('team').hidden = true; overlays.delete('team'); Audio2.sfx('right');
    if (!$('isle').hidden) teamRow();
  };
}

let startToken = 0;
/* ---------- the battlefield fills the screen ----------
   Only the strip with roads, build spots, flags and the café has to be seen, so on a wide phone the map fills the
   width and its empty top and bottom edges are cut off. If that would put a build spot under the top bar or the
   skill buttons, the map shrinks a little until it is clear (never smaller than the whole map). */
function stageBox() {
  let y0 = 1e9, y1 = -1e9;
  const add = (a, b) => { y0 = Math.min(y0, a); y1 = Math.max(y1, b); };
  B.pads.forEach(p => add(p.y - 80, p.y + 38));
  B.paths.forEach((P, pi) => {
    // the first stretch of a road that comes in from the top or the bottom may be cut off: foes walk in from the edge
    let inside = 0;
    for (let d = 0; d <= P.len; d += 10) {
      const p = pathPos(P, d); if (p.x < 0 || p.x > WORLD_W || p.y < 0 || p.y > WORLD_H) continue;
      if ((inside += 10) > 130) add(p.y - 45, p.y + 40);
    }
    const e = pathEnd({ pi }); add(e[1] - 100, e[1] + 40);
  });
  return [Math.max(0, y0), Math.min(WORLD_H, y1)];
}
function fitView() {
  view.box = B ? stageBox() : null; view.k = 1; view.dy = 0; view.top = 0; resizeView();
  if (!B) return;
  const tops = [...document.querySelectorAll('#hud .hl > *, #hud .hc > *, #hud .hr > *')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
  view.top = tops.length ? Math.max(...tops.map(r => r.bottom)) * 0.5 : 0; resizeView();   // roads may pass under the top bar's edge
  const rects = [...tops, ...[...$('dock').children].map(e => e.getBoundingClientRect()).filter(r => r.width > 0)];
  const placeFlags = () => { B.flags = computeFlags(B.paths, Math.max(0, (view.top - view.oy) / view.s), Math.min(WORLD_H, (view.h - view.oy) / view.s)); };
  const under = (p, R) => { const [x, y] = toScreen(p.x, p.y); return rects.some(r => x > r.left - R && x < r.right + R && y > r.top - R && y < r.bottom + R * 0.6); };
  const flagUnder = f => under({ x: f.x, y: f.y - 30 * flagK() }, 22 * view.s);
  // a spot or flag under a button even when the whole map is shown can't be helped by moving the map: leave it out
  view.k = 0; resizeView(); placeFlags();
  const pads = B.pads.filter(p => !under(p, 26 * view.s)), flagsOk = B.flags.every(f => !flagUnder(f));
  view.k = 1; resizeView();
  const hit = () => { placeFlags(); return pads.some(p => under(p, 26 * view.s)) || (flagsOk && B.flags.some(flagUnder)); };
  for (let i = 0; i < 25 && hit(); i++) {
    // first try moving the map up or down inside the room it has, then make it a little smaller
    const [y0, y1] = view.box, slack = Math.max(0, (view.h - view.top - (y1 - y0) * view.s) / 2);
    let ok = false;
    for (const f of [-1, 1, -0.5, 0.5]) { view.dy = f * slack; resizeView(); if (!hit()) { ok = true; break; } }
    if (ok) break;
    view.dy = 0;
    if (view.s <= Math.min(view.w / WORLD_W, view.h / WORLD_H) + 1e-6) { resizeView(); break; }
    view.k *= 0.97; resizeView();
  }
  placeFlags();
}
async function startStage(ii, s) {
  const S = makeStage(ii, s), team = currentTeam(), tok = ++startToken;
  const need = new Set([S.map, ...CORE]), seen = new Set();
  team.cats.forEach(t => { for (let r = 0; r < 4; r++) { need.add(catImg(t, r)); if (t === 'guard') need.add('kitten' + (r + 1)); } });
  team.skills.forEach(k => need.add(SKILLS[k].img));
  if (hasHero()) { const h = heroDef().img; [h, h + '_w1', h + '_w2', h + '_a'].forEach(n => need.add(n)); }
  const addFoe = t => { if (seen.has(t)) return; seen.add(t); const D = FOES[t]; if (!D) { need.add(t); return; } need.add(D.img); if (D.bare) need.add(D.bare); if (D.split) addFoe(D.split[0]); (SUMMONS[t] || []).forEach(addFoe); };
  S.rounds.forEach(gr => gr.forEach(x => addFoe(x.type))); addFoe('gold');
  const extra = [...need].flatMap(poseFrames);          // walking and attack frames load behind the scenes
  const list = [...need].filter(n => !IMG[n]);
  if (list.length) {
    $('lText').textContent = 'Sailing to ' + S.name + '…'; $('lbar').style.width = '0%'; $('loading').hidden = false;
    let done = 0;
    await Promise.all(list.map(n => loadImg(n).then(() => { done++; $('lbar').style.width = (done / list.length * 100) + '%'; })));
    $('loading').hidden = true;
    if (tok !== startToken) return;
  }
  extra.forEach(n => loadImg(n));
  hideAll(); closeRing();
  document.querySelectorAll('.cfly').forEach(e => e.remove()); pendingCoins = 0;
  newBattle(ii, s, team); screen = 'battle'; TUT.active = false; HINT.gap = 5; HINT.t = 0;
  $('hud').hidden = false; buildDock(); UI.hud(); UI.bossBar(); goalSeen = [true, true, true];
  $('cClock').hidden = B.tut; $('g2').hidden = B.tut; $('cGem').hidden = B.tut; pendingGems = 0;
  fitView();
  Audio2.play(S.music);
  UI.banner(S.name, S.isl.topic + ' · English ' + S.cefr, false);
  const flagScr = () => { const f = B.flags[0]; return toScreen(f.x, f.y - 6 - 34 * flagK()); };
  if (B.tut && !SAVE.seen.tut1) setTimeout(() => B && B.tut && screen === 'battle' && !TUT.active && tutStart(tutL1()), 700);
  else setTimeout(() => {
    if (!B || B.w >= 0 || overlays.size || SIM.on) return;
    if (!B.tut && UI.hint('stars', MOCHI.stars, { at: () => { const r = $('goals').getBoundingClientRect(); return [r.left, r.bottom, 'L']; }, dur: 4.5, pose: 'cheer' })) return;
    UI.say(MOCHI.flag, 3.5, flagScr);
  }, 1400);
}

/* cat book */
function openBook(tab = 'cats') {
  $('book').hidden = false; overlays.add('book');
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.t === tab));
  const list = $('blist'); list.innerHTML = ''; list.scrollTop = 0;
  if (tab === 'cats') {
    CAT_ORDER.forEach(t => {
      const D = CATS[t], ok = hasCat(t), u = unlockOf('cat', t);
      const it = el('div', 'bitem' + (ok ? '' : ' locked'));
      it.innerHTML = `<img src="img/${catImg(t, 0)}.webp" alt="" loading="lazy"><div><b>${ok ? D.name : '???'}</b> <span class="chips" style="display:inline-flex"><span>${D.roleIcon} ${D.role}</span></span>
        <p>${ok ? D.line : '🔒 Unlock: ' + unlockText(u)}</p><div class="looks">${[1, 2, 3].map(r => `<img src="img/${catImg(t, r)}.webp" alt="" loading="lazy">`).join('')}</div>
        ${ok ? `<div class="tree">★★★ ${D.skill3.name}: ${D.skill3.line}<br>★★★★ ${D.masteries.map(m => m.icon + ' ' + m.name).join(' or ')}</div>` : ''}</div>`;
      list.appendChild(it);
    });
    list.appendChild(el('div', 'bhd', 'Heroes'));
    HERO_ORDER.forEach(id => {
      const H = HEROES[id], ok = ownsHero(id);
      const it = el('div', 'bitem' + (ok ? '' : ' locked'));
      it.innerHTML = `<img src="img/${H.img}.webp" alt="" loading="lazy"><div><b>${ok ? H.name : '???'}</b> <span class="chips" style="display:inline-flex"><span>🦸 Hero</span></span><p>${ok ? H.line + ' Pounces on big foes.' : '🔒 Unlock: ' + unlockText(unlockOf('hero', id))}</p></div>`;
      list.appendChild(it);
    });
  } else if (tab === 'skills') {
    SKILL_ORDER.forEach(k => {
      const D = SKILLS[k], ok = hasSkill(k), u = unlockOf('skill', k);
      const it = el('div', 'bitem' + (ok ? '' : ' locked'));
      it.innerHTML = `<img src="img/${D.img}.webp" alt="" loading="lazy"><div><b>${ok ? D.name : '???'}</b><p>${ok ? D.line : '🔒 Unlock: ' + unlockText(u)}</p>${ok ? `<div class="tree">⏳ Recharge ${D.cd}s<br>📚 Right answer: ${D.mega}</div>` : ''}</div>`;
      list.appendChild(it);
    });
  } else {
    const row = t => {
      const D = FOES[t]; const ok = SAVE.dev || t === 'mouse' || SAVE.seen['foe:' + t] || SAVE.seen['boss:' + t];
      const it = el('div', 'bitem' + (ok ? '' : ' locked'));
      it.innerHTML = `<img src="img/${D.img}.webp" alt="" loading="lazy"><div><b>${ok ? D.name : '???'}</b>${D.boss ? ' <span class="chips" style="display:inline-flex"><span>👑 Boss</span></span>' : D.mid ? ' <span class="chips" style="display:inline-flex"><span>⚔️ Mid-boss</span></span>' : ''}<p>${ok ? D.line : 'Not met yet.'}</p>${ok && D.tip ? `<div class="tree">${D.tip}</div>` : ''}</div>`;
      list.appendChild(it);
    };
    ISLANDS.forEach(I => {
      list.appendChild(el('div', 'bhd', I.name + ' · ' + I.topic));
      const set = I.id === 'home' ? ['mouse', 'gold', 'shrew', 'slime', 'beetle', 'bubblemouse', 'crow', 'drummer', 'moth', I.mid, ...I.bosses] : [...I.foes, I.mid, I.boss];
      set.forEach(row);
    });
  }
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { Audio2.sfx('tap'); openBook(t.dataset.t); });
$('bookX').onclick = () => { $('book').hidden = true; overlays.delete('book'); Audio2.sfx('close'); };
$('wBook').onclick = () => { Audio2.sfx('tap'); openBook(); };
$('tBook').onclick = () => { Audio2.init(); Audio2.sfx('tap'); openBook(); };
$('wBack').onclick = () => { Audio2.sfx('tap'); showTitle(); };
$('tSound').onclick = () => { Audio2.init(); SAVE.music = SAVE.sfx = !(SAVE.music && SAVE.sfx); persist(); Audio2.setOpts({ sfx: SAVE.sfx, music: SAVE.music }); $('tSound').textContent = SAVE.sfx ? '🔊' : '🔇'; if (SAVE.music) Audio2.play('menu'); };
/* (the 5-tap tester mode was removed on 28 Nov 2026; the robot tools still set SAVE.dev in their own saves) */

/* age gate (neutral): it only decides which kind of ads are shown */
(function setupAge() {
  const s = $('ageSel'), y = new Date().getFullYear();
  s.appendChild(new Option('Year', ''));
  for (let i = y; i >= y - 100; i--) s.appendChild(new Option(String(i), String(i)));
  $('ageOk').onclick = () => {
    const v = +s.value; if (!v) { Audio2.sfx('deny'); s.focus(); return; }
    SAVE.by = v; SAVE.child = (y - v) < 13; persist();
    $('age').hidden = true; overlays.delete('age'); Audio2.sfx('right');
    if (!SAVE.seen.tut1) startStage(0, 0); else showSea();
  };
})();
$('playBtn').onclick = () => {
  Audio2.init(); Audio2.setOpts({ sfx: SAVE.sfx, music: SAVE.music }); Audio2.sfx('tap'); Audio2.play('menu');
  if (!SAVE.by) { $('age').hidden = false; overlays.add('age'); return; }
  if (!SAVE.seen.tut1 && !cleared('home')) { startStage(0, 0); return; }
  showSea();
};

/* ---------- main loop ---------- */
let lastTs = 0, acc = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
  if (screen !== 'battle' || !B || SIM.on) return;
  if (!B.paused) {
    acc += dt * B.speed * B.slow * (TUT.active ? TUT.slow : 1);
    let n = 0;
    while (acc >= STEP && n < 10) { update(STEP); acc -= STEP; n++; if (!B) return; }
    if (n >= 10) acc = 0;
    tutTick(dt); hintTick(dt);
  }
  render();
  tickUI(dt);
}
let hudT = 0, goalSeen = [true, true, true];
function tickUI(dt) {
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.12; UI.hud(); refreshRing();
    const G = goalsNow();
    G.forEach((ok, i) => { const e = $('g' + i); e.classList.toggle('off', !ok); if (!ok && goalSeen[i]) { e.classList.remove('lost'); void e.offsetWidth; e.classList.add('lost'); } goalSeen[i] = ok; });
    const left = B.S.par - B.clock, c = $('cClock');
    $('vClock').textContent = '⏱ ' + fmtTime(left); c.classList.toggle('late', left <= 0); c.classList.toggle('hurry', left > 0 && left < 20);
  }
  document.querySelectorAll('.spell').forEach(b => {
    const id = b.dataset.id;
    if (id === 'hero') { const h = B.hero; if (!h) return; b.querySelector('.cd').style.setProperty('--p', h.dead ? (h.rt / HERO.respawn * 100) + '%' : '0%'); b.querySelector('.t').textContent = h.dead ? Math.ceil(h.rt) : ''; b.classList.toggle('aim', !!h.sel); return; }
    const s = B.skills[id]; if (!s) return;
    b.querySelector('.cd').style.setProperty('--p', (s.cd / s.max * 100) + '%');
    b.querySelector('.t').textContent = s.cd > 0 ? Math.ceil(s.cd) : '';
    b.classList.toggle('ready', s.cd <= 0 && B.state === 'wave' && UI.aim !== id);
  });
  if (B.boss && !B.boss.dead) { $('bossBar').hidden = false; $('bossFill').style.width = (Math.max(0, B.boss.hp) / B.boss.max * 100) + '%'; $('bossBar').classList.toggle('rage', !!B.boss.enraged); } else if (!$('bossBar').hidden) { $('bossBar').hidden = true; $('vWave').hidden = false; }
  // hand
  const hd = $('hand');
  if (UI.handFn) { let p = null; try { p = UI.handFn(); } catch (e) {} if (p) { const bob = Math.abs(Math.sin(performance.now() / 260)) * 12; hd.style.transform = `translate(${p[0] - 18}px,${p[1] + 6 + bob}px)`; hd.style.opacity = 1; hd.hidden = false; } else hd.hidden = true; }
  else if (UI.handDrag) {
    const d = UI.handDrag; d.t = (d.t + dt / 1.6) % 1;
    const a = d.fromFn(), b = d.toFn(), p = clamp((d.t - 0.15) / 0.6, 0, 1), e = p * p * (3 - 2 * p);
    hd.style.transform = `translate(${lerp(a[0], b[0], e) - 18}px,${lerp(a[1], b[1], e) + 6}px) scale(${d.t < 0.15 ? 1.15 : 1})`;
    hd.style.opacity = d.t > 0.85 ? (1 - d.t) / 0.15 : 1;
  }
  placeMentor();
}

/* ---------- boot ---------- */
async function boot() {
  resizeView();
  window.addEventListener('resize', () => { if (screen === 'battle' && B) fitView(); else resizeView(); if (UI.ring) closeRing(); });
  let done = 0;
  const first = ['title', 'logo', 'mochi', 'coin', 'heart', 'star'];
  await Promise.all(first.map(n => loadImg(n).then(() => { done++; $('lbar').style.width = (done / first.length * 100) + '%'; })));
  CORE.forEach(n => { if (!IMG[n]) loadImg(n); });
  $('loading').hidden = true;
  $('tSound').textContent = SAVE.sfx ? '🔊' : '🔇';
  showTitle();
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && B && screen === 'battle' && !overlays.size && !SIM.on && B.state !== 'won' && B.state !== 'lost') openPause(); });
window.WWD = { get B() { return B; }, startStage, showSea, SAVE: () => SAVE, update, askWord, UI, TUT, SIM, FXOFF };
boot();
