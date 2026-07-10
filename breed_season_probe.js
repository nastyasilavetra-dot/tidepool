/* The extinction test. With breeding gated by season + winter dormancy, does
   the pool survive winter across several years, showing a spring/summer boom and
   a winter lull WITHOUT crashing to zero? Report pop by season + the worst dip. */
const S = require('./sim.js');
const P = S.CFG.seasonPeriod;

for (let seed = 1; seed <= 3; seed++) {
  const w = S.makeWorld(45);
  const bins = { winter: [], spring: [], summer: [], autumn: [] };
  let minPop = Infinity, minSeason = '';
  let matingSeen = 0;
  for (let t = 0; t < P * 3; t++) {
    S.step(w);
    if (w.creatures.length < minPop) { minPop = w.creatures.length; minSeason = S.seasonName(w); }
    if (w.t % 1500 === 0) bins[S.seasonName(w)].push(w.creatures.length);
    if (w.t % 500 === 0) for (const c of w.creatures) if (c.matingT > 0) { matingSeen++; break; }
  }
  const avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
  console.log(`seed ${seed}:  winter ${String(avg(bins.winter)).padStart(3)}` +
    `  spring ${String(avg(bins.spring)).padStart(3)}` +
    `  summer ${String(avg(bins.summer)).padStart(3)}` +
    `  autumn ${String(avg(bins.autumn)).padStart(3)}` +
    `  | min ${minPop} (${minSeason})  ${minPop < 6 ? '<-- DANGER' : 'ok'}`);
}
