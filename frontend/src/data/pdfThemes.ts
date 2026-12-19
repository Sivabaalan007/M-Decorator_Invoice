import type { DesignStyle, PackageTier } from '@m-decorator/shared';

export type DividerStyle = 'double-rule' | 'dotted' | 'single-rule' | 'ornate-dots' | 'accent-rule';
export type CornerOrnament = 'none' | 'paisley' | 'flower' | 'sparkle' | 'crest' | 'corner-ticks';
export type CoverBand =
  | 'none'
  | 'flat'
  | 'thin-bar'
  | 'frame-outline'
  | 'arch'
  | 'mandap'
  | 'confetti'
  | 'split-header'
  | 'geometric-frame';

export type PdfLayoutKind = 'classic' | 'editorialSplit' | 'royalDossier' | 'atelierBento' | 'swissPoster';

export type ThemeGroup = 'classic' | 'wedding' | 'modern';

export interface WebPdfTheme {
  id: DesignStyle;
  label: string;
  shortLabel: string;
  group: ThemeGroup;
  layout?: PdfLayoutKind;
  colors: {
    bg: string;
    paper: string;
    ink: string;
    muted: string;
    accent: string;
    accentText: string;
    accent2: string;
    accentSoft: string;
    cardBg: string;
    cardText: string;
    border: string;
  };
  fontStyle: 'serif' | 'sans';
  decor: {
    divider: DividerStyle;
    cornerOrnament: CornerOrnament;
    coverBand: CoverBand;
  };
}

export interface WebPackagePalette {
  tier: PackageTier;
  tierName: string;
  defaultBadge: string;
  description: string;
  colors: {
    canvasBg: string;
    cardBg: string;
    cardBorder: string;
    tableHeadBg: string;
    rowDivider: string;
    ink: string;
    muted: string;
    subtle: string;
    gradStart: string;
    gradEnd: string;
    accent: string;
    accentDark: string;
    accentSoft: string;
    accentBorder: string;
    heroAmount: string;
    heroSubtext: string;
  };
}

export const THEME_GROUP_LABELS: Record<ThemeGroup, string> = {
  classic: 'Classic & Luxury',
  wedding: 'Wedding & Traditional',
  modern: 'Modern & Corporate',
};

export const PDF_LAYOUT_LABELS: Record<PdfLayoutKind, string> = {
  classic: 'Classic',
  editorialSplit: 'Sidebar Rail',
  royalDossier: 'Dark Cover',
  atelierBento: 'Bento Grid',
  swissPoster: 'Swiss Grid',
};

