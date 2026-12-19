// Data-driven theme configs for the "premium" PDF renderer (render.ts).
// Adding a new theme should mean adding an entry here, not new renderer code — the
// three "decor" axes below (divider / cornerOrnament / coverBand) are independent so
// 12 themes can mix and match a small set of hand-drawn decoration primitives instead
// of each needing bespoke rendering logic.

export type PdfLayoutKind = 'classic' | 'editorialSplit' | 'royalDossier' | 'atelierBento' | 'swissPoster';

export type PremiumThemeId =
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
  | 'swissPoster';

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

export interface PdfTheme {
  id: PremiumThemeId;
  label: string;
  layout?: PdfLayoutKind;
  colors: {
    bg: string; // page background wash
    paper: string; // card/paper surface
    ink: string; // primary text
    muted: string; // secondary text
    accent: string; // primary brand accent
    accentText?: string; // accessible text variant when accent is too light on bg/accentSoft
    accent2: string; // secondary accent (gold highlight, steel-blue highlight, etc.)
    accentSoft: string; // tint of accent, used for zebra rows / soft backgrounds
    cardBg: string; // pricing/meta card background
    cardText: string; // text color on cardBg
    border: string; // hairline border/divider color
  };
  fonts: {
    heading: string; // PDFKit standard font name for cover/section titles
    headingBold: string;
  };
  decor: {
    divider: DividerStyle;
    cornerOrnament: CornerOrnament;
    coverBand: CoverBand;
  };
  headingLetterSpacing: number;
}

