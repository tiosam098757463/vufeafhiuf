import { describe, expect, it } from 'vitest';
import { DUMMY_PASSWORD, guestRegex } from '@/lib/constants';

describe('guestRegex', () => {
  it('matches guest emails with numeric suffixes', () => {
    expect(guestRegex.test('guest-0')).toBe(true);
    expect(guestRegex.test('guest-1234567890')).toBe(true);
  });

  it('rejects non-guest identifiers', () => {
    expect(guestRegex.test('guest-')).toBe(false);
    expect(guestRegex.test('guest-abc')).toBe(false);
    expect(guestRegex.test('user-123')).toBe(false);
    expect(guestRegex.test('prefix-guest-123')).toBe(false);
    expect(guestRegex.test('guest-123-suffix')).toBe(false);
  });
});

describe('DUMMY_PASSWORD', () => {
  it('is a bcrypt hash', () => {
    expect(DUMMY_PASSWORD).toMatch(/^\$2[aby]\$\d{2}\$/);
  });
});
