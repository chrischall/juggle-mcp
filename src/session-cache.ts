import {
  createEnvSessionCache,
  credentialBinding,
  reportCacheWriteFailure as cacheWriteReporter,
  type PersistedCookieSession,
  type SyncStatePersistence,
} from '@chrischall/mcp-utils/session';

/**
 * What goes on disk. The live session holds a `CookieJar`, a class instance
 * that cannot be JSON round-tripped, so the stored form is the jar's rendered
 * `Cookie` header (`CookieJar.fromHeader` rebuilds it), the CSRF token writes
 * send, and the account type the healthcheck reports. The rest of the signed-in
 * user record (names, ids) stays in memory.
 */
export interface StoredJuggleSession {
  cookieHeader: string;
  csrfToken?: string;
  accountType?: string;
}

/** Guard the stored envelope: a non-empty cookie header, and a login time. */
function isStored(raw: unknown): raw is PersistedCookieSession<StoredJuggleSession> {
  if (raw === null || typeof raw !== 'object') return false;
  const r = raw as Partial<PersistedCookieSession<StoredJuggleSession>>;
  if (typeof r.sessionAt !== 'number') return false;
  const s = r.session as Partial<StoredJuggleSession> | undefined;
  if (s === null || typeof s !== 'object') return false;
  if (s.csrfToken !== undefined && typeof s.csrfToken !== 'string') return false;
  if (s.accountType !== undefined && typeof s.accountType !== 'string') return false;
  // An empty header is not a session: restoring one would look signed in and
  // then fail every request until the expiry check caught it.
  return typeof s.cookieHeader === 'string' && s.cookieHeader !== '';
}

/** Options for {@link createSessionCache}. */
export interface SessionCacheOptions {
  email: string | undefined;
  password: string | undefined;
  /** The site origin: the same login at another host is a different session. */
  baseUrl: string;
  env?: NodeJS.ProcessEnv;
}

/**
 * The session cache, or `null` when it must not be used
 * (`JUGGLE_SESSION_CACHE=false`, or no email and password to bind to). The file
 * is `JUGGLE_SESSION_FILE`, else `<MCP_DATA_DIR|HOME>/.juggle-mcp/session.json`,
 * written 0600 in a 0700 directory.
 *
 * A server that restarts often (an idle timeout, a scale-to-zero host) would
 * otherwise post the password on every start. With the cache, a restart reuses
 * the saved session; an expired one is caught on the first request
 * (`looksExpired`), which drops the file, signs in again and saves the new one.
 *
 * The record is bound to the email (case-folded), password and site that
 * minted it, so changing any of them discards it. Only a salted digest of that
 * binding is written, never the email or password. The session cookies ARE on
 * disk in plaintext; set `JUGGLE_SESSION_CACHE=false` on a shared or backed-up
 * machine to keep the session in memory only.
 */
export function createSessionCache(
  opts: SessionCacheOptions,
): SyncStatePersistence<PersistedCookieSession<StoredJuggleSession>> | null {
  return createEnvSessionCache<PersistedCookieSession<StoredJuggleSession>>({
    envPrefix: 'JUGGLE',
    subdir: '.juggle-mcp',
    boundTo: credentialBinding('login', opts.email, opts.password, opts.baseUrl),
    validate: (raw) => (isStored(raw) ? raw : null),
    ...(opts.env !== undefined ? { env: opts.env } : {}),
  });
}

/**
 * Report a cache write that failed (the manager's `onPersistError`). Not fatal:
 * the session can be signed in again from the credentials, so a lost write
 * costs the next start a sign-in rather than access. stderr only.
 */
export const reportCacheWriteFailure = cacheWriteReporter('juggle-mcp', { consequence: 'sign in again' });
