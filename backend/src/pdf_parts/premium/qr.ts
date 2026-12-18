import QRCode from 'qrcode';
import { EVENT_META, type Invoice } from '@m-decorator/shared';

function toWhatsAppNumber(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  // Assume a bare 10-digit number is a local Indian number missing its country code,
  // matching the same +91 assumption already used in pdf_modern.ts for display.
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

// Returns null (never throws) when there's no usable phone number or QR generation
// fails, so the caller can simply skip the QR block instead of rendering something broken.
export async function buildWhatsAppQrBuffer(invoice: Invoice): Promise<Buffer | null> {
  const waNumber = toWhatsAppNumber(invoice.company?.phone);
  if (!waNumber) return null;
  const docLabel = invoice.docType === 'quote' ? 'quotation' : invoice.docType === 'receipt' ? 'receipt' : 'invoice';
  const eventMeta =
    invoice.eventType && Object.prototype.hasOwnProperty.call(EVENT_META, invoice.eventType)
      ? EVENT_META[invoice.eventType]
      : undefined;
  const greeting = eventMeta ? eventMeta.whatsappGreeting : `Hi! I have a question about my ${docLabel}`;
  const text = `${greeting}${invoice.invoiceNumber ? ` (${invoice.invoiceNumber})` : ''}.`;
  const link = `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
  try {
    return await QRCode.toBuffer(link, {
      type: 'png',
      width: 240,
      margin: 1,
      color: { dark: '#000000', light: '#FFFFFFFF' },
    });
  } catch {
    return null;
  }
}
