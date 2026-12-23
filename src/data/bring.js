// The Claude artifact build cannot reach GitHub. A few public years ship with it, and anyone
// else's arrives on the clipboard: a copied profile page carries every day of the graph.
import riders from './riders.json';
export const ART = import.meta.env.MODE === 'artifact';
export const FAMOUS = riders.slice(1).map((r) => r.user);
const day = (from, i) => new Date(Date.parse(from + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10);
export function bundled(name) {
  const r = riders.find((q) => q.user.toLowerCase() === name.toLowerCase()); if (!r) return null;
  return { user: r.user, total: r.total, days: r.counts.map((count, i) => ({ date: day(r.from, i), count, level: +r.levels[i] })) };
}
// GitHub leaves the exact counts out of what you copy, so these days carry a level and no number.
export function fromPaste(html, text, typed) {
  const days = []; for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date=[^>]*>/g)) { const date = tag.match(/data-date="(\d{4}-\d\d-\d\d)"/)?.[1], level = tag.match(/data-level="([0-4])"/)?.[1]; if (date && level) days.push({ date, level: +level, count: [0, 1, 4, 9, 16][level] }); }
  if (days.length < 300 || days.length > 380) return null; days.sort((a, b) => (a.date < b.date ? -1 : 1));
  const total = text.match(/([\d,]+)\s+contributions?\s+in/)?.[1], user = html.match(/github\.com\/([a-z\d-]{1,39})\?(?:tab|action|from|to)=/i)?.[1] ?? typed;
  return { user: user || 'you', total: total ? +total.replace(/,/g, '') : days.filter((d) => d.level).length, days, rough: true };
}
export const amount = (c, year) => (year.rough ? ['Open powder', 'Light day', 'Steady day', 'Busy day', 'Big day'][c.level] : c.count ? `${c.count.toLocaleString('en-GB')} contribution${c.count > 1 ? 's' : ''}` : 'Open powder');
