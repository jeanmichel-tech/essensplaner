import { defineConfig } from 'vite';

// base './' damit die Seite unter https://<name>.github.io/<repo>/ funktioniert.
export default defineConfig({
  base: './',
  test: { environment: 'node' },
});
