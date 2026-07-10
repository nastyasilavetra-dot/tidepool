/* Why do large creatures stay green while small ones vary in colour?
   Measure hue diversity (1 - mean-resultant-length, 0=monochrome..1=rainbow)
   separately for small and large, and track turnover: large creatures live
   longer (maxAge grows with size), so their lineages drift slower. Also count
   how many of each size class exist and their mean age. */
const S = require('./sim.js');

function hueDiv(list) {
  if (list.length < 2) return 0;
  let x = 0, y = 0;
  for (const c of list) { const a = c.g.hue * Math.PI / 180; x += Math.cos(a); y += Math.sin(a); }
  return 1 - Math.sqrt(x*x + y*y) / list.length;
}

const w = S.makeWorld(45);
console.log('  time |  small(n  age  hueDiv) |  large(n  age  hueDiv)');
for (let k = 0; k <= 22; k++) {
  if (k) for (let t = 0; t < 9000; t++) S.step(w);
  const small = [], large = [];
  for (const c of w.creatures) {
    if (c.g.size < 1.3) small.push(c); else if (c.g.size > 1.7) large.push(c);
  }
  const age = l => l.length ? Math.round(l.reduce((s,c)=>s+c.age,0)/l.length/60) : 0;
  console.log(
    ((k*9000)/3600).toFixed(1).padStart(6)+'m |',
    String(small.length).padStart(4), String(age(small)).padStart(4)+'s',
    hueDiv(small).toFixed(3).padStart(7), '  |',
    String(large.length).padStart(4), String(age(large)).padStart(4)+'s',
    hueDiv(large).toFixed(3).padStart(7));
}
