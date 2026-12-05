import { describe, expect, it } from 'vitest';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { UNTRUSTED_DESCRIPTION_SUFFIX } from '@chrischall/mcp-utils';
import { annotationProblems, checkManifestRoster, listRegisteredTools } from '@chrischall/mcp-utils/test';
import { toolRegistrars } from '../src/tools/index.js';
import { FakeSite, makeClient } from './helpers.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function servedTools() {
  const client = makeClient(new FakeSite());
  return listRegisteredTools(toolRegistrars.map((register) => (s) => register(s, client)));
}

describe('tool roster', () => {
  it('manifest.json tools[] equals the served roster, in both directions, with real descriptions', async () => {
    expect(checkManifestRoster({ root: ROOT, registered: await servedTools() })).toEqual([]);
  });

  it('every tool is juggle_-prefixed and described', async () => {
    for (const t of await servedTools()) {
      expect(t.name).toMatch(/^juggle_[a-z_]+$/);
      expect((t.description ?? '').length, t.name).toBeGreaterThan(20);
    }
  });
});

const UNTRUSTED_TOOLS = [
  'juggle_get_booking',
  'juggle_get_sitter',
  'juggle_get_reviews',
  'juggle_list_conversations',
  'juggle_get_conversation',
];

describe('untrusted-output warnings', () => {
  it('every tool returning third-party text says so at the end of its description', async () => {
    const tools = await servedTools();
    for (const name of UNTRUSTED_TOOLS) {
      const t = tools.find((x) => x.name === name);
      expect(t, name).toBeDefined();
      expect((t!.description ?? '').endsWith(` ${UNTRUSTED_DESCRIPTION_SUFFIX}`), name).toBe(true);
    }
  });

  it('tools that return no third-party text do not carry the warning', async () => {
    for (const t of await servedTools()) {
      if (UNTRUSTED_TOOLS.includes(t.name)) continue;
      expect(t.description ?? '', t.name).not.toContain(UNTRUSTED_DESCRIPTION_SUFFIX);
    }
  });
});

describe('tool annotations', () => {
  it('every tool follows the fleet annotation rules (reads never destroy, writes state destructiveHint)', async () => {
    expect(annotationProblems(await servedTools())).toEqual([]);
  });

  it('every write is confirm-gated', async () => {
    for (const t of await servedTools()) {
      if (t.annotations?.readOnlyHint === true) continue;
      expect(Object.keys(t.inputSchema?.properties ?? {}), `${t.name} must be confirm-gated`).toContain('confirmToken');
    }
  });
});
