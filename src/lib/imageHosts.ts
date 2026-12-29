/** Image hosts of the integrated providers. The /api/image proxy serves only these. */
export const IMAGE_HOSTS = [
  'inaturalist-open-data.s3.amazonaws.com', 'static.inaturalist.org', 'upload.wikimedia.org', 'thumb.wikimedia.org',
  'images.metmuseum.org', 'images2.metmuseum.org', 'ids.si.edu', 'www.dl.ndl.go.jp', 'dl.ndl.go.jp', 'api.openverse.org',
  'live.staticflickr.com', 'www.biodiversitylibrary.org',
];
export function isProxiable(url: string): boolean {
  try { const u = new URL(url); return u.protocol === 'https:' && IMAGE_HOSTS.includes(u.hostname); } catch { return false; }
}
