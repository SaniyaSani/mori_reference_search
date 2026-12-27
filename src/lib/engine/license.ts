import type { License } from '../types';

const CC_URL: Record<string, string> = {
  cc0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  pdm: 'https://creativecommons.org/publicdomain/mark/1.0/',
};

/**
 * Parse any provider's licence string / URL into a normalised License.
 * Anything that is not clearly CC0, public domain, CC BY or CC BY-SA is
 * returned as `other` with open=false and is never shown — an openly
 * accessible image is not assumed to be reusable.
 */
export function parseLicense(raw?: string | null, url?: string | null): License {
  const s = `${raw ?? ''} ${url ?? ''}`.toLowerCase().replace(/_/g, '-');
  const version = (s.match(/\b([1-4]\.[0-9])\b/) ?? [])[1];
  const v = version ? ` ${version}` : '';
  const restricted = /\b(nc|nd)\b|noncommercial|noderiv|-nc|-nd|all rights|copyright(ed)?\b(?! free)/.test(s);

  if (/cc0|cc-zero|publicdomain\/zero|no rights reserved/.test(s))
    return { code: 'cc0', label: 'CC0', url: url || CC_URL.cc0, open: true, attributionRequired: false };
  if (/\bpdm\b|public domain|publicdomain\/mark|\bpd\b|^pd-| pd-|no known copyright|no restrictions/.test(s) && !restricted)
    return { code: 'pdm', label: 'Public domain', url: url || CC_URL.pdm, open: true, attributionRequired: false };
  if (restricted)
    return { code: 'other', label: (raw || 'Restricted').trim(), url: url || undefined, open: false, attributionRequired: true };
  if (/by-sa|bysa|sharealike/.test(s))
    return {
      code: 'cc-by-sa', label: `CC BY-SA${v}`, open: true, attributionRequired: true,
      url: url || `https://creativecommons.org/licenses/by-sa/${version ?? '4.0'}/`,
    };
  if (/\bcc[- ]?by\b|licenses\/by\/|^by$|\bby\b/.test(s.trim()))
    return {
      code: 'cc-by', label: `CC BY${v}`, open: true, attributionRequired: true,
      url: url || `https://creativecommons.org/licenses/by/${version ?? '4.0'}/`,
    };
  return { code: 'other', label: (raw || 'Unknown licence').trim(), url: url || undefined, open: false, attributionRequired: true };
}

export function creditLine(title: string, author: string, license: License, source: string): string {
  const who = author && author !== 'Unknown' ? ` by ${author}` : '';
  return `“${title}”${who} — ${license.label}, via ${source}`;
}

export function stripHtml(s?: string | null): string {
  if (!s) return '';
  return s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
