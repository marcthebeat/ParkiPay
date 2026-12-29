import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_SECONDS, configuredPassword, createSession, safePath, sessionValid } from '../lib/auth.ts';

const PASSWORD = 'correct horse battery';

test('a session is valid until it expires, and only for the password that made it', () => {
  const cookie = createSession(PASSWORD, 1000);
  assert.equal(sessionValid(cookie, PASSWORD, 2000), true);
  assert.equal(sessionValid(cookie, PASSWORD, 1000 + SESSION_SECONDS * 1000), false);
  assert.equal(sessionValid(cookie, 'another password', 2000), false);
});

test('a changed expiry or a malformed cookie is refused', () => {
  const [, signature] = createSession(PASSWORD, 1000).split('.');
  assert.equal(sessionValid(`99999999999999.${signature}`, PASSWORD, 2000), false);
  for (const bad of [undefined, '', '.', 'a.b', '1.']) assert.equal(sessionValid(bad, PASSWORD, 0), false);
});

test('a missing or short password keeps the site shut', () => {
  assert.equal(configuredPassword(undefined), null);
  assert.equal(configuredPassword('short'), null);
});

test('the return path stays on this site', () => {
  assert.equal(safePath('/setup?x=1'), '/setup?x=1');
  for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', '', null]) assert.equal(safePath(bad), '/');
});
