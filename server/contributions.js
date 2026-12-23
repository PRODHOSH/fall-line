// Reads the public contribution calendar GitHub shows on every profile page. No token needed.
const NAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const cache = new Map();
const TTL = 10 * 60 * 1000;

export class ContributionError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

export function parseCalendar(html) {
  const tips = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)/g)) {
    const n = m[2].trim().match(/^([\d,]+)\s+contribution/);
    tips.set(m[1], n ? Number(n[1].replace(/,/g, '')) : 0);
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td[^>]*ContributionCalendar-day[^>]*>/g)) {
    const date = tag.match(/data-date="([\d-]+)"/)?.[1];
    const level = tag.match(/data-level="(\d)"/)?.[1];
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    if (date && level) days.push({ date, level: Number(level), count: tips.get(id) ?? Number(level) });
  }
  return days.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function getContributions(user) {
  if (!NAME.test(user ?? '')) throw new ContributionError('invalid', 400);
  const key = user.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;

  let res;
  try {
    res = await fetch(`https://github.com/users/${encodeURIComponent(user)}/contributions`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'text/html' },
      signal: AbortSignal.timeout(9000),
    });
  } catch { throw new ContributionError('unreachable', 502); }
  if (res.status === 404) throw new ContributionError('notfound', 404);
  if (res.status === 429) throw new ContributionError('busy', 429);
  if (!res.ok) throw new ContributionError('unreachable', 502);

  const days = parseCalendar(await res.text());
  if (days.length < 300) throw new ContributionError('nograph', 404);
  const data = { user, total: days.reduce((n, d) => n + d.count, 0), days };
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), data });
  return data;
}

export async function handle(req, res) {
  const user = new URL(req.url, 'http://local').searchParams.get('user');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  try {
    const data = await getContributions(user);
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800');
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch (e) {
    res.statusCode = e.status ?? 500;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: e.code ?? 'unknown' }));
  }
}
