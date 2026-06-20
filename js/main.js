// main.js — wiring: canvas sizing, the rAF loop, control panel, and the HUD observer.

(function (GF) {
  'use strict';

  var canvas = document.getElementById('field');
  var ctx = canvas.getContext('2d');

  var W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels
  }
  resize();

  var state = GF.engine.createState(W / 2, H / 2);
  window.addEventListener('resize', resize);

  var paused = false;
  var showField = false;
  var stepOnce = false;

  // ---- OBSERVER: HUD. Read-only; demonstrates the goal-attachment hook. -----------
  var hud = document.getElementById('hud');
  var hudObserver = function (s) {
    var d = s.particle;
    var speed = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
    var da = Math.sqrt(Math.pow(d.x - s.anchor.x, 2) + Math.pow(d.y - s.anchor.y, 2));
    var nearest = Infinity;
    for (var i = 0; i < s.wells.length; i++) {
      var dd = Math.sqrt(Math.pow(d.x - s.wells[i].x, 2) + Math.pow(d.y - s.wells[i].y, 2));
      if (dd < nearest) nearest = dd;
    }
    hud.textContent =
      'speed     ' + speed.toFixed(2) + '\n' +
      'anchor d  ' + da.toFixed(0) + '\n' +
      'nearest   ' + (s.wells.length ? nearest.toFixed(0) : '—') + '\n' +
      'wells     ' + s.wells.length;
  };
  // ---- OBSERVER: metacognition self-read (Q3). Read-only. --------------------------
  var metacogEl = document.getElementById('metacog');
  var metacogObserver = GF.metacognition.makeObserver(function (r) {
    metacogEl.textContent =
      'regime    ' + r.regime + '\n' +
      'eff.wells ' + r.effectiveWells.toFixed(2) + '\n' +
      'entropy   ' + r.axes.entropyNorm.toFixed(2) + '\n' +
      'confidence ' + r.confidence.toFixed(2);
  });
  var observers = [hudObserver, metacogObserver];

  // ---- RULES (read-write engine phase) — off by default except the event queue ------
  var events = GF.rules.makeEvents();                          // sprock / kick channel
  var plasticity = GF.rules.makePlasticity({ eps: 6, radius: 130 });
  var aversion = GF.forces.makeAversion({ strength: 12, range: 100 });
  var rules = [events.rule];                                   // harmless when queue empty
  var plasticOn = false, aversionOn = false;

  // ---- input ----------------------------------------------------------------------
  function resetParticle() {
    state.particle.x = state.anchor.x;
    state.particle.y = state.anchor.y - 200;
    state.particle.vx = 1.2;
    state.particle.vy = 0;
    GF.render.clearTrail();
  }

  GF.input.attach(canvas, state, {
    onResetParticle: resetParticle,
    onTogglePause: function () { togglePause(); },
    onParticleGrabbed: function () { GF.render.clearTrail(); },
  });

  // ---- control panel --------------------------------------------------------------
  function bindSlider(id, valId, get, set, fmt) {
    var el = document.getElementById(id);
    var out = document.getElementById(valId);
    el.value = get();
    out.textContent = fmt(get());
    el.addEventListener('input', function () {
      set(parseFloat(el.value));
      out.textContent = fmt(get());
    });
  }
  var P = state.params;
  bindSlider('lambda', 'lambdaVal', function () { return P.lambda; },
    function (v) { P.lambda = v; }, function (v) { return v.toFixed(2); });
  bindSlider('driftAngle', 'driftAngleVal', function () { return P.driftAngle * 180 / Math.PI; },
    function (v) { P.driftAngle = v * Math.PI / 180; }, function (v) { return v.toFixed(0) + '°'; });
  bindSlider('gamma', 'gammaVal', function () { return P.gamma; },
    function (v) { P.gamma = v; }, function (v) { return v.toFixed(4); });
  bindSlider('damping', 'dampingVal', function () { return P.damping; },
    function (v) { P.damping = v; }, function (v) { return v.toFixed(3); });
  bindSlider('dt', 'dtVal', function () { return P.dt; },
    function (v) { P.dt = v; }, function (v) { return v.toFixed(2); });
  bindSlider('defaultW', 'defaultWVal', function () { return P.defaultW; },
    function (v) { P.defaultW = v; }, function (v) { return v.toFixed(0); });

  var pauseBtn = document.getElementById('pause');
  var fieldBtn = document.getElementById('field');
  function togglePause() {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Play' : 'Pause';
  }
  pauseBtn.addEventListener('click', togglePause);
  document.getElementById('stepBtn').addEventListener('click', function () { stepOnce = true; });
  document.getElementById('resetParticle').addEventListener('click', resetParticle);
  document.getElementById('clearWells').addEventListener('click', function () { state.wells.length = 0; });
  fieldBtn.addEventListener('click', function () {
    showField = !showField;
    fieldBtn.textContent = 'Field: ' + (showField ? 'on' : 'off');
  });

  var plasticityBtn = document.getElementById('plasticity');
  plasticityBtn.addEventListener('click', function () {
    plasticOn = !plasticOn;
    if (plasticOn) rules.push(plasticity);
    else { var i = rules.indexOf(plasticity); if (i >= 0) rules.splice(i, 1); }
    plasticityBtn.textContent = 'Plasticity: ' + (plasticOn ? 'on' : 'off');
  });
  var aversionBtn = document.getElementById('aversion');
  aversionBtn.addEventListener('click', function () {
    aversionOn = !aversionOn;
    if (aversionOn) state.extraForces.push(aversion);
    else { var i = state.extraForces.indexOf(aversion); if (i >= 0) state.extraForces.splice(i, 1); }
    aversionBtn.textContent = 'Aversion: ' + (aversionOn ? 'on' : 'off');
  });
  document.getElementById('sprock').addEventListener('click', function () { events.sprock(); });

  // ---- loop -----------------------------------------------------------------------
  function frame() {
    if (!paused || stepOnce) {
      GF.engine.step(state, { rules: rules, observers: observers });
      stepOnce = false;
    } else {
      hudObserver(state); metacogObserver(state); // keep read-outs live while paused
    }
    GF.render.render(ctx, state, W, H, { paused: paused, showField: showField });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.Geofield = window.Geofield || {});