// Mirrors backend/src/pdf_parts/premium/theme.ts plus modernized Legacy & Swiss Modern PDF styles.
export const WEB_PDF_THEMES: Record<Exclude<DesignStyle, 'elitePackage' | 'premiumPackage'>, WebPdfTheme> = {
  legacy: {
    id: 'legacy',
    label: 'Legacy Rose',
    shortLabel: 'Legacy Rose',
    group: 'classic',
    colors: {
      bg: '#FFFBFC',
      paper: '#FFFFFF',
      ink: '#18131A',
      muted: '#5C525A',
      accent: '#9E1C49',
      accentText: '#8A173F',
      accent2: '#D4A843',
      accentSoft: '#FBF2F5',
      cardBg: '#23131A',
      cardText: '#F4D58D',
      border: '#E8D8DF',
    },
    fontStyle: 'sans',
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
  },
  modern: {
    id: 'modern',
    label: 'Modern',
    shortLabel: 'Modern',
    group: 'modern',
    colors: {
      bg: '#FBFBF9',
      paper: '#FFFFFF',
      ink: '#121316',
      muted: '#5C626E',
      accent: '#121316',
      accentText: '#121316',
      accent2: '#5C626E',
      accentSoft: '#F3F4F6',
      cardBg: '#121316',
      cardText: '#FFFFFF',
      border: '#E2E5E9',
    },
    fontStyle: 'sans',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
  },
  luxury: {
    id: 'luxury',
    label: 'Premium Luxury',
    shortLabel: 'Luxury',
    group: 'classic',
    colors: {
      bg: '#FBF9F4',
      paper: '#FFFFFF',
      ink: '#1A1A1A',
      muted: '#6B6558',
      accent: '#C9A227',
      accentText: '#7B5E14',
      accent2: '#8A6D1E',
      accentSoft: '#F3E9C7',
      cardBg: '#1A1A1A',
      cardText: '#F5EFDD',
      border: '#E4D9B4',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'none', coverBand: 'frame-outline' },
  },
  editorialNoir: {
    id: 'editorialNoir',
    label: 'Editorial Noir',
    shortLabel: 'Editorial Noir',
    group: 'classic',
    layout: 'editorialSplit',
    colors: {
      bg: '#F8F6F1',
      paper: '#FFFFFF',
      ink: '#141413',
      muted: '#5D5A52',
      accent: '#181816',
      accentText: '#181816',
      accent2: '#B8933A',
      accentSoft: '#EFECE4',
      cardBg: '#141413',
      cardText: '#F6F2E9',
      border: '#DFD9CC',
    },
    fontStyle: 'serif',
    decor: { divider: 'accent-rule', cornerOrnament: 'corner-ticks', coverBand: 'split-header' },
  },
  elegantClassic: {
    id: 'elegantClassic',
    label: 'Elegant Classic',
    shortLabel: 'Classic',
    group: 'classic',
    colors: {
      bg: '#FAF7F2',
      paper: '#FFFFFF',
      ink: '#232823',
      muted: '#5E6A5E',
      accent: '#2F4F3E',
      accentText: '#264032',
      accent2: '#B08D57',
      accentSoft: '#E7EDE7',
      cardBg: '#2F4F3E',
      cardText: '#F4EFE3',
      border: '#D8CDB3',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'corner-ticks', coverBand: 'frame-outline' },
  },
  royalHeritage: {
    id: 'royalHeritage',
    label: 'Royal Heritage',
    shortLabel: 'Heritage',
    group: 'classic',
    colors: {
      bg: '#F7F3EC',
      paper: '#FFFFFF',
      ink: '#241522',
      muted: '#6F5F6D',
      accent: '#3B1F2B',
      accentText: '#3B1F2B',
      accent2: '#C6A664',
      accentSoft: '#EAE1DA',
      cardBg: '#3B1F2B',
      cardText: '#F4E9D8',
      border: '#DED0BC',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'frame-outline' },
  },
  peacockRoyal: {
    id: 'peacockRoyal',
    label: 'Peacock Royal',
    shortLabel: 'Peacock Royal',
    group: 'classic',
    layout: 'royalDossier',
    colors: {
      bg: '#F4F9F9',
      paper: '#FFFFFF',
      ink: '#102A30',
      muted: '#45646B',
      accent: '#0F4C5C',
      accentText: '#0C3E4B',
      accent2: '#C9A227',
      accentSoft: '#E2F0F2',
      cardBg: '#0F4C5C',
      cardText: '#F4F9F9',
      border: '#C5DDE0',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'geometric-frame' },
  },
  wedding: {
    id: 'wedding',
    label: 'Indian Wedding',
    shortLabel: 'Wedding',
    group: 'wedding',
    colors: {
      bg: '#FFF8F5',
      paper: '#FFFFFF',
      ink: '#2B1220',
      muted: '#8A5A68',
      accent: '#7A234B',
      accentText: '#6B1C40',
      accent2: '#D4AF37',
      accentSoft: '#F6DCE7',
      cardBg: '#7A234B',
      cardText: '#FCEFD9',
      border: '#EAC9D6',
    },
    fontStyle: 'serif',
    decor: { divider: 'dotted', cornerOrnament: 'paisley', coverBand: 'flat' },
  },
  weddingReception: {
    id: 'weddingReception',
    label: 'Wedding Reception',
    shortLabel: 'Reception',
    group: 'wedding',
    colors: {
      bg: '#FFF5F8',
      paper: '#FFFFFF',
      ink: '#3A1220',
      muted: '#946073',
      accent: '#C2185B',
      accentText: '#9B1248',
      accent2: '#D4AF37',
      accentSoft: '#FBE1EC',
      cardBg: '#C2185B',
      cardText: '#FFF3F8',
      border: '#F3C9DC',
    },
    fontStyle: 'serif',
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'flat' },
  },
  weddingAndReception: {
    id: 'weddingAndReception',
    label: 'Wedding & Reception',
    shortLabel: 'Wed & Rec',
    group: 'wedding',
    colors: {
      bg: '#FDF5F9',
      paper: '#FFFFFF',
      ink: '#2C0B1E',
      muted: '#8A5470',
      accent: '#6B1A3F',
      accentText: '#5C1536',
      accent2: '#C9956C',
      accentSoft: '#F5E0EC',
      cardBg: '#6B1A3F',
      cardText: '#FFF0F7',
      border: '#ECC8DA',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'paisley', coverBand: 'flat' },
  },
  southIndianTraditional: {
    id: 'southIndianTraditional',
    label: 'South Indian Traditional',
    shortLabel: 'Traditional',
    group: 'wedding',
    colors: {
      bg: '#FFFBF2',
      paper: '#FFFFFF',
      ink: '#3A0C13',
      muted: '#8A5A4A',
      accent: '#9B1B30',
      accentText: '#7D1426',
      accent2: '#E8B923',
      accentSoft: '#F7E3C9',
      cardBg: '#9B1B30',
      cardText: '#FFF3D6',
      border: '#EED9A8',
    },
    fontStyle: 'serif',
    decor: { divider: 'ornate-dots', cornerOrnament: 'none', coverBand: 'arch' },
  },
  templeGold: {
    id: 'templeGold',
    label: 'Temple Gold',
    shortLabel: 'Temple Gold',
    group: 'wedding',
    layout: 'royalDossier',
    colors: {
      bg: '#FCF8EE',
      paper: '#FFFFFF',
      ink: '#2E140B',
      muted: '#6E4C36',
      accent: '#8B261D',
      accentText: '#7A1F17',
      accent2: '#C9962B',
      accentSoft: '#F6ECD4',
      cardBg: '#8B261D',
      cardText: '#FDF5E2',
      border: '#E6D3A8',
    },
    fontStyle: 'serif',
    decor: { divider: 'ornate-dots', cornerOrnament: 'paisley', coverBand: 'geometric-frame' },
  },
  mandapPandal: {
    id: 'mandapPandal',
    label: 'Mandap / Pandal',
    shortLabel: 'Mandap',
    group: 'wedding',
    colors: {
      bg: '#FBF3EC',
      paper: '#FFFFFF',
      ink: '#33150E',
      muted: '#7A5C4F',
      accent: '#8C3B2E',
      accentText: '#733024',
      accent2: '#C9A227',
      accentSoft: '#F1DCC9',
      cardBg: '#8C3B2E',
      cardText: '#FBEBDD',
      border: '#E6CBB0',
    },
    fontStyle: 'serif',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'mandap' },
  },
  floral: {
    id: 'floral',
    label: 'Floral',
    shortLabel: 'Floral',
    group: 'wedding',
    colors: {
      bg: '#F5EFE0',
      paper: '#FFFFFF',
      ink: '#33422F',
      muted: '#5F6F58',
      accent: '#4F6F52',
      accentText: '#3F5A42',
      accent2: '#E8927C',
      accentSoft: '#E8EEDD',
      cardBg: '#4F6F52',
      cardText: '#F5FBEF',
      border: '#D9E2CB',
    },
    fontStyle: 'serif',
    decor: { divider: 'dotted', cornerOrnament: 'flower', coverBand: 'none' },
  },
  pastelDream: {
    id: 'pastelDream',
    label: 'Pastel Dream',
    shortLabel: 'Pastel Dream',
    group: 'wedding',
    layout: 'atelierBento',
    colors: {
      bg: '#FCF7F8',
      paper: '#FFFFFF',
      ink: '#35262B',
      muted: '#735B63',
      accent: '#A95C6E',
      accentText: '#8C4657',
      accent2: '#C8A57E',
      accentSoft: '#F7E9EC',
      cardBg: '#6B424D',
      cardText: '#FCF5F7',
      border: '#EBD6DC',
    },
    fontStyle: 'serif',
    decor: { divider: 'dotted', cornerOrnament: 'flower', coverBand: 'frame-outline' },
  },
  botanicalSage: {
    id: 'botanicalSage',
    label: 'Botanical Sage',
    shortLabel: 'Botanical',
    group: 'wedding',
    layout: 'atelierBento',
    colors: {
      bg: '#F5F7F3',
      paper: '#FFFFFF',
      ink: '#1F2B21',
      muted: '#4F6152',
      accent: '#3D5A45',
      accentText: '#314938',
      accent2: '#B86B4B',
      accentSoft: '#E6ECE4',
      cardBg: '#2F4635',
      cardText: '#F3F6F1',
      border: '#CED8CA',
    },
    fontStyle: 'serif',
    decor: { divider: 'accent-rule', cornerOrnament: 'flower', coverBand: 'split-header' },
  },
  sunsetSangeet: {
    id: 'sunsetSangeet',
    label: 'Sunset Sangeet',
    shortLabel: 'Sangeet',
    group: 'wedding',
    layout: 'atelierBento',
    colors: {
      bg: '#FDF6F0',
      paper: '#FFFFFF',
      ink: '#2D1B2E',
      muted: '#6E5056',
      accent: '#B85014',
      accentText: '#963F0C',
      accent2: '#D99B26',
      accentSoft: '#FAEAD9',
      cardBg: '#2D1B2E',
      cardText: '#FDF4EA',
      border: '#EED2B8',
    },
    fontStyle: 'sans',
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'confetti' },
  },
  festiveCelebration: {
    id: 'festiveCelebration',
    label: 'Festive Celebration',
    shortLabel: 'Festive',
    group: 'wedding',
    colors: {
      bg: '#FFFBF5',
      paper: '#FFFFFF',
      ink: '#2A1A00',
      muted: '#855A2F',
      accent: '#C21F35',
      accentText: '#9B1729',
      accent2: '#FFB100',
      accentSoft: '#FFE9CC',
      cardBg: '#C21F35',
      cardText: '#FFF6E9',
      border: '#F6D9A8',
    },
    fontStyle: 'sans',
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'confetti' },
  },
  corporate: {
    id: 'corporate',
    label: 'Corporate',
    shortLabel: 'Corporate',
    group: 'modern',
    colors: {
      bg: '#F9FBFD',
      paper: '#FFFFFF',
      ink: '#111827',
      muted: '#5B6A7F',
      accent: '#1E3A5F',
      accentText: '#1E3A5F',
      accent2: '#2563EB',
      accentSoft: '#EEF2F7',
      cardBg: '#1E3A5F',
      cardText: '#F8FAFC',
      border: '#DCE3EC',
    },
    fontStyle: 'sans',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
  },
  swissGrid: {
    id: 'swissGrid',
    label: 'Swiss Studio',
    shortLabel: 'Swiss Studio',
    group: 'modern',
    layout: 'swissPoster',
    colors: {
      bg: '#F7F7F5',
      paper: '#FFFFFF',
      ink: '#121212',
      muted: '#575754',
      accent: '#C83E2B',
      accentText: '#A83020',
      accent2: '#121212',
      accentSoft: '#F7E8E5',
      cardBg: '#121212',
      cardText: '#F7F7F5',
      border: '#DDDDD8',
    },
    fontStyle: 'sans',
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
  },
  midnightGala: {
    id: 'midnightGala',
    label: 'Midnight Gala',
    shortLabel: 'Midnight Gala',
    group: 'modern',
    layout: 'atelierBento',
    colors: {
      bg: '#F4F6FA',
      paper: '#FFFFFF',
      ink: '#141E30',
      muted: '#4B5A70',
      accent: '#16213E',
      accentText: '#16213E',
      accent2: '#B8943E',
      accentSoft: '#E6ECF5',
      cardBg: '#16213E',
      cardText: '#F4F6FA',
      border: '#CCD5E3',
    },
    fontStyle: 'sans',
    decor: { divider: 'double-rule', cornerOrnament: 'corner-ticks', coverBand: 'geometric-frame' },
  },
  modernMinimal: {
    id: 'modernMinimal',
    label: 'Modern Minimal',
    shortLabel: 'Minimal',
    group: 'modern',
    colors: {
      bg: '#FAFAFA',
      paper: '#FFFFFF',
      ink: '#1F2937',
      muted: '#5F6672',
      accent: '#4B5563',
      accentText: '#374151',
      accent2: '#111827',
      accentSoft: '#F3F4F6',
      cardBg: '#1F2937',
      cardText: '#F9FAFB',
      border: '#E5E7EB',
    },
    fontStyle: 'sans',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'none' },
  },
  contemporaryEvent: {
    id: 'contemporaryEvent',
    label: 'Contemporary Event',
    shortLabel: 'Contemporary',
    group: 'modern',
    colors: {
      bg: '#F8FAFA',
      paper: '#FFFFFF',
      ink: '#26272B',
      muted: '#5E6570',
      accent: '#26272B',
      accentText: '#0F766E',
      accent2: '#14B8A6',
      accentSoft: '#EAFAF7',
      cardBg: '#26272B',
      cardText: '#F0FDFA',
      border: '#DDE1E4',
    },
    fontStyle: 'sans',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
  },
  editorialSplit: {
    id: 'editorialSplit',
    label: 'Editorial Split',
    shortLabel: 'Editorial Split',
    group: 'classic',
    layout: 'editorialSplit',
    colors: {
      bg: '#FAF7F2',
      paper: '#FFFFFF',
      ink: '#181412',
      muted: '#5F5750',
      accent: '#1C1917',
      accentText: '#1C1917',
      accent2: '#C99B3B',
      accentSoft: '#F3EDE1',
      cardBg: '#1C1917',
      cardText: '#FAF7F2',
      border: '#E2D9CB',
    },
    fontStyle: 'serif',
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
  },
  royalDossier: {
    id: 'royalDossier',
    label: 'Royal Dossier',
    shortLabel: 'Royal Dossier',
    group: 'wedding',
    layout: 'royalDossier',
    colors: {
      bg: '#FAF6F0',
      paper: '#FFFFFF',
      ink: '#241418',
      muted: '#665156',
      accent: '#59162B',
      accentText: '#59162B',
      accent2: '#CFA246',
      accentSoft: '#F4EAEF',
      cardBg: '#2F0D18',
      cardText: '#FAF2E3',
      border: '#E2D3C4',
    },
    fontStyle: 'serif',
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'geometric-frame' },
  },
  atelierBento: {
    id: 'atelierBento',
    label: 'Atelier Bento',
    shortLabel: 'Atelier Bento',
    group: 'modern',
    layout: 'atelierBento',
    colors: {
      bg: '#F2F1EC',
      paper: '#FFFFFF',
      ink: '#1A1C19',
      muted: '#555A52',
      accent: '#2B4C3F',
      accentText: '#233F34',
      accent2: '#C49A45',
      accentSoft: '#E8EEEA',
      cardBg: '#1E332B',
      cardText: '#F4F6F4',
      border: '#D7D5CC',
    },
    fontStyle: 'sans',
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
  },
  swissPoster: {
    id: 'swissPoster',
    label: 'Swiss Poster',
    shortLabel: 'Swiss Poster',
    group: 'modern',
    layout: 'swissPoster',
    colors: {
      bg: '#F6F6F3',
      paper: '#FFFFFF',
      ink: '#101010',
      muted: '#52524E',
      accent: '#C93A28',
      accentText: '#A82F1F',
      accent2: '#101010',
      accentSoft: '#F6E7E4',
      cardBg: '#101010',
      cardText: '#F6F6F3',
      border: '#DCDCD6',
    },
    fontStyle: 'sans',
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
  },
};

