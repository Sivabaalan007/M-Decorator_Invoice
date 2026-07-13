import fs from 'fs';
import path from 'path';

const IS_SERVERLESS = !!process.env.AWS_REGION || !!process.env.GCP_PROJECT || !!process.env.AZURE_REGION;
// In serverless/container platforms with read-only FS, use /tmp for ephemeral font downloads
const CACHE_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'fonts-cache')
  : path.resolve(process.cwd(), 'backend/.cache/fonts');

async function ensureDir(dir: string) {
  await fs.promises.mkdir(dir, { recursive: true });
}

function hashName(input: string) {
  // Simple hash for filename safety
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

async function downloadToFile(url: string, destPath: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download font: ${url} (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.promises.writeFile(destPath, buf);
}

async function materializeFontFromUrl(url: string): Promise<string> {
  await ensureDir(CACHE_DIR);
  const extGuess = path.extname(new URL(url).pathname) || '.ttf';
  const fname = `${hashName(url)}${extGuess}`;
  const outPath = path.join(CACHE_DIR, fname);
  if (!fs.existsSync(outPath)) {
    await downloadToFile(url, outPath);
  }
  return outPath;
}

async function prepareFontsFromEnvUrls() {
  try {
    const regUrl = process.env.PDF_FONT_URL_REGULAR;
    const boldUrl = process.env.PDF_FONT_URL_BOLD;

    if (regUrl && /^https?:/i.test(regUrl) && !process.env.PDF_FONT_REGULAR) {
      const p = await materializeFontFromUrl(regUrl);
      process.env.PDF_FONT_REGULAR = p;
    }
    if (boldUrl && /^https?:/i.test(boldUrl) && !process.env.PDF_FONT_BOLD) {
      const p = await materializeFontFromUrl(boldUrl);
      process.env.PDF_FONT_BOLD = p;
    }
  } catch (err) {
    // Do not crash server if font download fails; fallback will be used.
    console.warn('[font-bootstrap] Font download failed:', (err as Error).message);
  }
}

// Fire-and-forget; server can start while this resolves.
// renderers will fallback to built-in fonts until download completes.
prepareFontsFromEnvUrls();
