import { describe, it, expect } from 'vitest';
import { cloneSignatureData, normalizeLoadedSignatureData } from '../utils/signatureNormalizer';
import { INITIAL_DATA } from '../types';

describe('cloneSignatureData', () => {
  it('returns an independent deep copy', () => {
    const copy = cloneSignatureData(INITIAL_DATA);
    expect(copy).toEqual(INITIAL_DATA);
    copy.blocks = [];
    expect(INITIAL_DATA.blocks.length).toBeGreaterThan(0);
  });

  it('passes null and undefined through', () => {
    expect(cloneSignatureData(null)).toBeNull();
    expect(cloneSignatureData(undefined)).toBeUndefined();
  });
});

describe('normalizeLoadedSignatureData', () => {
  it('falls back to the default data for empty input', () => {
    expect(normalizeLoadedSignatureData(null)).toEqual(INITIAL_DATA);
    expect(normalizeLoadedSignatureData(undefined)).toEqual(INITIAL_DATA);
  });

  it('always provides an avatar and a banner slot', () => {
    const result = normalizeLoadedSignatureData({ images: [] });
    expect(result.images.some((i) => i.placement === 'avatar')).toBe(true);
    expect(
      result.images.some((i) => i.placement === 'banner-bottom' || i.placement === 'banner-top'),
    ).toBe(true);
  });

  it('never enables a missing avatar or banner automatically', () => {
    const result = normalizeLoadedSignatureData({ images: [] });
    expect(result.images.every((i) => i.isVisible === false)).toBe(true);
  });

  it('keeps saved media urls untouched', () => {
    const url = 'https://example.org/logo.png';
    const result = normalizeLoadedSignatureData({
      images: [
        { id: 'a', placement: 'avatar', type: 'image', url, linkUrl: '', width: 10, height: 10, borderRadius: 0, isVisible: true },
      ],
    });
    expect(result.images.find((i) => i.id === 'a')?.url).toBe(url);
  });

  it('ignores invalid array fields', () => {
    const result = normalizeLoadedSignatureData({ blocks: 'nope' as never, socials: 3 as never });
    expect(Array.isArray(result.blocks)).toBe(true);
    expect(Array.isArray(result.socials)).toBe(true);
  });
});
