// Orchestrates recipes → provider queries → curation, for every mode.
import type {
  DiscoverRequest, DiscoverResponse, Filters, ProviderId, ProviderStatus, Recipe, RefImage, SessionContext,
} from '../types';
import { cacheGet, cacheSet, pick, ProviderError, providerResting, seeded, shuffle } from '../http';
import { PROVIDERS, PROVIDER_BY_ID, type ProviderQuery } from '../providers';
import { buildRecipe, pickSeeds } from './recipe';
import { dedupe, scoreImage, select } from './rank';
import { ENV_FOR, SEEDS, SEED_BY_ID, type Seed } from './vocab';

class Statuses {
  private m = new Map<ProviderId, ProviderStatus>();
  add(id: ProviderId, state: ProviderStatus['state'], count = 0, message?: string) {
    const prev = this.m.get(id);
    const name = PROVIDER_BY_ID[id].name;
    if (!prev) { this.m.set(id, { id, name, state, count, message }); return; }
    prev.count = (prev.count ?? 0) + count;
    if (state === 'ok' || (prev.state !== 'ok' && state !== 'empty')) { prev.state = state; prev.message = state === 'ok' ? undefined : message; }
  }
  list(): ProviderStatus[] {
    for (const p of PROVIDERS) if (!p.enabled() && !this.m.has(p.id)) this.m.set(p.id, { id: p.id, name: p.name, state: 'disabled', message: p.needsKey ? `optional — set ${p.needsKey}` : 'disabled' });
    return [...this.m.values()];
  }
}

/** Which providers should answer for this subject (at most `max`, skipping any that are resting). */
function plan(seed: Seed, rnd: () => number, max = 2, regional = false): ProviderId[] {
  const able = PROVIDERS.filter((p) => p.enabled() && p.handles({ seed, limit: 1, unusual: 50, rnd }) && !providerResting(p.id)).map((p) => p.id);
  let order: ProviderId[];
  if (seed.kind === 'illustration') order = [...shuffle(able.filter((p) => p !== 'commons' && p !== 'openverse'), rnd), 'commons', 'openverse'];
  else if (seed.taxon && regional) order = ['inaturalist']; // only iNaturalist can truly filter by place
  else if (seed.quality) order = ['inaturalist', 'commons']; // curated photographs from both
  else if (seed.taxon) order = ['inaturalist', ...(rnd() < 0.55 ? (['commons', 'openverse'] as ProviderId[]) : [])];
  else order = rnd() < 0.75 ? ['commons', 'openverse'] : ['openverse', 'commons'];
  const chosen = order.filter((p) => able.includes(p)).slice(0, max);
  return chosen.length || regional ? chosen : able.slice(0, max);
}

async function ask(id: ProviderId, q: ProviderQuery, st: Statuses): Promise<RefImage[]> {
  try {
    const imgs = await PROVIDER_BY_ID[id].search(q);
    st.add(id, imgs.length ? 'ok' : 'empty', imgs.length);
    return imgs;
  } catch (e) {
    const msg = e instanceof ProviderError ? e.message : 'unexpected error';
    st.add(id, /rate-limited|timed out|unreachable|unavailable/.test(msg) ? 'resting' : 'error', 0, msg);
    return [];
  }
}

async function gather(seed: Seed, recipe: Recipe, f: Filters, st: Statuses, limit: number, rnd: () => number, maxProviders = 2): Promise<RefImage[]> {
  const q: ProviderQuery = { seed, recipe, limit, unusual: f.unusual, region: recipe.facets.region, season: recipe.facets.season, colour: f.colour, rnd };
  const lists = await Promise.all(plan(seed, rnd, maxProviders, Boolean(q.region) && Boolean(seed.taxon)).map((id) => ask(id, q, st)));
  return lists.flat().map((i) => scoreImage(i, f));
}

const cleanFilters = (f?: Partial<Filters>): Filters => ({ ...f, unusual: Math.min(100, Math.max(0, Number(f?.unusual ?? 55))) });

