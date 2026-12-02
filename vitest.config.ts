import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    env: { TZ: 'UTC' },
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.tsx'],
    restoreMocks: true,
  },
});
