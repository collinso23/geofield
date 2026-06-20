// harness/run.js — headless, deterministic test + export harness (node, no browser).
//
//   node harness/run.js            → run all module tests, print PASS/FAIL, exit non-zero on fail
//   node harness/run.js --export   → write the Q1 regime sweep to harness/out/regime_grid.json
//
// Loads the engine + modules (which attach to global.Geofield) and exercises each via the
// engine's real step(). The golden test self-records a baseline on first run, then regresses
// against it — pinning that the base sim stays byte-identical as modules are added.

'use strict';
var fs = require('fs');
var path = require('path');

require('../js/engine.js');
require('../js/metrics.js');
require('../js/classifier.js');
require('../js/metacognition.js');
require('../js/rules/plasticity.js');
require('../js/rules/events.js');
require('../js/forces/aversion.js');
require('../js/adapters/attention.js');
var GF = global.Geofield;

// ---- tiny assert framework --------------------------------------------------------------
var pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}
function approx(a, b, tol) { return Math.abs(a - b) <= tol; }
function runSteps(state, n, opts) { for (var i = 0; i < n; i++) GF.engine.step(state, opts); }

// =========================================================================================
console.log('\n[golden] base sim is deterministic + matches recorded baseline');
(function () {
  function scenario() {
    var s = GF.engine.createState(400, 300);
    s.wells.push({ x: 250, y: 300, w: 4000 });
    s.wells.push({ x: 550, y: 280, w: 4000 });
    return s;
  }
  function trace(s) {
    var samples = [];
    for (var i = 0; i < 600; i++) {
      GF.engine.step(s);                          // no opts → base only
      if (i % 50 === 0) samples.push([+s.particle.x.toFixed(6), +s.particle.y.toFixed(6)]);
    }
    return samples;
  }
  var a = trace(scenario());
  var b = trace(scenario());
  ok('deterministic (two runs identical)', JSON.stringify(a) === JSON.stringify(b));

  var outDir = path.join(__dirname, 'out');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  var goldenPath = path.join(outDir, 'golden.json');
  if (!fs.existsSync(goldenPath)) {
    fs.writeFileSync(goldenPath, JSON.stringify(a));
    console.log('  RECORDED baseline → harness/out/golden.json (commit it as the regression anchor)');
    pass++;
  } else {
    var expected = JSON.parse(fs.readFileSync(goldenPath, 'utf8'));
    ok('matches recorded baseline', JSON.stringify(a) === JSON.stringify(expected));
  }
})();

// =========================================================================================
console.log('\n[Q2] metrics: dominance concentration behaves on known configs');
(function () {
  // one dominant well → effectiveWells≈1, entropyNorm≈0
  var s1 = GF.engine.createState(0, 0);
  s1.particle.x = 0; s1.particle.y = 0; s1.particle.vx = 0; s1.particle.vy = 0;
  s1.wells.push({ x: 100, y: 0, w: 9000 });
  s1.wells.push({ x: -100, y: 0, w: 50 });
  var m1 = GF.metrics.compute(s1);
  ok('1 dominant: effectiveWells≈1', approx(m1.dominance.effectiveWells, 1, 0.3), 'got ' + m1.dominance.effectiveWells.toFixed(3));
  ok('1 dominant: entropyNorm≈0', m1.dominance.entropyNorm < 0.2, 'got ' + m1.dominance.entropyNorm.toFixed(3));

  // four equal symmetric wells, particle at center → effectiveWells≈4, entropyNorm≈1
  var s2 = GF.engine.createState(0, 0);
  s2.particle.x = 0; s2.particle.y = 0;
  s2.wells.push({ x: 100, y: 0, w: 4000 });
  s2.wells.push({ x: -100, y: 0, w: 4000 });
  s2.wells.push({ x: 0, y: 100, w: 4000 });
  s2.wells.push({ x: 0, y: -100, w: 4000 });
  var m2 = GF.metrics.compute(s2);
  ok('4 equal: effectiveWells≈4', approx(m2.dominance.effectiveWells, 4, 0.1), 'got ' + m2.dominance.effectiveWells.toFixed(3));
  ok('4 equal: entropyNorm≈1', m2.dominance.entropyNorm > 0.98, 'got ' + m2.dominance.entropyNorm.toFixed(3));
})();

// =========================================================================================
console.log('\n[Branch 3 / F4] events: sprock is a momentum canceller (drops carried target)');
(function () {
  function setup() {
    var s = GF.engine.createState(0, 0);
    s.params.gamma = 0; s.params.damping = 1; s.params.lambda = 0;   // pure kinematics
    s.particle.x = 100; s.particle.y = 300; s.particle.vx = 3; s.particle.vy = 0;
    return s;                                                         // heading toward x≈700 (a "target")
  }
  // no sprock: travels far
  var sA = setup();
  runSteps(sA, 100);
  // with sprock at step 30: stops, never reaches the target it was carrying toward
  var sB = setup();
  var ev = GF.rules.makeEvents();
  runSteps(sB, 30, { rules: [ev.rule] });
  ev.sprock();
  GF.engine.step(sB, { rules: [ev.rule] });   // applies sprock
  var vAfter = Math.abs(sB.particle.vx) + Math.abs(sB.particle.vy);
  runSteps(sB, 69, { rules: [ev.rule] });
  ok('sprock zeroes velocity', approx(vAfter, 0, 1e-9), 'v=' + vAfter);
  ok('sprock drops the carried target (B stalls short of A)', sB.particle.x < sA.particle.x - 100,
    'A.x=' + sA.particle.x.toFixed(0) + ' B.x=' + sB.particle.x.toFixed(0));
})();

