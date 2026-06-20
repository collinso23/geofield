// metacognition.js — the system's read of its own state (Q3 candidate "metacognition_map").
//
// "How a mind reads its own state": a read-only observer that turns the raw field metrics
// into a regime label + a confidence. This is the SENSE half only — the ACT half (a remedy
// table that consumes this read) is DEFERRED by plan, so the "richer self-read" claim is
// built here but NOT yet falsified (no remedy-divergence test until policy.js lands).
//
// Confidence = how decisively the read sits inside its regime, i.e. the smallest normalized
// distance from a classifier threshold. Near a boundary → low confidence (the label is a
// coin-flip), which is itself information about whether the taxonomy is real (Q1).

(function (GF) {
  'use strict';

  function read(state) {
    var m = GF.metrics.compute(state);
    var sn = GF.classifier.spectrumN(state);
    var SN = GF.classifier.SN;

    // distance-to-boundary on each axis (normalized to its own scale), then take the min
    var dConc = Math.min(Math.abs(m.dominance.entropyNorm - SN.CONC_LO),
                         Math.abs(m.dominance.entropyNorm - SN.CONC_HI));
    var dDrift = Math.abs(m.driftMag - SN.DRIFT_HI) / 2;          // λ scale ~[0,2]
    var dGround = Math.abs(m.groundingRatio - SN.GROUND_HI);
    var confidence = Math.max(0, Math.min(1, Math.min(dConc, dDrift, dGround) * 3));

    return {
      regime: sn.regime,
      axes: sn.axes,
      effectiveWells: m.dominance.effectiveWells,
      confidence: confidence,
      metrics: m,
    };
  }

  // observer factory for the engine's read-only observer phase. `sink(readout)` receives
  // the read each tick (e.g. write it to the HUD). MUST NOT mutate state — it doesn't.
  function makeObserver(sink) {
    return function (state) { sink(read(state)); };
  }

  GF.metacognition = { read: read, makeObserver: makeObserver };
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
