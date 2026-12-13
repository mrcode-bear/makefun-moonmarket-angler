// Moonmarket Angler — a complete fishing game for one market evening.
//
// You fish from a lantern boat on a canal at dusk. Aim with the mouse or
// arrow keys, hold to charge the cast, release to throw the bobber where the
// fish shadows drift. When one bites, strike fast, then reel against its
// surges: hold to gain line while tension climbs, ease off before it snaps.
// Every catch is weighed, priced and entered in the log; the market stall
// buys the day's catch and sells better rods, lures and line. Three spots
// along the canal unlock as your earnings grow, and the evening ends when
// the moon is high — sell up, count the coins, fish again tomorrow.

import { SPECIES, SPOTS, UPGRADES, RARITY_NAMES, RARITY_COLORS, MARKET_LINES, DAY_LENGTH_SECONDS, DAY_GOAL_COINS } from './data.js';
import {
  roundedRect, panel, label, seededRandom, drawSky, drawHills, drawMarketStalls,
  drawLanternString, drawWater, drawReeds, drawBoatAndAngler, drawFish,
  drawFishShadow, drawBobber, drawCoin, drawStars,
} from './art.js';
import { ensureAudio, startAmbience, toggleMute, isMuted, sfx } from './audio.js';

const W = 1280;
const H = 720;
const HORIZON = 408;
const BOAT_X = 560;
const WATER_Y = HORIZON + 62;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 20261213);
let rng = seededRandom(SEED);
const rand = (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- state
const game = {
  mode: 'title', // title | aim | charging | casting | waiting | bite | reeling | caught | dayend
  time: 0,
  dayT: 0.08, // 0 dusk -> 1 deep night
  dayLeft: DAY_LENGTH_SECONDS,
  spotIndex: 0,
  coins: 24,
  earnedToday: 0,
  catchCount: 0,
  streak: 0,
  bestStreak: 0,
  upgrades: { rod: 0, lure: 0, line: 0 },
  log: new Map(), // speciesId -> { count, bestKg }
  basket: [], // unsold catches { species, kg, cm, price }
  aimAngle: -0.72,
  power: 0,
  powerDir: 1,
  bobber: null, // { x, y, vx, vy, state }
  shadows: [],
  particles: [],
  ripples: [],
  floaters: [],
  hooked: null, // { species, kg, cm, price, stamina, maxStamina, distance, tension, surgeT, surge }
  biteTimer: 0,
  nibbleTimer: 0,
  waitTimer: 0,
  lastCatch: null,
  message: '',
  messageT: 0,
  shopOpen: false,
  shopTab: 'shop',
  marketLine: MARKET_LINES[0],
  reelClickT: 0,
  shake: 0,
  castCount: 0,
  perfectHooks: 0,
};

function spot() { return SPOTS[game.spotIndex]; }
function upgrade(id) {
  const ladder = UPGRADES.find((u) => u.id === id);
  return ladder.tiers[game.upgrades[id]];
}
function say(text, seconds = 3.2) {
  game.message = text;
  game.messageT = seconds;
  if (statusEl) statusEl.textContent = text;
}

// ---------------------------------------------------------------- shadows
function spawnShadow() {
  const species = rollSpecies(true);
  const depth = species.depth;
  const yBase = depth === 'shallow' ? HORIZON + 66 : depth === 'mid' ? HORIZON + 128 : HORIZON + 196;
  const fromLeft = rng() > 0.5;
  game.shadows.push({
    species,
    x: fromLeft ? rand(660, 820) : rand(1040, 1230),
    y: yBase + rand(-16, 22),
    homeY: yBase,
    dir: fromLeft ? 1 : -1,
    speed: rand(14, 34),
    size: rand(46, 74) + species.rarity * 9,
    wiggle: rand(0, 6),
    curious: 0,
  });
}

function rollSpecies(forShadow = false) {
  const rareBoost = spot().rareBonus + (upgrade('lure').rare || 0);
  const weights = SPECIES.map((s) => {
    let w = [0, 100, 52, 22, 8, 3][s.rarity];
    if (s.rarity >= 3) w *= 1 + rareBoost * (s.rarity - 2);
    if (s.depth === spot().depthBias) w *= 1.5;
    if (forShadow && s.rarity >= 4) w *= 0.55; // legends rarely cruise in plain sight
    return w;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function rollCatch(species) {
  const t = Math.pow(rng(), 1.35); // big ones are rarer than small ones
  const kg = lerp(species.weight[0], species.weight[1], t);
  const cm = Math.round(lerp(species.length[0], species.length[1], t));
  const sizeBonus = 1 + t * 0.9;
  const price = Math.max(1, Math.round(species.price * sizeBonus));
  return { species, kg, cm, price, trophy: t > 0.86 };
}

// ---------------------------------------------------------------- particles
function splash(x, y, count = 22, color = '#cfeaf8') {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y, vx: rand(-90, 90), vy: rand(-230, -50),
      life: rand(0.35, 0.8), maxLife: 0.8, size: rand(2, 5), color, gravity: 620,
    });
  }
  game.ripples.push({ x, y: y + 4, r: 6, maxR: rand(52, 86), alpha: 0.55 });
}

function sparkle(x, y, count = 18, color = '#ffd97a') {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: x + rand(-30, 30), y: y + rand(-20, 20),
      vx: rand(-40, 40), vy: rand(-90, -20),
      life: rand(0.5, 1.1), maxLife: 1.1, size: rand(2, 4.5), color, gravity: -60,
    });
  }
}

function floater(text, x, y, color = '#ffd97a', size = 26) {
  game.floaters.push({ text, x, y, color, size, life: 1.9 });
}

// ---------------------------------------------------------------- flow
function startEvening() {
  game.mode = 'aim';
  game.dayLeft = DAY_LENGTH_SECONDS;
  game.dayT = 0.06;
  game.earnedToday = 0;
  game.catchCount = 0;
  game.streak = 0;
  game.basket = [];
  game.bobber = null;
  game.hooked = null;
  game.shadows = [];
  for (let i = 0; i < 7; i++) spawnShadow();
  say('The market is open. Cast where the shadows drift!', 4);
}

function beginCharge() {
  if (game.mode !== 'aim' || game.shopOpen) return;
  ensureAudio();
  startAmbience();
  game.mode = 'charging';
  game.power = 0;
  game.powerDir = 1;
}

function releaseCast(tip) {
  if (game.mode !== 'charging') return;
  const power = 0.25 + game.power * 0.75;
  const speed = 620 * power * upgrade('rod').power;
  game.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(game.aimAngle) * speed,
    vy: Math.sin(game.aimAngle) * speed,
    state: 'flying',
  };
  game.mode = 'casting';
  game.castCount++;
  sfx.cast();
}

