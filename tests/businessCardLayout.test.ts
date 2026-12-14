import { describe, it, expect } from 'vitest';
import { CARD_WIDTH, CARD_HEIGHT, DEFAULT_AVATAR_X, DEFAULT_AVATAR_SIZE } from '../components/Editor/businessCardLayout';

describe('business card layout constants', () => {
  it('keeps the default avatar inside the card', () => {
    expect(DEFAULT_AVATAR_X).toBeGreaterThan(0);
    expect(DEFAULT_AVATAR_X + DEFAULT_AVATAR_SIZE).toBeLessThanOrEqual(CARD_WIDTH);
    expect(DEFAULT_AVATAR_SIZE).toBeLessThanOrEqual(CARD_HEIGHT);
  });
});
