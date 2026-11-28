import { isPublicAuthUrl } from '../api';

jest.mock('../session', () => ({
  loadSession: jest.fn().mockResolvedValue(null),
  saveSession: jest.fn(),
  clearStoredSession: jest.fn(),
}));

describe('isPublicAuthUrl', () => {
  it('classifica /auth/login como público', () => {
    expect(isPublicAuthUrl('/auth/login')).toBe(true);
  });

  it('classifica /auth/register como público', () => {
    expect(isPublicAuthUrl('/auth/register')).toBe(true);
  });

  it('classifica /auth/refresh como público', () => {
    expect(isPublicAuthUrl('/auth/refresh')).toBe(true);
  });

  it('classifica /auth/me como protegido', () => {
    expect(isPublicAuthUrl('/auth/me')).toBe(false);
  });

  it('classifica a recuperação de password como pública', () => {
    expect(isPublicAuthUrl('/auth/password/forgot')).toBe(true);
    expect(isPublicAuthUrl('/auth/password/reset')).toBe(true);
  });

  it('classifica /auth/password/change como protegido', () => {
    expect(isPublicAuthUrl('/auth/password/change')).toBe(false);
  });

  it('não aceita sufixos (/auth/refreshX)', () => {
    expect(isPublicAuthUrl('/auth/refreshX')).toBe(false);
  });

  it('classifica /orders como protegido', () => {
    expect(isPublicAuthUrl('/orders')).toBe(false);
  });

  it('classifica undefined como protegido', () => {
    expect(isPublicAuthUrl(undefined)).toBe(false);
  });
});
