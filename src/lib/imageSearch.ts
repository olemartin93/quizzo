// Keyless image search against two free, openly licensed image libraries.
// Both allow anonymous browser requests (CORS) without an account.
//   • Openverse (openverse.org) — CC-licensed images, mature content filtered out.
//   • Wikimedia Commons — freely licensed media; used as a fallback.

export type ImageProvider = 'openverse' | 'wikimedia';

export const PROVIDER_NAMES: Record<ImageProvider, string> = {
  openverse: 'Openverse',
  wikimedia: 'Wikimedia Commons',
};

export interface ImageResult {
  id: string;
  provider: ImageProvider;
  title: string;
  /** Small preview for the results grid. */
  thumbnail: string;
  /** URLs to try (in order) when downloading the picked image. */
  downloadUrls: string[];
  author: string;
  license: string;
  sourceUrl: string;
}

export class ImageSearchError extends Error {
  override name = 'ImageSearchError';
  constructor(
    message: string,
    readonly rateLimited = false,
  ) {
    super(message);
  }
}

const PAGE_SIZE = 20;
const MAX_QUERY_LENGTH = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');

function https(value: unknown): string {
  const s = str(value);
  try {
    return new URL(s).protocol === 'https:' ? s : '';
  } catch {
    return '';
  }
}

/** Strips HTML (Wikimedia's author field is markup) without ever rendering it. */
export function htmlToText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of doc.querySelectorAll('script, style, noscript, template')) el.remove();
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

async function getJson(url: string, signal: AbortSignal | undefined, headers?: Record<string, string>): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', ...(signal ? { signal } : {}), ...(headers ? { headers } : {}) });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ImageSearchError('Image search is unreachable. Check your internet connection.');
  }
  if (response.status === 429) throw new ImageSearchError('The free search limit has been reached for now.', true);
  if (!response.ok) throw new ImageSearchError(`Image search failed (${response.status}).`);
  try {
    return await response.json();
  } catch {
    throw new ImageSearchError('Image search returned an unexpected response.');
  }
}

// ---------- Openverse ----------

export function openverseUrl(query: string, page = 1): string {
  const params = new URLSearchParams({ q: query, page_size: String(PAGE_SIZE), page: String(page), mature: 'false' });
  return `https://api.openverse.org/v1/images/?${params}`;
}

export function parseOpenverse(data: unknown): ImageResult[] {
  if (!isRecord(data) || !Array.isArray(data['results'])) throw new ImageSearchError('Openverse returned an unexpected response.');
  const results: ImageResult[] = [];
  for (const item of data['results']) {
    if (!isRecord(item)) continue;
    const id = str(item['id']);
    const thumbnail = https(item['thumbnail']);
    const full = https(item['url']);
    if (!id || (!thumbnail && !full)) continue;
    const license = str(item['license']);
    const version = str(item['license_version']);
    const licenseLabel = !license ? '' : license === 'cc0' || license === 'pdm' ? license.toUpperCase() : `CC ${license.toUpperCase()} ${version}`.trim();
    results.push({
      id: `openverse:${id}`,
      provider: 'openverse',
      title: str(item['title']),
      thumbnail: thumbnail || full,
      // The thumbnail is served by Openverse itself (CORS-friendly); originals live on other sites.
      downloadUrls: [thumbnail, full].filter(Boolean),
      author: str(item['creator']),
      license: licenseLabel,
      sourceUrl: https(item['foreign_landing_url']),
    });
  }
  return results;
}

// ---------- Wikimedia Commons ----------

export function wikimediaUrl(query: string, page = 1): string {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: '6',
    gsrlimit: String(PAGE_SIZE),
    gsroffset: String((page - 1) * PAGE_SIZE),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiextmetadatafilter: 'Artist|LicenseShortName|ObjectName',
    iiurlwidth: '800',
  });
  return `https://commons.wikimedia.org/w/api.php?${params}`;
}

export function parseWikimedia(data: unknown): ImageResult[] {
  if (!isRecord(data)) throw new ImageSearchError('Wikimedia returned an unexpected response.');
  const query = data['query'];
  if (query === undefined) return []; // no hits
  if (!isRecord(query) || !Array.isArray(query['pages'])) throw new ImageSearchError('Wikimedia returned an unexpected response.');

  const pages = query['pages'].filter(isRecord).sort((a, b) => Number(a['index'] ?? 0) - Number(b['index'] ?? 0));
  const results: ImageResult[] = [];
  for (const page of pages) {
    const info = Array.isArray(page['imageinfo']) ? page['imageinfo'][0] : undefined;
    if (!isRecord(info)) continue;
    const thumb = https(info['thumburl']);
    const full = https(info['url']);
    if (!thumb && !full) continue;
    const meta = isRecord(info['extmetadata']) ? info['extmetadata'] : {};
    const field = (name: string) => {
      const entry = meta[name];
      return isRecord(entry) ? str(entry['value']) : '';
    };
    const title = htmlToText(field('ObjectName')) || str(page['title']).replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '');
    results.push({
      id: `wikimedia:${String(page['pageid'] ?? title)}`,
      provider: 'wikimedia',
      title,
      thumbnail: thumb || full,
      downloadUrls: [thumb, full].filter(Boolean),
      author: htmlToText(field('Artist')),
      license: htmlToText(field('LicenseShortName')),
      sourceUrl: https(info['descriptionurl']),
    });
  }
  return results;
}

// ---------- Public API ----------

export async function searchProvider(provider: ImageProvider, query: string, page = 1, signal?: AbortSignal): Promise<ImageResult[]> {
  const q = query.trim().slice(0, MAX_QUERY_LENGTH);
  if (!q) return [];
  if (provider === 'openverse') return parseOpenverse(await getJson(openverseUrl(q, page), signal));
  // Wikimedia asks browser clients to identify themselves with this header.
  return parseWikimedia(await getJson(wikimediaUrl(q, page), signal, { 'Api-User-Agent': 'Quizzo/2.0 (browser quiz game)' }));
}

export interface SearchOutcome {
  provider: ImageProvider;
  results: ImageResult[];
  /** Set when the preferred provider failed and we fell back to the other one. */
  fallbackReason: string | null;
}

/** Searches the preferred provider, falling back to the other if it fails. */
export async function searchImages(query: string, preferred: ImageProvider = 'openverse', page = 1, signal?: AbortSignal): Promise<SearchOutcome> {
  const other: ImageProvider = preferred === 'openverse' ? 'wikimedia' : 'openverse';
  try {
    return { provider: preferred, results: await searchProvider(preferred, query, page, signal), fallbackReason: null };
  } catch (error) {
    if (!(error instanceof ImageSearchError)) throw error;
    try {
      const results = await searchProvider(other, query, page, signal);
      return { provider: other, results, fallbackReason: `${PROVIDER_NAMES[preferred]}: ${error.message}` };
    } catch (second) {
      if (!(second instanceof ImageSearchError)) throw second;
      throw new ImageSearchError(`${error.message} ${PROVIDER_NAMES[other]} is unavailable too — try again in a minute, or upload a picture instead.`, error.rateLimited);
    }
  }
}
