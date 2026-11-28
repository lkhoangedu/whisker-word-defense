/* Whisker Word Defense v3 — game data: cats, skills, foes, layouts, islands, hazards, stage builder */
'use strict';

const WORLD_W = 1280, WORLD_H = 720;
const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/* ---------- Cats ----------
   Two identical cats of the same rank merge into the next rank (max ★★★★). Each rank has its own look. */
const RANK_DMG = [1, 2.35, 5.3, 11.8];
const RANK_RATE = [1, 0.9, 0.82, 0.74];
const RANK_RANGE = [0, 14, 28, 44];

const CATS = {
  archer: {
    name: 'Yarn Archer', cost: 60, color: '#f472b6', role: 'Single', roleIcon: '🎯', air: true, dmgType: 'phys',
    line: 'Quick yarn shots. Hits flyers.', dmg: 14, rate: 0.8, range: 165,
    skill3: { name: 'Double Yarn', line: 'Shoots two foes at once.' },
    masteries: [{ id: 'sniper', name: 'Sniper Purr', icon: '🎯', line: 'Long range. Every 4th shot: CRIT ×4.' }, { id: 'storm', name: 'Yarn Storm', icon: '🌧️', line: 'Every 4s: rains 8 yarn balls.' }]
  },
  guard: {
    name: 'Kitten Guards', cost: 50, color: '#c2410c', role: 'Blocks', roleIcon: '🛡️', air: false, dmgType: 'phys',
    line: 'The Commander sends kittens to block the road.', dmg: 6, rate: 0.9, range: 120, kittens: [2, 2, 3, 3], kittenHp: [70, 150, 300, 600],
    skill3: { name: 'Shield Wall', line: 'Kittens take 40% less damage.' },
    masteries: [{ id: 'knight', name: 'Knight Paws', icon: '⚔️', line: 'Huge HP. Three brave knights.' }, { id: 'ninja', name: 'Ninja Paws', icon: '🥷', line: 'Dodge hits. Throw stars at flyers.' }]
  },
  chef: {
    name: 'Chef Cat', cost: 80, color: '#f59e0b', role: 'Area', roleIcon: '💥', air: false, dmgType: 'phys',
    line: 'Soup pot splash. Slows foes.', dmg: 20, rate: 1.9, range: 160, splash: 62,
    skill3: { name: 'Hot Soup', line: 'Soup puddles burn foes.' },
    masteries: [{ id: 'giant', name: 'Giant Pot', icon: '🍲', line: 'Bigger, harder pots. Knockback.' }, { id: 'freeze', name: 'Freeze Soup', icon: '🧊', line: 'Icy soup freezes foes.' }]
  },
  wizard: {
    name: 'Thunder Wizard', cost: 90, color: '#60a5fa', role: 'Magic', roleIcon: '⚡', air: true, dmgType: 'magic',
    line: 'Chain lightning. Ignores shells.', dmg: 22, rate: 1.5, range: 150, chains: 3,
    skill3: { name: 'Static', line: 'Zaps can stun foes.' },
    masteries: [{ id: 'stormcaller', name: 'Storm Caller', icon: '🌩️', line: 'Every 6s: a giant thunder strike.' }, { id: 'spark', name: 'Spark Wizard', icon: '✨', line: 'Chains to 6 foes, faster.' }]
  },
  bell: {
    name: 'Bell Cat', cost: 75, color: '#fbbf24', role: 'Support', roleIcon: '🔔', air: false, dmgType: 'none',
    line: 'Cheers up its nearest cats: faster attacks.', line2: 'Two bells on one cat: the second adds half.', range: 0, buff: [0.2, 0.3, 0.4, 0.5], links: [2, 2, 3, 4],
    skill3: { name: 'Coin Chime', line: 'Cheers 3 cats. Their kills drop +2 coins.' },
    masteries: [{ id: 'lucky', name: 'Lucky Bell', icon: '🍀', line: '+50% coins. Cheered cats can crit.' }, { id: 'drum', name: 'War Drum', icon: '🥁', line: 'Cheered cats: much faster, stronger.' }]
  },
  frost: {
    name: 'Frost Fairy', cost: 100, color: '#7dd3fc', role: 'Slows', roleIcon: '❄️', air: true, dmgType: 'magic',
    line: 'Icy shots slow foes down.', dmg: 8, rate: 1.05, range: 150, slow: [0.55, 0.5, 0.45, 0.4],
    skill3: { name: 'Deep Freeze', line: 'Every 5th shot freezes a foe solid.' },
    masteries: [{ id: 'blizzard', name: 'Blizzard', icon: '🌨️', line: 'Every 7s: freezes all foes in range.' }, { id: 'shatter', name: 'Ice Shatter', icon: '💎', line: 'Slowed foes take huge damage.' }]
  },
  cannon: {
    name: 'Captain Boom', cost: 140, color: '#b45309', role: 'Big boom', roleIcon: '💣', air: false, dmgType: 'phys',
    line: 'Slow, heavy, long-range cannon.', dmg: 52, rate: 3.0, range: 240, splash: 72,
    skill3: { name: 'Shrapnel', line: 'Blasts stun foes for a moment.' },
    masteries: [{ id: 'mortar', name: 'Mega Mortar', icon: '🚀', line: 'Huge range and blast.' }, { id: 'twin', name: 'Twin Cannons', icon: '💥', line: 'Fires two cannonballs.' }]
  },
  ninja: {
    name: 'Shadow Paw', cost: 120, color: '#6b7280', role: 'Fast', roleIcon: '🥷', air: true, dmgType: 'phys', trueSight: true,
    line: 'Very fast stars. Never misses sneaky foes.', dmg: 9, rate: 0.36, range: 135,
    skill3: { name: 'Backstab', line: 'Triple damage to stunned or slowed foes.' },
    masteries: [{ id: 'shadow', name: 'Shadow Clone', icon: '👥', line: 'Throws at two foes at once.' }, { id: 'poison', name: 'Poison Star', icon: '☠️', line: 'Stars poison foes over time.' }]
  },
  rock: {
    name: 'Rockstar Cat', cost: 130, color: '#a855f7', role: 'Sound wave', roleIcon: '🎸', air: true, dmgType: 'magic',
    line: 'Loud chords hit every foe around.', dmg: 15, rate: 1.6, range: 130,
    skill3: { name: 'Power Chord', line: 'Every 4th chord stuns foes.' },
    masteries: [{ id: 'metal', name: 'Heavy Metal', icon: '🤘', line: 'Much louder. Pushes foes back.' }, { id: 'lullaby', name: 'Lullaby', icon: '🎵', line: 'Chords slow foes a lot.' }]
  },
  fortune: {
    name: 'Fortune Cat', cost: 110, color: '#eab308', role: 'Coins', roleIcon: '🪙', air: true, dmgType: 'phys',
    line: 'Waves in free coins every few seconds.', dmg: 8, rate: 1.3, range: 140, income: [5, 9, 15, 24], incomeT: 9,
    skill3: { name: 'Lucky Paw', line: 'Foes it hits drop +40% coins.' },
    masteries: [{ id: 'jackpot', name: 'Jackpot', icon: '🎰', line: 'Sometimes: a huge coin shower.' }, { id: 'banker', name: 'Cat Bank', icon: '🏦', line: 'Each round: +8% of your coins.' }]
  },
  astro: {
    name: 'Astro Cat', cost: 170, color: '#22d3ee', role: 'Laser', roleIcon: '🚀', air: true, dmgType: 'magic',
    line: 'Laser grows stronger on one target. Boss killer.', dmg: 6, rate: 0.2, range: 185, ramp: 3.5,
    skill3: { name: 'Overheat', line: 'Laser ramps up much higher.' },
    masteries: [{ id: 'orbital', name: 'Orbital Strike', icon: '🛰️', line: 'Every 9s: blasts the strongest foe.' }, { id: 'prism', name: 'Prism Beam', icon: '🔺', line: 'Beam splits to two more foes.' }]
  },
  dragon: {
    name: 'Ember Dragon Cat', cost: 200, color: '#ef4444', role: 'Fire', roleIcon: '🔥', air: true, dmgType: 'magic',
    line: 'Breathes fire on every foe in front.', dmg: 9, rate: 0.3, range: 125,
    skill3: { name: 'Wildfire', line: 'Burning foes spread fire when they pop.' },
    masteries: [{ id: 'inferno', name: 'Inferno', icon: '🌋', line: 'Wider, hotter flames.' }, { id: 'phoenix', name: 'Phoenix Wave', icon: '🦅', line: 'Every 10s: a wave of fire down the road.' }]
  }
};
const CAT_ORDER = ['archer', 'guard', 'chef', 'wizard', 'bell', 'frost', 'cannon', 'ninja', 'rock', 'fortune', 'astro', 'dragon'];
const catImg = (t, rank = 0) => t + (rank + 1);

