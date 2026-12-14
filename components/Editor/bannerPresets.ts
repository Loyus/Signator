export interface BannerVariant {
  label: string;
  url: string;
  isAnimated?: boolean;
}

export interface PresetBannerItem {
  title?: string;
  url: string;
  linkUrl?: string;
  variants?: BannerVariant[];
  fullWidth?: boolean;
  badge?: string;
}

export interface PresetBannerCategory {
  category: string;
  items: (string | PresetBannerItem)[];
}

export interface DisplayBannerItem {
  title?: string;
  url: string;
  linkUrl?: string;
  variants?: BannerVariant[];
  fullWidth?: boolean;
  badge?: string;
}

export interface DisplayBannerCategory {
  category: string;
  items: DisplayBannerItem[];
}

export const PRESET_BANNERS: PresetBannerCategory[] = [
  {
    category: "Exemples",
    items: [
      {
        title: "Bannière exemple",
        url: "https://placehold.co/425x100/007AFF/FFFFFF?text=Banni%C3%A8re+exemple",
        linkUrl: "https://exemple.org/"
      }
    ]
  }
];
