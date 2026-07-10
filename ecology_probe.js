/* Deterministic, read-only ecology measurements for the current tidepool rules. */

const SMALL_BELOW = 1.2;
const GIANT_AT_LEAST = 1.7;
const HUNTER_ABOVE = 0.55;
const SAMPLE_EVERY = 1000;

function classifyCreature(c) {
  if (c.g.size < SMALL_BELOW) return 'small';
  if (c.g.size < GIANT_AT_LEAST) return 'medium';
  return 'giant';
}

function installSeed(seed) {
  let state = (Math.imul(seed >>> 0, 2654435761) || 1) >>> 0;
  Math.random = function seededRandom() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function emptyTotals() {
  return { living: 0, small: 0, medium: 0, giant: 0, hunters: 0, eggs: 0 };
}

function addObservation(totals, world) {
  totals.living += world.creatures.length;
  totals.eggs += world.eggs.length;
  for (const c of world.creatures) {
    totals[classifyCreature(c)]++;
    if (c.g.carn > HUNTER_ABOVE) totals.hunters++;
  }
}

function rounded(value) {
  return Math.round(value * 1000) / 1000;
}

function averageTotals(totals, samples) {
  if (!samples) return null;
  const living = totals.living || 1;
  return {
    living: rounded(totals.living / samples),
    small: rounded(totals.small / samples),
    medium: rounded(totals.medium / samples),
    giant: rounded(totals.giant / samples),
    hunters: rounded(totals.hunters / samples),
    eggs: rounded(totals.eggs / samples),
    smallPct: rounded(100 * totals.small / living),
    mediumPct: rounded(100 * totals.medium / living),
    giantPct: rounded(100 * totals.giant / living),
    hunterPct: rounded(100 * totals.hunters / living),
  };
}

function runProbe(seed, years) {
  installSeed(seed);
  // The simulation keeps tide scale in module-level state. Load a fresh copy for
  // every run so one seed cannot leak its final tide into the next seed's world.
  const simPath = require.resolve('./sim.js');
  delete require.cache[simPath];
  const S = require(simPath);
  const world = S.makeWorld();
  const ticks = Math.round(years * S.CFG.seasonPeriod);
  const totals = emptyTotals();
  const seasonTotals = {};
  const seasonSamples = {};
  let samples = 0;
  let minLiving = Infinity;
  let maxLiving = 0;
  let minLivingPlusEggs = Infinity;
  let atCapSamples = 0;
  let nearEmptySamples = 0;
  let hunterPresentSamples = 0;

  function observe() {
    const season = S.seasonName(world);
    const living = world.creatures.length;
    if (!seasonTotals[season]) seasonTotals[season] = emptyTotals();
    addObservation(totals, world);
    addObservation(seasonTotals[season], world);
    seasonSamples[season] = (seasonSamples[season] || 0) + 1;
    samples++;
    minLiving = Math.min(minLiving, living);
    maxLiving = Math.max(maxLiving, living);
    minLivingPlusEggs = Math.min(minLivingPlusEggs, living + world.eggs.length);
    if (living >= S.CFG.creatureCap - 2) atCapSamples++;
    if (living < 8) nearEmptySamples++;
    if (world.creatures.some(c => c.g.carn > HUNTER_ABOVE)) hunterPresentSamples++;
  }

  observe();
  for (let tick = 1; tick <= ticks; tick++) {
    S.step(world);
    if (tick % SAMPLE_EVERY === 0 || tick === ticks) observe();
  }

  const seasons = {};
  for (const name of ['winter', 'spring', 'summer', 'autumn']) {
    seasons[name] = averageTotals(seasonTotals[name], seasonSamples[name] || 0);
  }

  return {
    seed,
    years,
    ticks,
    samples,
    thresholds: {
      smallBelow: SMALL_BELOW,
      giantAtLeast: GIANT_AT_LEAST,
      hunterCarnAbove: HUNTER_ABOVE,
    },
    average: averageTotals(totals, samples),
    seasons,
    range: { minLiving, maxLiving, minLivingPlusEggs },
    observationRates: {
      atCapPct: rounded(100 * atCapSamples / samples),
      nearEmptyPct: rounded(100 * nearEmptySamples / samples),
      hunterPresentPct: rounded(100 * hunterPresentSamples / samples),
    },
    totals: {
      births: world.births,
      deaths: world.deaths,
      immigrants: world.immigrants,
      generations: world.maxGen,
    },
  };
}

function renderHuman(report) {
  const a = report.average;
  const lines = [
    `seed ${report.seed} | ${report.years} pool-year(s) | ${report.samples} samples`,
    `average living ${a.living}: small ${a.smallPct}% | medium ${a.mediumPct}% | giants ${a.giantPct}% | hunters ${a.hunterPct}%`,
    `living range ${report.range.minLiving}-${report.range.maxLiving} | safest floor (living + eggs) ${report.range.minLivingPlusEggs}`,
    `hunters present in ${report.observationRates.hunterPresentPct}% of samples | at cap ${report.observationRates.atCapPct}% | near-empty ${report.observationRates.nearEmptyPct}%`,
    'season averages:',
  ];
  for (const name of ['winter', 'spring', 'summer', 'autumn']) {
    const s = report.seasons[name];
    lines.push(s
      ? `  ${name.padEnd(6)} living ${String(s.living).padStart(7)} | small ${String(s.smallPct).padStart(6)}% | medium ${String(s.mediumPct).padStart(6)}% | giants ${String(s.giantPct).padStart(6)}% | hunters ${String(s.hunterPct).padStart(6)}%`
      : `  ${name.padEnd(6)} no samples`);
  }
  return lines.join('\n');
}

if (require.main === module) {
  const seed = Number.parseInt(process.argv[2] || '1', 10);
  const years = Number(process.argv[3] || '2');
  if (!Number.isInteger(seed) || !Number.isFinite(years) || years < 0) {
    console.error('usage: node ecology_probe.js <integer-seed> [non-negative-years] [--json]');
    process.exit(2);
  }
  const report = runProbe(seed, years);
  if (process.argv.includes('--json')) console.log(JSON.stringify(report));
  else console.log(renderHuman(report));
}

module.exports = { classifyCreature, runProbe, renderHuman };