/* ---------- Heroes: one walks the road each game. Stronger ones are bought with diamonds. ---------- */
const HEROES = {
  hero:    { name: 'Captain Whiskers', short: 'Captain', img: 'hero', hp: 420, dmg: 24, rate: 0.8, speed: 125, pounceCd: 9, pounceDmg: 90, pounceR: 80, stun: 0.6, respawn: 12,
             line: 'Tap him, then tap the road.', chips: ['🐾 Pounce', '🚧 Blocks'], col: '#fdba74' },
  thunder: { name: 'Dame Thunderpaw', short: 'Dame', img: 'hero_thunder', gems: 600, hp: 780, dmg: 40, rate: 0.85, speed: 118, pounceCd: 9, pounceDmg: 170, pounceR: 120, stun: 1.8, respawn: 11,
             line: 'Her hammer slam stuns every foe around.', chips: ['🔨 Stun slam', '🛡️ Very tough'], col: '#fde047' },
  shogun:  { name: 'Shogun Shadowtail', short: 'Shogun', img: 'hero_shogun', gems: 1500, hp: 980, dmg: 62, rate: 0.55, speed: 170, pounceCd: 5.5, pounceDmg: 300, pounceR: 95, stun: 0.8, respawn: 8,
             line: 'Lightning-fast slashes. Pounces twice as often.', chips: ['⚔️ Fast slashes', '💨 Very quick'], col: '#fca5a5' }
};
const HERO_ORDER = ['hero', 'thunder', 'shogun'];
let HERO = HEROES.hero;

/* ---------- Diamonds: the second currency. They drop in games, stay with the player, and buy cats, heroes, training and power skills. ---------- */
const GEM = { drop: 0.05, gold: 3, mid: 6, boss: 12, win: [6, 8, 10, 12, 14, 16], star: 2 };
/* Cat Gym: five levels on each track, then one special lesson per cat */
const UP = {
  cost: [15, 30, 50, 80, 120], special: 300,
  tracks: [{ id: 'pow', icon: '💪', name: 'Power', line: '+6% damage' }, { id: 'spd', icon: '⚡', name: 'Speed', line: '+5% attack speed' }, { id: 'rng', icon: '🎯', name: 'Reach', line: '+4% range' }],
  per: { pow: 0.06, spd: 0.05, rng: 0.04 },
  guard: { pow: '+6% kitten damage', spd: '+8% kitten health', rng: '+4% move range' }, bell: { pow: '+2% cheer' }
};
const SPECIALS = {
  archer: { name: 'Sharp Eye', line: '15% of shots hit twice as hard.' }, guard: { name: 'Extra Kitten', line: 'One more kitten on the road.' },
  chef: { name: 'Big Ladle', line: 'Soup splashes 25% wider.' }, wizard: { name: 'Long Chain', line: 'Lightning jumps to 2 more foes.' },
  bell: { name: 'Loud Bell', line: 'Cheers one more cat.' }, frost: { name: 'Deep Chill', line: 'Slows foes even more.' },
  cannon: { name: 'Big Barrel', line: 'Blasts are 25% wider.' }, ninja: { name: 'Sharp Stars', line: '15% of stars hit twice as hard.' },
  rock: { name: 'Big Amp', line: 'Sound waves reach 20% further.' }, fortune: { name: 'Lucky Day', line: '40% more free coins.' },
  astro: { name: 'Overcharge', line: 'Lasers hit 20% harder.' }, dragon: { name: 'Hot Breath', line: 'Flames burn 20% hotter.' }
};
/* Power skills cost diamonds, need no answer and are very strong */
const GEM_SKILLS = {
  wind:   { name: 'Strong Wind', img: 'i_wind', gems: 30, cd: 45, line: 'Sweeps every foe back to the start!' },
  freeze: { name: 'Big Freeze', img: 'i_freeze', gems: 20, cd: 45, line: 'Freezes every foe for 8 seconds.' },
  cake:   { name: 'Heart Cake', img: 'i_cake', gems: 40, cd: 60, line: 'Bakes 5 hearts back.' }
};
const GEM_SKILL_ORDER = ['wind', 'freeze', 'cake'];

/* ---------- Skills (pick up to 3 per game). Each one needs a right English answer to fire. ---------- */
const SKILLS = {
  meteor:  { name: 'Meteor', img: 'meteor', cd: 70, aim: true, line: 'Tap the road: three small meteors.' },
  nap:     { name: 'Nap Time', img: 'moon', cd: 95, line: 'All foes sleep and take extra damage.' },
  catnip:  { name: 'Catnip Party', img: 'i_catnip', cd: 80, line: 'All cats attack 60% faster.' },
  yarn:    { name: 'Sticky Yarn', img: 'i_web', cd: 55, aim: true, line: 'Tap the road: a big web holds foes.' },
  rush:    { name: 'Kitten Rush', img: 'i_horn', cd: 75, line: 'Brave kittens charge up the road.' },
  tornado: { name: 'Whirlwind', img: 'i_tornado', cd: 80, aim: true, line: 'Tap the road: blows foes back, and hurts.' },
  fish:    { name: 'Lucky Fish', img: 'i_fish', cd: 90, line: 'Double coins for a while.' },
  thunder: { name: 'Thunder Purr', img: 'i_storm', cd: 85, line: 'Zaps and stuns every foe.' }
};
const SKILL_ORDER = ['meteor', 'nap', 'catnip', 'yarn', 'rush', 'tornado', 'fish', 'thunder'];

/* ---------- Unlocks: the first cats and all skills by clearing stages or collecting stars; the other cats cost diamonds (old = the rule before diamonds) ---------- */
const UNLOCKS = [
  { k: 'cat', id: 'archer' }, { k: 'cat', id: 'guard' },
  { k: 'cat', id: 'chef', clear: ['home', 1] },
  { k: 'cat', id: 'wizard', clear: ['home', 2] }, { k: 'skill', id: 'meteor', clear: ['home', 2] },
  { k: 'hero', id: 'hero', clear: ['home', 3] }, { k: 'cat', id: 'bell', clear: ['home', 3] }, { k: 'skill', id: 'nap', clear: ['home', 3] },
  { k: 'skill', id: 'catnip', clear: ['home', 4] },
  { k: 'cat', id: 'frost', gems: 200, old: { stars: 10 } }, { k: 'skill', id: 'yarn', stars: 16 }, { k: 'skill', id: 'rush', stars: 24 },
  { k: 'skill', id: 'tornado', stars: 32 }, { k: 'cat', id: 'fortune', gems: 200, old: { stars: 40 } }, { k: 'skill', id: 'thunder', stars: 50 }, { k: 'cat', id: 'dragon', gems: 1000, old: { stars: 70 } },
  { k: 'cat', id: 'cannon', gems: 400, old: { clear: ['energy', 2] } }, { k: 'cat', id: 'ninja', gems: 400, old: { clear: ['environment', 2] } }, { k: 'cat', id: 'rock', gems: 400, old: { clear: ['geography', 2] } },
  { k: 'skill', id: 'fish', clear: ['biology', 2] }, { k: 'cat', id: 'astro', gems: 1000, old: { clear: ['technology', 2] } },
  { k: 'hero', id: 'thunder', gems: 600 }, { k: 'hero', id: 'shogun', gems: 1500 }
];

