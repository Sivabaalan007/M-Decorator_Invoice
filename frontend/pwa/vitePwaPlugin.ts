import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

function walkFiles(dir: string, rootDir = dir): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, rootDir));
    } else if (entry.isFile()) {
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

const EXCLUDED_EXACT = new Set(['sw.js', '_redirects', 'robots.txt', 'logo.svg', 'healthz']);

export function pwaServiceWorkerPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';

  return {
    name: 'mdecorator-pwa-sw',
    apply: 'build',
    configResolved(config) {
      rootDir = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) return;

      const templatePath = path.resolve(rootDir, 'pwa/sw.template.js');
      const template = fs.readFileSync(templatePath, 'utf8');

      // Precache core app shell; leave heavy optional PDF parser chunks to runtime caching.
      const precacheFiles = walkFiles(outDir)
        .filter((f) => {
          if (EXCLUDED_EXACT.has(f)) return false;
          if (/^assets\/(pdf\.worker|vendor-pdfjs|mDecoratorPdfParser)/.test(f)) return false;
          return true;
        })
        .sort();

      const hash = crypto.createHash('sha256');
      hash.update(template);
      for (const rel of precacheFiles) {
        hash.update(rel);
        hash.update(fs.readFileSync(path.join(outDir, rel)));
      }
      const version = hash.digest('hex').slice(0, 12);

      const output = template
        .replace("'__SW_CACHE_VERSION__'", JSON.stringify(version))
        .replace('/* __SW_PRECACHE_URLS__ */ []', JSON.stringify(precacheFiles, null, 2));

      fs.writeFileSync(path.join(outDir, 'sw.js'), output, 'utf8');
    },
  };
}