export const WEB_THEME_LIST: WebPdfTheme[] = [
  // 4 flagship structurally distinct layout designs first
  WEB_PDF_THEMES.editorialSplit,
  WEB_PDF_THEMES.royalDossier,
  WEB_PDF_THEMES.atelierBento,
  WEB_PDF_THEMES.swissPoster,
  // Classic & Luxury
  WEB_PDF_THEMES.luxury,
  WEB_PDF_THEMES.editorialNoir,
  WEB_PDF_THEMES.elegantClassic,
  WEB_PDF_THEMES.royalHeritage,
  WEB_PDF_THEMES.peacockRoyal,
  WEB_PDF_THEMES.legacy,
  // Wedding & Traditional
  WEB_PDF_THEMES.wedding,
  WEB_PDF_THEMES.weddingReception,
  WEB_PDF_THEMES.weddingAndReception,
  WEB_PDF_THEMES.southIndianTraditional,
  WEB_PDF_THEMES.templeGold,
  WEB_PDF_THEMES.mandapPandal,
  WEB_PDF_THEMES.floral,
  WEB_PDF_THEMES.pastelDream,
  WEB_PDF_THEMES.botanicalSage,
  WEB_PDF_THEMES.sunsetSangeet,
  WEB_PDF_THEMES.festiveCelebration,
  // Modern & Corporate
  WEB_PDF_THEMES.corporate,
  WEB_PDF_THEMES.swissGrid,
  WEB_PDF_THEMES.midnightGala,
  WEB_PDF_THEMES.modern,
  WEB_PDF_THEMES.modernMinimal,
  WEB_PDF_THEMES.contemporaryEvent,
];