/* ---------- Foes ----------
   w = threat weight used by the round builder. Ability flags:
   split [type,n] · armor · fly · heal{amt,r,cd} · burrow · hits (absorbs n hits) + recharge · aura{r,mul} haste · balloon · phase{cd,dur}
   dodge p · bomb{r} · rage · curl{cd,dur} · leap · evade · net · regen · blink{cd,dist} · mres · dash{cd,dur,mul} */
const FOES = {
  mouse:       { name: 'Sneaky Mouse', img: 'mouse', hp: 40, speed: 62, coin: 4, size: 52, atk: 5, lives: 1, w: 1, line: 'Fast and cheeky.' },
  slime:       { name: 'Jelly Slime', img: 'slime', hp: 78, speed: 36, coin: 6, size: 50, atk: 7, lives: 1, w: 2.4, split: ['slimelet', 2], line: 'Splits in two!', tip: '💥 Use area cats' },
  slimelet:    { name: 'Mini Slime', img: 'slime', hp: 26, speed: 52, coin: 2, size: 30, atk: 3, lives: 1, w: 0.6, line: '' },
  beetle:      { name: 'Shell Beetle', img: 'beetle', hp: 135, speed: 30, coin: 9, size: 64, atk: 10, lives: 2, w: 3.6, armor: 0.6, line: 'Hard shell. Use magic!', tip: '⚡ Use magic' },
  crow:        { name: 'Sky Crow', img: 'crow', hp: 56, speed: 78, coin: 8, size: 58, atk: 0, lives: 1, w: 2.7, fly: true, line: 'Flies over guards.', tip: '🎯 Needs cats that hit flyers' },
  moth:        { name: 'Healer Moth', img: 'moth', hp: 84, speed: 44, coin: 9, size: 58, atk: 0, lives: 1, w: 2.8, fly: true, heal: { amt: 12, r: 110, cd: 2 }, line: 'Heals friends. Hit it first!', tip: '🎯 Pop it first' },
  gold:        { name: 'Golden Mouse', img: 'goldmouse', hp: 70, speed: 100, coin: 40, size: 50, atk: 0, lives: 0, w: 0, line: 'Catch it for big coins!' },
  shrew:       { name: 'Digger Shrew', img: 'shrew', hp: 62, speed: 56, coin: 6, size: 54, atk: 5, lives: 1, w: 1.9, burrow: true, line: 'Digs underground after the first hit!', tip: '🕳️ Hit it hard, or wait for it to pop up' },
  bubblemouse: { name: 'Bubble Mouse', img: 'bubblemouse', bare: 'mouse', bareSize: 52, hp: 46, speed: 56, coin: 6, size: 62, atk: 5, lives: 1, w: 1.8, hits: 3, line: 'Its bubble blocks 3 hits.', tip: '🎯 Fast cats pop bubbles' },
  drummer:     { name: 'Drummer Mouse', img: 'drummer', hp: 95, speed: 46, coin: 9, size: 58, atk: 6, lives: 1, w: 2.8, aura: { r: 125, mul: 1.35 }, line: 'Its drum makes friends run faster.', tip: '🥁 Stop the drummer first' },
  /* home mid-boss + bosses */
  chub:        { name: 'Sergeant Chub', img: 'chub', hpK: 1, speed: 24, coin: 45, size: 98, atk: 22, lives: 5, armor: 0.3, mid: true, line: 'Pot helmet. Shouts mice into a run!' },
  bigcheese:   { name: 'Big Cheese', img: 'bigcheese', hpK: 1, speed: 22, coin: 80, size: 120, atk: 30, lives: 10, boss: true, line: 'Cracks open… into mice!' },
  puddle:      { name: 'Professor Puddle', img: 'puddle', hpK: 0.62, speed: 22, coin: 60, size: 118, atk: 30, lives: 10, boss: true, split: ['puddle2', 2], line: 'Splits again and again!' },
  puddle2:     { name: 'Puddle Jr', img: 'puddle', hpK: 0.2, speed: 30, coin: 20, size: 78, atk: 15, lives: 4, split: ['puddle3', 3], sub: true, line: '' },
  puddle3:     { name: 'Tiny Puddle', img: 'puddle', hpK: 0.06, speed: 44, coin: 6, size: 44, atk: 6, lives: 1, sub: true, line: '' },
  shellda:     { name: 'Shellda', img: 'shellda', hpK: 0.9, speed: 19, coin: 120, size: 130, atk: 40, lives: 12, boss: true, armor: 0.6, line: 'Shell Up! Only magic hurts her then.' },
  caw:         { name: 'Captain Caw', img: 'caw', hpK: 0.8, speed: 34, coin: 140, size: 140, atk: 0, lives: 12, boss: true, fly: true, line: 'Swoops and makes cats dizzy!' },
  dusty:       { name: 'Duchess Dusty', img: 'dusty', hpK: 0.85, speed: 24, coin: 160, size: 150, atk: 0, lives: 14, boss: true, fly: true, line: 'Dust slows cats. Heals friends.' },
  king:        { name: 'Grumble King', img: 'king', hpK: 1.1, speed: 18, coin: 300, size: 150, atk: 60, lives: 20, boss: true, line: 'Stomps! Shields break with English!' },
  /* Energy */
  sparkrat:    { name: 'Spark Rat', img: 'sparkrat', hp: 44, speed: 58, coin: 5, size: 50, atk: 4, lives: 1, w: 1.7, dash: { cd: 3.4, dur: 0.9, mul: 2.8 }, line: 'Zooms forward in sudden dashes!', tip: '❄️ Slow it or block it' },
  oilblob:     { name: 'Oil Blob', img: 'oilblob', hp: 88, speed: 34, coin: 7, size: 54, atk: 7, lives: 1, w: 2.6, split: ['oildrop', 2], slowImmune: true, line: 'Too slippery to slow. Splits!', tip: '💥 Use area cats' },
  oildrop:     { name: 'Oil Drop', img: 'oildrop', hp: 28, speed: 56, coin: 2, size: 30, atk: 3, lives: 1, w: 0.6, slowImmune: true, line: '' },
  batterybug:  { name: 'Battery Bug', img: 'batterybug', bare: 'batterybare', bareSize: 58, hp: 70, speed: 40, coin: 8, size: 60, atk: 6, lives: 1, w: 2.7, hits: 4, recharge: 7, line: 'Shield blocks 4 hits, then recharges.', tip: '🎯 Fast cats break shields' },
  balloonmouse:{ name: 'Balloon Mouse', img: 'balloonmouse', bare: 'mouse', hp: 50, speed: 52, coin: 6, size: 84, bareSize: 52, atk: 5, lives: 1, w: 1.9, balloon: true, line: 'Floats over guards until you pop it.', tip: '🎈 Pop it with cats that hit flyers' },
  dynamo:      { name: 'Dynamo Hamster', img: 'dynamo', hpK: 1, speed: 26, coin: 50, size: 100, atk: 20, lives: 5, mid: true, line: 'Charges up, then ZAP: cats freeze!' },
  blackout:    { name: 'Baron Blackout', img: 'blackout', hpK: 1, speed: 20, coin: 150, size: 135, atk: 35, lives: 12, boss: true, line: 'Turns the lights off. Cats see less!' },
  /* Environment */
  litterbug:   { name: 'Litter Bug', img: 'litterbug', hp: 120, speed: 32, coin: 8, size: 58, atk: 9, lives: 1, w: 3.0, armor: 0.5, line: 'A tin-can shell. Use magic!', tip: '⚡ Use magic' },
  smogpuff:    { name: 'Smog Puff', img: 'smogpuff', hp: 60, speed: 44, coin: 7, size: 56, atk: 0, lives: 1, w: 2.2, phase: { cd: 4.5, dur: 2 }, line: 'Turns into gas: yarn flies through!', tip: '⚡ Magic still hits gas' },
  bagghost:    { name: 'Bag Ghost', img: 'bagghost', hp: 52, speed: 66, coin: 7, size: 58, atk: 0, lives: 1, w: 2.5, fly: true, dodge: 0.3, line: 'Flutters about. Shots often miss.', tip: '⚡ Magic never misses' },
  aciddrop:    { name: 'Acid Drop', img: 'aciddrop', hp: 58, speed: 50, coin: 6, size: 46, atk: 6, lives: 1, w: 1.9, bomb: { r: 105 }, line: 'Pops into acid: nearby cats slow down!', tip: '🎯 Pop it far from your cats' },
  trashtitan:  { name: 'Trash Titan', img: 'trashtitan', hpK: 1, speed: 22, coin: 55, size: 112, atk: 26, lives: 6, armor: 0.35, mid: true, line: 'Drops Litter Bugs as it breaks.' },
  smogsworth:  { name: 'Lord Smogsworth', img: 'smogsworth', hpK: 1, speed: 20, coin: 150, size: 130, atk: 35, lives: 12, boss: true, line: 'His smog cloud shrinks cat range.' },
  /* Geography */
  lavapup:     { name: 'Lava Pup', img: 'lavapup', hp: 66, speed: 48, coin: 6, size: 50, atk: 8, lives: 1, w: 2.0, rage: true, line: 'The more it hurts, the faster it runs!', tip: '💥 Finish it quickly' },
  boulder:     { name: 'Boulder Roller', img: 'boulder', hp: 150, speed: 28, coin: 10, size: 62, atk: 10, lives: 2, w: 3.8, curl: { cd: 6, dur: 2.2 }, line: 'Curls up and rolls. Only magic hurts it then.', tip: '⚡ Use magic' },
  geyserfrog:  { name: 'Geyser Frog', img: 'geyserfrog', hp: 60, speed: 54, coin: 6, size: 50, atk: 0, lives: 1, w: 1.9, leap: true, line: 'Hops right over your guards!', tip: '🎯 Guards can’t stop it' },
  stormgull:   { name: 'Storm Gull', img: 'stormgull', hp: 50, speed: 84, coin: 8, size: 60, atk: 0, lives: 1, w: 2.8, fly: true, evade: true, line: 'Dodges the very first shot.', tip: '🎯 Needs cats that hit flyers' },
  rumbly:      { name: 'Old Rumbly', img: 'rumbly', hpK: 1, speed: 20, coin: 55, size: 112, atk: 24, lives: 6, armor: 0.45, mid: true, line: 'Lobs lava bombs that stun your cats.' },
  quake:       { name: 'Queen Quake', img: 'quake', hpK: 1, speed: 22, coin: 150, size: 125, atk: 35, lives: 12, boss: true, line: 'Digs under your cats. Shakes the ground!' },
  /* Biology */
  pollenbee:   { name: 'Pollen Bee', img: 'pollenbee', hp: 26, speed: 86, coin: 4, size: 40, atk: 0, lives: 1, w: 1.4, fly: true, line: 'A fast, buzzing swarm.', tip: '🎸 Use cats that hit many flyers' },
  shroom:      { name: 'Spore Shroom', img: 'shroom', hp: 80, speed: 40, coin: 8, size: 56, atk: 5, lives: 1, w: 2.6, heal: { amt: 10, r: 110, cd: 2 }, line: 'Its spores heal friends.', tip: '🎯 Pop it first' },
  amoeba:      { name: 'Amoeba', img: 'amoeba', hp: 84, speed: 36, coin: 6, size: 56, atk: 6, lives: 1, w: 2.8, split: ['amoebit', 3], line: 'Splits into three!', tip: '💥 Use area cats' },
  amoebit:     { name: 'Mini Amoeba', img: 'amoebit', hp: 24, speed: 54, coin: 2, size: 30, atk: 3, lives: 1, w: 0.6, line: '' },
  snapper:     { name: 'Snapper Sprout', img: 'snapper', hp: 110, speed: 36, coin: 9, size: 62, atk: 12, lives: 1, w: 3.0, net: true, regen: 0.04, line: 'Bites back: the first cat to hit it gets dizzy.', tip: '🛡️ Let guards hit it first' },
  baroness:    { name: 'Bumble Baroness', img: 'baroness', hpK: 0.85, speed: 30, coin: 55, size: 105, atk: 0, lives: 6, fly: true, mid: true, line: 'A flying hive. Bees pour out!' },
  mutagen:     { name: 'Dr. Mutagen', img: 'mutagen', hpK: 1, speed: 21, coin: 150, size: 125, atk: 35, lives: 12, boss: true, line: 'His potions make foes grow!' },
  /* Technology */
  robomouse:   { name: 'Robo-Mouse', img: 'robomouse', bare: 'robobare', bareSize: 54, hp: 52, speed: 56, coin: 6, size: 62, atk: 5, lives: 1, w: 1.9, hits: 3, line: 'Its dome blocks 3 hits.', tip: '🎯 Fast cats break domes' },
  robobare:    { name: 'Mini Bot', img: 'robobare', hp: 34, speed: 60, coin: 2, size: 40, atk: 4, lives: 1, w: 0.7, line: '' },
  glitchbug:   { name: 'Glitch Bug', img: 'glitchbug', hp: 58, speed: 46, coin: 7, size: 52, atk: 5, lives: 1, w: 2.2, blink: { cd: 3.2, dist: 70 }, line: 'Blinks forward along the road!', tip: '❄️ Slow it down' },
  dronefly:    { name: 'Drone Fly', img: 'dronefly', hp: 54, speed: 74, coin: 8, size: 54, atk: 0, lives: 1, w: 2.7, fly: true, mres: 0.5, line: 'Flies. Magic only half works.', tip: '🎯 Use yarn and stars' },
  trojan:      { name: 'Trojan Cart', img: 'trojan', hp: 170, speed: 26, coin: 10, size: 76, atk: 10, lives: 2, w: 4.2, armor: 0.3, split: ['robobare', 4], line: 'Break it and four bots jump out!', tip: '💥 Area cats for the bots' },
  mecha:       { name: 'Mecha Hamster', img: 'mecha', hpK: 1, speed: 24, coin: 55, size: 108, atk: 28, lives: 6, armor: 0.4, mid: true, line: 'Rocket punch! One cat gets stunned.' },
  cheddar:     { name: 'Cheddar-9000', img: 'cheddar', hpK: 1, speed: 20, coin: 150, size: 135, atk: 35, lives: 12, boss: true, line: 'Hacks your cats and speeds up bots.' }
};

