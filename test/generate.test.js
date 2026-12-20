import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/rng.js';
import { generateWorld } from '../src/generate.js';

test('the same seed gives the same numbers, a different seed does not', () => {
  const a = createRng(7), b = createRng(7), c = createRng(8);
  const draw = (r) => Array.from({ length: 5 }, () => r.next());
  const da = draw(a);
  assert.deepEqual(da, draw(b));
  assert.notDeepEqual(da, draw(c));
});

test('a forked stream does not move its parent', () => {
  const a = createRng('x'), b = createRng('x');
  a.fork('other').next();
  assert.equal(a.next(), b.next());
});

test('the same seed gives the same world', () => {
  const one = generateWorld('demo', { attendees: 500 });
  const two = generateWorld('demo', { attendees: 500 });
  assert.equal(JSON.stringify(one), JSON.stringify(two));
  assert.notEqual(JSON.stringify(one), JSON.stringify(generateWorld('other', { attendees: 500 })));
});

test('the world is well formed', () => {
  const w = generateWorld(1, { attendees: 300 });
  const ids = new Set(w.venue.nodes.map((n) => n.id));
  for (const e of w.venue.edges) {
    assert.ok(ids.has(e.a) && ids.has(e.b), `edge ${e.a}-${e.b} points at a missing node`);
    assert.ok(e.seconds > 0);
  }
  assert.equal(w.sessions.length, 300);
  const sessionIds = new Set(w.sessions.map((s) => s.id));
  for (const s of w.sessions) assert.ok(ids.has(s.room));
  for (const a of w.attendees) {
    for (const id of a.plan) assert.ok(sessionIds.has(id));
    const slots = a.plan.map((id) => w.sessions.find((s) => s.id === id).slot);
    assert.equal(new Set(slots).size, slots.length, 'one session per slot at most');
  }
});

test('the default world is the size the project targets', () => {
  const w = generateWorld(42);
  assert.equal(w.attendees.length, 20000);
  assert.equal(w.sessions.length, 300);
});
