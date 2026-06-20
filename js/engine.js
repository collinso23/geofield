// engine.js — goal-agnostic field simulation core.
//
// FOUR phases, kept separable so components can be added without a rewrite:
//   1. FORCE    — computeForceAt(): core 3 terms + an optional force registry
//                 (state.extraForces). The registry is empty by default, so the
//                 base sim is byte-identical to the pre-registry version.
//   2. INTEGRATE — semi-implicit Euler (second-order / momentum).
//   3. RULE      — opts.rules run AFTER integration and MAY mutate state
//                  (plasticity, discrete events). This is the one read-write hook.
//   4. OBSERVE   — opts.observers run last and MUST NOT mutate state
//                  (classifier, metacognition, HUD, goals).
//
// Implements the Geofield update rule:
//   D_{t+1} = D_t + Σ(W_i · Pull_i) + λ·Drift + γ·Anchor(D_t)
// as a second-order system (velocity term) so the dot has momentum: orbits, slingshots.

(function (GF) {
  'use strict';

  function createState(cx, cy) {
    return {
      particle: { x: cx, y: cy - 200, vx: 1.2, vy: 0 },
      wells: [],                      // { x, y, w }  — w < 0 is a repulsor
      anchor: { x: cx, y: cy },
      extraForces: [],                // optional force terms: (state, x, y) => {fx, fy}
      params: {
        lambda: 0,                    // drift strength
        driftAngle: 0,                // drift direction, radians
        gamma: 0.0005,                // anchor spring strength
        damping: 0.999,               // per-step velocity retention
        dt: 1,                        // time step
        softening: 400,               // r² softening — kills the 1/0 singularity
        defaultW: 4000,               // weight applied to a newly placed well
      },
    };
  }

  // Force at an arbitrary point. Used for the particle AND the field-arrow viz, so it
  // takes (x, y) rather than reading the particle. The core 3 terms are unchanged; any
  // registered extra force terms are summed on top (empty by default → identical).
  function computeForceAt(state, x, y) {
    var p = state.params;
    var fx = 0, fy = 0;

    // Σ(W_i · Pull_i) — softened inverse-square gravity. Negative W repels.
    var wells = state.wells;
    for (var i = 0; i < wells.length; i++) {
      var w = wells[i];
      var dx = w.x - x, dy = w.y - y;
      var r2 = dx * dx + dy * dy + p.softening;
      var r = Math.sqrt(r2);
      var mag = w.w / r2;             // signed magnitude
      fx += mag * dx / r;
      fy += mag * dy / r;
    }

    // λ·Drift — uniform ambient gradient.
    fx += p.lambda * Math.cos(p.driftAngle);
    fy += p.lambda * Math.sin(p.driftAngle);

    // γ·Anchor(D) — linear spring back toward the anchor (grounding).
    fx += p.gamma * (state.anchor.x - x);
    fy += p.gamma * (state.anchor.y - y);

    // optional registered force terms (aversion law, etc.) — empty by default
    var ef = state.extraForces;
    if (ef && ef.length) {
      for (var k = 0; k < ef.length; k++) {
        var g = ef[k](state, x, y);
        if (g) { fx += g.fx; fy += g.fy; }
      }
    }

    return { fx: fx, fy: fy };
  }

  // Advance one tick. opts may be:
  //   - an array               → treated as observers (legacy call form), or
  //   - { rules, observers }   → rules (read-write) then observers (read-only).
  // Semi-implicit Euler: integrate velocity from force, then position from the updated
  // velocity (stable for orbital motion).
  function step(state, opts) {
    var rules = null, observers = null;
    if (Array.isArray(opts)) {
      observers = opts;
    } else if (opts) {
      rules = opts.rules || null;
      observers = opts.observers || null;
    }

    var d = state.particle;
    var p = state.params;

    var f = computeForceAt(state, d.x, d.y);

    d.vx = (d.vx + f.fx * p.dt) * p.damping;
    d.vy = (d.vy + f.fy * p.dt) * p.damping;
    d.x += d.vx * p.dt;
    d.y += d.vy * p.dt;

    // RULE phase — may mutate state.
    if (rules) {
      for (var i = 0; i < rules.length; i++) rules[i](state, f);
    }

    // OBSERVE phase — read-only.
    if (observers) {
      for (var j = 0; j < observers.length; j++) observers[j](state, f);
    }
  }

  GF.engine = {
    createState: createState,
    computeForceAt: computeForceAt,
    step: step,
  };
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