/* ---------- Layouts: hand-designed roads, build spots and shortcut tunnels ---------- */
const LAYOUTS = {
  s:       { paths: [[[-60, 200], [360, 200], [360, 500], [760, 500], [760, 250], [1090, 250], [1090, 470], [1215, 470]]], pads: [[270, 290], [450, 410], [670, 410], [850, 340], [1000, 340], [560, 590], [925, 160]], tunnels: [[[360, 330], [760, 380]]] },
  fork:    { paths: [[[-60, 150], [300, 150], [300, 360], [620, 360], [620, 150], [940, 150], [940, 440], [1215, 440]], [[-60, 590], [300, 590], [300, 360], [620, 360], [620, 150], [940, 150], [940, 440], [1215, 440]]], pads: [[210, 255], [210, 475], [390, 270], [390, 450], [530, 270], [530, 450], [710, 240], [850, 240], [1030, 350]], tunnels: [[[460, 360], [940, 300]]] },
  hairpin: { paths: [[[-60, 600], [250, 600], [250, 150], [560, 150], [560, 590], [870, 590], [870, 160], [1215, 160]]], pads: [[160, 510], [340, 240], [470, 240], [405, 420], [650, 500], [780, 500], [715, 330], [960, 250], [960, 420]], tunnels: [[[560, 400], [870, 420]]] },
  spiral:  { paths: [[[-60, 370], [230, 370], [230, 120], [1050, 120], [1050, 600], [430, 600], [430, 370], [790, 370]]], pads: [[140, 250], [320, 215], [640, 245], [940, 230], [920, 380], [940, 500], [740, 490], [520, 485], [330, 480]], tunnels: [[[850, 120], [850, 600]]] },
  cross:   { paths: [[[-60, 300], [840, 300], [840, 570], [420, 570], [420, 110], [1080, 110], [1080, 430], [1215, 430]]], pads: [[330, 210], [330, 390], [510, 205], [510, 400], [680, 205], [720, 435], [930, 205], [930, 480], [990, 330]], tunnels: [[[840, 440], [420, 440]]] },
  twin:    { paths: [[[-60, 170], [380, 170], [380, 280], [700, 280], [700, 170], [1010, 170], [1010, 365], [1215, 365]], [[-60, 570], [380, 570], [380, 460], [700, 460], [700, 570], [1010, 570], [1010, 365], [1215, 365]]], pads: [[290, 265], [290, 475], [540, 185], [540, 370], [540, 555], [790, 265], [790, 475], [920, 365], [1100, 270], [1100, 460]], tunnels: [[[250, 170], [850, 170]], [[250, 570], [850, 570]]] },
  diamond: { paths: [[[-60, 130], [330, 130], [560, 360], [330, 590], [760, 590], [990, 360], [760, 130], [1215, 130]]], pads: [[190, 225], [430, 360], [270, 470], [660, 250], [640, 480], [860, 360], [990, 225], [1120, 225]], tunnels: [[[445, 475], [875, 475]]] },
  gates:   { paths: [[[-60, 360], [380, 360], [380, 220], [700, 220], [700, 360], [860, 360], [860, 480], [1040, 480], [1040, 300], [1215, 300]], [[480, -60], [480, 220], [700, 220], [700, 360], [860, 360], [860, 480], [1040, 480], [1040, 300], [1215, 300]], [[300, 780], [300, 560], [700, 560], [700, 360], [860, 360], [860, 480], [1040, 480], [1040, 300], [1215, 300]]], pads: [[190, 470], [290, 265], [390, 125], [430, 465], [620, 315], [610, 455], [780, 270], [780, 470], [950, 390], [1130, 400], [697, 133]], tunnels: [[[250, 360], [700, 300]]] },
  rows:    { paths: [[[-60, 540], [1040, 540], [1040, 345], [240, 345], [240, 150], [1215, 150]]], pads: [[400, 442], [640, 442], [880, 442], [400, 247], [640, 247], [880, 247], [1130, 442], [150, 247], [1130, 250], [300, 635]], tunnels: [[[700, 540], [700, 345]]] },
  loop:    { paths: [[[-60, 360], [260, 360], [260, 200], [760, 200], [760, 360], [960, 360], [960, 230], [1215, 230]], [[-60, 360], [260, 360], [260, 520], [760, 520], [760, 360], [960, 360], [960, 230], [1215, 230]]], pads: [[170, 270], [170, 450], [350, 290], [350, 430], [510, 360], [670, 290], [670, 430], [860, 270], [860, 450], [1050, 320]], tunnels: [[[150, 360], [760, 300]]] },
  pincer:  { paths: [[[-60, 150], [250, 150], [250, 560], [470, 560], [470, 260], [640, 260]], [[1340, 150], [1030, 150], [1030, 560], [810, 560], [810, 260], [640, 260]]], pads: [[150, 250], [360, 300], [360, 450], [560, 355], [640, 480], [720, 355], [920, 300], [920, 450], [1130, 250]], tunnels: [[[250, 400], [470, 500]], [[1030, 400], [810, 500]]] },
  stairs:  { paths: [[[-60, 600], [260, 600], [260, 460], [480, 460], [480, 320], [700, 320], [700, 180], [920, 180], [920, 400], [1215, 400]]], pads: [[170, 510], [350, 550], [390, 370], [570, 410], [610, 230], [790, 270], [1010, 300], [1010, 490]], tunnels: [[[370, 460], [700, 250]]] }
};
function layoutOf(name, mirror) {
  const L = LAYOUTS[name];
  if (!mirror) return L;
  const mx = p => [WORLD_W - p[0], p[1]];
  return { paths: L.paths.map(P => P.map(mx)), pads: L.pads.map(mx), tunnels: L.tunnels.map(t => t.map(mx)) };
}

