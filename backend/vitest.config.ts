import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: { provider: 'v8', include: ['src/**/*.ts'], reporter: ['text', 'html', 'json-summary'], exclude: ['src/server.ts','src/types/**',  'src/modules/**/*.repository.ts','!src/modules/**/prisma-*.repository.ts','src/modules/auth/password-hasher.ts','src/modules/auth/token.service.ts',], },
    },
});