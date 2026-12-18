/**
 * Context-group hints, published on each tool as `_meta.mint` (mcp-host's
 * context-groups contract, held in `@chrischall/mcp-utils/mint`), and the one
 * Juggle-specific piece of the `view: "brief"` rung: reading Juggle's dates.
 * The rest of the brief rung (line cutting, escaping, notes, envelope) is the
 * shared one from `@chrischall/mcp-utils`.
 *
 * `subject` and `when` name THIS tool's own argument names. No hint here has a
 * `subject` (one family account, nothing listable). Only `juggle_list_bookings`
 * has a `when`: its sits start on a day. `juggle_list_conversations` is
 * standing (unread or latest, whatever the dates), so it carries none.
 */
import { NO_DATE } from '@chrischall/mcp-utils';
import { mintMeta } from '@chrischall/mcp-utils/mint';

/** `_meta` for a Juggle tool: every tool here is in the `family` group. */
export const familyMeta = mintMeta('family');

/**
 * Juggle's `YYYY-MM-DD HH:MM:SS` (site-local, zone-less) as the brief line's
 * date slot `YYYY-MM-DDTHH:MM`, else "no date". Kept local rather than the
 * shared `briefDate` because that one reduces to the calendar date, and the
 * start TIME of a sit is what "who is babysitting tonight" needs.
 */
export function juggleBriefDate(v: unknown): string {
  if (typeof v !== 'string') return NO_DATE;
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(v.trim());
  if (!m) return NO_DATE;
  return m[2] ? `${m[1]}T${m[2]}` : m[1];
}
