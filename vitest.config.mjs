import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Same as jsconfig.json: "@/*" -> "./*"
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    environment: 'node', // the hook test switches itself to jsdom
    restoreMocks: true,
    setupFiles: ['./tests/setup.js'], // jsdom stand-ins + cleanup
  },
});
