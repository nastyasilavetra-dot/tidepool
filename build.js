/* Inline sim.js into template.html → tidepool.html (the artifact file). */
const fs = require('fs');
const path = require('path');
const dir = __dirname;

const sim = fs.readFileSync(path.join(dir,'sim.js'),'utf8');
const tpl = fs.readFileSync(path.join(dir,'template.html'),'utf8');

if(!tpl.includes('/*==SIM==*/')){
  console.error('marker /*==SIM==*/ not found in template'); process.exit(1);
}
const out = tpl.replace('/*==SIM==*/', () => '\n'+sim+'\n');
fs.writeFileSync(path.join(dir,'tidepool.html'), out);
console.log('built tidepool.html —', (out.length/1024).toFixed(1),'KB');
