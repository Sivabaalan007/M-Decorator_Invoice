import {
  EVENT_META,
  type DesignStyle,
  type DocType,
  type EventType,
  type IconStyle,
  type Invoice,
  type LineItem,
  type PackageBundleItem,
  type PackageEntry,
  type PackageSet,
  type PackageSetItem,
  type PackageTier,
} from '@m-decorator/shared';

export const MAX_ENCODED_PAYLOAD_CHARS = 1_048_576; // 1 MB base64 cap
export const MAX_DECODED_JSON_BYTES = 1_048_576; // 1 MB decoded JSON cap

const VALID_DOC_TYPES = new Set<DocType>(['invoice', 'quote', 'receipt']);
const VALID_ICON_STYLES = new Set<IconStyle>(['abstract', 'image']);
const VALID_PACKAGE_TIERS = new Set<PackageTier>(['elite', 'premium']);
const VALID_DESIGN_STYLES = new Set<DesignStyle>([
  'legacy',
  'modern',
  'luxury',
  'wedding',
  'corporate',
  'modernMinimal',
  'elegantClassic',
  'southIndianTraditional',
  'weddingReception',
  'weddingAndReception',
  'mandapPandal',
  'floral',
  'royalHeritage',
  'festiveCelebration',
  'contemporaryEvent',
  'editorialNoir',
  'templeGold',
  'peacockRoyal',
  'pastelDream',
  'botanicalSage',
  'swissGrid',
  'sunsetSangeet',
  'midnightGala',
  'editorialSplit',
  'royalDossier',
  'atelierBento',
  'swissPoster',
  'elitePackage',
  'premiumPackage',
]);

const VALID_EVENT_TYPES = new Set<string>(Object.keys(EVENT_META));

const DEFAULT_PROD_ORIGINS = [
  'https://mdecorator-95873.web.app',
  'https://mdecorator-95873.firebaseapp.com',
  'https://sivabaalan007.github.io',
  'https://mdecorator.netlify.app',
  'https://m-decorator-invoice.netlify.app',
  'https://mdecoratorapi.netlify.app',
];

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

const LAN_DEV_ORIGIN_RE =
  /^https?:\/\/(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(?::(?:5173|4173|5000))?$/i;

function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export function getConfiguredAllowedOrigins(): Set<string> | null {
  const raw = process.env.FRONTEND_URL || process.env.ALLOWED_ORIGINS || '';
  const list = raw
    .split(',')
    .map((s) => normalizeOrigin(s))
    .filter((v): v is string => Boolean(v));
  return list.length > 0 ? new Set(list) : null;
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Non-browser clients / same-origin requests without Origin header
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  const configured = getConfiguredAllowedOrigins();
  if (configured) {
    return configured.has(normalized);
  }

  const known = new Set<string>(DEFAULT_PROD_ORIGINS);
  for (const envVar of [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.VERCEL_URL]) {
    if (!envVar) continue;
    const withProto = /^https?:\/\//i.test(envVar) ? envVar : `https://${envVar}`;
    const norm = normalizeOrigin(withProto);
    if (norm) known.add(norm);
  }

  if (known.has(normalized)) return true;

  if (process.env.NODE_ENV !== 'production') {
    if (DEFAULT_DEV_ORIGINS.includes(normalized)) return true;
    if (LAN_DEV_ORIGIN_RE.test(normalized)) return true;
  }

  return false;
}

export function buildCorsHeaders(
  requestOrigin: string | undefined,
  methods = 'GET, POST, DELETE, OPTIONS',
  exposeHeaders = 'Content-Disposition'
): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  if (exposeHeaders) {
    headers['Access-Control-Expose-Headers'] = exposeHeaders;
  }

  if (requestOrigin) {
    const normalized = normalizeOrigin(requestOrigin);
    if (normalized && isOriginAllowed(normalized)) {
      headers['Access-Control-Allow-Origin'] = normalized;
    }
  } else {
    const configured = getConfiguredAllowedOrigins();
    const fallbackOrigin = configured
      ? Array.from(configured)[0]
      : process.env.NODE_ENV !== 'production'
        ? 'http://localhost:5173'
        : DEFAULT_PROD_ORIGINS[0];
    if (fallbackOrigin) {
      headers['Access-Control-Allow-Origin'] = fallbackOrigin;
    }
  }

  return headers;
}

