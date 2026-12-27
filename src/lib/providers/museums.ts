// Museum & archive providers:
//  · The Metropolitan Museum of Art Collection API (no key) — https://metmuseum.github.io/
//  · Japan Search, incl. National Diet Library Digital Collections (no key) — https://jpsearch.go.jp/static/developer/en.html
//  · Smithsonian Open Access (free api.data.gov key) — https://edan.si.edu/openaccess/apidocs/
//  · Biodiversity Heritage Library API v3 (free key) — https://www.biodiversitylibrary.org/docs/api3.html
import { fetchJson, shuffle } from '../http';
import { parseLicense } from '../engine/license';
import { make, https, type Provider } from './base';
import type { RefImage } from '../types';

const MONTH = 30 * 24 * 3600;

// ───────── The Met
const MET = 'https://collectionapi.metmuseum.org/public/collection';
export const met: Provider = {
  id: 'met',
  name: 'The Met',
  enabled: () => true,
  handles: (q) => Boolean(q.seed?.met),
  async search(q) {
    const term = q.seed!.met!;
    const p = new URLSearchParams({ q: term, hasImages: 'true', isPublicDomain: 'true' });
    if (q.seed!.cats.includes('jpart')) p.set('departmentId', '6'); // Asian Art
    // v1/search was retired in 2026; v1.1 is the current search endpoint.
    const d = await fetchJson(`${MET}/v1.1/search?${p}`, { provider: 'met', ttl: 6 * 3600 });
    const ids: number[] = d.objectIDs ?? [];
    const depth = q.unusual >= 20 ? 400 : 60;
    const sample = shuffle(ids.slice(0, depth), q.rnd).slice(0, Math.min(q.limit, 10));
    const objs = await Promise.allSettled(sample.map((id) => fetchJson(`${MET}/v1/objects/${id}`, { provider: 'met', ttl: MONTH })));
    const out: RefImage[] = [];
    for (const r of objs) {
      if (r.status !== 'fulfilled') continue;
      const o = r.value;
      if (!o?.isPublicDomain || !o.primaryImageSmall) continue;
      out.push(make({
        provider: 'met', pid: o.objectID, q,
        title: o.title || 'Untitled',
        description: [o.objectDate, o.medium].filter(Boolean).join(' · '),
        thumb: o.primaryImageSmall, full: o.primaryImageSmall, original: o.primaryImage || o.primaryImageSmall,
        author: o.artistDisplayName || o.culture || 'Unknown artist',
        sourceName: 'The Metropolitan Museum of Art', sourceUrl: o.objectURL,
        license: parseLicense('CC0'), kind: 'illustration', date: o.objectDate || undefined,
        tags: [o.classification, o.culture, o.period, ...(o.tags ?? []).map((t: any) => t.term)].map((x) => String(x || '').toLowerCase()),
      }));
    }
    return out;
  },
};

