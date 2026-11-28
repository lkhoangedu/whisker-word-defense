// Store pictures from the real game: node tools/store-shots.js (serve www/ on 127.0.0.1:8799 first:
// python3 -m http.server 8799 -d www). Writes store/{ios-iphone,ios-ipad,android}/NN-name.png
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'store', 'screenshots');
const SIZES = [['iphone', 1311, 603], ['ipad', 1376, 1032], ['android', 960, 540]];   // ×2 = 2622×1206, 2752×2064, 1920×1080
(async () => {
  const b = await chromium.launch();
  for (const [tag, w, h] of SIZES) {
    fs.mkdirSync(path.join(OUT, tag), { recursive: true });
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    await ctx.addInitScript(() => { localStorage.setItem('wwd3_save', JSON.stringify({ by: 1990, seen: { tut1: 1 }, st: { home: [7, 7, 7, 7, 3, 1], energy: [7, 7, 3, 1, 0, 0], environment: [7, 3, 0, 0, 0, 0] }, clear: { home: 6, energy: 4, environment: 2 }, v4: 1, gems: 420, sfx: false, music: false })); });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const shot = async n => { await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, tag, n + '.png') }); };
    const dismiss = async () => { for (let i = 0; i < 6; i++) { if (!(await p.evaluate(() => !$('card').hidden))) break; await p.click('#cBtns button'); await p.waitForTimeout(300); } };
    await p.goto('http://127.0.0.1:8799/index.html'); await p.waitForTimeout(2500);
    await shot('01-title');
    await p.click('#playBtn'); await p.waitForTimeout(1200); await shot('02-islands');
    await p.evaluate(() => openIsle(1, 2)); await p.waitForTimeout(1200); await shot('03-stage');
    await p.evaluate(() => { document.getElementById('isle').hidden = true; });
    // a busy battle
    const battle = async (ii, s, boss) => {
      await p.evaluate(([ii, s]) => { UI.hint = () => false; UI.say = () => {}; startStage(ii, s); }, [ii, s]); await p.waitForTimeout(3600); await dismiss();
      await p.evaluate(async boss => {
        B.pads.forEach(q => q.locked = false); B.coins = 1240; B.hearts = 18;
        const P = B.paths[0], mid = pathPos(P, P.len * 0.5);
        const near = B.pads.slice().sort((a, c) => dist(a.x, a.y, mid.x, mid.y) - dist(c.x, c.y, mid.x, mid.y));
        ['guard', 'archer', 'wizard', 'chef', 'cannon', 'bell', 'frost'].forEach((t, i) => { if (near[i] && CATS[t]) { const c = buildCat(near[i], t); if (c && i % 2) c.rank = 1; } });
        startWave(false);
        for (let i = 0; i < 60 * 11; i++) update(1 / 60);
        if (boss) { const f = spawnFoe(B.S.boss, 0, P.len * 0.42, { isBoss: true, hpBase: 1e6 }); f.shieldAt = []; await loadImg(f.def.img + '_w'); await loadImg(f.def.img + '_a'); for (let i = 0; i < 60 * 3; i++) update(1 / 60); f.hp = f.max * 0.55; }
      }, boss);
      await p.waitForTimeout(500); await dismiss();
      await p.evaluate(() => { for (const id of ['banner', 'mentor']) $(id).hidden = true; });
    };
    await battle(0, 3, false); await shot('04-battle');
    await p.evaluate(() => askWord({ title: 'Pop quiz!', icon: 'star', sub: 'Right: +25 coins', good: '+25 coins!' }, () => {})); await shot('05-question');
    await p.evaluate(() => { B.state = 'lost'; }); await p.waitForTimeout(300);
    await p.evaluate(() => showSea()); await p.waitForTimeout(500);
    await battle(5, 4, true); await shot('06-boss');
    await p.evaluate(() => { B.state = 'lost'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { showSea(); openShop(); }); await shot('07-shop');
    console.log(tag, errs.length ? errs.slice(0, 5).join('\n') : 'ok');
    await ctx.close();
  }
  await b.close();
})();
