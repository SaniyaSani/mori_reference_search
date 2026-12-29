'use client';
// Studio: turn a photo of a drawing into clean line art on white paper, with
// "boiling" (wiggling) lines and tap-to-fill colour. Everything runs in the
// browser on typed arrays; nothing is uploaded.
import { useEffect, useRef, useState } from 'react';
import type { RefImage } from '@/lib/types';
import { loadScaled, toJpeg, type Artwork, type DrawingsApi } from './drawings';
import { extractPalette } from './palette';

const WORK_SIDE = 1100, K = 4, FPS = 8;
const PAPER = 0xffffffff, INK = 0xff1c1a19; // ABGR
const hexToU = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n >> 8 & 255) << 8 | (n >> 16 & 255)) >>> 0; };
const BASE = ['#f7bcc8', '#f4a03f', '#f6d55c', '#c9eeae', '#1f9d57', '#7fc8e8', '#2448c9', '#8e6bbf', '#c2456a', '#8a6a47', '#d9d4c7', '#3a3a3a'];

interface Settings { thr: number; gap: number; amp: number; boil: boolean }

function createEngine(cv: HTMLCanvasElement, src: HTMLCanvasElement, S: Settings, onHistory: (undo: boolean, redo: boolean) => void) {
  const W = src.width, H = src.height, N = W * H;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const outImg = ctx.createImageData(W, H), out = new Uint32Array(outImg.data.buffer);
  const alpha = new Uint8Array(N), barrier = new Uint8Array(N), bar2 = new Uint8Array(N);
  const col = new Uint32Array(N), comp = new Uint32Array(N);
  const stack = new Int32Array(N), q = new Int32Array(N), chg = new Int32Array(N), stamp = new Uint32Array(N);
  let stampId = 0, maps: Int32Array[] = [], frame = 0, dirty = true, raf = 0, lastT = 0;
  let hist: { idx: Int32Array; old: Uint32Array; c: number }[] = [], redo: typeof hist = [];

  // grey = darkest of luminance and the weakest channel, so coloured pens count as ink too
  const px = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const gray = new Uint8Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    const lum = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];
    gray[i] = (lum + Math.min(px[j], px[j + 1], px[j + 2])) / 2;
  }

  /* paper brightness estimate: block max → dilate → blur → bilinear; returns gray/paper as 0..255.
     This flattens shadows and uneven light so the page becomes white. */
  const norm = (() => {
    const bs = 8, bw = Math.ceil(W / bs), bh = Math.ceil(H / bs), n = bw * bh;
    const a = new Float32Array(n), b = new Float32Array(n);
    for (let y = 0; y < H; y++) { const r = (y / bs | 0) * bw; for (let x = 0; x < W; x++) { const v = gray[y * W + x], k = r + (x / bs | 0); if (v > a[k]) a[k] = v; } }
    const R = Math.max(3, Math.ceil(Math.max(bw, bh) / 14));
    const pass = (s: Float32Array, d: Float32Array, horiz: boolean, r: number, max: boolean) => {
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        let m = 0, cnt = 0;
        for (let k = -r; k <= r; k++) {
          const xx = horiz ? x + k : x, yy = horiz ? y : y + k;
          if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
          const v = s[yy * bw + xx];
          if (max) { if (v > m) m = v; } else { m += v; cnt++; }
        }
        d[y * bw + x] = max ? m : m / cnt;
      }
    };
    pass(a, b, true, R, true); pass(b, a, false, R, true);
    pass(a, b, true, 2, false); pass(b, a, false, 2, false);
    const o = new Uint8Array(N);
    for (let y = 0; y < H; y++) {
      let fy = (y + .5) / bs - .5; if (fy < 0) fy = 0; let y0 = fy | 0; if (y0 > bh - 2) y0 = Math.max(0, bh - 2); const ty = Math.min(1, fy - y0), y1 = Math.min(bh - 1, y0 + 1);
      for (let x = 0; x < W; x++) {
        let fx = (x + .5) / bs - .5; if (fx < 0) fx = 0; let x0 = fx | 0; if (x0 > bw - 2) x0 = Math.max(0, bw - 2); const tx = Math.min(1, fx - x0), x1 = Math.min(bw - 1, x0 + 1);
        const top = a[y0 * bw + x0] * (1 - tx) + a[y0 * bw + x1] * tx, bot = a[y1 * bw + x0] * (1 - tx) + a[y1 * bw + x1] * tx;
        const bg = Math.max(40, top * (1 - ty) + bot * ty), v = gray[y * W + x] * 255 / bg;
        o[y * W + x] = v > 255 ? 255 : v;
      }
    }
    return o;
  })();

  function compPix(i: number) {
    const a = alpha[i], b = col[i] || PAPER;
    if (a === 0) { comp[i] = b; return; }
    if (a === 255) { comp[i] = INK; return; }
    const ia = 255 - a;
    const r = ((b & 255) * ia + (INK & 255) * a) * 257 + 32768 >> 16;
    const g = ((b >> 8 & 255) * ia + (INK >> 8 & 255) * a) * 257 + 32768 >> 16;
    const bl = ((b >> 16 & 255) * ia + (INK >> 16 & 255) * a) * 257 + 32768 >> 16;
    comp[i] = (0xff000000 | bl << 16 | g << 8 | r) >>> 0;
  }
  function recompAll() { for (let i = 0; i < N; i++) compPix(i); dirty = true; }
  function dilateGap() {
    bar2.set(barrier);
    if (!S.gap) return;
    let a = bar2, b = new Uint8Array(N);
    for (let g = 0; g < S.gap; g++) {
      for (let y = 0; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++)
        b[i] = a[i] | (x > 0 ? a[i - 1] : 0) | (x < W - 1 ? a[i + 1] : 0) | (y > 0 ? a[i - W] : 0) | (y < H - 1 ? a[i + W] : 0);
      const s = a; a = b; b = s;
    }
    if (a !== bar2) bar2.set(a);
  }
  /** Lines: everything darker than the threshold becomes ink, with a soft edge. */
  function extract() {
    const t = S.thr / 100 * 255, soft = 33;
    for (let i = 0; i < N; i++) {
      const v = norm[i]; let a = (t + soft - v) / (2 * soft);
      a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
      alpha[i] = a * 255 + .5; barrier[i] = v < t ? 1 : 0;
    }
    dilateGap(); recompAll();
  }

  /* boiling: K displacement maps; the whole picture is re-sampled through one of them per frame,
     so lines and the colour under them wobble together */
  function buildMaps() {
    maps = []; frame = 0; dirty = true;
    if (!(S.amp > 0)) return;
    const amp = S.amp * Math.max(W, H) / 1100, cell = Math.max(12, Math.round(Math.max(W, H) / 30));
    const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2;
    const x0s = new Int32Array(W), txs = new Float32Array(W);
    for (let x = 0; x < W; x++) { const f = x / cell, x0 = f | 0, t = f - x0; x0s[x] = x0; txs[x] = t * t * (3 - 2 * t); }
    for (let k = 0; k < K; k++) {
      const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
      for (let i = 0; i < gx.length; i++) { gx[i] = (Math.random() * 2 - 1) * amp; gy[i] = (Math.random() * 2 - 1) * amp; }
      const m = new Int32Array(N); let i = 0;
      for (let y = 0; y < H; y++) {
        const f = y / cell, y0 = f | 0; let ty = f - y0; ty = ty * ty * (3 - 2 * ty);
        const r0 = y0 * gw, r1 = r0 + gw;
        for (let x = 0; x < W; x++) {
          const a = r0 + x0s[x], b = r1 + x0s[x], tx = txs[x];
          const dx = (gx[a] + (gx[a + 1] - gx[a]) * tx) * (1 - ty) + (gx[b] + (gx[b + 1] - gx[b]) * tx) * ty;
          const dy = (gy[a] + (gy[a + 1] - gy[a]) * tx) * (1 - ty) + (gy[b] + (gy[b + 1] - gy[b]) * tx) * ty;
          let sx = Math.round(x + dx), sy = Math.round(y + dy);
          if (sx < 0) sx = 0; else if (sx >= W) sx = W - 1;
          if (sy < 0) sy = 0; else if (sy >= H) sy = H - 1;
          m[i++] = sy * W + sx;
        }
      }
      maps.push(m);
    }
  }
  function paint(k: number) {
    if (k >= 0 && maps[k]) { const m = maps[k]; for (let i = 0; i < N; i++) out[i] = comp[m[i]]; }
    else out.set(comp);
    ctx.putImageData(outImg, 0, 0);
  }
  const boiling = () => S.boil && S.amp > 0 && maps.length > 0;
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(t: number) {
    raf = requestAnimationFrame(tick);
    if (boiling() && !still && t - lastT >= 1000 / FPS) { lastT = t; frame = (frame + 1) % maps.length; dirty = true; }
    if (dirty) { dirty = false; paint(boiling() && !still ? frame : -1); }
  }

  function fillAt(x0: number, y0: number, c: number): boolean {
    if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return false;
    let i0 = y0 * W + x0;
    if (bar2[i0]) { // tapped on a line: use the nearest open pixel
      let best = -1;
      for (let r = 1; r <= 8 && best < 0; r++) for (let dy = -r; dy <= r && best < 0; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x >= 0 && y >= 0 && x < W && y < H && !bar2[y * W + x]) { best = y * W + x; break; }
      }
      if (best < 0) return false; i0 = best;
    }
    const id = ++stampId; let sp = 0, nc = 0, qn = 0;
    stack[sp++] = i0; stamp[i0] = id;
    const visit = (j: number) => { if (stamp[j] !== id) { stamp[j] = id; if (bar2[j]) q[qn++] = j; else stack[sp++] = j; } };
    while (sp) {
      const i = stack[--sp], x = i % W; chg[nc++] = i;
      if (x > 0) visit(i - 1); if (x < W - 1) visit(i + 1); if (i >= W) visit(i - W); if (i < N - W) visit(i + W);
    }
    /* run the colour a few pixels under the ink so no pale halo shows at the line edge */
    let qs = 0; const D = S.gap + 4;
    for (let d = 0; d < D; d++) {
      const qe = qn;
      for (; qs < qe; qs++) {
        const i = q[qs], x = i % W; chg[nc++] = i;
        if (d === D - 1) continue;
        const grow = (j: number) => { if (stamp[j] !== id && bar2[j]) { stamp[j] = id; q[qn++] = j; } };
        if (x > 0) grow(i - 1); if (x < W - 1) grow(i + 1); if (i >= W) grow(i - W); if (i < N - W) grow(i + W);
      }
    }
    let n = 0; for (let k = 0; k < nc; k++) if (col[chg[k]] !== c) n++;
    if (!n) return false;
    const idx = new Int32Array(n), old = new Uint32Array(n);
    for (let k = 0, m = 0; k < nc; k++) { const i = chg[k]; if (col[i] !== c) { idx[m] = i; old[m++] = col[i]; col[i] = c; compPix(i); } }
    hist.push({ idx, old, c }); if (hist.length > 40) hist.shift();
    redo = []; dirty = true; onHistory(true, false);
    return true;
  }

  extract(); buildMaps();
  raf = requestAnimationFrame(tick);

  return {
    W, H,
    fill: fillAt,
    setThr() { extract(); },
    setGap() { dilateGap(); },
    setAmp() { buildMaps(); },
    touch() { dirty = true; },
    undo() { const h = hist.pop(); if (!h) return; for (let k = 0; k < h.idx.length; k++) { col[h.idx[k]] = h.old[k]; compPix(h.idx[k]); } redo.push(h); dirty = true; onHistory(hist.length > 0, true); },
    redo() { const h = redo.pop(); if (!h) return; for (let k = 0; k < h.idx.length; k++) { col[h.idx[k]] = h.c; compPix(h.idx[k]); } hist.push(h); dirty = true; onHistory(true, redo.length > 0); },
    /** A still image plus three wiggle frames, exactly as shown. */
    async export(): Promise<Artwork> {
      paint(-1);
      const stillBlob = await toJpeg(cv, 0.9);
      const frames: Blob[] = [];
      if (boiling()) for (let k = 0; k < Math.min(3, maps.length); k++) { paint(k); frames.push(await toJpeg(cv, 0.86)); }
      dirty = true;
      return { still: stillBlob, frames, width: W, height: H };
    },
    destroy() { cancelAnimationFrame(raf); },
  };
}
type Engine = ReturnType<typeof createEngine>;

