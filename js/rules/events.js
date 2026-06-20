// rules/events.js — Branch 3. Discrete interventions that are NOT forces.
//
// The smooth force model cannot express a reset/insight: sprock zeroes momentum (v=0), it
// is not a term you can add to Σ forces. This module is the explicit discontinuity channel,
// kept separate from the force sum. It is what makes the geo sprock momentum-canceller probe
// testable in-sim: fire sprock mid-flight and watch whether the carried target is lost.

(function (GF) {
  'use strict';

  function makeEvents() {
    var queue = [];

    // the RULE: drain and apply all queued discontinuities this tick
    function rule(state) {
      while (queue.length) {
        var ev = queue.shift();
        ev(state);
      }
    }

    return {
      rule: rule,
      // sprock — the momentum canceller. Zeroes velocity; touches nothing else.
      sprock: function () { queue.push(function (s) { s.particle.vx = 0; s.particle.vy = 0; }); },
      // kick — a discrete impulse (an escape jump out of a basin).
      kick: function (ix, iy) { queue.push(function (s) { s.particle.vx += ix; s.particle.vy += iy; }); },
      // schedule an arbitrary discrete state transform for the next tick
      schedule: function (fn) { queue.push(fn); },
      pending: function () { return queue.length; },
    };
  }

  GF.rules = GF.rules || {};
  GF.rules.makeEvents = makeEvents;
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
