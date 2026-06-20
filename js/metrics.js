// metrics.js — pure field metrics read from state at the particle. No mutation.
//
// This is the foundation for Q2 (the n-body "dominance" axis) and Q3 (the self-read).
// Everything here is a function of (state); nothing is stored.
//
// Dominance follows the kn-balance §5 move: don't classify by WHICH well dominates
// (a label that dies at n>3) — classify by the SHAPE of the pull distribution
// {|pull_i|} via standard concentration measures.

(function (GF) {
  'use strict';

  // |pull_i| at point (x,y): the softened inverse-square magnitude of well i alone.
  function pullMagnitudes(state, x, y) {
    var soft = state.params.softening;
    var out = [];
    for (var i = 0; i < state.wells.length; i++) {
      var w = state.wells[i];
      var dx = w.x - x, dy = w.y - y;
      var r2 = dx * dx + dy * dy + soft;
      out.push(Math.abs(w.w) / r2);
    }
    return out;
  }

  // Concentration of a non-negative vector, as three standard measures.
  //   maxShare    in [1/n, 1]   — top well's fraction of total pull
  //   entropyNorm in [0, 1]     — 1 = perfectly balanced, 0 = one well owns everything
  //   ipr / effectiveWells      — Herfindahl inverse: "how many wells are effectively active"
  function concentration(mags) {
    var n = mags.length;
    if (n === 0) return { n: 0, maxShare: 0, entropyNorm: 0, ipr: 0, effectiveWells: 0 };
    var sum = 0, i;
    for (i = 0; i < n; i++) sum += mags[i];
    if (sum <= 0) return { n: n, maxShare: 0, entropyNorm: 0, ipr: 0, effectiveWells: 0 };

    var maxShare = 0, H = 0, sumSq = 0;
    for (i = 0; i < n; i++) {
      var p = mags[i] / sum;
      if (p > maxShare) maxShare = p;
      if (p > 0) H += -p * Math.log(p);
      sumSq += p * p;
    }
    var entropyNorm = n > 1 ? H / Math.log(n) : 0;
    var ipr = sumSq > 0 ? 1 / sumSq : 0;       // effective number of active wells
    return { n: n, maxShare: maxShare, entropyNorm: entropyNorm, ipr: ipr, effectiveWells: ipr };
  }

  // Full read at the particle.
  function compute(state) {
    var d = state.particle;
    var p = state.params;
    var mags = pullMagnitudes(state, d.x, d.y);
    var dom = concentration(mags);

    // total force vs the anchor (grounding) component
    var f = GF.engine.computeForceAt(state, d.x, d.y);
    var totalMag = Math.sqrt(f.fx * f.fx + f.fy * f.fy);
    var anchorMag = p.gamma * Math.sqrt(
      Math.pow(state.anchor.x - d.x, 2) + Math.pow(state.anchor.y - d.y, 2));
    var groundingRatio = totalMag > 1e-9 ? anchorMag / totalMag : 0;

    // capture: nearest well + angular momentum about it (orbit vs straight-in)
    var nearest = -1, nd2 = Infinity, k;
    for (k = 0; k < state.wells.length; k++) {
      var w = state.wells[k];
      var dd = Math.pow(d.x - w.x, 2) + Math.pow(d.y - w.y, 2);
      if (dd < nd2) { nd2 = dd; nearest = k; }
    }
    var angMomentum = 0, nearestDist = Infinity;
    if (nearest >= 0) {
      var rw = state.wells[nearest];
      var rx = d.x - rw.x, ry = d.y - rw.y;
      angMomentum = rx * d.vy - ry * d.vx;     // z-component of r × v
      nearestDist = Math.sqrt(nd2);
    }

    return {
      n: dom.n,
      pulls: mags,
      dominance: dom,                          // { maxShare, entropyNorm, ipr, effectiveWells }
      driftMag: p.lambda,                      // λ — magnitude of the uniform drift term
      groundingRatio: groundingRatio,
      speed: Math.sqrt(d.vx * d.vx + d.vy * d.vy),
      angularMomentum: angMomentum,
      nearestWell: nearest,
      nearestDist: nearestDist,
      totalForce: totalMag,
    };
  }

  GF.metrics = {
    compute: compute,
    pullMagnitudes: pullMagnitudes,
    concentration: concentration,
  };
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
