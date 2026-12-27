// Same-origin image proxy. Browsers cannot read pixels from (or force a download of)
// images on other origins, so palette extraction and "Download" go through here.
// Only image hosts of the integrated providers are allowed.
import { rateLimit, USER_AGENT } from '@/lib/http';
import { isProxiable } from '@/lib/imageHosts';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 40 * 1024 * 1024;

export async function GET(req: Request) {
  if (rateLimit(req)) return new Response('Too many requests', { status: 429 });
  const sp = new URL(req.url).searchParams;
  let target: URL;
  try { target = new URL(sp.get('u') || ''); } catch { return new Response('Bad url', { status: 400 }); }
  if (!isProxiable(target.href)) return new Response('Host not allowed', { status: 403 });

  const get = (u: string) => fetch(u, { headers: { 'User-Agent': USER_AGENT }, redirect: 'follow' }).catch(() => null);
  let upstream = await get(target.href);
  const fallback = sp.get('f');
  if (!upstream?.ok && fallback && isProxiable(fallback)) upstream = await get(fallback);
  if (!upstream?.ok || !upstream.body) return new Response('Image unavailable', { status: 502 });
  if (!isProxiable(upstream.url)) return new Response('Redirected to a host that is not allowed', { status: 403 });
  const type = upstream.headers.get('content-type') || '';
  if (!type.startsWith('image/')) return new Response('Not an image', { status: 415 });
  if (Number(upstream.headers.get('content-length') || 0) > MAX_BYTES) return new Response('Image too large', { status: 413 });

  const headers: Record<string, string> = { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' };
  const name = (sp.get('dl') || '').replace(/[^\w .-]+/g, '').slice(0, 80);
  if (name) headers['Content-Disposition'] = `attachment; filename="${name}.${type.split('/')[1].split(';')[0].replace('jpeg', 'jpg')}"`;
  return new Response(upstream.body, { headers });
}
