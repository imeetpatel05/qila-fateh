/* =========================================================
   QILA FATEH — game data: characters, stages, commentary.
   All numbers are design values to tune after playtests.
   ========================================================= */
window.Q = window.Q || {};

Q.GAME_NAME = 'Qila Fateh';
Q.TAGLINE = 'Gali se Qile tak — 10 rounds, sirf 3 chance!';
Q.CHANCES = 3;

/* Stats are 1–5. They change real gameplay:
   speed → running stages, jump → tyre hill, luck → hints for fake stones and doors, aim → final stage. */
Q.CHARACTERS = {
  pehelwan: {
    id: 'pehelwan', name: 'Pappu Pehelwan', tag: 'Strong, slow, never gives up',
    stats: { speed: 2, jump: 3, luck: 2, aim: 3 },
    colors: { skin: '#c68642', shirt: '#fafafa', shirt2: '#e0e0e0', pants: '#ef6c00', shoes: '#5d4037', hair: '#1b1b1b', accent: '#d32f2f' },
    build: 'big'
  },
  chhotu: {
    id: 'chhotu', name: 'Chhotu Toofan', tag: 'Fastest legs in the gali',
    stats: { speed: 5, jump: 4, luck: 2, aim: 2 },
    colors: { skin: '#e0ac69', shirt: '#ffffff', shirt2: '#d32f2f', pants: '#1565c0', shoes: '#212121', hair: '#2b1b12', accent: '#ffb300' },
    build: 'small'
  },
  dolly: {
    id: 'dolly', name: 'Dolly Didi', tag: 'Balanced, sharp eyes, sharp aim',
    stats: { speed: 3, jump: 3, luck: 4, aim: 4 },
    colors: { skin: '#d1a074', shirt: '#ec407a', shirt2: '#ffd54f', pants: '#f8bbd0', shoes: '#6d4c41', hair: '#1b1b1b', accent: '#ab47bc' },
    build: 'normal'
  },
  tauji: {
    id: 'tauji', name: 'Tauji Thakur', tag: 'Slow walker, very lucky',
    stats: { speed: 2, jump: 2, luck: 5, aim: 3 },
    colors: { skin: '#a0663a', shirt: '#fff8e1', shirt2: '#8d6e63', pants: '#fff8e1', shoes: '#4e342e', hair: '#eeeeee', accent: '#ff7043' },
    build: 'normal'
  },
  rinku: {
    id: 'rinku', name: 'Rinku Rider', tag: 'Delivery boy, perfect throw',
    stats: { speed: 4, jump: 4, luck: 2, aim: 5 },
    colors: { skin: '#e8b98a', shirt: '#ff6f00', shirt2: '#212121', pants: '#37474f', shoes: '#fafafa', hair: '#3e2723', accent: '#ffca28' },
    build: 'normal'
  }
};
Q.CHAR_ORDER = ['pehelwan', 'chhotu', 'dolly', 'tauji', 'rinku'];

/* Derived numbers from stats */
Q.speedOf = function (ch) { return 3.6 + ch.stats.speed * 0.55; };      // px per frame
Q.jumpOf = function (ch) { return 13.5 + ch.stats.jump * 0.7; };        // initial jump speed

