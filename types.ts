
export type BlockType = 'text' | 'email' | 'phone' | 'link' | 'address' | 'custom';

declare global {
  const __APP_VERSION__: string;
}

export interface SignatureBlock {
  id: string;
  type: BlockType;
  label: string;
  value: string;
  linkText?: string;
  color?: string;
  isBold?: boolean;
  isItalic?: boolean;
  isUppercase?: boolean;
  fontSize?: number;
  lineHeight?: number;
  businessCardFontSize?: number;
  businessCardLineHeight?: number;
  businessCardWidth?: number;
  isVisible: boolean;
  isBusinessCardVisible?: boolean;
  displayLabel?: boolean; 
  customLabel?: string;
  icon?: string;
}

export interface SocialItem {
  id: string;
  network: string; 
  url: string;
  label?: string; 
  isVisible: boolean;
  icon?: string; // Used for custom icon URL
}

export interface SignatureImage {
  id: string;
  type?: 'image' | 'banner'; 
  url: string;
  linkUrl: string;
  linkType?: 'url' | 'mailto';
  mailtoEmail?: string;
  mailtoSubject?: string;
  mailtoBody?: string;
  width: number;
  height: number; // Used for fixed height mode
  originalRatio?: boolean; // NEW: If true, height is auto based on image
  borderRadius: number;
  placement: 'avatar' | 'banner-bottom' | 'banner-top';
  isVisible: boolean;
  isBusinessCardVisible?: boolean;
  title?: string;
  text?: string;
  badgeText?: string;
  buttonText?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  overlayOpacity?: number;
  textAlign?: 'left' | 'center';
  backgroundColor?: string;
  textColor?: string;
  backgroundBlur?: number;
}

export interface CustomMedia {
    id: string;
    name?: string; // Custom Label for the UI
    type: 'image' | 'banner'; 
    url: string; 
    linkUrl?: string;
    linkType?: 'url' | 'mailto';
    mailtoEmail?: string;
    mailtoSubject?: string;
    mailtoBody?: string;
    width: number;
    height?: number; // Added height for custom media scaling
    text?: string; 
    title?: string; 
    backgroundColor?: string; 
    textColor?: string; 
    isVisible: boolean;
    isBusinessCardVisible?: boolean;
    businessCardSide?: 'recto' | 'verso';
    businessCardX?: number;
    businessCardY?: number;
    businessCardWidth?: number;
    businessCardHeight?: number;
    borderRadius?: number;
    backgroundBlur?: number;
    originalRatio?: boolean;
    aspectRatio?: number;
}

export interface DonationConfig {
    isVisible: boolean;
    style: 'box' | 'text'; // New style option
    title: string;
    text: string;
    buttonText: string;
    url: string;
    emoji: string;
    textColor: string;
    backgroundColor: string;
    buttonColor: string;
    buttonTextColor: string;
}

export interface NewsletterConfig {
    isVisible: boolean;
    title: string;
    text: string;
    buttonText: string;
    url: string;
    backgroundColor: string;
    textColor: string;
    buttonColor: string;
    buttonTextColor: string;
    backgroundImage?: string;
    backgroundBlur?: number;
    width?: number;
}

export interface CompanyLogo {
  id: string;
  name?: string;
  url: string;
  staticUrl?: string;
  animatedUrl?: string;
  linkUrl: string;
  width: number;
  height?: number;
  borderWidth?: number;
  borderColor?: string;
  padding?: number;
  borderRadius?: number;
  marginTop?: number;
  marginLeft?: number;
  isVisible: boolean;
}

export interface SavedTemplate {
  id: string;
  name: string;
  customLayout: Record<string, { x: number; y: number }>;
  businessCardCustomLayout?: Record<string, { x: number; y: number; width?: number }>;
  layoutOrder: string[];
}

export interface SavedSignature {
  id: string;
  name: string;
  category?: string; // NEW: Folder support
  date: number;
  data: SignatureData;
}

export interface BusinessCardImage {
  id: string;
  url: string;
  x: number;
  y: number;
  width: number;
  height?: number;
  borderRadius?: number;
  side?: 'recto' | 'verso';
  aspectRatio?: number;
}

export interface BusinessCardText {
  id: string;
  text: string;
  x: number;
  y: number;
  width?: number;
  fontSize?: number;
  lineHeight?: number;
  color?: string;
  isBold?: boolean;
  isItalic?: boolean;
  isUppercase?: boolean;
  side: 'recto' | 'verso';
  isBusinessCardVisible?: boolean;
}

export type BusinessCardBackLogoLayout = 'auto' | 'row' | 'column' | 'grid' | 'hero-top' | 'hero-left' | 'free';

export type AiOrganizationType = 'Organization' | 'PerformingGroup' | 'LocalBusiness';

