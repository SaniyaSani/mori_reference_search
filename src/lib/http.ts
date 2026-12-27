// Server-side fetch helper shared by all provider adapters:
// in-memory TTL cache, per-provider request spacing (rate limiting),
// timeouts, and a small circuit breaker so one unavailable provider
// never blocks the rest of the page.
import type { ProviderId } from './types';

const CONTACT = process.env.MORI_CONTACT || 'https://github.com/your-name/mori';
export const USER_AGENT = `MORI-WildReferenceExplorer/0.1 (${CONTACT})`;

// ---------- cache ----------
interface Entry { at: number; ttl: number; value: unknown }
const g = globalThis as unknown as {
  __moriCache?: Map<string, Entry>;
  __moriGate?: Map<string, { next: number }>;
  __moriBreaker?: Map<string, { until: number; reason: string; fails: number }>;
  __moriHits?: Map<string, number[]>;
};
const cache = (g.__moriCache ??= new Map());
const gate = (g.__moriGate ??= new Map());
const breaker = (g.__moriBreaker ??= new Map());
const MAX_ENTRIES = 800;

export function cacheGet<T>(key: string): T | undefined {
  const e = cache.get(key);
  if (!e) return undefined;
  if (Date.now() - e.at > e.ttl) { cache.delete(key); return undefined; }
  cache.delete(key); cache.set(key, e); // LRU touch
  return e.value as T;
}
export function cacheSet(key: string, value: unknown, ttlMs: number) {
  cache.set(key, { at: Date.now(), ttl: ttlMs, value });
  while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
}

// ---------- per-provider spacing ----------
/** Minimum milliseconds between two requests to the same provider. */
const SPACING: Record<ProviderId, number> = {
  inaturalist: 350,   // iNat asks for ≤ 60 req/min
  commons: 250,
  openverse: 600,
  met: 30,            // Met allows 80 req/s
  smithsonian: 300,
  japansearch: 300,
  bhl: 400,
};
async function waitTurn(provider: ProviderId) {
  const slot = gate.get(provider) ?? { next: 0 };
  const now = Date.now();
  const at = Math.max(now, slot.next);
  slot.next = at + SPACING[provider];
  gate.set(provider, slot);
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}

// ---------- circuit breaker ----------
export function providerResting(provider: ProviderId): string | null {
  const b = breaker.get(provider);
  if (b && b.until > Date.now()) return b.reason;
  return null;
}
function trip(provider: ProviderId, reason: string, ms: number) {
  const b = breaker.get(provider) ?? { until: 0, reason, fails: 0 };
  b.fails += 1; b.reason = reason; b.until = Date.now() + ms;
  breaker.set(provider, b);
}

export class ProviderError extends Error {
  constructor(public provider: ProviderId, message: string, public status?: number) { super(message); }
}

interface Opts {
  provider: ProviderId;
  /** Cache lifetime in seconds. 0 disables caching (used for random-order queries). */
  ttl?: number;
  headers?: Record<string, string>;
  timeoutMs?: number;
  method?: 'GET' | 'POST';
  body?: string;
}

export async function fetchJson<T = any>(url: string, opts: Opts): Promise<T> {
  const { provider, ttl = 600, timeoutMs = 9000 } = opts;
  const key = `${opts.method ?? 'GET'} ${url} ${opts.body ?? ''}`;
  if (ttl > 0) {
    const hit = cacheGet<T>(key);
    if (hit !== undefined) return hit;
  }
  const resting = providerResting(provider);
  if (resting) throw new ProviderError(provider, resting);

  await waitTurn(provider);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: opts.method ?? 'GET',
      body: opts.body,
      headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT, Accept: 'application/json', ...opts.headers },
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (res.status === 429) {
      const retry = Number(res.headers.get('retry-after')) || 90;
      trip(provider, 'rate-limited by the provider', Math.min(retry, 900) * 1000);
      throw new ProviderError(provider, 'rate-limited by the provider', 429);
    }
    if (res.status === 401 || res.status === 403) {
      trip(provider, 'credentials rejected', 10 * 60_000);
      throw new ProviderError(provider, 'credentials rejected', res.status);
    }
    if (!res.ok) {
      if (res.status >= 500) trip(provider, `temporarily unavailable (${res.status})`, 45_000);
      throw new ProviderError(provider, `HTTP ${res.status}`, res.status);
    }
    const text = await res.text();
    let json: T;
    try { json = JSON.parse(text) as T; } catch {
      throw new ProviderError(provider, 'unexpected non-JSON response');
    }
    breaker.delete(provider);
    if (ttl > 0) cacheSet(key, json, ttl * 1000);
    return json;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    const aborted = (err as Error)?.name === 'AbortError';
    trip(provider, aborted ? 'timed out' : 'unreachable', 30_000);
    throw new ProviderError(provider, aborted ? 'timed out' : 'unreachable');
  } finally {
    clearTimeout(timer);
  }
}

// ---------- per-client rate limit for our own API routes ----------
const hits = (g.__moriHits ??= new Map());
const WINDOW = 60_000;
const LIMIT = Number(process.env.MORI_RATE_LIMIT_PER_MIN || 40);

/** Returns seconds to wait if the caller is over the limit, otherwise 0. */
export function rateLimit(req: Request): number {
  const ip = (req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const now = Date.now();
  const list = ((hits.get(ip) ?? []) as number[]).filter((t) => now - t < WINDOW);
  if (list.length >= LIMIT) { hits.set(ip, list); return Math.ceil((WINDOW - (now - list[0])) / 1000); }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return 0;
}

/** Deterministic PRNG (mulberry32) so daily challenges are stable for a date. */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T,>(arr: readonly T[], rnd: () => number = Math.random): T => arr[Math.floor(rnd() * arr.length)];
export function shuffle<T>(arr: readonly T[], rnd: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