function bobberLands() {
  const b = game.bobber;
  b.state = 'floating';
  b.y = WATER_Y + clamp((b.x - 700) * 0.06, 0, 46);
  splash(b.x, b.y, 20);
  sfx.splash();
  game.mode = 'waiting';
  // Bite timing: nearer a shadow and a better lure both hurry the fish.
  const nearest = Math.min(...game.shadows.map((s) => Math.abs(s.x - b.x)), 999);
  const proximity = clamp(1.25 - nearest / 520, 0.45, 1.25);
  game.waitTimer = rand(2.6, 5.2) * upgrade('lure').bite / proximity;
  game.nibbleTimer = game.waitTimer * rand(0.35, 0.6);
  say(nearest < 150 ? 'Right over a shadow… wait for the bite.' : 'A quiet spot. Patience, angler.', 2.6);
}

function startBite() {
  game.mode = 'bite';
  game.biteTimer = 0.95;
  splash(game.bobber.x, game.bobber.y, 26);
  sfx.bite();
  say('BITE! Strike now — click or press Space!', 1.4);
}

function strike() {
  if (game.mode === 'bite') {
    const perfect = game.biteTimer > 0.62;
    hookFish(perfect);
  } else if (game.mode === 'waiting') {
    // Striking early scares the fish and ends the cast.
    splash(game.bobber.x, game.bobber.y, 14);
    sfx.escape();
    game.streak = 0;
    say('Too soon — you scared it off. Cast again.', 2.6);
    endCast();
  }
}

function hookFish(perfect) {
  const species = rollSpecies();
  const caught = rollCatch(species);
  const distance = clamp(Math.abs(game.bobber.x - BOAT_X) / 5.2, 34, 100);
  game.hooked = {
    ...caught,
    stamina: species.stamina * (0.75 + caught.kg / species.weight[1] * 0.6),
    maxStamina: species.stamina,
    distance,
    tension: 0.32,
    surgeT: rand(1.6, 3.2),
    surge: 0,
    surgeWarn: 0,
    slackT: 0,
    overT: 0,
    x: game.bobber.x,
    y: game.bobber.y + 26,
    perfect,
  };
  game.hooked.maxStamina = game.hooked.stamina;
  game.mode = 'reeling';
  if (perfect) game.perfectHooks++;
  splash(game.bobber.x, game.bobber.y, 34);
  sfx.hook(perfect);
  sfx.splash(true);
  floater(perfect ? 'PERFECT HOOK!' : 'HOOKED!', game.bobber.x, game.bobber.y - 70, perfect ? '#ffd97a' : '#bfe6f2', perfect ? 34 : 28);
  say(`Something ${species.rarity >= 4 ? 'enormous' : species.rarity >= 3 ? 'strong' : 'lively'} is on the line! Hold to reel, ease off in the red.`, 3.4);
}

function landCatch() {
  const h = game.hooked;
  const streakBonus = game.streak >= 2 ? Math.round(h.price * 0.1 * Math.min(game.streak, 5)) : 0;
  const total = h.price + streakBonus + (h.perfect ? Math.round(h.price * 0.15) : 0);
  const entry = { species: h.species, kg: h.kg, cm: h.cm, price: total };
  game.basket.push(entry);
  game.catchCount++;
  game.streak++;
  game.bestStreak = Math.max(game.bestStreak, game.streak);
  const prev = game.log.get(h.species.id) || { count: 0, bestKg: 0 };
  const isNew = prev.count === 0;
  game.log.set(h.species.id, { count: prev.count + 1, bestKg: Math.max(prev.bestKg, h.kg) });
  game.lastCatch = { ...entry, isNew, streakBonus, perfect: h.perfect, trophy: h.trophy };
  game.mode = 'caught';
  game.hooked = null;
  game.bobber = null;
  splash(BOAT_X + 130, WATER_Y + 6, 40);
  sparkle(BOAT_X + 150, WATER_Y - 120, 26, RARITY_COLORS[h.species.rarity]);
  sfx.catchChime(h.species.rarity);
  say(isNew ? `New species for the log: ${h.species.name}!` : `${h.species.name} in the basket.`, 3);
}

function loseFish(reason) {
  const h = game.hooked;
  if (reason === 'snap') {
    sfx.snap();
    say(`The line snapped! The ${h.species.name} keeps the lure as a trophy.`, 3.4);
  } else {
    sfx.escape();
    say(`It slipped the hook — the ${h.species.name} is gone.`, 3.2);
  }
  splash(h.x, WATER_Y + 4, 30);
  game.streak = 0;
  game.hooked = null;
  endCast();
}

function endCast() {
  game.bobber = null;
  if (game.mode !== 'dayend') game.mode = 'aim';
}

function sellBasket() {
  if (!game.basket.length) {
    sfx.denied();
    say('The basket is empty — catch something first.', 2.4);
    return 0;
  }
  const total = game.basket.reduce((a, c) => a + c.price, 0);
  game.coins += total;
  game.earnedToday += total;
  game.basket = [];
  sfx.coin();
  floater(`+${total} coins`, 250, 150, '#ffd97a', 32);
  say(`Sold for ${total} coins. The stall keeper bows.`, 3);
  checkSpotUnlocks();
  return total;
}

function checkSpotUnlocks() {
  for (let i = 0; i < SPOTS.length; i++) {
    if (game.earnedToday >= SPOTS[i].unlockEarned && i > game.spotIndex && game.earnedToday - SPOTS[i].unlockEarned < 400) {
      say(`${SPOTS[i].name} is open to you now — press 1/2/3 or use the spot buttons.`, 4);
    }
  }
}

function spotUnlocked(i) {
  return game.earnedToday >= SPOTS[i].unlockEarned || game.coins + game.earnedToday >= SPOTS[i].unlockEarned + 200;
}

function goToSpot(i) {
  if (!spotUnlocked(i)) {
    sfx.denied();
    say(`${SPOTS[i].name} opens after earning ${SPOTS[i].unlockEarned} coins in an evening.`, 3);
    return;
  }
  if (game.mode === 'reeling' || game.mode === 'bite') return;
  game.spotIndex = i;
  endCast();
  game.shadows = [];
  for (let k = 0; k < 7; k++) spawnShadow();
  sfx.ui();
  say(`${SPOTS[i].name} — ${SPOTS[i].blurb}`, 3.4);
}

function buyUpgrade(id) {
  const ladder = UPGRADES.find((u) => u.id === id);
  const tier = game.upgrades[id];
  if (tier >= ladder.tiers.length - 1) { sfx.denied(); return; }
  const next = ladder.tiers[tier + 1];
  if (game.coins < next.cost) {
    sfx.denied();
    say(`Not enough coins for the ${next.name} (${next.cost}). Sell the basket!`, 3);
    return;
  }
  game.coins -= next.cost;
  game.upgrades[id]++;
  sfx.buy();
  say(`Bought the ${next.name}. The canal approves.`, 3);
}

function endEvening() {
  const sold = game.basket.reduce((a, c) => a + c.price, 0);
  game.coins += sold;
  game.earnedToday += sold;
  game.basket = [];
  game.mode = 'dayend';
  game.shopOpen = false;
  game.hooked = null;
  game.bobber = null;
  sfx.dayEnd();
}

