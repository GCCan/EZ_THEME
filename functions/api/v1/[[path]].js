// Only the Pages runtime receives the upstream. Never derive it from a request.
const fail = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  if (!/^\/api\/v1\/(guest|passport|user)\/[\w-]+(?:\/[\w-]+)*$/.test(url.pathname)) return fail(404);
  if (!['GET', 'POST'].includes(request.method)) return fail(405);

  let upstream;
  try {
    upstream = new URL(env.ORBIT_API_ORIGIN);
    if (upstream.protocol !== 'https:' || upstream.hostname === url.hostname ||
        upstream.origin + '/' !== upstream.href) return fail(503);
  } catch {
    return fail(503);
  }
  upstream.pathname = url.pathname;
  upstream.search = url.search;
  const headers = new Headers();
  for (const name of ['Accept', 'Accept-Language', 'Authorization', 'Content-Type', 'User-Agent']) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  try {
    const response = await fetch(upstream.href, {
      method: request.method, headers, body: request.body, redirect: 'manual',
      cf: { cacheEverything: false, cacheTtl: 0 }
    });
    // Checkout URLs belong in JSON. Never forward credentials through redirects.
    if (response.status >= 300 && response.status < 400) return fail(502);
    const type = response.headers.get('Content-Type') || '';
    if (!type.toLowerCase().includes('application/json') && response.status !== 204) return fail(502);
    return new Response(response.body, {
      status: response.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch {
    return fail(502);
  }
}
