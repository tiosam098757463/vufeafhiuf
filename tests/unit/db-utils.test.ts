import { compareSync } from 'bcrypt-ts';
import { describe, expect, it } from 'vitest';
import { generateDummyPassword, generateHashedPassword } from '@/lib/db/utils';

describe('generateHashedPassword', () => {
  it('produces a bcrypt hash that verifies against the password', () => {
    const hash = generateHashedPassword('secret-password');
    expect(compareSync('secret-password', hash)).toBe(true);
  });

  it('does not verify against a different password', () => {
    const hash = generateHashedPassword('secret-password');
    expect(compareSync('wrong-password', hash)).toBe(false);
  });

  it('produces different hashes for the same password (salted)', () => {
    const first = generateHashedPassword('secret-password');
    const second = generateHashedPassword('secret-password');
    expect(first).not.toBe(second);
  });
});

describe('generateDummyPassword', () => {
  it('returns a bcrypt hash', () => {
    expect(generateDummyPassword()).toMatch(/^\$2[aby]\$\d{2}\$/);
  });

  it('returns a different hash each call', () => {
    expect(generateDummyPassword()).not.toBe(generateDummyPassword());
  });
});
