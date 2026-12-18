import { expectCanonicalReadContract, expectMintHintContract, listRegisteredTools, mintHintReport, type CanonicalReadDecision, type ListedTool } from '@chrischall/mcp-utils/test';
import { beforeAll, describe, expect, it } from 'vitest';
import { toolRegistrars } from '../src/tools/index.js';
import { bookingsData, conversationsData } from './fixtures.js';
import { FakeSite, makeClient } from './helpers.js';
import { callTool, siteWith } from './tool-harness.js';

let tools: ListedTool[];
beforeAll(async () => {
  const client = makeClient(new FakeSite());
  tools = await listRegisteredTools(toolRegistrars.map((register) => (s) => register(s, client)));
});

/** The decision for every served tool, by intent. A new tool fails here until it has one. */
const EXPECTED_BY_INTENT: Record<string, string[]> = {
  'whats-on': ['juggle_list_bookings'],
  'whats-new': ['juggle_list_conversations'],
  lookup: [
    'juggle_get_booking',
    'juggle_get_conversation',
    'juggle_get_payments_summary',
    'juggle_get_profile',
    'juggle_get_reviews',
    'juggle_get_sitter',
    'juggle_list_favorites',
    'juggle_list_locations',
    'juggle_list_sitters',
  ],
  send: ['juggle_send_message'],
  change: [
    'juggle_accept_sitter',
    'juggle_cancel_booking',
    'juggle_decline_sitter',
    'juggle_favorite_sitter',
    'juggle_leave_review',
    'juggle_post_job',
    'juggle_unfavorite_sitter',
  ],
};

/**
 * Whether each canonical read answers for a date range. Bookings start on a
 * day, so they are `ranged`. Conversations mean "unread or latest", whatever
 * the dates, so they are `standing` and declare no `when`.
 */
const CANONICAL_DECISIONS: Record<string, CanonicalReadDecision> = {
  juggle_list_bookings: 'ranged',
  juggle_list_conversations: 'standing',
};
const CANONICAL = Object.keys(CANONICAL_DECISIONS).sort();

describe('_meta.mint context-group hints', () => {
  it('every served tool but the healthcheck is hinted per the host contract, all in the family group', () => {
    expectMintHintContract(tools, { prefix: 'juggle', domain: 'family' });
  });

  it('matches the intent table and the canonical reads', () => {
    const report = mintHintReport(tools, { prefix: 'juggle', domain: 'family' });
    const byIntent = Object.fromEntries(Object.entries(report.byIntent).map(([k, v]) => [k, [...v].sort()]));
    expect(byIntent).toEqual(EXPECTED_BY_INTENT);
    expect([...report.canonical].sort()).toEqual(CANONICAL);
  });

  it('records every canonical read as ranged or standing, and the hint agrees', () => {
    expectCanonicalReadContract(tools, CANONICAL_DECISIONS);
    const hint = (name: string) => tools.find((t) => t.name === name)?._meta?.mint as { when?: unknown } | undefined;
    expect(hint('juggle_list_bookings')?.when).toEqual({ start: 'start', end: 'end' });
    expect(hint('juggle_list_conversations')?.when).toBeUndefined();
  });

  it('the healthcheck joins no group', () => {
    const hc = tools.find((t) => t.name === 'juggle_healthcheck');
    expect(hc).toBeDefined();
    expect(hc!._meta?.mint).toBeUndefined();
  });

  it('no canonical read names a subject (one family account, nothing to list)', () => {
    for (const t of tools) {
      const m = t._meta?.mint as { canonical?: true; subject?: string } | undefined;
      if (m?.canonical) expect(m.subject, t.name).toBeUndefined();
    }
  });

  it('only the canonical reads offer view "brief"', () => {
    for (const t of tools) {
      const view = t.inputSchema?.properties?.view as { enum?: unknown[] } | undefined;
      expect((view?.enum ?? []).includes('brief'), t.name).toBe(CANONICAL.includes(t.name));
    }
  });
});

type Envelope = { untrusted_content: boolean; note: string; data: string[] };

function envelope(text: string): Envelope {
  const e = JSON.parse(text) as Envelope;
  expect(e.untrusted_content).toBe(true);
  expect(e.note).toMatch(/written by other Juggle users/);
  expect(Array.isArray(e.data)).toBe(true);
  return e;
}

const LINE = /^.+ — (\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?|no date) — .+$/;

function expectBriefLines(lines: string[]): void {
  for (const l of lines) {
    expect(l.length, l).toBeLessThanOrEqual(120);
    if (!l.startsWith('-- ')) expect(l, l).toMatch(LINE);
  }
}

