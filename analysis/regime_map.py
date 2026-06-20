#!/usr/bin/env python3
"""regime_map.py — Q1: do the attractor-taxonomy labels correspond to bounded dynamical
regimes, or are they cuts on a continuum?

Consumes the sweep exported by the JS harness:
    node harness/run.js --export      # writes harness/out/regime_grid.json
    python analysis/regime_map.py     # this script

It does NOT decide the question for you. It reports two grounded signals over the
(drift x grounding) grid and, if matplotlib is present, draws the maps so a human can
judge whether boundaries are sharp (regimes real) or smooth (labels on a continuum):

  1. label-transition density — fraction of adjacent cells whose spectrumN regime differs.
     Low + clustered on lines  -> sharp boundaries (regimes plausibly real).
     High + scattered          -> labels flicker (continuum / perceptual artifact).
  2. mean-entropy field smoothness — mean |gradient| of meanEntropy. Plateaus separated by
     ridges argue for real regimes; a smooth ramp argues for a continuum.

Pure-stdlib for the numbers; matplotlib only for the optional figure.
"""
import json, os, sys, math

HERE = os.path.dirname(os.path.abspath(__file__))
GRID = os.path.join(HERE, "..", "harness", "out", "regime_grid.json")


def load():
    if not os.path.exists(GRID):
        sys.exit("missing %s — run: node harness/run.js --export" % GRID)
    with open(GRID) as f:
        d = json.load(f)
    N = d["N"]
    # rows are emitted in (drift-outer, ground-inner) order
    grid = [[d["rows"][di * N + gi] for gi in range(N)] for di in range(N)]
    return N, grid


def transition_density(N, grid, key):
    same = diff = 0
    for i in range(N):
        for j in range(N):
            for (a, b) in ((i, j + 1), (i + 1, j)):
                if a < N and b < N:
                    if grid[i][j][key] == grid[a][b][key]:
                        same += 1
                    else:
                        diff += 1
    return diff / max(1, same + diff)


def entropy_smoothness(N, grid):
    tot = 0.0
    cnt = 0
    for i in range(N):
        for j in range(N):
            e = grid[i][j]["meanEntropy"]
            if j + 1 < N:
                tot += abs(grid[i][j + 1]["meanEntropy"] - e); cnt += 1
            if i + 1 < N:
                tot += abs(grid[i + 1][j]["meanEntropy"] - e); cnt += 1
    return tot / max(1, cnt)


def figure(N, grid):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except Exception as e:
        print("(matplotlib unavailable: %s — skipping figure)" % e)
        return
    drift = [grid[i][0]["drift"] for i in range(N)]
    ground = [grid[0][j]["ground"] for j in range(N)]
    meanE = [[grid[i][j]["meanEntropy"] for j in range(N)] for i in range(N)]
    cap = [[grid[i][j]["capturedFrac"] for j in range(N)] for i in range(N)]
    fig, ax = plt.subplots(1, 2, figsize=(11, 4.5))
    for a, data, title in ((ax[0], meanE, "mean entropy (balance↔capture)"),
                           (ax[1], cap, "captured fraction")):
        im = a.imshow(data, origin="lower", aspect="auto",
                      extent=[ground[0], ground[-1], drift[0], drift[-1]])
        a.set_xlabel("grounding (γ)"); a.set_ylabel("drift (λ)"); a.set_title(title)
        fig.colorbar(im, ax=a)
    out = os.path.join(HERE, "out")
    os.makedirs(out, exist_ok=True)
    p = os.path.join(out, "regime_map.png")
    fig.tight_layout(); fig.savefig(p, dpi=110)
    print("wrote", os.path.relpath(p))


def main():
    N, grid = load()
    td_spectrum = transition_density(N, grid, "spectrumN")
    td_taxonomy = transition_density(N, grid, "taxonomy3")
    smooth = entropy_smoothness(N, grid)
    spectrum_labels = sorted({grid[i][j]["spectrumN"] for i in range(N) for j in range(N)})
    print("grid %dx%d over (drift 0..2) x (grounding 0..0.004)" % (N, N))
    print("  spectrumN label-transition density : %.3f  (%d distinct labels)" % (td_spectrum, len(spectrum_labels)))
    print("  taxonomy3 label-transition density : %.3f" % td_taxonomy)
    print("  mean-entropy smoothness (|grad|)   : %.4f  (smaller = smoother ramp)" % smooth)
    print("  labels present: %s" % ", ".join(spectrum_labels))
    print("\n  reading: transitions clustered on lines + plateaus in the entropy map = real")
    print("  regimes; high scattered transitions + a smooth ramp = continuum. Judge from the")
    print("  figure — this script reports signals, it does not pronounce a verdict.")
    figure(N, grid)


if __name__ == "__main__":
    main()
