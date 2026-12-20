"""Replay check: run the Node generator as a separate process twice with the
same seed and confirm the output is byte for byte identical, and that another
seed gives a different world.

The kill and stress tests for the claim ledger will live in this folder. They
drive the engine from outside the process, the same way this script does, so a
killed process cannot mark its own homework.

Standard library only.
    python stress/replay_check.py [--seed 42] [--attendees 5000]
"""
import argparse
import hashlib
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def world_hash(seed: str, attendees: int, out: Path) -> str:
    subprocess.run(
        ["node", str(ROOT / "src" / "cli.js"), "world",
         "--seed", seed, "--attendees", str(attendees), "--json", str(out)],
        check=True, capture_output=True, text=True,
    )
    return hashlib.sha256(out.read_bytes()).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--seed", default="42")
    ap.add_argument("--attendees", type=int, default=5000)
    args = ap.parse_args()

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        first = world_hash(args.seed, args.attendees, tmp / "a.json")
        second = world_hash(args.seed, args.attendees, tmp / "b.json")
        other = world_hash(args.seed + "-other", args.attendees, tmp / "c.json")

    ok = True
    if first != second:
        print(f"FAIL seed {args.seed}: two runs differ ({first[:12]} vs {second[:12]})")
        ok = False
    else:
        print(f"ok   seed {args.seed}: two runs identical ({first[:12]})")
    if other == first:
        print("FAIL a different seed gave the same world")
        ok = False
    else:
        print("ok   a different seed gives a different world")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
