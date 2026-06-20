// input.js — pointer + keyboard handling. Translates gestures into state mutations.
// Hit-testing picks (in priority order) the particle, the anchor, then a well.

(function (GF) {
  'use strict';

  var FLING_SCALE = 0.25;
  var PARTICLE_HIT = 14;
  var ANCHOR_HIT = 14;

  function dist2(ax, ay, bx, by) {
    var dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
  }

  function wellAt(state, x, y) {
    for (var i = state.wells.length - 1; i >= 0; i--) {
      var well = state.wells[i];
      var r = GF.render.wellRadius(well.w) + 6;
      if (dist2(x, y, well.x, well.y) <= r * r) return i;
    }
    return -1;
  }

  // hooks: { onResetTrail, onParticleGrabbed }
  function attach(canvas, state, hooks) {
    hooks = hooks || {};
    var drag = null;   // { kind, index, lastX, lastY }

    function pos(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    canvas.addEventListener('contextmenu', function (e) {
      // right-click deletes a well
      e.preventDefault();
      var p = pos(e);
      var wi = wellAt(state, p.x, p.y);
      if (wi >= 0) state.wells.splice(wi, 1);
    });

    canvas.addEventListener('pointerdown', function (e) {
      var p = pos(e);
      var d = state.particle;

      // shift-click a well = delete
      if (e.shiftKey) {
        var del = wellAt(state, p.x, p.y);
        if (del >= 0) { state.wells.splice(del, 1); return; }
      }

      // grab the particle
      if (dist2(p.x, p.y, d.x, d.y) <= PARTICLE_HIT * PARTICLE_HIT) {
        drag = { kind: 'particle', lastX: p.x, lastY: p.y };
        d.vx = 0; d.vy = 0;
        if (hooks.onParticleGrabbed) hooks.onParticleGrabbed();
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // grab the anchor
      if (dist2(p.x, p.y, state.anchor.x, state.anchor.y) <= ANCHOR_HIT * ANCHOR_HIT) {
        drag = { kind: 'anchor' };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // grab an existing well to move it
      var wi = wellAt(state, p.x, p.y);
      if (wi >= 0) {
        drag = { kind: 'well', index: wi };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // empty space: add a well with the current default weight
      state.wells.push({ x: p.x, y: p.y, w: state.params.defaultW });
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var p = pos(e);
      if (drag.kind === 'particle') {
        state.particle.x = p.x;
        state.particle.y = p.y;
        drag.lastX = drag.curX !== undefined ? drag.curX : p.x;
        drag.lastY = drag.curY !== undefined ? drag.curY : p.y;
        drag.prevX = drag.curX; drag.prevY = drag.curY;
        drag.curX = p.x; drag.curY = p.y;
      } else if (drag.kind === 'anchor') {
        state.anchor.x = p.x;
        state.anchor.y = p.y;
      } else if (drag.kind === 'well') {
        state.wells[drag.index].x = p.x;
        state.wells[drag.index].y = p.y;
      }
    });

    function endDrag(e) {
      if (!drag) return;
      if (drag.kind === 'particle' && drag.prevX !== undefined) {
        // fling: release velocity from the last pointer delta
        state.particle.vx = (drag.curX - drag.prevX) * FLING_SCALE / Math.max(0.1, state.params.dt);
        state.particle.vy = (drag.curY - drag.prevY) * FLING_SCALE / Math.max(0.1, state.params.dt);
      }
      drag = null;
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space') {
        e.preventDefault();
        if (hooks.onTogglePause) hooks.onTogglePause();
      } else if (e.key === 'r' || e.key === 'R') {
        if (hooks.onResetParticle) hooks.onResetParticle();
      }
    });
  }

  GF.input = { attach: attach };
})(window.Geofield = window.Geofield || {});
