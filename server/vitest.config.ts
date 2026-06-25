import { defineConfig } from 'vitest/config';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const TEST_DB = join(tmpdir(), 'hf-test-db');

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: {
      NODE_ENV: 'test',
      GEN_ENGINE: 'placeholder',
      DATA_DIR: TEST_DB,
      MEDIA_DIR: join(TEST_DB, 'media'),
    },
    include: ['src/__tests__/**/*.test.ts'],
    testTimeout: 15000,
  },
});
