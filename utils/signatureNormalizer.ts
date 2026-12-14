import { INITIAL_DATA, SignatureData, SignatureImage } from '../types';

export function cloneSignatureData<T>(value: T): T {
  if (value === null || value === undefined) return value;
  return JSON.parse(JSON.stringify(value)) as T;
}

const DEFAULT_INACTIVE_AVATAR: SignatureImage = {
  id: 'img1',
  placement: 'avatar',
  type: 'image',
  url: '',
  linkUrl: '',
  width: 100,
  height: 100,
  borderRadius: 50,
  isVisible: false,
};

const DEFAULT_INACTIVE_BANNER: SignatureImage = {
  id: 'img2',
  placement: 'banner-bottom',
  type: 'image',
  url: '',
  linkUrl: '',
  width: 425,
  height: 100,
  originalRatio: true,
  borderRadius: 4,
  isVisible: false,
  backgroundColor: '#007AFF',
  textColor: '#FFFFFF',
};

const REPLACED_MEDIA_URLS: Record<string, string> = {};

const migrateMediaUrl = (url: unknown): string => {
  if (typeof url !== 'string') return '';
  return REPLACED_MEDIA_URLS[url] ?? url;
};

/**
 * Clones and structurally normalizes a loaded or imported SignatureData object
 * without ever auto-enabling or overwriting saved banners, avatars, or media URLs.
 */
export function normalizeLoadedSignatureData(raw: Partial<SignatureData> | null | undefined): SignatureData {
  const base = cloneSignatureData(INITIAL_DATA);
  if (!raw || typeof raw !== 'object') {
    return base;
  }

  const parsed = cloneSignatureData(raw);

  const hasRawImages = Array.isArray(parsed.images);
  const normalizedImages: SignatureImage[] = hasRawImages
    ? parsed.images!.map((img, idx) => ({
        ...img,
        id: img.id || `img_${idx + 1}`,
        isVisible: Boolean(img.isVisible),
        url: migrateMediaUrl(img.url),
        linkUrl: typeof img.linkUrl === 'string' ? img.linkUrl : '',
      }))
    : base.images.map((img) => ({ ...img, isVisible: false }));

  if (!normalizedImages.some((i) => i.placement === 'avatar')) {
    normalizedImages.unshift({
      ...DEFAULT_INACTIVE_AVATAR,
      id: normalizedImages.some((i) => i.id === 'img1') ? `avatar_${Date.now()}` : 'img1',
    });
  }

  if (!normalizedImages.some((i) => i.placement === 'banner-bottom' || i.placement === 'banner-top')) {
    normalizedImages.push({
      ...DEFAULT_INACTIVE_BANNER,
      id: normalizedImages.some((i) => i.id === 'img2') ? `banner_${Date.now()}` : 'img2',
    });
  }

  return {
    ...base,
    ...parsed,
    customLayout: parsed.customLayout ? { ...base.customLayout, ...parsed.customLayout } : base.customLayout,
    businessCardCustomLayout: parsed.businessCardCustomLayout ?? {},
    layoutOrder: Array.isArray(parsed.layoutOrder) ? parsed.layoutOrder : base.layoutOrder,
    blocks: Array.isArray(parsed.blocks) ? parsed.blocks : base.blocks,
    socials: Array.isArray(parsed.socials) ? parsed.socials : base.socials,
    images: normalizedImages,
    customMedias: Array.isArray(parsed.customMedias) ? parsed.customMedias : [],
    logos: Array.isArray(parsed.logos) ? parsed.logos : base.logos,
    newsletter: parsed.newsletter ? { ...base.newsletter, ...parsed.newsletter } : { ...base.newsletter, isVisible: false },
    donation: parsed.donation ? { ...base.donation, ...parsed.donation } : { ...base.donation, isVisible: false },
  };
}
