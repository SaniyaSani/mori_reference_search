// Query generator: turns categories + filters into concrete "recipes" —
// one subject combined with habitat, behaviour, season, perspective,
// lighting, texture, region and life stage.
import type { CategoryId, Filters, Recipe, SessionContext } from '../types';
import { pick } from '../http';
import { LIGHTING, NATURE_CATS, PERSPECTIVES, REGION_PLACES, SEASON_WORDS, SEEDS, SITUATIONS, type Seed } from './vocab';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Seeds eligible for the chosen categories. "Japanese nature" also pulls in any wild subject, searched within Japan. */
export function seedsFor(categories: CategoryId[]): { seed: Seed; forceJapan: boolean }[] {
  if (!categories.length) return SEEDS.map((seed) => ({ seed, forceJapan: false }));
  const out = new Map<string, { seed: Seed; forceJapan: boolean }>();
  for (const seed of SEEDS) {
    if (seed.cats.some((c) => categories.includes(c))) out.set(seed.id, { seed, forceJapan: false });
  }
  if (categories.includes('jpnature')) {
    const others: CategoryId[] = categories.filter((c) => c !== "jpnature");
    for (const seed of SEEDS) {
      if (out.has(seed.id) && seed.cats.includes('jpnature')) continue;
      const wild = seed.taxon && seed.kind === 'photo' && seed.cats.some((c) => NATURE_CATS.includes(c));
      // With other categories selected, Japan narrows them; alone, it opens every wild subject in Japan.
      if (wild && (!others.length || seed.cats.some((c) => others.includes(c)))) out.set(seed.id, { seed, forceJapan: true });
    }
  }
  return [...out.values()];
}

/** Weighted sampling of subjects honouring filters, the Unusualness slider, hidden subjects and recent history. */
export function pickSeeds(categories: CategoryId[], f: Filters, ctx: SessionContext, n: number, rnd: () => number) {
  const hidden = new Set(ctx.hiddenSeeds ?? []);
  const recent = ctx.recentSeeds ?? [];
  const target = 1 + (4 * Math.min(100, Math.max(0, f.unusual))) / 100;
  let pool = seedsFor(categories).filter((x) => !hidden.has(x.seed.id));

  // Hard filters are applied one at a time and skipped if they would leave almost nothing.
  const narrow = (test: (s: Seed) => boolean) => {
    const next = pool.filter((x) => test(x.seed));
    if (next.length >= Math.min(3, n)) pool = next;
  };
  if (f.kind) narrow((s) => s.kind === f.kind);
  if (f.scale) narrow((s) => s.scale === f.scale);
  if (f.mood) narrow((s) => s.moods.includes(f.mood!));
  if (f.colour) narrow((s) => s.colours.includes(f.colour!));
  if (f.complexity) narrow((s) => Math.abs(s.cx - f.complexity!) <= (f.complexity === 2 ? 0 : 1) && (f.complexity === 2 || s.cx !== 2));
  if (f.region && f.region !== 'japan') narrow((s) => Boolean(s.taxon) && !s.place);
  if (f.region === 'japan') narrow((s) => Boolean(s.taxon || s.ja?.length || s.jps));

  const weights = pool.map(({ seed }) => {
    let w = Math.exp(-((seed.u - target) ** 2) / 1.6);
    const ago = recent.lastIndexOf(seed.id);
    if (ago >= 0) w *= 0.04 + 0.5 * Math.min(1, (recent.length - 1 - ago) / 24);
    return w;
  });
  const chosen: { seed: Seed; forceJapan: boolean }[] = [];
  const usedHabitat = new Map<string, number>();
  for (let i = 0; i < n && pool.length; i++) {
    // discourage several subjects from the same habitat in a single round
    const w = weights.map((x, j) => x / (1 + 1.5 * (usedHabitat.get(pool[j].seed.habitat) ?? 0)));
    let r = rnd() * w.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < w.length - 1 && (r -= w[k]) > 0) k++;
    chosen.push(pool[k]);
    usedHabitat.set(pool[k].seed.habitat, (usedHabitat.get(pool[k].seed.habitat) ?? 0) + 1);
    pool.splice(k, 1); weights.splice(k, 1);
  }
  return chosen;
}

export function buildRecipe(seed: Seed, f: Filters, rnd: () => number, forceJapan = false): Recipe {
  const region = forceJapan ? 'japan' : f.region;
  const season = f.season ?? (seed.kind === 'photo' && rnd() < 0.18 ? pick(['spring', 'summer', 'autumn', 'winter'] as const, rnd) : undefined);
  const mood = f.mood ?? pick(seed.moods, rnd);
  const habitat = pick(SITUATIONS[seed.habitat], rnd);
  const perspective = pick(PERSPECTIVES[seed.scale], rnd);
  const lighting = pick(LIGHTING[mood] ?? LIGHTING.peaceful, rnd);
  const texture = seed.tags.length ? pick(seed.tags, rnd) : undefined;

  const bits = [cap(seed.label)];
  if (seed.kind === 'photo') bits.push(habitat);
  if (season) bits.push(SEASON_WORDS[season].label);
  if (region) bits.push(REGION_PLACES[region].label);

  const focus = [...new Set([texture, ...seed.tags])].filter(Boolean).slice(0, 3) as string[];
  const focusText = focus.length > 1 ? `${focus.slice(0, -1).join(', ')} and ${focus[focus.length - 1]}` : focus[0] ?? 'the overall silhouette';
  const prompt = seed.kind === 'illustration'
    ? `Study ${seed.label} ${habitat}. Borrow the ${focusText}; then redraw one living subject in that manner.`
    : `Draw ${seed.label} ${habitat} — ${perspective}, in ${lighting}. Focus on ${focusText}.`;

  return {
    seedId: seed.id,
    label: bits.join(' · '),
    facets: { habitat, behaviour: seed.stage, season, perspective, lighting, texture, region, lifeStage: seed.stage },
    prompt,
  };
}
