# Geofield

A small canvas sandbox for a force-field particle system, plus a modular research layer for
instrumenting it. A single dot moves through a field of gravity wells under this update rule:

```
D_{t+1} = D_t + Σ(W_i · Pull_i) + λ·Drift + γ·Anchor(D_t)
```

- **Σ(W_i · Pull_i)** — each well pulls (or, with negative weight, pushes) the dot with a
  softened inverse-square force.
- **λ·Drift** — a uniform ambient push in a chosen direction.
- **γ·Anchor(D)** — a spring that draws the dot back toward an anchor point.

Integrated **second-order** (the dot carries velocity), so it orbits and slingshots rather
than just sliding into wells and stopping.

## Run

Open `index.html` in a browser. No build step, no server, no dependencies.

## Controls

| Gesture | Action |
|---|---|
| click empty space | add a well (sign follows the *new well W* slider) |
| drag a well | move it |
| shift-click / right-click a well | delete it |
| drag the dot | grab and fling it |
| drag the green ring | move the anchor |
| space | pause / play · **R** reset the dot |

Buttons toggle **Field** (force-arrow view), **Plasticity** and **Aversion** (below), and fire
**sprock**. The HUD shows raw state; the second read-out shows the metacognition self-read
(regime, effective wells, entropy, confidence).

## Architecture — a 4-phase engine

`engine.js` runs four separable phases so components attach without a rewrite:

1. **FORCE** — `computeForceAt()`: the core 3 terms + an optional registry (`state.extraForces`,
   empty by default → base sim unchanged).
2. **INTEGRATE** — semi-implicit Euler (momentum).
3. **RULE** — `opts.rules`, run after integration, **may mutate state** (plasticity, events).
4. **OBSERVE** — `opts.observers`, run last, **must not mutate** (classifier, metacognition, HUD).

`step(state, { rules, observers })` — also accepts a bare array (= observers) for the legacy
call. Every module attaches to `window.Geofield` in the browser and `global.Geofield` in node.

## Modules (each toggleable; model-changing ones are OFF by default)

| File | Kind | What it is |
|---|---|---|
| `js/metrics.js` | pure | per-well pull magnitudes; **dominance** (entropy / IPR / max-share); drift; grounding ratio; capture stats |
| `js/classifier.js` | observer | `taxonomy3` (replicates the 20-state attractor taxonomy, n=3) and `spectrumN` (n-general regime from the field shape) |
| `js/metacognition.js` | observer | the **self-read** — regime + confidence (the "how a mind reads its own state" candidate) |
| `js/rules/plasticity.js` | rule | wells deepen where the dot dwells → hysteresis / habit / learning (off) |
| `js/rules/events.js` | rule | discrete interventions: **sprock** (`v=0`), kick — not forces |
| `js/forces/aversion.js` | force | sharp short-range repulsion for negative wells = avoidance (off) |
| `js/adapters/attention.js` | adapter | optional ML bridge: field dominance entropy ↔ transformer attention entropy |

## Research layer — what each instrument tests

The modules exist to make a set of questions/branches testable. See
`docs/` of the originating project for the full framing; in short:

- **Q1** does the 20-state taxonomy correspond to bounded dynamical regimes or labels on a
  continuum? → `harness/run.js --export` + `analysis/regime_map.py`.
- **Q2** which concentration measure is the n-body "dominance" axis? → `metrics.js` + its tests.
- **Q3** the metacognition self-read (built; the *richer-self-read* falsification needs a remedy
  table, **deferred**).
- **Branch 1** plasticity / H11 (the field can't represent trajectory-conditioning without it).
- **Branch 2** repulsors as aversions. **Branch 3** sprock as a discontinuity, not a force.
- **Branch 4** the attention-entropy bridge (optional — the core never imports the adapter).

### Falsification of the field-as-mind metaphor

The metaphor *as a whole* is **unfalsifiable** (the inverse problem is underdetermined: many
fields fit any trajectory). Only forward predictions with the field fixed a priori are testable:
**F1** plasticity/return-probability, **F2** dominance↔attention-entropy, **F3** metacognition
utility (*deferred*), **F4** sprock clears momentum no force does. `U1–U3` (ontological identity,
"thought is motion", the Love framing) are illustrative only, not science.

## Tests

```bash
node harness/run.js            # 13 deterministic module tests + golden-trajectory regression
node harness/run.js --export   # write harness/out/regime_grid.json for the Python layer
python analysis/regime_map.py        # Q1 regime signals (figure if matplotlib present)
python analysis/attention_entropy.py # Branch 4 / F2 bridge + self-check (synthetic demo)
python analysis/attention_entropy.py analysis/sample_attention.json  # on a real attention array
```

`attention_entropy.py` takes a JSON **array of probability vectors** (e.g.
`analysis/sample_attention.json`) — one row per attention distribution. Passing anything else
(such as the regime sweep) fails with a clear message rather than a traceback.

`harness/out/golden.json` is the recorded base-trajectory baseline — the test regresses against
it so the base sim stays byte-identical as modules are added.

## Not built yet (deferred by design)

The Q3 remedy/policy table + remedy-divergence test (makes "richer self-read" falsifiable);
multi-particle / two-`D` interaction (parked for a future session); goal modes; save/load.

## Disclaimer

Geofield is an independent research and visualization prototype. It models hypotheses about
AI interaction dynamics using force-field metaphors; it does not claim to reveal proprietary
model internals, hidden states, weights, source code, or the actual cognition of any specific
AI system. It is not affiliated with or endorsed by OpenAI, Anthropic, or any other AI provider.

## License

MIT. See `LICENSE`.