// ───────── Discover / Surprise Me / Micro Worlds
export async function discover(req: DiscoverRequest): Promise<DiscoverResponse> {
  const rnd = Math.random;
  const st = new Statuses();
  const f = cleanFilters(req.filters);
  const ctx: SessionContext = req;
  const mode = req.mode ?? 'discover';
  let categories = req.categories ?? [];
  if (mode === 'micro') { categories = ['micro']; f.scale = 'macro'; }
  const count = Math.min(30, Math.max(4, req.count ?? (mode === 'surprise' ? 9 : 18)));

  const recipes: Recipe[] = [];
  let images: RefImage[] = [];
  const used: string[] = [];

  if (mode === 'surprise') {
    // one subject, explored through every provider that knows it
    for (let attempt = 0; attempt < 3 && images.length < 4; attempt++) {
      const [c] = pickSeeds(categories, f, { ...ctx, recentSeeds: [...(ctx.recentSeeds ?? []), ...used] }, 1, rnd);
      if (!c) break;
      used.push(c.seed.id);
      const recipe = buildRecipe(c.seed, f, rnd, c.forceJapan);
      const got = await gather(c.seed, recipe, f, st, 24, rnd, 3);
      if (got.length >= 4 || attempt === 2) { recipes.splice(0, recipes.length, recipe); images = got; }
    }
    return { images: select(images, count, ctx), recipes, providers: st.list() };
  }

  const perRound = 5;
  for (let round = 0; round < 2 && images.length < count; round++) {
    const chosen = pickSeeds(categories, f, { ...ctx, recentSeeds: [...(ctx.recentSeeds ?? []), ...used] }, perRound, rnd);
    if (!chosen.length) break;
    const batch = await Promise.all(chosen.map(async (c) => {
      const recipe = buildRecipe(c.seed, f, rnd, c.forceJapan);
      recipes.push(recipe); used.push(c.seed.id);
      return gather(c.seed, recipe, f, st, 12, rnd);
    }));
    images = dedupe([...images, ...batch.flat()], ctx.seenIds ?? []);
  }
  const chosenImages = select(images, count, ctx, Math.ceil(count / 3));
  // interleave subjects so neighbours in the gallery differ
  return { images: interleave(chosenImages), recipes: recipes.filter((r) => chosenImages.some((i) => i.seedId === r.seedId)), providers: st.list() };
}

function interleave(images: RefImage[]): RefImage[] {
  const groups = new Map<string, RefImage[]>();
  for (const i of images) { const k = i.seedId ?? i.provider; groups.set(k, [...(groups.get(k) ?? []), i]); }
  const lists = [...groups.values()];
  const out: RefImage[] = [];
  for (let r = 0; out.length < images.length; r++) for (const l of lists) if (l[r]) out.push(l[r]);
  return out;
}

// ───────── Moodboard
export interface MoodboardRequest extends SessionContext { categories: DiscoverRequest['categories']; filters: Filters; size?: number; seedId?: string }
export interface MoodboardResponse { title: string; prompt: string; images: RefImage[]; providers: ProviderStatus[] }