/* ---------- Island hazards: answer right to stop them ---------- */
const HAZARDS = {
  rain:      { name: 'Rain Shower', icon: '🌧️', ask: 'Stop the rain!', bad: 'Wet paws! Cats attack slower.', fx: 'catSlow', v: 0.65, dur: 10, tint: 'rgba(96,165,250,.16)' },
  catnap:    { name: 'Catnap Time', icon: '😴', ask: 'Keep the cats awake!', bad: 'Three cats fell asleep!', fx: 'sleepCats', n: 3, dur: 10 },
  cheese:    { name: 'Cheese Smell', icon: '🧀', ask: 'Close the cheese jar!', bad: 'Mice smell cheese. They run!', fx: 'foeHaste', v: 1.3, dur: 10 },
  blackout:  { name: 'Blackout', icon: '🔌', ask: 'Keep the lights on!', bad: 'Lights out! Cats can’t see far.', fx: 'dark', v: 0.6, dur: 10 },
  oilspill:  { name: 'Oil Spill', icon: '🛢️', ask: 'Stop the oil leak!', bad: 'Slippery road! Foes slide faster.', fx: 'foeHaste', v: 1.35, dur: 10, tint: 'rgba(30,20,40,.18)' },
  surge:     { name: 'Power Surge', icon: '⚡', ask: 'Switch off the surge!', bad: 'Every foe gets a power shield!', fx: 'foeShield', n: 3 },
  heatwave:  { name: 'Heatwave', icon: '🥵', ask: 'Cool things down!', bad: 'Too hot! Cats attack slower.', fx: 'catSlow', v: 0.6, dur: 10, tint: 'rgba(251,146,60,.18)' },
  smog:      { name: 'Smog Cloud', icon: '🌫️', ask: 'Blow the smog away!', bad: 'Thick smog! Cats can’t see far.', fx: 'fog', v: 0.65, dur: 10 },
  acidrain:  { name: 'Acid Rain', icon: '☔', ask: 'Stop the acid rain!', bad: 'Kittens and the Captain are hurt!', fx: 'hurtUnits', v: 0.6, tint: 'rgba(163,230,53,.16)', dur: 4 },
  quakeH:    { name: 'Earthquake', icon: '🌋', ask: 'Calm the ground!', bad: 'The ground shakes. Four cats are dizzy!', fx: 'dizzyAll', n: 4, dur: 10 },
  eruption:  { name: 'Eruption', icon: '☄️', ask: 'Plug the volcano!', bad: 'Lava bombs! Three cats are stuck.', fx: 'freezeCats', n: 3, dur: 10, look: 'lava' },
  flood:     { name: 'Flash Flood', icon: '🌊', ask: 'Hold back the flood!', bad: 'The flood carries foes forward!', fx: 'foeHaste', v: 1.35, dur: 10, tint: 'rgba(56,189,248,.2)' },
  pollen:    { name: 'Pollen Cloud', icon: '🤧', ask: 'Clear the pollen!', bad: 'Achoo! Four cats can’t stop sneezing.', fx: 'dizzyCats', n: 4, dur: 10, tint: 'rgba(253,224,71,.14)' },
  mutation:  { name: 'Mutation', icon: '🧬', ask: 'Stop the mutation!', bad: 'Foes mutate: bigger and tougher!', fx: 'grow', v: 1.4 },
  spores:    { name: 'Spore Bloom', icon: '🍄', ask: 'Stop the spores!', bad: 'Spores heal every foe!', fx: 'healAll', v: 0.5 },
  glitch:    { name: 'Robot Glitch', icon: '👾', ask: 'Fix the glitch!', bad: 'Three cats are glitched!', fx: 'freezeCats', n: 3, dur: 10, look: 'glitch' },
  virus:     { name: 'Coin Virus', icon: '🦠', ask: 'Stop the virus!', bad: 'The virus ate some coins!', fx: 'coins', v: 0.25 },
  overclock: { name: 'Overclock', icon: '⏩', ask: 'Cool the machines!', bad: 'Overclocked! Foes move much faster.', fx: 'foeHaste', v: 1.45, dur: 10 }
};

/* ---------- Islands ----------
   Home has 6 maps (one per stage). Topic islands have 2 maps (A: stages 1–3, B: stages 4–6). */
