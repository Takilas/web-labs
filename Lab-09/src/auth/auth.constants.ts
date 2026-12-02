const isProduction = (): boolean => process.env.NODE_ENV === 'production';

function secret(name: string, devDefault: string): string {
  const value = process.env[name];
  if (value) return value;
  if (isProduction()) {
    throw new Error(`Змінна середовища ${name} обов'язкова у production`);
  }
  return devDefault; // значення за замовчуванням ТІЛЬКИ для розробки
}

export const getAccessSecret = (): string => secret('JWT_ACCESS_SECRET', 'accessSecretKey');
export const getRefreshSecret = (): string => secret('JWT_REFRESH_SECRET', 'refreshSecretKey');

export const ACCESS_TOKEN_TTL = '15m';
export const REFRESH_TOKEN_TTL = '7d';
export const REFRESH_COOKIE = 'refreshToken';
export const REFRESH_COOKIE_PATH = '/auth';
export const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
