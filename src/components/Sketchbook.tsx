'use client';
import { useEffect, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';
import type { Drawing, DrawingsApi } from './drawings';
import { sourceShort } from './Gallery';
import { Studio } from './Studio';

const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Shows a drawing; cleaned-up drawings cycle their frames so the lines wiggle. */
export function Mine({ d, alt }: { d: Drawing; alt: string }) {
  const [k, setK] = useState(0);
  const frames = d.frames ?? [];
  useEffect(() => {
    if (frames.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setK((x) => (x + 1) % frames.length), 125);
    return () => clearInterval(id);
  }, [frames.length]);
  if (frames.length < 2) return <img src={d.url} alt={alt} loading="lazy" />;
  return <span className="boilstack">{frames.map((u, i) => <img key={u} src={u} alt={i ? '' : alt} style={{ opacity: i === k ? 1 : 0 }} />)}</span>;
}

/** Two buttons: open the phone camera directly, or pick an existing photo. */
export function AddDrawing({ reference, drawings, toast, compact }: { reference: RefImage; drawings: DrawingsApi; toast: (m: string) => void; compact?: boolean }) {
  const cam = useRef<HTMLInputElement>(null), lib = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const busy = Boolean(file);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!f.type.startsWith('image/')) { toast('Please choose an image.'); return; }
    setFile(f); // the studio asks: keep the photo, or clean it up
  };
  return (
    <div className={`add-drawing${compact ? ' compact' : ''}`}>
      {/* `capture` opens the rear camera on phones; desktop browsers fall back to a file picker */}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={take} aria-label="Take a photo of your drawing" />
      <input ref={lib} type="file" accept="image/*" hidden onChange={take} aria-label="Choose a photo of your drawing" />
      <button className="act cam" disabled={busy} onClick={() => cam.current?.click()}>
        <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        Photograph my drawing
      </button>
      <button className="act" disabled={busy} onClick={() => lib.current?.click()}>From photos</button>
      {file && <Studio file={file} reference={reference} drawings={drawings} toast={toast} onDone={() => setFile(null)} />}
    </div>
  );
}

export function Sketchbook({ drawings, onOpenRef, toast }: { drawings: DrawingsApi; onOpenRef: (img: RefImage) => void; toast: (m: string) => void }) {
  const [open, setOpen] = useState<Drawing | null>(null);
  if (!drawings.ready) return <p className="notice muted">Opening your sketchbook…</p>;
  if (!drawings.items.length)
    return <p className="notice muted">Your drawings will live here, each beside the reference it came from. Open any image and choose “Photograph my drawing”.</p>;
  return (
    <>
      <div className="sketchbook">
        {drawings.items.map((d) => (
          <article key={d.id} className="pair">
            <button className="pair-mine" onClick={() => setOpen(d)} aria-label={`Open your drawing of ${d.ref.title}`}>
              <Mine d={d} alt={`Your drawing of ${d.ref.title}`} />
            </button>
            <button className="pair-ref" onClick={() => onOpenRef(d.ref)} aria-label={`Open the reference: ${d.ref.title}`}>
              <img className="ref" src={d.ref.thumb} alt={d.ref.title} loading="lazy" referrerPolicy="no-referrer" />
            </button>
            <div className="pair-text">
              <strong>{d.ref.title}</strong>
              {d.ref.scientificName && d.ref.scientificName !== d.ref.title && <em>{d.ref.scientificName}</em>}
              <span className="card-credit">drawn {day(d.at)} · reference: {d.ref.author} · {d.ref.license.label} · <a href={d.ref.sourceUrl} target="_blank" rel="noreferrer">{sourceShort(d.ref)}</a></span>
            </div>
          </article>
        ))}
      </div>
      {open && <Compare d={open} onClose={() => setOpen(null)} onOpenRef={onOpenRef} onDelete={async () => { await drawings.remove(open.id).catch(() => toast('Could not delete.')); setOpen(null); toast('Drawing removed.'); }} />}
    </>
  );
}

function Compare({ d, onClose, onOpenRef, onDelete }: { d: Drawing; onClose: () => void; onOpenRef: (img: RefImage) => void; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="compare" role="dialog" aria-modal="true" aria-label={`Your drawing and its reference: ${d.ref.title}`}>
      <div className="compare-bar">
        <button className="lb-btn" onClick={onClose} aria-label="Close">✕</button>
        <div className="lb-tools">
          <a className="lb-btn" href={d.url} download={`my-drawing-${d.ref.title.replace(/[^\w]+/g, '-').slice(0, 40)}.jpg`}>Save my photo</a>
          {confirm
            ? <button className="lb-btn on" onClick={onDelete}>Really delete?</button>
            : <button className="lb-btn" onClick={() => setConfirm(true)}>Delete</button>}
        </div>
      </div>
      <div className="compare-stage">
        <figure><div className="compare-mine"><Mine d={d} alt={`Your drawing of ${d.ref.title}`} /></div><figcaption>Your drawing · {day(d.at)}</figcaption></figure>
        <figure>
          <button onClick={() => onOpenRef(d.ref)} aria-label="Open the reference in the viewer"><img className="ref" src={d.ref.full || d.ref.thumb} alt={d.ref.title} referrerPolicy="no-referrer" /></button>
          <figcaption>{d.ref.title} · {d.ref.author} · {d.ref.license.label}</figcaption>
        </figure>
      </div>
    </div>
  );
}
