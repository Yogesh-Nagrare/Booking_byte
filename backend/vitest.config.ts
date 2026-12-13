import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/server.ts',
        'src/types/**',
        // type-only ports (no runtime code)
        'src/modules/auth/user.repository.ts',
        'src/modules/auth/password-hasher.ts',
        'src/modules/auth/token.service.ts',
        'src/modules/events/event.repository.ts',
        'src/modules/events/event-query.repository.ts',
        'src/modules/bookings/booking.repository.ts',
      ],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});