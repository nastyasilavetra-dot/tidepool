/* Verify note-1 fix: what sizes actually HATCH in spring now? A hatchling's genome
   IS the egg object (makeCreature reuses it), so we can catch each hatch exactly:
   snapshot the egg set before a step, then any new creature whose .g was in that
   set is a hatchling. Compare hatchling sizes to the winter egg-bank composition --
   with random hatching they should match (small no longer buried). */
const S = require('./sim.js');
function installSeed(seed){let st=(Math.imul(seed>>>0,2654435761)||1)>>>0;Math.random=()=>(st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296;}
function cls(sz){return sz<1.2?'s':sz<1.7?'m':'g';}
function pct(b){const n=(b.s+b.m+b.g)||1;return `small ${(100*b.s/n).toFixed(0)}% med ${(100*b.m/n).toFixed(0)}% giant ${(100*b.g/n).toFixed(0)}% (n=${b.s+b.m+b.g})`;}

installSeed(Number(process.argv[2]||1));
const w=S.makeWorld();const P=S.CFG.seasonPeriod;
const seen=new Set(w.creatures.map(c=>c.id));
const hatch={s:0,m:0,g:0};          // sizes of creatures hatched from eggs
let bankSum={s:0,m:0,g:0}, bankSnaps=0;
const ticks=Math.round(2.4*P);
for(let t=1;t<=ticks;t++){
  const eggSet=new Set(w.eggs);
  S.step(w);
  for(const c of w.creatures){
    if(!seen.has(c.id)){
      seen.add(c.id);
      if(eggSet.has(c.g)) hatch[cls(c.g.size)]++;  // it came from an egg -> hatchling
    }
  }
  // sample bank composition at deep winter
  const ph=(w.t%P)/P;
  if((ph<0.05||ph>0.95)&&w.eggs.length>40&&w.t%300===0){
    for(const g of w.eggs) bankSum[cls(g.size)]++;
    bankSnaps++;
  }
}
console.log(`seed ${process.argv[2]||1} | 2.4 yr`);
console.log(`HATCHLINGS from eggs : ${pct(hatch)}`);
console.log(`winter egg BANK      : ${pct(bankSum)}`);
console.log(`(if these match, small eggs are hatching fairly; before, hatchlings skewed large)`);