const ISLANDS = [
  { id: 'home', name: 'Whisker Home', topic: 'Everyday English', icon: 'isl_home', color: '#f97316',
    maps: [{ map: 'h1', layout: 's', name: 'Sunny Flower Garden', ambient: 'petal', music: 'battle' }, { map: 'h2', layout: 'fork', name: 'Apple Orchard', ambient: 'leaf', music: 'battle' },
      { map: 'h3', layout: 'hairpin', name: 'Windy Green Cliffs', ambient: 'wind', music: 'battle' }, { map: 'h4', layout: 'spiral', name: 'Firefly Swamp', ambient: 'bubble', music: 'night' },
      { map: 'h5', layout: 'cross', name: 'Night Market', ambient: 'firefly', music: 'night' }, { map: 'h6', layout: 'gates', name: 'Grumble Castle', ambient: 'ember', music: 'night' }],
    pools: [['mouse', 'shrew'], ['mouse', 'slime', 'shrew'], ['mouse', 'shrew', 'beetle', 'bubblemouse', 'slime'], ['mouse', 'crow', 'bubblemouse', 'drummer', 'beetle', 'shrew'],
      ['mouse', 'moth', 'drummer', 'crow', 'beetle', 'bubblemouse', 'slime'], ['mouse', 'beetle', 'crow', 'moth', 'drummer', 'shrew', 'bubblemouse', 'slime']],
    mid: 'chub', bosses: ['bigcheese', 'puddle', 'shellda', 'caw', 'dusty', 'king'], hazards: ['rain', 'catnap', 'cheese'] },
  { id: 'energy', name: 'Sparky Isle', topic: 'Energy', icon: 'isl_energy', color: '#eab308', music: 'm_energy',
    maps: [{ map: 'energyA', layout: 'rows', mirror: true, name: 'Windmill Park', ambient: 'petal' }, { map: 'energyB', layout: 'twin', name: 'Night Power Station', ambient: 'spark' }],
    foes: ['sparkrat', 'oilblob', 'balloonmouse', 'batterybug'], mid: 'dynamo', boss: 'blackout', hazards: ['blackout', 'oilspill', 'surge'] },
  { id: 'environment', name: 'Green Leaf Isle', topic: 'Environment', icon: 'isl_environment', color: '#22c55e', music: 'm_environment',
    maps: [{ map: 'environmentA', layout: 's', mirror: true, name: 'Clean-up Park', ambient: 'leaf' }, { map: 'environmentB', layout: 'loop', name: 'Smoggy Wasteland', ambient: 'smog' }],
    foes: ['aciddrop', 'litterbug', 'bagghost', 'smogpuff'], mid: 'trashtitan', boss: 'smogsworth', hazards: ['heatwave', 'smog', 'acidrain'] },
  { id: 'geography', name: 'Rumble Peak Isle', topic: 'Geography', icon: 'isl_geography', color: '#f97316', music: 'm_geography',
    maps: [{ map: 'geographyA', layout: 'stairs', name: 'Mountain Valley', ambient: 'wind' }, { map: 'geographyB', layout: 'diamond', name: 'Volcano Fields', ambient: 'ember' }],
    foes: ['lavapup', 'geyserfrog', 'stormgull', 'boulder'], mid: 'rumbly', boss: 'quake', hazards: ['quakeH', 'eruption', 'flood'] },
  { id: 'biology', name: 'Bloom Lab Isle', topic: 'Biology', icon: 'isl_biology', color: '#ec4899', music: 'm_biology',
    maps: [{ map: 'biologyA', layout: 'hairpin', mirror: true, name: 'Jungle Garden', ambient: 'petal' }, { map: 'biologyB', layout: 'pincer', name: 'Inside a Cell', ambient: 'bubble' }],
    foes: ['pollenbee', 'amoeba', 'shroom', 'snapper'], mid: 'baroness', boss: 'mutagen', hazards: ['pollen', 'mutation', 'spores'] },
  { id: 'technology', name: 'Robo Bay Isle', topic: 'Technology', icon: 'isl_technology', color: '#06b6d4', music: 'm_technology',
    maps: [{ map: 'technologyA', layout: 'fork', mirror: true, name: 'Tech Campus', ambient: 'spark' }, { map: 'technologyB', layout: 'cross', mirror: true, name: 'Circuit City', ambient: 'firefly' }],
    foes: ['robomouse', 'glitchbug', 'dronefly', 'trojan'], mid: 'mecha', boss: 'cheddar', hazards: ['glitch', 'virus', 'overclock'] }
];
/* islands still being painted (shown as "coming soon" on the sea map) */
const COMING = [['Urban Development', 'isl_urban'], ['Architecture', 'isl_architecture'], ['Agriculture', 'isl_agriculture'], ['Psychology', 'isl_psychology'], ['Economics', 'isl_economics'], ['Archaeology', 'isl_archaeology'],
  ['Space', 'isl_space'], ['Manufacturing', 'isl_manufacturing'], ['Biodiversity', 'isl_biodiversity'], ['Human Health', 'isl_health'], ['Art', 'isl_art'], ['Crime', 'isl_crime']];
const CAMEOS = ['bigcheese', 'shellda', 'caw', 'dusty', 'puddle'];
/* foes a boss can call in (so their pictures are loaded with the stage) */
const SUMMONS = { chub: ['mouse'], bigcheese: ['mouse'], king: ['mouse'], caw: ['crow'], blackout: ['sparkrat'], trashtitan: ['litterbug'], smogsworth: ['smogpuff'], quake: ['shrew'],
  baroness: ['pollenbee'], mutagen: ['amoeba'], cheddar: ['robobare'], shrew: ['mound'], gold: [] };

/* ---------- Stage builder (deterministic: every stage is designed once, not rolled each game) ---------- */
const ROUNDS = [8, 10, 12, 14, 16, 18];
const MID_AT = [[], [4], [5], [4, 9], [5, 10], [5, 11]];
const START_COINS = [170, 220, 250, 280, 310, 340];
const HAZ_N = [1, 1, 2, 2, 3, 3], SC_N = [0, 0, 2, 3, 4, 5];
const BUD0 = [4, 8, 11, 14, 17, 20], BUDG = [1.7, 2.3, 2.6, 2.9, 3.1, 3.3];
/* foe toughness: a first guess per stage level, and each boss's health */
const HPM = [1, 1.6, 2.0, 2.4, 2.9, 3.5];
const FINAL_HP = [1000, 2300, 3700, 5400, 7600, 10500];
/* every stage was tuned on its own with a robot player.
   hp: foe toughness for each round · boss, mid: boss and mid-boss health · par: the time goal in seconds */
