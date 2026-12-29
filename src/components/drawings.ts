'use client';
// "Sketchbook": the artist's own drawings, each paired with the reference it was drawn from.
// Photos are resized in the browser and kept in IndexedDB on this device — nothing is uploaded.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';

export interface Drawing {
  id: string; at: number; ref: RefImage; url: string; width: number; height: number;
  /** Cleaned-up drawings carry a few "boiling" frames that are cycled to make the lines wiggle. */
  frames?: string[];
}
interface Row { id: string; at: number; ref: RefImage; blob: Blob; width: number; height: number; frames?: Blob[] }
/** Result of the clean-up studio: a still image plus optional wiggle frames. */
export interface Artwork { still: Blob; frames: Blob[]; width: number; height: number }

const DB = 'mori', STORE = 'drawings', MAX_SIDE = 1800;

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => { d.close(); resolve(req.result); };
    t.onerror = t.onabort = () => { d.close(); reject(t.error); };
  });
}

/** Decode a camera photo (respecting its EXIF rotation) onto a canvas no larger than `maxSide`. */
export async function loadScaled(file: File, maxSide: number): Promise<HTMLCanvasElement> {
  let source: ImageBitmap | HTMLImageElement, w: number, h: number;
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' });
    w = source.width; h = source.height;
  } catch {
    const el = new Image();
    const u = URL.createObjectURL(file);
    el.src = u;
    await el.decode().finally(() => URL.revokeObjectURL(u));
    source = el; w = el.naturalWidth; h = el.naturalHeight;
  }
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d', { willReadFrequently: true })!.drawImage(source, 0, 0, c.width, c.height);
  return c;
}
export const toJpeg = (c: HTMLCanvasElement, q = 0.88) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode the image.'))), 'image/jpeg', q));

async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const c = await loadScaled(file, MAX_SIDE);
  return { blob: await toJpeg(c, 0.86), width: c.width, height: c.height };
}

export function useDrawings() {
  const [items, setItems] = useState<Drawing[]>([]);
  const [ready, setReady] = useState(false);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    let live = true;
    tx<Row[]>('readonly', (s) => s.getAll())
      .then((rows) => {
        if (!live) return;
        const list = rows.sort((a, b) => b.at - a.at).map(({ blob, frames, ...r }) => ({ ...r, url: URL.createObjectURL(blob), frames: frames?.map((f) => URL.createObjectURL(f)) }));
        urls.current = list.flatMap((d) => [d.url, ...(d.frames ?? [])]);
        setItems(list);
      })
      .catch(() => { /* IndexedDB unavailable (e.g. private mode): the sketchbook stays empty */ })
      .finally(() => live && setReady(true));
    return () => { live = false; urls.current.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  const store = useCallback(async (ref: RefImage, blob: Blob, width: number, height: number, frames?: Blob[]): Promise<Drawing> => {
    // keep only what is needed to show and credit the reference
    const { score: _s, why: _w, role: _r, ...cleanRef } = ref;
    const row: Row = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), ref: cleanRef, blob, width, height, frames: frames?.length ? frames : undefined };
    await tx('readwrite', (s) => s.put(row));
    const d: Drawing = { id: row.id, at: row.at, ref: row.ref, width, height, url: URL.createObjectURL(blob), frames: row.frames?.map((f) => URL.createObjectURL(f)) };
    urls.current.push(d.url, ...(d.frames ?? []));
    setItems((p) => [d, ...p]);
    return d;
  }, []);

  /** Save the photo as it is. */
  const add = useCallback(async (file: File, ref: RefImage) => {
    if (!file.type.startsWith('image/')) throw new Error('Please choose an image.');
    const { blob, width, height } = await shrink(file);
    return store(ref, blob, width, height);
  }, [store]);

  /** Save a cleaned-up, coloured drawing from the studio. */
  const addArt = useCallback((art: Artwork, ref: RefImage) => store(ref, art.still, art.width, art.height, art.frames), [store]);

  const remove = useCallback(async (id: string) => {
    await tx('readwrite', (s) => s.delete(id));
    setItems((p) => { const hit = p.find((d) => d.id === id); if (hit) [hit.url, ...(hit.frames ?? [])].forEach((u) => URL.revokeObjectURL(u)); return p.filter((d) => d.id !== id); });
  }, []);

  return { items, ready, add, addArt, remove };
}
export type DrawingsApi = ReturnType<typeof useDrawings>;
