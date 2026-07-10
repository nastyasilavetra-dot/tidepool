/* Does the plankton create a real second niche? Track the size distribution:
   if small grazers (size<1.3) and large filter-feeders (size>1.7) coexist over
   time, the pool is partitioning into two ways of living. Also report plankton
   standing stock and season, since plankton blooms in winter. */
const S = require('./sim.js');

const w = S.makeWorld(45);
console.log('  time   pop   small  mid  large  | meanSize  plankton  algae  season');
for (let k = 0; k <= 24; k++) {
  if (k) for (let t = 0; t < 9000; t++) S.step(w);
  let small=0, mid=0, large=0, sz=0;
  for (const c of w.creatures) {
    sz += c.g.size;
    if (c.g.size < 1.3) small++; else if (c.g.size > 1.7) large++; else mid++;
  }
  let alg=0; for (const f of w.food) if (!f.d && !f.s) alg++;
  const n = w.creatures.length||1;
  console.log(
    ((k*9000)/3600).toFixed(1).padStart(6)+'m',
    String(w.creatures.length).padStart(5),
    String(small).padStart(6), String(mid).padStart(4), String(large).padStart(6), ' |',
    (sz/n).toFixed(2).padStart(8),
    String(w.plankton.length).padStart(9),
    String(alg).padStart(6),
    '  '+S.seasonName(w));
}
