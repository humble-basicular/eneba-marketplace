// Store filters <-> URL query string.
// The URL is the single source of truth for the store page: every filter change
// writes the URL, and the page reads its state back from it. That makes results
// shareable and lets the back button undo filter changes for free.
// Param names are deliberately the same as GET /api/products, so the API query
// is just the normalised URL query plus perPage.

import type { FacetKey } from '../api/types';

export const SORTS = [
  { value: 'popularity', label: 'Popularity: Most popular' },
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: Low to high' },
  { value: 'price_desc', label: 'Price: High to low' },
  { value: 'newest', label: 'Newest' },
  { value: 'discount', label: 'Biggest discount' },
] as const;
export type Sort = (typeof SORTS)[number]['value'];

export const FACET_KEYS: FacetKey[] = ['type', 'platform', 'region', 'genre'];
export const PER_PAGE = 24;

export type StoreFilters = {
  q: string;
  platform: string[];
  region: string[];
  type: string[];
  genre: string[];
  minPrice: number | null; // cents
  maxPrice: number | null; // cents
  inStock: boolean;
  sort: Sort;
  page: number;
};

const isSort = (v: string | null): v is Sort => SORTS.some((s) => s.value === v);

/** Default sort depends on whether there is a search term (contract: relevance when q set). */
export const defaultSort = (q: string): Sort => (q ? 'relevance' : 'popularity');

const list = (v: string | null) =>
  // Sorted + de-duplicated so "a,b" and "b,a" are the same URL (nicer for caching and sharing).
  [...new Set((v ?? '').split(',').map((s) => s.trim()).filter(Boolean))].sort();

const cents = (v: string | null) => {
  if (v === null || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
};

export function parseFilters(params: URLSearchParams): StoreFilters {
  const q = (params.get('q') ?? '').trim();
  const sortParam = params.get('sort');
  const page = Number(params.get('page'));
  return {
    q,
    platform: list(params.get('platform')),
    region: list(params.get('region')),
    type: list(params.get('type')),
    genre: list(params.get('genre')),
    minPrice: cents(params.get('minPrice')),
    maxPrice: cents(params.get('maxPrice')),
    inStock: params.get('inStock') === '1',
    sort: isSort(sortParam) ? sortParam : defaultSort(q),
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** Builds the browser URL query. Defaults are left out to keep links short. */
export function filtersToParams(f: StoreFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  for (const key of FACET_KEYS) if (f[key].length) p.set(key, [...f[key]].sort().join(','));
  if (f.minPrice !== null) p.set('minPrice', String(f.minPrice));
  if (f.maxPrice !== null) p.set('maxPrice', String(f.maxPrice));
  if (f.inStock) p.set('inStock', '1');
  if (f.sort !== defaultSort(f.q)) p.set('sort', f.sort);
  if (f.page > 1) p.set('page', String(f.page));
  return p;
}

/** Query string for GET /api/products. */
export function filtersToApiQuery(f: StoreFilters): string {
  const p = filtersToParams(f);
  p.set('sort', f.sort);
  p.set('perPage', String(PER_PAGE));
  return p.toString();
}

/**
 * Returns new filters with one change applied. Any change other than paging
 * resets to page 1, because page 3 of the old result set means nothing now.
 */
export function updateFilters(f: StoreFilters, patch: Partial<StoreFilters>): StoreFilters {
  const next = { ...f, ...patch };
  if (!('page' in patch)) next.page = 1;
  return next;
}

export function toggleValue(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value].sort();
}

export const activeFilterCount = (f: StoreFilters) =>
  FACET_KEYS.reduce((n, k) => n + f[k].length, 0) + (f.minPrice !== null ? 1 : 0) + (f.maxPrice !== null ? 1 : 0) + (f.inStock ? 1 : 0);