// =========================================================================================
console.log('\n[Branch 1 / F1] plasticity: dwelling deepens a well (hysteresis)');
(function () {
  var s = GF.engine.createState(300, 300);
  s.params.gamma = 0.0006;
  s.wells.push({ x: 300, y: 300, w: 3000 });
  s.particle.x = 300; s.particle.y = 180; s.particle.vx = 2.2; s.particle.vy = 0; // orbits/dwells
  var plast = GF.rules.makePlasticity({ eps: 6, radius: 140 });
  var w0 = s.wells[0].w;
  // pass 1
  var pos1 = null;
  for (var i = 0; i < 200; i++) { GF.engine.step(s, { rules: [plast] }); if (i === 100) pos1 = { x: s.particle.x, y: s.particle.y }; }
  var wAfter = s.wells[0].w;
  ok('dwelt well deepened (W grew)', wAfter > w0 + 50, 'w0=' + w0 + ' wAfter=' + wAfter.toFixed(0));
  // pass 2: same start, but the landscape is now deeper → trajectory diverges (hysteresis)
  s.particle.x = 300; s.particle.y = 180; s.particle.vx = 2.2; s.particle.vy = 0;
  var pos2 = null;
  for (var j = 0; j < 200; j++) { GF.engine.step(s, { rules: [plast] }); if (j === 100) pos2 = { x: s.particle.x, y: s.particle.y }; }
  var drift = Math.hypot(pos2.x - pos1.x, pos2.y - pos1.y);
  ok('hysteresis: same start diverges after landscape changed', drift > 5, 'divergence=' + drift.toFixed(1) + 'px');
})();

// =========================================================================================
console.log('\n[Branch 2] aversion: extra short-range repulsion increases avoidance of a repulsor');
(function () {
  function minDistToRepulsor(useAversion) {
    var s = GF.engine.createState(0, 0);
    s.params.gamma = 0; s.params.damping = 1; s.params.lambda = 0;
    s.wells.push({ x: 400, y: 300, w: -2000 });            // repulsor
    s.particle.x = 100; s.particle.y = 300; s.particle.vx = 3; s.particle.vy = 0;
    if (useAversion) s.extraForces.push(GF.forces.makeAversion({ strength: 12, range: 110 }));
    var md = Infinity;
    for (var i = 0; i < 250; i++) {
      GF.engine.step(s);
      var dd = Math.hypot(s.particle.x - 400, s.particle.y - 300);
      if (dd < md) md = dd;
    }
    return md;
  }
  var without = minDistToRepulsor(false);
  var withAv = minDistToRepulsor(true);
  ok('aversion increases min distance to repulsor', withAv > without + 1,
    'without=' + without.toFixed(1) + ' with=' + withAv.toFixed(1));
})();

// =========================================================================================
console.log('\n[Branch 4 / F2] attention adapter: field dominance entropy == attention entropy');
(function () {
  var scores = [0.7, 0.2, 0.1];
  var fieldEntropy = GF.adapters.attention.dominanceOf(scores).entropyNorm;
  var attnEntropy = GF.adapters.attention.entropyOf(scores);
  ok('entropy bridge is literal (same value)', approx(fieldEntropy, attnEntropy, 1e-12),
    'field=' + fieldEntropy.toFixed(6) + ' attn=' + attnEntropy.toFixed(6));
  var uniform = [0.25, 0.25, 0.25, 0.25];
  ok('uniform attention → entropyNorm≈1', approx(GF.adapters.attention.entropyOf(uniform), 1, 1e-9));
})();

// =========================================================================================
// Q1 regime sweep export (consumed by analysis/regime_map.py)
function exportRegimeGrid() {
  var N = 24;
  var rows = [];
  for (var di = 0; di < N; di++) {
    for (var gi = 0; gi < N; gi++) {
      var lambda = (di / (N - 1)) * 2;                 // drift 0..2
      var gamma = (gi / (N - 1)) * 0.004;              // grounding 0..0.004
      var s = GF.engine.createState(400, 300);
      s.params.lambda = lambda; s.params.gamma = gamma;
      // 3 symmetric strong wells (taxonomy3 territory: "all high")
      s.wells.push({ x: 250, y: 380, w: 6000 });
      s.wells.push({ x: 550, y: 380, w: 6000 });
      s.wells.push({ x: 400, y: 180, w: 6000 });
      var meanE = 0, captured = 0, K = 400;
      for (var i = 0; i < K; i++) {
        GF.engine.step(s);
        var m = GF.metrics.compute(s);
        meanE += m.dominance.entropyNorm;
        if (m.nearestDist < 60) captured++;
      }
      meanE /= K;
      var sn = GF.classifier.spectrumN(s);
      rows.push({
        drift: +lambda.toFixed(4), ground: +gamma.toFixed(5),
        meanEntropy: +meanE.toFixed(4), capturedFrac: +(captured / K).toFixed(3),
        finalSpeed: +GF.metrics.compute(s).speed.toFixed(4),
        spectrumN: sn.regime, taxonomy3: GF.classifier.taxonomy3(s).regime,
      });
    }
  }
  var outDir = path.join(__dirname, 'out');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
  var p = path.join(outDir, 'regime_grid.json');
  fs.writeFileSync(p, JSON.stringify({ N: N, rows: rows }, null, 0));
  console.log('exported ' + rows.length + ' cells → harness/out/regime_grid.json');
}

// ---- main -------------------------------------------------------------------------------
if (process.argv.indexOf('--export') >= 0) {
  exportRegimeGrid();
} else {
  console.log('\n================================================');
  console.log('  ' + pass + ' passed, ' + fail + ' failed');
  console.log('================================================\n');
  process.exit(fail ? 1 : 0);
}