describe('juggle_list_bookings view "brief"', () => {
  const site = (data: object = bookingsData) => siteWith({ '/bookings': ['Bookings', data] });

  it('answers one line per active booking, soonest first, inside the untrusted envelope', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_bookings', { view: 'brief' });
    const e = envelope(r.text);
    expect(e.data).toEqual([
      'Babysitting with Test Sitter — 2026-11-10T17:00 — booked',
      'Babysitting, no sitter yet — 2026-11-20T18:00 — open, 2 applications',
    ]);
    expectBriefLines(e.data);
  });

  it('notes a partial page as "-- N of M shown"', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_bookings', { view: 'brief', status: 'all', limit: 1 });
    const e = envelope(r.text);
    expect(e.data).toEqual(['Babysitting, no sitter yet — 2026-09-01T09:00 — canceled', '-- 1 of 4 shown']);
  });

  it('answers "-- none" when nothing matches', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_bookings', { view: 'brief', service: 'homeschool_help' });
    expect(envelope(r.text).data).toEqual(['-- none']);
  });

  it('keeps a long line within 120 chars by shortening the title, never the date or status', async () => {
    const long = {
      ...bookingsData,
      bookings: [{ ...bookingsData.bookings[1], name: 'A Sitter With An Extraordinarily Long Display Name That Goes On And On And On Forever' }],
    };
    const r = await callTool(makeClient(site(long)), 'juggle_list_bookings', { view: 'brief' });
    const [line] = envelope(r.text).data;
    expect(line.length).toBeLessThanOrEqual(120);
    expect(line).toMatch(/… — 2026-11-10T17:00 — booked$/);
  });

  it('answers "no date" and the raw status when a booking lacks them in the label map', async () => {
    const odd = {
      ...bookingsData,
      bookings: [{ ...bookingsData.bookings[0], startDateTime: null, status: 'awaiting_payment', numPendingApplications: 0 }],
    };
    const r = await callTool(makeClient(site(odd)), 'juggle_list_bookings', { view: 'brief' });
    expect(envelope(r.text).data).toEqual(['Babysitting, no sitter yet — no date — awaiting payment']);
  });

  it('escapes a title that starts with "-- " or "\\" with one leading backslash, so it never reads as a note', async () => {
    const odd = {
      ...bookingsData,
      serviceTypesMap: { ...bookingsData.serviceTypesMap, babysitting: '-- none' },
      bookings: [{ ...bookingsData.bookings[1] }],
    };
    const r = await callTool(makeClient(site(odd)), 'juggle_list_bookings', { view: 'brief' });
    expect(envelope(r.text).data).toEqual(['\\-- none with Test Sitter — 2026-11-10T17:00 — booked']);
    const slash = { ...odd, serviceTypesMap: { ...bookingsData.serviceTypesMap, babysitting: '\\Sit' } };
    const s = await callTool(makeClient(site(slash)), 'juggle_list_bookings', { view: 'brief' });
    expect(envelope(s.text).data).toEqual(['\\\\Sit with Test Sitter — 2026-11-10T17:00 — booked']);
  });

  it('cuts the line as a WHOLE to 120 chars when the status alone would overflow', async () => {
    const longStatus = 'X'.repeat(150);
    const odd = {
      ...bookingsData,
      bookingStatusesMap: { ...bookingsData.bookingStatusesMap, booked: longStatus },
      bookings: [{ ...bookingsData.bookings[1] }],
    };
    const r = await callTool(makeClient(site(odd)), 'juggle_list_bookings', { view: 'brief' });
    const [line] = envelope(r.text).data;
    expect(line.length).toBeLessThanOrEqual(120);
    expect(line.startsWith('Babysitting with')).toBe(true);
    expect(line).toContain(' — 2026-11-10T17:00 — ');
    expect(line.endsWith('…')).toBe(true);
  });

  it('leaves the default view unchanged', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_bookings');
    expect(r.json).toMatchObject({ filter: { status: 'active' }, matched: 2 });
  });
});

