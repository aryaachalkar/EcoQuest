import { describe, expect, it } from 'vitest';
import { getSafeRedirectPath, isJwtExpired } from './format';

function makeRawToken(payloadString) {
  const bytes = new TextEncoder().encode(payloadString);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const encoded = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `header.${encoded}.signature`;
}

function makeJwt(payload) {
  return makeRawToken(JSON.stringify(payload));
}

describe('isJwtExpired', () => {
  it('returns false for a valid future token', () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    expect(isJwtExpired(makeJwt({ id: '1', exp: future }))).toBe(false);
  });

  it('returns true for an expired token and within the 10-second skew window', () => {
    const now = Math.floor(Date.now() / 1000);
    expect(isJwtExpired(makeJwt({ id: '1', exp: now - 60 }))).toBe(true);
    expect(isJwtExpired(makeJwt({ id: '1', exp: now + 5 }))).toBe(true);
  });

  it('returns false when exp is omitted', () => {
    expect(isJwtExpired(makeJwt({ id: '1' }))).toBe(false);
  });

  it('handles UTF-8 claims cleanly', () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    expect(isJwtExpired(makeJwt({ name: 'Āarav 🌱', exp: future }))).toBe(false);
  });

  it('returns true for malformed, non-object, or non-finite exp payloads', () => {
    expect(isJwtExpired('')).toBe(true);
    expect(isJwtExpired('not.a-jwt')).toBe(true);
    expect(isJwtExpired('header..signature')).toBe(true);
    expect(isJwtExpired(makeRawToken('null'))).toBe(true);
    expect(isJwtExpired(makeRawToken('[]'))).toBe(true);
    expect(isJwtExpired(makeRawToken('"hello"'))).toBe(true);
    expect(isJwtExpired(makeJwt({ exp: '9999999999' }))).toBe(true);
    expect(isJwtExpired(makeJwt({ exp: null }))).toBe(true);
    expect(isJwtExpired(makeJwt({ exp: Number.NaN }))).toBe(true);
    expect(isJwtExpired(makeJwt({ exp: Number.POSITIVE_INFINITY }))).toBe(true);
  });
});

describe('getSafeRedirectPath', () => {
  it('allows single-leading-slash relative paths', () => {
    expect(getSafeRedirectPath('/dashboard')).toBe('/dashboard');
    expect(getSafeRedirectPath('/tasks/123?tab=proof')).toBe('/tasks/123?tab=proof');
  });

  it('rejects absolute, protocol-relative, backslash, control-char, and non-string paths', () => {
    expect(getSafeRedirectPath('https://evil.example/phish')).toBe('/dashboard');
    expect(getSafeRedirectPath('//evil.example/phish')).toBe('/dashboard');
    expect(getSafeRedirectPath('/\\evil.example/phish')).toBe('/dashboard');
    expect(getSafeRedirectPath('/dashboard\\next')).toBe('/dashboard');
    expect(getSafeRedirectPath('/dashboard\tfoo')).toBe('/dashboard');
    expect(getSafeRedirectPath('/dashboard\nfoo')).toBe('/dashboard');
    expect(getSafeRedirectPath('dashboard')).toBe('/dashboard');
    expect(getSafeRedirectPath('')).toBe('/dashboard');
    expect(getSafeRedirectPath(null)).toBe('/dashboard');
    expect(getSafeRedirectPath(undefined, '/home')).toBe('/home');
  });
});
