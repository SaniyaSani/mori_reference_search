import { NextResponse } from 'next/server';
import { rateLimit } from './http';

/** Wraps a route handler with per-client rate limiting, body parsing and uniform errors. */
export function handler<T>(fn: (body: any, req: Request) => Promise<T>) {
  return async (req: Request) => {
    const wait = rateLimit(req);
    if (wait) return NextResponse.json({ error: `Too many requests — try again in ${wait}s.` }, { status: 429, headers: { 'Retry-After': String(wait) } });
    try {
      const body = req.method === 'POST' ? await req.json().catch(() => ({})) : Object.fromEntries(new URL(req.url).searchParams);
      // keep client-supplied context bounded
      for (const k of ['seenIds', 'recentSeeds', 'recentTaxa', 'hiddenSeeds', 'hiddenTaxa', 'categories'])
        if (Array.isArray(body[k])) body[k] = body[k].slice(-400).map(String);
      return NextResponse.json(await fn(body, req), { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      console.error('[mori]', e);
      return NextResponse.json({ error: 'Something went wrong while gathering references.' }, { status: 500 });
    }
  };
}
