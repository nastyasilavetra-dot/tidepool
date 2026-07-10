/* Tests for the deterministic ecology measuring instrument. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { classifyCreature, runProbe } = require('./ecology_probe.js');

assert.equal(classifyCreature({ g: { size: 0.8 } }), 'small');
assert.equal(classifyCreature({ g: { size: 1.2 } }), 'medium');
assert.equal(classifyCreature({ g: { size: 1.69 } }), 'medium');
assert.equal(classifyCreature({ g: { size: 1.7 } }), 'giant');

const raw = execFileSync(process.execPath, ['ecology_probe.js', '7', '0', '--json'], {
  cwd: __dirname,
  encoding: 'utf8',
});
const report = JSON.parse(raw);
assert.equal(report.seed, 7);
assert.equal(report.years, 0);
assert.equal(report.samples, 1);
assert.equal(report.average.living, 45);
assert.equal(
  report.average.small + report.average.medium + report.average.giant,
  report.average.living,
);
assert.equal(report.range.minLivingPlusEggs, 45);
assert.equal(report.observationRates.atCapPct, 0);
assert.equal(report.observationRates.nearEmptyPct, 0);
assert.equal(typeof report.observationRates.hunterPresentPct, 'number');

const deterministicA = runProbe(11, 0.01);
const deterministicB = runProbe(11, 0.01);
assert.deepEqual(
  deterministicB,
  deterministicA,
  'the same seed and duration must produce the same report in one process',
);

console.log('ecology probe checks passed');
