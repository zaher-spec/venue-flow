# venue-flow

A seeded crowd simulator for a made-up conference, plus a rule-based engine that
steers people away from full rooms. It also lays out timed treasure-hunt routes
and hands out "first N finishers" prizes through a claim ledger that survives
crashes.

Everything is plain rule-based code. There is no machine learning, and all
people and places are made up from a seed.

## Why

At a big conference everyone wants the same three talks. Those rooms overflow,
rooms next door sit half empty, and the corridors jam at every changeover. A
steering engine can offer some people a different talk on the same topic, or a
different route, but only if it can be tested. This project makes it testable:

- **Replayable.** The same seed always gives the same world and the same run.
- **Measured.** Steering is judged against a random holdout group that gets no
  steering.
- **Fair.** A prize for the first N finishers is never awarded twice, even when
  the process is killed mid-claim or thousands of claims arrive at once.

## What exists now

| File | What it does |
|---|---|
| `src/rng.js` | Seeded random numbers (mulberry32). Includes `fork()`, so that one part's draws never shift another's. |
| `src/generate.js` | Builds a world from a seed: a venue graph with walking times and room sizes, 300 sessions, and 20,000 attendees with interests and a planned agenda. |
| `src/cli.js` | `npm run world -- --seed 42` prints a summary of the world and of the crowding its plans would cause. |
| `test/` | Checks that the same seed gives the same world and that every world is well formed. |
| `stress/replay_check.py` | Runs the generator as a separate process twice with the same seed and compares the output byte for byte. |

```
$ npm run world -- --seed 42
seed 42: 54 nodes, 55 edges, 300 sessions, 20000 attendees
136 of 300 sessions are planned over capacity
worst: s296 in room-0-1, 9.5x capacity
```

Each slot has about 10% more seats overall than the people attending it, so the
crowding comes from popularity, not from a venue that is too small. That is the
gap steering has to close.

## Stack

- **JavaScript (Node 20+)** for the simulator, the steering engine, the hunt
  planner and the claim ledger. No dependencies.
- **The claim ledger is our own append-only log**, with `fsync` and crash
  recovery. No database does that work for us.
- **Python 3 (standard library only)** for the kill and stress tests in
  `stress/`. They drive the engine as a separate process, so a killed process
  cannot report its own result.
- **Everything runs locally on made-up data**, with no internet and no GPU.

## What success looks like

1. A given seed and set of options always gives the same event log, byte for
   byte.
2. Steered attendees see less room overflow and fewer turned away at the door
   than the holdout group, on the same world.
3. In a stress test with random kills and concurrent claims, every prize is
   awarded exactly once.

## Milestones

Each milestone is several sessions of work, and each ends with tests.

1. **Venue graph and simulator core.** Shortest walking routes, then a fixed-tick
   simulation: people walk the graph and enter rooms until they are full. The
   rest are turned away and choose again. A tick budget keeps 20,000 people
   fast. Output is an event log plus overflow, turn-away and corridor-load
   metrics.
2. **Steering rules and holdout measurement.** Rules that offer a swap to a
   session on the same topic, or a different route, with caps on how often one
   person is nudged. Includes a seeded holdout group and a report that compares
   steered and holdout results.
3. **Hunt route planner.** Builds personal routes through checkpoints that open
   only at set times, fits them around each person's sessions, and keeps hunt
   routes away from the crowded corridors.
4. **Claim ledger.** An append-only claim log for "first N finishers" prizes,
   with crash recovery that replays the log. A stress test kills the process at
   random points and runs claims concurrently, then checks that each prize was
   awarded exactly once.

## Run it

Needs Node 20 or newer and Python 3. There are no dependencies.

```
npm test
npm run world -- --seed 7 --attendees 5000
npm run world -- --seed 7 --json world.json   # writes the full world as JSON
python stress/replay_check.py --seed 7        # two separate runs, byte for byte
```
