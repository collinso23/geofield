// rules/plasticity.js — Branch 1. A RULE (read-write, post-integration). OFF BY DEFAULT.
//
// Wells deepen where the particle dwells: W_i grows (in its own sign direction) when the
// particle lingers nearby, with optional decay back toward a baseline. This is the single
// change that lets the field represent HABIT / RUMINATION / LEARNING — and geo's own H11
// (trajectory-conditioning): the path you take reshapes the landscape that steers you next.
// Without it the field is a fixed landscape and cannot express H11 at all.

(function (GF) {
  'use strict';

  // opts: { eps: growth per tick at zero distance, radius: dwell falloff (px),
  //         decay: pull back toward baseline per tick, maxAbs: clamp }
  function makePlasticity(opts) {
    opts = opts || {};
    var eps = opts.eps != null ? opts.eps : 8;
    var radius = opts.radius != null ? opts.radius : 120;
    var decay = opts.decay != null ? opts.decay : 0;
    var maxAbs = opts.maxAbs != null ? opts.maxAbs : 40000;
    var r2 = radius * radius;

    return function plasticity(state) {
      var d = state.particle;
      for (var i = 0; i < state.wells.length; i++) {
        var w = state.wells[i];
        if (w.w0 === undefined) w.w0 = w.w;                 // lazily record baseline
        var dx = w.x - d.x, dy = w.y - d.y;
        var dwell = Math.exp(-(dx * dx + dy * dy) / (2 * r2)); // 1 at the well, →0 far away
        var sign = w.w >= 0 ? 1 : -1;
        w.w += sign * eps * dwell;                          // deepen in current sign
        if (decay) w.w -= decay * (w.w - w.w0);             // forget toward baseline
        if (Math.abs(w.w) > maxAbs) w.w = sign * maxAbs;    // clamp
      }
    };
  }

  GF.rules = GF.rules || {};
  GF.rules.makePlasticity = makePlasticity;
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