export const SECURITY_RESPONSE_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), serial=(), hid=()',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_BUCKETS = 10_000;

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitDecision {
  const now = Date.now();
  if (rateLimitStore.size > MAX_RATE_LIMIT_BUCKETS) {
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.resetAt <= now) rateLimitStore.delete(k);
    }
    if (rateLimitStore.size > MAX_RATE_LIMIT_BUCKETS) {
      rateLimitStore.clear();
    }
  }

  const current = rateLimitStore.get(key);
  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function extractClientIp(
  headers: Record<string, string | string[] | undefined>,
  fallbackIp?: string
): string {
  const pickHeader = (name: string): string | undefined => {
    const val = headers[name];
    const str = Array.isArray(val) ? val[0] : val;
    return typeof str === 'string' && str.trim() ? str.trim() : undefined;
  };

  const nfIp = pickHeader('x-nf-client-connection-ip') || pickHeader('x-real-ip');
  if (nfIp) return nfIp.slice(0, 64);

  const fwd = pickHeader('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  return (fallbackIp || 'unknown').slice(0, 64);
}

class PayloadValidationError extends Error {}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function readOptionalString(val: unknown, maxLen: number, fieldName: string): string | undefined {
  if (val === undefined || val === null) return undefined;
  if (typeof val !== 'string') {
    throw new PayloadValidationError(`${fieldName} must be a string.`);
  }
  if (val.length > maxLen) {
    throw new PayloadValidationError(`${fieldName} exceeds maximum length of ${maxLen} characters.`);
  }
  return val;
}

function readOptionalFiniteNumber(val: unknown, min: number, max: number, fieldName: string): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = typeof val === 'number' ? val : typeof val === 'string' ? Number(val) : NaN;
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new PayloadValidationError(`${fieldName} must be a valid number between ${min} and ${max}.`);
  }
  return num;
}

function readNullableCellNumber(
  val: unknown,
  min: number,
  max: number,
  fieldName: string
): number | null | '' | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (val === '') return '';
  const num = typeof val === 'number' ? val : typeof val === 'string' ? Number(val) : NaN;
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new PayloadValidationError(`${fieldName} must be a valid number between ${min} and ${max}.`);
  }
  return num;
}

function readStringList(src: unknown, field: string, maxItems: number, maxLen: number): string[] | undefined {
  if (src === undefined || src === null) return undefined;
  if (!Array.isArray(src)) {
    throw new PayloadValidationError(`${field} must be an array.`);
  }
  if (src.length > maxItems) {
    throw new PayloadValidationError(`Too many ${field} entries (maximum ${maxItems}).`);
  }
  const out: string[] = [];
  for (let i = 0; i < src.length; i++) {
    const str = readOptionalString(src[i], maxLen, `${field}[${i}]`);
    if (str !== undefined) out.push(str);
  }
  return out;
}

export type ValidateInvoiceResult =
  | { ok: true; invoice: Invoice }
  | { ok: false; error: string };