// ---------------------------------------------------------------- update
let holding = false; // mouse/space held: charge, then reel
let rodTip = { x: BOAT_X + 190, y: WATER_Y - 190 };

function update(dt) {
  game.time += dt;
  if (game.messageT > 0) game.messageT -= dt;
  game.shake = Math.max(0, game.shake - dt * 26);

  // The evening clock only runs while fishing (not on title/day-end/shop).
  if (!game.shopOpen && ['aim', 'charging', 'casting', 'waiting', 'bite', 'reeling', 'caught'].includes(game.mode)) {
    game.dayLeft -= dt;
    game.dayT = clamp(1 - game.dayLeft / DAY_LENGTH_SECONDS, 0, 1);
    if (game.dayLeft <= 0) { endEvening(); return; }
  }

  // Fish shadows drift, turn at the edges, and nose toward a floating bobber.
  for (const s of game.shadows) {
    s.wiggle += dt * (4 + s.speed * 0.12);
    let vx = s.dir * s.speed;
    if (game.bobber && game.bobber.state === 'floating' && Math.abs(s.x - game.bobber.x) < 260) {
      vx += clamp(game.bobber.x - s.x, -60, 60) * 0.55;
      s.curious = Math.min(1, s.curious + dt);
    } else {
      s.curious = Math.max(0, s.curious - dt * 0.5);
    }
    s.x += vx * dt;
    s.y = s.homeY + Math.sin(game.time * 0.9 + s.wiggle * 0.4) * 7 - s.curious * 22;
    if (s.x > 1252) s.dir = -1;
    if (s.x < 648) s.dir = 1;
    if (vx < -4) s.dir = -1; else if (vx > 4) s.dir = 1;
  }
  if (game.shadows.length < 7 && rng() < dt * 0.25) spawnShadow();

  // Particles, ripples, floaters.
  for (const p of game.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const r of game.ripples) { r.r += dt * 66; r.alpha -= dt * 0.5; }
  game.ripples = game.ripples.filter((r) => r.alpha > 0 && r.r < r.maxR + 30);
  for (const f of game.floaters) { f.life -= dt; f.y -= dt * 42; }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  if (rng() < dt * 2.2) {
    game.ripples.push({ x: rand(660, 1240), y: WATER_Y + rand(6, 190), r: 4, maxR: rand(26, 52), alpha: 0.3 });
  }

  if (game.shopOpen) return;

  switch (game.mode) {
    case 'charging': {
      game.power += game.powerDir * dt * 1.15;
      if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
      if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
      break;
    }
    case 'casting': {
      const b = game.bobber;
      b.vy += 780 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= WATER_Y && b.vy > 0) {
        if (b.x < 640) { say('Too close to the boat — the fish saw that coming.', 2.4); endCast(); }
        else bobberLands();
      }
      if (b.x > W + 40) { say('Cast clean over the canal! Ease off the power.', 2.6); endCast(); }
      break;
    }
    case 'waiting': {
      game.waitTimer -= dt;
      game.nibbleTimer -= dt;
      if (game.nibbleTimer <= 0 && game.waitTimer > 0.7) {
        game.nibbleTimer = rand(0.7, 1.5);
        splash(game.bobber.x, game.bobber.y, 6);
        sfx.nibble();
        floater('…', game.bobber.x, game.bobber.y - 34, '#bfe6f2', 24);
      }
      if (game.waitTimer <= 0) startBite();
      break;
    }
    case 'bite': {
      game.biteTimer -= dt;
      if (game.biteTimer <= 0) {
        sfx.escape();
        game.streak = 0;
        say('It spat the hook and left. Strike faster next time!', 2.8);
        endCast();
      }
      break;
    }
    case 'reeling': {
      updateReel(dt);
      break;
    }
    default:
      break;
  }
}

function updateReel(dt) {
  const h = game.hooked;
  const species = h.species;

  // Surge cycle: a warning shiver, then the fish runs and tension spikes.
  h.surgeT -= dt;
  if (h.surgeT < 0.55 && h.surgeT > 0) h.surgeWarn = 1;
  if (h.surgeT <= 0) {
    h.surge = 1;
    h.surgeWarn = 0;
    h.surgeT = rand(1.7, 3.4) / (0.55 + species.surge);
    sfx.surge();
    splash(h.x, WATER_Y + 2, 18);
  }
  h.surge = Math.max(0, h.surge - dt * 1.5);

  const strength = upgrade('line').strength;
  if (holding) {
    // Reeling gains line and drains stamina, but tension climbs — faster
    // during a surge, slower with a stronger line.
    const gain = (9 + upgrade('rod').reel * 7) * (h.surge > 0.3 ? 0.35 : 1);
    h.distance -= gain * dt;
    h.tension += dt * (0.34 + species.surge * 0.3 + h.surge * 0.85) / strength;
    h.stamina -= dt * (7 + upgrade('rod').reel * 6) * (h.tension > 0.45 && h.tension < 0.85 ? 1.35 : 1);
    game.reelClickT -= dt;
    if (game.reelClickT <= 0) { game.reelClickT = 0.09; sfx.reelClick(h.tension); }
    if (rng() < dt * 7) splash(h.x, WATER_Y + 2, 5);
  } else {
    // Easing off bleeds tension but the fish takes line back and recovers.
    h.tension -= dt * 0.62 * strength;
    h.distance += dt * (2.2 + species.surge * 3.4 + h.surge * 9);
    h.stamina = Math.min(h.maxStamina, h.stamina + dt * 2.4);
  }
  h.tension = clamp(h.tension, 0, 1.15);
  h.distance = clamp(h.distance, 0, 118);

  // Failure states need a moment in the danger zone, not an instant.
  if (h.tension >= 1) {
    h.overT += dt;
    game.shake = Math.max(game.shake, 3);
    if (h.overT > 0.55 / strength + 0.25) { loseFish('snap'); return; }
  } else h.overT = Math.max(0, h.overT - dt * 2);

  if (h.tension < 0.09 && !holding) {
    h.slackT += dt;
    if (h.slackT > 2.6) { loseFish('escape'); return; }
  } else h.slackT = Math.max(0, h.slackT - dt * 2);

  if (h.distance >= 116) { loseFish('escape'); return; }

  // The fish is drawn between boat and bobber by remaining distance.
  const t = h.distance / 100;
  h.x = lerp(BOAT_X + 150, game.bobber ? game.bobber.x : 1050, clamp(t, 0.08, 1));
  h.y = WATER_Y + 30 + Math.sin(game.time * 5.2) * 9 + h.surge * -16;

  if (h.stamina <= 0 || h.distance <= 1.5) landCatch();
}

// ---------------------------------------------------------------- render
const clickZones = []; // rebuilt each frame: { x, y, w, h, action }

function zone(x, y, w, h, action) { clickZones.push({ x, y, w, h, action }); }

function button(x, y, w, h, text, action, { fill = 'rgba(32,34,66,0.92)', color = '#f6ecd8', size = 19 } = {}) {
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,120,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, { size, color, align: 'center' });
  if (action) zone(x, y, w, h, action);
}

