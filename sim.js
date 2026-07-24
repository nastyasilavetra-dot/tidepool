/* Tidepool -- core simulation. Pure logic, no DOM.
   Shared between the browser page (inlined at build) and node test harness. */

const GENES = {
  speed:   { min: 0.25, max: 2.2  },
  sense:   { min: 25,   max: 170  },
  size:    { min: 0.5,  max: 2.4  },
  carn:    { min: 0.0,  max: 1.0  },
  agility: { min: 0.03, max: 0.22 },
  reproAt: { min: 70,   max: 210  },
  invest:  { min: 0.25, max: 0.55 },
  mutRate: { min: 0.02, max: 0.20 },
};

const CFG = {
  w: 960, h: 600, rim: 30,
  algaeCap: 950, algaeEnergy: 16, algaeSpawn: 7.5,
  detritusEnergy: 24, detritusTtl: 3600, // carrion is a real meal now -- it lets
                  // hunters scavenge the fall of the dead instead of straining the
                  // live small base (carnivores eat it at ~1.0, grazers only ~0.35)
  creatureCap: 340, energyCap: 280, startEnergy: 70,
  historyEvery: 300, historyKeep: 480,
  journalKeep: 48, moodEvery: 120,
  tidePeriod: 72000, tideMin: 0.63, strandTtl: 900, edgePad: 15,
  seasonPeriod: 216000, winterProd: 0.55, summerProd: 1.35,
  stormChance: 0.00006, stormMin: 800, stormMax: 2000, stormCooldown: 24000,
  planktonCap: 300, planktonEnergy: 2.1, planktonSpawn: 3, planktonDrift: 0.22,
  eggCap: 170, eggSeason: 0.42, // below this season-warmth, broods become resting eggs
  eggReserve: 24, // a buried sediment seed-bank: this many eggs persist across years,
                  // immune to winter/storm loss, hatched only if the pool nearly empties
  // apex: an episodic deep-water predator of the giants. Never breeds, never stays.
  apex: { thresh: 1.25, rate: 0.00048, trigger: 22, stay: 2600, speed: 2.7,
          eatR: 16, cooldown: 5500, maxKills: 17, fleeR: 90 },
};

/* Names are part of the record: the journal mourns elders by name,
   and the inspector uses the same ones. Deterministic from id. */
const SYL_A = ['ne','ma','ki','so','ve','lu','ta','ori','sy','ae','pha','tho','ny','za','we','ru'];
const SYL_B = ['ren','lith','mar','vex','sol','dun','pel','quor','thys','nel','var','min','sh','drel'];
const SYL_C = ['a','ia','o','us','een','yx','elle','or','ath','is'];
function nameFor(c) {
  let s = Math.imul(c.id, 2654435761) >>> 0;
  const pick = arr => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return arr[(s >>> 16) % arr.length];
  };
  const n = pick(SYL_A) + pick(SYL_B) + (c.id % 3 === 0 ? pick(SYL_C) : '');
  return n.charAt(0).toUpperCase() + n.slice(1);
}

const HUE_WORDS = ['crimson','amber','gold','green','jade','teal',
                   'cyan','azure','indigo','violet','magenta','rose'];
function hueWord(h) { return HUE_WORDS[Math.floor((((h % 360) + 360) % 360) / 30) % 12]; }

const CX = CFG.w / 2, CY = CFG.h / 2;
const RX = CFG.w / 2 - CFG.rim, RY = CFG.h / 2 - CFG.rim;

function rand() { return Math.random(); }
function gauss() { return rand() + rand() + rand() + rand() - 2; } // ~N(0, 0.58)
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/* ---- the tide: the waterline breathes on a slow cycle ---- */
let TS = 1; // current tide scale of the waterline, updated each step
function tideScale(w) {
  return CFG.tideMin + (1 - CFG.tideMin)
       * (0.5 + 0.5 * Math.cos(2 * Math.PI * w.t / CFG.tidePeriod));
}
function tideLevel(w) { // 0 = dead low, 1 = full high
  return (tideScale(w) - CFG.tideMin) / (1 - CFG.tideMin);
}

/* ---- the seasons: a long productivity cycle beneath the tide ---- */
function seasonFactor(w) { // 0 = deep winter, 1 = high summer
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * (w.t % CFG.seasonPeriod) / CFG.seasonPeriod);
}
function seasonName(w) {
  const ph = (w.t % CFG.seasonPeriod) / CFG.seasonPeriod;
  if (ph < 0.125 || ph >= 0.875) return 'winter';
  if (ph < 0.375) return 'spring';
  if (ph < 0.625) return 'summer';
  return 'autumn';
}
function productivity(w) { // how readily algae grows right now
  return CFG.winterProd + (CFG.summerProd - CFG.winterProd) * seasonFactor(w);
}
// breeding follows the year, steeply: it falls off a cliff through autumn and
// stops dead in deep winter (the pool overwinters as eggs, not live births).
// NOTE: a wider midwinter zero-band was tried (to lengthen the dead of winter) but
// it deepened the winter crash so far that the tiny winter pool became a single
// size-class -- i.e. it made the MONOCULTURE stretches worse, which matters more.
// Reverted to the gentler curve; winter length stays as it was.
function breedRate(w) { return clamp(1.25 * Math.pow(seasonFactor(w), 1.8), 0, 1); }

function inPool(x, y, pad) {
  pad = pad || 0;
  const rx = RX * TS - pad, ry = RY * TS - pad;
  const dx = (x - CX) / rx, dy = (y - CY) / ry;
  return dx * dx + dy * dy <= 1;
}

