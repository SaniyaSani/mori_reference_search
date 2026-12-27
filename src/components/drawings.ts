'use client';
// "Sketchbook": the artist's own drawings, each paired with the reference it was drawn from.
// Photos are resized in the browser and kept in IndexedDB on this device — nothing is uploaded.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';

export interface Drawing { id: string; at: number; ref: RefImage; url: string; width: number; height: number }
interface Row { id: string; at: number; ref: RefImage; blob: Blob; width: number; height: number }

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

/** Downscale a camera photo (respecting its EXIF rotation) to a reasonably small JPEG. */
async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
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
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Could not read this photo.');
  return { blob, width: c.width, height: c.height };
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
        const list = rows.sort((a, b) => b.at - a.at).map(({ blob, ...r }) => ({ ...r, url: URL.createObjectURL(blob) }));
        urls.current = list.map((d) => d.url);
        setItems(list);
      })
      .catch(() => { /* IndexedDB unavailable (e.g. private mode): the sketchbook stays empty */ })
      .finally(() => live && setReady(true));
    return () => { live = false; urls.current.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  const add = useCallback(async (file: File, ref: RefImage): Promise<Drawing> => {
    if (!file.type.startsWith('image/')) throw new Error('Please choose an image.');
    const { blob, width, height } = await shrink(file);
    // keep only what is needed to show and credit the reference
    const { score: _s, why: _w, role: _r, ...cleanRef } = ref;
    const row: Row = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), ref: cleanRef, blob, width, height };
    await tx('readwrite', (s) => s.put(row));
    const d: Drawing = { id: row.id, at: row.at, ref: row.ref, width, height, url: URL.createObjectURL(blob) };
    urls.current.push(d.url);
    setItems((p) => [d, ...p]);
    return d;
  }, []);

  const remove = useCallback(async (id: string) => {
    await tx('readwrite', (s) => s.delete(id));
    setItems((p) => { const hit = p.find((d) => d.id === id); if (hit) URL.revokeObjectURL(hit.url); return p.filter((d) => d.id !== id); });
  }, []);

  return { items, ready, add, remove };
}
export type DrawingsApi = ReturnType<typeof useDrawings>;
