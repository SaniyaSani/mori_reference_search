'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';
import { isProxiable } from '@/lib/imageHosts';
import { proxied, type StoreApi } from './store';
import { Heart, sourceShort } from './Gallery';
import type { DrawingsApi } from './drawings';
import { AddDrawing } from './Sketchbook';

// ───────── colour palette extraction (canvas, via the same-origin image proxy)
async function extractPalette(url: string, n = 6): Promise<string[]> {
  if (!isProxiable(url)) return [];
  const img = new Image();
  img.decoding = 'async';
  img.src = proxied(url);
  await img.decode();
  const size = 72;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, size, size);
  const px = g.getImageData(0, 0, size, size).data;
  // coarse histogram (4 bits per channel), then keep well-separated peaks
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < px.length; i += 4) {
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
    const b = bins.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += px[i]; b.g += px[i + 1]; b.b += px[i + 2];
    bins.set(k, b);
  }
  const peaks = [...bins.values()].map((b) => ({ n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n })).sort((a, b) => b.n - a.n);
  const out: typeof peaks = [];
  for (let min = 70; out.length < n && min >= 20; min -= 16)
    for (const p of peaks) {
      if (out.length >= n) break;
      if (out.every((o) => Math.hypot(o.r - p.r, o.g - p.g, o.b - p.b) > min)) out.push(p);
    }
  const lum = (p: { r: number; g: number; b: number }) => 0.299 * p.r + 0.587 * p.g + 0.114 * p.b;
  return out.sort((a, b) => lum(a) - lum(b)).map((p) => '#' + [p.r, p.g, p.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''));
}

// ───────── zoom & pan (wheel, drag, pinch, double-tap)
function useZoom(resetKey: string) {
  const [t, setT] = useState({ s: 1, x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const moved = useRef(false);
  useEffect(() => setT({ s: 1, x: 0, y: 0 }), [resetKey]);

  const clamp = useCallback((s: number, x: number, y: number) => {
    const el = stage.current;
    s = Math.min(8, Math.max(1, s));
    if (!el || s === 1) return { s, x: 0, y: 0 };
    const mx = (el.clientWidth * (s - 1)) / 2, my = (el.clientHeight * (s - 1)) / 2;
    return { s, x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  }, []);
  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => setT((p) => {
    const el = stage.current;
    if (!el) return p;
    const r = el.getBoundingClientRect();
    const ox = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2), oy = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
    const s = Math.min(8, Math.max(1, p.s * factor)), k = s / p.s;
    return clamp(s, ox - (ox - p.x) * k, oy - (oy - p.y) * k);
  }), [clamp]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved.current = false;
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: t.s };
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const prev = pointers.current.get(e.pointerId);
      if (!prev) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2 && pinch.current) {
        const [a, b] = [...pointers.current.values()];
        const s = pinch.current.s * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d);
        moved.current = true;
        setT((p) => clamp(s, p.x, p.y));
      } else if (pointers.current.size === 1) {
        const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) moved.current = true;
        setT((p) => (p.s > 1 ? clamp(p.s, p.x + dx, p.y + dy) : p));
      }
    },
    onPointerUp: (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); if (pointers.current.size < 2) pinch.current = null; },
    onPointerCancel: (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); pinch.current = null; },
    onDoubleClick: (e: React.MouseEvent) => (t.s > 1 ? setT({ s: 1, x: 0, y: 0 }) : zoomAt(2.6, e.clientX, e.clientY)),
  };
  return { t, stage, handlers, zoomAt, reset: () => setT({ s: 1, x: 0, y: 0 }) };
}

interface Props {
  img: RefImage;
  list: RefImage[];
  store: StoreApi;
  drawings: DrawingsApi;
  onSketchbook: () => void;
  onClose: () => void;
  onNavigate: (img: RefImage) => void;
  onSimilar: (img: RefImage) => void;
  onRabbitHole: (img: RefImage) => void;
  onMoodboard: (img: RefImage) => void;
  toast: (msg: string) => void;
}

