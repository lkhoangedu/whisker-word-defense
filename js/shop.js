'use strict';
/* Whisker Word Defense: the Shop. Diamonds buy cats, heroes, lasting training (the Cat Gym) and power skills. */

function refreshGems() {
  const n = SAVE.gems || 0;
  $('wGems').textContent = n; $('sGems').textContent = n;
  if (B) UI.hud();
}
function notEnough(cost) {
  Audio2.sfx('deny');
  UI.toast('Not enough diamonds', 'You need ' + (cost - (SAVE.gems || 0)) + ' more 💎. Win games to earn them.', 'gem');
}
/* big buys ask first */
function askBuy(o, fn) {
  const have = SAVE.gems || 0;
  if (have < o.cost) {
    Audio2.sfx('deny');
    showCard({ img: o.img, tag: 'NOT ENOUGH 💎', tagCls: 'boss', title: o.name, line: `Costs ${o.cost} 💎. You have ${have}.`, chips: ['🏆 Win games for diamonds', '▶ An ad doubles them'], buttons: [{ label: 'OK', cls: 'plain' }] });
    return;
  }
  showCard({ img: o.img, tag: 'BUY?', tagCls: 'cat', title: o.name, line: o.line, chips: [{ cls: 'gem', t: '💎 ' + o.cost }, 'You have ' + have + ' 💎'],
    buttons: [{ label: 'Back', cls: 'plain' }, { label: `Buy · ${o.cost} 💎`, cls: 'green', fn: () => { if (!spendGems(o.cost)) return; Audio2.sfx('unlock'); fn(); refreshGems(); } }] });
}
/* a cat or a hero that costs diamonds */
function buyUnlock(u, after) {
  const cat = u.k === 'cat', D = cat ? CATS[u.id] : HEROES[u.id];
  if (!cat && !hasHero()) { Audio2.sfx('deny'); UI.toast('Not yet', 'Meet Captain Whiskers first: ' + unlockText(unlockOf('hero', 'hero')), 'hero'); return; }
  askBuy({ img: cat ? catImg(u.id, 0) : D.img, name: D.name, line: D.line, cost: u.gems }, () => {
    SAVE.own[u.k + ':' + u.id] = 1; if (!cat) SAVE.hero = u.id; persist();
    UI.toast(D.name + ' joins!', cat ? 'Add it in 🐾 Team' : 'Your new hero leads the next game', cat ? catImg(u.id, 0) : D.img);
    if (after) after();
  });
}

/* ---------- Cat Gym: lasting training ---------- */
const upTracks = type => type === 'bell' ? ['pow'] : ['pow', 'spd', 'rng'];
function upLabel(type, tr) {
  let what = { pow: 'Damage', spd: 'Attack speed', rng: 'Range' }[tr], per = { pow: 6, spd: 5, rng: 4 }[tr];
  if (type === 'guard') { if (tr === 'pow') what = 'Kitten damage'; if (tr === 'spd') { what = 'Kitten health'; per = 8; } if (tr === 'rng') what = 'Move range'; }
  if (type === 'bell') { what = 'Cheer'; per = 2; }
  return { what, per, icon: { pow: '💪', spd: '⚡', rng: '🎯' }[tr] };
}
function buyUp(type, tr) {
  const lv = (SAVE.up[type] || {})[tr] || 0; if (lv >= UP.cost.length) return;
  const cost = UP.cost[lv];
  if (!spendGems(cost)) { notEnough(cost); return; }
  (SAVE.up[type] = SAVE.up[type] || {})[tr] = lv + 1; persist();
  Audio2.sfx('merge'); drawShop(); refreshGems();
}
function buySpecial(type) {
  const S = SPECIALS[type], D = CATS[type];
  askBuy({ img: catImg(type, 3), name: S.name, line: D.name + ': ' + S.line, cost: UP.special }, () => { (SAVE.up[type] = SAVE.up[type] || {}).sp = 1; persist(); UI.toast(S.name + '!', D.name + ' learned it for good', catImg(type, 0)); drawShop(); });
}

