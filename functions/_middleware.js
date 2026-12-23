// Gives every page link its preview card. /name says whose mountain it is, and the address follows whatever domain serves the site.
const NAME = /^\/([a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38})\/?$/i;
export async function onRequest({ request, next }) {
  const res = await next(); if (request.method !== 'GET' || !res.headers.get('Content-Type')?.includes('text/html')) return res;
  const { origin, pathname } = new URL(request.url), user = pathname.match(NAME)?.[1], whose = user && (/s$/i.test(user) ? `@${user}'` : `@${user}'s`), title = user ? `Ride ${whose} GitHub year` : 'Fall Line: ride your GitHub year', about = user ? `A year of ${whose} contributions, turned into a mountain. Snowboard down it and beat the clock.` : 'Your GitHub contribution graph becomes a mountain. Snowboard down it, from last year to today.';
  const tags = { 'og:site_name': 'Fall Line', 'og:type': 'website', 'og:title': title, 'og:description': about, 'og:url': origin + (user ? `/${user}` : '/'), 'og:image': `${origin}/og.jpg`, 'og:image:type': 'image/jpeg', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': 'A snowboarder in an orange jacket flying past granite peaks, above a GitHub contribution graph' }, tw = { 'twitter:card': 'summary_large_image', 'twitter:title': title, 'twitter:description': about, 'twitter:image': `${origin}/og.jpg` };
  const html = [...Object.entries(tags).map(([k, v]) => `<meta property="${k}" content="${v}">`), ...Object.entries(tw).map(([k, v]) => `<meta name="${k}" content="${v}">`)].join('\n');
  return new HTMLRewriter().on('head', { element(e) { e.append(html + '\n', { html: true }); } }).on('title', { element(e) { e.setInnerContent(title); } }).on('meta[name=description]', { element(e) { e.setAttribute('content', about); } }).transform(res);
}