function randInPool(scale) {
  scale = scale || 1;
  for (;;) {
    const x = CX + (rand() * 2 - 1) * RX * TS * scale;
    const y = CY + (rand() * 2 - 1) * RY * TS * scale;
    if (inPool(x, y)) return { x, y };
  }
}

/* A slow patch of sunlight/moonlight wanders the pool; algae grow toward it. */
function lightPos(w) {
  return {
    x: CX + Math.cos(w.t * 0.00021) * RX * 0.55,
    y: CY + Math.sin(w.t * 0.00013) * RY * 0.55,
    r: 170,
  };
}

function lightAt(w, x, y) {
  const l = lightPos(w);
  const d2 = (x - l.x) * (x - l.x) + (y - l.y) * (y - l.y);
  return Math.exp(-d2 / (2 * l.r * l.r));
}

function randomGenome() {
  const g = {};
  for (const k in GENES) {
    const { min, max } = GENES[k];
    g[k] = min + rand() * (max - min);
  }
  g.carn = GENES.carn.max * rand() * rand(); // newcomers bias toward grazing
  g.hue = rand() * 360;
  return g;
}

/* strangers on the tide: the open sea sends more than grazers. A share arrive as
   predators or big filter-feeders, so the hunter and giant tiers get refreshed
   when a stretch of pool has drifted down to only small grazers -- the fix for the
   long tier-absences, kept organic (they wash in; they aren't spawned in place).
   Costs are NOT waived: a big stranger still pays the size metabolism + low
   fecundity every resident pays. The tide reseeds the trait, it doesn't subsidise
   it, so the size taxes still hold the top tiers to a minority. */
function immigrantGenome(w) {
  // Strangers on the tide, rebalanced (fork-v9). fork-v6 forced the tide toward
  // the TOP (30% hunters, 10% giants) to close tier-absences, which read as
  // artificial and starved the view of small newcomers. Now the tide mostly
  // brings SMALL grazers -- the r-strategist base @nastyasilavetra-dot wants to see more of --
  // while the sea still sends the odd hunter or giant so the top tiers don't
  // black out. Hunters are barely affected either way (the predation size-law,
  // not immigration, gates them); the real lever here is grazer size.
  const g = randomGenome();
  const r = rand();
  if (r < 0.12) {                       // the sea still sends the odd hunter
    g.carn = 0.55 + rand() * 0.35;                     // 0.55..0.90
    g.size = clamp(1.3 + rand() * 0.9, GENES.size.min, GENES.size.max); // medium-big
  } else if (r < 0.17) {                // and, rarely, a big filter-feeder
    g.size = clamp(1.8 + rand() * 0.6, GENES.size.min, GENES.size.max); // 1.8..2.4
    g.carn = GENES.carn.max * rand() * rand() * 0.6;   // stays a grazer
  } else {                              // but MOST strangers are small grazers now
    g.size = clamp(0.5 + rand() * 0.7, GENES.size.min, GENES.size.max); // 0.5..1.2
    g.carn = GENES.carn.max * rand() * rand();          // grazer
  }
  return g;
}

function mutate(g) {
  const child = {};
  for (const k in GENES) {
    const { min, max } = GENES[k];
    let v = g[k];
    if (rand() < g.mutRate) v += gauss() * (max - min) * 0.12;
    child[k] = clamp(v, min, max);
  }
  child.hue = (g.hue + gauss() * 13 + 360) % 360; // hue drifts, so clades share color
  return child;
}

function circBlend(a, b, t) { // interpolate along the shorter arc of the colour wheel
  const d = ((b - a + 540) % 360) - 180;
  return ((a + d * t) % 360 + 360) % 360;
}

/* Sexual reproduction: a child inherits each gene -- colour included -- from one
   parent or the other (recombination). Colour is inherited whole, not averaged:
   averaging would pull the whole pool toward one muddy mean, but discrete
   inheritance lets a stranger's colour survive intact among the residents, so
   recombination shuffles hues across bodies and keeps real variety alive.
   Mutation rate is the parents' average. */
function crossover(ga, gb) {
  const child = {};
  const mut = (ga.mutRate + gb.mutRate) / 2;
  for (const k in GENES) {
    const { min, max } = GENES[k];
    let v = rand() < 0.5 ? ga[k] : gb[k];
    if (rand() < mut) v += gauss() * (max - min) * 0.12;
    child[k] = clamp(v, min, max);
  }
  child.hue = ((rand() < 0.5 ? ga.hue : gb.hue) + gauss() * 13 + 360) % 360;
  return child;
}

function radius(c) { return 3 + 3.6 * c.g.size; }

function makeCreature(w, x, y, genome, gen, energy) {
  return {
    id: w.nextId++, x, y, dir: rand() * Math.PI * 2,
    g: genome, e: energy, age: 0, gen,
    kids: 0, ate: 0,
    maxAge: 3200 + genome.size * 2600 + rand() * 800,
  };
}

function dropDetritus(w, c, n) {
  for (let i = 0; i < n; i++) {
    w.food.push({
      x: clamp(c.x + gauss() * 10, CFG.rim, CFG.w - CFG.rim),
      y: clamp(c.y + gauss() * 10, CFG.rim, CFG.h - CFG.rim),
      e: CFG.detritusEnergy, d: 1, born: w.t,
    });
  }
}