// Mirrors backend/src/pdf_parts/package.ts
export const WEB_PACKAGE_PALETTES: Record<PackageTier, WebPackagePalette> = {
  elite: {
    tier: 'elite',
    tierName: 'Elite Format',
    defaultBadge: 'ELITE PACKAGE',
    description: 'Deep maroon & warm gold',
    colors: {
      canvasBg: '#F4F1EC',
      cardBg: '#FFFFFF',
      cardBorder: '#E6DFD3',
      tableHeadBg: '#FAF8F4',
      rowDivider: '#F1EDE6',
      ink: '#181316',
      muted: '#574F52',
      subtle: '#6F6569',
      gradStart: '#230912',
      gradEnd: '#63132B',
      accent: '#D4A843',
      accentDark: '#7A1230',
      accentSoft: '#FCF8EC',
      accentBorder: '#E7D49E',
      heroAmount: '#F7DB88',
      heroSubtext: '#E6DADF',
    },
  },
  premium: {
    tier: 'premium',
    tierName: 'Premium Format',
    defaultBadge: 'PREMIUM PACKAGE',
    description: 'Rose-magenta & soft blush',
    colors: {
      canvasBg: '#F9F3F6',
      cardBg: '#FFFFFF',
      cardBorder: '#EEDCE5',
      tableHeadBg: '#FCF7FA',
      rowDivider: '#F7ECF1',
      ink: '#1A1217',
      muted: '#5A4A53',
      subtle: '#7A6670',
      gradStart: '#380A20',
      gradEnd: '#92184E',
      accent: '#E2558F',
      accentDark: '#831843',
      accentSoft: '#FDF2F7',
      accentBorder: '#F2BFD6',
      heroAmount: '#FFC4DF',
      heroSubtext: '#F2DCE7',
    },
  },
};

export function resolveWebPdfTheme(id?: DesignStyle | null): WebPdfTheme {
  if (id && id !== 'elitePackage' && id !== 'premiumPackage' && id in WEB_PDF_THEMES) {
    return WEB_PDF_THEMES[id];
  }
  return WEB_PDF_THEMES.luxury;
}
