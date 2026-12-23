// Binary assets. An artifact's public visitors are not served .bin files, so that build ships them as base64 in .json.
export async function bytes(name) {
  const art = import.meta.env.MODE === 'artifact', r = await fetch(import.meta.env.BASE_URL + name + (art ? '.json' : '.bin')); if (!r.ok) throw new Error(name);
  if (!art) return r.arrayBuffer(); const s = atob((await r.json())[0]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer;
}
