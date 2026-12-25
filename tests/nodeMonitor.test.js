import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNodeMonitor } from '../src/views/landing/composables/nodeMonitor';
import { cityDistance, groupNodes, mapRegions, coverage, gateways } from '../src/views/landing/composables/nodeRegions';

function setup() {
  vi.useFakeTimers();
  const fetchNodes = vi.fn().mockResolvedValue({ data: [] });
  const callbacks = { onSuccess: vi.fn(), onFailure: vi.fn() };
  const monitor = createNodeMonitor(fetchNodes, groupNodes, callbacks);
  return { monitor, fetchNodes, ...callbacks };
}

afterEach(() => vi.useRealTimers());

describe('node map', () => {
  it('reuses the initial fetch, pauses offscreen and catches up on return', async () => {
    const { monitor, fetchNodes } = setup();
    await monitor.refresh();
    monitor.setVisible(true);
    await vi.advanceTimersByTimeAsync(59999);
    expect(fetchNodes).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchNodes).toHaveBeenCalledTimes(2);
    monitor.setVisible(false);
    await vi.advanceTimersByTimeAsync(120000);
    expect(fetchNodes).toHaveBeenCalledTimes(2);
    monitor.setVisible(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchNodes).toHaveBeenCalledTimes(3);
    monitor.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects invalid responses and allows retry', async () => {
    const { monitor, fetchNodes, onSuccess, onFailure } = setup();
    fetchNodes.mockResolvedValueOnce({ data: null });
    await monitor.refresh();
    expect(onFailure).toHaveBeenCalledOnce();
    expect(onSuccess).not.toHaveBeenCalled();
    await monitor.refresh();
    expect(onSuccess).toHaveBeenCalledWith([]);
  });

  it('avoids concurrent requests and ignores late results after unmount', async () => {
    const { monitor, fetchNodes, onSuccess, onFailure } = setup();
    const pending = monitor.refresh();
    monitor.refresh();
    monitor.stop();
    await pending;
    expect(fetchNodes).toHaveBeenCalledOnce();
    expect(fetchNodes.mock.calls[0][0].aborted).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onFailure).not.toHaveBeenCalled();
  });
});

it('groups only recognized regions and never exposes private node details', () => {
  expect(groupNodes([
    { name: '🇯🇵 Japan', is_online: 1, host: 'private' },
    { name: '日本 02', is_online: 0 },
    { name: 'JP-03', is_online: '1' },
    { name: 'Unknown' }
  ])).toEqual([{ code: 'JP', x: 570, y: 150, online: 2, total: 3 }]);
});

it('maps the Shanghai report to 14 destinations with 25 routes', () => {
  const points = mapRegions(coverage);
  expect(points).toHaveLength(14);
  expect(points.reduce((sum, p) => sum + p.count, 0)).toBe(25);
  expect(Object.keys(gateways)).toEqual(['shanghai', 'shenzhen']);
  expect(gateways.shenzhen.y).toBeGreaterThan(gateways.shanghai.y);
  for (const origin of Object.values(gateways)) {
    expect(points.find(p => p.code === 'LAX').x).toBeGreaterThan(origin.x);
    expect(points.every(p => Math.hypot(p.x - origin.x, p.y - origin.y) > 15)).toBe(true);
  }
  const nodes = ['TEST HKG Gomami', '🇭🇰 香港', '🇺🇸 芝加哥', '🇺🇸 香槟', '🇺🇸 旧金山'];
  expect(groupNodes(nodes.map(name => ({ name }))).map(p => [p.code, p.total]))
    .toEqual([['HKG', 2], ['ORD', 1], ['CMI', 1], ['SFO', 1]]);
});

it('uses city coordinates for approximate distances and skips country-only nodes', () => {
  expect(cityDistance('shenzhen', 'HKG')).toBeCloseTo(27, 0);
  expect(cityDistance('shanghai', 'LAX')).toBeGreaterThan(10000);
  expect(cityDistance('shanghai', 'LAX')).toBeLessThan(11000);
  expect(cityDistance('shanghai', 'US')).toBeNull();
  expect(cityDistance('unknown', 'TYO')).toBeNull();
});
