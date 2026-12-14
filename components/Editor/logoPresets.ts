import { CompanyLogo } from '../../types';

export interface LogoVariant {
  url: string;
  label: string;
  isAnimated: boolean;
  styleKey?: string;
}

export interface LogoPreset {
  name: string;
  variants: LogoVariant[];
}

export const LOGO_PRESETS: LogoPreset[] = [
  {
    name: 'Logo exemple',
    variants: [
      { url: 'https://raw.githubusercontent.com/Loyus/Signator/main/public/examples/logo-1.png', label: 'Fixe', isAnimated: false }
    ]
  }
];

export function getLogoVariantInfo(url: string): { preset: LogoPreset; variant: LogoVariant } | null {
  for (const preset of LOGO_PRESETS) {
    const variant = preset.variants.find(v => v.url === url);
    if (variant) {
      return { preset, variant };
    }
  }
  return null;
}

export function isAnimatedLogoUrl(url?: string): boolean {
  if (!url) return false;
  const info = getLogoVariantInfo(url);
  if (info) return info.variant.isAnimated;
  const clean = url.split('?')[0].toLowerCase();
  return clean.endsWith('.gif') || url.toLowerCase().includes('/giphy.gif');
}

/**
 * Returns the static (non-animated) logo URL for printed business cards.
 * Returns null if the logo is animated-only with no static equivalent.
 */
export function getBusinessCardLogoUrl(logo: CompanyLogo): string | null {
  if (!logo || !logo.url) return null;

  // 1. Explicit static URL on custom logo
  if (logo.staticUrl && logo.staticUrl.trim() && !isAnimatedLogoUrl(logo.staticUrl)) {
    return logo.staticUrl.trim();
  }

  // 2. Preset logo lookup: map animated variant to static counterpart
  const info = getLogoVariantInfo(logo.url);
  if (info) {
    if (!info.variant.isAnimated) {
      return logo.url;
    }
    const matchingStatic =
      (info.variant.styleKey && info.preset.variants.find(v => !v.isAnimated && v.styleKey === info.variant.styleKey)) ||
      info.preset.variants.find(v => !v.isAnimated);
    return matchingStatic ? matchingStatic.url : null;
  }

  // 3. Reject standalone animated GIFs without a static counterpart
  if (isAnimatedLogoUrl(logo.url)) {
    return null;
  }

  return logo.url;
}
