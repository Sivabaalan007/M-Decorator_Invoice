export interface LineItem {
  description: string;
  quantity: number | null | '';
  unitPrice: number | null | '';
  amount?: number | null | '';
  hideAmount?: boolean;
  showHyphen?: boolean;
}

export type DocType = 'invoice' | 'quote' | 'receipt';

export type IconStyle = 'abstract' | 'image';

export type DesignStyle =
  | 'legacy'
  | 'modern'
  | 'luxury'
  | 'wedding'
  | 'corporate'
  | 'modernMinimal'
  | 'elegantClassic'
  | 'southIndianTraditional'
  | 'weddingReception'
  | 'weddingAndReception'
  | 'mandapPandal'
  | 'floral'
  | 'royalHeritage'
  | 'festiveCelebration'
  | 'contemporaryEvent'
  | 'editorialNoir'
  | 'templeGold'
  | 'peacockRoyal'
  | 'pastelDream'
  | 'botanicalSage'
  | 'swissGrid'
  | 'sunsetSangeet'
  | 'midnightGala'
  | 'editorialSplit'
  | 'royalDossier'
  | 'atelierBento'
  | 'swissPoster'
  | 'elitePackage'
  | 'premiumPackage';

export type PackageTier = 'elite' | 'premium';

export interface PackageSetItem {
  name: string;
  subtitle?: string;
  quantityText?: string;
  amount?: number | null;
}

export interface PackageBundleItem {
  name: string;
  subtitle?: string;
  quantityText?: string;
}

export type PackageEntry =
  | {
      id: string;
      kind: 'single';
      name: string;
      subtitle?: string;
      quantityText?: string;
      amount?: number | null;
    }
  | {
      id: string;
      kind: 'combined';
      label: string;
      amount?: number | null;
      items: PackageBundleItem[];
    };

export interface PackageSet {
  id: string;
  title: string;
  entries?: PackageEntry[];
  // Legacy fields retained for backward compatibility with previously saved documents
  pricingMode?: 'itemized' | 'combined';
  packageLabel?: string;
  packageAmount?: number | null;
  items?: PackageSetItem[];
}

export type EventType =
  | 'wedding'
  | 'reception'
  | 'birthday'
  | 'corporate'
  | 'housewarming'
  | 'temple'
  | 'engagement'
  | 'babyShower'
  | 'anniversary'
  | 'other';

export interface EventMeta {
  label: string;
  // Cover-page tagline for premium PDF themes.
  tagline: string;
  // Opening line for the WhatsApp-contact QR block's prefilled message.
  whatsappGreeting: string;
  // Which premium theme (DesignStyle) this occasion suggests as a smart default.
  suggestedTheme: DesignStyle;
}

export const EVENT_META: Record<EventType, EventMeta> = {
  wedding: {
    label: 'Wedding',
    tagline: 'Crafted with care for your special day',
    whatsappGreeting: 'Hi! I have a question about my wedding',
    suggestedTheme: 'wedding',
  },
  reception: {
    label: 'Reception',
    tagline: 'Celebrating your big day in style',
    whatsappGreeting: 'Hi! I have a question about my reception',
    suggestedTheme: 'weddingReception',
  },
  birthday: {
    label: 'Birthday',
    tagline: 'Here is to another wonderful year',
    whatsappGreeting: 'Hi! I have a question about my birthday celebration',
    suggestedTheme: 'festiveCelebration',
  },
  corporate: {
    label: 'Corporate Event',
    tagline: 'Professionally planned, flawlessly executed',
    whatsappGreeting: 'Hi! I have a question about our corporate event',
    suggestedTheme: 'corporate',
  },
  housewarming: {
    label: 'Housewarming',
    tagline: 'Wishing you warmth and happiness in your new home',
    whatsappGreeting: 'Hi! I have a question about the housewarming',
    suggestedTheme: 'floral',
  },
  temple: {
    label: 'Temple Function',
    tagline: 'Blessings and traditions, beautifully arranged',
    whatsappGreeting: 'Hi! I have a question about the temple function',
    suggestedTheme: 'southIndianTraditional',
  },
  engagement: {
    label: 'Engagement',
    tagline: 'The beginning of your forever',
    whatsappGreeting: 'Hi! I have a question about the engagement',
    suggestedTheme: 'royalHeritage',
  },
  babyShower: {
    label: 'Baby Shower',
    tagline: 'Celebrating the newest little one on the way',
    whatsappGreeting: 'Hi! I have a question about the baby shower',
    suggestedTheme: 'floral',
  },
  anniversary: {
    label: 'Anniversary',
    tagline: 'Celebrating years of love and togetherness',
    whatsappGreeting: 'Hi! I have a question about the anniversary',
    suggestedTheme: 'elegantClassic',
  },
  other: {
    label: 'Other',
    tagline: 'Crafted to make your event unforgettable',
    whatsappGreeting: 'Hi! I have a question about my event',
    suggestedTheme: 'modernMinimal',
  },
};

export interface Invoice {
  invoiceNumber: string;
  invoiceDate: string; // ISO date string
  dueDate?: string; // ISO date string
  docType?: DocType; // 'invoice' | 'quote' | 'receipt'
  designStyle?: DesignStyle;
  iconStyle?: IconStyle;
  eventType?: EventType;
  company: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  client: {
    title?: 'Mr' | 'Mrs';
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  items: LineItem[];
  notes?: string;
  taxRate?: number; // 0-1 e.g. 0.07 for 7%
  subtotal?: number;
  taxAmount?: number;
  totalAmount?: number;
  useCustomTotal?: boolean;
  customTotal?: number;
  payment?: {
    amount: number;
    date: string; // ISO
    method?: string;
    type?: 'Advance' | 'Balance';
    reference?: string;
  };
  // Optional premium-PDF extras. All vendor-supplied (never fabricated by tooling) and
  // rendered only when non-empty.
  terms?: string;
  timeline?: Array<{ time: string; label: string }>;
  whyChooseUs?: string[];
  badges?: string[];
  testimonials?: Array<{ name: string; quote: string }>;
  // Package-format documents (Elite / Premium set-based Quote, Invoice, Receipt)
  isPackageDoc?: boolean;
  packageTier?: PackageTier;
  packageBadge?: string;
  packageSets?: PackageSet[];
}
