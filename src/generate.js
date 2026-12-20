// Builds a made-up conference from a seed: a venue graph, a session programme
// and attendees with interests and a planned agenda. No real people or places.
// The same seed and options always give the same world (see test/generate.test.js).
import { createRng } from './rng.js';

export const TOPICS = [
  'cloud', 'data', 'design', 'security-policy', 'mobile', 'retail', 'logistics',
  'energy', 'health-admin', 'education', 'finance-ops', 'media',
];

export const DEFAULTS = {
  attendees: 20000,
  sessions: 300,
  halls: 3,          // floors or wings; rooms hang off a hall's corridor
  roomsPerHall: 8,
  slotMinutes: 45,
  breakMinutes: 15,
  dayStart: 9 * 60,  // minutes after midnight, venue clock
};

export function generateWorld(seed, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const venue = buildVenue(createRng(seed).fork('venue'), opts);
  const sessions = buildProgramme(createRng(seed).fork('programme'), venue, opts);
  const attendees = buildAttendees(createRng(seed).fork('attendees'), sessions, opts);
  return { seed: String(seed), options: opts, venue, sessions, attendees };
}

// Nodes are rooms, corridor points, entrances and a lobby. Edges are walkable
// links with a walking time in seconds, both ways.
function buildVenue(rng, opts) {
  const nodes = [{ id: 'lobby', kind: 'lobby' }, { id: 'entrance-main', kind: 'entrance' }];
  const edges = [{ a: 'entrance-main', b: 'lobby', seconds: 40 }];
  for (let h = 0; h < opts.halls; h++) {
    const hub = `hall-${h}`;
    nodes.push({ id: hub, kind: 'corridor' });
    edges.push({ a: 'lobby', b: hub, seconds: rng.int(60, 180) });
    let prev = hub;
    for (let r = 0; r < opts.roomsPerHall; r++) {
      const corridor = `hall-${h}-c${r}`;
      const room = `room-${h}-${r}`;
      nodes.push({ id: corridor, kind: 'corridor' });
      nodes.push({ id: room, kind: 'room', capacity: rng.weighted([1, 2, 3, 6], [4, 4, 2, 1]) }); // relative size, scaled below
      edges.push({ a: prev, b: corridor, seconds: rng.int(15, 45) });
      edges.push({ a: corridor, b: room, seconds: rng.int(5, 15) });
      prev = corridor;
    }
  }
  // A side entrance and a few cross-links, so the graph is not a tree and routes can differ.
  nodes.push({ id: 'entrance-side', kind: 'entrance' });
  edges.push({ a: 'entrance-side', b: `hall-${opts.halls - 1}-c${opts.roomsPerHall - 1}`, seconds: 30 });
  for (let h = 0; h + 1 < opts.halls; h++) {
    const r = rng.int(1, opts.roomsPerHall - 1);
    edges.push({ a: `hall-${h}-c${r}`, b: `hall-${h + 1}-c${r}`, seconds: rng.int(45, 120) });
  }
  // Scale room sizes so one slot seats ~10% more than the ~85% of attendees who
  // go to a session: crowding then comes from popularity, not from a venue too small.
  const rooms = nodes.filter((n) => n.kind === 'room');
  const units = rooms.reduce((sum, n) => sum + n.capacity, 0);
  const seatsPerUnit = (opts.attendees * 0.85 * 1.1) / units;
  for (const n of rooms) n.capacity = Math.max(10, Math.round((n.capacity * seatsPerUnit) / 10) * 10);
  return { nodes, edges };
}

// Sessions fill rooms slot by slot; each has a main topic and a popularity
// weight, so some rooms will be wanted by far more people than they hold.
function buildProgramme(rng, venue, opts) {
  const rooms = venue.nodes.filter((n) => n.kind === 'room');
  const slots = Math.ceil(opts.sessions / rooms.length);
  const sessions = [];
  for (let s = 0; s < slots && sessions.length < opts.sessions; s++) {
    const start = opts.dayStart + s * (opts.slotMinutes + opts.breakMinutes);
    for (const room of rng.shuffle(rooms)) {
      if (sessions.length >= opts.sessions) break;
      sessions.push({
        id: `s${sessions.length}`,
        room: room.id,
        slot: s,
        start,
        end: start + opts.slotMinutes,
        topic: rng.pick(TOPICS),
        popularity: Math.round((0.2 + rng.next() ** 2 * 4) * 100) / 100,
      });
    }
  }
  return sessions;
}

// Each attendee likes 1-3 topics and plans one session per slot (or skips a
// slot), drawn by interest x popularity. The plan ignores room capacity on
// purpose: that is the crowding the steering engine has to fix.
function buildAttendees(rng, sessions, opts) {
  const bySlot = new Map();
  for (const s of sessions) {
    if (!bySlot.has(s.slot)) bySlot.set(s.slot, []);
    bySlot.get(s.slot).push(s);
  }
  const attendees = [];
  for (let i = 0; i < opts.attendees; i++) {
    const interests = rng.shuffle(TOPICS).slice(0, rng.int(1, 3));
    const plan = [];
    for (const list of bySlot.values()) {
      if (rng.chance(0.15)) continue; // networking, coffee, a call
      const weights = list.map((s) => s.popularity * (interests.includes(s.topic) ? 4 : 1));
      plan.push(rng.weighted(list, weights).id);
    }
    attendees.push({
      id: `a${i}`,
      entrance: rng.chance(0.8) ? 'entrance-main' : 'entrance-side',
      arrival: opts.dayStart - rng.int(0, 60),
      walkFactor: Math.round((0.8 + rng.next() * 0.6) * 100) / 100, // 1 = average pace
      interests,
      plan,
    });
  }
  return attendees;
}