Q.STAGE_ORDER = ['stones', 'matka', 'rangoli', 'bridge', 'tyres', 'laddoo', 'doors', 'danda', 'maze', 'fort'];
Q.STAGES = {
  stones: { name: 'Kachche Pathar', sub: 'Cross the nala on stepping stones', icon: '🪨', time: 35,
    howto: ['One stone in every row is fake and sinks.', 'Watch closely — fake stones shake more and make ripples.', 'Pick a stone: ← ↑ → or tap it.'],
    points: '150 per row + 5 per second left' },
  matka: { name: 'Matka Barsaat', sub: 'Run through the courtyard', icon: '🏺', time: 25,
    howto: ['Aunties drop matkas from the balconies.', 'Watch the shadows on the ground — move away!', 'Move: ← → (or A / D). One hit and you are out.'],
    points: '600 + 20 per second left' },
  tyres: { name: 'Tyre Pahadi', sub: 'Climb the hill, jump the tyres', icon: '🛞', time: 32,
    howto: ['Old truck tyres roll down the hill.', 'Jump over them: ↑ / W / Space.', 'A hit rolls you back down. Reach the flag before time ends.'],
    points: '700 + 20 per second left − 50 per hit' },
  doors: { name: 'Sahi Darwaza', sub: '4 walls, 3 doors each', icon: '🚪', time: 0,
    howto: ['Walls 1–2 have 2 real doors, walls 3–4 only 1. Paper doors drop you in the mud!', 'Paper doors flutter in the wind; the real handle sparkles. ✨', 'Pick: ← ↑ → or tap a door. 8 seconds per wall.'],
    points: '200 per wall + 10 per second left' },
  rangoli: { name: 'Rangoli Yaad', sub: 'Remember the colour pattern', icon: '🎨', time: 0,
    howto: ['The rangoli lights up in a pattern. Watch it.', 'Repeat it: tap the colours or press 1 2 3 4.', '3 patterns: 4, 5 and 6 colours. One mistake and you are out.'],
    points: '70 per colour remembered' },
  bridge: { name: 'Bamboo Pul', sub: 'Walk the shaky bridge', icon: '🎋', time: 30,
    howto: ['Hold ↑ / W (WALK button) to walk forward.', 'The bridge shakes — keep the balance needle in the middle with ← →.', 'Needle hits the edge = splash!'],
    points: '700 + 20 per second left' },
  laddoo: { name: 'Laddoo Lapko', sub: 'Catch laddoos, not mirchis', icon: '🟠', time: 30,
    howto: ['Move the thali: ← → (A / D).', 'Catch 20 laddoos. 🟠', 'Catch 3 green mirchis 🌶️ and you are out.'],
    points: '40 per laddoo + 20 per second left' },
  danda: { name: 'Ghoomta Danda', sub: 'Jump or duck the spinning pole', icon: '🌀', time: 20,
    howto: ['A long pole swings round — low or high.', 'LOW pole: JUMP (↑ / Space). HIGH pole: DUCK (C / Shift).', 'Survive 20 seconds. One hit and you are out.'],
    points: '50 per dodge + 300 for surviving' },
  maze: { name: 'Bhool Bhulaiya', sub: 'Find the way out', icon: '🧭', time: 45,
    howto: ['Move with arrows / WASD (or the arrow buttons).', 'Tauji guards walk the paths with a lathi — don\'t touch them!', 'Reach the green EXIT before time runs out.'],
    points: '800 + 15 per second left' },
  fort: { name: 'Qila Fateh', sub: 'Final: storm the fort', icon: '🏰', time: 45,
    howto: ['Hit 12 sipahis with water balloons.', 'Aim with mouse / finger (or arrows), throw: click / tap / Space.', 'When a balloon comes at you — DUCK: C or Shift (DUCK button on phone). 3 hits and you are out.'],
    points: '100 per hit + 20 per second left + 300 if never hit' }
};

