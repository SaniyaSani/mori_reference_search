// Metadata-based artistic curation: scoring, near-duplicate removal and
// diversity-aware selection. No image pixels are analysed here, so the
// signals are the subject, its rarity, annotations, resolution, shape and
// the words in titles, tags and descriptions.
//
// A vision model can be plugged in later by re-scoring `RefImage.score`
// after `scoreImage` (see README → "Optional vision ranking").
import type { Filters, RefImage, SessionContext } from '../types';
import { MOOD_WORDS, SEED_BY_ID } from './vocab';

const LEX = {
  silhouette: ['silhouette', 'profile', 'horn', 'antler', 'spread', 'wings', 'skeleton', 'skull', 'outline', 'backlit'],
  geometry: ['spiral', 'radial', 'symmetry', 'hexagon', 'lattice', 'web', 'coil', 'pattern', 'network', 'whorl', 'concentric'],
  texture: ['texture', 'bark', 'moss', 'lichen', 'scales', 'gills', 'pores', 'rust', 'cracked', 'weathered', 'venation', 'grain', 'fur', 'feather'],
  anatomy: ['macro', 'close-up', 'closeup', 'detail', 'microscope', 'microscopy', 'head', 'eye', 'wing', 'leg', 'antenna', 'dorsal', 'ventral', 'lateral', 'larva', 'pupa', 'nymph', 'molt', 'exuvia', 'egg'],
  behaviour: ['feeding', 'mating', 'hatching', 'emerging', 'molting', 'moulting', 'nest', 'hunting', 'resting', 'camouflage', 'carrying', 'eating', 'laying', 'roost', 'guarding', 'prey', 'gall', 'leafmine', 'construction', 'track', 'flowering', 'fruiting'],
  atmosphere: ['fog', 'mist', 'dew', 'rain', 'night', 'dusk', 'dawn', 'backlit', 'frost', 'snow', 'shadow', 'light', 'glow', 'reflection', 'autumn', 'winter'],
  junk: ['logo', 'map', 'chart', 'diagram', 'icon', 'flag', 'stamp', 'banknote', 'coin', 'poster', 'advert', 'selfie', 'portrait of', 'group photo', 'screenshot', 'signboard', 'souvenir', 'postcard', 'tourist', 'wedding', 'festival', 'mascot', 'watermark', 'stock photo', 'shutterstock', 'product', 'packaging', 'building exterior', 'aerial view of city'],
};
const RX = new Map<string, RegExp>();
const rx = (w: string) => RX.get(w) ?? (RX.set(w, new RegExp(`(^|[^a-z])${w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}`)), RX.get(w)!);
/** Counts lexicon words that start a word in the text (so "eating" does not match "repeating"). */
const hits = (text: string, words: string[]) => words.reduce((n, w) => n + (rx(w).test(text) ? 1 : 0), 0);
const sat = (n: number, k = 2) => Math.min(1, n / k);

export function scoreImage(img: RefImage, f: Filters): RefImage {
  const seed = img.seedId ? SEED_BY_ID[img.seedId] : undefined;
  const text = `${img.title} ${img.description ?? ''} ${img.tags.join(' ')} ${img.place ?? ''}`.toLowerCase();
  const seedWords = (seed?.tags ?? []).join(' ').toLowerCase();
  const why: [number, string][] = [];

  // 1 · unusual subject matter: how obscure the subject is, and how rarely the taxon is photographed
  let unusual = seed ? (seed.u - 1) / 4 : 0.4;
  if (img.taxon?.obsCount != null) {
    const rarity = 1 - Math.min(1, Math.log10(1 + img.taxon.obsCount) / 6); // 1 obs → 1, 1M obs → 0
    unusual = unusual * 0.45 + rarity * 0.55;
    if (img.taxon.obsCount < 800) why.push([rarity, `rarely photographed (${img.taxon.obsCount.toLocaleString('en')} observations)`]);
  }
  // the slider decides whether obscurity is rewarded or familiarity is
  const want = f.unusual / 100;
  const unusualFit = 1 - Math.abs(unusual - want);

  // 2–7 · form signals from the subject's own form vocabulary + words found in the record
  const silhouette = sat(hits(text, LEX.silhouette) + hits(seedWords, ['silhouette', 'horn', 'linear', 'hanging', 'figure']));
  const geometry = sat(hits(text, LEX.geometry) + hits(seedWords, LEX.geometry));
  const texture = sat(hits(text, LEX.texture) + hits(seedWords, ['texture', 'surface', 'skin', 'grain', 'layers', 'scale']));
  const anatomy = sat(hits(text, LEX.anatomy) + (seed?.scale === 'macro' ? 1 : 0));
  const behaviour = sat(hits(text, LEX.behaviour) + (seed?.stage ? 1 : 0), 2);
  const atmosphere = sat(hits(text, LEX.atmosphere) + (f.mood ? hits(text, MOOD_WORDS[f.mood] ?? []) : 0));
  if (behaviour >= 0.5) why.push([behaviour * 0.8, seed?.stage ? `shows a ${seed.stage} stage or trace` : 'natural behaviour']);
  if (geometry >= 0.5) why.push([geometry * 0.6, 'organic geometry']);
  if (texture >= 0.5) why.push([texture * 0.55, 'strong surface texture']);
  if (atmosphere >= 0.5) why.push([atmosphere * 0.5, 'atmospheric light or weather']);
  if (anatomy >= 1) why.push([0.45, seed?.taxon ? 'readable anatomical detail' : 'close-up detail']);

  // 8 · composition proxies: enough pixels to zoom into, and a frame that is not extreme
  let composition = 0.5;
  if (img.width && img.height) {
    const mp = (img.width * img.height) / 1e6, ar = img.width / img.height;
    composition = Math.min(1, 0.25 + mp / 6) * (ar > 3 || ar < 0.33 ? 0.4 : 1);
    if (mp >= 8) why.push([0.3, 'high resolution — good for zooming']);
  }

  // community-assessed photographs are reliably sharp and well composed
  if (text.includes('commons quality image')) { composition = Math.max(composition, 0.9); why.push([0.6, 'assessed as a quality image on Commons']); }
  const junk = hits(text, LEX.junk);
  let score =
    0.24 * unusualFit + 0.1 * silhouette + 0.1 * geometry + 0.1 * texture + 0.11 * anatomy +
    0.11 * behaviour + 0.1 * composition + 0.08 * atmosphere + 0.06 * Math.random();
  score -= 0.3 * junk;
  if (f.colour && text.includes(f.colour)) score += 0.05;
  if (img.tags.includes('dead') && f.mood !== 'eerie' && f.mood !== 'melancholic') score -= 0.08;

  if (seed && seed.u >= 4 && !why.some((w) => w[1].startsWith('rarely'))) why.push([0.5, 'an overlooked subject']);
  return { ...img, score: Math.round(score * 1000) / 1000, why: why.sort((a, b) => b[0] - a[0]).slice(0, 3).map((w) => w[1]) };
}