export interface AiOptimizationConfig {
  enabled: boolean;
  organizationName?: string;
  organizationType?: AiOrganizationType;
  activitySummary?: string;
  bannerEventTitle?: string;
  includeBannerEventSchema?: boolean;
}

export interface SignatureData {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  scale: number;
  lineHeight: number;
  sidebarWidth?: number; // New for sidebar template
  templateId: 'modern' | 'classic' | 'sidebar' | 'horizontal' | 'compact' | 'split' | 'association' | 'lieu' | 'custom';
  layoutOrder: string[];
  customLayout: Record<string, { x: number; y: number }>;
  businessCardCustomLayout?: Record<string, { 
    x: number; 
    y: number; 
    autoY?: boolean;
    width?: number; 
    height?: number; 
    fontSize?: number; 
    lineHeight?: number;
    isBold?: boolean;
    isItalic?: boolean;
    isUppercase?: boolean;
    color?: string;
  }>;
  businessCardFreeLayout?: boolean;
  businessCardImages?: BusinessCardImage[];
  businessCardTexts?: BusinessCardText[];
  businessCardRectoColor?: string;
  businessCardVersoColor?: string;
  businessCardVersoTextColor?: string;
  businessCardVersoText?: string;
  businessCardVersoTextFontSize?: number;
  businessCardVersoTextLineHeight?: number;
  businessCardBackLogo?: string;
  businessCardBackLogos?: string[];
  businessCardBackLogoScale?: number;
  businessCardBackLogoScales?: Record<string, number>;
  businessCardBackLogoOffsetX?: number;
  businessCardBackLogoOffsetY?: number;
  businessCardBackLogoLayout?: BusinessCardBackLogoLayout;
  businessCardBackLogoOffsets?: Record<string, { x: number; y: number }>;
  businessCardSnapEnabled?: boolean;
  businessCardShowGrid?: boolean;
  blocks: SignatureBlock[];
  socials: SocialItem[];
  images: SignatureImage[];
  customMedias: CustomMedia[];
  logos: CompanyLogo[];
  logoScale?: number;
  logoGap?: number;
  newsletter: NewsletterConfig;
  donation: DonationConfig; // New field
  aiOptimization?: AiOptimizationConfig;
}

// Common Donation Config to reuse in presets
const DEFAULT_DONATION_CONFIG = {
    isVisible: false,
    style: "text",
    title: "Un petit geste ?",
    text: "Pour vous c'est un clic, pour nous c'est une montagne de possibles ! Même le prix d'un café change tout ☕",
    buttonText: "Je soutiens l'association !",
    url: "https://example.org/don",
    emoji: "☀️",
    backgroundColor: "#FDF2F8", // Pink 50
    textColor: "#831843", // Pink 900
    buttonColor: "#DB2777", // Pink 600
    buttonTextColor: "#FFFFFF"
};

