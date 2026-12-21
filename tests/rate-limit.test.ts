import { describe, expect, it, vi } from 'vitest';
import { RateLimitError } from '@chrischall/mcp-utils';
import { FakeSite, authedPage, makeClient, page } from './helpers.js';

const bookings = page('Bookings', { bookings: [] });

/** A route that answers 429 (with `retryAfter`, when given) `times` times, then the page. */
function limited(times: number, retryAfter?: string) {
  let left = times;
  const ok = authedPage(bookings);
  return new FakeSite().on('GET', '/bookings', (req, site) => {
    if (left-- > 0) {
      const headers: Record<string, string> = retryAfter ? { 'retry-after': retryAfter } : {};
      return { status: 429, body: { message: 'Too Many Attempts.' }, headers };
    }
    return ok(req, site);
  });
}

describe('a 429 backs off for Retry-After, within a bound', () => {
  it('waits the seconds Juggle asks for, then retries', async () => {
    const site = limited(1, '3');
    const sleep = vi.fn(async () => undefined);
    await expect(makeClient(site, { sleep }).getPage('/bookings')).resolves.toMatchObject({ meta: { page: 'Bookings' } });
    expect(sleep).toHaveBeenCalledWith(3000);
    expect(site.count('GET', '/bookings')).toBe(2);
  });

  it('waits a short default when there is no Retry-After', async () => {
    const sleep = vi.fn(async () => undefined);
    await makeClient(limited(1), { sleep }).getPage('/bookings');
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it('gives up after two retries with a typed rate-limit error', async () => {
    const site = limited(10, '1');
    const sleep = vi.fn(async () => undefined);
    const err = await makeClient(site, { sleep }).getPage('/bookings').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err).toMatchObject({ status: 429, retryAfterSeconds: 1 });
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(site.count('GET', '/bookings')).toBe(3);
  });

  it('does not wait at all when Juggle asks for longer than the bound', async () => {
    const site = limited(1, '600');
    const sleep = vi.fn(async () => undefined);
    const err = await makeClient(site, { sleep }).getPage('/bookings').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err).toMatchObject({ retryAfterSeconds: 600 });
    expect(sleep).not.toHaveBeenCalled();
    expect(site.count('GET', '/bookings')).toBe(1);
  });

  it('never re-sends a write Juggle refused with 429: it fails at once', async () => {
    const site = new FakeSite().on('POST', '/favorites', () => ({ status: 429, body: {}, headers: { 'retry-after': '1' } }));
    const sleep = vi.fn(async () => undefined);
    const err = await makeClient(site, { sleep }).send('POST', '/favorites', { id: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err).toMatchObject({ retryAfterSeconds: 1 });
    expect(sleep).not.toHaveBeenCalled();
    expect(site.count('POST', '/favorites')).toBe(1);
  });
});