export async function moodboard(req: MoodboardRequest): Promise<MoodboardResponse> {
  const rnd = Math.random;
  const st = new Statuses();
  const f = cleanFilters(req.filters);
  const size = Math.min(9, Math.max(4, req.size ?? 7));
  const nDetail = Math.max(1, Math.round((size - 1) * 0.4));
  const nContext = Math.max(1, Math.round((size - 1) * 0.3));
  const nTexture = Math.max(1, size - 1 - nDetail - nContext);

  let main: Seed | undefined = req.seedId ? SEED_BY_ID[req.seedId] : undefined;
  let forceJapan = false;
  if (!main) {
    const c = pickSeeds(req.categories ?? [], { ...f, scale: f.scale === 'env' ? undefined : f.scale }, req, 4, rnd).find((x) => x.seed.scale !== 'env') ;
    main = c?.seed ?? pick(SEEDS.filter((s) => s.scale !== 'env'), rnd);
    forceJapan = Boolean(c?.forceJapan);
  }
  const recipe = buildRecipe(main, f, rnd, forceJapan);
  const japan = recipe.facets.region === 'japan';

  const companion = (test: (s: Seed) => boolean, fallback: (s: Seed) => boolean) => {
    const same = SEEDS.filter((s) => s.id !== main!.id && test(s) && s.habitat === main!.habitat);
    const pool = same.length ? same : SEEDS.filter((s) => s.id !== main!.id && fallback(s));
    const jp = pool.filter((s) => s.ja?.length);
    return pick(japan && jp.length ? jp : pool, rnd);
  };
  const isArt = main.kind === 'illustration';
  const envIds = ENV_FOR[main.habitat].filter((id) => id !== main!.id);
  const envSeed = envIds.length
    ? SEED_BY_ID[pick(envIds, rnd)]
    : companion((s) => s.scale === 'env' && s.kind === main!.kind, (s) => (isArt ? s.kind === 'illustration' && s.cats.some((c) => main!.cats.includes(c)) : s.scale === 'env' && s.kind === 'photo'));
  const texSeed = companion((s) => s.cats.includes('textures') && s.id !== envSeed.id, (s) => s.cats.includes('textures') && s.id !== envSeed.id);

  const sub = (s: Seed) => gather(s, buildRecipe(s, f, rnd, japan && Boolean(s.taxon)), f, st, 14, rnd);
  const [mainPool, envPool, texPool] = await Promise.all([gather(main, recipe, f, st, 24, rnd, 3), sub(envSeed), sub(texSeed)]);

  const ctx: SessionContext = { hiddenTaxa: req.hiddenTaxa };
  const mains = select(mainPool, 1 + nDetail, ctx);
  const role = (imgs: RefImage[], r: RefImage['role']) => imgs.map((i) => ({ ...i, role: r }));
  const images = [
    ...role(mains.slice(0, 1), 'main'),
    ...role(mains.slice(1), 'detail'),
    ...role(select(envPool, nContext, ctx), 'context'),
    ...role(select(texPool, nTexture, ctx), 'texture'),
  ];
  // top up from whatever is left if a companion subject came back short
  if (images.length < size) {
    const rest = select([...mainPool, ...envPool, ...texPool], size, { ...ctx, seenIds: images.map((i) => i.id) });
    images.push(...role(rest.slice(0, size - images.length), 'detail'));
  }
  return { title: recipe.label, prompt: recipe.prompt, images, providers: st.list() };
}

// ───────── Visual Rabbit Hole / "more like this"
export interface RelatedRequest extends SessionContext { image: RefImage; depth?: 'similar' | 'wander'; filters?: Filters }
export interface Branch { key: string; label: string; note: string; images: RefImage[] }

