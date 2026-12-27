import type { Colour, ImageKind, License, ProviderId, Recipe, RefImage, Region, Season, TaxonRef } from '../types';
import type { Seed } from '../engine/vocab';
import { creditLine } from '../engine/license';

/** What the engine asks of a provider. Adapters use whichever fields they understand. */
export interface ProviderQuery {
  seed?: Seed;
  recipe?: Recipe;
  limit: number;
  /** 0 familiar … 100 obscure — adapters use it to sample deeper result pages. */
  unusual: number;
  region?: Region;
  season?: Season;
  colour?: Colour;
  /** Direct overrides (Visual Rabbit Hole). */
  taxonId?: number;
  withoutTaxonId?: number;
  text?: string;
  rnd: () => number;
}

export interface Provider {
  id: ProviderId;
  name: string;
  /** Environment variable that must be set, if any. */
  needsKey?: string;
  enabled(): boolean;
  /** Can this provider say anything useful for this query? */
  handles(q: ProviderQuery): boolean;
  search(q: ProviderQuery): Promise<RefImage[]>;
}

export function make(p: {
  provider: ProviderId; pid: string | number; title: string; thumb: string; full: string; original?: string;
  author?: string; authorUrl?: string; sourceName: string; sourceUrl: string; license: License; kind: ImageKind;
  tags?: string[]; width?: number; height?: number; scientificName?: string; description?: string;
  place?: string; date?: string; taxon?: TaxonRef; q: ProviderQuery; attribution?: string;
}): RefImage {
  const author = (p.author || 'Unknown').trim().slice(0, 120);
  const title = (p.title || 'Untitled').trim().slice(0, 160);
  return {
    id: `${p.provider}:${p.pid}`,
    provider: p.provider, title, thumb: p.thumb, full: p.full, original: p.original,
    author, authorUrl: p.authorUrl, sourceName: p.sourceName, sourceUrl: p.sourceUrl, license: p.license,
    attribution: p.attribution || creditLine(title, author, p.license, p.sourceName),
    kind: p.kind, tags: (p.tags ?? []).filter(Boolean).slice(0, 24), width: p.width, height: p.height,
    scientificName: p.scientificName, description: p.description?.slice(0, 400), place: p.place, date: p.date,
    taxon: p.taxon, seedId: p.q.seed?.id, recipeLabel: p.q.recipe?.label,
  };
}

export const https = (u?: string | null) => (u ? u.replace(/^http:\/\//, 'https://') : '');
