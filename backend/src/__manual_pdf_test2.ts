// Throwaway manual verification script — mid-point check of all 12 theme cover pages.
import { PassThrough } from 'stream';
import fs from 'fs';
import path from 'path';
import type { Invoice, DesignStyle } from '@m-decorator/shared';
import { generateInvoicePdfPremium } from './pdf_premium.js';

const OUT_DIR =
  'C:\\Users\\Sivay\\AppData\\Local\\Temp\\claude\\C--Users-Sivay-Projects-M-Decorator-Invoice\\6c76315c-9bff-4a5c-9351-f54126be22b1\\scratchpad\\pdf-preview2';
fs.mkdirSync(OUT_DIR, { recursive: true });

const THEMES: DesignStyle[] = [
  'luxury',
  'wedding',
  'corporate',
  'modernMinimal',
  'elegantClassic',
  'southIndianTraditional',
  'weddingReception',
  'mandapPandal',
  'floral',
  'royalHeritage',
  'festiveCelebration',
  'contemporaryEvent',
];

function makeInvoice(designStyle: DesignStyle): Invoice {
  return {
    invoiceNumber: `INV-2026-${Math.floor(Math.random() * 10000)}`,
    invoiceDate: '2026-07-19',
    dueDate: '2026-08-02',
    docType: 'invoice',
    designStyle,
    company: {
      name: 'M DECORATER',
      address: 'No:11A Loganathan Street, Vetri Nagar Peravallur, Chennai-82',
      phone: '9841732896',
      email: 'mdecorater001@gmail.com',
    },
    client: { title: 'Mrs', name: 'Priya Suresh', address: '24 Lake View Road, Chennai' },
    items: [
      { description: 'Reception - Stage Flower Garden (22ft) [Original]', quantity: 1, unitPrice: 15000 },
      { description: 'Entrance Mugappu Pandal (First Gate) [22ft]', quantity: 1, unitPrice: 8000 },
      { description: 'Reception Chandelier Lights', quantity: 2, unitPrice: 3000 },
    ],
    taxRate: 0.05,
  };
}

async function renderToFile(invoice: Invoice, outPath: string) {
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  (stream as any).setHeader = () => {};
  stream.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
  const done = new Promise<void>((resolve) => {
    stream.on('end', resolve);
    stream.on('finish', resolve);
  });
  await generateInvoicePdfPremium(stream as any, invoice);
  await done;
  fs.writeFileSync(outPath, Buffer.concat(chunks));
  console.log('wrote', outPath);
}

async function main() {
  for (const theme of THEMES) {
    await renderToFile(makeInvoice(theme), path.join(OUT_DIR, `${theme}.pdf`));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