export async function related(req: RelatedRequest): Promise<{ branches: Branch[]; providers: ProviderStatus[] }> {
  const rnd = Math.random;
  const st = new Statuses();
  const f = cleanFilters({ ...req.filters, unusual: req.filters?.unusual ?? 60 });
  const img = req.image;
  const seed = img.seedId ? SEED_BY_ID[img.seedId] : undefined;
  const ctx: SessionContext = { seenIds: [img.id, ...(req.seenIds ?? [])], hiddenTaxa: req.hiddenTaxa };
  const base = { limit: 14, unusual: f.unusual, rnd };
  const jobs: { key: string; label: string; note: string; run: () => Promise<RefImage[]> }[] = [];
  const tag = (i: RefImage[]) => i.map((x) => scoreImage({ ...x, seedId: x.seedId ?? img.seedId }, f));

  if (img.taxon && !providerResting('inaturalist')) {
    const t = img.taxon;
    if (['species', 'subspecies', 'variety', 'form', 'hybrid'].includes(t.rank))
      jobs.push({ key: 'species', label: `The same species — ${t.common || t.name}`, note: 'other individuals, other moments', run: async () => tag(await ask('inaturalist', { ...base, taxonId: t.id }, st)) });
    const parent = t.ancestorIds && t.ancestorIds.length > 1 ? t.ancestorIds[t.ancestorIds.length - 2] : undefined;
    if (parent)
      jobs.push({ key: 'relatives', label: 'Close relatives', note: `siblings of ${t.name} in the tree of life`, run: async () => tag(await ask('inaturalist', { ...base, taxonId: parent, withoutTaxonId: t.id }, st)) });
  }
  if (seed) {
    jobs.push({ key: 'subject', label: `More ${seed.label}`, note: 'the same subject, other sources', run: () => gather(seed, buildRecipe(seed, f, rnd), f, st, 14, rnd, 3) });
    if (req.depth !== 'similar') {
      const overlap = (s: Seed) => s.tags.filter((x) => seed.tags.some((y) => x === y || x.split(' ').pop() === y.split(' ').pop())).length;
      const kin = shuffle(SEEDS.filter((s) => s.id !== seed.id && s.kind === seed.kind && overlap(s) > 0), rnd).sort((a, b) => overlap(b) - overlap(a))[0]
        ?? pick(SEEDS.filter((s) => s.id !== seed.id && s.moods.some((m) => seed.moods.includes(m)) && s.cats.some((c) => seed.cats.includes(c))), rnd);
      if (kin) jobs.push({ key: 'form', label: `A similar form — ${kin.label}`, note: `shares: ${kin.tags.filter((x) => seed.tags.some((y) => x.split(' ').pop() === y.split(' ').pop())).join(', ') || 'mood'}`, run: () => gather(kin, buildRecipe(kin, f, rnd), f, st, 12, rnd) });

      const neighbours = SEEDS.filter((s) => s.id !== seed.id && s.id !== kin?.id && s.habitat === seed.habitat && s.kind === 'photo');
      const nb = neighbours.length ? pick(neighbours, rnd) : undefined;
      if (nb) jobs.push({ key: 'habitat', label: `Sharing its habitat — ${nb.label}`, note: 'what lives or lies nearby', run: () => gather(nb, buildRecipe(nb, f, rnd), f, st, 12, rnd) });

      const tex = shuffle(SEEDS.filter((s) => s.cats.includes('textures') && s.id !== seed.id && s.id !== nb?.id && s.id !== kin?.id), rnd).sort((a, b) => Number(b.habitat === seed.habitat) - Number(a.habitat === seed.habitat))[0];
      if (tex) jobs.push({ key: 'texture', label: `A texture to pair with it — ${tex.label}`, note: 'surface studies', run: () => gather(tex, buildRecipe(tex, f, rnd), f, st, 12, rnd) });

      const art = shuffle(SEEDS.filter((s) => s.kind === 'illustration' && s.id !== seed.id && s.cats.some((c) => seed.cats.includes(c))), rnd)[0]
        ?? (seed.kind === 'photo' ? pick(SEEDS.filter((s) => s.kind === 'illustration'), rnd) : undefined);
      if (art) jobs.push({ key: 'art', label: `How artists once drew it — ${art.label}`, note: 'historical illustration', run: () => gather(art, buildRecipe(art, f, rnd), f, st, 12, rnd) });
    }
  } else if (!providerResting('commons')) {
    const text = (img.scientificName || img.title).split(/[·—(,]/)[0].trim().split(' ').slice(0, 4).join(' ');
    jobs.push({ key: 'subject', label: `More like “${text}”`, note: 'text search', run: async () => tag(await ask('commons', { ...base, text }, st)) });
  }

  const results = await Promise.all(jobs.map((j) => j.run()));
  const branches: Branch[] = [];
  const shown = new Set<string>(ctx.seenIds);
  jobs.forEach((j, k) => {
    const images = select(results[k], 6, { ...ctx, seenIds: [...shown] });
    images.forEach((i) => shown.add(i.id));
    if (images.length) branches.push({ key: j.key, label: j.label, note: j.note, images });
  });
  return { branches, providers: st.list() };
}

// ───────── Daily Drawing Challenge (stable for a given date)
export interface Challenge { date: string; title: string; prompt: string; recipe: Recipe; images: RefImage[] }

export async function challenge(date: string): Promise<Challenge> {
  const key = `challenge:${date}`;
  const cached = cacheGet<Challenge>(key);
  if (cached) return cached;
  const rnd = seeded(`mori-${date}`);
  const f: Filters = { unusual: 70 };
  const seed = pick(SEEDS.filter((s) => s.u >= 3 && s.kind === 'photo' && s.scale !== 'env'), rnd);
  const guest = pick(SEEDS.filter((s) => s.id !== seed.id && s.habitat === seed.habitat && s.kind === 'photo'), rnd) ?? seed;
  const recipe = buildRecipe(seed, f, rnd);
  const twist = pick([
    'Let one shape repeat at three different sizes.',
    'Leave a third of the page empty.',
    'Draw it once from memory before you look closely.',
    `Somewhere in the scene, hide a hint of ${guest.label}.`,
    'Use only two values of grey before adding any line.',
    'Make the smallest thing on the page the sharpest.',
  ], rnd);
  const st = new Statuses();
  const pool = await gather(seed, recipe, f, st, 16, Math.random, 2);
  const result: Challenge = { date, title: recipe.label, prompt: `${recipe.prompt} ${twist}`, recipe, images: select(pool, 4) };
  if (result.images.length) cacheSet(key, result, 6 * 3600 * 1000);
  return result;
}
