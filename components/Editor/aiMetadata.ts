import {
  AiOptimizationConfig,
  AiOrganizationType,
  CustomMedia,
  SignatureBlock,
  SignatureData,
  SignatureImage,
  SocialItem,
} from '../../types';
import { PRESET_BANNERS } from './bannerPresets';

export interface BannerPresetMatch {
  title?: string;
  category: string;
  linkUrl?: string;
  schemaType: string;
  description: string;
}

export interface ResolvedAiMetadata {
  enabled: boolean;
  name: string;
  role: string;
  organizationName: string;
  organizationType: AiOrganizationType;
  orgSchemaUrl: string;
  activitySummary: string;
  includeBannerEventSchema: boolean;
  bannerEventTitle: string;
  hasVisibleCompanyBlock: boolean;
  rootAriaLabel?: string;
  orgAriaLabel?: string;
  avatarAlt: string;
  activeBannerMatch: BannerPresetMatch | null;
}

// Associer ici le nom de fichier d'un logo à son nom d'organisation (utilisé pour le texte alternatif).
const KNOWN_LOGO_MAP: Record<string, { name: string; orgHint?: string }> = {};

const SOCIAL_LABELS: Record<string, string> = {
  linkedin: 'LinkedIn',
  x: 'X (Twitter)',
  twitter: 'X (Twitter)',
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  website: 'Site web',
  github: 'GitHub',
  behance: 'Behance',
  dribbble: 'Dribbble',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  spotify: 'Spotify',
  pinterest: 'Pinterest',
  discord: 'Discord',
  twitch: 'Twitch',
};

export function matchPresetBannerByUrl(url?: string): BannerPresetMatch | null {
  if (!url) return null;
  const cleanUrl = url.trim();
  for (const cat of PRESET_BANNERS) {
    for (const rawItem of cat.items) {
      if (typeof rawItem === 'string') {
        if (rawItem === cleanUrl) {
          return buildPresetMatch(cat.category, undefined, undefined);
        }
      } else {
        const matchesMain = rawItem.url === cleanUrl;
        const matchesVariant = rawItem.variants?.some((v) => v.url === cleanUrl);
        if (matchesMain || matchesVariant) {
          return buildPresetMatch(cat.category, rawItem.title, rawItem.linkUrl);
        }
      }
    }
  }
  return null;
}

function buildPresetMatch(
  category: string,
  title?: string,
  linkUrl?: string
): BannerPresetMatch {
  if (category === 'Spectacles' || category === 'Archives') {
    const cleanTitle = (title || 'Spectacle').replace(/\s*\(Archive\)$/i, '');
    return {
      title: cleanTitle,
      category: 'Spectacles',
      linkUrl,
      schemaType: 'https://schema.org/TheaterEvent',
      description: `Spectacle : ${cleanTitle}`,
    };
  }
  if (category === 'Événements & Voeux') {
    const cleanTitle = title || 'Actualité culturelle';
    return {
      title: cleanTitle,
      category,
      linkUrl,
      schemaType: 'https://schema.org/Event',
      description: `Actualité / Événement : ${cleanTitle}`,
    };
  }
  return {
    title: title || 'Communication partenaire',
    category,
    linkUrl,
    schemaType: 'https://schema.org/CreativeWork',
    description: title || `Communication — ${category}`,
  };
}

export function inferOrganizationFromData(data: SignatureData): {
  name: string;
  suggestedType: AiOrganizationType;
  suggestedActivitySummary: string;
} {
  const companyBlock = data.blocks.find((b) => b.id === 'b3' || b.label === 'Entreprise');
  if (companyBlock?.value?.trim()) {
    const clean = companyBlock.value.trim();
    const lower = clean.toLowerCase();
    const isPerforming = lower.includes('compagnie') || lower.includes('spectacle') || lower.includes('théâtre');
    return {
      name: clean,
      suggestedType: isPerforming ? 'PerformingGroup' : 'Organization',
      suggestedActivitySummary: '',
    };
  }
  return { name: '', suggestedType: 'Organization', suggestedActivitySummary: '' };
}

