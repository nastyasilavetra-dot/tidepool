/* Regression checks for the simulation's headless/test-facing API. */
const assert = require('node:assert/strict');
const S = require('./sim.js');

const world = S.makeWorld();
assert.equal(
  world.creatures.length,
  45,
  'makeWorld() must found a populated pool for probes that omit seedPop',
);

console.log('regression checks passed');