/* ---- the field journal: the pool writes down its own turning points ---- */
function log(w, msg) {
  w.journal.push([w.t, msg]);
  if (w.journal.length > CFG.journalKeep) w.journal.shift();
}

function ensureJournal(w) { // saves from older versions lack these fields
  if (!w.journal) w.journal = [];
  if (!w.mood) w.mood = { domBin: -1, hunters: false, genMile: 0,
                          oldestEver: 0, lastTide: -1e9 };
  if (w.mood.lowCyc === undefined) { w.mood.lowCyc = -1; w.mood.highCyc = -1; }
  if (w.kills === undefined) w.kills = 0;
  if (w.storm === undefined) w.storm = 0;
  if (w.mood.season === undefined) { w.mood.season = ''; w.mood.lastStorm = -1e9; }
  if (!w.plankton) w.plankton = [];
  if (!w.matings) w.matings = [];
  if (!w.eggs) w.eggs = [];
  if (!w.apex) w.apex = [];
  if (w.mood.lastApex === undefined) w.mood.lastApex = -1e9;
}

// An episodic deep-water predator. It is not a creature: no genome, no breeding,
// never a resident. It arrives when the giants are plentiful, eats a few, and leaves
// -- so it caps the big class without ever becoming the new un-eatable top.
function updateApex(w) {
  const A = CFG.apex;
  const giants = () => w.creatures.filter(c => c.g.size > A.thresh);

  // arrival scales with the glut of giants: the thicker they are, the sooner the
  // apex returns AND the bigger the bite it takes -- so a giant-locked pool gets
  // cropped hard enough to tip back into balance, while a healthy pool sees only the
  // occasional light visit. (It still never breeds and always leaves -- no takeover.)
  if (w.apex.length === 0) {
    const bigN = giants().length;
    const cd = A.cooldown * clamp(A.trigger / (bigN + 1), 0.35, 1.4);
    if (bigN > 8 && w.t - w.mood.lastApex > cd
        && Math.random() < A.rate * clamp(bigN / A.trigger, 0, 4)) {
      const x = Math.random() < 0.5 ? CFG.rim + 4 : CFG.w - CFG.rim - 4;
      const y = CFG.rim + Math.random() * (CFG.h - 2 * CFG.rim);
      const killTarget = Math.round(clamp(bigN * 0.32, 8, 55)); // a bite proportional to the glut
      w.apex.push({ x, y, dir: x < CX ? 0 : Math.PI, ate: 0, age: 0, killTarget, leaving: false, gone: false });
      w.mood.lastApex = w.t;
      log(w, 'A shadow slides in from the deep water -- something large is hunting the giants.');
    }
  }

  for (const a of w.apex) {
    a.age++;
    const bigs = giants();
    const target = a.killTarget || A.maxKills;
    if (!a.leaving && (a.age > A.stay + target * 110 || a.ate >= target || bigs.length === 0)) {
      a.leaving = true;
      log(w, 'The great hunter turns and sinks back toward the deep, sated.');
    }
    if (a.leaving) { // make for the nearest edge and vanish
      const ex = a.x < CX ? CFG.rim - 24 : CFG.w - CFG.rim + 24;
      a.dir = ex > a.x ? 0 : Math.PI;
      a.x += Math.sign(ex - a.x) * A.speed * 1.35;
      if (a.x < CFG.rim - 16 || a.x > CFG.w - CFG.rim + 16) a.gone = true;
      continue;
    }
    // chase the nearest giant
    let tgt = null, td = 1e9;
    for (const c of bigs) {
      const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < td) { td = d2; tgt = c; }
    }
    if (tgt) {
      const dx = tgt.x - a.x, dy = tgt.y - a.y, d = Math.sqrt(dx * dx + dy * dy) + 1e-6;
      a.dir = Math.atan2(dy, dx);
      a.x += dx / d * A.speed;
      a.y += dy / d * A.speed;
      if (d < A.eatR) {
        const idx = w.creatures.indexOf(tgt);
        if (idx >= 0) {
          dropDetritus(w, tgt, 2 + Math.round(tgt.g.size));
          w.creatures.splice(idx, 1);
          w.deaths++; a.ate++;
        }
      }
    }
  }
  w.apex = w.apex.filter(a => !a.gone);
}

/* ---- plankton: a second food that drifts through open water ----
   Drift (the costly trig) runs every 3rd tick at 3x step: plankton moves
   slowly, so this is invisible but a third of the cost. */
function planktonStep(w) {
  if (w.t % 3 === 0) {
    const t = w.t, dr = CFG.planktonDrift * 3 * (w.storm > 0 ? 2.2 : 1);
    for (const p of w.plankton) {
      p.x += Math.cos(p.y * 0.008 + t * 0.0005) * dr + gauss() * 0.18;
      p.y += Math.sin(p.x * 0.008 + t * 0.0004) * dr + gauss() * 0.18;
    }
    w.plankton = w.plankton.filter(p => inPool(p.x, p.y, 6));
    // blooms a little more in winter, when the rooted algae dies back
    const bloom = 1.3 - 0.5 * seasonFactor(w);
    for (let i = 0; i < CFG.planktonSpawn * 3 && w.plankton.length < CFG.planktonCap; i++) {
      if (rand() < 0.7 * bloom) {
        const p = randInPool(0.9);
        w.plankton.push({ x: p.x, y: p.y });
      }
    }
  }
}

