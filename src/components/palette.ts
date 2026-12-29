'use client';
import { isProxiable } from '@/lib/imageHosts';
import { proxied } from './store';

// ───────── colour palette extraction (canvas, via the same-origin image proxy)
export async function extractPalette(url: string, n = 6): Promise<string[]> {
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

