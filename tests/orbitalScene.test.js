import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import OrbitalScene from '../src/views/landing/OrbitalScene.vue';

const renderScene = () => renderToString(h(OrbitalScene));

describe('landing illustration', () => {
  it('renders without WebGL or browser globals', async () => {
    const html = await renderScene();
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('<canvas');
    expect(html).not.toMatch(/NaN|Infinity/);
  });

  it('resolves all SVG gradients, clips and shared shapes locally', async () => {
    const html = await renderScene();
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    const references = [...html.matchAll(/(?:href="|url\()#([\w-]+)/g)];
    expect(references.length).toBeGreaterThan(0);
    for (const [, id] of references) expect(ids).toContain(id);
  });

  it('preserves the star positions on remount', async () => {
    expect(await renderScene()).toEqual(await renderScene());
  });

  it('uses only the night surface and cool sunlight', async () => {
    const html = await renderScene();
    expect(html.match(/<image /g)).toHaveLength(1);
    expect(html).toContain('earth-night.jpg');
    expect(html).toContain('#81ceff');
  });
});
