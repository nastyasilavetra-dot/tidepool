/* Balance harness: run the pool headless for a long stretch and report.
   Healthy pool: population oscillates without permanent collapse or pinning
   at the cap, gene means drift (evolution is happening), no NaN anywhere. */

const S = require('./sim.js');

const TICKS = Number(process.argv[2] || 90000); // 90k ticks = 25 sim-minutes
const w = S.makeWorld(45);

function mean(arr, f) {
  if (!arr.length) return 0;
  let s = 0;
  for (const x of arr) s += f(x);
  return s / arr.length;
}

let minPop = Infinity, maxPop = 0, capTicks = 0, lowTicks = 0;

console.log('tick    pop  algae  detr | speed sense size  carn | maxGen births deaths imm');
for (let t = 0; t <= TICKS; t++) {
  S.step(w);
  const pop = w.creatures.length;
  if (pop < minPop) minPop = pop;
  if (pop > maxPop) maxPop = pop;
  if (pop >= S.CFG.creatureCap - 2) capTicks++;
  if (pop < 8) lowTicks++;

  if (t % 5000 === 0) {
    let alg = 0, det = 0;
    for (const f of w.food) f.d ? det++ : alg++;
    const cs = w.creatures;
    console.log(
      String(t).padStart(6),
      String(pop).padStart(5),
      String(alg).padStart(6),
      String(det).padStart(5), '|',
      mean(cs, c => c.g.speed).toFixed(2).padStart(5),
      mean(cs, c => c.g.sense).toFixed(0).padStart(5),
      mean(cs, c => c.g.size).toFixed(2).padStart(4),
      mean(cs, c => c.g.carn).toFixed(2).padStart(5), '|',
      String(w.maxGen).padStart(6),
      String(w.births).padStart(6),
      String(w.deaths).padStart(6),
      String(w.immigrants).padStart(3),
    );
    for (const c of cs) {
      if (!isFinite(c.x) || !isFinite(c.e)) {
        console.error('NaN/Inf creature!', c);
        process.exit(1);
      }
    }
  }
}

console.log('\n--- field journal ---');
for (const [t, msg] of w.journal) {
  console.log(String(t).padStart(6) + '  ' + msg);
}

console.log('\npop range:', minPop, '-', maxPop,
  '| ticks at cap:', capTicks, `(${(100 * capTicks / TICKS).toFixed(1)}%)`,
  '| ticks under 8:', lowTicks, `(${(100 * lowTicks / TICKS).toFixed(1)}%)`);
console.log('verdict:',
  maxPop < 15 ? 'DEAD POOL — food too scarce or metabolism too high'
  : capTicks > TICKS * 0.5 ? 'OVERFLOWING — too easy, no selection pressure'
  : lowTicks > TICKS * 0.3 ? 'FLICKERING — repeated near-extinctions'
  : 'ALIVE');
