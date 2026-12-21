import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSessionCache } from '../src/session-cache.js';
import { BASE, EMAIL, FakeSite, PASSWORD, authedPage, makeClient, page } from './helpers.js';

const bookings = page('Bookings', { bookings: [] });

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'juggle-session-'));
  file = join(dir, 'session.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function cache(over: { password?: string; env?: Record<string, string> } = {}) {
  return createSessionCache({
    email: EMAIL,
    password: over.password ?? PASSWORD,
    baseUrl: BASE,
    env: { JUGGLE_SESSION_FILE: file, ...over.env },
  });
}

function client(site: FakeSite, over: { password?: string } = {}) {
  return makeClient(site, { password: over.password ?? PASSWORD, persistence: cache(over) });
}

function site(): FakeSite {
  return new FakeSite()
    .on('GET', '/bookings', authedPage(bookings))
    .on('POST', '/favorites', (req, s) => (s.signedIn(req) ? { body: { ok: true } } : { status: 419, body: {} }));
}

describe('the sign-in survives a restart', () => {
  it('a second client reuses the saved session without signing in', async () => {
    const s = site();
    await client(s).getPage('/bookings');
    expect(s.count('POST', '/log-in')).toBe(1);

    // A restart: a fresh client over the same file.
    const restarted = client(s);
    await expect(restarted.getPage('/bookings')).resolves.toMatchObject({ meta: { page: 'Bookings' } });
    expect(s.count('POST', '/log-in')).toBe(1);
    expect(s.requests.at(-1)!.headers.cookie).toContain('whyjuggle_session=live-');
    // The restored session still writes: the CSRF token and XSRF cookie came back too.
    await restarted.send('POST', '/favorites', { id: 1 });
    const write = s.requests.at(-1)!;
    expect(write.headers['x-csrf-token']).toBe('csrf-after-login');
    expect(write.headers['x-xsrf-token']).toBe('xsrf=post');
    expect(s.count('POST', '/log-in')).toBe(1);
    expect(restarted.describeCredential().detail).toMatchObject({ session_live: true, account_type: 'family' });
  });

  it('writes the file 0600 with neither the password, the email nor the profile', async () => {
    await client(site()).getPage('/bookings');
    const raw = readFileSync(file, 'utf8');
    expect(raw).not.toContain(PASSWORD.trim());
    expect(raw).not.toContain(EMAIL);
    expect(raw).not.toContain('Test'); // the account's first name stays in memory
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it('signs in again when the restored session has expired, and saves the new one', async () => {
    const s = site();
    await client(s).getPage('/bookings');
    s.expireAll();
    await client(s).getPage('/bookings');
    expect(s.count('POST', '/log-in')).toBe(2);
    await client(s).getPage('/bookings');
    expect(s.count('POST', '/log-in')).toBe(2);
  });

  it('never restores a session minted with a different password', async () => {
    const s = site();
    await client(s).getPage('/bookings');
    await client(s, { password: 'another one' }).getPage('/bookings');
    expect(s.count('POST', '/log-in')).toBe(2);
  });

  it('leaves no file behind when the re-sign-in is rejected', async () => {
    const s = site();
    await client(s).getPage('/bookings');
    s.expireAll();
    s.loginResult = 'rejected';
    await client(s).getPage('/bookings').catch(() => undefined);
    expect(() => readFileSync(file, 'utf8')).toThrow();
  });

  it('is off with JUGGLE_SESSION_CACHE=false, and without credentials', () => {
    expect(cache({ env: { JUGGLE_SESSION_CACHE: 'false' } })).toBeNull();
    expect(createSessionCache({ email: EMAIL, password: undefined, baseUrl: BASE, env: {} })).toBeNull();
  });
});
