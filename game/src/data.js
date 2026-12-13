// Moonmarket Angler — the canal's cast of characters.
//
// Every species is original to this game: a name, a temperament, a favourite
// depth, a colour story for the painter, and what the night market will pay.
// Rarity drives how often a shadow under the bobber turns out to be this fish;
// temperament drives how hard it fights once hooked (surge = how often and how
// violently it runs, stamina = how long the reel battle lasts).

export const SPECIES = [
  {
    id: 'copper-minnow', name: 'Copper Minnow', rarity: 1, weight: [0.08, 0.4],
    price: 3, depth: 'shallow', surge: 0.25, stamina: 18, length: [9, 16],
    body: '#c97b4a', belly: '#f2c894', fin: '#8a4b26', pattern: 'plain',
    note: 'Spends its whole life near the lantern light, spending nothing.',
  },
  {
    id: 'reed-darter', name: 'Reed Darter', rarity: 1, weight: [0.15, 0.7],
    price: 5, depth: 'shallow', surge: 0.45, stamina: 24, length: [12, 22],
    body: '#7fa653', belly: '#e6e7b8', fin: '#4c6b2f', pattern: 'stripes',
    note: 'Darts between reed shadows like it is late for something.',
  },
  {
    id: 'plum-perch', name: 'Plum Perch', rarity: 2, weight: [0.4, 1.6],
    price: 9, depth: 'mid', surge: 0.5, stamina: 34, length: [18, 34],
    body: '#8e5aa8', belly: '#e3c8f0', fin: '#5d3578', pattern: 'bands',
    note: 'Tastes faintly of orchards. The market swears this is a compliment.',
  },
  {
    id: 'brass-bream', name: 'Brass Bream', rarity: 2, weight: [0.6, 2.4],
    price: 12, depth: 'mid', surge: 0.4, stamina: 42, length: [22, 40],
    body: '#c9a13b', belly: '#f4e3ac', fin: '#8a6a1e', pattern: 'scales',
    note: 'Polishes itself on sunken coins. Comes up shining, leaves richer.',
  },
  {
    id: 'ink-catfish', name: 'Ink Catfish', rarity: 2, weight: [0.8, 3.2],
    price: 14, depth: 'deep', surge: 0.55, stamina: 52, length: [28, 52],
    body: '#3d4a6b', belly: '#aebad6', fin: '#232c44', pattern: 'whiskers',
    note: 'Writes its name in the mud at night. Nobody can read it. Yet.',
  },
  {
    id: 'lantern-koi', name: 'Lantern Koi', rarity: 3, weight: [0.7, 2.8],
    price: 26, depth: 'shallow', surge: 0.6, stamina: 48, length: [26, 48],
    body: '#e8e2d4', belly: '#fffaf0', fin: '#d96f32', pattern: 'patches',
    note: 'Carries a small, patient light. Boats follow it home by accident.',
  },
  {
    id: 'velvet-eel', name: 'Velvet Eel', rarity: 3, weight: [0.5, 2.2],
    price: 30, depth: 'deep', surge: 0.85, stamina: 58, length: [45, 85],
    body: '#5b3a6e', belly: '#c9a8dd', fin: '#3c2549', pattern: 'ribbon',
    note: 'All glide and bad intentions. Hold the line like you mean it.',
  },
  {
    id: 'ticket-trout', name: 'Ticket Trout', rarity: 3, weight: [0.6, 2.6],
    price: 34, depth: 'mid', surge: 0.75, stamina: 55, length: [28, 50],
    body: '#4a8fa8', belly: '#d8eef2', fin: '#2c5f73', pattern: 'spots',
    note: 'Punched once by a conductor in 1962. Has been travelling free since.',
  },
  {
    id: 'moon-jellyfish', name: 'Moon Jellyfish', rarity: 4, weight: [0.3, 1.4],
    price: 55, depth: 'mid', surge: 0.35, stamina: 40, length: [20, 42],
    body: '#b8d8f0', belly: '#eef7ff', fin: '#7fa8cc', pattern: 'bell',
    note: 'Not a fish, strictly. The market pays anyway. So does the moon.',
  },
  {
    id: 'gilded-sturgeon', name: 'Gilded Sturgeon', rarity: 4, weight: [2.5, 8.5],
    price: 80, depth: 'deep', surge: 0.7, stamina: 95, length: [70, 130],
    body: '#a8842c', belly: '#ecdcb0', fin: '#6e5518', pattern: 'plates',
    note: 'Older than the canal, younger than the argument about who dug it.',
  },
  {
    id: 'comet-gar', name: 'Comet Gar', rarity: 5, weight: [1.8, 6.0],
    price: 140, depth: 'deep', surge: 0.95, stamina: 110, length: [80, 150],
    body: '#2e6e8e', belly: '#bfe6f2', fin: '#f0b23e', pattern: 'comet',
    note: 'Only surfaces when something is about to change. Tonight, maybe you.',
  },
  {
    id: 'the-auditor', name: 'The Auditor', rarity: 5, weight: [3.0, 9.9],
    price: 220, depth: 'deep', surge: 0.8, stamina: 140, length: [90, 170],
    body: '#e8e8ec', belly: '#ffffff', fin: '#c0392b', pattern: 'ledger',
    note: 'Has counted every coin ever dropped in this canal. Yours are next.',
  },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['', '#b8c4cc', '#7fc97f', '#5aa8e8', '#b87fe8', '#f0b23e'];

// Three fishing spots along the canal. Later spots are deeper, darker and
// hold the expensive shadows; the market stall at the dock buys everything.
export const SPOTS = [
  {
    id: 'lantern-dock', name: 'Lantern Dock', unlockEarned: 0,
    blurb: 'Warm light, friendly fish, the market at your back.',
    sky: ['#2b2a55', '#7a4a7e', '#e88a5a'], water: ['#2e5a7e', '#173a56'],
    rareBonus: 0, depthBias: 'shallow',
  },
  {
    id: 'reed-bend', name: 'Reed Bend', unlockEarned: 120,
    blurb: 'Past the stalls, where the reeds keep secrets.',
    sky: ['#1e2a4a', '#4a5a8e', '#c97a6a'], water: ['#26506e', '#122f47'],
    rareBonus: 0.35, depthBias: 'mid',
  },
  {
    id: 'sunken-arch', name: 'The Sunken Arch', unlockEarned: 420,
    blurb: 'A drowned gate. Something down there collects tolls.',
    sky: ['#141a38', '#33355e', '#8a5a7e'], water: ['#1c4060', '#0c2438'],
    rareBonus: 0.8, depthBias: 'deep',
  },
];

// The shop: three upgrade ladders. Rod = casting power and reel speed,
// Lure = bite speed and rare-fish pull, Line = how much tension abuse the
// line forgives before it snaps.
export const UPGRADES = [
  {
    id: 'rod', name: 'Rod', icon: '🎣',
    tiers: [
      { name: 'Bamboo Rod', cost: 0, power: 1.0, reel: 1.0 },
      { name: 'Cedar Rod', cost: 60, power: 1.12, reel: 1.18 },
      { name: 'Glassfibre Rod', cost: 180, power: 1.24, reel: 1.38 },
      { name: 'Moonwood Rod', cost: 450, power: 1.38, reel: 1.62 },
    ],
  },
  {
    id: 'lure', name: 'Lure', icon: '✨',
    tiers: [
      { name: 'Bread Crumb', cost: 0, bite: 1.0, rare: 0 },
      { name: 'Brass Spoon', cost: 50, bite: 0.82, rare: 0.15 },
      { name: 'Firefly Jar', cost: 160, bite: 0.66, rare: 0.35 },
      { name: 'Comet Feather', cost: 420, bite: 0.52, rare: 0.6 },
    ],
  },
  {
    id: 'line', name: 'Line', icon: '🧵',
    tiers: [
      { name: 'Twine Line', cost: 0, strength: 1.0 },
      { name: 'Waxed Line', cost: 45, strength: 1.3 },
      { name: 'Silk Line', cost: 150, strength: 1.65 },
      { name: 'Auditor-Proof Line', cost: 400, strength: 2.1 },
    ],
  },
];

// Market chatter shown on the stall board and after big catches.
export const MARKET_LINES = [
  'Fresh tonight, gone by moonrise!',
  'We pay in coin, compliments, and soup.',
  'The Auditor has not been seen. Keep it that way.',
  'Lantern Koi: two coins extra if it is still glowing.',
  'No refunds. The canal keeps what it keeps.',
  'Ask about our eel insurance. Please do not ask.',
];

export const DAY_LENGTH_SECONDS = 240; // one market evening, dusk to deep night
export const DAY_GOAL_COINS = 300;     // what a good evening is worth
