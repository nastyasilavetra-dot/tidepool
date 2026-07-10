/* probe_ratchet.js -- measure the "big wins" ratchet over seasonal cycles.
   Usage: node probe_ratchet.js <seed> [years] [lever]
   lever: none | life | fecund | both  (applies an experimental counter-lever)
   Prints one row per year at the summer peak + that year's winter floor. */

// --- seed Math.random so runs are reproducible & differ by seed ---
let _s = (parseInt(process.argv[2] || '1', 10) * 2654435761) >>> 0;
Math.random = function () {
  _s = (Math.imul(_s, 1664525) + 1013904223) >>> 0;
  return _s / 4294967296;
};

const LEVER = process.argv[4] || 'none';
globalThis.TP_LEVER = {
  life: ['life', 'both', 'strongboth', 'apexboth'].includes(LEVER),
  fecund: ['fecund', 'both', 'strongboth', 'apexboth', 'apexfecund'].includes(LEVER),
  strong: LEVER === 'strongboth',
  apex: ['apex', 'apexboth', 'apexstrong', 'apexfecund'].includes(LEVER),
  apexStrong: LEVER === 'apexstrong',
};

const T = require('./sim.js');
const YEARS = parseInt(process.argv[3] || '6', 10);
const P = T.CFG.seasonPeriod;

const w = T.makeWorld();

// "big" = the un-eatable / plankton-filter class (size > 1.2)
const isBig = c => c.g.size > 1.2;
const rows = [];
let winterMin = 1e9, winterMinBig = 0;
let minLE = 1e9; // min(live + eggs) across the whole run -- the true extinction guard

const startYear = Math.floor(w.t / P);
const totalSteps = (startYear + YEARS) * P + Math.floor(P * 0.5) + 5 - w.t;

// whole-run time-averages (sampled every 500 ticks) -- far less noisy than the peak
let nSamp = 0, sMean = 0, sBig = 0, sSmall = 0, sHuntPresent = 0, sPop = 0;
const isSmall = c => c.g.size < 0.9;

let nextPeakYear = startYear;
for (let i = 0; i < totalSteps; i++) {
  T.step(w);
  const pop = w.creatures.length;
  if (pop < winterMin) { winterMin = pop; winterMinBig = w.creatures.filter(isBig).length; }
  const le = pop + w.eggs.length;
  if (le < minLE) minLE = le;

  if (w.t % 500 === 0 && pop > 0) {
    nSamp++;
    sPop += pop;
    sMean += w.creatures.reduce((a, c) => a + c.g.size, 0) / pop;
    sBig += w.creatures.filter(isBig).length / pop;
    sSmall += w.creatures.filter(isSmall).length / pop;
    if (w.creatures.some(c => c.g.carn > 0.55)) sHuntPresent++;
  }

  const phase = (w.t % P) / P;
  const yr = Math.floor(w.t / P);
  // sample at the summer peak (phase ~0.5) once per year
  if (yr === nextPeakYear && phase >= 0.5 && phase < 0.5 + (1 / P) * 2) {
    const cs = w.creatures;
    const big = cs.filter(isBig).length;
    const meanSize = cs.reduce((a, c) => a + c.g.size, 0) / (cs.length || 1);
    const hunters = cs.filter(c => c.g.carn > 0.55).length;
    rows.push({
      yr: yr - startYear,
      pop: cs.length,
      bigShare: cs.length ? big / cs.length : 0,
      meanSize,
      hunters,
      eggs: w.eggs.length,
      winterMin: winterMin === 1e9 ? cs.length : winterMin,
      winterMinBig,
    });
    winterMin = 1e9; winterMinBig = 0;
    nextPeakYear++;
  }
}

console.log(`seed=${process.argv[2]} lever=${LEVER}`);
console.log(
  `TIME-AVG  meanSz=${(sMean / nSamp).toFixed(2)}  big%=${(sBig / nSamp * 100).toFixed(0)}` +
  `  small%=${(sSmall / nSamp * 100).toFixed(0)}  hunterPresent=${(sHuntPresent / nSamp * 100).toFixed(0)}%` +
  `  pop=${(sPop / nSamp).toFixed(0)}  MIN(live+eggs)=${minLE}`
);
console.log('yr  pop  big%  meanSz  hunt  eggs  wMin(big)');
for (const r of rows) {
  console.log(
    String(r.yr).padStart(2),
    String(r.pop).padStart(4),
    (r.bigShare * 100).toFixed(0).padStart(4),
    r.meanSize.toFixed(2).padStart(6),
    String(r.hunters).padStart(4),
    String(r.eggs).padStart(4),
    String(r.winterMin).padStart(4) + '(' + r.winterMinBig + ')'
  );
}
