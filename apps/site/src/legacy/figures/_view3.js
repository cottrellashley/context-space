/* helper: _view3.js — a turnable orthographic view of three-space, shared by the figures of Plate II */
(function(){
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const unit = (a) => mul(a, 1 / (len(a) || 1));
  /* rotate v about the unit axis u by the angle a (Rodrigues) */
  function rot(v, u, a) {
    const c = Math.cos(a), s = Math.sin(a), uv = cross(u, v), ud = dot(u, v) * (1 - c);
    return [v[0] * c + uv[0] * s + u[0] * ud, v[1] * c + uv[1] * s + u[1] * ud, v[2] * c + uv[2] * s + u[2] * ud];
  }
  TS.v3 = { dot, cross, len, mul, add, sub, unit, rot };

  /* World z is up. yaw turns the scene about z; pitch tips its top towards the reader.
     to(w) returns view coordinates: x to the right, y up, z towards the reader. */
  TS.view3 = function (o) {
    o = o || {};
    const V = { yaw: o.yaw || 0, pitch: o.pitch == null ? 0.45 : o.pitch };
    V.to = (w) => {
      const cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
      const x1 = cy * w[0] + sy * w[1], y1 = -sy * w[0] + cy * w[1], z1 = w[2];
      return [x1, z1 * cp + y1 * sp, z1 * sp - y1 * cp];
    };
    /* drag to turn: attach to a kit canvas */
    V.attach = (k, cvObj, redraw) => {
      let last = null;
      k.pointer(cvObj, {
        down: (p) => { last = p; },
        move: (p) => {
          if (!last) { last = p; return; }
          V.yaw -= (p.x - last.x) * 0.011;
          V.pitch = Math.max(-1.45, Math.min(1.45, V.pitch + (p.y - last.y) * 0.011));
          last = p; redraw();
        },
        up: () => { last = null; },
      });
    };
    return V;
  };
})();
