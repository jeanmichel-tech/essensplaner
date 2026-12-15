import { defineConfig } from 'vite';

// Zeitpunkt des Baus, steht unten in den Einstellungen („Version vom …“)
const VERSION = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// base './' damit die Seite unter https://<name>.github.io/<repo>/ funktioniert.
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(VERSION) },
  test: { environment: 'node' },
});
