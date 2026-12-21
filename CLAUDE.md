# CLAUDE.md

Guidance for Claude Code working in this repository.

## TL;DR

MCP server for **Juggle** (whyjuggle.com — a babysitting/petsitting
marketplace: families post sits, college-student sitters apply, families
accept). **Family side only.** Cookie-session archetype: the server signs in
with the family's email + password and drives the site's own Laravel routes.
No browser bridge.

**Everything about the upstream is derived from the shipped JS bundle and is
UNVERIFIED against a signed-in account** — see `docs/JUGGLE-API.md` and its
"Live verification checklist". When a live pass confirms or corrects a row,
flip the claim tree-wide (`grep -rniE "unverified|verified" README.md docs/ skills/ src/ tests/`).

## How the site works (and why the client looks like this)

- Laravel + Vue 2, **full page loads**: each page is `<App :server-data="{meta,user,data}">`.
  Asked as XHR (`X-Requested-With: XMLHttpRequest`, `Accept: application/json`),
  a page route answers that same `{meta, user, data}` as JSON. That is the
  read transport: `client.getPage(path, query?)`.
- JSON-only routes (e.g. `/web-api/conversations`) → `client.getJson(path)`.
- Writes → `client.send(method, path, body)`: JSON body plus the headers the
  site's axios sends — `X-CSRF-TOKEN` (latest `meta.csrfToken`) and
  `X-XSRF-TOKEN` (URL-decoded `XSRF-TOKEN` cookie). Juggle reports business
  failures as **HTTP 200 `{error: true, msg}`** — `send` turns those into
  `JuggleApiError`; a 200 is not success until `error` is checked.
- Three ids per person (`accountId`, `profileId`, `userId`) — see the API doc.

## Auth / session (`src/client.ts`)

- Login: `GET /log-in` (CSRF token from the XHR envelope or the HTML meta
  tag, plus `whyjuggle_session` + `XSRF-TOKEN` cookies) → `POST /log-in`
  `{email, password}` → `GET /` to confirm `user` is set and pick up the
  latest CSRF token (live: the token does not actually change on login, but
  the `XSRF-TOKEN` and `whyjuggle_session` cookies rotate).
- `CookieSessionManager` (mcp-utils `/session`): single-flight login, and on an
  expiry signal **exactly one** re-login + replay. Expiry (`looksExpired`) =
  401, 419, a redirect to `/log-in`, the XHR redirect envelope
  `{redirect: true, url: "/log-in"}` (what a stale-cookie read actually gets;
  a stale-cookie write gets 419), or the login page served in place
  (`meta.page === "LogIn"` in JSON or in an HTML page's server-data) — page
  identity, never prose: message bodies are user text.
- The session is saved across restarts (`src/session-cache.ts`): the jar's
  `Cookie` header, the CSRF token and the account type, 0600 under
  `MCP_DATA_DIR`/`HOME`, bound to a salted digest of email + password + site.
  An expiry signal drops the file before the re-login.
  `JUGGLE_SESSION_CACHE=false` keeps it in memory.
- A 429 on a read (GET/HEAD) backs off (`paced`): the `Retry-After` wait (2 s
  when none), at most two retries, and never a single wait over 15 s; then a
  `RateLimitError` carrying the wait. A write refused with 429 fails at once
  with that error and is never re-sent. The sign-in POST is not paced, so it is never repeated.
- A rejected password (`{error:true}` or 422 on `POST /log-in`) and a missing
  config are cached as **permanent** errors — never re-POSTed, so tool calls
  cannot lock the account.
- Deferred config: the client is built once in `index.ts` without throwing;
  missing `JUGGLE_EMAIL`/`JUGGLE_PASSWORD` surfaces on the first tool call, so
  the server still answers `tools/list` with no credentials.
- The password is read with `readEnvVar(..., { trim: false })` and scrubbed
  by value from every error built from an upstream body.
- `JUGGLE_BASE_URL` exists for tests / a local stub only; it must be https
  (loopback http allowed) because the password is sent there.
- Writes: a 5xx or a transport failure after the request went out is
  `WriteOutcomeUnknownError` — never retried; tools should report
  `status: "unknown"` via `writeOrUnknown`.

## Layout

```
src/
  index.ts          # runMcp bootstrap; builds the ONE JuggleClient, loads .env
  client.ts         # JuggleClient: getPage / getJson / send, login, looksExpired
  config.ts         # env → config (deferred error), base-URL validation
  errors.ts         # JuggleCredentialRejectedError / JuggleSessionError / JuggleApiError
  http.ts           # one bounded, no-redirect hop with cookie jar; XHR headers
  page.ts           # {meta,user,data} envelope parsing (JSON or HTML server-data)
  version.ts        # VERSION (release-please marker)
  tools/index.ts    # toolRegistrars — the list index.ts serves and the tests drive
  tools/*.ts        # register<Area>Tools(server, client)
  tools/writes.ts   # the confirm-gated writes (defineWrite + registerWrite, `_meta` per write)
  tools/write-kit.ts # write annotations, injection rule, sendOnce
  tools/hints.ts    # `familyMeta` (mcp-utils `mintMeta('family')`) + Juggle's brief date slot
tests/              # vitest; FakeSite in helpers.ts is an in-memory whyjuggle.com
docs/JUGGLE-API.md  # the bundle-derived API map + live verification checklist
```

## Scope (owner decision)

In: family-side reads; confirm-gated writes for post a sit, accept / decline
a sitter, cancel a booking, send a message, favorite / unfavorite, leave a
review. **Out:** anything that moves money (tips, confirm-payment, cancellation
fees, gift cards, subscriptions, payment methods, Stripe), sitter-side and
admin routes. Cancel must never send `cancellationPenalty: "cancellationFee"`.

## Conventions specific to this repo

- Every new tool module goes in `src/tools/index.ts` and its tools in
  `manifest.json` `tools[]` — `tests/index.test.ts` checks the roster both ways
  and that every write states a boolean `destructiveHint` and takes `confirmToken`.
- Every tool but the healthcheck carries `_meta.mint` (`familyMeta`); a write
  passes it as `_meta` to `defineWrite`. `tests/hints.test.ts` holds the intent
  table for every served tool (checked with the mcp-utils `/test` mint kit), so
  a new tool fails it until it is decided. It also records each canonical read
  as `ranged` (takes a date range, hint `when`) or `standing`.
- Fixtures are synthetic (`Test Sitter`, ids like 1001, `@example.com`) —
  never paste real account data, cookies or tokens.
- `npm test` typechecks src and tests (`tsconfig.test.json`, the mcp-utils
  test preset) and runs vitest; `tests/server-boot.test.ts` spawns the built
  `dist/` artifacts.
- `skills/juggle/SKILL.md` has generated `<!-- fleet:… -->` sections: edit
  their source (manifest `user_config`, `mint.yaml`, `_meta.mint`), then
  `npm run build && npx mcp-utils-skill-sections --write`; `npm run
  skills:check` fails when they drift.
