/* Time-resolved DIVERSITY probe (@nastyasilavetra-dot's concern #2).
   Averages hide absence: an 8.7% giant average is compatible with giants being
   GONE for minutes at a stretch. This samples EVERY tick and measures, per class,
   the length of each continuous-absence run, converted to real seconds.
   Browser runs 60 ticks / real second (TICK_MS=1000/60, tpf=1), so:
       1 real second = 60 ticks | 1 real minute = 3600 ticks.
   @nastyasilavetra-dot's worry: a class absent > 1 real minute (>=3600 ticks) at a time.

   Classes match ecology_probe.js: small<1.2, medium[1.2,1.7), giant>=1.7,
   hunter carn>0.55 (overlaps size classes -- a hunter is also small/med/giant). */

const TPS = 60;                 // ticks per real second in the browser
const MINUTE = 60 * TPS;        // 3600 ticks
const SMALL_BELOW = 1.2, GIANT_AT_LEAST = 1.7, HUNTER_ABOVE = 0.55;

function installSeed(seed) {
  let state = (Math.imul(seed >>> 0, 2654435761) || 1) >>> 0;
  Math.random = function () {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// buckets for absence-run lengths, in real seconds
const EDGES = [1, 5, 15, 30, 60, 120, Infinity]; // <1s,1-5,5-15,15-30,30-60,60-120,>120
const LABELS = ['<1s', '1-5s', '5-15s', '15-30s', '30-60s', '1-2min', '>2min'];

function newTrack() {
  return {
    present: 0, absent: 0,      // total ticks
    run: 0,                     // current absence-run length (ticks)
    maxRun: 0,                  // longest absence (ticks)
    runs: 0,                    // count of completed absence runs
    longRuns: 0,                // absence runs >= 1 real minute
    hist: new Array(LABELS.length).fill(0), // absence runs by bucket
  };
}
function endRun(tr) {
  if (tr.run <= 0) return;
  tr.runs++;
  const secs = tr.run / TPS;
  if (tr.run >= MINUTE) tr.longRuns++;
  let b = 0; while (secs >= EDGES[b]) b++;
  tr.hist[b]++;
  if (tr.run > tr.maxRun) tr.maxRun = tr.run;
  tr.run = 0;
}
function observe(tr, isPresent) {
  if (isPresent) { tr.present++; endRun(tr); }
  else { tr.absent++; tr.run++; }
}

function runProbe(seed, years) {
  installSeed(seed);
  const simPath = require.resolve('./sim.js');
  delete require.cache[simPath];
  const S = require(simPath);
  const world = S.makeWorld();
  const ticks = Math.round(years * S.CFG.seasonPeriod);

  const tracks = { small: newTrack(), medium: newTrack(), giant: newTrack(), hunter: newTrack() };
  // composite worries:
  const apexTier = newTrack();     // absence of (any giant OR any hunter) -- "no top at all"
  const classCount = [0, 0, 0, 0, 0]; // how many of {small,med,giant} present at once (0..3)... hunter tracked apart
  let monoTicks = 0;               // exactly ONE size-class present
  let totalTicks = 0;

  function sample() {
    let s = 0, m = 0, g = 0, h = 0;
    for (const c of world.creatures) {
      const sz = c.g.size;
      if (sz < SMALL_BELOW) s++; else if (sz < GIANT_AT_LEAST) m++; else g++;
      if (c.g.carn > HUNTER_ABOVE) h++;
    }
    observe(tracks.small, s > 0);
    observe(tracks.medium, m > 0);
    observe(tracks.giant, g > 0);
    observe(tracks.hunter, h > 0);
    observe(apexTier, (g > 0 || h > 0));
    const nClasses = (s > 0 ? 1 : 0) + (m > 0 ? 1 : 0) + (g > 0 ? 1 : 0);
    classCount[nClasses]++;
    if (nClasses === 1) monoTicks++;
    totalTicks++;
  }

  sample();
  for (let t = 1; t <= ticks; t++) { S.step(world); sample(); }
  // flush any open runs
  for (const k in tracks) endRun(tracks[k]);
  endRun(apexTier);

  return { seed, years, ticks: totalTicks, tracks, apexTier, classCount, monoTicks };
}

function fmtPct(x, tot) { return (100 * x / tot).toFixed(1) + '%'; }
function fmtSecs(ticks) {
  const s = ticks / TPS;
  return s >= 60 ? (s / 60).toFixed(1) + 'min' : s.toFixed(1) + 's';
}

function render(r) {
  const T = r.ticks;
  const L = [];
  L.push(`seed ${r.seed} | ${r.years} pool-year(s) | ${r.ticks} ticks (every-tick sampling)`);
  L.push(`real-time scale: 60 ticks/sec, so full run = ${(r.ticks / TPS / 60).toFixed(0)} real-minutes of watching`);
  L.push('');
  L.push('class    %present  %absent  longest-absence  #absences  #absences>1min');
  for (const [name, tr] of [['small', r.tracks.small], ['medium', r.tracks.medium],
                            ['giant', r.tracks.giant], ['hunter', r.tracks.hunter],
                            ['top(g|h)', r.apexTier]]) {
    L.push(
      name.padEnd(9) +
      fmtPct(tr.present, T).padStart(8) +
      fmtPct(tr.absent, T).padStart(9) +
      fmtSecs(tr.maxRun).padStart(17) +
      String(tr.runs).padStart(11) +
      String(tr.longRuns).padStart(15));
  }
  L.push('');
  L.push('absence-run length distribution (how the gaps are spread):');
  L.push('class     ' + LABELS.map(x => x.padStart(8)).join(''));
  for (const [name, tr] of [['small', r.tracks.small], ['medium', r.tracks.medium],
                            ['giant', r.tracks.giant], ['hunter', r.tracks.hunter],
                            ['top(g|h)', r.apexTier]]) {
    L.push(name.padEnd(10) + tr.hist.map(x => String(x).padStart(8)).join(''));
  }
  L.push('');
  L.push('simultaneous size-class richness (fraction of watched time):');
  const cc = r.classCount;
  L.push(`  0 classes (empty): ${fmtPct(cc[0], T)} | 1 (monoculture): ${fmtPct(cc[1], T)} | 2: ${fmtPct(cc[2], T)} | 3 (full): ${fmtPct(cc[3], T)}`);
  L.push(`  => monoculture (only one size-class present): ${fmtPct(r.monoTicks, T)} of the time`);
  return L.join('\n');
}

if (require.main === module) {
  const seed = Number.parseInt(process.argv[2] || '1', 10);
  const years = Number(process.argv[3] || '2');
  console.log(render(runProbe(seed, years)));
}

module.exports = { runProbe, render };