function render() {
  clickZones.length = 0;
  ctx.save();
  if (game.shake > 0) ctx.translate(rand(-game.shake, game.shake), rand(-game.shake, game.shake));
  const s = spot();
  const { moonX } = drawSky(ctx, W, HORIZON, s, game.dayT, game.time);
  drawHills(ctx, W, HORIZON, s.id);
  if (s.id === 'lantern-dock') drawMarketStalls(ctx, HORIZON, game.time);
  else drawLanternString(ctx, 40, HORIZON - 150, 520, HORIZON - 132, 8, game.time);
  drawWater(ctx, W, H, HORIZON, s, game.time, moonX);

  // Underwater shadows (drawn over the water, under the surface sparkle).
  for (const sh of game.shadows) {
    const alpha = sh.species.depth === 'shallow' ? 0.5 : sh.species.depth === 'mid' ? 0.4 : 0.3;
    drawFishShadow(ctx, sh.species, sh.x, sh.y, sh.size, sh.dir > 0 ? -1 : 1, sh.wiggle, alpha + sh.curious * 0.18);
  }

  // Ripples.
  for (const r of game.ripples) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.strokeStyle = '#cfeaf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawReeds(ctx, W, H, HORIZON, game.time, s.id);

  // Rod bend: charging pulls back, a hooked fish bends it double.
  let rodAngle = game.aimAngle;
  let bend = 0;
  if (game.mode === 'charging') { rodAngle = game.aimAngle - game.power * 0.34; bend = game.power * 0.35; }
  if (game.mode === 'casting' || game.mode === 'waiting' || game.mode === 'bite') rodAngle = -0.52;
  if (game.mode === 'reeling' && game.hooked) {
    rodAngle = -0.62;
    bend = 0.3 + game.hooked.tension * 0.65;
  }
  if (game.mode === 'title' || game.mode === 'dayend' || game.mode === 'caught') rodAngle = -0.78;
  const rod = drawBoatAndAngler(ctx, BOAT_X, WATER_Y, game.time, rodAngle, bend);
  rodTip = { x: rod.tipX, y: rod.tipY };

  drawLineAndBobber(rod);
  drawHookedFish();
  drawParticles();
  drawFireflies();
  ctx.restore();

  drawHud();
  if (game.mode === 'title') drawTitle();
  if (game.mode === 'caught' && game.lastCatch) drawCatchCard();
  if (game.mode === 'dayend') drawDayEnd();
  if (game.shopOpen) drawShop();
  drawFloaters();
}

