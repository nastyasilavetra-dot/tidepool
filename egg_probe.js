const S = require('./sim.js');
function installSeed(seed){let st=(Math.imul(seed>>>0,2654435761)||1)>>>0;Math.random=()=>(st=(Math.imul(st,1664525)+1013904223)>>>0)/4294967296;}
function hist(list){const b={s:0,m:0,g:0};for(const g of list){if(g.size<1.2)b.s++;else if(g.size<1.7)b.m++;else b.g++;}const n=list.length||1;return `small ${(100*b.s/n).toFixed(0)}% med ${(100*b.m/n).toFixed(0)}% giant ${(100*b.g/n).toFixed(0)}%`;}
function mean(list){return list.length?(list.reduce((s,g)=>s+g.size,0)/list.length).toFixed(2):'-';}
installSeed(Number(process.argv[2]||1));
const w=S.makeWorld();const P=S.CFG.seasonPeriod;
let curWinter=-1,peakEggs=0,peakSnap=null;
for(let t=1;t<=2.4*P;t++){
  S.step(w);
  const ph=(w.t%P)/P, winterIdx=Math.floor((w.t+P/2)/P); // winter centered at ph~0
  const isCold = ph<0.15||ph>0.85;
  if(isCold){
    if(w.eggs.length>peakEggs){peakEggs=w.eggs.length;peakSnap=w.eggs.slice();}
  } else if(peakSnap && peakEggs>20){
    // just left winter -> report the peak we saw
    const bank=peakSnap;
    console.log(`winter ~${(w.t/P).toFixed(1)}yr | peak eggs ${bank.length}`);
    console.log(`  whole bank          : ${hist(bank)}  mean ${mean(bank)}`);
    console.log(`  TOP 40 (hatch first): ${hist(bank.slice(-40))}  mean ${mean(bank.slice(-40))}`);
    console.log(`  FRONT 40 (buried)   : ${hist(bank.slice(0,40))}  mean ${mean(bank.slice(0,40))}`);
    console.log('');
    peakEggs=0;peakSnap=null;
  }
}
