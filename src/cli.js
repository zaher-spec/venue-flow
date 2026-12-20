#!/usr/bin/env node
// node src/cli.js world [--seed 42] [--attendees 20000] [--json out.json]
// Prints a summary of a generated world: the demand each room would get if
// everyone followed their plan, against its capacity.
import fs from 'node:fs';
import { generateWorld } from './generate.js';

const [command = 'world', ...rest] = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
};

if (command !== 'world') {
  console.error(`Unknown command "${command}". Only "world" exists so far; "run" comes with the simulator.`);
  process.exit(1);
}

const seed = arg('seed', '42');
const attendees = Number(arg('attendees', 20000));
const t0 = performance.now();
const world = generateWorld(seed, { attendees });
const ms = Math.round(performance.now() - t0);

const demand = new Map();
for (const a of world.attendees) for (const id of a.plan) demand.set(id, (demand.get(id) || 0) + 1);
const capacity = new Map(world.venue.nodes.filter((n) => n.kind === 'room').map((n) => [n.id, n.capacity]));
let over = 0, worst = { ratio: 0 };
for (const s of world.sessions) {
  const ratio = (demand.get(s.id) || 0) / capacity.get(s.room);
  if (ratio > 1) over++;
  if (ratio > worst.ratio) worst = { ratio, session: s };
}

console.log(`seed ${world.seed}: ${world.venue.nodes.length} nodes, ${world.venue.edges.length} edges, ` +
  `${world.sessions.length} sessions, ${world.attendees.length} attendees (${ms} ms)`);
console.log(`${over} of ${world.sessions.length} sessions are planned over capacity`);
if (worst.session) {
  console.log(`worst: ${worst.session.id} in ${worst.session.room}, ${worst.ratio.toFixed(1)}x capacity`);
}
const out = arg('json');
if (out) { fs.writeFileSync(out, JSON.stringify(world)); console.log(`wrote ${out}`); }