/* ---------- the Shop screen ---------- */
let shopTab = 'cats';
function openShop(tab) {
  if (tab) shopTab = tab;
  $('shop').hidden = false; overlays.add('shop');
  drawShop(true);
}
function drawShop(top) {
  const list = $('slist'), have = SAVE.gems || 0, y = list.scrollTop;
  document.querySelectorAll('.tab2').forEach(t => t.classList.toggle('on', t.dataset.t === shopTab));
  list.innerHTML = ''; list.className = 'blist' + (shopTab === 'gym' ? ' gym' : '');
  const note = t => list.appendChild(el('div', 'bnote', t));
  const price = (cost, fn) => { const b = el('button', 'buy' + (have >= cost ? '' : ' poor'), cost + ' 💎'); b.onclick = () => { Audio2.sfx('tap'); fn(); }; return b; };
  const tag = (cls, t) => el('span', 'buy ' + cls, t);
  if (shopTab === 'cats') {
    note('Your first five cats are free. These cats join for diamonds, and stay for good.');
    UNLOCKS.filter(u => u.k === 'cat' && u.gems).sort((a, b) => a.gems - b.gems).forEach(u => {
      const D = CATS[u.id], ok = hasCat(u.id);
      const it = el('div', 'bitem');
      it.innerHTML = `<img src="img/${catImg(u.id, 0)}.webp" alt="" loading="lazy"><div><b>${D.name}</b> <span class="chips" style="display:inline-flex"><span>${D.roleIcon} ${D.role}</span></span><p>${D.line}</p><div class="act"></div></div>`;
      it.querySelector('.act').appendChild(ok ? tag('own', '✓ Yours') : price(u.gems, () => buyUnlock(u, () => drawShop())));
      list.appendChild(it);
    });
  } else if (shopTab === 'heroes') {
    note('One hero walks the road in every game. Stronger heroes cost diamonds.');
    HERO_ORDER.forEach(id => {
      const H = HEROES[id], u = unlockOf('hero', id), ok = ownsHero(id), on = ok && heroDef() === H;
      const it = el('div', 'bitem');
      it.innerHTML = `<img src="img/${H.img}.webp" alt="" loading="lazy"><div><b>${H.name}</b><p>${H.line}</p><div class="chips"><span>❤️ ${H.hp}</span><span>⚔️ ${Math.round(H.dmg / H.rate)} a second</span><span>🐾 Pounce ${H.pounceDmg}</span></div><div class="act"></div></div>`;
      const act = it.querySelector('.act');
      if (on) act.appendChild(tag('own', '✓ Leading'));
      else if (ok) { const b = el('button', 'buy use', 'Lead the team'); b.onclick = () => { SAVE.hero = id; persist(); Audio2.sfx('pop'); drawShop(); }; act.appendChild(b); }
      else if (u.gems) act.appendChild(price(u.gems, () => buyUnlock(u, () => drawShop())));
      else act.appendChild(tag('poor', '🔒 ' + unlockText(u)));
      list.appendChild(it);
    });
  } else if (shopTab === 'power') {
    note('Tap the 💎 button in a game to use these. No question needed. You pay each time.');
    GEM_SKILL_ORDER.forEach(id => {
      const D = GEM_SKILLS[id];
      const it = el('div', 'bitem');
      it.innerHTML = `<img src="img/${D.img}.webp" alt="" loading="lazy"><div><b>${D.name}</b><p>${D.line}</p><div class="chips"><span class="gem">💎 ${D.gems} each use</span><span>⏳ ${D.cd}s</span></div></div>`;
      list.appendChild(it);
    });
  } else {
    note('Training lasts for good. Each level costs more. A ★ lesson teaches a cat one special trick.');
    CAT_ORDER.filter(hasCat).forEach(type => {
      const D = CATS[type], U = SAVE.up[type] || {}, S = SPECIALS[type];
      const it = el('div', 'bitem');
      it.innerHTML = `<img src="img/${catImg(type, 0)}.webp" alt="" loading="lazy"><div><b>${D.name}</b></div>`;
      const body = it.lastChild;
      upTracks(type).forEach(tr => {
        const lv = U[tr] || 0, L = upLabel(type, tr), max = lv >= UP.cost.length;
        const row = el('div', 'up', `<span class="ul">${L.icon} ${L.what} <i>+${lv * L.per}%</i></span><span class="pips">${'●'.repeat(lv)}${'○'.repeat(UP.cost.length - lv)}</span>`);
        row.appendChild(max ? tag('own', 'MAX') : price(UP.cost[lv], () => buyUp(type, tr)));
        body.appendChild(row);
      });
      const row = el('div', 'up sp', `<span class="ul">★ ${S.name}<small>${S.line}</small></span>`);
      row.appendChild(U.sp ? tag('own', '✓ Learned') : price(UP.special, () => buySpecial(type)));
      body.appendChild(row);
      list.appendChild(it);
    });
  }
  list.scrollTop = top ? 0 : y;
  $('sGems').textContent = have;
}
document.querySelectorAll('.tab2').forEach(t => t.onclick = () => { Audio2.sfx('tap'); shopTab = t.dataset.t; drawShop(true); });
$('shopX').onclick = () => { $('shop').hidden = true; overlays.delete('shop'); Audio2.sfx('close'); refreshGems(); };
$('wShop').onclick = () => { Audio2.init(); Audio2.sfx('tap'); openShop(); };
$('wGemP').onclick = () => { Audio2.init(); Audio2.sfx('tap'); openShop(); };

/* ---------- power skills in a game ---------- */
function openPower() {
  if (!B || B.tut || B.state === 'won' || B.state === 'lost') return;
  const have = SAVE.gems || 0, foes = B.foes.some(f => !f.dead);
  const choices = GEM_SKILL_ORDER.map(id => {
    const D = GEM_SKILLS[id], cd = B.gemCd[id] || 0;
    const why = cd > 0 ? 'Ready in ' + Math.ceil(cd) + 's' : have < D.gems ? 'Need ' + D.gems + ' 💎' : id === 'cake' ? (B.hearts >= B.maxHearts ? 'Hearts are full' : '') : (foes ? '' : 'No foes yet');
    return { icon: `<img src="img/${D.img}.webp" alt="">`, label: D.name, line: `${D.line}<em>${why || D.gems + ' 💎'}</em>`, off: !!why,
      fn: () => { if (why) { Audio2.sfx('deny'); UI.toast(D.name, why, D.img); return; } if (!spendGems(D.gems)) return; castGem(id); UI.hud(); } };
  });
  showCard({ noPic: true, tag: 'POWER SKILLS', tagCls: 'win', title: 'You have ' + have + ' 💎', line: 'Very strong. No question needed.', choices, buttons: [{ label: 'Back', cls: 'plain' }] });
}
