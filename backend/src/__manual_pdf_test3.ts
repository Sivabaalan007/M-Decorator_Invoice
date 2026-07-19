// Throwaway final verification script for Phase 2 — exercises every new feature:
// all 12 themes, eventType tagline/greeting variation, whyChooseUs/badges/testimonials/
// terms/timeline sections, Thank You page, and legacy/modern regression.
// Testimonial/why-choose-us content below is placeholder TEST DATA ONLY (never shipped —
// the real VENDOR config in frontend/src/config.ts ships with these arrays empty).
import { PassThrough } from 'stream';
import fs from 'fs';
import path from 'path';
import type { Invoice, DesignStyle, DocType } from '@m-decorator/shared';
import { generateInvoicePdf } from './pdf.js';
import { generateInvoicePdfModern } from './pdf_modern.js';
import { generateInvoicePdfPremium } from './pdf_premium.js';

const OUT_DIR =
  'C:\\Users\\Sivay\\AppData\\Local\\Temp\\claude\\C--Users-Sivay-Projects-M-Decorator-Invoice\\6c76315c-9bff-4a5c-9351-f54126be22b1\\scratchpad\\pdf-preview3';
fs.mkdirSync(OUT_DIR, { recursive: true });

const ALL_THEMES: DesignStyle[] = [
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

function makeFullInvoice(docType: DocType, designStyle: DesignStyle): Invoice {
  const inv: Invoice = {
    invoiceNumber: `INV-2026-${Math.floor(Math.random() * 10000)}`,
    invoiceDate: '2026-07-19',
    dueDate: '2026-08-02',
    docType,
    designStyle,
    eventType: 'wedding',
    company: {
      name: 'M DECORATER',
      address: 'No:11A Loganathan Street, Vetri Nagar Peravallur, Chennai-82',
      phone: '9841732896',
      email: 'mdecorater001@gmail.com',
    },
    client: {
      title: 'Mrs',
      name: 'Priya Suresh',
      address: '24 Lake View Road, Chennai',
      phone: '9876543210',
      email: 'priya@example.com',
    },
    items: [
      { description: 'Reception - Stage Flower Garden (22ft) [Original]', quantity: 1, unitPrice: 15000 },
      { description: 'Entrance Mugappu Pandal (First Gate) [22ft]', quantity: 1, unitPrice: 8000 },
      { description: 'Reception Chandelier Lights', quantity: 2, unitPrice: 3000 },
    ],
    taxRate: docType === 'invoice' ? 0.05 : 0,
    whyChooseUs: ['[TEST] Dedicated event coordinator for every booking', '[TEST] Premium quality decor materials'],
    badges: ['[TEST] Est. 2015', '[TEST] Custom Themes'],
    testimonials: [{ name: '[TEST] Sample Client', quote: 'Placeholder quote for rendering verification only.' }],
    terms: '[TEST] 50% advance required to confirm booking. Balance due on the day of the event.',
    timeline: [
      { time: '9:00 AM', label: 'Entrance & pandal setup begins' },
      { time: '2:00 PM', label: 'Stage and flower decoration complete' },
    ],
  };
  if (docType === 'receipt') {
    inv.payment = { amount: 25000, date: '2026-07-19', method: 'Online', type: 'Advance' };
  }
  return inv;
}

async function renderToFile(fn: (res: any, invoice: Invoice) => any, invoice: Invoice, outPath: string) {
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  (stream as any).setHeader = () => {};
  stream.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
  const done = new Promise<void>((resolve) => {
    stream.on('end', resolve);
    stream.on('finish', resolve);
  });
  await fn(stream, invoice);
  await done;
  fs.writeFileSync(outPath, Buffer.concat(chunks));
  console.log('wrote', outPath);
}

async function main() {
  for (const theme of ALL_THEMES) {
    await renderToFile(generateInvoicePdfPremium, makeFullInvoice('invoice', theme), path.join(OUT_DIR, `${theme}-full.pdf`));
  }
  await renderToFile(generateInvoicePdfPremium, makeFullInvoice('quote', 'wedding'), path.join(OUT_DIR, 'quote-full.pdf'));
  await renderToFile(generateInvoicePdfPremium, makeFullInvoice('receipt', 'wedding'), path.join(OUT_DIR, 'receipt-full.pdf'));

  // Regression: legacy/modern must still render fine even with the new optional fields present.
  await renderToFile(generateInvoicePdf, makeFullInvoice('invoice', 'legacy'), path.join(OUT_DIR, 'legacy-full.pdf'));
  await renderToFile(generateInvoicePdfModern as any, makeFullInvoice('invoice', 'modern'), path.join(OUT_DIR, 'modern-full.pdf'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
