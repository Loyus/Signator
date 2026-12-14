import { SignatureData } from '../../types';

export interface ResolvedElementRect {
  x: number;
  y: number;
  width: number;
  fontSize?: number;
  lineHeight?: number;
  displayText?: string;
}

export const CARD_WIDTH = 400;
export const CARD_HEIGHT = 260;
export const DEFAULT_LEFT_X = 26;
export const DEFAULT_TOP_Y = 24;
export const DEFAULT_AVATAR_SIZE = 114;
export const DEFAULT_AVATAR_X = CARD_WIDTH - 24 - DEFAULT_AVATAR_SIZE; // 262
export const DEFAULT_AVATAR_Y = 22;

export const DEFAULT_NAME_FONT_SIZE = 24;
export const DEFAULT_NAME_LINE_HEIGHT = 1.06;
export const DEFAULT_ROLE_FONT_SIZE = 14;
export const DEFAULT_ROLE_LINE_HEIGHT = 1.18;
export const DEFAULT_CONTACT_FONT_SIZE = 13;
export const DEFAULT_CONTACT_LINE_HEIGHT = 1.14;

const NAME_ROLE_GAP = 2;
const ROLE_CONTACTS_GAP = 14;
const CONTACTS_ITEM_GAP = 2;

const NAME_PARTICLES = new Set([
  'le', 'la', 'les', 'de', 'du', 'des', 'd', 'l',
  'da', 'di', 'del', 'della', 'van', 'von', 'der', 'den',
  'el', 'al', 'ben', 'saint', 'sainte', 'st', 'ste',
]);

let cachedMeasureCanvas: HTMLCanvasElement | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!cachedMeasureCanvas) {
    cachedMeasureCanvas = document.createElement('canvas');
  }
  return cachedMeasureCanvas.getContext('2d');
}

function measureTextWidth(
  str: string,
  fontSize: number,
  fontFamily: string,
  isBold: boolean,
  isItalic: boolean,
  letterSpacingEm = 0
): number {
  const ctx = getMeasureContext();
  if (!ctx) {
    const avgCharWidth = fontSize * (isBold ? 0.6 : 0.54);
    return str.length * avgCharWidth;
  }
  ctx.font = `${isItalic ? 'italic ' : ''}${isBold ? 'bold ' : ''}${fontSize}px ${fontFamily}`;
  const base = ctx.measureText(str).width;
  if (!letterSpacingEm || str.length <= 1) return base;
  return base + (str.length - 1) * (letterSpacingEm * fontSize);
}

/**
 * Formats a full name intelligently onto 2 balanced lines when needed
 * (e.g. when a large profile photo narrows the header or the name is long),
 * keeping French particles ("Le Goff", "de la Tour") attached to the surname.
 * Never overrides explicit user newlines.
 */
