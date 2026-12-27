// Openverse — https://api.openverse.org/v1/ (docs: https://docs.openverse.org/)
// Openly licensed images aggregated from many collections. Works anonymously
// with a low rate limit; set OPENVERSE_CLIENT_ID / OPENVERSE_CLIENT_SECRET for more.
import { fetchJson } from '../http';
import { parseLicense } from '../engine/license';
import { COLOUR_WORDS } from '../engine/vocab';
import { make, type Provider } from './base';
import type { RefImage } from '../types';

const API = 'https://api.openverse.org/v1';
let token: { value: string; exp: number } | null = null;

async function auth(): Promise<Record<string, string>> {
  const id = process.env.OPENVERSE_CLIENT_ID, secret = process.env.OPENVERSE_CLIENT_SECRET;
  if (!id || !secret) return {};
  if (!token || token.exp < Date.now() + 60_000) {
    const d = await fetchJson(`${API}/auth_tokens/token/`, {
      provider: 'openverse', ttl: 0, method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }).toString(),
    });
    token = { value: d.access_token, exp: Date.now() + (d.expires_in ?? 3600) * 1000 };
  }
  return { Authorization: `Bearer ${token.value}` };
}

export const openverse: Provider = {
  id: 'openverse',
  name: 'Openverse',
  enabled: () => process.env.OPENVERSE_DISABLED !== '1',
  handles: (q) => Boolean(q.text || q.seed?.text?.length),
  async search(q) {
    const pool = q.seed?.text ?? [];
    let text = q.text ?? pool[Math.floor(q.rnd() * pool.length)];
    if (!text) return [];
    if (q.colour && !q.text && q.rnd() < 0.5) text += ` ${COLOUR_WORDS[q.colour]}`;
    const p = new URLSearchParams({
      q: text, license: 'cc0,pdm,by,by-sa', page_size: '20', mature: 'false',
      // iNaturalist and Wikimedia are queried directly, with richer metadata.
      excluded_source: 'wikimedia,inaturalist',
      page: String(q.unusual >= 20 ? 1 + Math.floor(q.rnd() * 4) : 1),
    });
    if (q.seed) p.set('category', q.seed.kind === 'illustration' ? 'illustration,digitized_artwork' : 'photograph');
    const d = await fetchJson(`${API}/images/?${p}`, { provider: 'openverse', ttl: 900, headers: await auth() });
    const out: RefImage[] = [];
    for (const r of d.results ?? []) {
      const license = parseLicense(r.license, r.license_url);
      if (!license.open || !r.url) continue;
      if (license.label.startsWith('CC BY') && r.license_version) license.label = `${license.label.replace(/ [\d.]+$/, '')} ${r.license_version}`;
      out.push(make({
        provider: 'openverse', pid: r.id, q,
        title: r.title || text, thumb: r.thumbnail || r.url, full: r.url, original: r.url,
        width: r.width, height: r.height,
        author: r.creator || 'Unknown', authorUrl: r.creator_url || undefined,
        sourceName: `Openverse · ${r.source || r.provider || 'open collection'}`,
        sourceUrl: r.foreign_landing_url || r.detail_url,
        license, kind: q.seed?.kind ?? 'photo', attribution: r.attribution || undefined,
        tags: (r.tags ?? []).map((t: any) => String(t.name || '').toLowerCase()),
      }));
    }
    return out;
  },
};