// ───────── near-duplicate detection
const norm = (s: string) => s.toLowerCase().replace(/\.(jpe?g|png|tiff?)$/, '').replace(/[\d()[\]_\-–.,]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Several keys per image; two images sharing any key are treated as near-duplicates. */
export function dupKeys(img: RefImage): string[] {
  const keys = [img.id, `u:${img.full.split('?')[0]}`];
  // the same observer photographing the same taxon on the same day (a burst)
  if (img.taxon && img.date) keys.push(`b:${img.author}|${img.taxon.id}|${img.date}`);
  // numbered series of files ("Moss on wall 01", "Moss on wall 02")
  const t = norm(img.title);
  if (t.length > 6 && img.provider !== 'inaturalist') keys.push(`t:${img.provider}|${img.author}|${t}`);
  return keys;
}

export function dedupe(images: RefImage[], already: Iterable<string> = []): RefImage[] {
  const seen = new Set<string>(already);
  const out: RefImage[] = [];
  for (const img of images) {
    const keys = dupKeys(img);
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    out.push(img);
  }
  return out;
}

/**
 * Greedy diversity-aware selection (maximal marginal relevance):
 * each pick is penalised for sharing a taxon, subject, author or provider
 * with images already picked or recently shown to this user.
 */
export function select(cands: RefImage[], count: number, ctx: SessionContext = {}, perSeed = 99): RefImage[] {
  const hiddenTaxa = new Set((ctx.hiddenTaxa ?? []).map((x) => x.toLowerCase()));
  const pool = dedupe(cands, ctx.seenIds ?? []).filter((i) => !(i.scientificName && hiddenTaxa.has(i.scientificName.toLowerCase())));
  const tally = new Map<string, number>();
  for (const t of ctx.recentTaxa ?? []) tally.set(`x:${t}`, (tally.get(`x:${t}`) ?? 0) + 0.5);
  const bump = (k: string, by = 1) => tally.set(k, (tally.get(k) ?? 0) + by);
  const genus = (i: RefImage) => (i.scientificName ?? i.title).split(' ')[0].toLowerCase();
  const picked: RefImage[] = [];
  while (picked.length < count && pool.length) {
    let best = 0, bestVal = -Infinity;
    for (let k = 0; k < pool.length; k++) {
      const i = pool[k];
      if ((tally.get(`s:${i.seedId}`) ?? 0) >= perSeed) continue;
      const penalty =
        0.22 * (tally.get(`x:${genus(i)}`) ?? 0) + 0.07 * (tally.get(`s:${i.seedId}`) ?? 0) +
        0.12 * (tally.get(`a:${i.author}`) ?? 0) + 0.015 * (tally.get(`p:${i.provider}`) ?? 0);
      const val = (i.score ?? 0) - penalty;
      if (val > bestVal) { bestVal = val; best = k; }
    }
    if (bestVal === -Infinity) break;
    const [i] = pool.splice(best, 1);
    picked.push(i);
    bump(`x:${genus(i)}`); bump(`s:${i.seedId}`); bump(`a:${i.author}`); bump(`p:${i.provider}`);
  }
  return picked;
}
