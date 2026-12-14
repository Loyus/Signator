import { BusinessCardBackLogoLayout, SignatureData } from '../../types';
import { getBusinessCardLogoUrl } from './logoPresets';

export const DEFAULT_SINGLE_BACK_LOGO_SCALE = 165;
export const DEFAULT_MULTI_BACK_LOGO_SCALE = 100;

export function getEffectiveBackLogoScale(
  explicitScale: number | undefined | null,
  count: number
): number {
  if (explicitScale !== undefined && explicitScale !== null && explicitScale > 0) {
    return explicitScale;
  }
  return count === 1 ? DEFAULT_SINGLE_BACK_LOGO_SCALE : DEFAULT_MULTI_BACK_LOGO_SCALE;
}

/**
 * Ensures that if there is a single logo on the back, its default scale is 165%
 * (instead of the previous default of 100%) so that it occupies the space nicely.
 */
export function ensureBackLogoDefaultScale(data: SignatureData): SignatureData {
  if (!data) return data;
  const available = (data.logos || []).filter(l => Boolean(getBusinessCardLogoUrl(l)));
  const backLogos = data.businessCardBackLogo === 'none'
    ? []
    : (data.businessCardBackLogos && data.businessCardBackLogos.length > 0)
      ? available.filter(l => data.businessCardBackLogos!.includes(l.id))
      : (data.businessCardBackLogo && data.businessCardBackLogo !== 'none')
        ? [data.businessCardBackLogo]
        : (available.length > 0 ? [available[0]] : []);

  if (backLogos.length === 1 && (!data.businessCardBackLogoScale || data.businessCardBackLogoScale === 100)) {
    return {
      ...data,
      businessCardBackLogoScale: DEFAULT_SINGLE_BACK_LOGO_SCALE
    };
  }
  return data;
}

export interface LogoDimensions {
  maxW: number;
  maxH: number;
}

export interface LogoLayoutOption {
  id: BusinessCardBackLogoLayout;
  label: string;
  description: string;
  iconName: string;
}

export const LOGO_LAYOUT_OPTIONS: LogoLayoutOption[] = [
  {
    id: 'row',
    label: 'En ligne',
    description: 'Tous les logos alignés côte à côte sur une seule ligne',
    iconName: 'MoveHorizontal',
  },
  {
    id: 'column',
    label: 'En colonne',
    description: 'Tous les logos superposés les uns au-dessus des autres',
    iconName: 'MoveVertical',
  },
  {
    id: 'grid',
    label: 'Grille',
    description: 'Logos répartis harmonieusement sur 2 lignes',
    iconName: 'LayoutGrid',
  },
  {
    id: 'hero-top',
    label: 'Vedette en haut',
    description: 'Premier logo mis en valeur au-dessus, les autres alignés en dessous',
    iconName: 'LayoutTemplate',
  },
  {
    id: 'hero-left',
    label: 'Vedette à gauche',
    description: 'Premier logo mis en valeur à gauche, les autres empilés à droite',
    iconName: 'Columns3',
  },
  {
    id: 'free',
    label: 'Placement libre',
    description: 'Déplacez chaque logo librement à la souris n\'importe où sur la carte',
    iconName: 'Move',
  },
];

export function getEffectiveLogoLayout(
  layout: BusinessCardBackLogoLayout | undefined,
  count: number
): BusinessCardBackLogoLayout {
  if (layout && layout !== 'auto') {
    return layout;
  }
  return count > 2 ? 'grid' : 'row';
}

export function getLogoDimensions(
  layout: BusinessCardBackLogoLayout,
  count: number,
  index: number,
  scaleFactor: number
): LogoDimensions {
  if (count <= 1) {
    return {
      maxW: Math.min(385, Math.round(260 * scaleFactor)),
      maxH: Math.min(245, Math.round(95 * scaleFactor)),
    };
  }

  switch (layout) {
    case 'row':
      return {
        maxH: Math.min(230, Math.round((count === 2 ? 80 : count === 3 ? 65 : 55) * scaleFactor)),
        maxW: Math.min(320, Math.round((count === 2 ? 180 : count === 3 ? 120 : 90) * scaleFactor)),
      };

    case 'column':
      return {
        maxH: Math.min(180, Math.round((count === 2 ? 65 : count === 3 ? 45 : 35) * scaleFactor)),
        maxW: Math.min(340, Math.round((count === 2 ? 220 : 190) * scaleFactor)),
      };

    case 'grid':
      return {
        maxH: Math.min(200, Math.round((count <= 2 ? 75 : 58) * scaleFactor)),
        maxW: Math.min(240, Math.round((count <= 2 ? 180 : 135) * scaleFactor)),
      };

    case 'hero-top':
      if (index === 0) {
        return {
          maxH: Math.min(200, Math.round(85 * scaleFactor)),
          maxW: Math.min(340, Math.round(230 * scaleFactor)),
        };
      }
      return {
        maxH: Math.min(120, Math.round(45 * scaleFactor)),
        maxW: Math.min(180, Math.round((280 / Math.max(1, count - 1)) * scaleFactor)),
      };

    case 'hero-left':
      if (index === 0) {
        return {
          maxH: Math.min(220, Math.round(120 * scaleFactor)),
          maxW: Math.min(220, Math.round(170 * scaleFactor)),
        };
      }
      return {
        maxH: Math.min(120, Math.round((190 / Math.max(1, count - 1)) * scaleFactor)),
        maxW: Math.min(160, Math.round(125 * scaleFactor)),
      };

    case 'free':
    default:
      return {
        maxH: Math.min(220, Math.round((count === 2 ? 75 : 60) * scaleFactor)),
        maxW: Math.min(300, Math.round((count === 2 ? 170 : 130) * scaleFactor)),
      };
  }
}

export function getDefaultFreePosition(index: number, count: number): { x: number; y: number } {
  if (count === 1) return { x: 0, y: 0 };
  if (count === 2) {
    return index === 0 ? { x: -80, y: 0 } : { x: 80, y: 0 };
  }
  if (count === 3) {
    if (index === 0) return { x: -95, y: 0 };
    if (index === 1) return { x: 0, y: 0 };
    return { x: 95, y: 0 };
  }
  // 4 logos or more: 2x2 grid
  const row = Math.floor(index / 2);
  const col = index % 2;
  return {
    x: col === 0 ? -75 : 75,
    y: row === 0 ? -45 : 45,
  };
}
