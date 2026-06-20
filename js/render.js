// render.js — all drawing. Reads state, never mutates it.
// Owns the particle trail (a ring buffer) so the engine state stays pure data.

(function (GF) {
  'use strict';

  var TRAIL_MAX = 240;
  var trail = [];          // ring buffer of { x, y }
  var trailHead = 0;

  function pushTrail(x, y) {
    if (trail.length < TRAIL_MAX) {
      trail.push({ x: x, y: y });
    } else {
      trail[trailHead] = { x: x, y: y };
      trailHead = (trailHead + 1) % TRAIL_MAX;
    }
  }

  function clearTrail() {
    trail = [];
    trailHead = 0;
  }

  function wellRadius(w) {
    return 6 + Math.sqrt(Math.abs(w)) * 0.5;
  }

  function drawFieldArrows(ctx, state, w, h) {
    var spacing = 34;
    var scale = 18;
    ctx.strokeStyle = 'rgba(90, 120, 160, 0.28)';
    ctx.lineWidth = 1;
    for (var x = spacing / 2; x < w; x += spacing) {
      for (var y = spacing / 2; y < h; y += spacing) {
        var f = GF.engine.computeForceAt(state, x, y);
        var mag = Math.sqrt(f.fx * f.fx + f.fy * f.fy) + 1e-6;
        // normalize then scale by a compressed magnitude so strong wells don't dominate
        var len = Math.min(scale, scale * Math.log1p(mag * 40));
        var ux = f.fx / mag, uy = f.fy / mag;
        var ex = x + ux * len, ey = y + uy * len;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        // arrowhead
        var a = Math.atan2(uy, ux);
        ctx.lineTo(ex - 4 * Math.cos(a - 0.4), ey - 4 * Math.sin(a - 0.4));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 4 * Math.cos(a + 0.4), ey - 4 * Math.sin(a + 0.4));
        ctx.stroke();
      }
    }
  }

  function drawWell(ctx, well) {
    var r = wellRadius(well.w);
    var attract = well.w >= 0;
    var core = attract ? '#ff9d4d' : '#4fd6ff';
    var glow = attract ? 'rgba(255,140,60,0.16)' : 'rgba(60,190,255,0.16)';

    var g = ctx.createRadialGradient(well.x, well.y, 0, well.x, well.y, r * 3.2);
    g.addColorStop(0, glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(well.x, well.y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(well.x, well.y, r, 0, Math.PI * 2);
    ctx.fill();

    if (!attract) {
      ctx.strokeStyle = 'rgba(10,16,22,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(well.x - r * 0.5, well.y);
      ctx.lineTo(well.x + r * 0.5, well.y);
      ctx.stroke();
    }
  }

  function drawAnchor(ctx, a) {
    ctx.strokeStyle = 'rgba(120, 220, 160, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.x, a.y, 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(120, 220, 160, 0.9)';
    ctx.fill();
  }

  function drawTrail(ctx) {
    if (trail.length < 2) return;
    ctx.lineWidth = 1.5;
    for (var i = 1; i < trail.length; i++) {
      var idxPrev = (trailHead + i - 1) % trail.length;
      var idx = (trailHead + i) % trail.length;
      var a = trail[idxPrev], b = trail[idx];
      var alpha = (i / trail.length) * 0.5;
      ctx.strokeStyle = 'rgba(120, 180, 255,' + alpha + ')';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawParticle(ctx, d) {
    // velocity vector
    ctx.strokeStyle = 'rgba(180, 210, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.vx * 6, d.y + d.vy * 6);
    ctx.stroke();

    var g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, 16);
    g.addColorStop(0, 'rgba(200,225,255,0.9)');
    g.addColorStop(1, 'rgba(200,225,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function render(ctx, state, w, h, opts) {
    ctx.clearRect(0, 0, w, h);

    if (opts && opts.showField) drawFieldArrows(ctx, state, w, h);

    drawAnchor(ctx, state.anchor);
    for (var i = 0; i < state.wells.length; i++) drawWell(ctx, state.wells[i]);

    if (!opts || !opts.paused) pushTrail(state.particle.x, state.particle.y);
    drawTrail(ctx);
    drawParticle(ctx, state.particle);
  }

  GF.render = {
    render: render,
    clearTrail: clearTrail,
    wellRadius: wellRadius,
  };
})(window.Geofield = window.Geofield || {});