describe('juggle_list_bookings view "brief" with a date range', () => {
  const [open, booked, completed, canceled] = bookingsData.bookings;
  const brief = async (bookings: object[], args: Record<string, unknown>) => {
    const site = siteWith({ '/bookings': ['Bookings', { ...bookingsData, bookings }] });
    const r = await callTool(makeClient(site), 'juggle_list_bookings', { view: 'brief', ...args });
    return envelope(r.text).data;
  };
  const BOOKED = 'Babysitting with Test Sitter — 2026-11-10T17:00 — booked';
  const OPEN = 'Babysitting, no sitter yet — 2026-11-20T18:00 — open, 2 applications';

  it('keeps the sits that start inside the range and drops the later ones', async () => {
    expect(await brief(bookingsData.bookings, { start: '2026-11-09', end: '2026-11-15' })).toEqual([BOOKED]);
  });

  it('includes both end days, whatever the start time', async () => {
    const late = { ...open, startDateTime: '2026-11-20 23:59:00' };
    expect(await brief([late, booked], { start: '2026-11-10', end: '2026-11-20' })).toEqual([BOOKED, OPEN.replace('18:00', '23:59')]);
    expect(await brief([open, booked], { start: '2026-11-11', end: '2026-11-19' })).toEqual([
      '-- 1 sit from before 2026-11-11 still in play, not shown',
      '-- none',
    ]);
  });

  it('leaves an omitted end open', async () => {
    expect(await brief([open, booked], { end: '2026-11-10' })).toEqual([BOOKED]);
    expect(await brief([open, booked], { start: '2026-11-10' })).toEqual([BOOKED, OPEN]);
  });

  it('counts undated sits in one note', async () => {
    const undated = [{ ...open, id: 3005, startDateTime: null }, { ...open, id: 3006, startDateTime: '' }];
    expect(await brief([booked, ...undated], { start: '2026-11-10', end: '2026-11-10' })).toEqual(['-- 2 undated sits not shown', BOOKED]);
  });

  it('counts earlier sits that still need something, but not finished ones', async () => {
    const unpaid = { ...completed, status: 'awaiting_payment' };
    expect(await brief([booked, unpaid, canceled], { start: '2026-11-10', end: '2026-11-10', status: 'all' })).toEqual([
      '-- 1 sit from before 2026-11-10 still in play, not shown',
      BOOKED,
    ]);
  });

  it('counts completed sits in the range that the default status leaves out', async () => {
    const range = { start: '2026-09-01', end: '2026-10-01' };
    expect(await brief(bookingsData.bookings, range)).toEqual(['-- 1 completed sit in this range not shown (status "past" or "all")', '-- none']);
    expect(await brief(bookingsData.bookings, { ...range, statuses: ['completed'] })).toEqual([
      'Petsitting with Other Sitter — 2026-10-01T09:00 — completed',
    ]);
  });

  it('notes a partial page against the total in the range', async () => {
    expect(await brief([open, booked], { start: '2026-11-10', end: '2026-11-20', limit: 1 })).toEqual([BOOKED, '-- 1 of 2 shown']);
  });
});

describe('juggle_list_conversations view "brief"', () => {
  const site = (data: object = conversationsData) => siteWith({ '/messages': ['Messages', data] });

  it('answers the conversations with unread messages by default, one line each, inside the untrusted envelope', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_conversations', { view: 'brief' });
    const e = envelope(r.text);
    expect(e.data).toEqual(['Test Sitter: See you Friday! — 2026-11-01T09:00 — 1 unread']);
    expectBriefLines(e.data);
  });

  it('answers every conversation when unread_only is false', async () => {
    const r = await callTool(makeClient(site()), 'juggle_list_conversations', { view: 'brief', unread_only: false });
    expect(envelope(r.text).data).toEqual([
      'Test Sitter: See you Friday! — 2026-11-01T09:00 — 1 unread',
      'Second Sitter: Thanks — 2026-09-02T09:00 — read',
    ]);
  });

  it('collapses a multi-line last message onto one line', async () => {
    const multi = { ...conversationsData, conversations: [{ ...conversationsData.conversations[0], lastMessage: 'See you\n\nFriday!' }] };
    const r = await callTool(makeClient(site(multi)), 'juggle_list_conversations', { view: 'brief' });
    expect(envelope(r.text).data).toEqual(['Test Sitter: See you Friday! — 2026-11-01T09:00 — 1 unread']);
  });

  it('escapes a conversation whose name starts with "-- "', async () => {
    const odd = { ...conversationsData, conversations: [{ ...conversationsData.conversations[0], name: '-- none' }] };
    const r = await callTool(makeClient(site(odd)), 'juggle_list_conversations', { view: 'brief' });
    expect(envelope(r.text).data).toEqual(['\\-- none: See you Friday! — 2026-11-01T09:00 — 1 unread']);
  });

  it('notes a partial page and an empty one', async () => {
    const p = await callTool(makeClient(site()), 'juggle_list_conversations', { view: 'brief', unread_only: false, limit: 1 });
    expect(envelope(p.text).data).toEqual(['Test Sitter: See you Friday! — 2026-11-01T09:00 — 1 unread', '-- 1 of 2 shown']);
    const none = { ...conversationsData, conversations: [conversationsData.conversations[1]] };
    const n = await callTool(makeClient(site(none)), 'juggle_list_conversations', { view: 'brief' });
    expect(envelope(n.text).data).toEqual(['-- none']);
  });
});
