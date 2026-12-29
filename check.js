// node check.js: every run must go from near zero to solved.
import assert from 'node:assert/strict';
import { World, CAP, POP } from './evolve.js';

const solvedAt = [];
for (let run = 0; run < 20; run++) {
  const w = new World();
  while (w.gen <= 60 && !(w.history.at(-1)?.best >= CAP)) {
    while (!w.over) w.step();
    w.evolve();
    assert.equal(w.flock.length, POP);
  }
  assert.ok(w.history.at(-1).best >= CAP, `run ${run} never solved it`);
  solvedAt.push(w.history.length);
}

const w = new World();
w.restart(2.5);
assert.ok(w.gap(5) < w.gap(0) && w.gap(500) === 76, 'race gaps must narrow, but stay flyable');
w.challenge();
while (!w.over) w.step();
assert.equal(w.player.alive, false, 'a player who never flaps must fall');

console.log('ok. solved in generation', solvedAt.sort((a, b) => a - b).join(', '));
