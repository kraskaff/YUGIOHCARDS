import { defineConfig } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Dev-only sink used by dev/foil-lab.html to persist rendered frames for
// side-by-side shader calibration. Never registered in a production build.
function frameCapturePlugin() {
  return {
    name: 'foil-lab-frame-capture',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__save-frame', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('POST only');
          return;
        }
        const safeName = String(req.headers['x-frame-name'] || 'frame').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
        const target = resolve(process.cwd(), 'dev/captures', `${safeName}.png`);
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => {
          try {
            mkdirSync(dirname(target), { recursive: true });
            writeFileSync(target, Buffer.concat(chunks));
            res.statusCode = 200;
            res.end(target);
          } catch (error) {
            res.statusCode = 500;
            res.end(String(error));
          }
        });
      });
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [frameCapturePlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.js']
  }
});