export function validateAndNormalizeInvoice(raw: unknown): ValidateInvoiceResult {
  try {
    if (!isPlainRecord(raw)) {
      return { ok: false, error: 'Invoice payload must be a JSON object.' };
    }

    const invoiceDate = readOptionalString(raw.invoiceDate, 40, 'invoiceDate')?.trim();
    if (!invoiceDate) {
      return { ok: false, error: 'Invalid payload. Required: invoiceDate, company.name.' };
    }

    const dueDate = readOptionalString(raw.dueDate, 40, 'dueDate');
    const invoiceNumber = readOptionalString(raw.invoiceNumber, 80, 'invoiceNumber');

    let docType: DocType = 'invoice';
    if (raw.docType !== undefined && raw.docType !== null && raw.docType !== '') {
      if (typeof raw.docType !== 'string' || !VALID_DOC_TYPES.has(raw.docType as DocType)) {
        return { ok: false, error: 'Invalid docType. Allowed: invoice, quote, receipt.' };
      }
      docType = raw.docType as DocType;
    }

    let designStyle: DesignStyle | undefined;
    if (raw.designStyle !== undefined && raw.designStyle !== null && raw.designStyle !== '') {
      if (typeof raw.designStyle !== 'string' || !VALID_DESIGN_STYLES.has(raw.designStyle as DesignStyle)) {
        return { ok: false, error: 'Invalid designStyle.' };
      }
      designStyle = raw.designStyle as DesignStyle;
    }

    let iconStyle: IconStyle | undefined;
    if (raw.iconStyle !== undefined && raw.iconStyle !== null && raw.iconStyle !== '') {
      if (typeof raw.iconStyle !== 'string' || !VALID_ICON_STYLES.has(raw.iconStyle as IconStyle)) {
        return { ok: false, error: 'Invalid iconStyle.' };
      }
      iconStyle = raw.iconStyle as IconStyle;
    }

    let eventType: EventType | undefined;
    if (raw.eventType !== undefined && raw.eventType !== null && raw.eventType !== '') {
      if (typeof raw.eventType !== 'string' || !VALID_EVENT_TYPES.has(raw.eventType)) {
        return { ok: false, error: 'Invalid eventType.' };
      }
      eventType = raw.eventType as EventType;
    }

    if (!isPlainRecord(raw.company)) {
      return { ok: false, error: 'Invalid payload. Required: invoiceDate, company.name.' };
    }
    const compName = readOptionalString(raw.company.name, 120, 'company.name')?.trim();
    if (!compName) {
      return { ok: false, error: 'Invalid payload. Required: invoiceDate, company.name.' };
    }
    const compAddr = readOptionalString(raw.company.address, 400, 'company.address');
    const compPhone = readOptionalString(raw.company.phone, 40, 'company.phone');
    const compEmail = readOptionalString(raw.company.email, 120, 'company.email');

    const clientObj: Invoice['client'] = {};
    if (raw.client !== undefined && raw.client !== null) {
      if (!isPlainRecord(raw.client)) {
        return { ok: false, error: 'client must be an object.' };
      }
      if (raw.client.title !== undefined && raw.client.title !== null && raw.client.title !== '') {
        if (raw.client.title !== 'Mr' && raw.client.title !== 'Mrs') {
          return { ok: false, error: 'Invalid client.title.' };
        }
        clientObj.title = raw.client.title;
      }
      const cName = readOptionalString(raw.client.name, 120, 'client.name');
      const cAddr = readOptionalString(raw.client.address, 400, 'client.address');
      const cPhone = readOptionalString(raw.client.phone, 40, 'client.phone');
      const cEmail = readOptionalString(raw.client.email, 120, 'client.email');
      if (cName !== undefined) clientObj.name = cName;
      if (cAddr !== undefined) clientObj.address = cAddr;
      if (cPhone !== undefined) clientObj.phone = cPhone;
      if (cEmail !== undefined) clientObj.email = cEmail;
    }

    const items: LineItem[] = [];
    if (raw.items !== undefined && raw.items !== null) {
      if (!Array.isArray(raw.items)) {
        return { ok: false, error: 'items must be an array.' };
      }
      if (raw.items.length > 500) {
        return { ok: false, error: 'Too many line items (maximum 500).' };
      }
      for (let i = 0; i < raw.items.length; i++) {
        const it = raw.items[i];
        if (!isPlainRecord(it)) {
          return { ok: false, error: `items[${i}] must be an object.` };
        }
        const desc = readOptionalString(it.description, 500, `items[${i}].description`);
        const qty = readNullableCellNumber(it.quantity, 0, 1_000_000_000, `items[${i}].quantity`);
        const unitPrice = readNullableCellNumber(it.unitPrice, 0, 1_000_000_000_000, `items[${i}].unitPrice`);
        const amount = readNullableCellNumber(it.amount, 0, 10_000_000_000_000, `items[${i}].amount`);

        const normalizedItem: LineItem = {
          description: desc ?? '',
          quantity: qty ?? null,
          unitPrice: unitPrice ?? null,
        };
        if (amount !== undefined) normalizedItem.amount = amount;
        if (typeof it.hideAmount === 'boolean') normalizedItem.hideAmount = it.hideAmount;
        if (typeof it.showHyphen === 'boolean') normalizedItem.showHyphen = it.showHyphen;
        items.push(normalizedItem);
      }
    }

    const notes = readOptionalString(raw.notes, 5000, 'notes');
    const terms = readOptionalString(raw.terms, 5000, 'terms');
    const taxRate = readOptionalFiniteNumber(raw.taxRate, 0, 1, 'taxRate');
    const subtotal = readOptionalFiniteNumber(raw.subtotal, 0, 10_000_000_000_000, 'subtotal');
    const taxAmount = readOptionalFiniteNumber(raw.taxAmount, 0, 10_000_000_000_000, 'taxAmount');
    const totalAmount = readOptionalFiniteNumber(raw.totalAmount, 0, 10_000_000_000_000, 'totalAmount');
    const customTotal = readOptionalFiniteNumber(raw.customTotal, 0, 10_000_000_000_000, 'customTotal');
    const useCustomTotal = typeof raw.useCustomTotal === 'boolean' ? raw.useCustomTotal : undefined;

    let payment: Invoice['payment'] | undefined;
    if (raw.payment !== undefined && raw.payment !== null) {
      if (!isPlainRecord(raw.payment)) {
        return { ok: false, error: 'payment must be an object.' };
      }
      const amt = readOptionalFiniteNumber(raw.payment.amount, 0, 10_000_000_000_000, 'payment.amount');
      const pDate = readOptionalString(raw.payment.date, 40, 'payment.date');
      const pMethod = readOptionalString(raw.payment.method, 60, 'payment.method');
      const pRef = readOptionalString(raw.payment.reference, 120, 'payment.reference');
      let pType: 'Advance' | 'Balance' | undefined;
      if (raw.payment.type !== undefined && raw.payment.type !== null && raw.payment.type !== '') {
        if (raw.payment.type !== 'Advance' && raw.payment.type !== 'Balance') {
          return { ok: false, error: 'Invalid payment.type.' };
        }
        pType = raw.payment.type;
      }

      if (docType === 'receipt' && (amt === undefined || !pDate?.trim())) {
        return { ok: false, error: 'Receipt requires payment.amount (number) and payment.date (ISO date).' };
      }
      if (amt !== undefined || pDate) {
        payment = {
          amount: amt ?? 0,
          date: pDate ?? '',
          ...(pMethod !== undefined ? { method: pMethod } : {}),
          ...(pType !== undefined ? { type: pType } : {}),
          ...(pRef !== undefined ? { reference: pRef } : {}),
        };
      }
    } else if (docType === 'receipt') {
      return { ok: false, error: 'Receipt requires payment.amount (number) and payment.date (ISO date).' };
    }

    let timeline: Array<{ time: string; label: string }> | undefined;
    if (raw.timeline !== undefined && raw.timeline !== null) {
      if (!Array.isArray(raw.timeline)) return { ok: false, error: 'timeline must be an array.' };
      if (raw.timeline.length > 50) return { ok: false, error: 'Too many timeline entries (maximum 50).' };
      timeline = [];
      for (let i = 0; i < raw.timeline.length; i++) {
        const entry = raw.timeline[i];
        if (!isPlainRecord(entry)) return { ok: false, error: `timeline[${i}] must be an object.` };
        const t = readOptionalString(entry.time, 60, `timeline[${i}].time`);
        const l = readOptionalString(entry.label, 300, `timeline[${i}].label`);
        timeline.push({ time: t ?? '', label: l ?? '' });
      }
    }

    const whyChooseUs = readStringList(raw.whyChooseUs, 'whyChooseUs', 20, 200);
    const badges = readStringList(raw.badges, 'badges', 20, 100);

    let testimonials: Array<{ name: string; quote: string }> | undefined;
    if (raw.testimonials !== undefined && raw.testimonials !== null) {
      if (!Array.isArray(raw.testimonials)) return { ok: false, error: 'testimonials must be an array.' };
      if (raw.testimonials.length > 20) return { ok: false, error: 'Too many testimonials (maximum 20).' };
      testimonials = [];
      for (let i = 0; i < raw.testimonials.length; i++) {
        const t = raw.testimonials[i];
        if (!isPlainRecord(t)) return { ok: false, error: `testimonials[${i}] must be an object.` };
        const tName = readOptionalString(t.name, 100, `testimonials[${i}].name`);
        const tQuote = readOptionalString(t.quote, 500, `testimonials[${i}].quote`);
        testimonials.push({ name: tName ?? '', quote: tQuote ?? '' });
      }
    }

    const isPackageDoc = typeof raw.isPackageDoc === 'boolean' ? raw.isPackageDoc : undefined;
    let packageTier: PackageTier | undefined;
    if (raw.packageTier !== undefined && raw.packageTier !== null && raw.packageTier !== '') {
      if (typeof raw.packageTier !== 'string' || !VALID_PACKAGE_TIERS.has(raw.packageTier as PackageTier)) {
        return { ok: false, error: 'Invalid packageTier.' };
      }
      packageTier = raw.packageTier as PackageTier;
    }
    const packageBadge = readOptionalString(raw.packageBadge, 80, 'packageBadge');

    let packageSets: PackageSet[] | undefined;
    if (raw.packageSets !== undefined && raw.packageSets !== null) {
      if (!Array.isArray(raw.packageSets)) return { ok: false, error: 'packageSets must be an array.' };
      if (raw.packageSets.length > 40) return { ok: false, error: 'Too many package sets (maximum 40).' };
      packageSets = [];
      for (let sIdx = 0; sIdx < raw.packageSets.length; sIdx++) {
        const rawSet = raw.packageSets[sIdx];
        if (!isPlainRecord(rawSet)) return { ok: false, error: `packageSets[${sIdx}] must be an object.` };
        const setId = readOptionalString(rawSet.id, 100, `packageSets[${sIdx}].id`);
        const setTitle = readOptionalString(rawSet.title, 120, `packageSets[${sIdx}].title`);

        const parsedSet: PackageSet = {
          id: setId || `set-${sIdx}`,
          title: setTitle ?? '',
        };

        if (rawSet.entries !== undefined && rawSet.entries !== null) {
          if (!Array.isArray(rawSet.entries)) {
            return { ok: false, error: `packageSets[${sIdx}].entries must be an array.` };
          }
          if (rawSet.entries.length > 100) {
            return { ok: false, error: `Too many entries in packageSets[${sIdx}] (maximum 100).` };
          }
          const entries: PackageEntry[] = [];
          for (let eIdx = 0; eIdx < rawSet.entries.length; eIdx++) {
            const ent = rawSet.entries[eIdx];
            if (!isPlainRecord(ent)) return { ok: false, error: `packageSets[${sIdx}].entries[${eIdx}] must be an object.` };
            const eId = readOptionalString(ent.id, 100, `entries[${eIdx}].id`);
            const eAmt = readOptionalFiniteNumber(ent.amount, 0, 10_000_000_000_000, `entries[${eIdx}].amount`);

            if (ent.kind === 'combined') {
              const label = readOptionalString(ent.label, 120, `entries[${eIdx}].label`);
              if (!Array.isArray(ent.items)) {
                return { ok: false, error: `entries[${eIdx}].items must be an array.` };
              }
              if (ent.items.length > 100) {
                return { ok: false, error: `Too many bundle items in entries[${eIdx}] (maximum 100).` };
              }
              const bItems: PackageBundleItem[] = [];
              for (let bIdx = 0; bIdx < ent.items.length; bIdx++) {
                const bi = ent.items[bIdx];
                if (!isPlainRecord(bi)) return { ok: false, error: `bundle item[${bIdx}] must be an object.` };
                const bName = readOptionalString(bi.name, 300, `bundle.items[${bIdx}].name`);
                const bSub = readOptionalString(bi.subtitle, 300, `bundle.items[${bIdx}].subtitle`);
                const bQty = readOptionalString(bi.quantityText, 40, `bundle.items[${bIdx}].quantityText`);
                bItems.push({
                  name: bName ?? '',
                  ...(bSub !== undefined ? { subtitle: bSub } : {}),
                  ...(bQty !== undefined ? { quantityText: bQty } : {}),
                });
              }
              entries.push({
                id: eId || `bundle-${eIdx}`,
                kind: 'combined',
                label: label ?? '',
                amount: eAmt ?? null,
                items: bItems,
              });
            } else {
              const eName = readOptionalString(ent.name, 300, `entries[${eIdx}].name`);
              const eSub = readOptionalString(ent.subtitle, 300, `entries[${eIdx}].subtitle`);
              const eQty = readOptionalString(ent.quantityText, 40, `entries[${eIdx}].quantityText`);
              entries.push({
                id: eId || `single-${eIdx}`,
                kind: 'single',
                name: eName ?? '',
                ...(eSub !== undefined ? { subtitle: eSub } : {}),
                ...(eQty !== undefined ? { quantityText: eQty } : {}),
                amount: eAmt ?? null,
              });
            }
          }
          parsedSet.entries = entries;
        }

        if (rawSet.pricingMode === 'itemized' || rawSet.pricingMode === 'combined') {
          parsedSet.pricingMode = rawSet.pricingMode;
        }
        const pkgLabel = readOptionalString(rawSet.packageLabel, 120, `packageSets[${sIdx}].packageLabel`);
        if (pkgLabel !== undefined) parsedSet.packageLabel = pkgLabel;
        const pkgAmt = readOptionalFiniteNumber(
          rawSet.packageAmount,
          0,
          10_000_000_000_000,
          `packageSets[${sIdx}].packageAmount`
        );
        if (pkgAmt !== undefined) parsedSet.packageAmount = pkgAmt;

        if (rawSet.items !== undefined && rawSet.items !== null) {
          if (!Array.isArray(rawSet.items)) return { ok: false, error: `packageSets[${sIdx}].items must be an array.` };
          if (rawSet.items.length > 100) return { ok: false, error: `Too many legacy items in packageSets[${sIdx}].` };
          const legItems: PackageSetItem[] = [];
          for (let lIdx = 0; lIdx < rawSet.items.length; lIdx++) {
            const li = rawSet.items[lIdx];
            if (!isPlainRecord(li)) return { ok: false, error: `packageSets[${sIdx}].items[${lIdx}] must be an object.` };
            const lName = readOptionalString(li.name, 300, `legacyItem[${lIdx}].name`);
            const lSub = readOptionalString(li.subtitle, 300, `legacyItem[${lIdx}].subtitle`);
            const lQty = readOptionalString(li.quantityText, 40, `legacyItem[${lIdx}].quantityText`);
            const lAmt = readOptionalFiniteNumber(li.amount, 0, 10_000_000_000_000, `legacyItem[${lIdx}].amount`);
            legItems.push({
              name: lName ?? '',
              ...(lSub !== undefined ? { subtitle: lSub } : {}),
              ...(lQty !== undefined ? { quantityText: lQty } : {}),
              ...(lAmt !== undefined ? { amount: lAmt } : {}),
            });
          }
          parsedSet.items = legItems;
        }

        packageSets.push(parsedSet);
      }
    }

    const isPkg =
      Boolean(isPackageDoc) || designStyle === 'elitePackage' || designStyle === 'premiumPackage';
    if ((docType === 'invoice' || docType === 'quote') && items.length === 0 && (!isPkg || !packageSets?.length)) {
      return { ok: false, error: 'Quote/Invoice require at least one line item.' };
    }

    const invoice: Invoice = {
      invoiceNumber: invoiceNumber ?? '',
      invoiceDate,
      ...(dueDate !== undefined ? { dueDate } : {}),
      docType,
      ...(designStyle !== undefined ? { designStyle } : {}),
      ...(iconStyle !== undefined ? { iconStyle } : {}),
      ...(eventType !== undefined ? { eventType } : {}),
      company: {
        name: compName,
        ...(compAddr !== undefined ? { address: compAddr } : {}),
        ...(compPhone !== undefined ? { phone: compPhone } : {}),
        ...(compEmail !== undefined ? { email: compEmail } : {}),
      },
      client: clientObj,
      items,
      ...(notes !== undefined ? { notes } : {}),
      ...(taxRate !== undefined ? { taxRate } : {}),
      ...(subtotal !== undefined ? { subtotal } : {}),
      ...(taxAmount !== undefined ? { taxAmount } : {}),
      ...(totalAmount !== undefined ? { totalAmount } : {}),
      ...(useCustomTotal !== undefined ? { useCustomTotal } : {}),
      ...(customTotal !== undefined ? { customTotal } : {}),
      ...(payment !== undefined ? { payment } : {}),
      ...(terms !== undefined ? { terms } : {}),
      ...(timeline !== undefined ? { timeline } : {}),
      ...(whyChooseUs !== undefined ? { whyChooseUs } : {}),
      ...(badges !== undefined ? { badges } : {}),
      ...(testimonials !== undefined ? { testimonials } : {}),
      ...(isPackageDoc !== undefined ? { isPackageDoc } : {}),
      ...(packageTier !== undefined ? { packageTier } : {}),
      ...(packageBadge !== undefined ? { packageBadge } : {}),
      ...(packageSets !== undefined ? { packageSets } : {}),
    };

    return { ok: true, invoice };
  } catch (err) {
    if (err instanceof PayloadValidationError) {
      return { ok: false, error: err.message };
    }
    throw err;
  }
}
