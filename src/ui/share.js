// The finish card and everywhere it can go.
import { drawYear, clock } from './graph.js';
import { ART } from '../data/bring.js';
const $ = (id) => document.getElementById(id), W = 1600, H = 900, PAPER = '#f4f7f8', INK = '#10201f', DIM = '#51666a', LIGHT = { levels: ['#d5dfe0', '#9be9a8', '#40c463', '#30a14e', '#216e39'], ridden: '#e8480f', line: INK };
const HOME = 'https://claude.ai/artifact/74inmdXhi8oxPvq5dgUumt', linkFor = (user) => (ART ? HOME : `${location.origin}/${encodeURIComponent(user)}`);
const num = (n) => n.toLocaleString('en-GB');

export async function drawCard(photo, year, r) {
  await document.fonts.load('700 40px "Archivo Variable"').catch(() => {});
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), F = (w, s, st = 'normal') => { g.font = `${w} ${s}px "Archivo Variable"`; g.fontStretch = st; }, M = 36, PH = 536, IW = W - M * 2;
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.roundRect(M, M, IW, PH, 28); g.clip(); const k = Math.max(IW / photo.width, PH / photo.height), pw = photo.width * k, ph = photo.height * k; g.imageSmoothingQuality = 'high'; g.drawImage(photo, M + (IW - pw) / 2, M + (PH - ph) * 0.5, pw, ph);
  const f = g.createLinearGradient(M, 0, M + IW * 0.62, 0); f.addColorStop(0, 'rgba(12,24,44,.66)'); f.addColorStop(1, 'rgba(12,24,44,0)'); g.fillStyle = f; g.fillRect(M, M, IW, PH); g.restore();
  g.fillStyle = '#fff'; F(760, 38, 'expanded'); g.letterSpacing = '-1px'; g.fillText('Fall Line', M + 44, M + 76);
  F(760, 204, 'expanded'); g.letterSpacing = '-11px'; g.fillText(clock(r.time), M + 34, M + PH - 92); g.letterSpacing = '0px';
  F(560, 30); const facts = [year.active ? `${r.days.size} of ${year.active} days ridden` : 'A year of open powder', `${Math.round(r.top * 3.6)} km/h`, r.bestTrick?.name].filter(Boolean); let x = M + 46; for (const t of facts) { g.fillText(t, x, M + PH - 38); x += g.measureText(t).width + 40; }
  const ty = M + PH + 62; g.fillStyle = INK; F(740, 42, 'expanded'); g.letterSpacing = '-1px'; const name = '@' + year.user; g.fillText(name, M + 2, ty); const nw = g.measureText(name).width; g.letterSpacing = '0px'; F(500, 27); g.fillStyle = DIM; g.fillText(`${num(year.total)} contributions`, M + nw + 24, ty);
  if (!ART) { g.textAlign = 'right'; F(600, 27); g.fillStyle = INK; g.fillText(linkFor(year.user).replace(/^https?:\/\//, ''), W - M - 2, ty); g.textAlign = 'left'; }
  drawYear(g, year, { x: M, y: H - M + 2, width: IW, days: r.days, line: r.line, stroke: 5, look: LIGHT }); return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

let card = null, turn = 0; const say = (t) => { $('sh-note').textContent = t; };
const copyCard = () => navigator.clipboard.write([new ClipboardItem({ 'image/png': card.blob })]);
export async function makeCard(photo, year, ride) {
  const mine = ++turn; dropCard(false); const blob = await drawCard(photo, year, ride); if (mine !== turn) return;
  const link = linkFor(year.user), whose = /s$/i.test(year.user) ? `${year.user}'` : `${year.user}'s`, text = `I just snowboarded down ${whose} GitHub year in ${clock(ride.time)}. Beat my time:`, u = encodeURIComponent(link), t = encodeURIComponent(text), both = encodeURIComponent(`${text} ${link}`);
  card = { blob, url: URL.createObjectURL(blob), link, text, file: new File([blob], `fall-line-${year.user}.png`, { type: 'image/png' }) };
  for (const id of ['card-img', 'sh-img']) { $(id).src = card.url; $(id).alt = `Finish card: @${year.user}, ${clock(ride.time)}`; }
  const to = { x: `https://x.com/intent/post?text=${t}&url=${u}`, whatsapp: `https://wa.me/?text=${both}`, linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, telegram: `https://t.me/share/url?url=${u}&text=${t}`, reddit: `https://www.reddit.com/submit?url=${u}&title=${encodeURIComponent(text.replace(/ Beat.*/, ''))}`, facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}` };
  for (const a of document.querySelectorAll('#sh-to a')) a.href = to[a.dataset.to];
  let sheet = false; try { sheet = matchMedia('(pointer: coarse)').matches && navigator.canShare({ files: [card.file] }); } catch { /* no share sheet here */ } $('sh-native').hidden = !sheet; $('card').classList.add('on');
}
export function dropCard(bump = true) { if (bump) turn++; $('card').classList.remove('on'); if ($('share').open) $('share').close(); if (card) URL.revokeObjectURL(card.url); card = null; }
export const sharing = () => $('share').open;

export function wireShare({ press, save }) {
  const D = $('share'), open = () => { if (!card) return; press(); say(''); D.showModal(); };
  $('card').onclick = $('share-open').onclick = open; $('sh-close').onclick = () => D.close(); D.addEventListener('click', (e) => { if (e.target === D) D.close(); });
  $('save').onclick = () => { save(card.file.name, async () => card.blob); };
  $('sh-link').onclick = () => navigator.clipboard.writeText(card.link).then(() => say('Link copied'), () => say(card.link));
  $('sh-copy').onclick = () => copyCard().then(() => say('Card copied'), () => say('This browser cannot copy images. Save it instead'));
  $('sh-native').onclick = () => navigator.share({ files: [card.file], text: `${card.text} ${card.link}` }).catch(() => {});
  // A share link cannot carry a picture, so on a computer the card goes to the clipboard first, ready to paste.
  $('sh-to').addEventListener('click', async (e) => {
    const a = e.target.closest('a'); if (!a || ART || matchMedia('(pointer: coarse)').matches) return; e.preventDefault(); const ok = await copyCard().then(() => true, () => false), w = window.open(a.href, '_blank'); if (w) w.opener = null;
    say(!w ? 'Your browser blocked the new tab. Allow pop-ups and try again' : ok ? `Card copied. Paste it into your post with ${/Mac/.test(navigator.platform) ? '\u2318' : 'Ctrl '}V` : 'Save the card, then add it to your post');
  });
}
