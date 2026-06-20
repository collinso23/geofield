// adapters/attention.js — Branch 4. OPTIONAL ML adapter. The core never imports this.
//
// The point made last session: the n-body "dominance" axis (entropy of the pull
// distribution) has a LITERAL transformer analogue — attention entropy (entropy of a
// head's attention distribution over n tokens). This adapter makes the bridge explicit
// and testable WITHOUT committing the field model to the ML interpretation: it is a
// separate, optional layer (the user's constraint — "the model won't always have to
// follow this").
//
// Claim under test (F2): field dominance entropy == attention entropy when the pull
// magnitudes are the attention scores. The adapter demonstrates the identity directly.

(function (GF) {
  'use strict';

  // textbook normalized Shannon entropy of a distribution (or unnormalized scores)
  function entropyOf(scores) {
    var n = scores.length;
    if (n <= 1) return 0;
    var sum = 0, i;
    for (i = 0; i < n; i++) sum += scores[i];
    if (sum <= 0) return 0;
    var H = 0;
    for (i = 0; i < n; i++) {
      var p = scores[i] / sum;
      if (p > 0) H += -p * Math.log(p);
    }
    return H / Math.log(n);
  }

  // dominance of an attention distribution, via the SAME metrics.concentration used on
  // the field. If the bridge holds, dominanceOf(scores).entropyNorm === entropyOf(scores).
  function dominanceOf(scores) {
    return GF.metrics.concentration(scores);
  }

  // lay n tokens out as wells on a circle, weighted by attention score — so a field built
  // from an attention vector has the matching dominance read.
  function toWells(scores, cx, cy, radius, scale) {
    radius = radius || 240; scale = scale || 4000;
    var wells = [], n = scores.length;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      wells.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius, w: scores[i] * scale });
    }
    return wells;
  }

  GF.adapters = GF.adapters || {};
  GF.adapters.attention = { entropyOf: entropyOf, dominanceOf: dominanceOf, toWells: toWells };
})(typeof window !== 'undefined'
  ? (window.Geofield = window.Geofield || {})
  : (global.Geofield = global.Geofield || {}));
