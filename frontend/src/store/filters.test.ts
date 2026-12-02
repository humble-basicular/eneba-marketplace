import { describe, expect, it } from 'vitest';
import { filtersToApiQuery, filtersToParams, parseFilters, toggleValue, updateFilters } from './filters';

const parse = (s: string) => parseFilters(new URLSearchParams(s));

describe('store URL <-> filters', () => {
  it('reads an empty URL as defaults', () => {
    expect(parse('')).toEqual({
      q: '', platform: [], region: [], type: [], genre: [],
      minPrice: null, maxPrice: null, inStock: false, sort: 'popularity', page: 1,
    });
  });

  it('reads every filter', () => {
    const f = parse('q=elden&platform=steam,xbox&region=global&type=game&genre=rpg&minPrice=500&maxPrice=3000&inStock=1&sort=price_asc&page=3');
    expect(f).toEqual({
      q: 'elden', platform: ['steam', 'xbox'], region: ['global'], type: ['game'], genre: ['rpg'],
      minPrice: 500, maxPrice: 3000, inStock: true, sort: 'price_asc', page: 3,
    });
  });

  it('defaults sort to relevance when searching', () => {
    expect(parse('q=gta').sort).toBe('relevance');
  });

  it('ignores invalid values', () => {
    const f = parse('sort=cheapest&page=-2&minPrice=abc&platform=,,');
    expect(f.sort).toBe('popularity');
    expect(f.page).toBe(1);
    expect(f.minPrice).toBeNull();
    expect(f.platform).toEqual([]);
  });

  it('round-trips and omits defaults from the URL', () => {
    const url = 'genre=rpg&maxPrice=3000&platform=steam%2Cxbox&q=elden&sort=price_asc&page=2';
    const back = filtersToParams(parse(url));
    expect(parse(back.toString())).toEqual(parse(url));
    expect(filtersToParams(parse('sort=popularity&page=1')).toString()).toBe('');
    expect(filtersToParams(parse('q=gta&sort=relevance')).toString()).toBe('q=gta');
  });

  it('normalises list order so equal filters give equal URLs', () => {
    expect(filtersToParams(parse('platform=xbox,steam')).toString()).toBe(filtersToParams(parse('platform=steam,xbox')).toString());
  });

  it('builds the API query with sort and perPage always present', () => {
    const q = new URLSearchParams(filtersToApiQuery(parse('platform=steam')));
    expect(q.get('platform')).toBe('steam');
    expect(q.get('sort')).toBe('popularity');
    expect(q.get('perPage')).toBe('24');
  });

  it('resets the page when a filter changes but not when paging', () => {
    const f = parse('page=4');
    expect(updateFilters(f, { platform: ['steam'] }).page).toBe(1);
    expect(updateFilters(f, { page: 5 }).page).toBe(5);
  });

  it('toggles checkbox values', () => {
    expect(toggleValue(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleValue(['a', 'b'], 'a')).toEqual(['b']);
  });
});