/* Commentary — all original lines. {N} = player name */
Q.COMMENT = {
  intro: ['Swagat hai Qila Fateh mein! Aaj {N} qile tak pahunchega ya nala mein?', '{N} ne kamar kas li hai. Mohalla saans rok ke dekh raha hai!'],
  stones: {
    start: ['Pathar dekho dhyan se, {N}. Har pathar dost nahi hota!', 'Nala ka paani thanda hai… aur bahut gandha bhi.'],
    good: ['Pakka pathar! {N} ka nishana sahi!', 'Ek aur kadam, ek aur saans.', 'Waah! Dimaag bhi chal raha hai, pair bhi!'],
    fail: ['DHAPAAK! {N} seedha nala mein!', 'Pathar ne dhokha diya… jaise padosi ka WiFi.', 'Paani mein {N}, bahar mohalla haste haste lot-pot!'],
    win: ['{N} ne nala paar kar liya! Kapde sukhe, izzat bachi!']
  },
  matka: {
    start: ['Balcony pe aunties tayyar hain. Matke bhi.', 'Upar dekho, neeche bhaago, {N}!'],
    good: ['Bal bal bache!', 'Matka ek inch se chooka!'],
    fail: ['DHADAAM! Matka seedha sar pe!', 'Aunty ka nishana {N} se tez nikla!', '{N} ke sar pe matka, aur mohalle mein taaliyan!'],
    win: ['{N} courtyard paar! Aunties naraz hain.']
  },
  tyres: {
    start: ['Pahadi pe purane tyre ghoom rahe hain. Koodna padega!', 'Truck ke tyre aur {N} ki taangein — dekhte hain kaun jeetega.'],
    good: ['Kya chhalaang hai!', 'Tyre neeche, {N} upar!'],
    hit: ['Oye! {N} tyre ke saath wapas neeche!', 'Lud-lud-lud… {N} phir se pehle step pe.'],
    fail: ['Samay khatam! Pahadi {N} se badi nikli.'],
    win: ['{N} pahadi ki choti pe! Jhanda gaad diya!']
  },
  doors: {
    start: ['Kuch darwaze sache, baaki kaagaz ke — jo hawa mein hilein, unse bacho!', 'Dil ki suno, {N}… ya hawa dekho.'],
    good: ['Sahi darwaza! {N} aage!', 'Khul ja sim sim — aur khul gaya!'],
    fail: ['CHHAPAAK! Kaagaz ka darwaza, keechad ka swimming pool!', '{N} ab poora keechad wala hai.'],
    win: ['Chaaron deewarein paar! {N} ki kismat chamak rahi hai!']
  },
  fort: {
    start: ['Final round! Qile ke sipahi taiyaar. Gubbare taiyaar.', '{N}, nishana lagao aur qila jeeto!'],
    good: ['Seedha nishana! Sipahi geela!', 'Chhapaak! Ek aur gaya!', 'Waah {N}, nishanebaaz!'],
    duck: ['Jhuko! Jhuko!', 'Bach gaya! Gubbara sar ke upar se!'],
    hitme: ['Uff! {N} bheeg gaya!', 'Sipahi ka gubbara seedha muh pe!'],
    fail: ['{N} itna bheeg gaya ki qila chhod ke ghar chala gaya.'],
    win: ['QILA FATEH! {N} aaj ka raja!']
  },
  rangoli: {
    start: ['Rangoli dekho, yaad rakho. Dimaag ka round hai!', 'Rang chamkenge… {N} ki yaaddaasht ka test!'],
    good: ['Sahi pattern! Dimaag tez hai!', 'Ek bhi rang nahi bhoola!'],
    fail: ['Galat rang! Rangoli kharab, aunty naraz!', '{N} ne laal ko hara samajh liya!'],
    win: ['{N} ki yaaddaasht computer se tez!']
  },
  bridge: {
    start: ['Bamboo ka pul, neeche nadi. Santulan rakho, {N}!', 'Pul hil raha hai… {N} bhi!'],
    good: ['Waah! Rassi pe chalne wala!', 'Santulan ekdum perfect!'],
    fail: ['Dagmag… DHAPAAK! {N} nadi mein!', 'Pul ne {N} ko neeche bhej diya!'],
    win: ['{N} ne pul paar kar liya! Circus waale bhi hairaan!']
  },
  laddoo: {
    start: ['Laddoo barish shuru! Mirchi se bachna, {N}!', 'Mithai lapko, mirchi chhodo!'],
    good: ['Laddoo lapka!', 'Ek aur meetha!', 'Thali bhar rahi hai!'],
    mirchi: ['Aaah! Mirchi pakad li! Paani do!', 'Mirchi lagi {N} ko!'],
    fail: ['Teesri mirchi! {N} ka muh laal, game khatam!'],
    win: ['{N} ki thali laddoo se bhar gayi!']
  },
  danda: {
    start: ['Ghoomta danda aa raha hai! Kood ya jhuk, {N}!', 'Danda neeche — koodo. Danda upar — jhuko!'],
    good: ['Bach gaya!', 'Waah, timing!', 'Danda haara, {N} jeeta!'],
    fail: ['THAK! Danda seedha {N} ko!', '{N} ne galat waqt pe chhalaang maari!'],
    win: ['{N} ne danda ko chakma de diya!']
  },
  maze: {
    start: ['Bhool Bhulaiya mein swagat! Rasta dhoondo, {N}!', 'Tauji lathi leke ghoom rahe hain. Saavdhaan!'],
    good: ['Sahi raasta!', 'Tauji se bal bal bache!'],
    fail: ['Pakde gaye! Tauji ki lathi se {N} bahar!', 'Tauji: "Kahan ja rahe ho, beta?"'],
    win: ['{N} bhool bhulaiya se bahar! Naksha dimaag mein hai!']
  },
  timeup: ['Time khatam! Ghadi ne {N} ko haraaya.'],
  lastChance: ['Sirf ek chance bacha hai, {N}. Ab galti nahi!'],
  gameover: ['{N} ka safar yahin khatam. Agli baar qila pakka!']
};