export function resolveAiMetadata(data: SignatureData): ResolvedAiMetadata {
  const cfg: Partial<AiOptimizationConfig> = data.aiOptimization || {};
  const enabled = cfg.enabled ?? true;

  const nameBlock = data.blocks.find((b) => b.id === 'b1' || b.label === 'Nom Complet');
  const roleBlock = data.blocks.find((b) => b.id === 'b2' || b.label === 'Poste');
  const companyBlock = data.blocks.find((b) => b.id === 'b3' || b.label === 'Entreprise');

  const name = (nameBlock?.isVisible ? nameBlock.value : '')?.trim() || '';
  const role = (roleBlock?.isVisible ? roleBlock.value : '')?.trim() || '';

  const inferredOrg = inferOrganizationFromData(data);
  const organizationName =
    cfg.organizationName !== undefined ? cfg.organizationName.trim() : inferredOrg.name;
  const organizationType: AiOrganizationType =
    cfg.organizationType || inferredOrg.suggestedType || 'Organization';
  const orgSchemaUrl = `https://schema.org/${organizationType}`;

  const activitySummary =
    cfg.activitySummary !== undefined
      ? cfg.activitySummary.trim()
      : inferredOrg.suggestedActivitySummary;
  const includeBannerEventSchema = cfg.includeBannerEventSchema ?? false;

  const visibleBanners = data.images.filter(
    (i) => (i.placement === 'banner-bottom' || i.placement === 'banner-top') && i.isVisible
  );
  let activeBannerMatch: BannerPresetMatch | null = null;
  for (const b of visibleBanners) {
    const match = matchPresetBannerByUrl(b.url);
    if (match) {
      activeBannerMatch = match;
      break;
    }
    if (b.title || b.text) {
      activeBannerMatch = {
        title: b.title || b.text,
        category: 'Bannière personnalisée',
        linkUrl: b.linkUrl,
        schemaType: 'https://schema.org/CreativeWork',
        description: [b.title, b.text].filter(Boolean).join(' — '),
      };
      break;
    }
  }

  const bannerEventTitle =
    cfg.bannerEventTitle !== undefined && cfg.bannerEventTitle.trim() !== ''
      ? cfg.bannerEventTitle.trim()
      : (activeBannerMatch?.title || '').trim();

  const rootParts: string[] = [];
  if (name) {
    rootParts.push(role ? `Signature professionnelle de ${name}, ${role}` : `Signature professionnelle de ${name}`);
  }
  if (organizationName) {
    rootParts.push(organizationName);
  }
  if (activitySummary) {
    rootParts.push(activitySummary);
  }
  if (bannerEventTitle && includeBannerEventSchema) {
    rootParts.push(`Actualité en cours : ${bannerEventTitle}`);
  }

  const avatarAlt = name
    ? `Portrait de ${name}${role ? ` (${role})` : ''}`
    : 'Portrait professionnel';

  const orgParts = [organizationName, activitySummary].filter(Boolean);

  return {
    enabled,
    name,
    role,
    organizationName,
    organizationType,
    orgSchemaUrl,
    activitySummary,
    includeBannerEventSchema,
    bannerEventTitle,
    hasVisibleCompanyBlock: Boolean(companyBlock?.isVisible && companyBlock?.value?.trim()),
    rootAriaLabel: rootParts.length > 0 ? rootParts.join(' — ') : undefined,
    orgAriaLabel: orgParts.length > 0 ? orgParts.join(' — ') : undefined,
    avatarAlt,
    activeBannerMatch,
  };
}

export function getBlockSemanticRole(
  block: SignatureBlock
): 'name' | 'jobTitle' | 'worksFor' | 'telephone' | 'email' | 'workLocation' | 'url' | null {
  if (block.id === 'b1' || block.label === 'Nom Complet') return 'name';
  if (block.id === 'b2' || block.label === 'Poste') return 'jobTitle';
  if (block.id === 'b3' || block.label === 'Entreprise') return 'worksFor';
  if (block.type === 'phone') return 'telephone';
  if (block.type === 'email') return 'email';
  if (block.type === 'address') return 'workLocation';
  if (block.type === 'link') return 'url';
  return null;
}

export function getLogoAltText(url: string, fallbackOrg?: string): string {
  for (const [key, info] of Object.entries(KNOWN_LOGO_MAP)) {
    if (url.includes(key)) {
      return `Logo ${info.name}`;
    }
  }
  return fallbackOrg ? `Logo ${fallbackOrg}` : 'Logo organisation';
}

export function getSocialAccessibleLabel(
  item: SocialItem,
  personName?: string,
  orgName?: string
): { networkLabel: string; ariaLabel: string } {
  const networkLabel =
    item.network === 'custom-text'
      ? item.label || 'Lien'
      : SOCIAL_LABELS[item.network] || item.network;
  const owner = personName || orgName;
  const ariaLabel = owner ? `${networkLabel} — ${owner}` : networkLabel;
  return { networkLabel, ariaLabel };
}