export const PREMIUM_THEMES: Record<PremiumThemeId, PdfTheme> = {
  luxury: {
    id: 'luxury',
    label: 'Premium Luxury',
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
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'none', coverBand: 'frame-outline' },
    headingLetterSpacing: 3,
  },
  wedding: {
    id: 'wedding',
    label: 'Indian Wedding',
    colors: {
      bg: '#FFF8F5',
      paper: '#FFFFFF',
      ink: '#2B1220',
      muted: '#8A5A68',
      accent: '#7A234B',
      accent2: '#D4AF37',
      accentSoft: '#F6DCE7',
      cardBg: '#7A234B',
      cardText: '#FCEFD9',
      border: '#EAC9D6',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'paisley', coverBand: 'flat' },
    headingLetterSpacing: 2,
  },
  corporate: {
    id: 'corporate',
    label: 'Corporate Professional',
    colors: {
      bg: '#FFFFFF',
      paper: '#FFFFFF',
      ink: '#111827',
      muted: '#64748B',
      accent: '#1E3A5F',
      accent2: '#2563EB',
      accentSoft: '#EEF2F7',
      cardBg: '#1E3A5F',
      cardText: '#F8FAFC',
      border: '#E2E8F0',
    },
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
    headingLetterSpacing: 1.5,
  },
  modernMinimal: {
    id: 'modernMinimal',
    label: 'Modern Minimal',
    colors: {
      bg: '#FFFFFF',
      paper: '#FFFFFF',
      ink: '#1F2937',
      muted: '#6B7280',
      accent: '#4B5563',
      accent2: '#111827',
      accentSoft: '#F3F4F6',
      cardBg: '#1F2937',
      cardText: '#F9FAFB',
      border: '#E5E7EB',
    },
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'none' },
    headingLetterSpacing: 4,
  },
  elegantClassic: {
    id: 'elegantClassic',
    label: 'Elegant Classic',
    colors: {
      bg: '#FAF7F2',
      paper: '#FFFFFF',
      ink: '#232823',
      muted: '#5E6A5E',
      accent: '#2F4F3E',
      accent2: '#B08D57',
      accentSoft: '#E7EDE7',
      cardBg: '#2F4F3E',
      cardText: '#F4EFE3',
      border: '#D8CDB3',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'corner-ticks', coverBand: 'frame-outline' },
    headingLetterSpacing: 2.5,
  },
  southIndianTraditional: {
    id: 'southIndianTraditional',
    label: 'South Indian Traditional',
    colors: {
      bg: '#FFFBF2',
      paper: '#FFFFFF',
      ink: '#3A0C13',
      muted: '#8A5A4A',
      accent: '#9B1B30',
      accent2: '#E8B923',
      accentSoft: '#F7E3C9',
      cardBg: '#9B1B30',
      cardText: '#FFF3D6',
      border: '#EED9A8',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'ornate-dots', cornerOrnament: 'none', coverBand: 'arch' },
    headingLetterSpacing: 2,
  },
  weddingReception: {
    id: 'weddingReception',
    label: 'Wedding Reception',
    colors: {
      bg: '#FFF5F8',
      paper: '#FFFFFF',
      ink: '#3A1220',
      muted: '#946073',
      accent: '#C2185B',
      accent2: '#D4AF37',
      accentSoft: '#FBE1EC',
      cardBg: '#C2185B',
      cardText: '#FFF3F8',
      border: '#F3C9DC',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'flat' },
    headingLetterSpacing: 2.5,
  },
  mandapPandal: {
    id: 'mandapPandal',
    label: 'Mandap / Pandal Inspired',
    colors: {
      bg: '#FBF3EC',
      paper: '#FFFFFF',
      ink: '#33150E',
      muted: '#7A5C4F',
      accent: '#8C3B2E',
      accent2: '#C9A227',
      accentSoft: '#F1DCC9',
      cardBg: '#8C3B2E',
      cardText: '#FBEBDD',
      border: '#E6CBB0',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'mandap' },
    headingLetterSpacing: 2,
  },
  floral: {
    id: 'floral',
    label: 'Floral Theme',
    colors: {
      bg: '#F5EFE0',
      paper: '#FFFFFF',
      ink: '#33422F',
      muted: '#5F6F58',
      accent: '#4F6F52',
      accent2: '#E8927C',
      accentSoft: '#E8EEDD',
      cardBg: '#4F6F52',
      cardText: '#F5FBEF',
      border: '#D9E2CB',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'flower', coverBand: 'none' },
    headingLetterSpacing: 1.5,
  },
  royalHeritage: {
    id: 'royalHeritage',
    label: 'Royal Heritage',
    colors: {
      bg: '#F7F3EC',
      paper: '#FFFFFF',
      ink: '#241522',
      muted: '#6F5F6D',
      accent: '#3B1F2B',
      accent2: '#C6A664',
      accentSoft: '#EAE1DA',
      cardBg: '#3B1F2B',
      cardText: '#F4E9D8',
      border: '#DED0BC',
    },
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'frame-outline' },
    headingLetterSpacing: 3,
  },
  festiveCelebration: {
    id: 'festiveCelebration',
    label: 'Festive Celebration',
    colors: {
      bg: '#FFFBF5',
      paper: '#FFFFFF',
      ink: '#2A1A00',
      muted: '#855A2F',
      accent: '#C21F35',
      accent2: '#FFB100',
      accentSoft: '#FFE9CC',
      cardBg: '#C21F35',
      cardText: '#FFF6E9',
      border: '#F6D9A8',
    },
    fonts: { heading: 'Helvetica-Bold', headingBold: 'Helvetica-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'confetti' },
    headingLetterSpacing: 2,
  },
  contemporaryEvent: {
    id: 'contemporaryEvent',
    label: 'Contemporary Event',
    colors: {
      bg: '#FFFFFF',
      paper: '#FFFFFF',
      ink: '#26272B',
      muted: '#6B7280',
      accent: '#26272B',
      accent2: '#14B8A6',
      accentSoft: '#EAFAF7',
      cardBg: '#26272B',
      cardText: '#F0FDFA',
      border: '#DDE1E4',
    },
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
    headingLetterSpacing: 2,
  },
  weddingAndReception: {
    id: 'weddingAndReception',
    label: 'Wedding & Reception',
    colors: {
      bg: '#FDF5F9',
      paper: '#FFFFFF',
      ink: '#2C0B1E',
      muted: '#8A5470',
      accent: '#6B1A3F',
      accent2: '#C9956C',
      accentSoft: '#F5E0EC',
      cardBg: '#6B1A3F',
      cardText: '#FFF0F7',
      border: '#ECC8DA',
    },
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'paisley', coverBand: 'flat' },
    headingLetterSpacing: 2.5,
  },
  editorialNoir: {
    id: 'editorialNoir',
    label: 'Editorial Noir',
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
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'accent-rule', cornerOrnament: 'corner-ticks', coverBand: 'split-header' },
    headingLetterSpacing: 3,
  },
  templeGold: {
    id: 'templeGold',
    label: 'Temple Gold',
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
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'ornate-dots', cornerOrnament: 'paisley', coverBand: 'geometric-frame' },
    headingLetterSpacing: 2.2,
  },
  peacockRoyal: {
    id: 'peacockRoyal',
    label: 'Peacock Royal',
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
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'geometric-frame' },
    headingLetterSpacing: 2.5,
  },
  pastelDream: {
    id: 'pastelDream',
    label: 'Pastel Dream',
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
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'flower', coverBand: 'frame-outline' },
    headingLetterSpacing: 2,
  },
  botanicalSage: {
    id: 'botanicalSage',
    label: 'Botanical Sage',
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
    fonts: { heading: 'Times-Roman', headingBold: 'Times-Bold' },
    decor: { divider: 'accent-rule', cornerOrnament: 'flower', coverBand: 'split-header' },
    headingLetterSpacing: 2,
  },
  swissGrid: {
    id: 'swissGrid',
    label: 'Swiss Studio',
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
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
    headingLetterSpacing: 1.5,
  },
  sunsetSangeet: {
    id: 'sunsetSangeet',
    label: 'Sunset Sangeet',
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
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'dotted', cornerOrnament: 'sparkle', coverBand: 'confetti' },
    headingLetterSpacing: 2,
  },
  midnightGala: {
    id: 'midnightGala',
    label: 'Midnight Gala',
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
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'corner-ticks', coverBand: 'geometric-frame' },
    headingLetterSpacing: 2.2,
  },
  editorialSplit: {
    id: 'editorialSplit',
    label: 'Editorial Split',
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
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
    headingLetterSpacing: 2,
  },
  royalDossier: {
    id: 'royalDossier',
    label: 'Royal Dossier',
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
    fonts: { heading: 'Times-Bold', headingBold: 'Times-Bold' },
    decor: { divider: 'double-rule', cornerOrnament: 'crest', coverBand: 'geometric-frame' },
    headingLetterSpacing: 2.5,
  },
  atelierBento: {
    id: 'atelierBento',
    label: 'Atelier Bento',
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
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'single-rule', cornerOrnament: 'none', coverBand: 'thin-bar' },
    headingLetterSpacing: 1.5,
  },
  swissPoster: {
    id: 'swissPoster',
    label: 'Swiss Poster',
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
    fonts: { heading: 'Inter-Regular', headingBold: 'Inter-Bold' },
    decor: { divider: 'accent-rule', cornerOrnament: 'none', coverBand: 'split-header' },
    headingLetterSpacing: 1,
  },
};

export function isPremiumThemeId(id?: string | null): id is PremiumThemeId {
  return Object.prototype.hasOwnProperty.call(PREMIUM_THEMES, id ?? '');
}

export function resolvePremiumTheme(id?: string | null): PdfTheme {
  return PREMIUM_THEMES[isPremiumThemeId(id) ? id : 'luxury'];
}