export const INITIAL_DATA: SignatureData = {
  primaryColor: "#007AFF",
  secondaryColor: "#1C1C1E",
  fontFamily: "Helvetica, Arial, sans-serif",
  scale: 1,
  lineHeight: 1.1,
  sidebarWidth: 4,
  templateId: 'association',
  layoutOrder: ['avatar', 'b1', 'b2', 'b3', 'b4', 'b5', 'b7', 'b8', 'b6', 'socials', 'donation', 'logos', 'newsletter'], 
  customLayout: {
      'avatar': { x: 20, y: 20 },
      'b1': { x: 150, y: 20 },
      'b2': { x: 150, y: 50 },
      'b3': { x: 150, y: 80 },
      'b4': { x: 150, y: 110 },
      'b5': { x: 150, y: 140 },
      'b7': { x: 150, y: 170 },
      'b8': { x: 150, y: 200 },
      'b6': { x: 150, y: 230 }, 
      'socials': { x: 150, y: 260 },
      'donation': { x: 20, y: 300 }, // Added position
      'logos': { x: 20, y: 380 },
      'newsletter': { x: 20, y: 450 }
  },
  businessCardCustomLayout: {},
  businessCardRectoColor: "#FFFFFF",
  businessCardVersoColor: "#007AFF",
  businessCardVersoTextColor: "#FFFFFF",
  businessCardVersoText: "LOGO",
  businessCardBackLogoScale: 165,
  blocks: [
    { id: 'b1', type: 'text', label: 'Nom Complet', value: 'Camille Exemple', isBold: true, isItalic: false, isVisible: true, color: 'secondary' },
    { id: 'b2', type: 'text', label: 'Poste', value: 'Chargée de communication', isBold: false, isItalic: false, isVisible: true, color: 'primary' },
    { id: 'b3', type: 'text', label: 'Entreprise', value: 'Association Exemple', isBold: true, isItalic: false, isVisible: false, color: 'secondary' },
    { id: 'b4', type: 'phone', label: 'Téléphone', value: '+33 1 23 45 67 89', isVisible: true, displayLabel: true, customLabel: 'Tél.' },
    { id: 'b5', type: 'email', label: 'Email', value: 'camille@exemple.org', isVisible: false, isBusinessCardVisible: true, displayLabel: false, customLabel: 'Email' },
    { id: 'b7', type: 'address', label: 'Bureau', value: '12 rue de l\'Exemple, 75000 Paris', isVisible: true, displayLabel: true, customLabel: 'Bureau:' },
    { id: 'b8', type: 'address', label: 'Lieu', value: '3 place de la Démo, 75000 Paris', isVisible: false, displayLabel: true, customLabel: 'Lieu:' },
    { id: 'b6', type: 'link', label: 'Site Web', value: 'https://exemple.org', linkText: 'www.exemple.org', isVisible: true, displayLabel: false, customLabel: 'Web' },
  ],
  socials: [
    { id: 's1', network: 'linkedin', url: 'https://linkedin.com', isVisible: false },
    { id: 's2', network: 'x', url: 'https://x.com', isVisible: false },
    { id: 's3', network: 'instagram', url: 'https://instagram.com', isVisible: false },
  ],
  images: [
    { id: 'img1', placement: 'avatar', type: 'image', url: 'https://placehold.co/100x100/007AFF/FFFFFF?text=Photo', linkUrl: '', width: 100, height: 100, borderRadius: 50, isVisible: false },
    { id: 'img2', placement: 'banner-bottom', type: 'image', url: 'https://placehold.co/425x100/007AFF/FFFFFF?text=Banni%C3%A8re', linkUrl: 'https://exemple.org', width: 425, height: 100, originalRatio: true, borderRadius: 4, isVisible: false, backgroundColor: '#007AFF', textColor: '#FFFFFF' },
  ],
  customMedias: [
      {
          id: 'membership-banner-default',
          name: "Bouton Adhésion",
          type: 'banner',
          url: 'https://placehold.co/500x100/007AFF/FFFFFF?text=Adh%C3%A9sion',
          linkUrl: 'https://example.org/adhesion',
          width: 500,
          height: 100,
          title: "Adhérez à l'association !",
          text: "Montrez votre soutien et rendez nos actions encore plus fortes !",
          backgroundColor: '#007AFF',
          textColor: '#FFFFFF',
          isVisible: false,
          backgroundBlur: 1.5,
          originalRatio: false
      }
  ],
  logos: [
      { id: 'l1', url: 'https://raw.githubusercontent.com/Loyus/Signator/main/public/examples/logo-1.png', linkUrl: '', width: 111, isVisible: true },
      { id: 'l2', url: 'https://raw.githubusercontent.com/Loyus/Signator/main/public/examples/logo-2.png', linkUrl: '', width: 111, isVisible: true },
      { id: 'l3', url: 'https://raw.githubusercontent.com/Loyus/Signator/main/public/examples/logo-3.png', linkUrl: '', width: 111, isVisible: true }
  ],
  newsletter: {
      isVisible: false,
      title: "Rejoignez notre Newsletter",
      text: "Recevez nos dernières actualités directement dans votre boîte mail.","buttonText": "Je m'inscris",
      url: "",
      backgroundColor: "#F5F5F7",
      textColor: "#1C1C1E",
      buttonColor: "#007AFF",
      buttonTextColor: "#FFFFFF",
      backgroundBlur: 0,
      width: 400
  },
  donation: DEFAULT_DONATION_CONFIG as DonationConfig,
  aiOptimization: {
      enabled: true,
      organizationName: 'Association Exemple',
      organizationType: 'PerformingGroup',
      activitySummary: 'Association culturelle : création artistique et programmation d\'événements.',
      includeBannerEventSchema: false
  }
};

const makePreset = (id: string, name: string, role: string, color: string, templateId: SignatureData['templateId']): SavedSignature => ({
    id,
    name,
    category: 'Exemples',
    date: 1704067200000,
    data: {
        ...INITIAL_DATA,
        primaryColor: color,
        templateId,
        blocks: INITIAL_DATA.blocks.map(b =>
            b.id === 'b1' ? { ...b, value: name } : b.id === 'b2' ? { ...b, value: role } : b
        ),
    } as SignatureData,
});

// Exemples fictifs fournis avec l'application : à remplacer par vos propres signatures.
export const PRESET_SIGNATURES: SavedSignature[] = [
    makePreset('preset-example-1', 'Camille Exemple', 'Chargée de communication', '#D4145A', 'association'),
    makePreset('preset-example-2', 'Alex Démo', 'Responsable de programmation', '#509E2F', 'lieu'),
    makePreset('preset-example-3', 'Sam Modèle', 'Direction artistique', '#4282C0', 'association'),
];