// ───────── Japan Search (cross-search over Japanese archives incl. the National Diet Library)
const JPS = 'https://jpsearch.go.jp/api/item/search/jps-cross';
const JPS_RIGHTS: Record<string, string> = { pdm: 'Public domain', cc0: 'CC0', ccby: 'CC BY', ccbysa: 'CC BY-SA' };
export const japansearch: Provider = {
  id: 'japansearch',
  name: 'Japan Search / NDL',
  enabled: () => true,
  handles: (q) => Boolean(q.seed?.jps),
  async search(q) {
    const size = Math.min(q.limit, 8);
    const p = new URLSearchParams({
      keyword: q.seed!.jps!, size: String(size), 'f-contents': 'thumb', 'f-rights': 'pdm',
      from: String(q.unusual >= 20 ? Math.floor(q.rnd() * 8) * size : 0),
    });
    let d = await fetchJson(`${JPS}?${p}`, { provider: 'japansearch', ttl: 1800 });
    if (!d.list?.length && p.get('from') !== '0') { p.set('from', '0'); d = await fetchJson(`${JPS}?${p}`, { provider: 'japansearch', ttl: 1800 }); }
    const out: RefImage[] = [];
    for (const it of d.list ?? []) {
      const c = it.common ?? {};
      const rights = JPS_RIGHTS[c.contentsRightsType];
      let t0 = https(c.thumbnailUrl?.[0]);
      if (!rights || !t0) continue;
      const iiif = /\/full\/\d+,\/0\/default\.jpg$/.test(t0);
      // NDL albums: the thumbnail is the cover. Read the IIIF manifest and open the book at an inner page instead.
      if (iiif && c.iiifUrl && /R0000001\//.test(t0)) {
        const pages = await fetchJson(https(c.iiifUrl), { provider: 'japansearch', ttl: MONTH })
          .then((m) => (m.sequences?.[0]?.canvases ?? m.items ?? []).length as number).catch(() => 1);
        if (pages >= 6) {
          const frame = 3 + Math.floor(q.rnd() * Math.min(pages - 5, 40));
          t0 = t0.replace('R0000001/', `R${String(frame).padStart(7, '0')}/`);
        }
      }
      out.push(make({
        provider: 'japansearch', pid: `${it.id}${/R0000001\//.test(t0) ? '' : `#${t0.match(/R(\d+)\//)?.[1] ?? ''}`}`, q,
        title: c.title || '無題',
        thumb: iiif ? t0.replace(/\/full\/\d+,\//, '/full/600,/') : t0,
        full: iiif ? t0.replace(/\/full\/\d+,\//, '/full/1400,/') : t0,
        author: (c.contributor ?? [])[0] || 'Unknown',
        sourceName: c.database === 'dignl' ? 'National Diet Library Digital Collections (via Japan Search)' : 'Japan Search',
        sourceUrl: `https://jpsearch.go.jp/item/${it.id}`,
        license: parseLicense(rights), kind: 'illustration',
        date: (c.temporal ?? []).slice(-1)[0], tags: [...(c.category ?? []), ...(it.rdfindex?.type ?? [])],
      }));
    }
    return out;
  },
};

// ───────── Smithsonian Open Access (optional, key required)
export const smithsonian: Provider = {
  id: 'smithsonian',
  name: 'Smithsonian Open Access',
  needsKey: 'SMITHSONIAN_API_KEY',
  enabled: () => Boolean(process.env.SMITHSONIAN_API_KEY),
  handles: (q) => Boolean(q.seed?.si),
  async search(q) {
    const rows = Math.min(q.limit, 12);
    const p = new URLSearchParams({
      q: `${q.seed!.si} AND online_media_type:Images`, rows: String(rows),
      start: String(q.unusual >= 20 ? Math.floor(q.rnd() * 10) * rows : 0),
      api_key: process.env.SMITHSONIAN_API_KEY!,
    });
    const d = await fetchJson(`https://api.si.edu/openaccess/api/v1.0/search?${p}`, { provider: 'smithsonian', ttl: 1800 });
    const out: RefImage[] = [];
    for (const r of d.response?.rows ?? []) {
      const dn = r.content?.descriptiveNonRepeating ?? {};
      const media = (dn.online_media?.media ?? []).find((m: any) => m.type === 'Images' && m.usage?.access === 'CC0');
      if (!media) continue; // only media explicitly marked CC0
      const idsId = media.idsId;
      const sizedUrl = (n: number) => (idsId ? `https://ids.si.edu/ids/deliveryService?id=${encodeURIComponent(idsId)}&max=${n}` : https(media.content));
      const ft = r.content?.freetext ?? {};
      out.push(make({
        provider: 'smithsonian', pid: r.id, q,
        title: r.title || dn.title?.content || 'Untitled',
        thumb: idsId ? sizedUrl(600) : https(media.thumbnail || media.content), full: sizedUrl(1600), original: https(media.content),
        author: ft.name?.[0]?.content || dn.data_source || 'Smithsonian Institution',
        sourceName: `Smithsonian · ${dn.data_source || r.unitCode}`,
        sourceUrl: dn.record_link || dn.guid || 'https://www.si.edu/openaccess',
        license: parseLicense('CC0'), kind: 'illustration',
        tags: [...(r.content?.indexedStructured?.topic ?? []), ...(r.content?.indexedStructured?.object_type ?? [])].map((x: string) => x.toLowerCase()),
      }));
    }
    return out;
  },
};

// ───────── Biodiversity Heritage Library (optional, key required — experimental)
const BHL = 'https://www.biodiversitylibrary.org/api3';
export const bhl: Provider = {
  id: 'bhl',
  name: 'Biodiversity Heritage Library',
  needsKey: 'BHL_API_KEY',
  enabled: () => Boolean(process.env.BHL_API_KEY),
  handles: (q) => Boolean(q.seed?.bhl),
  async search(q) {
    const key = process.env.BHL_API_KEY!;
    const s = new URLSearchParams({ op: 'PublicationSearch', searchterm: q.seed!.bhl!, searchtype: 'F', page: '1', pageSize: '20', format: 'json', apikey: key });
    const found = await fetchJson(`${BHL}?${s}`, { provider: 'bhl', ttl: 24 * 3600 });
    const items: any[] = (found.Result ?? []).filter((r: any) => r.BHLType === 'Item' && r.ItemID);
    const item = items[Math.floor(q.rnd() * Math.min(items.length, 8))];
    if (!item) return [];
    const m = new URLSearchParams({ op: 'GetItemMetadata', id: String(item.ItemID), pages: 't', ocr: 'f', parts: 'f', format: 'json', apikey: key });
    const meta = (await fetchJson(`${BHL}?${m}`, { provider: 'bhl', ttl: MONTH })).Result?.[0];
    if (!meta) return [];
    // Only items BHL itself marks as public domain or openly licensed.
    const license = /creativecommons/.test(meta.LicenseUrl || '')
      ? parseLicense(meta.LicenseUrl, meta.LicenseUrl)
      : /public domain|not in copyright|no known copyright/i.test(`${meta.CopyrightStatus} ${meta.Rights}`) ? parseLicense('Public domain') : parseLicense('unknown');
    if (!license.open) return [];
    const plates: any[] = (meta.Pages ?? []).filter((pg: any) => (pg.PageTypes ?? []).some((t: any) => /illustration|plate|drawing/i.test(t.PageTypeName)));
    return shuffle(plates, q.rnd).slice(0, Math.min(q.limit, 8)).map((pg) => make({
      provider: 'bhl', pid: pg.PageID, q,
      title: `${item.Title || 'Plate'}${pg.PageNumbers?.[0]?.Number ? ` — ${pg.PageNumbers[0].Number}` : ''}`,
      thumb: `https://www.biodiversitylibrary.org/pageimage/${pg.PageID}`.replace('pageimage', 'pagethumb') + ',600,900',
      full: `https://www.biodiversitylibrary.org/pageimage/${pg.PageID}`,
      author: (item.Authors ?? [])[0]?.Name || meta.HoldingInstitution || 'Unknown',
      sourceName: 'Biodiversity Heritage Library', sourceUrl: pg.PageUrl || `https://www.biodiversitylibrary.org/page/${pg.PageID}`,
      license, kind: 'illustration', date: item.PublicationDate || meta.Year, tags: ['plate', 'historical illustration'],
    }));
  },
};