export function formatBusinessCardName(
  rawName: string,
  width: number,
  options: {
    fontSize: number;
    fontFamily?: string;
    isBold?: boolean;
    isItalic?: boolean;
    isUppercase?: boolean;
    preferTwoLines?: boolean;
  }
): string {
  const trimmed = (rawName || '').trim();
  if (!trimmed || trimmed.includes('\n')) return rawName;

  const words = trimmed.split(/\s+/);
  if (words.length < 2) return rawName;

  const {
    fontSize,
    fontFamily = 'Helvetica, Arial, sans-serif',
    isBold = true,
    isItalic = false,
    isUppercase = false,
    preferTwoLines = false,
  } = options;

  const innerWidth = Math.max(60, width - 6);
  const sample = (s: string) => (isUppercase ? s.toUpperCase() : s);
  const singleWidth = measureTextWidth(sample(trimmed), fontSize, fontFamily, isBold, isItalic, -0.025);

  // Stay on 1 clean line if it fits comfortably with breathing room
  const wrapThreshold = preferTwoLines ? innerWidth * 0.78 : innerWidth;
  if (singleWidth <= wrapThreshold) {
    return rawName;
  }

  let bestSplit = 1;
  let bestScore = Infinity;

  for (let k = 1; k < words.length; k++) {
    const line1 = words.slice(0, k).join(' ');
    const line2 = words.slice(k).join(' ');
    const w1 = measureTextWidth(sample(line1), fontSize, fontFamily, isBold, isItalic, -0.025);
    const w2 = measureTextWidth(sample(line2), fontSize, fontFamily, isBold, isItalic, -0.025);

    const overflow = Math.max(0, w1 - innerWidth) + Math.max(0, w2 - innerWidth);
    const imbalance = Math.abs(w1 - w2);
    const lastWordLine1 = words[k - 1].toLowerCase().replace(/['’.-]/g, '');
    const particlePenalty = NAME_PARTICLES.has(lastWordLine1) ? 500 : 0;
    // Slight natural bias for splitting right after the first name ("Prénom / Nom de famille")
    const firstNameBonus = k === 1 ? -18 : 0;

    const score = overflow * 12 + imbalance + particlePenalty + firstNameBonus;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = k;
    }
  }

  return `${words.slice(0, bestSplit).join(' ')}\n${words.slice(bestSplit).join(' ')}`;
}

export interface TextMeasureOptions {
  text: string;
  width: number;
  fontSize: number;
  lineHeight: number;
  fontFamily?: string;
  isBold?: boolean;
  isItalic?: boolean;
  isUppercase?: boolean;
  letterSpacingEm?: number;
}

/**
 * Estimates the rendered height (in px) of wrapped text inside a container of given width,
 * matching CSS `break-words whitespace-pre-wrap` with zero vertical wrapper padding (`px-0.5 py-0`).
 */
export function estimateWrappedTextHeight(options: TextMeasureOptions): number {
  const {
    text,
    width,
    fontSize,
    lineHeight,
    fontFamily = 'Helvetica, Arial, sans-serif',
    isBold = false,
    isItalic = false,
    isUppercase = false,
    letterSpacingEm = 0,
  } = options;

  const content = (isUppercase ? text.toUpperCase() : text) || ' ';
  const innerWidth = Math.max(40, width - 6);
  const linePx = fontSize * lineHeight;

  const ctx = getMeasureContext();
  if (!ctx) {
    const avgCharWidth = fontSize * (isBold ? 0.6 : 0.54);
    const paragraphs = content.split('\n');
    let lines = 0;
    for (const p of paragraphs) {
      const approxCharsPerLine = Math.max(1, Math.floor(innerWidth / avgCharWidth));
      lines += Math.max(1, Math.ceil((p.length || 1) / approxCharsPerLine));
    }
    return Math.ceil(lines * linePx);
  }

  ctx.font = `${isItalic ? 'italic ' : ''}${isBold ? 'bold ' : ''}${fontSize}px ${fontFamily}`;

  const measureWithTracking = (str: string): number => {
    const base = ctx.measureText(str).width;
    if (!letterSpacingEm || str.length <= 1) return base;
    return base + (str.length - 1) * (letterSpacingEm * fontSize);
  };

  const paragraphs = content.split('\n');
  let totalLines = 0;

  for (const paragraph of paragraphs) {
    if (!paragraph) {
      totalLines += 1;
      continue;
    }

    const tokens = paragraph.split(/(\s+)/);
    let currentLine = '';
    let lineCount = 1;

    for (const token of tokens) {
      if (!token) continue;
      const testLine = currentLine + token;
      if (measureWithTracking(testLine) <= innerWidth) {
        currentLine = testLine;
      } else {
        if (currentLine.trim().length > 0) {
          lineCount += 1;
          currentLine = token.trimStart();
        } else {
          currentLine = token;
        }

        while (measureWithTracking(currentLine) > innerWidth && currentLine.length > 1) {
          let splitIdx = 1;
          while (
            splitIdx < currentLine.length &&
            measureWithTracking(currentLine.slice(0, splitIdx + 1)) <= innerWidth
          ) {
            splitIdx += 1;
          }
          lineCount += 1;
          currentLine = currentLine.slice(splitIdx);
        }
      }
    }

    totalLines += Math.max(1, lineCount);
  }

  return Math.ceil(totalLines * linePx);
}

/**
 * Computes default (non-overlapping) layout positions for the business card recto blocks:
 * - Generous portrait avatar on top-right when enabled, allowing the Name to wrap cleanly onto 2 lines.
 * - Tight, balanced Name -> Role coupling (`NAME_ROLE_GAP = 2px`) and tight Name leading (`1.06`).
 * - Compact, cohesive practical info stack (`CONTACTS_ITEM_GAP = 2px`, `lineHeight = 1.14`) anchored neatly below.
 * Explicitly positioned user elements (dragged/aligned without `autoY`) preserve their manual coordinates.
 */
export function computeBusinessCardPositions(
  data: SignatureData,
  measuredHeights?: Record<string, number>
): Record<string, ResolvedElementRect> {
  const result: Record<string, ResolvedElementRect> = {};
  const customMap = data.businessCardCustomLayout || {};
  const isCustomTemplate = data.templateId === 'custom';

  const avatar = data.images.find((i) => i.placement === 'avatar');
  const hasVisibleAvatar = Boolean(avatar && (avatar.isBusinessCardVisible ?? avatar.isVisible) && avatar.url);
  const avatarCustom = customMap['avatar'];
  const avatarWidth = avatarCustom?.width ?? DEFAULT_AVATAR_SIZE;
  const avatarX =
    avatarCustom?.x ??
    (isCustomTemplate && data.customLayout?.['avatar']
      ? Math.max(10, Math.min(CARD_WIDTH - avatarWidth - 10, data.customLayout['avatar'].x))
      : CARD_WIDTH - 24 - avatarWidth);
  const avatarY =
    avatarCustom?.y ??
    (isCustomTemplate && data.customLayout?.['avatar']
      ? Math.max(10, Math.min(CARD_HEIGHT - avatarWidth - 10, data.customLayout['avatar'].y))
      : DEFAULT_AVATAR_Y);
  const avatarBottom = avatarY + avatarWidth;

  result['avatar'] = {
    x: avatarX,
    y: avatarY,
    width: avatarWidth,
  };

  // Determine smart default header width (leave clean gutter when avatar sits top-right)
  const avatarBlocksTopRight = hasVisibleAvatar && avatarX >= 180 && avatarY < 145;
  const fullContentWidth = CARD_WIDTH - DEFAULT_LEFT_X * 2; // 348px
  const defaultHeaderWidth = avatarBlocksTopRight
    ? Math.max(150, Math.min(248, avatarX - DEFAULT_LEFT_X - 14))
    : fullContentWidth;

  const nameBlock = data.blocks.find((b) => b.label === 'Nom Complet' || b.id === 'b1');
  const roleBlock = data.blocks.find((b) => b.label === 'Poste' || b.id === 'b2');
  const isNameVisible = Boolean(nameBlock && (nameBlock.isBusinessCardVisible ?? nameBlock.isVisible));
  const isRoleVisible = Boolean(roleBlock && (roleBlock.isBusinessCardVisible ?? roleBlock.isVisible));
  const otherBlocks = data.blocks.filter(
    (b) => b.id !== 'b1' && b.id !== 'b2' && (b.isBusinessCardVisible ?? b.isVisible)
  );

  // 1. Resolve Name Block (b1) with intelligent 2-line wrapping
  const b1Custom = customMap['b1'];
  const b1TemplatePos = isCustomTemplate ? data.customLayout?.['b1'] : undefined;
  const b1X = b1Custom?.x ?? (b1TemplatePos ? Math.max(10, Math.min(360, b1TemplatePos.x)) : DEFAULT_LEFT_X);
  const b1Y = b1Custom?.y ?? (b1TemplatePos ? Math.max(10, Math.min(230, b1TemplatePos.y)) : DEFAULT_TOP_Y);
  const b1Width = b1Custom?.width ?? defaultHeaderWidth;
  const b1FontSize = b1Custom?.fontSize ?? nameBlock?.businessCardFontSize ?? nameBlock?.fontSize ?? DEFAULT_NAME_FONT_SIZE;
  const b1LineHeight = b1Custom?.lineHeight ?? nameBlock?.businessCardLineHeight ?? DEFAULT_NAME_LINE_HEIGHT;

  const rawNameText = nameBlock?.value || 'Nom Prénom';
  const formattedNameText = formatBusinessCardName(rawNameText, b1Width, {
    fontSize: b1FontSize,
    fontFamily: data.fontFamily,
    isBold: nameBlock?.isBold ?? true,
    isItalic: nameBlock?.isItalic ?? false,
    isUppercase: nameBlock?.isUppercase ?? false,
    preferTwoLines: avatarBlocksTopRight && !b1Custom?.width,
  });

  result['b1'] = {
    x: b1X,
    y: b1Y,
    width: b1Width,
    fontSize: b1Custom?.fontSize,
    lineHeight: b1Custom?.lineHeight,
    displayText: formattedNameText,
  };

  const estimatedB1Height = estimateWrappedTextHeight({
    text: formattedNameText,
    width: b1Width,
    fontSize: b1FontSize,
    lineHeight: b1LineHeight,
    fontFamily: data.fontFamily,
    isBold: nameBlock?.isBold ?? true,
    isItalic: nameBlock?.isItalic ?? false,
    isUppercase: nameBlock?.isUppercase ?? false,
    letterSpacingEm: -0.025,
  });

  const b1Height = isNameVisible
    ? (measuredHeights?.['b1'] && measuredHeights['b1'] > 0
        ? measuredHeights['b1']
        : estimatedB1Height)
    : 0;

  // 2. Resolve Role/Status Block (b2) - tightly coupled below b1
  const b2Custom = customMap['b2'];
  const b2TemplatePos = isCustomTemplate ? data.customLayout?.['b2'] : undefined;
  const b2X = b2Custom?.x ?? (b2TemplatePos ? Math.max(10, Math.min(360, b2TemplatePos.x)) : DEFAULT_LEFT_X);
  const dynamicB2Y = isNameVisible ? Math.round(b1Y + b1Height + NAME_ROLE_GAP) : DEFAULT_TOP_Y;
  const hasManualB2Y = Boolean(b2Custom && !b2Custom.autoY);
  const b2Y = hasManualB2Y
    ? b2Custom!.y
    : b2TemplatePos
      ? Math.max(dynamicB2Y, Math.max(10, Math.min(230, b2TemplatePos.y)))
      : dynamicB2Y;
  const b2Width = b2Custom?.width ?? defaultHeaderWidth;
  const b2FontSize = b2Custom?.fontSize ?? roleBlock?.businessCardFontSize ?? roleBlock?.fontSize ?? DEFAULT_ROLE_FONT_SIZE;
  const b2LineHeight = b2Custom?.lineHeight ?? roleBlock?.businessCardLineHeight ?? DEFAULT_ROLE_LINE_HEIGHT;

  result['b2'] = {
    x: b2X,
    y: b2Y,
    width: b2Width,
    fontSize: b2Custom?.fontSize,
    lineHeight: b2Custom?.lineHeight,
  };

  const b2Height = isRoleVisible
    ? ((measuredHeights?.['b2'] && measuredHeights['b2'] > 0 ? measuredHeights['b2'] : null) ??
      estimateWrappedTextHeight({
        text: roleBlock?.value || 'Poste',
        width: b2Width,
        fontSize: b2FontSize,
        lineHeight: b2LineHeight,
        fontFamily: data.fontFamily,
        isBold: roleBlock?.isBold ?? false,
        isItalic: roleBlock?.isItalic ?? false,
        isUppercase: roleBlock?.isUppercase ?? false,
        letterSpacingEm: 0.04,
      }))
    : 0;

  // 3. Resolve Contact Blocks (otherBlocks) as a tight, cohesive practical-info block
  const b2Bottom = isRoleVisible
    ? b2Y + b2Height
    : isNameVisible
      ? b1Y + b1Height
      : DEFAULT_TOP_Y - ROLE_CONTACTS_GAP;

  const unpositionedMeta = otherBlocks
    .filter((b) => !customMap[b.id] || customMap[b.id].autoY)
    .map((block) => {
      const custom = customMap[block.id];
      const fs = custom?.fontSize ?? block.businessCardFontSize ?? block.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
      const lh = custom?.lineHeight ?? block.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
      const w = custom?.width ?? fullContentWidth;
      const textWidth = block.icon ? Math.max(80, w - 22) : w;
      const prefix = block.displayLabel ? `${block.customLabel || block.label} ` : '';
      const displayText = `${prefix}${block.type === 'link' && block.linkText ? block.linkText : block.value}`;
      const h =
        (measuredHeights?.[block.id] && measuredHeights[block.id] > 0 ? measuredHeights[block.id] : null) ??
        estimateWrappedTextHeight({
          text: displayText,
          width: textWidth,
          fontSize: fs,
          lineHeight: lh,
          fontFamily: data.fontFamily,
          isBold: block.isBold,
          isItalic: block.isItalic,
          isUppercase: block.isUppercase,
        });
      return Math.max(14, h);
    });

  const minSafeStart = Math.round(b2Bottom + ROLE_CONTACTS_GAP);
  const maxBottomY = CARD_HEIGHT - 20; // Clean 20px bottom margin
  let cursorY = minSafeStart;

  if (unpositionedMeta.length > 0) {
    const totalContactsH =
      unpositionedMeta.reduce((sum, h) => sum + h, 0) +
      (unpositionedMeta.length - 1) * CONTACTS_ITEM_GAP;

    // Anchor practical info cleanly toward the lower portion of the card while keeping natural breathing space
    const bottomAnchoredY = maxBottomY - totalContactsH;
    const avatarClearY = avatarBlocksTopRight ? Math.round(avatarBottom + 10) : 0;
    const preferredStartY = Math.max(minSafeStart, avatarClearY);

    if (bottomAnchoredY >= preferredStartY) {
      // Cap downward drift when there are only 1-2 short contact lines so the card stays visually balanced
      cursorY = Math.min(bottomAnchoredY, Math.max(preferredStartY, 178));
    } else {
      cursorY = Math.max(minSafeStart, bottomAnchoredY);
    }
  }

  otherBlocks.forEach((block) => {
    const custom = customMap[block.id];
    const templatePos = isCustomTemplate ? data.customLayout?.[block.id] : undefined;
    const x = custom?.x ?? (templatePos ? Math.max(10, Math.min(360, templatePos.x)) : DEFAULT_LEFT_X);
    const hasManualY = Boolean(custom && !custom.autoY);

    const y = hasManualY
      ? custom!.y
      : templatePos
        ? Math.max(10, Math.min(230, templatePos.y))
        : cursorY;

    // If a contact line happens to sit alongside the big avatar, keep its width clear of the portrait
    const overlapsAvatarVertically = avatarBlocksTopRight && y < avatarBottom + 6;
    const width = custom?.width ?? (overlapsAvatarVertically ? defaultHeaderWidth : fullContentWidth);

    const fs = custom?.fontSize ?? block.businessCardFontSize ?? block.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
    const lh = custom?.lineHeight ?? block.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
    const textWidth = block.icon ? Math.max(80, width - 22) : width;
    const prefix = block.displayLabel ? `${block.customLabel || block.label} ` : '';
    const displayText = `${prefix}${block.type === 'link' && block.linkText ? block.linkText : block.value}`;

    const blockHeight =
      (measuredHeights?.[block.id] && measuredHeights[block.id] > 0 ? measuredHeights[block.id] : null) ??
      estimateWrappedTextHeight({
        text: displayText,
        width: textWidth,
        fontSize: fs,
        lineHeight: lh,
        fontFamily: data.fontFamily,
        isBold: block.isBold,
        isItalic: block.isItalic,
        isUppercase: block.isUppercase,
      });

    result[block.id] = {
      x,
      y,
      width,
      fontSize: custom?.fontSize,
      lineHeight: custom?.lineHeight,
    };

    if (!hasManualY) {
      cursorY = y + Math.max(14, blockHeight) + CONTACTS_ITEM_GAP;
    }
  });

  // 4. Other elements (logos, socials, verso-text)
  ['logos', 'socials', 'verso-text'].forEach((id) => {
    const custom = customMap[id];
    const templatePos = isCustomTemplate ? data.customLayout?.[id] : undefined;
    const def =
      id === 'logos'
        ? { x: DEFAULT_LEFT_X, y: 220, width: 140 }
        : id === 'socials'
          ? { x: DEFAULT_LEFT_X, y: 195, width: 140 }
          : { x: 20, y: 100, width: 360 };
    result[id] = {
      x: custom?.x ?? (templatePos ? Math.max(10, Math.min(360, templatePos.x)) : def.x),
      y: custom?.y ?? (templatePos ? Math.max(10, Math.min(230, templatePos.y)) : def.y),
      width: custom?.width ?? def.width,
      fontSize: custom?.fontSize,
      lineHeight: custom?.lineHeight,
    };
  });

  return result;
}
