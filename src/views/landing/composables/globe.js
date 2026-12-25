// Unit sphere: east, north, and the axis through the prime meridian.
const rad = Math.PI / 180;
export function vector([lon, lat]) {
  const radius = Math.cos(lat * rad);
  return [radius * Math.sin(lon * rad), Math.sin(lat * rad), radius * Math.cos(lon * rad)];
}

export function projection(lon, lat) {
  const sin = Math.sin(lon * rad), cos = Math.cos(lon * rad);
  const tilt = Math.sin(lat * rad), up = Math.cos(lat * rad);
  return ([a, b, c]) => {
    const x = a * cos - c * sin;
    const front = a * sin + c * cos;
    const y = front * tilt - b * up;
    const z = front * up + b * tilt;
    return { x: 300 * (1 + x), y: 300 * (1 + y), visible: z >= 0 || x*x + y*y > 1 };
  };
}

export function routeFocus(from, to) {
  const [x, y, z] = from.map((v, i) => v + to[i]);
  // Offset the midpoint so the arc's altitude is visible in the focused view.
  return [Math.atan2(x, z) / rad, Math.atan2(y, Math.hypot(x, z)) / rad - 24];
}

// Interpolate along the shortest great circle. Altitude falls to zero at
// both stations. Sample once per route, then reproject only on camera moves.
export function flightPath(from, to) {
  const dot = from.reduce((sum, v, i) => sum + v * to[i], 0);
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
  if (angle < 1e-6) return [from, to];
  const height = Math.min(.29, angle * .16);
  const steps = Math.max(20, Math.ceil(angle * 54));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const radius = 1 + height * Math.sin(t * Math.PI);
    const start = Math.sin((1-t) * angle), end = Math.sin(t * angle);
    return from.map((v, j) => radius * (start * v + end * to[j]) / Math.sin(angle));
  });
}

export function visiblePath(path, project) {
  let d = '', pen = 'M';
  for (const v of path) {
    const point = project(v);
    if (!point.visible) {
      pen = 'M';
      continue;
    }
    d += pen + point.x.toFixed(2) + ' ' + point.y.toFixed(2);
    pen = 'L';
  }
  return d;
}
