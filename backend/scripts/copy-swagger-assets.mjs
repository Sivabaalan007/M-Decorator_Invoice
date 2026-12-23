import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(__dirname, '..');
const vendorDir = path.join(backendDir, 'public', 'vendor');

const swaggerDistDir = path.dirname(require.resolve('swagger-ui-dist/package.json'));
fs.mkdirSync(vendorDir, { recursive: true });

for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
  const src = path.join(swaggerDistDir, file);
  const dest = path.join(vendorDir, file);
  fs.copyFileSync(src, dest);
}
console.log('Copied Swagger UI assets to backend/public/vendor');