/*TUNE-BEGIN*/
const TUNE = {
  home: [
    { hp: [1, 1.1, 1.5, 2.1, 3, 4.2, 5.6, 7], boss: 2800, mid: [1230, 1970], par: 275 },
    { hp: [1.42, 1.49, 1.77, 2.38, 3.21, 3.92, 4.36, 5.46, 6.89, 8.11], boss: 4850, mid: [690, 1100], par: 385 },
    { hp: [1.2, 1.34, 1.57, 1.67, 1.96, 2.49, 3.17, 4.11, 5.47, 7.34, 9.46, 11.5], boss: 8210, mid: [610, 770], par: 495 },
    { hp: [1.57, 1.59, 1.75, 2.45, 3.23, 3.57, 3.86, 4.3, 5.03, 7.03, 9.62, 11.2, 12, 12.1], boss: 8410, mid: [960, 3330], par: 525 },
    { hp: [2.25, 2.25, 2.25, 2.76, 3.07, 3.24, 4.54, 6.36, 7.28, 7.76, 9.26, 10.7, 14.1, 18.8, 24.6, 30.3], boss: 34870, mid: [930, 4260], par: 655 },
    { hp: [1.22, 1.22, 1.22, 1.22, 1.65, 2.3, 3.06, 3.61, 3.94, 3.94, 3.94, 3.94, 4.31, 6.04, 8.45, 9.93, 9.93, 12], boss: 15610, mid: [760, 2080], par: 645 }
  ],
  energy: [
    { hp: [2.85, 2.85, 2.85, 2.85, 2.85, 2.88, 3.44, 4.31], boss: 1440, mid: [590, 940], par: 330 },
    { hp: [1.59, 1.61, 1.64, 1.7, 2.18, 2.92, 3.97, 5.4, 6.92, 7.87], boss: 4650, mid: [570, 910], par: 415 },
    { hp: [1.46, 1.46, 1.71, 2.39, 3, 3.85, 4.39, 4.58, 5.66, 7.55, 9.44, 10.7], boss: 12170, mid: [1220, 1520], par: 590 },
    { hp: [1.27, 1.31, 1.33, 1.35, 1.64, 1.99, 2.67, 3.38, 4.62, 5.45, 6, 7.27, 8.62, 9.52], boss: 5750, mid: [520, 2780], par: 525 },
    { hp: [1.27, 1.44, 1.82, 2.27, 2.51, 3.03, 3.99, 4.61, 4.75, 5.63, 6.27, 7.71, 9.52, 10.7, 12.2, 13.1], boss: 11800, mid: [890, 2950], par: 600 },
    { hp: [1.04, 1.16, 1.63, 2.18, 2.5, 2.8, 3.4, 4.44, 5.24, 5.32, 6.37, 8.92, 11, 11.8, 12.1, 12.4, 12.9, 14.6], boss: 9980, mid: [920, 4670], par: 695 }
  ],
  environment: [
    { hp: [2.17, 2.17, 2.36, 2.47, 2.74, 2.91, 3.11, 3.13], boss: 850, mid: [570, 910], par: 285 },
    { hp: [1.22, 1.29, 1.39, 1.43, 1.44, 1.52, 1.99, 2.75, 3.65, 4.28], boss: 2290, mid: [340, 540], par: 325 },
    { hp: [3.06, 3.18, 3.37, 3.37, 3.37, 4.18, 4.84, 5, 6.06, 6.69, 6.79, 8.3], boss: 6380, mid: [890, 1150], par: 485 },
    { hp: [2.23, 2.23, 2.53, 2.76, 2.76, 2.76, 3.15, 3.66, 5.12, 7.18, 10.1, 12.1, 14.8, 17.2], boss: 18400, mid: [750, 3110], par: 565 },
    { hp: [2.13, 2.13, 2.55, 3.08, 3.2, 3.4, 3.46, 3.69, 4.08, 5.7, 7.42, 8.14, 9.67, 10.7, 12.8, 15.6], boss: 19860, mid: [930, 3230], par: 610 },
    { hp: [1.94, 1.94, 2.32, 2.73, 3, 3.16, 3.37, 4, 5.34, 7.08, 8.53, 9.17, 9.17, 9.17, 9.37, 12.4, 16.4, 18.9], boss: 14520, mid: [940, 4370], par: 625 }
  ],
  geography: [
    { hp: [2.4, 2.4, 2.98, 3.58, 3.64, 3.64, 3.85, 4.66], boss: 1510, mid: [730, 1170], par: 205 },
    { hp: [1.36, 1.36, 1.78, 2.27, 2.42, 2.54, 3.55, 4.98, 6.52, 7.27], boss: 2070, mid: [570, 910], par: 275 },
    { hp: [2.97, 2.97, 3.52, 4.16, 4.57, 5.22, 5.47, 5.47, 5.47, 5.47, 7.43, 9.49], boss: 3740, mid: [1190, 1670], par: 405 },
    { hp: [3.08, 3.14, 3.78, 4.72, 4.72, 4.72, 4.72, 4.72, 6, 7.13, 7.76, 10.2, 13.4, 17], boss: 7840, mid: [1150, 2780], par: 620 },
    { hp: [2.17, 2.17, 3.02, 4.17, 4.95, 5.23, 5.32, 6.54, 7.74, 8.4, 8.55, 8.85, 9.59, 9.59, 9.59, 11.2], boss: 4590, mid: [1460, 3800], par: 680 },
    { hp: [3.91, 4.12, 5.72, 7.65, 8.73, 8.98, 9.51, 12, 14.9, 16.2, 18.4, 18.4, 18.4, 18.4, 18.4, 18.4, 23.2, 30.8], boss: 25740, mid: [1900, 6250], par: 855 }
  ],
  biology: [
    { hp: [0.74, 1.04, 1.45, 1.99, 2.15, 2.17, 2.48, 2.69], boss: 1080, mid: [430, 690], par: 210 },
    { hp: [1.61, 1.75, 1.84, 2.14, 2.34, 2.44, 2.77, 3.69, 5.07, 6.32], boss: 3540, mid: [470, 750], par: 270 },
    { hp: [1.36, 1.36, 1.36, 1.63, 1.78, 1.89, 1.98, 2.17, 3.04, 4.26, 5.85, 6.73], boss: 5520, mid: [480, 730], par: 355 },
    { hp: [0.42, 0.42, 0.42, 0.54, 0.64, 0.73, 0.88, 1.04, 1.44, 1.95, 2.63, 3.61, 4.82, 5.79], boss: 3170, mid: [170, 820], par: 295 },
    { hp: [0.77, 0.77, 0.77, 0.78, 0.8, 0.85, 0.91, 1.19, 1.66, 2.32, 3.27, 4.48, 5.63, 6.44, 7.29, 8.37], boss: 5230, mid: [170, 1070], par: 415 },
    { hp: [0.69, 0.69, 0.69, 0.69, 0.7, 0.72, 0.79, 1.09, 1.52, 2.03, 2.69, 3.74, 5.23, 7.33, 10.3, 12.6, 14, 16.1], boss: 20300, mid: [150, 1260], par: 550 }
  ],
  technology: [
    { hp: [2.16, 2.34, 2.82, 3.16, 3.34, 3.53, 3.74, 4.15], boss: 1090, mid: [670, 1070], par: 255 },
    { hp: [1.93, 1.93, 2.4, 2.6, 2.6, 2.6, 2.88, 4.04, 5.44, 6.35], boss: 3560, mid: [520, 830], par: 335 },
    { hp: [2.44, 2.47, 2.59, 2.59, 2.59, 3.19, 3.87, 4.09, 4.32, 4.45, 6.04, 7.71], boss: 5940, mid: [680, 890], par: 420 },
    { hp: [5.44, 6.01, 6.84, 7.74, 8.4, 8.73, 8.73, 8.73, 8.73, 9.01, 11.1, 14.4, 17.9, 19.9], boss: 19410, mid: [1860, 3200], par: 545 },
    { hp: [5.16, 5.16, 6.59, 8.47, 9.58, 9.58, 9.58, 10.6, 11, 11.5, 13.6, 16.2, 16.2, 16.2, 16.2, 16.2], boss: 19120, mid: [2180, 4950], par: 620 },
    { hp: [5.64, 5.71, 7.37, 9.72, 11, 11, 11, 13.8, 16.9, 18.9, 21.1, 24.7, 26.8, 26.8, 26.8, 30.7, 30.7, 30.7], boss: 41660, mid: [2490, 8960], par: 775 }
  ]
};
/*TUNE-END*/
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const stageCache = {};
function makeStage(ii, s) {
  const key = ii + ':' + s; if (stageCache[key]) return stageCache[key];
  const isl = ISLANDS[ii], R = ROUNDS[s], rng = mulberry(ii * 977 + s * 131 + 7), home = isl.id === 'home';
  const m = home ? isl.maps[s] : isl.maps[s < 3 ? 0 : 1];
  const lay = layoutOf(m.layout, m.mirror);
  const pool = home ? isl.pools[s] : ['mouse', ...isl.foes.slice(0, Math.min(4, 2 + s))];
  const mids = MID_AT[s], nPaths = lay.paths.length;
  // a short road gives cats less time, so it gets fewer foes
  const plen = P => P.reduce((a, p, i) => i ? a + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0, 0);
  const lenK = Math.max(0.6, Math.min(1.12, Math.pow(lay.paths.reduce((a, P) => a + plen(P), 0) / nPaths / 2300, 0.9)));
  const bossType = home ? isl.bosses[s] : (s === 0 ? isl.mid : isl.boss);
  const midType = r => { const i = mids.indexOf(r); if (i === 0) return isl.mid; return home ? isl.bosses[Math.max(0, s - 2)] : CAMEOS[(ii + s) % CAMEOS.length]; };
  // special rounds
  const free = []; for (let r = 2; r < R - 1; r++) if (!mids.includes(r)) free.push(r);
  const take = n => { const out = []; for (let i = 0; i < n && free.length; i++) out.push(free.splice((rng() * free.length) | 0, 1)[0]); return out; };
  const hazN = home && s === 0 ? 0 : HAZ_N[s];
  const hazRounds = {}; take(hazN).forEach((r, i) => hazRounds[r] = isl.hazards[(i + s + ii) % isl.hazards.length]);
  const scRounds = lay.tunnels.length ? take(SC_N[s]) : [];
  const quizRound = free.length ? free[(free.length * 0.4) | 0] : 3;
  const goldRounds = [Math.max(2, Math.round(R * 0.3))]; if (R >= 12) goldRounds.push(Math.round(R * 0.7));
  const seen = new Set(['mouse']);
  const gapOf = (t, n, k = 1) => Math.min(Math.max(0.36, Math.min(2.2, 46 / FOES[t].speed)) * k, 17 / n);
  const grp = (t, bud, o = {}) => { const n = Math.max(1, Math.min(o.max || 30, Math.round(bud / FOES[t].w))); return { type: t, n, gap: +gapOf(t, n, o.k || 1).toFixed(2), path: o.path || 'a', sync: !!o.sync }; };
  const rounds = [];
  for (let r = 0; r < R; r++) {
    const prog = r / (R - 1);
    const nT = Math.max(1, Math.min(pool.length, 1 + Math.floor(prog * pool.length / 0.55)));
    const avail = pool.slice(0, nT), bud = (BUD0[s] + BUDG[s] * r) * lenK;
    const fresh = avail.filter(t => !seen.has(t));
    const pk = () => avail[(rng() * avail.length) | 0];
    let g = [];
    if (r === R - 1) {
      g = [grp(avail[avail.length - 1], bud * 0.3), grp(pk(), bud * 0.25), { boss: bossType, type: bossType, n: 1, gap: 0, path: '0' }];
    } else if (mids.includes(r)) {
      const mt = midType(r);
      g = [grp(pk(), bud * 0.4), { boss: mt, type: mt, n: 1, gap: 0, path: nPaths > 1 ? String(r % nPaths) : '0', mid: true }, grp(pk(), bud * 0.3)];
    } else if (fresh.length) {
      const t = fresh[0];
      g = [grp(t, bud * 0.55)]; if (bud > 8) g.push(grp(avail[0], bud * 0.35));
    } else {
      const pat = ['mix', 'line', 'rush', 'sandwich', 'tank', nPaths > 1 ? 'pincer' : 'mix', 'air'][(r + ((rng() * 3) | 0)) % 7];
      const a = pk(); let b = pk(); if (b === a && avail.length > 1) b = avail[(avail.indexOf(a) + 1) % avail.length];
      const fast = avail.slice().sort((x, y) => FOES[y].speed - FOES[x].speed)[0], tough = avail.slice().sort((x, y) => FOES[y].w - FOES[x].w)[0];
      const flyer = avail.find(t => FOES[t].fly || FOES[t].balloon);
      if (pat === 'line') g = [grp(a, bud)];
      else if (pat === 'rush') g = [grp(fast, bud * 0.95, { k: 0.6 })];
      else if (pat === 'sandwich') g = [grp(a, bud * 0.35), grp(b, bud * 0.35), grp(a, bud * 0.3)];
      else if (pat === 'tank') g = [grp(tough, bud * 0.6, { k: 1.2 }), grp(fast, bud * 0.4, { k: 0.7 })];
      else if (pat === 'pincer') g = [grp(a, bud * 0.5, { path: '0' }), grp(b, bud * 0.5, { path: '1', sync: true })];
      else if (pat === 'air' && flyer) g = [grp(flyer, bud * 0.6), grp(a === flyer ? b : a, bud * 0.4)];
      else g = [grp(a, bud * 0.5), grp(b, bud * 0.5)];
    }
    g.forEach(x => seen.add(x.type));
    if (goldRounds.includes(r) && r !== R - 1) g.splice(1, 0, { type: 'gold', n: 1, gap: 1, path: 'a' });
    rounds.push(g);
  }
  let par = 45;
  rounds.forEach(g => { let t = 0.4, prev = 0.4; g.forEach(x => { const st = x.sync ? prev : t; prev = st; t = Math.max(t, st + x.n * x.gap + 1.3); }); par += t + 13; });
  const st = { ii, s, isl, id: isl.id + '-' + (s + 1), name: m.name, cefr: CEFR[s], map: m.map, music: m.music || isl.music, ambient: m.ambient, coins: START_COINS[s], hearts: 20,
    paths: lay.paths, pads: lay.pads, tunnels: lay.tunnels, rounds, mids, hazRounds, scRounds, quizRound, par: Math.round(par / 5) * 5, boss: bossType, mid: mids.length ? isl.mid : null, pool };
  const T = (TUNE[isl.id] || [])[s] || {};
  st.hpr = T.hp && T.hp.length === R ? T.hp : rounds.map((_, r) => +(HPM[s] * Math.pow(1.15, r)).toFixed(2));
  st.bossHp = T.boss || FINAL_HP[s];
  st.midHp = T.mid || [FINAL_HP[s] * 0.3, FINAL_HP[s] * 0.42];
  if (T.par) st.par = T.par;
  return (stageCache[key] = st);
}

