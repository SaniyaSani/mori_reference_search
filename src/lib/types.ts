// Shared data model. Every provider adapter normalises its results into RefImage.

export type ProviderId =
  | 'inaturalist'
  | 'commons'
  | 'openverse'
  | 'met'
  | 'smithsonian'
  | 'japansearch'
  | 'bhl';

export type LicenseCode = 'cc0' | 'pdm' | 'cc-by' | 'cc-by-sa' | 'other';

export interface License {
  code: LicenseCode;
  /** Human label, e.g. "CC BY-SA 4.0" or "Public domain". */
  label: string;
  url?: string;
  /** true for CC0 / public domain / CC BY / CC BY-SA. Only open images are shown. */
  open: boolean;
  /** Attribution is legally required (BY / BY-SA). */
  attributionRequired: boolean;
}

export type ImageKind = 'photo' | 'illustration';
export type Scale = 'macro' | 'subject' | 'env';

export interface TaxonRef {
  id: number;
  name: string;
  rank: string;
  common?: string;
  iconic?: string;
  /** Total observations of this taxon on iNaturalist — a proxy for how rarely it is photographed. */
  obsCount?: number;
  ancestorIds?: number[];
}

export interface RefImage {
  /** `${provider}:${providerId}` — globally unique. */
  id: string;
  provider: ProviderId;
  title: string;
  scientificName?: string;
  description?: string;
  thumb: string;
  full: string;
  original?: string;
  width?: number;
  height?: number;
  author: string;
  authorUrl?: string;
  /** Human name of the collection, e.g. "iNaturalist". */
  sourceName: string;
  /** Link to the original record page. */
  sourceUrl: string;
  license: License;
  /** Ready-to-paste credit line. */
  attribution: string;
  kind: ImageKind;
  tags: string[];
  place?: string;
  date?: string;
  taxon?: TaxonRef;
  /** Which vocabulary seed + recipe produced this image. */
  seedId?: string;
  recipeLabel?: string;
  score?: number;
  /** Short human-readable reasons the curation ranked this image up. */
  why?: string[];
  /** Moodboard role. */
  role?: 'main' | 'detail' | 'context' | 'texture';
}

export type CategoryId =
  | 'wildlife' | 'mammals' | 'plants' | 'insects' | 'fungi' | 'herps' | 'birds' | 'micro'
  | 'jpnature' | 'ruraljp' | 'forests' | 'wabisabi' | 'textures' | 'sciillus'
  | 'jpart' | 'hidden' | 'strange';

export type Mood = 'peaceful' | 'mysterious' | 'melancholic' | 'whimsical' | 'eerie' | 'nostalgic';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Colour = 'green' | 'brown' | 'ochre' | 'grey' | 'white' | 'red' | 'blue' | 'black' | 'pink';
export type Region = 'japan' | 'europe' | 'asia' | 'north-america' | 'south-america' | 'africa' | 'oceania';

export interface Filters {
  mood?: Mood;
  season?: Season;
  colour?: Colour;
  scale?: Scale;
  kind?: ImageKind;
  /** 1 simple shapes … 3 intricate. */
  complexity?: 1 | 2 | 3;
  region?: Region;
  /** 0 familiar nature … 100 extremely obscure. */
  unusual: number;
}

export interface Recipe {
  seedId: string;
  /** e.g. "Cicada exuviae · clinging to bark · late summer · Japan" */
  label: string;
  facets: {
    habitat?: string;
    behaviour?: string;
    season?: Season;
    perspective?: string;
    lighting?: string;
    texture?: string;
    region?: Region;
    lifeStage?: string;
  };
  /** A drawing prompt generated from the recipe. */
  prompt: string;
}

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  state: 'ok' | 'empty' | 'error' | 'disabled' | 'resting';
  message?: string;
  count?: number;
}

/** Light context the client sends so the server can avoid repeats. */
export interface SessionContext {
  seenIds?: string[];
  recentSeeds?: string[];
  recentTaxa?: string[];
  hiddenSeeds?: string[];
  hiddenTaxa?: string[];
}

export interface DiscoverRequest extends SessionContext {
  categories: CategoryId[];
  filters: Filters;
  count?: number;
  /** 'surprise' picks a single subject and builds a focused set around it. */
  mode?: 'discover' | 'surprise' | 'micro';
}

export interface DiscoverResponse {
  images: RefImage[];
  recipes: Recipe[];
  providers: ProviderStatus[];
}
