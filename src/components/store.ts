'use client';
// All user data lives in the browser (localStorage): favourites, collections,
// moodboards, hidden subjects, filters and a short memory of what was shown.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CategoryId, Filters, RefImage, SessionContext } from '@/lib/types';

export interface Collection { id: string; name: string; ids: string[] }
export interface SavedBoard { id: string; title: string; prompt: string; images: RefImage[]; at: number }
export interface Store {
  categories: CategoryId[];
  filters: Filters;
  grayscale: boolean;
  /** 'auto' follows the device setting. */
  theme: 'auto' | 'light' | 'dark';
  /** Every image referenced by favourites or collections, by id. */
  saved: Record<string, RefImage>;
  favourites: string[];
  collections: Collection[];
  boards: SavedBoard[];
  hiddenSeeds: string[];
  hiddenTaxa: string[];
  recentSeeds: string[];
  recentTaxa: string[];
  seenIds: string[];
  challengeOpen: boolean;
}

const KEY = 'mori.v1';
export const DEFAULTS: Store = {
  categories: [], filters: { unusual: 55 }, grayscale: false, theme: 'auto', saved: {}, favourites: [], collections: [], boards: [],
  hiddenSeeds: [], hiddenTaxa: [], recentSeeds: [], recentTaxa: [], seenIds: [], challengeOpen: true,
};
const uid = () => Math.random().toString(36).slice(2, 10);

export function useStore() {
  const [s, setS] = useState<Store>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const ref = useRef(s);
  ref.current = s;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setS({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch { /* private mode or corrupted data: start fresh */ }
    setReady(true);
  }, []);

  // 'auto' removes the attribute so the CSS media query decides
  useEffect(() => {
    if (!ready) return;
    const el = document.documentElement;
    if (s.theme === 'auto') el.removeAttribute('data-theme'); else el.setAttribute('data-theme', s.theme);
  }, [ready, s.theme]);

  const update = useCallback((fn: (prev: Store) => Store) => {
    setS((prev) => {
      const next = fn(prev);
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or unavailable */ }
      return next;
    });
  }, []);

  /** Drop stored image records nobody references any more. */
  const prune = (st: Store): Store => {
    const used = new Set([...st.favourites, ...st.collections.flatMap((c) => c.ids)]);
    return { ...st, saved: Object.fromEntries(Object.entries(st.saved).filter(([id]) => used.has(id))) };
  };

  const actions = {
    setCategories: (categories: CategoryId[]) => update((p) => ({ ...p, categories })),
    setFilters: (filters: Filters) => update((p) => ({ ...p, filters })),
    toggleGray: () => update((p) => ({ ...p, grayscale: !p.grayscale })),
    setTheme: (theme: Store['theme']) => update((p) => ({ ...p, theme })),
    setChallengeOpen: (challengeOpen: boolean) => update((p) => ({ ...p, challengeOpen })),
    toggleFavourite: (img: RefImage) => update((p) => p.favourites.includes(img.id)
      ? prune({ ...p, favourites: p.favourites.filter((x) => x !== img.id) })
      : { ...p, favourites: [img.id, ...p.favourites], saved: { ...p.saved, [img.id]: img } }),
    createCollection: (name: string, img?: RefImage) => update((p) => ({
      ...p,
      collections: [{ id: uid(), name: name.trim().slice(0, 60) || 'Untitled collection', ids: img ? [img.id] : [] }, ...p.collections],
      saved: img ? { ...p.saved, [img.id]: img } : p.saved,
    })),
    toggleInCollection: (cid: string, img: RefImage) => update((p) => prune({
      ...p,
      saved: { ...p.saved, [img.id]: img },
      collections: p.collections.map((c) => c.id !== cid ? c : { ...c, ids: c.ids.includes(img.id) ? c.ids.filter((x) => x !== img.id) : [img.id, ...c.ids] }),
    })),
    renameCollection: (cid: string, name: string) => update((p) => ({ ...p, collections: p.collections.map((c) => c.id === cid ? { ...c, name: name.trim().slice(0, 60) || c.name } : c) })),
    deleteCollection: (cid: string) => update((p) => prune({ ...p, collections: p.collections.filter((c) => c.id !== cid) })),
    saveBoard: (title: string, prompt: string, images: RefImage[]) => update((p) => ({ ...p, boards: [{ id: uid(), title, prompt, images, at: Date.now() }, ...p.boards].slice(0, 40) })),
    deleteBoard: (id: string) => update((p) => ({ ...p, boards: p.boards.filter((b) => b.id !== id) })),
    hide: (img: RefImage, what: 'seed' | 'taxon') => update((p) => what === 'seed' && img.seedId
      ? { ...p, hiddenSeeds: [...new Set([...p.hiddenSeeds, img.seedId])] }
      : img.scientificName ? { ...p, hiddenTaxa: [...new Set([...p.hiddenTaxa, img.scientificName])] } : p),
    unhide: (kind: 'seed' | 'taxon', value: string) => update((p) => kind === 'seed'
      ? { ...p, hiddenSeeds: p.hiddenSeeds.filter((x) => x !== value) } : { ...p, hiddenTaxa: p.hiddenTaxa.filter((x) => x !== value) }),
    /** Remember what was shown, so the next rounds avoid repeating it. */
    remember: (images: RefImage[]) => update((p) => ({
      ...p,
      seenIds: [...p.seenIds, ...images.map((i) => i.id)].slice(-350),
      recentSeeds: [...p.recentSeeds, ...new Set(images.map((i) => i.seedId).filter(Boolean) as string[])].slice(-36),
      recentTaxa: [...p.recentTaxa, ...images.map((i) => (i.scientificName ?? '').split(' ')[0].toLowerCase()).filter(Boolean)].slice(-60),
    })),
    forgetHistory: () => update((p) => ({ ...p, seenIds: [], recentSeeds: [], recentTaxa: [] })),
  };

  const context = useCallback((): SessionContext => {
    const c = ref.current;
    return { seenIds: c.seenIds, recentSeeds: c.recentSeeds, recentTaxa: c.recentTaxa, hiddenSeeds: c.hiddenSeeds, hiddenTaxa: c.hiddenTaxa };
  }, []);

  return { s, ready, actions, context };
}
export type StoreApi = ReturnType<typeof useStore>;

export async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'The request failed.');
  return data as T;
}
/** `fallback` is tried by the proxy if the first URL is unavailable (e.g. a rate-limited original). */
export const proxied = (url: string, downloadName?: string, fallback?: string) =>
  `/api/image?u=${encodeURIComponent(url)}${downloadName ? `&dl=${encodeURIComponent(downloadName)}` : ''}${fallback && fallback !== url ? `&f=${encodeURIComponent(fallback)}` : ''}`;
