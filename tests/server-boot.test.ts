/**
 * End-to-end boot guard (mcp-utils `/test` kit): the npm bin boots with
 * node_modules, and dist/bundle.js — copied ALONE into a temp dir, as a .mcpb
 * install unpacks it — boots without them. Both run with NO credentials, which
 * proves the deferred-config-error pattern end to end.
 */
import { join } from 'node:path';
import { defineServerBootSuite } from '@chrischall/mcp-utils/test';

defineServerBootSuite({
  root: join(import.meta.dirname, '..'),
  // A floor, never the exact count: tests/index.test.ts owns the roster.
  minTools: 20,
  mustInclude: ['juggle_healthcheck'],
  blankEnv: ['JUGGLE_EMAIL', 'JUGGLE_PASSWORD'],
});
