import { describe, expect, it } from 'vitest';
import { vector, projection, flightPath, routeFocus, visiblePath } from '../src/views/landing/composables/globe';
import { entrances, coordinates, coverage } from '../src/views/landing/composables/nodeRegions';

describe('global route projection', () => {
  it('places the viewed location at the center and hides the far hemisphere', () => {
    const project = projection(120, 30);
    const center = project(vector([120, 30]));
    expect(center.x).toBeCloseTo(300);
    expect(center.y).toBeCloseTo(300);
    expect(project(vector([-60, -30])).visible).toBe(false);
    expect(visiblePath([vector([-60,-30])], project)).toBe('');
  });

  it('frames both ends of each route and lifts the arc above the surface', () => {
    for (const gateway of Object.values(entrances)) {
      for (const code of coverage) {
        const start = vector(gateway), end = vector(coordinates(code));
        const path = flightPath(start, end);
        const project = projection(...routeFocus(start, end));
        expect(project(start).visible && project(end).visible).toBe(true);
        expect(Math.hypot(...path[0])).toBeCloseTo(1);
        expect(Math.hypot(...path.at(-1))).toBeCloseTo(1);
        expect(Math.hypot(...path[Math.floor(path.length / 2)])).toBeGreaterThan(1);
        expect(visiblePath(path, project)).not.toMatch(/NaN|Infinity/);
      }
    }
  });

  it('crosses the Pacific by the short route', () => {
    const [lon] = routeFocus(vector(entrances.shanghai), vector(coordinates('LAX')));
    expect(Math.abs(lon)).toBeGreaterThan(170);
  });
});
