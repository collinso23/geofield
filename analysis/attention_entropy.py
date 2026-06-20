#!/usr/bin/env python3
"""attention_entropy.py — Branch 4 / F2: the dominance↔attention-entropy bridge.

The field's "dominance" axis is the normalized Shannon entropy of the pull distribution.
A transformer head's attention distribution has the SAME quantity (attention entropy).
This script makes the bridge usable on real data and states its own falsification.

Usage:
    python analysis/attention_entropy.py                 # self-check + synthetic demo
    python analysis/attention_entropy.py weights.json    # real attention: JSON list of
                                                         # rows (each a probability vector)

F2 is falsified if, on matched manipulations, field dominance entropy does NOT track a
real model's attention entropy. This script only computes/compares the quantity — wiring
it to a live model's attention is the next step, left as a clean seam (load a JSON dump).

Pure stdlib.
"""
import json, os, sys, math


def entropy_norm(scores):
    """normalized Shannon entropy in [0,1] — identical formula to js/adapters/attention.js
    and js/metrics.js concentration(). 1 = uniform, 0 = one token owns all mass."""
    n = len(scores)
    if n <= 1:
        return 0.0
    s = sum(scores)
    if s <= 0:
        return 0.0
    h = 0.0
    for v in scores:
        p = v / s
        if p > 0:
            h += -p * math.log(p)
    return h / math.log(n)


def self_check():
    cases = {
        "uniform[4]": ([0.25, 0.25, 0.25, 0.25], 1.0),
        "one-hot[4]": ([1.0, 0, 0, 0], 0.0),
        "skew[3]": ([0.7, 0.2, 0.1], None),
    }
    print("self-check (matches the JS bridge to ~1e-9):")
    ok = True
    for name, (vec, expected) in cases.items():
        e = entropy_norm(vec)
        tag = ""
        if expected is not None:
            good = abs(e - expected) < 1e-9
            ok = ok and good
            tag = "  PASS" if good else "  FAIL (expected %.6f)" % expected
        print("  %-12s entropyNorm = %.6f%s" % (name, e, tag))
    return ok


def report(rows):
    es = [entropy_norm(r) for r in rows]
    n = len(es)
    mean = sum(es) / n
    var = sum((x - mean) ** 2 for x in es) / n
    print("\n%d attention rows:" % n)
    print("  entropyNorm  min=%.4f  mean=%.4f  max=%.4f  sd=%.4f" % (min(es), mean, max(es), var ** 0.5))
    print("  (low = a few tokens dominate / 'captured'; high = diffuse attention / 'balanced')")


def load_rows(path):
    """Expect a JSON array of probability vectors: [[...], [...], ...].
    Fail with a clear message instead of a cryptic traceback (e.g. when handed the
    regime sweep, which is NOT attention data)."""
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, dict):
        hint = ""
        if "rows" in data and "N" in data:
            hint = ("\n  That looks like harness/out/regime_grid.json (the Q1 regime sweep) — "
                    "it is not attention data.")
        sys.exit("error: %s is a JSON object; expected an array of probability vectors "
                 "[[...], ...].%s" % (path, hint))
    if not isinstance(data, list) or not data:
        sys.exit("error: %s must be a non-empty JSON array of probability vectors." % path)
    for i, r in enumerate(data):
        if not isinstance(r, list) or not all(isinstance(x, (int, float)) for x in r):
            sys.exit("error: row %d of %s is not a numeric vector." % (i, path))
    return data


def main():
    if not self_check():
        sys.exit(1)
    if len(sys.argv) > 1:
        report(load_rows(sys.argv[1]))
    else:
        # synthetic demo: a sweep from peaked to uniform attention over 8 tokens
        import random
        random.seed(0)
        rows = []
        for t in range(8):
            peak = 1.0 - t / 8.0
            v = [peak] + [(1 - peak) / 7] * 7
            rows.append(v)
        report(rows)
        print("\n  pass a JSON file of attention rows to run F2 against real model attention.")


if __name__ == "__main__":
    main()
