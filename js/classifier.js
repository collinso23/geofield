// classifier.js — regime labelling, two strategies (read-only observer material).
//
//   taxonomy3 — replicates mind/attractor_field_sim's 20-state classifier. Valid only
//               for n=3 wells (A/B/C). Used by Q1 to ask: do those labels correspond to
//               bounded dynamical regimes, or are they cuts on a continuum?
//
//   spectrumN — the kn-balance §5 generalization: classify by the SHAPE of the field
//               (dominance, drift, grounding) for ANY n, not by which well is "A".
//
// Thresholds are declared constants so a fresh context can audit/tune them in one place.

(function (GF) {
  'use strict';

  // ---- taxonomy3: direct port of attractor_field_sim's classify() -------------------
  // Operates on normalized inputs so it can be driven by a sweep (regime_map) or derived
  // from live state. weights = {a,b,c} in [0,1]; drift01, ground01 in [0,1].
  var T3 = { LOW: 0.12, HIGH: 0.80, RESIDUAL: 0.15, DRIFT_HI: 0.55, GROUND_HI: 0.55 };

  function classify3(weights, drift01, ground01) {
    var vals = [weights.a, weights.b, weights.c];
    var maxW = Math.max(vals[0], vals[1], vals[2]);
    var minW = Math.min(vals[0], vals[1], vals[2]);
    var names = ['A', 'B', 'C'];
    var dominant = names[vals.indexOf(maxW)];
    var highCount = vals.filter(function (v) { return v > T3.HIGH; }).length;
    var lowCount = vals.filter(function (v) { return v < T3.RESIDUAL; }).length;
    var driftHigh = drift01 >= T3.DRIFT_HI;
    var groundHigh = ground01 >= T3.GROUND_HI;
    var allLow = maxW < T3.LOW;
    var allHigh = minW > T3.HIGH;
    var singleDominant = highCount === 1 && maxW > T3.HIGH && lowCount >= 2;

    if (allLow && !driftHigh && !groundHigh) return 'quiet diffusion';
    if (allLow && !driftHigh && groundHigh) return 'quiet grounded neutrality';
    if (allLow && driftHigh && !groundHigh) return 'diffuse wandering';
    if (allLow && driftHigh && groundHigh) return 'grounded exploration';
    if (allHigh && !driftHigh && !groundHigh) return 'heavy unresolved pull';
    if (allHigh && !driftHigh && groundHigh) return 'stable coherence';
    if (allHigh && driftHigh && !groundHigh) return 'turbulent competition';
    if (allHigh && driftHigh && groundHigh) return 'controlled turbulence';
    if (singleDominant) {
      if (!driftHigh && !groundHigh) return 'quiet ' + dominant + '-bias';
      if (!driftHigh && groundHigh) return 'stable ' + dominant + '-lock';
      if (driftHigh && !groundHigh) return dominant + '-vortex';
      if (driftHigh && groundHigh) return 'guided ' + dominant + '-flow';
    }
    return 'mixed attractor state';
  }

  // derive normalized (a,b,c,drift,ground) from live state's first 3 wells (approx bridge)
  function taxonomy3(state) {
    if (state.wells.length !== 3) return { valid: false, regime: 'n≠3' };
    var refW = Math.max(1, state.params.defaultW);
    var weights = {
      a: Math.min(1, Math.abs(state.wells[0].w) / refW),
      b: Math.min(1, Math.abs(state.wells[1].w) / refW),
      c: Math.min(1, Math.abs(state.wells[2].w) / refW),
    };
    var m = GF.metrics.compute(state);
    var drift01 = Math.min(1, state.params.lambda / 2);
    var ground01 = Math.min(1, m.groundingRatio);
    return { valid: true, regime: classify3(weights, drift01, ground01) };
  }

  // ---- spectrumN: n-general regime from the field shape -----------------------------
  var SN = { CONC_LO: 0.33, CONC_HI: 0.66, DRIFT_HI: 0.5, GROUND_HI: 0.5, ORBIT: 0.8 };

  function spectrumN(state) {
    var m = GF.metrics.compute(state);
    var e = m.dominance.entropyNorm;          // 1 = balanced, 0 = one well captures
    var driftHigh = m.driftMag >= SN.DRIFT_HI;
    var groundHigh = m.groundingRatio >= SN.GROUND_HI;

    var conc = e <= SN.CONC_LO ? 'captured' : (e >= SN.CONC_HI ? 'balanced' : 'mixed');

    // orbit modifier: strong angular momentum near the nearest well = vortex/orbit
    var orbiting = m.nearestDist < 220 && Math.abs(m.angularMomentum) > SN.ORBIT * m.nearestDist;

    var regime;
    if (conc === 'captured') {
      regime = orbiting ? 'vortex' : (groundHigh ? 'locked' : (driftHigh ? 'plunging' : 'biased'));
    } else if (conc === 'balanced') {
      regime = driftHigh
        ? (groundHigh ? 'grounded exploration' : 'diffuse wandering')
        : (groundHigh ? 'quiet grounded neutrality' : 'quiet diffusion');
    } else {
      regime = groundHigh ? 'controlled turbulence' : (driftHigh ? 'turbulent competition' : 'mixed');
    }

    return {
      valid: true,
      regime: regime,
      axes: {
        concentration: conc,
        entropyNorm: e,
        effectiveWells: m.dominance.effectiveWells,
        driftHigh: driftHigh,
        groundHigh: groundHigh,
        orbiting: orbiting,
      },
    };
  }

  GF.classifier = {
    classify3: classify3,     // pure, for the Q1 sweep
    taxonomy3: taxonomy3,     // live-state wrapper
    spectrumN: spectrumN,     // n-general (Q2)
    T3: T3, SN: SN,
  };
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