export function getBannerSemantics(
  img: Pick<SignatureImage, 'url' | 'title' | 'text' | 'linkUrl' | 'linkType' | 'mailtoSubject'>,
  meta: ResolvedAiMetadata
): {
  alt: string;
  ariaLabel: string;
  schemaType?: string;
  eventTitle?: string;
  eventDescription?: string;
} {
  const presetMatch = matchPresetBannerByUrl(img.url);
  const customOverrideTitle = meta.bannerEventTitle?.trim();
  const title =
    img.title?.trim() ||
    presetMatch?.title ||
    customOverrideTitle ||
    img.mailtoSubject?.trim() ||
    '';
  const text = img.text?.trim() || '';

  let alt = '';
  if (title && text) {
    alt = `${title} — ${text}`;
  } else if (presetMatch) {
    alt = customOverrideTitle && customOverrideTitle !== presetMatch.title
      ? `${customOverrideTitle} — ${presetMatch.description}`
      : presetMatch.description;
  } else if (title) {
    alt = meta.organizationName ? `${title} — ${meta.organizationName}` : title;
  } else if (meta.organizationName) {
    alt = `Bannière d'information — ${meta.organizationName}`;
  } else {
    alt = "Bannière d'information professionnelle";
  }

  const ariaLabel = img.linkUrl || presetMatch?.linkUrl
    ? `${alt} (ouvrir le lien)`
    : alt;

  const schemaType =
    meta.enabled && meta.includeBannerEventSchema
      ? presetMatch?.schemaType || (title ? 'https://schema.org/CreativeWork' : undefined)
      : undefined;

  return {
    alt,
    ariaLabel,
    schemaType,
    eventTitle: title || undefined,
    eventDescription: text || presetMatch?.description || undefined,
  };
}

export function getCustomMediaSemantics(
  media: CustomMedia,
  meta: ResolvedAiMetadata
): { alt: string; ariaLabel: string; schemaType?: string } {
  const presetMatch = matchPresetBannerByUrl(media.url);
  const title = media.title?.trim() || media.name?.trim() || presetMatch?.title || '';
  const text = media.text?.trim() || '';
  const alt = [title, text].filter(Boolean).join(' — ') || (meta.organizationName ? `Visuel — ${meta.organizationName}` : 'Visuel de signature');
  const ariaLabel = media.linkUrl ? `${alt} (ouvrir le lien)` : alt;
  const schemaType =
    meta.enabled && meta.includeBannerEventSchema && media.type === 'banner'
      ? presetMatch?.schemaType || 'https://schema.org/CreativeWork'
      : undefined;
  return { alt, ariaLabel, schemaType };
}

export interface SemanticAuditItem {
  label: string;
  schemaType: string;
  value: string;
}

export function buildSemanticAudit(data: SignatureData): SemanticAuditItem[] {
  const meta = resolveAiMetadata(data);
  if (!meta.enabled) return [];

  const items: SemanticAuditItem[] = [];
  if (meta.name) {
    items.push({
      label: 'Personne',
      schemaType: 'Identité',
      value: meta.role ? `${meta.name} — ${meta.role}` : meta.name,
    });
  }
  if (meta.organizationName) {
    items.push({
      label: 'Structure',
      schemaType: 'Organisation',
      value: meta.activitySummary
        ? `${meta.organizationName} — ${meta.activitySummary}`
        : meta.organizationName,
    });
  }

  const contactValues: string[] = [];
  data.blocks.forEach((b) => {
    if (!b.isVisible || !b.value.trim()) return;
    if (b.type === 'phone') contactValues.push(`Tél : ${b.value.trim()}`);
    if (b.type === 'email') contactValues.push(`E-mail : ${b.value.trim()}`);
    if (b.type === 'address') {
      const addrLabel = (b.customLabel || b.label || 'Adresse').replace(/:$/, '').trim();
      contactValues.push(`${addrLabel} : ${b.value.trim()}`);
    }
    if (b.type === 'link') {
      contactValues.push(`Site : ${b.linkText?.trim() || b.value.trim()}`);
    }
  });
  const visibleSocials = data.socials.filter((s) => s.isVisible && s.url?.trim());
  if (visibleSocials.length > 0) {
    const netNames = visibleSocials.map((s) => SOCIAL_LABELS[s.network] || s.label || s.network);
    contactValues.push(`Réseaux : ${netNames.join(', ')}`);
  }
  if (contactValues.length > 0) {
    items.push({
      label: 'Coordonnées réelles',
      schemaType: 'Contact',
      value: contactValues.join(' • '),
    });
  }

  const visibleBanner = data.images.find(
    (i) => (i.placement === 'banner-bottom' || i.placement === 'banner-top') && i.isVisible
  );
  if (visibleBanner) {
    const bSem = getBannerSemantics(visibleBanner, meta);
    if (meta.includeBannerEventSchema) {
      const categoryLabel =
        meta.activeBannerMatch?.category === 'Spectacles'
          ? 'Spectacle'
          : meta.activeBannerMatch?.category === 'Événements & Voeux'
            ? 'Événement'
            : 'Actualité';
      items.push({
        label: 'Bannière mise en avant',
        schemaType: categoryLabel,
        value: bSem.alt,
      });
    } else {
      items.push({
        label: 'Visuel bannière',
        schemaType: 'Neutre',
        value: bSem.alt,
      });
    }
  }

  return items;
}