const TWISTS = [
  { id: 'speedy', name: 'Speedy Feet!', icon: '💨', line: 'Faster foes. +50% coins.' },
  { id: 'party', name: 'Party Round!', icon: '🎉', line: 'Tougher foes. Double coins!' },
  { id: 'sleepy', name: 'Sleepy Round', icon: '😴', line: 'Foes are slow today.' },
  { id: 'giant', name: 'Big Ones!', icon: '🐘', line: 'Fewer, bigger foes.' }
];
const QUIPS = ['Meow-velous!', 'Purr-fect!', 'Hiss!', 'Paws off!', 'Yarn-tastic!', 'Mrrrow!', 'Cat-tastic!', 'Nya!'];

/* Mentor lines (short: about 8 words) */
const MOCHI = {
  hello: 'Mice want our café cakes!', tapPad: 'Tap the glowing spot!', pickArcher: 'Pick Yarn Archer!', confirm: 'Tap again to build!',
  flag: 'Tap the flag to start!', coins: 'Yay! Foes drop fish coins.', guards: 'Kitten Guards block the road!', pickGuard: 'Pick Kitten Guards!',
  another: 'Now buy one more Archer!', drag: 'Drag one Archer onto its twin!', merged: 'Two twins make one stronger cat!', go: 'Tap the flag. You’ve got this!',
  gold: 'Golden mouse! Catch it!', meteor: 'Tap Meteor, then tap the road!', hero: 'Tap the Captain, then tap the road.', nap: 'Nap Time puts foes to sleep!',
  gift: 'A gift! Tap it!', merge4: 'Merge ★★★ twins for Mastery!',
  buy: 'You have coins! Tap a spot to buy a cat.', merge: 'Twins! Drag one onto the other.', train: 'Tap a cat, then ⬆️ to train it.',
  lock: 'Tap a 🔒 spot to open it with coins!', bell: 'Bell Cat cheers up its nearest cats!', early: 'Feeling brave? Start early for bonus coins!',
  shortcut: 'Shortcut open! 1 in 3 foes sneak through!', shortcut2: 'Watch the shortcut this round!', hazard: 'Answer right to stop the danger!',
  wrong: 'Oops! Wrong answers help the mice.', mid: 'A mid-boss! Save a skill for it.', shrew: 'It dug under! It pops up soon.', skill: 'Your skills take time to recharge.',
  rally: 'Tap 🚩, then the road: kittens move there!', rallyTip: 'Tap the Commander to move its kittens.',
  quiz: 'Pop quiz! Answer for coins.', stars: 'Three goals, three stars!', team: 'Pick 5 cats for this game.'
};