function checkMood(w) {
  const cs = w.creatures, n = cs.length;
  if (!n) return;
  const bins = new Array(12).fill(0);
  let hunters = 0;
  for (const c of cs) {
    bins[(Math.floor(((c.g.hue % 360) + 360) % 360 / 30)) % 12]++;
    if (c.g.carn > 0.55) hunters++;
  }
  let bi = 0;
  for (let i = 1; i < 12; i++) if (bins[i] > bins[bi]) bi = i;
  // a dominant lineage spreads across a colour BAND (wider now that hue drifts
  // faster), so count the peak bin plus its two neighbours -- a 90-degree arc.
  const band = bins[(bi + 11) % 12] + bins[bi] + bins[(bi + 1) % 12];
  if (n >= 30 && band / n > 0.55 && bi !== w.mood.domBin) {
    w.mood.domBin = bi;
    log(w, 'The water turns ' + HUE_WORDS[bi] + '. One line now rules the pool.');
  }
  const hf = hunters / n;
  if (!w.mood.hunters && n >= 20 && hf > 0.18) {
    w.mood.hunters = true;
    log(w, 'Hunters stalk the pool. The grazers grow wary.');
  } else if (w.mood.hunters && hf < 0.05) {
    w.mood.hunters = false;
    log(w, 'The hunts have ended. The pool grazes in peace.');
  }
  if (w.maxGen >= w.mood.genMile + 25) {
    w.mood.genMile = Math.floor(w.maxGen / 25) * 25;
    log(w, 'The ' + w.mood.genMile + 'th generation swims.');
  }
  // tide marks, once per cycle each
  const P = CFG.tidePeriod, ph = (w.t % P) / P, cyc = Math.floor(w.t / P);
  const win = CFG.moodEvery / P;
  if (ph >= 0.5 && ph < 0.5 + win && w.mood.lowCyc !== cyc) {
    w.mood.lowCyc = cyc;
    log(w, n > 120 ? 'Low tide. Too many bodies in too little water.'
                   : 'Low tide. The pool huddles and waits.');
  }
  if (ph < win && cyc > 0 && w.mood.highCyc !== cyc) {
    w.mood.highCyc = cyc;
    log(w, 'The tide returns. The water opens wide.');
  }
  // the turning of the seasons
  const sn = seasonName(w);
  if (sn !== w.mood.season) {
    const first = w.mood.season === '';
    w.mood.season = sn;
    if (!first) log(w, {
      winter: 'Winter closes in. The blooms die back and the water thins.',
      spring: 'Spring warms the pool. The algae quickens.',
      summer: 'High summer. The water teems with green.',
      autumn: 'Autumn cools the pool. The blooms begin to fade.',
    }[sn]);
  }
}

function makeWorld(seedPop = 45) {
  const w = {
    t: Math.floor(CFG.seasonPeriod * 0.4), nextId: 1, maxGen: 0, // open in spring
    creatures: [], food: [],
    births: 0, deaths: 0, immigrants: 0, kills: 0, storm: 0,
    plankton: [], matings: [], eggs: [], apex: [],
    history: [], journal: [],
    mood: { domBin: -1, hunters: false, genMile: 0, oldestEver: 0,
            lastTide: -1e9, lowCyc: -1, highCyc: -1, season: '', lastStorm: -1e9,
            lastCross: -1e9, hatched: false, laying: false },
    founded: Date.now(),
  };
  for (let i = 0; i < 140; i++) {
    const p = randInPool(0.95);
    w.food.push({ x: p.x, y: p.y, e: CFG.algaeEnergy, d: 0, born: 0 });
  }
  for (let i = 0; i < seedPop; i++) {
    const p = randInPool(0.85);
    w.creatures.push(makeCreature(w, p.x, p.y, randomGenome(), 0, CFG.startEnergy));
  }
  log(w, 'The pool is founded. ' + seedPop + ' strangers meet in new water.');
  return w;
}

