import { describe, expect, it } from 'vitest';
import type { Banner } from '../../api/types';
import { splitBanners } from './BannerBlock';

const b = (id: number, variant?: 'wide' | 'tall'): Banner => ({ id, variant, title: `B${id}`, subtitle: '', imageUrl: '', ctaLabel: 'Go', ctaHref: '/' });

describe('splitBanners', () => {
  it('uses the first wide banner as the hero, the rest as tall tiles', () => {
    const { wide, tall } = splitBanners([b(1, 'tall'), b(2, 'wide'), b(3, 'tall')]);
    expect(wide?.id).toBe(2);
    expect(tall.map((x) => x.id)).toEqual([1, 3]);
  });
  it('falls back to the first banner when the API sends no variants', () => {
    const { wide, tall } = splitBanners([b(1), b(2)]);
    expect(wide?.id).toBe(1);
    expect(tall.map((x) => x.id)).toEqual([2]);
  });
  it('has no hero when variants exist but none is wide', () => {
    expect(splitBanners([b(1, 'tall')]).wide).toBeUndefined();
  });
});
