/* Where do the small eggs go? Track the full egg lifecycle across the year in 24
   season-slices: (a) eggs LAID by size-class, (b) bank COMPOSITION, (c) HATCHLINGS
   by size-class. Catch laid eggs (new objects in w.eggs) and hatchlings (new
   creature whose .g was an egg last tick) exactly. */
const S = require('./sim.js');
function installSeed(seed){let st=(Math.imul(seed>>>0,2654435761)||1)>>>0;Math.random=()=>(st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296;}
function cls(sz){return sz<1.2?0:sz<1.7?1:2;}
const BINS=24;
installSeed(Number(process.argv[2]||1));
const w=S.makeWorld();const P=S.CFG.seasonPeriod;
const laid=Array.from({length:BINS},()=>[0,0,0]);
const hatched=Array.from({length:BINS},()=>[0,0,0]);
const bank=Array.from({length:BINS},()=>[0,0,0]); const bankN=new Array(BINS).fill(0);
const seen=new Set(w.creatures.map(c=>c.id));
const ticks=Math.round(2.5*P);
for(let t=1;t<=ticks;t++){
  const before=new Set(w.eggs);
  const eggObjs=new Set(w.eggs);
  S.step(w);
  const ph=(w.t%P)/P, bi=Math.min(BINS-1,Math.floor(ph*BINS));
  // newly laid eggs
  for(const g of w.eggs) if(!before.has(g)) laid[bi][cls(g.size)]++;
  // hatchlings
  for(const c of w.creatures){ if(!seen.has(c.id)){ seen.add(c.id); if(eggObjs.has(c.g)) hatched[bi][cls(c.g.size)]++; } }
  // bank composition sample (every 60 ticks)
  if(w.t%60===0 && w.eggs.length){ for(const g of w.eggs) bank[bi][cls(g.size)]++; bankN[bi]++; }
}
function row(a){const n=(a[0]+a[1]+a[2])||1;return `s${String(Math.round(100*a[0]/n)).padStart(3)}% m${String(Math.round(100*a[1]/n)).padStart(3)}% g${String(Math.round(100*a[2]/n)).padStart(3)}%  (n=${a[0]+a[1]+a[2]})`;}
console.log(`seed ${process.argv[2]||1} | 2.5yr | per season-slice`);
console.log('slice phase season |  LAID by size          |  BANK by size          |  HATCHED by size');
for(let i=0;i<BINS;i++){
  const bk=bankN[i]?bank[i].map(x=>x/bankN[i]):[0,0,0];
  const sn=(()=>{const ph=i/BINS; if(ph<0.125||ph>=0.875)return'win';if(ph<0.375)return'spr';if(ph<0.625)return'sum';return'aut';})();
  console.log(String(i).padStart(4),(i/BINS).toFixed(2),sn,'|',row(laid[i]),'|',row(bk),'|',row(hatched[i]));
}
// totals
const tot=a=>a.reduce((s,r)=>[s[0]+r[0],s[1]+r[1],s[2]+r[2]],[0,0,0]);
console.log('\nTOTAL laid   :',row(tot(laid)));
console.log('TOTAL hatched:',row(tot(hatched)));
