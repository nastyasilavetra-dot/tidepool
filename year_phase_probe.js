/* Notes 2 & 3: WHEN in the year do births peak, when does population peak, and
   how wide is the birthless "dead of winter"? Bin each year into 24 slices,
   average pop and count births per slice across several years, and print the
   season label each slice carries so we can see if the labels line up. */
const S = require('./sim.js');
function installSeed(seed){let st=(Math.imul(seed>>>0,2654435761)||1)>>>0;Math.random=()=>(st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296;}

const BINS = 24;
installSeed(Number(process.argv[2]||1));
const years = Number(process.argv[3]||2.5);
const w = S.makeWorld();
const P = S.CFG.seasonPeriod;
const popSum = new Array(BINS).fill(0), popN = new Array(BINS).fill(0),
      births = new Array(BINS).fill(0), season = new Array(BINS).fill('');
let prevB = w.births;
const ticks = Math.round(years * P);
for (let t = 1; t <= ticks; t++) {
  S.step(w);
  const ph = (w.t % P) / P, bi = Math.min(BINS-1, Math.floor(ph * BINS));
  popSum[bi] += w.creatures.length; popN[bi]++;
  births[bi] += (w.births - prevB); prevB = w.births;
  if (!season[bi]) season[bi] = S.seasonName(w);
}
// per-year births so the numbers are comparable to one year of watching
const yr = ticks / P;
let maxBirthBin = 0, maxPopBin = 0;
const meanPop = popSum.map((s,i)=> s/(popN[i]||1));
for (let i=0;i<BINS;i++){ if(births[i]>births[maxBirthBin]) maxBirthBin=i; if(meanPop[i]>meanPop[maxPopBin]) maxPopBin=i; }
console.log(`seed ${process.argv[2]||1} | ${years} yr | 24 slices/yr (each ~${(100/BINS).toFixed(1)}% of the year)`);
console.log('slice  phase   season   meanPop  births/yr  bar');
for (let i=0;i<BINS;i++){
  const b = Math.round(births[i]/yr);
  const bar = '#'.repeat(Math.round(b/8));
  const flag = (i===maxBirthBin?' <-BIRTH PEAK':'') + (i===maxPopBin?' <-POP PEAK':'') + (b<=1?'  (dead)':'');
  console.log(
    String(i).padStart(4),
    ((i/BINS).toFixed(3)),
    (season[i]||'?').padEnd(7),
    meanPop[i].toFixed(0).padStart(7),
    String(b).padStart(9), ' ', bar + flag);
}
// dead-winter width
let dead=0; for(const b of births) if(Math.round(b/yr)<=1) dead++;
console.log(`\nbirthless slices (~dead winter): ${dead}/24 = ${(100*dead/24).toFixed(0)}% of the year`);
console.log(`season label boundaries: winter [0.875-0.125) spring [0.125-0.375) summer [0.375-0.625) autumn [0.625-0.875)`);
