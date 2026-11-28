/* Whisker Word Defense v3 — audio: synthesised SFX + looping music tracks */
'use strict';

const Audio2 = (() => {
  let ctx = null, master, sfxBus, musicBus, noiseBuf;
  const opts = { sfx: true, music: true };
  const last = {};               // throttle per sound
  const tracks = {};             // name -> AudioBuffer
  const trackFiles = { menu: 'audio/menu.mp3', battle: 'audio/battle.mp3', night: 'audio/night.mp3', boss: 'audio/boss.mp3', win: 'audio/win.mp3', lose: 'audio/lose.mp3' };
  const lazy = {};               // island tracks, fetched the first time they are wanted
  let cur = null;                // {name, src, gain}
  let wanted = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = opts.sfx ? 0.55 : 0; sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = opts.music ? 0.42 : 0; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loadTracks();
  }

  function loadTrack(name, url) {
    if (lazy[name]) return; lazy[name] = 1;
    {
      fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
        .then(buf => { tracks[name] = buf; if (wanted === name && (!cur || cur.name !== name)) play(name); })
        .catch(() => {});
    }
  }
  function loadTracks() { Object.entries(trackFiles).forEach(([name, url]) => loadTrack(name, url)); }

  function setOpts(o) {
    Object.assign(opts, o);
    if (!ctx) return;
    sfxBus.gain.setTargetAtTime(opts.sfx ? 0.55 : 0, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(opts.music ? 0.42 : 0, ctx.currentTime, 0.1);
  }

  /* ---- music ---- */
  function play(name, fade = 0.8) {
    wanted = name;
    if (!ctx) return;
    if (!tracks[name] && !trackFiles[name]) loadTrack(name, 'audio/' + name + '.mp3');
    if (cur && cur.name === name) return;
    const buf = tracks[name];
    if (cur) { const c = cur; c.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); setTimeout(() => { try { c.src.stop(); } catch (e) {} }, fade * 1500); cur = null; }
    if (!buf) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0.03; src.loopEnd = buf.duration - 0.03;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(musicBus);
    src.start(); g.gain.setTargetAtTime(1, ctx.currentTime, fade / 3);
    cur = { name, src, gain: g };
  }
  function stinger(name) {   // one-shot jingle; ducks the loop
    if (!ctx || !tracks[name]) return;
    if (cur) { const c = cur; c.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => { try { c.src.stop(); } catch (e) {} }, 400); cur = null; wanted = null; }
    const src = ctx.createBufferSource(); src.buffer = tracks[name];
    const g = ctx.createGain(); g.gain.value = 1; src.connect(g); g.connect(musicBus); src.start();
  }
  function stop() { wanted = null; if (cur && ctx) { const c = cur; c.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2); setTimeout(() => { try { c.src.stop(); } catch (e) {} }, 800); cur = null; } }

  /* ---- synth helpers ---- */
  function tone(f, dur, { type = 'sine', vol = 0.3, at = 0.005, f2 = null, delay = 0, q = null, filt = null, vib = 0 } = {}) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filt) { const bq = ctx.createBiquadFilter(); bq.type = filt; bq.frequency.value = q || 1200; node.connect(bq); node = bq; }
    if (vib) { const l = ctx.createOscillator(); l.frequency.value = 7; const lg = ctx.createGain(); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05); }
    node.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, { vol = 0.3, type = 'lowpass', f = 1200, f2 = null, q = 0.8, delay = 0, at = 0.003 } = {}) {
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const bq = ctx.createBiquadFilter(); bq.type = type; bq.Q.value = q; bq.frequency.setValueAtTime(f, t);
    if (f2) bq.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq); bq.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  const SFX = {
    tap: () => tone(760, 0.06, { type: 'triangle', vol: 0.16, f2: 980 }),
    pop: () => { tone(420, 0.09, { vol: 0.22, f2: 880 }); },
    close: () => tone(700, 0.07, { type: 'triangle', vol: 0.12, f2: 420 }),
    deny: () => { tone(220, 0.12, { type: 'square', vol: 0.06, f2: 180 }); },
    build: () => { noise(0.14, { vol: 0.35, f: 500, f2: 120 }); tone(180, 0.12, { vol: 0.3, f2: 90 }); tone(1046, 0.1, { type: 'triangle', vol: 0.1, delay: 0.08 }); tone(1568, 0.14, { type: 'triangle', vol: 0.08, delay: 0.14 }); },
    sell: () => { tone(1318, 0.06, { vol: 0.12 }); tone(988, 0.1, { vol: 0.12, delay: 0.06 }); tone(659, 0.14, { vol: 0.12, delay: 0.12 }); },
    pew: () => { tone(980 + Math.random() * 160, 0.07, { type: 'triangle', vol: 0.09, f2: 1800 }); noise(0.04, { vol: 0.05, type: 'highpass', f: 3000 }); },
    thwip: () => noise(0.05, { vol: 0.08, type: 'bandpass', f: 1800, q: 2 }),
    zap: () => { noise(0.16, { vol: 0.14, type: 'bandpass', f: 4000, f2: 900, q: 3 }); tone(1400, 0.14, { type: 'square', vol: 0.05, f2: 220 }); },
    thunder: () => { noise(0.7, { vol: 0.4, f: 2400, f2: 120 }); tone(90, 0.6, { type: 'sawtooth', vol: 0.12, f2: 40, filt: 'lowpass', q: 400 }); },
    lob: () => noise(0.18, { vol: 0.06, type: 'bandpass', f: 600, f2: 1400, q: 2 }),
    splash: () => { noise(0.32, { vol: 0.22, f: 1600, f2: 260 }); tone(320, 0.18, { vol: 0.14, f2: 110 }); tone(520, 0.08, { vol: 0.08, f2: 760, delay: 0.1 }); },
    clank: () => { tone(1900, 0.05, { type: 'square', vol: 0.05 }); tone(2600, 0.08, { type: 'square', vol: 0.035, delay: 0.01 }); },
    hit: () => noise(0.05, { vol: 0.12, f: 900 }),
    slash: () => noise(0.08, { vol: 0.1, type: 'bandpass', f: 2500, f2: 800, q: 1.5 }),
    poof: () => { noise(0.2, { vol: 0.14, type: 'bandpass', f: 900, f2: 240, q: 1 }); tone(600, 0.08, { vol: 0.05, f2: 300 }); },
    squish: () => { tone(260, 0.14, { vol: 0.15, f2: 90 }); noise(0.1, { vol: 0.08, f: 700 }); },
    coin: () => { tone(1318, 0.06, { vol: 0.1 }); tone(1760, 0.14, { vol: 0.1, delay: 0.05 }); },
    bigcoin: () => { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.12, delay: i * 0.05 })); },
    meow: () => { const b = 480 + Math.random() * 120; tone(b, 0.34, { type: 'sawtooth', vol: 0.09, f2: b * 1.55, filt: 'bandpass', q: 1300 }); tone(b * 1.5, 0.22, { type: 'sawtooth', vol: 0.07, f2: b * 0.9, filt: 'bandpass', q: 1100, delay: 0.17 }); },
    merge: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.14, delay: i * 0.06 })); noise(0.5, { vol: 0.05, type: 'highpass', f: 6000, delay: 0.1 }); },
    wave: () => { [262, 330, 392].forEach(f => tone(f, 0.55, { type: 'sawtooth', vol: 0.06, filt: 'lowpass', q: 1400, at: 0.05 })); tone(523, 0.5, { type: 'sawtooth', vol: 0.05, filt: 'lowpass', q: 1800, at: 0.05, delay: 0.25 }); },
    boss: () => { tone(110, 1.1, { type: 'sawtooth', vol: 0.16, f2: 55, filt: 'lowpass', q: 600, vib: 6 }); noise(0.9, { vol: 0.18, f: 600, f2: 90 }); },
    right: () => { tone(784, 0.1, { type: 'triangle', vol: 0.16 }); tone(1046, 0.18, { type: 'triangle', vol: 0.16, delay: 0.09 }); tone(1568, 0.24, { type: 'sine', vol: 0.08, delay: 0.16 }); },
    wrong: () => { tone(240, 0.16, { type: 'square', vol: 0.06, f2: 200 }); tone(190, 0.26, { type: 'square', vol: 0.06, f2: 150, delay: 0.14 }); },
    whoosh: () => noise(0.9, { vol: 0.16, type: 'bandpass', f: 400, f2: 2600, q: 0.7, at: 0.4 }),
    boom: () => { tone(130, 0.55, { vol: 0.5, f2: 35 }); noise(0.7, { vol: 0.4, f: 1400, f2: 80 }); },
    nap: () => { [880, 740, 660, 554, 440].forEach((f, i) => tone(f, 0.3, { vol: 0.1, delay: i * 0.12, vib: 8 })); },
    heal: () => { tone(1200, 0.18, { type: 'triangle', vol: 0.05, f2: 1700 }); },
    stomp: () => { tone(80, 0.45, { vol: 0.5, f2: 30 }); noise(0.4, { vol: 0.3, f: 500, f2: 60 }); },
    gift: () => { [1318, 1568, 1976, 2637].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.09, delay: i * 0.07 })); },
    crit: () => { tone(1500, 0.12, { type: 'square', vol: 0.06, f2: 2200 }); noise(0.08, { vol: 0.1, type: 'highpass', f: 2000 }); },
    bonk: () => { tone(330, 0.16, { type: 'square', vol: 0.08, f2: 160 }); },
    pounce: () => { noise(0.25, { vol: 0.12, type: 'bandpass', f: 500, f2: 2000 }); tone(300, 0.2, { type: 'triangle', vol: 0.1, f2: 700 }); },
    shield: () => { tone(600, 0.4, { type: 'triangle', vol: 0.1, f2: 1200, vib: 20 }); },
    shatter: () => { noise(0.5, { vol: 0.3, type: 'highpass', f: 2500 }); [2093, 1760, 2637].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.08, delay: i * 0.04 })); },
    ding: () => tone(1568, 0.5, { type: 'sine', vol: 0.06 }),
    star: () => { tone(1046, 0.12, { type: 'triangle', vol: 0.16 }); tone(2093, 0.25, { type: 'sine', vol: 0.08, delay: 0.05 }); },
    flap: () => noise(0.06, { vol: 0.05, type: 'bandpass', f: 500, q: 2 }),
    ice: () => { tone(2200, 0.09, { type: 'triangle', vol: 0.06, f2: 3200 }); noise(0.06, { vol: 0.05, type: 'highpass', f: 5000 }); },
    freeze: () => { [2637, 2093, 1568].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.09, delay: i * 0.05 })); noise(0.4, { vol: 0.12, type: 'highpass', f: 4000 }); },
    cannon: () => { tone(110, 0.3, { vol: 0.4, f2: 40 }); noise(0.22, { vol: 0.3, f: 900, f2: 120 }); },
    laser: () => tone(1700, 0.12, { type: 'sawtooth', vol: 0.03, f2: 1500, filt: 'bandpass', q: 1800 }),
    flame: () => noise(0.22, { vol: 0.07, type: 'bandpass', f: 500, f2: 1500, q: 0.6 }),
    chord: () => { [196, 247, 294].forEach(f => tone(f, 0.35, { type: 'sawtooth', vol: 0.07, filt: 'lowpass', q: 1800, vib: 6 })); noise(0.08, { vol: 0.08, type: 'highpass', f: 3000 }); },
    cash: () => { tone(1568, 0.07, { type: 'square', vol: 0.05 }); tone(2093, 0.16, { type: 'triangle', vol: 0.09, delay: 0.06 }); },
    dig: () => { noise(0.3, { vol: 0.2, f: 500, f2: 150 }); tone(160, 0.2, { vol: 0.12, f2: 70 }); },
    bubble: () => { tone(900, 0.07, { vol: 0.14, f2: 1900 }); noise(0.05, { vol: 0.08, type: 'highpass', f: 3500 }); },
    siren: () => { for (let i = 0; i < 3; i++) { tone(660, 0.22, { type: 'square', vol: 0.06, f2: 880, delay: i * 0.3 }); tone(880, 0.1, { type: 'square', vol: 0.05, f2: 660, delay: i * 0.3 + 0.2 }); } },
    curse: () => { tone(330, 0.5, { type: 'sawtooth', vol: 0.1, f2: 110, filt: 'lowpass', q: 900, vib: 14 }); noise(0.4, { vol: 0.1, f: 800, f2: 200 }); },
    blink: () => { tone(1800, 0.08, { type: 'square', vol: 0.04, f2: 600 }); tone(600, 0.08, { type: 'square', vol: 0.04, f2: 1800, delay: 0.08 }); },
    dash: () => noise(0.18, { vol: 0.08, type: 'bandpass', f: 2500, f2: 600, q: 2 }),
    gust: () => noise(1.0, { vol: 0.22, type: 'bandpass', f: 300, f2: 1800, q: 0.5, at: 0.3 }),
    horn: () => { tone(294, 0.5, { type: 'sawtooth', vol: 0.12, filt: 'lowpass', q: 1300, at: 0.04 }); tone(440, 0.6, { type: 'sawtooth', vol: 0.1, filt: 'lowpass', q: 1500, at: 0.04, delay: 0.2 }); },
    unlock: () => { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.13, delay: i * 0.07 })); }
  };
  const GAP = { ice: 0.06, laser: 0.14, flame: 0.2, chord: 0.2, cash: 0.1, bubble: 0.05, dig: 0.15, dash: 0.2, blink: 0.15, cannon: 0.1, pew: 0.05, thwip: 0.04, hit: 0.04, zap: 0.06, splash: 0.08, clank: 0.08, poof: 0.05, coin: 0.06, slash: 0.06, heal: 0.15, squish: 0.06, flap: 0.12 };

  function sfx(name) {
    if (!ctx || !opts.sfx || !SFX[name]) return;
    const now = ctx.currentTime, g = GAP[name] || 0.02;
    if (last[name] && now - last[name] < g) return;
    last[name] = now;
    try { SFX[name](); } catch (e) {}
  }

  /* the phone apps go quiet while the game is in the background or an ad video plays */
  function pause() { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); }
  return { init, sfx, play, stop, stinger, setOpts, pause, resume, get ready() { return !!ctx; } };
})();