function step(w) {
  ensureJournal(w);
  w.t++;
  TS = tideScale(w);
  if (w.t % CFG.moodEvery === 0) checkMood(w);

  // seasonal dormancy: in the cold, creatures burn and age far slower, so they
  // can overwinter frozen-slow through the long months when breeding all but stops.
  const season = seasonFactor(w);
  // the deep cold: breeding stops, metabolism nearly halts (so they don't starve
  // while dormant), but aging barely slows -- so most adults die off and only a
  // hardy dormant handful survive to spring. The egg bank carries the rest.
  const torpMet = 0.38 + 0.62 * season; // deep-winter metabolism ~0.38x (dormant)
  const torpAge = 0.13 + 0.87 * season; // deep-winter aging ~0.13x -> most die, a dormant handful survive
  const warm = season >= CFG.eggSeason; // warm enough to hatch / bear live young?
  // Resting eggs are laid only while the water is COOLING (autumn, heading into
  // winter) -- never while it's warming toward spring. Real diapause eggs are laid
  // going INTO the hard season, not coming out of it. This also fixes a bias: the
  // deep-winter survivors are the long-lived giants, and if they could lay eggs in
  // early spring they flooded the bank with giant eggs right before the hatch,
  // burying the small autumn eggs. Cooling-only laying keeps the bank the way
  // autumn left it -- small-heavy -- so spring hatches small too. In cold+warming,
  // broods are live births instead (the survivors rebuild directly).
  const cooling = Math.sin(2 * Math.PI * (w.t % CFG.seasonPeriod) / CFG.seasonPeriod) < 0;
  // Egg-laying starts in EARLY autumn, at the first cooling -- not once it's already
  // cold. Real diapause is triggered by autumn cues (cooling water), so the animals
  // bank resting eggs while still healthy. This is the fix for "only big ones hatch":
  // the short-lived SMALL r-strategists are alive in early autumn, so if laying waits
  // for deep cold they die first and only the long-lived giants lay. Laying now ramps
  // from the moment the water turns (season < layThresh) up to certain in deep cold.
  const layThresh = 0.78;
  const eggProb = cooling ? clamp((layThresh - season) / layThresh * 1.6, 0, 1) : 0;

  // --- resting eggs hatch when the water warms in spring ---
  // Only in spring (warm AND warming), never in autumn: autumn is for banking eggs,
  // spring is for hatching them. Without the !cooling guard the pool would lay and
  // hatch the same eggs in early autumn (both happen while warm), churning the bank.
  if (warm && !cooling && w.eggs.length) {
    // keep a buried reserve for future years -- unless the pool is nearly empty,
    // in which case the whole seed-bank wakes to rescue it.
    const floor = w.creatures.length < 5 ? 0 : CFG.eggReserve;
    // Spring hatch is a STAGGERED TRICKLE, not a burst: most ticks a few eggs
    // slip out at random (and many ticks none at all), so the pool fills in over
    // a few seconds instead of the whole bank imploding in one instant. A nearly
    // empty pool still hatches briskly, so the seed-bank rescue is unchanged.
    let hatch;
    if (w.creatures.length < 10) {
      hatch = 3 + (Math.random() * 4 | 0);          // rescue: brisk, ~old rate
    } else {
      const r = Math.random();                       // slow staggered hatch, avg ~0.16/tick
      hatch = r < 0.02 ? 2 : r < 0.14 ? 1 : 0;        // ~10-20s spring bloom, gently unfurling
    }
    hatch = Math.min(hatch, w.eggs.length);
    while (hatch-- > 0 && w.creatures.length < CFG.creatureCap && w.eggs.length > floor) {
      // hatch a RANDOM egg, not the newest one. The bank is filled push-order, so
      // popping the end hatched the last-laid eggs first -- and since giants lay
      // late and small lay early+abundantly, stack-order buried the small eggs at
      // the front and springs came out medium/large. A sediment egg bank hatches
      // stochastically; drawing at random lets the whole winter's laying hatch.
      const g = w.eggs.splice((Math.random() * w.eggs.length) | 0, 1)[0];
      const p = randInPool(0.85);
      w.creatures.push(makeCreature(w, p.x, p.y, g, w.maxGen, CFG.startEnergy));
    }
    if (w.eggs.length <= CFG.eggReserve && w.mood.hatched !== true) {
      w.mood.hatched = true;
      log(w, 'Spring: the winter eggs hatch, and the pool fills with young.');
    }
  }
  if (!warm) {
    w.mood.hatched = false;
    if (!w.mood.laying && w.creatures.length > 20) {
      w.mood.laying = true;
      log(w, 'The cold comes on. Broods are laid as resting eggs now, to wait for spring.');
    }
  } else { w.mood.laying = false; }

  // not every egg survives the winter -- the cold takes some, a storm takes more --
  // but the buried sediment reserve is spared, so the pool always keeps a seed-bank.
  if (w.eggs.length > CFG.eggReserve) {
    const spare = w.eggs.length - CFG.eggReserve;
    // Resting eggs are HARDY -- a seed bank is supposed to survive the winter, that
    // is its whole point. Use Math.floor, NOT ceil: ceil forced a minimum of 1 egg
    // killed per event, which over a long winter drained the whole autumn bank down
    // to the buried reserve, so nothing above the reserve was left to hatch in
    // spring. floor means a small surplus is simply left alone. Storms still stir a
    // few eggs out of the sediment; calm winter barely touches the bank.
    let kill = 0;
    if (w.storm > 0 && w.t % 45 === 0) kill = Math.min(spare, Math.floor(w.eggs.length * 0.02));
    else if (!warm && w.t % 300 === 0) kill = Math.min(spare, Math.floor(w.eggs.length * 0.01));
    // take the losses at RANDOM, not from the front -- the front is the oldest
    // (earliest-laid) eggs, which skew small, so front-removal quietly culled the
    // small lineages. Random loss is fair across sizes, matching the random hatch.
    while (kill-- > 0 && w.eggs.length > CFG.eggReserve) {
      w.eggs.splice((Math.random() * w.eggs.length) | 0, 1);
    }
  }
  const bRate = breedRate(w);

  // --- weather: storms, likeliest at the equinoxes ---
  if (w.storm > 0) {
    w.storm--;
    if (w.storm === 0) {
      log(w, 'The storm passes. The water settles, rearranged.');
      for (let i = 0; i < 3; i++) { // the storm washes in strangers
        const p = randInPool(0.85);
        w.creatures.push(makeCreature(w, p.x, p.y, immigrantGenome(w), w.maxGen, CFG.startEnergy));
        w.immigrants++;
      }
    }
  } else if (w.t - w.mood.lastStorm > CFG.stormCooldown) {
    const sph = (w.t % CFG.seasonPeriod) / CFG.seasonPeriod;
    const equinox = Math.abs(Math.sin(2 * Math.PI * sph)); // peaks spring & autumn
    if (rand() < CFG.stormChance * (0.3 + 1.6 * equinox)) {
      w.storm = CFG.stormMin + Math.floor(rand() * (CFG.stormMax - CFG.stormMin));
      w.mood.lastStorm = w.t;
      log(w, 'A storm breaks over the pool. The water goes dark and wild.');
    }
  }
  const stormGrow = w.storm > 0 ? 0.2 : 1; // storms scour the algae back

  // --- the falling tide strands what it leaves behind ---
  // f.reach = far enough inside the waterline to be worth chasing; food in the
  // drying fringe is ignored so creatures don't pile against the edge for it.
  for (const f of w.food) {
    if (!inPool(f.x, f.y, 0)) { if (!f.s) f.s = w.t; }
    else if (f.s) f.s = 0; // the water came back in time
    f.reach = !f.s && inPool(f.x, f.y, CFG.edgePad);
  }

  // --- algae growth: driven by light, tide, season, and weather ---
  const cap = CFG.algaeCap * TS * TS * productivity(w);
  let algaeCount = 0;
  for (const f of w.food) if (!f.d && !f.s) algaeCount++;
  if (algaeCount < cap &&
      rand() < CFG.algaeSpawn * stormGrow * (1 - algaeCount / cap)) {
    const p = randInPool(1);
    // only take root where creatures can actually graze it, so ungrazed algae
    // never piles up in the drying fringe the foragers avoid
    if (inPool(p.x, p.y, CFG.edgePad + 3) &&
        rand() < 0.25 + 0.75 * lightAt(w, p.x, p.y)) {
      w.food.push({ x: p.x, y: p.y, e: CFG.algaeEnergy, d: 0, born: w.t, reach: true });
    }
  }

  planktonStep(w);
  if (w.matings.length) w.matings = w.matings.filter(m => w.t - m.born < 45);

  const cs = w.creatures;

  // bin plankton into a coarse grid so filter-feeders only check nearby motes;
  // skip entirely when nobody in the pool is big enough to filter.
  const PCELL = 40, PGW = Math.ceil(CFG.w / PCELL), PGH = Math.ceil(CFG.h / PCELL);
  let anyFilter = false;
  for (const c of cs) if (c.g.size > 1.2) { anyFilter = true; break; }
  let pgrid = null;
  if (anyFilter && w.plankton.length) {
    pgrid = new Array(PGW * PGH);
    for (let i = 0; i < w.plankton.length; i++) {
      const p = w.plankton[i];
      const key = ((p.y / PCELL) | 0) * PGW + ((p.x / PCELL) | 0);
      (pgrid[key] || (pgrid[key] = [])).push(i);
    }
  }
  const dead = new Set();
  const n0 = cs.length; // newborns pushed during the loop act next tick

  for (let i = 0; i < n0; i++) {
    const c = cs[i];
    if (dead.has(c.id)) continue; // eaten earlier this tick
    const g = c.g;

    // --- mating pause: a paired couple sits still together, then a brood appears ---
    if (c.matingT > 0) {
      c.matingT--;
      c.e -= (0.006 + 0.016 * Math.pow(g.size, 2.2)) * 0.5 * torpMet; // resting
      c.age += torpAge;
      if (c.matingT === 0 && c.bearer && c.mateGenome && c.e > 12) {
        const childE = c.e * g.invest;
        c.e -= childE + 6;
        const brood = crossover(g, c.mateGenome);
        if (!(rand() < eggProb)) {        // live young
          if (cs.length < CFG.creatureCap) {
            const px = c.x + gauss() * 8, py = c.y + gauss() * 8;
            const pp = inPool(px, py, 4) ? { x: px, y: py } : { x: c.x, y: c.y };
            const child = makeCreature(w, pp.x, pp.y, brood, c.gen + 1, childE);
            cs.push(child); w.births++; c.kids++;
            if (child.gen > w.maxGen) w.maxGen = child.gen;
          }
        } else if (w.eggs.length < CFG.eggCap) { // a resting egg for spring
          w.eggs.push(brood); c.kids++;
        }
        const hd = Math.abs(((c.mateGenome.hue - g.hue + 540) % 360) - 180);
        if (hd > 55 && w.t - (w.mood.lastCross || -1e9) > 2400) {
          w.mood.lastCross = w.t;
          log(w, 'Two colour-lines meet: ' + hueWord(g.hue) + ' and ' +
                 hueWord(c.mateGenome.hue) + ' in one brood.');
        }
      }
      if (c.matingT === 0) { c.mateGenome = null; c.bearer = false; }
      if (c.e <= 0 || c.age > c.maxAge) {
        dead.add(c.id); w.deaths++; dropDetritus(w, c, 1 + Math.round(c.g.size));
      }
      continue; // no foraging, fleeing, or moving while paired
    }

    const r = radius(c);
    const sense2 = g.sense * g.sense;
    const plantEff = Math.pow(1 - g.carn, 1.5); // strong hunters barely graze
    const grazeSize = clamp(1.5 - 0.55 * g.size, 0.15, 1); // big bodies graze algae clumsily
    const grazeEff = plantEff * grazeSize; // net algae efficiency: small herbivores win
    const detEff = 0.25 + 1.15 * g.carn; // hunters are rich scavengers of carrion; grazers barely touch it
    const carnEff = 0.2 + 0.9 * g.carn; // a little boost to a hunter's living (v6):
    // each kill nourishes more, WITHOUT changing who can catch whom (the size ratio
    // is unchanged), so hunters persist better but the middle tier isn't squeezed.
    const canHunt = g.carn > 0.35;
    // real allometry: a bigger body is slower to move and clumsier to turn
    const sizeMob = clamp(1.14 - 0.19 * g.size, 0.55, 1.05);
    const sizeAgil = clamp(1.18 - 0.24 * g.size, 0.45, 1);

    // --- perceive: best meal, nearest threat, a compatible mate ---
    let target = null, bestVal = 0, threat = null, threatD2 = Infinity;
    let mate = null, mateD2 = Infinity;
    const wantsMate = c.e > g.reproAt * 0.7; // nearing readiness -> seek a partner
    for (const f of w.food) {
      if (f.e <= 0 || !f.reach) continue; // stranded or in the drying fringe
      const dx = f.x - c.x, dy = f.y - c.y, d2 = dx * dx + dy * dy;
      if (d2 > sense2) continue;
      const val = (f.d ? detEff : grazeEff) * f.e / (Math.sqrt(d2) + 12);
      if (val > bestVal) { bestVal = val; target = f; }
    }
    for (const o of cs) {
      if (o === c || dead.has(o.id)) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d2 = dx * dx + dy * dy;
      if (d2 > sense2) continue;
      if (o.g.size > g.size * 1.28 && o.g.carn > 0.35 && d2 < threatD2) {
        threat = o; threatD2 = d2;
      }
      if (canHunt && g.size > o.g.size * 1.3) {
        const val = carnEff * o.e * 0.8 / (Math.sqrt(d2) + 18);
        if (val > bestVal) { bestVal = val; target = o; }
      }
      // assortative mate choice: like breeds with like, so the niches hold --
      // a partner of similar size and diet, healthy enough to chip in genes.
      if (wantsMate && d2 < mateD2 && o.e > 20 &&
          Math.abs(o.g.size - g.size) < 0.45 && Math.abs(o.g.carn - g.carn) < 0.3) {
        mate = o; mateD2 = d2;
      }
    }

    // --- steer ---
    let want;
    if (threat && threatD2 < sense2 * 0.5) {
      want = Math.atan2(c.y - threat.y, c.x - threat.x);
    } else if (target) {
      want = Math.atan2(target.y - c.y, target.x - c.x);
    } else {
      want = c.dir + gauss() * 0.25;
    }
    if (!inPool(c.x, c.y, 11)) want = Math.atan2(CY - c.y, CX - c.x);
    if (w.storm > 0) want += (rand() - 0.5) * 1.45; // buffeted by the churning water
    let dd = want - c.dir;
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    const agil = g.agility * sizeAgil;
    c.dir += clamp(dd, -agil, agil);

    const v = g.speed * 0.85 * sizeMob;
    c.x += Math.cos(c.dir) * v;
    c.y += Math.sin(c.dir) * v;
    if (w.storm > 0 && (w.t & 1)) { // the surge shoves everything around
      // every other tick, doubled -- same drift, half the random-number work
      c.x += (rand() - 0.5) * 3.9; c.y += (rand() - 0.5) * 3.9;
    }
    if (!inPool(c.x, c.y, 4)) { // hard clamp back inside the *current* waterline
      const rx = RX * TS - 4, ry = RY * TS - 4;
      const ddx = (c.x - CX) / rx, ddy = (c.y - CY) / ry;
      const q = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      c.x = CX + (c.x - CX) / q * 0.985;
      c.y = CY + (c.y - CY) / q * 0.985;
    }

    // --- filter-feeding: a bigger body is a bigger net for drifting plankton.
    // small grazers can't filter; that's what splits the two ways of living.
    // carnivores filter only weakly (0.3x) -- a lean-time buffer, not a living. ---
    const sizeFilter = clamp((g.size - 1.2) / 0.9, 0, 1);
    if (pgrid && sizeFilter > 0 && plantEff > 0.05) {
      const fr = r * 1.5, fr2 = fr * fr;
      const gain = CFG.planktonEnergy * plantEff * sizeFilter;
      const gx0 = Math.max(0, ((c.x - fr) / PCELL) | 0), gx1 = Math.min(PGW - 1, ((c.x + fr) / PCELL) | 0);
      const gy0 = Math.max(0, ((c.y - fr) / PCELL) | 0), gy1 = Math.min(PGH - 1, ((c.y + fr) / PCELL) | 0);
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const arr = pgrid[gy * PGW + gx];
        if (!arr) continue;
        for (const idx of arr) {
          const p = w.plankton[idx];
          if (p.eaten) continue;
          const dx = p.x - c.x, dy = p.y - c.y;
          if (dx * dx + dy * dy < fr2) {
            c.e = Math.min(CFG.energyCap, c.e + gain);
            p.eaten = true; c.ate++;
          }
        }
      }
    }

    // --- metabolism (dormancy slows it in the cold; storms cost extra) ---
    c.e -= (0.006 + 0.016 * Math.pow(g.size, 2.2) + 0.006 * g.size * v * v
         + 0.00003 * g.sense) * torpMet + (w.storm > 0 ? 0.02 : 0);
    c.age += torpAge;

    // --- eat ---
    if (target) {
      const dx = target.x - c.x, dy = target.y - c.y, d2 = dx * dx + dy * dy;
      if (target.g) { // prey
        const rr = r + radius(target);
        if (d2 < rr * rr && !dead.has(target.id)) {
          // the strike is no longer a sure thing: a small, agile creature can dart
          // clear at the last moment, so the tiny base is not simply mown down. Big,
          // clumsy prey rarely slip away. This keeps a living crowd of small ones.
          const tAgil = target.g.agility * clamp(1.18 - 0.24 * target.g.size, 0.45, 1);
          const escape = clamp(3.4 * tAgil, 0, 0.78);
          if (rand() < escape) {
            // darts away from the strike, buying distance
            const dd = Math.sqrt(d2) + 1e-6;
            target.x = clamp(target.x + (target.x - c.x) / dd * 14, CFG.rim, CFG.w - CFG.rim);
            target.y = clamp(target.y + (target.y - c.y) / dd * 14, CFG.rim, CFG.h - CFG.rim);
          } else {
            // lean energy transfer (nature's ~10% law): a kill feeds a predator far
            // less than the prey was worth, so the pool can afford only a few hunters.
            c.e = Math.min(CFG.energyCap, c.e + target.e * 0.8 * carnEff);
            dead.add(target.id); w.deaths++; w.kills = (w.kills || 0) + 1;
            dropDetritus(w, target, 1);
            c.ate++;
          }
        }
      } else {
        const rr = r + 4;
        if (d2 < rr * rr && target.e > 0) {
          c.e = Math.min(CFG.energyCap,
                         c.e + target.e * (target.d ? detEff : grazeEff));
          target.e = 0;
          c.ate++;
        }
      }
    }

    // --- reproduce: only in season -- pair up to mate, or clone if no partner ---
    // r/K by body size -- the whole pyramid, not one species. Small grazers are
    // r-strategists: many quick broods, so they form the abundant base. Giants are
    // K-strategists: long-lived but nearly barren, breeding once or twice a lifetime,
    // a narrow top. This is what keeps the base broad and the giants few. Winter
    // breeding stays OFF (bRate ~ 0 in the cold), so the system still thins to a
    // minimum -- and now it is the numerous SMALL that overwinter as resting eggs,
    // the way real copepods do, so survival no longer leans on the giants.
    // small breed fast, giants barely; predators are K-strategists too, so a
    // strong carnivore breeds slower still -- that keeps the hunter tier a minority.
    const fec = clamp(1.45 - 0.6 * g.size, 0.10, 1.2);
    if (c.e > g.reproAt && cs.length < CFG.creatureCap && rand() < bRate * fec) {
      if (mate && !dead.has(mate.id) && !(mate.matingT > 0)) {
        // both partners stop and pair up; the bearer (c) will carry the brood
        c.matingT = 60; c.mateGenome = { ...mate.g }; c.bearer = true;
        mate.matingT = 60; mate.bearer = false;
      } else {
        // no free partner in reach -> clone (a live bud, or a resting egg in the cold)
        const childE = c.e * g.invest;
        c.e -= childE + 6;
        const brood = mutate(g);
        if (!(rand() < eggProb)) {
          if (cs.length < CFG.creatureCap) {
            const px = c.x + gauss() * 8, py = c.y + gauss() * 8;
            const pp = inPool(px, py, 4) ? { x: px, y: py } : { x: c.x, y: c.y };
            const child = makeCreature(w, pp.x, pp.y, brood, c.gen + 1, childE);
            cs.push(child); w.births++; c.kids++;
            if (child.gen > w.maxGen) w.maxGen = child.gen;
          }
        } else if (w.eggs.length < CFG.eggCap) {
          w.eggs.push(brood); c.kids++;
        }
      }
    }

    // --- death ---
    if (c.e <= 0 || c.age > c.maxAge) {
      dead.add(c.id); w.deaths++;
      dropDetritus(w, c, 1 + Math.round(c.g.size));
      if (c.age > c.maxAge && c.age > 5200) {
        if (c.age > w.mood.oldestEver * 1.1) {
          log(w, nameFor(c) + ' dies an elder at ' + Math.round(c.age / 60)
               + 's, the oldest the pool has known.');
        }
        if (c.age > w.mood.oldestEver) w.mood.oldestEver = c.age;
      }
    }
  }

  if (dead.size) w.creatures = cs.filter(c => !dead.has(c.id));

  // --- the apex visitor: crops the giants, then returns to the deep ---
  updateApex(w);

  w.food = w.food.filter(f =>
    f.e > 0 && (!f.d || w.t - f.born < CFG.detritusTtl)
             && (!f.s || w.t - f.s < CFG.strandTtl));
  if (pgrid) w.plankton = w.plankton.filter(p => !p.eaten);

  // --- the tide brings newcomers (mostly at high water) ---
  const pop = w.creatures.length;
  if ((pop < 6 && rand() < 0.012) ||
      rand() < 0.00008 * (0.2 + 1.6 * tideLevel(w))) {
    const p = randInPool(0.9);
    const imm = makeCreature(w, p.x, p.y, immigrantGenome(w), w.maxGen, CFG.startEnergy);
    w.creatures.push(imm);
    w.immigrants++;
    if (w.t - w.mood.lastTide > 3600) {
      w.mood.lastTide = w.t;
      log(w, pop < 6
        ? 'The pool ran nearly empty. The tide brings newcomers.'
        : 'The tide carries in a stranger: ' + nameFor(imm) + '.');
    }
  }

  if (w.t % CFG.historyEvery === 0) {
    let alg = 0;
    for (const f of w.food) if (!f.d) alg++;
    w.history.push([w.creatures.length, alg]);
    if (w.history.length > CFG.historyKeep) w.history.shift();
  }
}

const Tidepool = {
  GENES, CFG, CX, CY, RX, RY,
  makeWorld, step, radius, lightPos, lightAt,
  randomGenome, makeCreature, randInPool, inPool, nameFor,
  tideScale, tideLevel, seasonFactor, seasonName, productivity, breedRate,
};

if (typeof module !== 'undefined') module.exports = Tidepool;
if (typeof window !== 'undefined') window.Tidepool = Tidepool;
