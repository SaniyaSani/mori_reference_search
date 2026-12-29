// iNaturalist — https://api.inaturalist.org/v1/docs/
// Authentic observation photographs. Taxonomic search by scientific name,
// annotation filters (life stage, evidence of presence), place and month.
// The licence of every individual photo is checked.
import { fetchJson } from '../http';
import { parseLicense } from '../engine/license';
import { REGION_PLACES, SEASON_WORDS } from '../engine/vocab';
import { make, type Provider, type ProviderQuery } from './base';
import type { RefImage } from '../types';

const API = 'https://api.inaturalist.org/v1';
const WEEK = 7 * 24 * 3600;
const KNOWN_PLACES: Record<string, number> = { Japan: 6737, Europe: 97391 };

async function resolveTaxon(name: string): Promise<number | null> {
  const d = await fetchJson(`${API}/taxa?q=${encodeURIComponent(name)}&per_page=10&is_active=true`, { provider: 'inaturalist', ttl: WEEK });
  const rs: any[] = d.results ?? [];
  const exact = rs.find((t) => t.name?.toLowerCase() === name.toLowerCase());
  return (exact ?? rs[0])?.id ?? null;
}

async function resolvePlace(name: string): Promise<number | null> {
  if (KNOWN_PLACES[name]) return KNOWN_PLACES[name];
  const d = await fetchJson(`${API}/places/autocomplete?q=${encodeURIComponent(name)}&per_page=5`, { provider: 'inaturalist', ttl: WEEK });
  const rs: any[] = d.results ?? [];
  const best = rs.find((p) => p.name === name && p.admin_level === -10) ?? rs.find((p) => p.name === name) ?? rs[0];
  return best?.id ?? null;
}

const sized = (squareUrl: string, size: 'medium' | 'large' | 'original') => squareUrl.replace(/\/square\.(\w+)/, `/${size}.$1`);
const STAGES: Record<string, string> = { '1|2': 'adult', '1|4': 'pupa', '1|5': 'nymph', '1|6': 'larva', '1|7': 'egg', '1|8': 'juvenile', '22|23': 'feather', '22|27': 'bone', '22|28': 'molt', '22|29': 'gall', '22|26': 'track', '22|32': 'leafmine', '22|35': 'construction', '12|13': 'flowering', '12|14': 'fruiting', '17|19': 'dead' };

export const inaturalist: Provider = {
  id: 'inaturalist',
  name: 'iNaturalist',
  enabled: () => true,
  handles: (q) => Boolean(q.taxonId || q.seed?.taxon),
  async search(q: ProviderQuery): Promise<RefImage[]> {
    const p = new URLSearchParams({
      photos: 'true',
      photo_license: 'cc0,cc-by,cc-by-sa',
      quality_grade: 'research,needs_id',
      captive: 'false',
      locale: 'en',
      per_page: String(Math.min(30, Math.max(q.limit, 8))),
    });
    const taxonId = q.taxonId ?? (q.seed?.taxon ? await resolveTaxon(q.seed.taxon) : null);
    if (!taxonId) return [];
    p.set('taxon_id', String(taxonId));
    if (q.withoutTaxonId) p.set('without_taxon_id', String(q.withoutTaxonId));
    if (q.seed?.term && !q.taxonId) { p.set('term_id', String(q.seed.term[0])); p.set('term_value_id', String(q.seed.term[1])); }

    const placeName = q.seed?.place ?? (q.region ? REGION_PLACES[q.region]?.place : undefined);
    if (placeName && !q.taxonId) { const pid = await resolvePlace(placeName); if (pid) p.set('place_id', String(pid)); }
    if (q.season && !q.taxonId) p.set('month', SEASON_WORDS[q.season].months);

    // Familiar → well-loved observations. Otherwise a true random sample of
    // everything matching, so rarely seen organisms surface as often as popular ones.
    let ttl = 0;
    // Large animals are mostly photographed from far away; for those, draw from the best-liked observations.
    if (q.seed?.popular && !q.taxonId) { p.set('order_by', 'votes'); p.set('page', String(1 + Math.floor(q.rnd() * (q.unusual >= 60 ? 12 : 6)))); ttl = 300; }
    else if (q.unusual < 20) { p.set('order_by', 'votes'); p.set('page', String(1 + Math.floor(q.rnd() * 4))); ttl = 300; }
    else p.set('order_by', 'random');

    const d = await fetchJson(`${API}/observations?${p}`, { provider: 'inaturalist', ttl });
    const out: RefImage[] = [];
    for (const o of d.results ?? []) {
      const photos: any[] = (o.photos ?? []).filter((ph: any) => !ph.hidden && !(ph.flags?.length) && ph.url);
      const ph = photos[0];
      if (!ph) continue;
      const license = parseLicense(ph.license_code);
      if (!license.open) continue; // each photo carries its own licence
      const t = o.taxon ?? {};
      const stages = (o.annotations ?? []).map((a: any) => STAGES[a.concatenated_attr_val]).filter(Boolean);
      const user = o.user?.name || o.user?.login || 'Unknown';
      out.push(make({
        provider: 'inaturalist', pid: ph.id, q,
        title: t.preferred_common_name || o.species_guess || t.name || 'Unidentified organism',
        scientificName: t.name,
        thumb: sized(ph.url, 'medium'), full: sized(ph.url, 'large'), original: sized(ph.url, 'original'),
        width: ph.original_dimensions?.width, height: ph.original_dimensions?.height,
        author: user, authorUrl: o.user?.login ? `https://www.inaturalist.org/people/${o.user.login}` : undefined,
        sourceName: 'iNaturalist', sourceUrl: o.uri || `https://www.inaturalist.org/observations/${o.id}`,
        license, kind: 'photo',
        attribution: `“${t.preferred_common_name || t.name || 'Observation'}” © ${user} — ${license.label}, via iNaturalist`,
        tags: [t.iconic_taxon_name, t.rank, ...stages, photos.length > 2 ? 'series' : '', o.faves_count > 0 ? 'faved' : ''].map((x) => String(x || '').toLowerCase()),
        description: o.description || undefined,
        place: o.place_guess || undefined, date: o.observed_on || undefined,
        taxon: t.id ? { id: t.id, name: t.name, rank: t.rank, common: t.preferred_common_name, iconic: t.iconic_taxon_name, obsCount: t.observations_count, ancestorIds: t.ancestor_ids } : undefined,
      }));
    }
    return out;
  },
};