/* Highest points each round can give (worked out from the point formulas above).
   Used for the 1–3 star rating: 3★ = 80%+, 2★ = 55%+, else 1★. */
(function () {
  const MAXP = { stones: 1075, matka: 1100, rangoli: 1050, bridge: 1300, tyres: 1340, laddoo: 1400, doors: 1120, danda: 1350, maze: 1475, fort: 2400 };
  Object.keys(MAXP).forEach(function (k) { if (Q.STAGES[k]) Q.STAGES[k].max = MAXP[k]; });
  Q.starsFor = function (id, pts) {
    const m = (Q.STAGES[id] && Q.STAGES[id].max) || 1000, r = pts / m;
    return r >= 0.8 ? 3 : r >= 0.55 ? 2 : 1;
  };
})();

/* Which rounds each character is strongest in (from their stats). */
Q.CHAR_BEST = {
  pehelwan: 'All-rounder · Tyres, Fort',
  chhotu: 'Best at: Matka, Laddoo, Maze',
  dolly: 'Best at: Stones, Doors, Fort',
  tauji: 'Best at: Stones, Doors, Bridge',
  rinku: 'Best at: Fort, Tyres, Danda'
};

/* ---- Random numbers for gameplay. Normal runs use Math.random.
   Daily challenge: a seeded stream so every player gets the same layout. ---- */
(function () {
  let seeded = null;
  function hash(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  Q.setSeed = function (str) { seeded = str ? mulberry(hash(String(str))()) : null; };
  Q.rand = function () { return seeded ? seeded() : Math.random(); };
  /* Today's date in India (YYYY-MM-DD), same as the server. */
  Q.todayIST = function () { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); };
})();

/* One clear tip per round, shown on the round card. */
Q.TIPS = {
  stones: 'Fake stones shake more, and ripples spread in the water around them.',
  matka: 'Watch the dark shadow on the ground — that is where the matka will land.',
  rangoli: 'Say the numbers out loud while you watch: "1, 3, 2, 4".',
  bridge: 'Small taps on ← → work better than holding. Stop walking when the wind blows.',
  tyres: 'Jump a little early — bouncy tyres hop higher.',
  laddoo: 'Stay in the middle so you can reach both sides. Mirchis are green.',
  doors: 'Paper doors flutter in the wind 🌬️. Real doors stay still and their handle sparkles.',
  danda: 'Low pole = jump, high pole = hold duck until it passes.',
  maze: 'Wait at a corner until Tauji turns away, then go.',
  fort: 'Only throw at open windows. Duck the moment you see a balloon coming.'
};
