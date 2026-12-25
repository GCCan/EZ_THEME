import { afterEach, expect, it, vi } from 'vitest';
import { onRequest } from '../functions/api/v1/[[path]].js';

const env = { ORBIT_API_ORIGIN: 'https://panel.example.com' };
const request = (path, init) => new Request('https://site.example.com/api/v1/' + path, init);
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['guest/plan/fetch', 'GET'],
  ['passport/auth/login', 'POST'],
  ['user/getSubscribe', 'GET'],
  ['user/order/checkout', 'POST'],
  ['user/order/check?trade_no=abc%2B123', 'GET']
])('forwards %s with query, form data and authorization', async (path, method) => {
  const body = method === 'POST' ? 'field=test%2Bdata' : undefined;
  const headers = { Authorization: 'test', Cookie: 'local=1', 'Content-Type': 'application/x-www-form-urlencoded' };
  const fetch = vi.fn(async (url, init) => {
    expect(url).toBe(env.ORBIT_API_ORIGIN + '/api/v1/' + path);
    expect(init.method).toBe(method);
    expect(init.headers.get('authorization')).toBe('test');
    expect(init.headers.has('cookie')).toBe(false);
    expect(init.redirect).toBe('manual');
    if (body) expect(await new Response(init.body).text()).toBe(body);
    return Response.json({ data: 'ok' }, { headers: { 'Set-Cookie': 'private=1' } });
  });
  vi.stubGlobal('fetch', fetch);
  const res = await onRequest({ request: request(path, { method, body, headers }), env });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ data: 'ok' });
  expect(res.headers.has('set-cookie')).toBe(false);
  expect(res.headers.get('cache-control')).toContain('no-store');
});

it('rejects invalid origins and paths before contacting the upstream', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const ORBIT_API_ORIGIN of [undefined, 'http://panel.example.com', 'https://site.example.com', 'https://panel.example.com/path']) {
    expect((await onRequest({ request: request('user/info'), env: { ORBIT_API_ORIGIN } })).status).toBe(503);
  }
  for (const path of ['admin/config', 'user/x%2fy', 'guest/../admin/config']) {
    expect((await onRequest({ request: request(path), env })).status).toBe(404);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it('preserves API errors and blocks redirects and HTML', async () => {
  for (const [response, status] of [
    [Response.json({ error: 'expired' }, { status: 401 }), 401],
    [Response.redirect(env.ORBIT_API_ORIGIN), 502],
    [new Response('<html>'), 502]
  ]) {
    vi.stubGlobal('fetch', async () => response);
    const result = await onRequest({ request: request('user/info'), env });
    expect(result.status).toBe(status);
    expect(result.headers.has('location')).toBe(false);
  }
});
