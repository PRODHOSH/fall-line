// Cloudflare Pages Function for /api/contributions?user=name. Nothing is stored: answers are only cached for a while at the edge.
import { getContributions } from '../../server/contributions.js';
const json = (body, status, cache) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache } });

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url), user = url.searchParams.get('user') ?? '', key = new Request(`${url.origin}/api/contributions?user=${encodeURIComponent(user.toLowerCase())}`), hit = await caches.default.match(key); if (hit) return hit;
  try { const res = json(await getContributions(user), 200, 'public, max-age=300, s-maxage=1800'); waitUntil(caches.default.put(key, res.clone())); return res; }
  catch (e) { return json({ error: e.code ?? 'unknown' }, e.status ?? 500, 'no-store'); }
}
