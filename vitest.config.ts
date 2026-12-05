import { defineFleetConfig } from '@chrischall/mcp-utils/test/vitest';

// No coverage thresholds here (the repo never enforced them); the report keeps
// the old scope: src/ minus the stdio entry.
export default defineFleetConfig({
  include: ['tests/**/*.test.ts'],
  test: { coverage: { provider: 'v8', include: ['src/**/*.ts'], exclude: ['src/index.ts'] } },
});
