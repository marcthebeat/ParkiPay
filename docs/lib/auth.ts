import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'parkipay_docs';
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MIN_LENGTH = 16;

const same = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/** Null when the password is unset or too short to resist guessing: the site then stays shut. */
export const configuredPassword = (value: string | undefined): string | null =>
  value && value.length >= MIN_LENGTH ? value : null;

export const passwordMatches = (given: string, password: string) => same(given, password);

const sign = (expires: string, password: string) =>
  createHmac('sha256', password).update(`docs-session:${expires}`).digest('base64url');

/** Signed with the password, so changing the password signs everyone out. */
export function createSession(password: string, now: number): string {
  const expires = String(now + SESSION_SECONDS * 1000);
  return `${expires}.${sign(expires, password)}`;
}

export function sessionValid(cookie: string | undefined, password: string, now: number): boolean {
  const [, expires, signature] = /^(\d{1,15})\.([\w-]+)$/.exec(cookie ?? '') ?? [];
  return !!expires && !!signature && same(sign(expires, password), signature) && Number(expires) > now;
}

/** Only same-site paths: "//evil.example" and "/\evil.example" would leave the site. */
export const safePath = (path: string | null): string => (path && /^\/(?![/\\])/.test(path) ? path : '/');
