'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';

const SHORT: Record<string, string> = {
  inaturalist: 'iNaturalist', commons: 'Wikimedia Commons', openverse: 'Openverse', met: 'The Met',
  smithsonian: 'Smithsonian', japansearch: 'Japan Search', bhl: 'BHL',
};
export const sourceShort = (i: RefImage) => SHORT[i.provider] ?? i.sourceName;
const ratio = (i: RefImage) => (i.width && i.height ? Math.min(1.9, Math.max(0.55, i.height / i.width)) : 0.8);

export function Heart({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

interface CardProps {
  img: RefImage;
  fav: boolean;
  onOpen: (img: RefImage) => void;
  onFav: (img: RefImage) => void;
  onBroken?: (id: string) => void;
  /** Optional second action shown on the card (e.g. "dive" in the Rabbit Hole). */
  extra?: { label: string; onClick: (img: RefImage) => void };
  fixed?: boolean;
}

export function Card({ img, fav, onOpen, onFav, onBroken, extra, fixed }: CardProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure className={`card${loaded ? ' is-loaded' : ''}${img.kind === 'illustration' ? ' is-plate' : ''}`}>
      <div className="card-frame" style={fixed ? undefined : { aspectRatio: `1 / ${ratio(img)}` }}>
        <button className="card-open" onClick={() => onOpen(img)} aria-label={`Open ${img.title}`}>
          <img
            className="ref" src={img.thumb} alt={img.scientificName ? `${img.title} (${img.scientificName})` : img.title}
            loading="lazy" decoding="async" referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)} onError={() => onBroken?.(img.id)}
          />
        </button>
        <button className={`card-fav${fav ? ' on' : ''}`} onClick={() => onFav(img)} aria-label={fav ? 'Remove from favourites' : 'Save to favourites'} aria-pressed={fav}>
          <Heart on={fav} />
        </button>
        {extra && <button className="card-extra" onClick={() => extra.onClick(img)}>{extra.label}</button>}
        {img.role && <span className="card-role">{img.role}</span>}
      </div>
      <figcaption>
        <span className="card-title">{img.title}</span>
        {img.scientificName && img.scientificName !== img.title && <em className="card-sci">{img.scientificName}</em>}
        <span className="card-credit">
          {img.author} · <a href={img.license.url} target="_blank" rel="noreferrer license">{img.license.label}</a> ·{' '}
          <a href={img.sourceUrl} target="_blank" rel="noreferrer">{sourceShort(img)}</a>
        </span>
      </figcaption>
    </figure>
  );
}

function useColumns(ref: React.RefObject<HTMLDivElement | null>) {
  const [cols, setCols] = useState(2);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { const w = el.clientWidth; setCols(w < 560 ? 2 : w < 900 ? 3 : w < 1400 ? 4 : 5); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return cols;
}

/**
 * Irregular masonry: images keep their own proportions and are dealt to the
 * shortest column, so appending more (infinite scroll) never reshuffles what
 * is already on the page. Columns start at staggered heights.
 */
export function Masonry({ images, ...card }: { images: RefImage[] } & Omit<CardProps, 'img' | 'fav'> & { favs: Set<string> }) {
  const ref = useRef<HTMLDivElement>(null);
  const cols = useColumns(ref);
  const columns = useMemo(() => {
    const out: RefImage[][] = Array.from({ length: cols }, () => []);
    const h = Array.from({ length: cols }, (_, c) => [0, 0.35, 0.12, 0.5, 0.2][c % 5]);
    for (const img of images) {
      const c = h.indexOf(Math.min(...h));
      out[c].push(img);
      h[c] += ratio(img) + 0.42; // caption allowance
    }
    return out;
  }, [images, cols]);
  const { favs, ...rest } = card;
  return (
    <div className="masonry" ref={ref}>
      {columns.map((col, c) => (
        <div className={`masonry-col col-${c % 5}`} key={c}>
          {col.map((img) => <Card key={img.id} img={img} fav={favs.has(img.id)} {...rest} />)}
        </div>
      ))}
    </div>
  );
}

export function Skeletons({ n = 8 }: { n?: number }) {
  return (
    <div className="skeletons" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" style={{ aspectRatio: `1 / ${[1.2, 0.8, 1.4, 0.7, 1, 1.3, 0.75, 1.1][i % 8]}` }} />)}
    </div>
  );
}

export function SourcesNote({ providers }: { providers: { id: string; name: string; state: string; count?: number; message?: string }[] }) {
  const active = providers.filter((p) => p.state !== 'disabled');
  if (!active.length) return null;
  return (
    <p className="sources-note">
      Sources this round:{' '}
      {active.map((p, i) => (
        <span key={p.id} className={`src src-${p.state}`}>
          {i > 0 && ' · '}
          {p.name}{p.state === 'ok' ? ` ${p.count}` : p.state === 'empty' ? ' —' : ` is resting (${p.message})`}
        </span>
      ))}
    </p>
  );
}