export function Lightbox({ img, list, store, drawings, onSketchbook, onClose, onNavigate, onSimilar, onRabbitHole, onMoodboard, toast }: Props) {
  const { s, actions } = store;
  const { t, stage, handlers, zoomAt, reset } = useZoom(img.id);
  const root = useRef<HTMLDivElement>(null);
  const [palette, setPalette] = useState<string[] | null | 'none'>(null);
  const [hiRes, setHiRes] = useState(false);
  const [noOriginal, setNoOriginal] = useState(false);
  const [sheet, setSheet] = useState(true);
  const [picking, setPicking] = useState(false);
  const [newName, setNewName] = useState('');
  const idx = list.findIndex((i) => i.id === img.id);
  const fav = s.favourites.includes(img.id);
  const go = useCallback((d: number) => { const n = list[idx + d]; if (n) onNavigate(n); }, [list, idx, onNavigate]);

  useEffect(() => {
    setPalette(null); setHiRes(false); setNoOriginal(false); setPicking(false);
    let live = true;
    extractPalette(img.thumb).then((p) => live && setPalette(p.length ? p : 'none')).catch(() => live && setPalette('none'));
    return () => { live = false; };
  }, [img.id, img.thumb]);
  // once the artist zooms in, switch to the original file for real detail
  useEffect(() => { if (t.s > 1.7 && !noOriginal && img.original && img.original !== img.full) setHiRes(true); }, [t.s, noOriginal, img.original, img.full]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === '+' || e.key === '=') zoomAt(1.4);
      if (e.key === '-') zoomAt(1 / 1.4);
    };
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [onClose, go, zoomAt]);

  const fullscreen = () => {
    const el = root.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().then(() => setSheet(false)).catch(() => toast('Fullscreen is not available in this browser.'));
  };
  const copy = (text: string, done: string) => navigator.clipboard?.writeText(text).then(() => toast(done)).catch(() => toast('Could not copy.'));
  const canDownload = img.license.open;

  return (
    <div className={`lightbox${s.grayscale ? ' gray' : ''}${sheet ? '' : ' sheet-closed'}`} ref={root} role="dialog" aria-modal="true" aria-label={img.title}>
      <div className="lb-stage" ref={stage} {...handlers} style={{ cursor: t.s > 1 ? 'grab' : 'zoom-in' }}>
        <img
          className="ref lb-img" src={hiRes && img.original ? img.original : img.full} alt={img.title} draggable={false} referrerPolicy="no-referrer"
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})` }}
          onError={(e) => { if (hiRes) { setHiRes(false); setNoOriginal(true); } else if (e.currentTarget.src !== img.thumb) e.currentTarget.src = img.thumb; }}
        />
      </div>

      <div className="lb-top">
        <button className="lb-btn" onClick={onClose} aria-label="Close">✕</button>
        <div className="lb-tools">
          <button className="lb-btn" onClick={() => zoomAt(1 / 1.5)} aria-label="Zoom out" disabled={t.s <= 1}>−</button>
          <button className="lb-btn lb-zoom" onClick={reset} aria-label="Reset zoom">{Math.round(t.s * 100)}%</button>
          <button className="lb-btn" onClick={() => zoomAt(1.5)} aria-label="Zoom in">+</button>
          <button className={`lb-btn${s.grayscale ? ' on' : ''}`} onClick={actions.toggleGray} aria-pressed={s.grayscale} title="Study light and shadow">◐</button>
          <button className="lb-btn" onClick={fullscreen} aria-label="Fullscreen">⤢</button>
          <button className="lb-btn" onClick={() => setSheet((v) => !v)} aria-expanded={sheet}>{sheet ? 'Hide notes' : 'Notes'}</button>
        </div>
      </div>
      {idx > 0 && <button className="lb-nav prev" onClick={() => go(-1)} aria-label="Previous">‹</button>}
      {idx >= 0 && idx < list.length - 1 && <button className="lb-nav next" onClick={() => go(1)} aria-label="Next">›</button>}

      {sheet && (
        <aside className="lb-sheet">
          <h2>{img.title}</h2>
          {img.scientificName && img.scientificName !== img.title && <p className="lb-sci">{img.scientificName}</p>}
          {img.recipeLabel && <p className="lb-recipe">{img.recipeLabel}</p>}
          {(img.place || img.date) && <p className="lb-meta">{[img.place, img.date].filter(Boolean).join(' · ')}</p>}
          {!!img.why?.length && <ul className="lb-why">{img.why.map((w) => <li key={w}>{w}</li>)}</ul>}

          <div className="lb-actions">
            <button className={`act${fav ? ' on' : ''}`} onClick={() => actions.toggleFavourite(img)}><Heart on={fav} /> {fav ? 'Saved' : 'Save'}</button>
            <button className="act" onClick={() => setPicking((v) => !v)} aria-expanded={picking}>＋ Collection</button>
            <button className="act" onClick={() => onSimilar(img)}>More like this</button>
            <button className="act" onClick={() => onRabbitHole(img)}>Follow the rabbit hole</button>
            {img.seedId && <button className="act" onClick={() => onMoodboard(img)}>Moodboard from this</button>}
          </div>

          <div className="lb-mine">
            <h3>My drawing</h3>
            {drawings.items.some((d) => d.ref.id === img.id) && (
              <div className="mine-row">
                {drawings.items.filter((d) => d.ref.id === img.id).map((d) => (
                  <button key={d.id} onClick={onSketchbook} aria-label="Open your sketchbook"><img src={d.url} alt="Your drawing from this reference" /></button>
                ))}
              </div>
            )}
            <AddDrawing reference={img} drawings={drawings} toast={toast} />
          </div>

          {picking && (
            <div className="lb-collections">
              {s.collections.map((c) => (
                <label key={c.id}><input type="checkbox" checked={c.ids.includes(img.id)} onChange={() => actions.toggleInCollection(c.id, img)} /> {c.name}</label>
              ))}
              <form onSubmit={(e) => { e.preventDefault(); if (newName.trim()) { actions.createCollection(newName, img); setNewName(''); toast('Collection created.'); } }}>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New collection name" aria-label="New collection name" maxLength={60} />
                <button type="submit" disabled={!newName.trim()}>Create</button>
              </form>
            </div>
          )}

          <div className="lb-palette" aria-label="Colour palette">
            <h3>Palette</h3>
            {palette === null && <span className="muted">reading colours…</span>}
            {palette === 'none' && <span className="muted">Not available for this source.</span>}
            {Array.isArray(palette) && (
              <div className="swatches">
                {palette.map((hex) => (
                  <button key={hex} className="swatch" style={{ background: hex }} onClick={() => copy(hex, `${hex} copied`)} title={`Copy ${hex}`}><span>{hex}</span></button>
                ))}
              </div>
            )}
          </div>

          <div className="lb-credit">
            <h3>Credit</h3>
            <dl>
              <dt>Author</dt><dd>{img.authorUrl ? <a href={img.authorUrl} target="_blank" rel="noreferrer">{img.author}</a> : img.author}</dd>
              <dt>Licence</dt><dd><a href={img.license.url} target="_blank" rel="noreferrer license">{img.license.label}</a>{img.license.attributionRequired ? ' — credit required' : ''}</dd>
              <dt>Source</dt><dd><a href={img.sourceUrl} target="_blank" rel="noreferrer">{sourceShort(img)} — original page ↗</a></dd>
            </dl>
            <div className="lb-links">
              <button className="link" onClick={() => copy(`${img.attribution} — ${img.sourceUrl}`, 'Credit line copied')}>Copy credit line</button>
              {canDownload
                ? isProxiable(img.original || img.full)
                  ? <a className="link" href={proxied(img.original || img.full, img.title, img.full)} download>Download ({img.license.label})</a>
                  : <a className="link" href={img.original || img.full} target="_blank" rel="noreferrer">Open full-size file ↗ ({img.license.label})</a>
                : <span className="muted">Download not permitted by the licence</span>}
            </div>
          </div>

          <div className="lb-hide">
            {img.seedId && <button className="link" onClick={() => { actions.hide(img, 'seed'); toast('Subject hidden. Undo in Library → Hidden.'); onClose(); }}>Hide this kind of subject</button>}
            {img.scientificName && <button className="link" onClick={() => { actions.hide(img, 'taxon'); toast(`${img.scientificName} hidden.`); onClose(); }}>Hide {img.scientificName}</button>}
          </div>
        </aside>
      )}
    </div>
  );
}
