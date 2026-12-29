// Wikimedia Commons — https://commons.wikimedia.org/w/api.php (MediaWiki Action API)
// Full-text file search (CirrusSearch) + imageinfo/extmetadata for author & licence.
import { fetchJson } from '../http';
import { parseLicense, stripHtml } from '../engine/license';
import { COLOUR_WORDS, SEASON_WORDS } from '../engine/vocab';
import { make, type Provider, type ProviderQuery } from './base';
import type { RefImage } from '../types';

const API = 'https://commons.wikimedia.org/w/api.php';
// Wikimedia serves thumbnails only at a fixed set of widths.
const resize = (thumbUrl: string, w: number) => thumbUrl.replace(/\/\d+px-/, `/${w}px-`);

function phrase(q: ProviderQuery): { text: string; facet: string } {
  if (q.text) return { text: q.text, facet: '' };
  const s = q.seed!;
  // Within Japan, only Japanese phrases are used: English text search cannot be limited to a region.
  const wantJa = Boolean(s.ja?.length) && (q.region === 'japan' || !s.text?.length || q.rnd() < 0.4);
  if (q.region === 'japan' && !wantJa && s.kind === 'photo' && !s.quality) return { text: '', facet: '' };
  const pool = wantJa ? s.ja! : s.text ?? [];
  const text = pool[Math.floor(q.rnd() * pool.length)] ?? s.label;
  let facet = '';
  if (s.quality) return { text, facet };
  if (q.season) facet = wantJa ? SEASON_WORDS[q.season].ja : SEASON_WORDS[q.season].en;
  else if (q.colour && q.rnd() < 0.6) facet = wantJa ? '' : COLOUR_WORDS[q.colour];
  return { text, facet };
}

/** Wikidata statement on Commons files: "Commons quality assessment" = quality image | featured picture. */
const ASSESSED = 'haswbstatement:P6731=Q63348069|P6731=Q63348049';

async function run(search: string, limit: number, offset: number) {
  const p = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*',
    generator: 'search', gsrnamespace: '6', gsrlimit: String(limit), gsroffset: String(offset),
    gsrsearch: `${search} filetype:bitmap filew:>800 -intitle:logo -intitle:map -intitle:diagram`,
    prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime|user', iiurlwidth: '500',
    iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|ImageDescription|ObjectName|Categories|DateTimeOriginal|Credit',
  });
  const d = await fetchJson(`${API}?${p}`, { provider: 'commons', ttl: 900 });
  return (d.query?.pages ?? []) as any[];
}

export const commons: Provider = {
  id: 'commons',
  name: 'Wikimedia Commons',
  enabled: () => true,
  handles: (q) => Boolean(q.text || q.seed?.text?.length || q.seed?.ja?.length),
  async search(q) {
    const { text, facet } = phrase(q);
    if (!text) return [];
    const limit = Math.min(30, Math.max(q.limit, 10));
    // Sample deeper result pages instead of always taking the most "relevant" (popular) files.
    const offset = q.unusual >= 20 ? Math.floor(q.rnd() * 4) * limit : 0;
    let pages: any[];
    if (q.seed?.quality && !q.text) {
      // curated, well-photographed files only; fall back to the open search if the subject has too few
      pages = await run(`${text} ${ASSESSED}`, limit, q.rnd() < 0.5 ? 0 : limit);
      if (pages.length < 4) pages = pages.concat(await run(`${text} ${ASSESSED}`, limit, 0));
      if (pages.length < 3) pages = pages.concat(await run(text, limit, 0));
    } else {
      pages = await run(facet ? `${text} ${facet}` : text, limit, offset);
      if (pages.length < 4 && (facet || offset)) pages = pages.concat(await run(text, limit, 0));
    }

    // CirrusSearch also matches words buried in page wikitext; keep only files whose
    // visible title, description or categories actually mention the subject.
    const pool = q.text ? [q.text] : [...(q.seed?.text ?? []), ...(q.seed?.ja ?? [])];
    const tokens = [...new Set(pool.flatMap((t) => t.toLowerCase().split(/\s+/)).filter((t) => t.length >= 4 || /[^\x00-\x7f]/.test(t)))];
    const relevant = (hay: string) => !tokens.length || tokens.some((t) => hay.includes(t));

    const out: RefImage[] = [];
    const seen = new Set<number>();
    for (const pg of pages) {
      const ii = pg.imageinfo?.[0];
      if (!ii || seen.has(pg.pageid) || !/^image\/(jpeg|png|tiff|webp|gif)/.test(ii.mime || '')) continue;
      seen.add(pg.pageid);
      const m = ii.extmetadata ?? {};
      const license = parseLicense(m.LicenseShortName?.value, m.LicenseUrl?.value);
      if (!license.open) continue;
      if (!relevant(`${pg.title} ${m.ObjectName?.value ?? ''} ${m.ImageDescription?.value ?? ''} ${m.Categories?.value ?? ''}`.toLowerCase())) continue;
      const raw = String(pg.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ');
      // Display sizes are Wikimedia-rendered thumbnails at its standard widths
      // (originals can be tens of megabytes and are rate-limited more strictly).
      const small: string = ii.thumburl || ii.url;
      const scaled = /\/\d+px-/.test(small);
      const step = [1920, 1280, 960].find((w) => ii.width >= w);
      out.push(make({
        provider: 'commons', pid: pg.pageid, q,
        title: stripHtml(m.ObjectName?.value) || raw,
        description: stripHtml(m.ImageDescription?.value) || undefined,
        thumb: small,
        full: scaled && step ? resize(small, step) : small,
        original: ii.url, width: ii.width, height: ii.height,
        author: stripHtml(m.Artist?.value) || ii.user || 'Unknown',
        sourceName: 'Wikimedia Commons', sourceUrl: ii.descriptionurl || `https://commons.wikimedia.org/?curid=${pg.pageid}`,
        license, kind: q.seed?.kind ?? 'photo',
        tags: String(m.Categories?.value || '').split('|').map((c) => c.toLowerCase()).filter((c) => c && !/^(cc-|license|self-published|files|pages|media|uploaded|taken with|quality|featured|valued)/.test(c)).concat(/quality images|featured pictures/i.test(m.Categories?.value || '') ? ['commons quality image'] : []),
        date: stripHtml(m.DateTimeOriginal?.value).slice(0, 10) || undefined,
      }));
    }
    return out;
  },
};