export function Studio({ file, reference, drawings, toast, onDone }: { file: File; reference: RefImage; drawings: DrawingsApi; toast: (m: string) => void; onDone: () => void }) {
  const [mode, setMode] = useState<'choose' | 'edit'>('choose');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const [colour, setColour] = useState(BASE[0]);
  const [erase, setErase] = useState(false);
  const [refPalette, setRefPalette] = useState<string[]>([]);
  const [S, setS] = useState<Settings>({ thr: 62, gap: 1, amp: 2.2, boil: true });
  const [hist, setHist] = useState({ undo: false, redo: false });
  const [panel, setPanel] = useState(false);
  const [hint, setHint] = useState(true);
  const cv = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null), live = useRef(S);
  const view = useRef({ z: 1, x: 0, y: 0 });

  useEffect(() => { const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);
  useEffect(() => { extractPalette(reference.thumb).then(setRefPalette).catch(() => {}); }, [reference.thumb]);
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; engine.current?.destroy(); }; }, []);

  const keep = async () => {
    setBusy(true);
    try { await drawings.add(file, reference); toast('Added to your sketchbook.'); onDone(); }
    catch (e) { toast((e as Error).message || 'Could not save this photo.'); setBusy(false); }
  };

  const source = useRef<HTMLCanvasElement | null>(null);
  const startEdit = async () => {
    setBusy(true);
    try { source.current = await loadScaled(file, WORK_SIDE); setMode('edit'); }
    catch (e) { toast((e as Error).message || 'Could not read this photo.'); setBusy(false); }
  };
  // build the engine once the editing canvas is on the page
  useEffect(() => {
    if (mode !== 'edit' || !cv.current || !source.current || engine.current) return;
    engine.current = createEngine(cv.current, source.current, live.current, (undo, redo) => setHist({ undo, redo }));
    fit(); setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const fit = () => {
    const e = engine.current, st = stage.current, c = cv.current;
    if (!e || !st || !c) return;
    const k = Math.min((st.clientWidth - 20) / e.W, (st.clientHeight - 20) / e.H);
    c.style.width = `${e.W * k}px`; c.style.height = `${e.H * k}px`;
    apply();
  };
  const apply = () => {
    const v = view.current, c = cv.current;
    if (!c) return;
    v.z = Math.min(8, Math.max(1, v.z));
    if (v.z === 1) { v.x = 0; v.y = 0; }
    c.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`;
  };
  useEffect(() => {
    if (mode !== 'edit' || !stage.current) return;
    const ro = new ResizeObserver(fit);
    ro.observe(stage.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const change = (patch: Partial<Settings>) => {
    Object.assign(live.current, patch); // the engine reads this object directly
    setS({ ...live.current });
    const e = engine.current;
    if (!e) return;
    if ('thr' in patch) e.setThr();
    if ('gap' in patch) e.setGap();
    if ('amp' in patch) e.setAmp();
    if ('boil' in patch) e.touch();
  };

  // one finger: tap to fill, drag to pan when zoomed. two fingers: pinch zoom.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const tap = useRef<{ x: number; y: number; ok: boolean } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) tap.current = { x: e.clientX, y: e.clientY, ok: true };
    else if (pts.current.size === 2) { if (tap.current) tap.current.ok = false; const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.current.z }; }
  };
  const move = (e: React.PointerEvent) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const v = view.current;
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()];
      v.z = pinch.current.z * (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.current.d;
      v.x += (e.clientX - prev.x) / 2; v.y += (e.clientY - prev.y) / 2;
      apply();
    } else if (pts.current.size === 1 && tap.current) {
      if (Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) > 10) tap.current.ok = false;
      if (!tap.current.ok && v.z > 1) { v.x += e.clientX - prev.x; v.y += e.clientY - prev.y; apply(); }
    }
  };
  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    if (pts.current.size < 2) pinch.current = null;
    const t = tap.current, eng = engine.current, c = cv.current;
    if (pts.current.size === 0 && t) {
      tap.current = null;
      if (t.ok && eng && c) {
        const r = c.getBoundingClientRect();
        const done = eng.fill(Math.floor((e.clientX - r.left) / r.width * eng.W), Math.floor((e.clientY - r.top) / r.height * eng.H), erase ? 0 : hexToU(colour));
        if (done) setHint(false);
      }
    }
  };
  const wheel = (e: React.WheelEvent) => { view.current.z *= e.deltaY < 0 ? 1.15 : 1 / 1.15; apply(); };

  const save = async () => {
    const e = engine.current;
    if (!e) return;
    setBusy(true);
    try { await drawings.addArt(await e.export(), reference); toast('Added to your sketchbook.'); onDone(); }
    catch (err) { toast((err as Error).message || 'Could not save the drawing.'); setBusy(false); }
  };

  if (mode === 'choose')
    return (
      <div className="studio choose" role="dialog" aria-modal="true" aria-label="Add your drawing">
        <div className="studio-bar"><button className="lb-btn" onClick={onDone} aria-label="Cancel">✕</button><span>Your drawing of {reference.title}</span></div>
        <div className="studio-preview">{preview && <img src={preview} alt="The photo you took" />}</div>
        <div className="studio-choice">
          <button className="btn primary" onClick={startEdit} disabled={busy}>{busy ? 'Reading the photo…' : 'Clean up, wiggle & colour'}</button>
          <button className="btn" onClick={keep} disabled={busy}>Keep the photo as it is</button>
          <p>Clean-up removes the paper, shadows and background, keeps your lines, lets them tremble like hand-drawn animation, and lets you fill areas with one tap.</p>
        </div>
      </div>
    );

  return (
    <div className="studio" role="dialog" aria-modal="true" aria-label="Clean up and colour your drawing">
      <div className="studio-bar">
        <button className="lb-btn" onClick={onDone} aria-label="Cancel">✕</button>
        <div className="lb-tools">
          <button className="lb-btn" onClick={() => engine.current?.undo()} disabled={!hist.undo} aria-label="Undo">↶</button>
          <button className="lb-btn" onClick={() => engine.current?.redo()} disabled={!hist.redo} aria-label="Redo">↷</button>
          <button className={`lb-btn${panel ? ' on' : ''}`} onClick={() => setPanel((v) => !v)} aria-expanded={panel}>Lines</button>
          <button className="lb-btn save" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>

      <div className="studio-stage" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
        <canvas ref={cv} aria-label="Your cleaned-up drawing. Tap an area to fill it with the chosen colour." />
        {busy && !engine.current && <p className="studio-wait">Finding your lines…</p>}
        {hint && !busy && <p className="studio-hint">Tap an area to colour it · pinch to zoom</p>}
      </div>

      {panel && (
        <div className="studio-panel">
          <label>Line strength<input type="range" min={30} max={90} step={1} value={S.thr} onChange={(e) => change({ thr: +e.target.value })} /><small>raise if lines are missing, lower if paper texture shows</small></label>
          <label>Close gaps<input type="range" min={0} max={5} step={1} value={S.gap} onChange={(e) => change({ gap: +e.target.value })} /><small>raise if colour leaks through breaks in a line</small></label>
          <label>Wiggle<input type="range" min={0} max={6} step={0.2} value={S.amp} onChange={(e) => change({ amp: +e.target.value })} /><small>{S.amp > 0 ? 'how much the lines tremble' : 'still drawing, no wiggle'}</small></label>
        </div>
      )}

      <div className="studio-palette" role="group" aria-label="Colours">
        <button className={`sw eraser${erase ? ' on' : ''}`} onClick={() => setErase(true)} aria-pressed={erase} aria-label="Eraser: tap an area to clear its colour">⌫</button>
        {refPalette.length > 0 && <span className="sw-label">from the reference</span>}
        {refPalette.map((h) => <button key={`r${h}`} className={`sw${!erase && colour === h ? ' on' : ''}`} style={{ background: h }} onClick={() => { setColour(h); setErase(false); }} aria-label={`Colour ${h} from the reference`} aria-pressed={!erase && colour === h} />)}
        {refPalette.length > 0 && <span className="sw-sep" />}
        {BASE.map((h) => <button key={h} className={`sw${!erase && colour === h ? ' on' : ''}`} style={{ background: h }} onClick={() => { setColour(h); setErase(false); }} aria-label={`Colour ${h}`} aria-pressed={!erase && colour === h} />)}
        <label className="sw custom" style={{ background: !erase && !BASE.includes(colour) && !refPalette.includes(colour) ? colour : undefined }} aria-label="Pick any colour">
          <input type="color" value={colour} onChange={(e) => { setColour(e.target.value); setErase(false); }} />＋
        </label>
      </div>
    </div>
  );
}