function drawLineAndBobber(rod) {
  const b = game.bobber;
  ctx.save();
  if (game.mode === 'aim' || game.mode === 'charging') {
    // Aim guide: the dotted arc the bobber will roughly take.
    const power = game.mode === 'charging' ? 0.25 + game.power * 0.75 : 0.62;
    const speed = 620 * power * upgrade('rod').power;
    let x = rod.tipX, y = rod.tipY;
    let vx = Math.cos(game.aimAngle) * speed;
    let vy = Math.sin(game.aimAngle) * speed;
    for (let i = 0; i < 42; i++) {
      const dt = 0.055;
      vy += 780 * dt;
      x += vx * dt;
      y += vy * dt;
      if (y > WATER_Y + 6) {
        // Landing ring where the bobber will splash.
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, WATER_Y + 10, 26 + Math.sin(game.time * 5) * 4, 8, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      if (i % 2 === 0) {
        ctx.globalAlpha = 0.95 - i * 0.014;
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(90,50,10,0.8)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Bobber rests at the rod tip, ready.
    drawLine(rod.tipX, rod.tipY, rod.tipX + 6, rod.tipY + 30, 0.35);
    drawBobber(ctx, rod.tipX + 6, rod.tipY + 38, Math.sin(game.time * 3) * 2);
  } else if (b) {
    const target = game.mode === 'reeling' && game.hooked
      ? { x: game.hooked.x - 40, y: game.hooked.y - 8 }
      : { x: b.x, y: b.y - 18 };
    const sag = game.mode === 'reeling' ? 0.04 + (1 - game.hooked.tension) * 0.12 : 0.22;
    drawLine(rod.tipX, rod.tipY, target.x, target.y, sag);
    if (game.mode !== 'reeling') {
      const dip = game.mode === 'bite' ? 13 : Math.sin(game.time * 2.6) * 3;
      drawBobber(ctx, b.x, b.y, dip);
      if (game.mode === 'bite') {
        label(ctx, '!', b.x, b.y - 58 + Math.sin(game.time * 14) * 4, { size: 52, color: '#ffd23e', align: 'center', weight: 900 });
      }
    }
  }
  ctx.restore();
}

function drawLine(x1, y1, x2, y2, sag) {
  ctx.strokeStyle = 'rgba(245,240,220,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + Math.abs(x2 - x1) * sag * 0.4, x2, y2);
  ctx.stroke();
}

function drawHookedFish() {
  if (game.mode !== 'reeling' || !game.hooked) return;
  const h = game.hooked;
  const thrash = Math.sin(game.time * 11) * (0.5 + h.surge);
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(thrash * 0.16);
  ctx.translate(-h.x, -h.y);
  const size = 92 + h.species.rarity * 17 + clamp(h.kg, 0, 8) * 6;
  drawFish(ctx, h.species, h.x, h.y, size, 1, game.time * (7 + h.surge * 7));
  ctx.restore();
  // Surface churn where the fish fights.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#eaf6ff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(h.x, WATER_Y + 8, 44 + i * 26 + Math.sin(game.time * 6 + i) * 7, 10 + i * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles() {
  for (const p of game.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFireflies() {
  const randF = seededRandom(1234);
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const bx = randF() * W;
    const by = HORIZON - 130 + randF() * 190;
    const x = bx + Math.sin(game.time * 0.6 + i * 2.4) * 26;
    const y = by + Math.cos(game.time * 0.8 + i * 1.7) * 14;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(game.time * 1.8 + i * 2.9));
    ctx.globalAlpha = glow * (0.35 + game.dayT * 0.65);
    ctx.fillStyle = '#ffe98a';
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloaters() {
  for (const f of game.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life / 1.2, 0, 1);
    label(ctx, f.text, f.x, f.y, { size: f.size, color: f.color, align: 'center', weight: 900 });
    ctx.restore();
  }
}

// ---------------------------------------------------------------- HUD
function drawHud() {
  // Top bar: coins, basket, catch count, streak, evening clock.
  panel(ctx, 18, 16, 560, 58);
  drawCoin(ctx, 52, 45, 15, game.time * 2.4);
  label(ctx, `${game.coins}`, 76, 46, { size: 27, color: '#ffd97a', weight: 900 });
  const basketValue = game.basket.reduce((a, c) => a + c.price, 0);
  label(ctx, `🧺 ${game.basket.length} fish · ${basketValue}c`, 162, 46, { size: 19.5 });
  label(ctx, `🎣 ${game.catchCount} caught`, 356, 46, { size: 19.5 });
  if (game.streak >= 2) label(ctx, `🔥×${game.streak}`, 502, 46, { size: 19, color: '#ffb37a', weight: 900 });

  // Evening clock: a moon arc filling toward deep night, with the goal.
  panel(ctx, 596, 16, 330, 58);
  label(ctx, '🌙', 624, 46, { size: 22, align: 'center' });
  roundedRect(ctx, 648, 34, 170, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  roundedRect(ctx, 648, 34, 170 * clamp(game.dayT, 0, 1), 14, 7);
  ctx.fillStyle = '#8fb8e8';
  ctx.fill();
  const mins = Math.max(0, Math.floor(game.dayLeft / 60));
  const secs = Math.max(0, Math.floor(game.dayLeft % 60));
  label(ctx, `${mins}:${String(secs).padStart(2, '0')}`, 832, 42, { size: 20, align: 'center' });
  label(ctx, `goal ${DAY_GOAL_COINS}c · earned ${game.earnedToday}c`, 762, 64, { size: 14.5, color: '#c9d4ea', align: 'center', weight: 600 });

  button(942, 16, 150, 58, '🏪 Market (B)', () => { game.shopOpen = !game.shopOpen; game.shopTab = 'shop'; sfx.ui(); });
  button(1106, 16, 70, 58, isMuted() ? '🔇' : '🔊', () => { toggleMute(); });
  button(1188, 16, 74, 58, '📖 Log', () => { game.shopOpen = true; game.shopTab = 'log'; sfx.ui(); });

  // Spot buttons down the left.
  SPOTS.forEach((sp, i) => {
    const unlocked = spotUnlocked(i);
    const active = game.spotIndex === i;
    button(18, 92 + i * 56, 196, 46,
      `${i + 1} · ${unlocked ? sp.name : `🔒 ${sp.name}`}`,
      () => goToSpot(i),
      { fill: active ? 'rgba(122,78,32,0.95)' : 'rgba(24,26,54,0.88)', size: 16.5, color: unlocked ? '#f6ecd8' : '#9aa4bc' });
  });

  // Context prompt + message.
  if (game.messageT > 0 && game.message && !game.shopOpen && game.mode !== 'caught' && game.mode !== 'title' && game.mode !== 'dayend') {
    panel(ctx, W / 2 - 380, H - 78, 760, 52, 'rgba(16,18,40,0.86)');
    label(ctx, game.message, W / 2, H - 51, { size: 20.5, align: 'center' });
  } else if (game.mode === 'aim') {
    label(ctx, 'Aim with mouse / ← → · hold Click or Space to charge the cast', W / 2, H - 34, { size: 19, color: '#e8e2cc', align: 'center' });
  } else if (game.mode === 'waiting') {
    label(ctx, 'Wait for the bobber… strike the instant it plunges!', W / 2, H - 34, { size: 19, color: '#e8e2cc', align: 'center' });
  }

  if (game.mode === 'charging') drawPowerMeter();
  if (game.mode === 'reeling' && game.hooked) drawReelMeters();
  if (game.mode === 'bite') drawBiteRing();
}

function drawPowerMeter() {
  const x = W / 2 - 220, y = H - 156, w = 440, h = 30;
  panel(ctx, x - 16, y - 44, w + 32, 104);
  label(ctx, 'CAST POWER', W / 2, y - 22, { size: 17, color: '#ffd97a', align: 'center', weight: 900 });
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fc97f');
  grad.addColorStop(0.62, '#f0c23e');
  grad.addColorStop(1, '#e85a3e');
  roundedRect(ctx, x, y, w * game.power, h, 10);
  ctx.fillStyle = grad;
  ctx.fill();
  label(ctx, game.power > 0.88 ? 'FULL SEND!' : game.power > 0.55 ? 'a long cast…' : 'a gentle lob…', W / 2, y + h + 20, { size: 16, color: '#c9d4ea', align: 'center', weight: 600 });
}

function drawBiteRing() {
  const b = game.bobber;
  const frac = clamp(game.biteTimer / 0.95, 0, 1);
  ctx.save();
  ctx.strokeStyle = frac > 0.65 ? '#ffd23e' : '#e85a3e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(b.x, b.y - 6, 34, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawReelMeters() {
  const h = game.hooked;
  const x = W / 2 - 300, y = 96, w = 600;
  panel(ctx, x - 20, y - 14, w + 40, 138);
  label(ctx, `${h.species.name} · ${h.kg.toFixed(2)} kg`, W / 2, y + 12, { size: 23, color: RARITY_COLORS[h.species.rarity], align: 'center', weight: 900 });

  // Tension bar with the sweet spot painted in.
  label(ctx, 'TENSION', x, y + 44, { size: 14.5, color: '#c9d4ea', weight: 900 });
  const tx = x + 96, tw = w - 96;
  roundedRect(ctx, tx, y + 34, tw, 20, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = 'rgba(127,201,127,0.5)';
  ctx.fillRect(tx + tw * 0.42, y + 34, tw * 0.4, 20);
  ctx.fillStyle = 'rgba(232,90,62,0.55)';
  ctx.fillRect(tx + tw * 0.86, y + 34, tw * 0.14, 20);
  const tensionColor = h.tension > 0.86 ? '#e85a3e' : h.tension > 0.42 ? '#f0c23e' : '#7fc97f';
  roundedRect(ctx, tx, y + 34, tw * clamp(h.tension, 0, 1), 20, 8);
  ctx.fillStyle = tensionColor;
  ctx.fill();
  if (h.tension >= 1) label(ctx, '⚠ LINE ABOUT TO SNAP — LET GO!', W / 2, y + 44, { size: 17, color: '#ff8a6a', align: 'center', weight: 900 });

  // Fish stamina + distance.
  label(ctx, 'FISH', x, y + 78, { size: 14.5, color: '#c9d4ea', weight: 900 });
  roundedRect(ctx, tx, y + 68, tw, 16, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundedRect(ctx, tx, y + 68, tw * clamp(h.stamina / h.maxStamina, 0, 1), 16, 7);
  ctx.fillStyle = '#5aa8e8';
  ctx.fill();

  label(ctx, 'LINE', x, y + 108, { size: 14.5, color: '#c9d4ea', weight: 900 });
  roundedRect(ctx, tx, y + 98, tw, 16, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundedRect(ctx, tx, y + 98, tw * clamp(1 - h.distance / 118, 0, 1), 16, 7);
  ctx.fillStyle = '#b87fe8';
  ctx.fill();

  if (h.surgeWarn > 0) {
    label(ctx, '💢 IT IS ABOUT TO RUN…', W / 2, y + 140, { size: 19, color: '#ffb37a', align: 'center', weight: 900 });
  } else if (h.surge > 0.25) {
    label(ctx, '💢 SURGE! Ease off!', W / 2, y + 140, { size: 19, color: '#ff8a6a', align: 'center', weight: 900 });
  } else {
    label(ctx, holding ? 'Reeling… watch the tension' : 'Hold Click / Space to reel', W / 2, y + 140, { size: 17, color: '#e8e2cc', align: 'center', weight: 600 });
  }
}

// ---------------------------------------------------------------- screens
function drawTitle() {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(12,12,34,0.25)');
  grad.addColorStop(0.6, 'rgba(12,12,34,0.05)');
  grad.addColorStop(1, 'rgba(12,12,34,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'MOONMARKET ANGLER', W / 2, 128, { size: 60, color: '#ffd97a', align: 'center', weight: 900 });
  label(ctx, 'One canal. One lantern boat. One evening to make the market rich.', W / 2, 182, { size: 24, color: '#f6ecd8', align: 'center' });

  panel(ctx, W / 2 - 430, 216, 860, 196);
  const lines = [
    '🎯  Aim with the mouse or ← →. Hold Click / Space to charge, release to cast.',
    '🐟  Cast over the fish shadows. When the bobber plunges — strike fast!',
    '🧵  Hold to reel, ease off when the tension bar turns red, or the line snaps.',
    '🏪  Sell the basket at the market, buy better gear, unlock darker water.',
    `🌙  Earn ${DAY_GOAL_COINS} coins before the moon is high. Legends pay legendary prices.`,
  ];
  lines.forEach((line, i) => label(ctx, line, W / 2 - 398, 252 + i * 36, { size: 20.5 }));

  button(W / 2 - 170, 448, 340, 72, '▶  Start the evening', () => { ensureAudio(); startAmbience(); sfx.ui(); startEvening(); },
    { fill: 'rgba(154,92,32,0.97)', size: 26 });
  label(ctx, 'Keyboard + mouse · B market · L log · 1/2/3 spots · M mute', W / 2, 556, { size: 17, color: '#c9d4ea', align: 'center', weight: 600 });
  ctx.restore();
}

function drawCatchCard() {
  const c = game.lastCatch;
  const s = c.species;
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 330, y = 92, w = 660, h = 500;
  panel(ctx, x, y, w, h, 'rgba(20,22,48,0.96)', RARITY_COLORS[s.rarity]);
  label(ctx, c.isNew ? '✨ NEW SPECIES! ✨' : '🎣 CAUGHT!', W / 2, y + 44, { size: 30, color: '#ffd97a', align: 'center', weight: 900 });
  label(ctx, s.name, W / 2, y + 92, { size: 46, color: RARITY_COLORS[s.rarity], align: 'center', weight: 900 });
  drawStars(ctx, W / 2 - 62, y + 132, s.rarity, 13, RARITY_COLORS[s.rarity]);
  label(ctx, RARITY_NAMES[s.rarity].toUpperCase(), W / 2 + 96, y + 133, { size: 17, color: RARITY_COLORS[s.rarity], weight: 900 });

  // The fish itself, big and proud, over a splash of canal water.
  ctx.save();
  roundedRect(ctx, x + 40, y + 158, w - 80, 168, 18);
  ctx.clip();
  const waterGrad = ctx.createLinearGradient(0, y + 158, 0, y + 326);
  waterGrad.addColorStop(0, '#2e5a7e');
  waterGrad.addColorStop(1, '#122f47');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(x + 40, y + 158, w - 80, 168);
  for (let i = 0; i < 22; i++) {
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffe9b0';
    const rx = x + 70 + ((i * 173) % (w - 140));
    ctx.fillRect(rx, y + 176 + (i % 6) * 24, 26, 3);
  }
  ctx.globalAlpha = 1;
  drawFish(ctx, s, W / 2, y + 244, 330, 1, game.time * 6);
  ctx.restore();
  roundedRect(ctx, x + 40, y + 158, w - 80, 168, 18);
  ctx.strokeStyle = 'rgba(240,199,120,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const stats = [
    [`⚖ ${c.kg.toFixed(2)} kg`, `📏 ${c.cm} cm`],
    [`🧺 basket: ${game.basket.length} fish`, `🔥 streak ${game.streak}`],
  ];
  stats.forEach((row, r) => {
    label(ctx, row[0], x + 90, y + 362 + r * 38, { size: 23 });
    label(ctx, row[1], x + w - 90, y + 362 + r * 38, { size: 23, align: 'right' });
  });
  drawCoin(ctx, W / 2 - 196, y + 444, 16, game.time * 3);
  label(ctx, `worth ${c.price} coins${c.perfect ? ' · perfect hook!' : ''}${c.trophy ? ' · TROPHY!' : ''}`,
    W / 2 - 170, y + 445, { size: 24, color: '#ffd97a', weight: 900 });
  label(ctx, `“${s.note}”`, W / 2, y + 478, { size: 16.5, color: '#c9d4ea', align: 'center', weight: 600 });

  button(x + 36, y + h + 18, 280, 60, '🎣 Cast again', () => { game.mode = 'aim'; sfx.ui(); }, { fill: 'rgba(46,110,74,0.95)', size: 22 });
  button(x + w - 316, y + h + 18, 280, 60, '🏪 Sell at market', () => { game.mode = 'aim'; game.shopOpen = true; game.shopTab = 'shop'; sfx.ui(); }, { size: 22 });
  ctx.restore();
}

function drawDayEnd() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,8,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 360, y = 96, w = 720, h = 470;
  panel(ctx, x, y, w, h, 'rgba(20,22,48,0.97)');
  label(ctx, '🌙 THE MOON IS HIGH 🌙', W / 2, y + 52, { size: 40, color: '#ffd97a', align: 'center', weight: 900 });
  label(ctx, game.earnedToday >= DAY_GOAL_COINS
    ? 'The stall keeper declares you a legend of the canal.'
    : 'The market packs up. The canal keeps its secrets — for tonight.',
    W / 2, y + 100, { size: 20, align: 'center' });

  const rows = [
    ['Coins earned tonight', `${game.earnedToday}c  (goal ${DAY_GOAL_COINS}c)`],
    ['Fish caught', `${game.catchCount}`],
    ['Species in the log', `${game.log.size} / ${SPECIES.length}`],
    ['Best streak', `${game.bestStreak}`],
    ['Perfect hooks', `${game.perfectHooks} / ${game.castCount} casts`],
    ['Purse for tomorrow', `${game.coins}c`],
  ];
  rows.forEach((row, i) => {
    const ry = y + 156 + i * 42;
    label(ctx, row[0], x + 80, ry, { size: 22, color: '#c9d4ea' });
    label(ctx, row[1], x + w - 80, ry, { size: 22, color: '#ffd97a', align: 'right', weight: 900 });
  });
  // The rarest catch of the night gets a portrait.
  const rarest = [...game.log.keys()]
    .map((id) => SPECIES.find((sp) => sp.id === id))
    .sort((a, b) => b.rarity - a.rarity)[0];
  if (rarest) {
    drawFish(ctx, rarest, W / 2, y + h - 58, 150, 1, game.time * 5);
    label(ctx, `rarest: ${rarest.name}`, W / 2, y + h - 108, { size: 17, color: RARITY_COLORS[rarest.rarity], align: 'center', weight: 900 });
  }
  button(W / 2 - 190, y + h + 22, 380, 66, '🌅 Fish another evening', () => { sfx.ui(); startEvening(); },
    { fill: 'rgba(154,92,32,0.97)', size: 24 });
  ctx.restore();
}

// ---------------------------------------------------------------- shop & log
function drawShop() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,8,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  const x = 110, y = 64, w = W - 220, h = H - 128;
  panel(ctx, x, y, w, h, 'rgba(20,22,48,0.97)');

  button(x + 28, y + 22, 210, 52, '🏪 Market', () => { game.shopTab = 'shop'; sfx.ui(); },
    { fill: game.shopTab === 'shop' ? 'rgba(154,92,32,0.97)' : 'rgba(32,34,66,0.92)', size: 21 });
  button(x + 252, y + 22, 210, 52, '📖 Catch Log', () => { game.shopTab = 'log'; sfx.ui(); },
    { fill: game.shopTab === 'log' ? 'rgba(154,92,32,0.97)' : 'rgba(32,34,66,0.92)', size: 21 });
  drawCoin(ctx, x + w - 330, y + 48, 15, game.time * 2.4);
  label(ctx, `${game.coins} coins`, x + w - 306, y + 49, { size: 24, color: '#ffd97a', weight: 900 });
  button(x + w - 118, y + 22, 90, 52, '✕ Close', () => { game.shopOpen = false; sfx.ui(); }, { size: 19 });

  if (game.shopTab === 'shop') drawShopTab(x, y, w, h);
  else drawLogTab(x, y, w, h);
  ctx.restore();
}

function drawShopTab(x, y, w, h) {
  label(ctx, `“${game.marketLine}”`, x + 40, y + 108, { size: 19, color: '#c9d4ea', weight: 600 });

  // Basket + sell.
  const basketValue = game.basket.reduce((a, c) => a + c.price, 0);
  panel(ctx, x + 28, y + 132, 430, 196, 'rgba(28,42,66,0.92)');
  label(ctx, `🧺 Tonight's basket — ${game.basket.length} fish`, x + 52, y + 162, { size: 22, weight: 900 });
  const shown = game.basket.slice(-5);
  if (!shown.length) label(ctx, 'Empty. The canal is waiting…', x + 52, y + 206, { size: 19, color: '#9aa4bc' });
  shown.forEach((c, i) => {
    const ry = y + 198 + i * 26;
    drawFish(ctx, c.species, x + 92, ry, 46, 1, game.time * 4 + i);
    label(ctx, `${c.species.name} · ${c.kg.toFixed(2)}kg`, x + 142, ry, { size: 18.5 });
    label(ctx, `${c.price}c`, x + 428, ry, { size: 18.5, color: '#ffd97a', align: 'right', weight: 900 });
  });
  button(x + 52, y + 352, 382, 58, basketValue ? `💰 Sell all for ${basketValue} coins` : '💰 Nothing to sell yet',
    () => sellBasket(), { fill: basketValue ? 'rgba(46,110,74,0.95)' : 'rgba(52,54,84,0.9)', size: 21 });

  // Spots.
  panel(ctx, x + 28, y + 424, 430, h - 448, 'rgba(28,42,66,0.92)');
  label(ctx, '🗺 Fishing spots', x + 52, y + 448, { size: 21, weight: 900 });
  SPOTS.forEach((sp, i) => {
    const ry = y + 480 + i * 32;
    const unlocked = spotUnlocked(i);
    label(ctx, `${game.spotIndex === i ? '▶' : ' '} ${sp.name}${unlocked ? '' : ` — earn ${sp.unlockEarned}c to open`}`,
      x + 52, ry, { size: 18, color: unlocked ? '#f6ecd8' : '#9aa4bc' });
    if (unlocked && game.spotIndex !== i) {
      button(x + 356, ry - 15, 78, 32, 'Go', () => { goToSpot(i); game.shopOpen = false; }, { size: 16 });
    }
  });

  // Upgrade ladders.
  const ux = x + 492;
  label(ctx, '⚒ Gear — better tools, bigger legends', ux, y + 150, { size: 22, weight: 900 });
  UPGRADES.forEach((ladder, i) => {
    const ry = y + 196 + i * 138;
    const tier = game.upgrades[ladder.id];
    const current = ladder.tiers[tier];
    const next = ladder.tiers[tier + 1];
    panel(ctx, ux, ry - 34, w - 492 - 28, 122, 'rgba(28,42,66,0.92)');
    label(ctx, `${ladder.icon} ${ladder.name}: ${current.name}`, ux + 24, ry - 4, { size: 21, weight: 900 });
    // Tier pips.
    ladder.tiers.forEach((t, ti) => {
      ctx.fillStyle = ti <= tier ? '#f0b23e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(ux + 30 + ti * 30, ry + 30, 9, 0, Math.PI * 2);
      ctx.fill();
    });
    const blurb = ladder.id === 'rod' ? 'Longer casts, faster reeling.'
      : ladder.id === 'lure' ? 'Fish bite sooner; rarer shadows visit.'
        : 'The line forgives more tension abuse.';
    label(ctx, blurb, ux + 24, ry + 62, { size: 17, color: '#c9d4ea', weight: 600 });
    if (next) {
      button(ux + w - 492 - 28 - 252, ry - 16, 228, 66, `Buy ${next.name} · ${next.cost}c`,
        () => buyUpgrade(ladder.id),
        { fill: game.coins >= next.cost ? 'rgba(154,92,32,0.97)' : 'rgba(52,54,84,0.9)', size: 16.5 });
    } else {
      label(ctx, '★ BEST ★', ux + w - 492 - 28 - 138, ry + 16, { size: 20, color: '#ffd97a', align: 'center', weight: 900 });
    }
  });
}

function drawLogTab(x, y, w, h) {
  label(ctx, `📖 The canal log — ${game.log.size} of ${SPECIES.length} species met. Legends are still out there.`,
    x + 40, y + 108, { size: 20, weight: 900 });
  const cols = 4;
  const cellW = (w - 56 - (cols - 1) * 14) / cols;
  const cellH = 148;
  SPECIES.forEach((s, i) => {
    const cx = x + 28 + (i % cols) * (cellW + 14);
    const cy = y + 132 + Math.floor(i / cols) * (cellH + 14);
    const entry = game.log.get(s.id);
    panel(ctx, cx, cy, cellW, cellH, entry ? 'rgba(28,42,66,0.94)' : 'rgba(22,24,46,0.9)',
      entry ? RARITY_COLORS[s.rarity] : 'rgba(120,128,160,0.35)');
    if (entry) {
      drawFish(ctx, s, cx + cellW / 2, cy + 52, 150, 1, game.time * 4 + i);
      label(ctx, s.name, cx + cellW / 2, cy + 98, { size: 18.5, color: RARITY_COLORS[s.rarity], align: 'center', weight: 900 });
      label(ctx, `×${entry.count} · best ${entry.bestKg.toFixed(2)}kg · ~${s.price}c`,
        cx + cellW / 2, cy + 124, { size: 15.5, color: '#c9d4ea', align: 'center', weight: 600 });
    } else {
      ctx.save();
      ctx.globalAlpha = 0.4;
      drawFish(ctx, { ...s, body: '#141c30', belly: '#141c30', fin: '#101828', pattern: 'plain' },
        cx + cellW / 2, cy + 52, 150, 1, game.time * 3 + i);
      ctx.restore();
      label(ctx, '???', cx + cellW / 2, cy + 98, { size: 20, color: '#9aa4bc', align: 'center', weight: 900 });
      label(ctx, `${RARITY_NAMES[s.rarity]} · ${s.depth} water`, cx + cellW / 2, cy + 124,
        { size: 15.5, color: '#9aa4bc', align: 'center', weight: 600 });
    }
  });
}

// ---------------------------------------------------------------- input
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

function pressDown(point) {
  ensureAudio();
  startAmbience();
  // Buttons first: a click on UI never casts.
  for (let i = clickZones.length - 1; i >= 0; i--) {
    const z = clickZones[i];
    if (point.x >= z.x && point.x <= z.x + z.w && point.y >= z.y && point.y <= z.y + z.h) {
      z.action();
      return;
    }
  }
  if (game.shopOpen) return;
  holding = true;
  if (game.mode === 'aim') beginCharge();
  else if (game.mode === 'waiting' || game.mode === 'bite') strike();
  else if (game.mode === 'caught') { game.mode = 'aim'; }
}

function pressUp() {
  const wasHolding = holding;
  holding = false;
  if (wasHolding && game.mode === 'charging') releaseCast(rodTip);
}

canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); pressDown(canvasPoint(e)); });
window.addEventListener('pointerup', pressUp);
canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  if (game.mode === 'aim' || game.mode === 'charging') {
    // Aim follows the pointer, clamped to a sensible casting arc.
    const angle = Math.atan2(p.y - (WATER_Y - 120), p.x - BOAT_X);
    game.aimAngle = clamp(angle, -1.25, -0.28);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') {
    e.preventDefault();
    ensureAudio();
    startAmbience();
    if (game.mode === 'title') { startEvening(); return; }
    if (game.mode === 'dayend') { startEvening(); return; }
    if (game.shopOpen) return;
    holding = true;
    if (game.mode === 'aim') beginCharge();
    else if (game.mode === 'waiting' || game.mode === 'bite') strike();
    else if (game.mode === 'caught') game.mode = 'aim';
  } else if (key === 'arrowleft' || key === 'a') {
    game.aimAngle = clamp(game.aimAngle - 0.06, -1.25, -0.28);
  } else if (key === 'arrowright' || key === 'd') {
    game.aimAngle = clamp(game.aimAngle + 0.06, -1.25, -0.28);
  } else if (key === 'b') {
    game.shopOpen = !game.shopOpen;
    game.shopTab = 'shop';
    sfx.ui();
  } else if (key === 'l') {
    game.shopOpen = true;
    game.shopTab = 'log';
    sfx.ui();
  } else if (key === 'escape') {
    game.shopOpen = false;
  } else if (key === 'm') {
    toggleMute();
  } else if (key === 's') {
    if (game.shopOpen && game.shopTab === 'shop') sellBasket();
  } else if (['1', '2', '3'].includes(key)) {
    goToSpot(Number(key) - 1);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') pressUp();
});

// ---------------------------------------------------------------- sizing
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- shot staging
// Deterministic scenes for the entry screenshots (?shot=cover|hook|catch|shop).
// Each stages a real game state — same render path a player sees — so the
// screenshots are honest renders of the game's own code.
function stageShot(name) {
  rng = seededRandom(SEED);
  game.time = 14.2;
  game.dayT = 0.34;
  game.dayLeft = DAY_LENGTH_SECONDS * 0.66;
  game.coins = 186;
  game.earnedToday = 264;
  game.catchCount = 9;
  game.streak = 3;
  game.bestStreak = 4;
  game.upgrades = { rod: 1, lure: 1, line: 1 };
  game.shadows = [];
  for (let i = 0; i < 8; i++) spawnShadow();
  const met = ['copper-minnow', 'reed-darter', 'plum-perch', 'brass-bream', 'ink-catfish', 'lantern-koi', 'ticket-trout'];
  for (const id of met) {
    const s = SPECIES.find((sp) => sp.id === id);
    game.log.set(id, { count: 1 + Math.floor(rng() * 4), bestKg: lerp(s.weight[0], s.weight[1], 0.55 + rng() * 0.4) });
  }
  game.basket = [
    { species: SPECIES[3], kg: 1.84, cm: 34, price: 19 },
    { species: SPECIES[5], kg: 1.62, cm: 38, price: 38 },
    { species: SPECIES[2], kg: 0.94, cm: 27, price: 13 },
  ];

  if (name === 'cover') {
    game.mode = 'aim';
    game.aimAngle = -0.68;
    say('Cast where the shadows drift — the market pays by moonrise!', 99);
  } else if (name === 'hook') {
    game.mode = 'reeling';
    game.bobber = { x: 1010, y: WATER_Y + 26, vx: 0, vy: 0, state: 'floating' };
    const species = SPECIES.find((s) => s.id === 'comet-gar');
    game.hooked = {
      species, kg: 4.26, cm: 118, price: 212, trophy: true, perfect: true,
      stamina: species.stamina * 0.58, maxStamina: species.stamina,
      distance: 58, tension: 0.68, surgeT: 2.4, surge: 0.55, surgeWarn: 0,
      slackT: 0, overT: 0, x: 950, y: WATER_Y + 34,
    };
    holding = true;
    splash(950, WATER_Y + 4, 30);
    floater('PERFECT HOOK!', 950, WATER_Y - 86, '#ffd97a', 34);
    say('A Comet Gar! Hold to reel — ease off when it surges!', 99);
  } else if (name === 'catch') {
    game.mode = 'caught';
    const species = SPECIES.find((s) => s.id === 'lantern-koi');
    game.lastCatch = {
      species, kg: 2.31, cm: 44, price: 47, isNew: true,
      streakBonus: 4, perfect: true, trophy: true,
    };
    game.basket.push({ species, kg: 2.31, cm: 44, price: 47 });
    game.catchCount = 10;
    sparkle(BOAT_X + 150, WATER_Y - 140, 20, '#f0b23e');
  } else if (name === 'shop') {
    game.mode = 'aim';
    game.shopOpen = true;
    game.shopTab = 'shop';
    game.marketLine = MARKET_LINES[1];
  } else if (name === 'log') {
    game.mode = 'aim';
    game.shopOpen = true;
    game.shopTab = 'log';
  }
}

if (SHOT) {
  stageShot(SHOT);
  render();
  // One more frame after fonts settle, still fully deterministic.
  requestAnimationFrame(() => render());
} else {
  for (let i = 0; i < 7; i++) spawnShadow();
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
