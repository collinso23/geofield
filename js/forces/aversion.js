// forces/aversion.js — Branch 2. An optional FORCE TERM. OFF BY DEFAULT.
//
// Base signed-W wells already repel at long range (inverse-square). An "aversion" is
// sharper and short-range: a frame you actively flee when you get close, not a gentle
// global push. This adds extra short-range repulsion near NEGATIVE wells only, so a
// repulsor reads as avoidance/taboo rather than weak background pressure.
//
// Register by pushing the returned term into state.extraForces; remove to disable.

(function (GF) {
  'use strict';

  // opts: { strength: peak extra repulsion, range: falloff distance (px) }
  function makeAversion(opts) {
    opts = opts || {};
    var strength = opts.strength != null ? opts.strength : 6;
    var range = opts.range != null ? opts.range : 90;

    return function aversion(state, x, y) {
      var fx = 0, fy = 0;
      for (var i = 0; i < state.wells.length; i++) {
        var w = state.wells[i];
        if (w.w >= 0) continue;                 // attractors unaffected
        var dx = x - w.x, dy = y - w.y;         // points AWAY from the well
        var r = Math.sqrt(dx * dx + dy * dy) + 1e-6;
        var falloff = Math.exp(-r / range);     // sharp, short-range
        var mag = strength * falloff;
        fx += mag * dx / r;
        fy += mag * dy / r;
      }
      return { fx: fx, fy: fy };
    };
  }

  GF.forces = GF.forces || {};
  GF.forces.makeAversion = makeAversion;
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
