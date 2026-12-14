import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { SignatureData, SignatureBlock, SignatureImage, BusinessCardImage, BusinessCardText, CustomMedia, CompanyLogo } from '../../types';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Move, AlertTriangle, RotateCcw, Image as ImageIcon } from 'lucide-react';
import { BusinessCardToolbar } from './BusinessCardToolbar';
import { getEffectiveLogoLayout, getLogoDimensions, getDefaultFreePosition } from './versoLogoLayout';
import { getBusinessCardLogoUrl } from './logoPresets';
import {
  computeBusinessCardPositions,
  DEFAULT_AVATAR_SIZE,
  DEFAULT_AVATAR_X,
  DEFAULT_AVATAR_Y,
  DEFAULT_CONTACT_FONT_SIZE,
  DEFAULT_CONTACT_LINE_HEIGHT,
  DEFAULT_LEFT_X,
  DEFAULT_NAME_FONT_SIZE,
  DEFAULT_NAME_LINE_HEIGHT,
  DEFAULT_ROLE_FONT_SIZE,
  DEFAULT_ROLE_LINE_HEIGHT,
  DEFAULT_TOP_Y,
} from './businessCardLayout';

interface BusinessCardPreviewProps {
  data: SignatureData;
  renderCustomLayout?: () => React.ReactNode;
  onChange?: (newData: SignatureData) => void;
  hideRecto?: boolean;
}

// Auto-expanding textarea that grows downward when text wraps or font size increases
interface AutoExpandingTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  width?: number;
}

const AutoExpandingTextarea: React.FC<AutoExpandingTextareaProps> = ({
  value,
  style,
  className,
  width,
  onChange,
  onFocus,
  placeholder,
  ...rest
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = el.scrollHeight;
    el.style.height = `${Math.max(nextHeight, 12)}px`;
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [value, width, style?.fontSize, style?.lineHeight, adjustHeight]);

  return (
    <textarea
      ref={(node) => {
        textareaRef.current = node;
        if (node) {
          node.style.height = 'auto';
          node.style.height = `${Math.max(node.scrollHeight, 12)}px`;
        }
      }}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => {
        onChange?.(e);
        const target = e.target;
        target.style.height = 'auto';
        target.style.height = `${Math.max(target.scrollHeight, 12)}px`;
      }}
      onFocus={onFocus}
      style={{
        ...style,
        resize: 'none',
        overflow: 'hidden',
      }}
      className={className}
      {...rest}
    />
  );
};

const RESTING_SHADOW = "0 1px 3px rgba(0,0,0,0.16), 0 3px 8px rgba(0,0,0,0.10)";
const LIFTED_SHADOW = "0 22px 38px -8px rgba(0,0,0,0.32), 0 10px 18px -4px rgba(0,0,0,0.18), 0 2px 6px rgba(0,0,0,0.12)";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  disabledTilt?: boolean;
}

const TiltCard: React.FC<TiltCardProps> = ({ 
  children, 
  className = '', 
  style = {}, 
  onClick,
  disabledTilt = false 
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const mouseXSpring = useSpring(x, { stiffness: 400, damping: 30 });
  const mouseYSpring = useSpring(y, { stiffness: 400, damping: 30 });

  const rawRotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["12deg", "-12deg"]);
  const rawRotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-12deg", "12deg"]);

  const glareX = useTransform(mouseXSpring, [-0.5, 0.5], ["0%", "100%"]);
  const glareY = useTransform(mouseYSpring, [-0.5, 0.5], ["0%", "100%"]);
  const rawGlareOpacity = useTransform(
    mouseXSpring,
    [-0.5, 0, 0.5],
    [0.35, 0, 0.35]
  );
  const glareBackground = useTransform(
    [glareX, glareY],
    ([gx, gy]) => `radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0) 60%)`
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabledTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const xPct = mouseX / width - 0.5;
    const yPct = mouseY / height - 0.5;
    x.set(xPct);
    y.set(yPct);
  };

  const handleMouseEnter = () => {
    if (!disabledTilt) setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      animate={{
        scale: (isHovered && !disabledTilt) ? 1.04 : 1,
        boxShadow: (isHovered && !disabledTilt) ? LIFTED_SHADOW : RESTING_SHADOW,
      }}
      transition={{
        scale: { duration: 0.25, ease: "easeOut" },
        boxShadow: { duration: 0.3, ease: "easeOut" }
      }}
      whileTap={{ scale: disabledTilt ? 1 : 0.98 }}
      style={{
        rotateX: disabledTilt ? "0deg" : rawRotateX,
        rotateY: disabledTilt ? "0deg" : rawRotateY,
        transformStyle: "preserve-3d",
        ...style
      }}
      className={`relative rounded-xl border border-black/10 select-none ${className}`}
    >
      {!disabledTilt && (
        <motion.div
          className="absolute inset-0 z-50 pointer-events-none rounded-xl"
          style={{
            background: glareBackground,
            opacity: rawGlareOpacity,
          }}
        />
      )}
      {children}
    </motion.div>
  );
};

// Default position helper
const getDefaultPosition = (id: string, index: number): { x: number; y: number } => {
  if (id === 'b1') return { x: DEFAULT_LEFT_X, y: DEFAULT_TOP_Y };
  if (id === 'b2') return { x: DEFAULT_LEFT_X, y: 52 };
  if (id === 'avatar') return { x: DEFAULT_AVATAR_X, y: DEFAULT_AVATAR_Y };
  if (id === 'verso-logo') return { x: 104, y: 34 };
  if (id === 'verso-text') return { x: 20, y: 100 };
  if (id === 'logos') return { x: DEFAULT_LEFT_X, y: 220 };
  if (id === 'socials') return { x: DEFAULT_LEFT_X, y: 195 };
  return { x: DEFAULT_LEFT_X, y: 150 + index * 17 };
};

type ActiveInteraction = 
  | {
      type: 'drag';
      id: string;
      startX: number;
      startY: number;
      mouseStartX: number;
      mouseStartY: number;
      moved: boolean;
    }
  | {
      type: 'resize-corner';
      id: string;
      kind: 'text-block' | 'verso-text' | 'card-image' | 'avatar' | 'verso-logo' | 'verso-logo-item' | 'custom-text';
      mouseStartX: number;
      mouseStartY: number;
      initialWidth: number;
      initialHeight: number;
      initialFontSize: number;
      initialScale?: number;
      initialScalesMap?: Record<string, number>;
      moved: boolean;
    }
  | {
      type: 'resize-width';
      id: string;
      mouseStartX: number;
      mouseStartY: number;
      initialWidth: number;
      startX: number;
      startY: number;
      moved: boolean;
    };

export const BusinessCardPreview: React.FC<BusinessCardPreviewProps> = ({ 
  data, 
  renderCustomLayout, 
  onChange, 
  hideRecto 
}) => {
  // Focus & element selection states
  const [focusedSide, setFocusedSide] = useState<'recto' | 'verso' | null>(null);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [isFreeLayout, setIsFreeLayout] = useState<boolean>(data.businessCardFreeLayout ?? true);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [activeSnapGuides, setActiveSnapGuides] = useState<{ x?: number[]; y?: number[] }>({});

  // Active interaction (drag / corner resize / width resize)
  const [activeInteraction, setActiveInteraction] = useState<ActiveInteraction | null>(null);
  const interactionRef = useRef<ActiveInteraction | null>(null);
  const cardContainerRef = useRef<HTMLDivElement>(null);

  // Live DOM height measurement for dynamic non-overlapping default positioning
  const [measuredHeights, setMeasuredHeights] = useState<Record<string, number>>({});
  const blockNodesRef = useRef<Record<string, HTMLDivElement | null>>({});
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const registerBlockNode = useCallback((id: string, node: HTMLDivElement | null) => {
    const prevNode = blockNodesRef.current[id];
    if (prevNode === node) return;
    if (prevNode && resizeObserverRef.current) {
      resizeObserverRef.current.unobserve(prevNode);
    }
    blockNodesRef.current[id] = node;
    if (node && resizeObserverRef.current) {
      resizeObserverRef.current.observe(node);
    }
  }, []);

  useEffect(() => {
    const measureAll = () => {
      const updates: Record<string, number> = {};
      let hasAny = false;
      Object.entries(blockNodesRef.current).forEach(([id, el]) => {
        if (!el) return;
        const h = el.offsetHeight;
        if (h > 0) {
          updates[id] = h;
          hasAny = true;
        }
      });
      if (!hasAny) return;
      setMeasuredHeights((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [k, v] of Object.entries(updates)) {
          if (Math.abs((prev[k] || 0) - v) >= 1) {
            next[k] = v;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    };

    measureAll();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const updates: Record<string, number> = {};
      let hasChange = false;
      entries.forEach((entry) => {
        const el = entry.target as HTMLElement;
        const id = el.dataset.blockMeasureId;
        if (!id) return;
        const h = el.offsetHeight;
        if (h > 0) {
          updates[id] = h;
          hasChange = true;
        }
      });
      if (hasChange) {
        setMeasuredHeights((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [k, v] of Object.entries(updates)) {
            if (Math.abs((prev[k] || 0) - v) >= 1) {
              next[k] = v;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    });

    resizeObserverRef.current = observer;
    Object.values(blockNodesRef.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      if (resizeObserverRef.current === observer) {
        resizeObserverRef.current = null;
      }
    };
  }, [focusedSide, data.blocks, data.fontFamily, data.businessCardCustomLayout]);

  // History stack for Undo / Redo
  const [history, setHistory] = useState<SignatureData[]>([data]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastEmittedRef = useRef<SignatureData | null>(data);

  // Sync external changes into history if not triggered by this component
  useEffect(() => {
    if (data !== lastEmittedRef.current) {
      lastEmittedRef.current = data;
      setHistory(prev => [...prev.slice(0, historyIndex + 1), data].slice(-50));
      setHistoryIndex(prev => prev + 1);
    }
  }, [data]);

  // Commit changes to history
  const commitChange = useCallback((nextData: SignatureData) => {
    lastEmittedRef.current = nextData;
    onChange?.(nextData);
    setHistory(prev => [...prev.slice(0, historyIndex + 1), nextData].slice(-50));
    setHistoryIndex(prev => prev + 1);
  }, [onChange, historyIndex]);

  const commitDebouncedChange = (nextData: SignatureData) => {
    lastEmittedRef.current = nextData;
    onChange?.(nextData);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      setHistory(prev => [...prev.slice(0, historyIndex + 1), nextData].slice(-50));
      setHistoryIndex(prev => prev + 1);
    }, 400);
  };

  // Updaters
  const handleUpdateBlock = (blockId: string, patch: Partial<SignatureBlock>, debounce = false) => {
    const newBlocks = data.blocks.map(b => b.id === blockId ? { ...b, ...patch } : b);
    const nextData = { ...data, blocks: newBlocks };
    if (debounce) {
      commitDebouncedChange(nextData);
    } else {
      commitChange(nextData);
    }
  };

  const handleUpdateData = (patch: Partial<SignatureData>, debounce = false) => {
    const nextData = { ...data, ...patch };
    if (debounce) {
      commitDebouncedChange(nextData);
    } else {
      commitChange(nextData);
    }
  };

  const handleUpdateAvatar = (patch: Partial<SignatureImage>, debounce = false) => {
    const nextImages = data.images.map(img => img.placement === 'avatar' ? { ...img, ...patch } : img);
    const nextData = { ...data, images: nextImages };
    if (debounce) {
      commitDebouncedChange(nextData);
    } else {
      commitChange(nextData);
    }
  };

  // Custom Business Card Images handlers (synchronized with customMedias)
  const handleAddCardImage = (newImage: BusinessCardImage) => {
    const nextImages = [...(data.businessCardImages || []), newImage];
    const newMedia: CustomMedia = {
      id: newImage.id,
      name: `Photo Carte ${(data.customMedias || []).length + 1}`,
      type: 'image',
      url: newImage.url,
      linkUrl: '',
      text: '',
      width: newImage.width,
      height: newImage.height,
      isVisible: false, // Don't show in email signature
      isBusinessCardVisible: true, // Show in business card
      businessCardSide: newImage.side || 'recto',
      businessCardX: newImage.x,
      businessCardY: newImage.y,
      businessCardWidth: newImage.width,
      businessCardHeight: newImage.height,
      borderRadius: newImage.borderRadius ?? 6,
      originalRatio: true
    };
    const nextMedias = [...(data.customMedias || []).filter(m => m.id !== newImage.id), newMedia];
    commitChange({ ...data, businessCardImages: nextImages, customMedias: nextMedias });
  };

  const handleUpdateCardImage = (id: string, patch: Partial<BusinessCardImage>) => {
    const nextImages = (data.businessCardImages || []).map(img => img.id === id ? { ...img, ...patch } : img);
    const nextMedias = (data.customMedias || []).map(m => {
      if (m.id === id) {
        return {
          ...m,
          ...(patch.url ? { url: patch.url } : {}),
          ...(patch.width ? { width: patch.width, businessCardWidth: patch.width } : {}),
          ...(patch.height ? { height: patch.height, businessCardHeight: patch.height } : {}),
          ...(patch.side ? { businessCardSide: patch.side } : {}),
          ...(patch.x !== undefined ? { businessCardX: patch.x } : {}),
          ...(patch.y !== undefined ? { businessCardY: patch.y } : {}),
          ...(patch.borderRadius !== undefined ? { borderRadius: patch.borderRadius } : {})
        };
      }
      return m;
    });
    commitChange({ ...data, businessCardImages: nextImages, customMedias: nextMedias });
  };

  const handleDeleteCardImage = (id: string) => {
    const nextImages = (data.businessCardImages || []).filter(img => img.id !== id);
    const nextMedias = (data.customMedias || []).filter(m => m.id !== id);
    if (selectedElement === id) setSelectedElement(null);
    commitChange({ ...data, businessCardImages: nextImages, customMedias: nextMedias });
  };

  // Custom Business Card Texts handlers (recto texts sync directly into Informations blocks; verso stays in businessCardTexts)
  const handleAddCardText = (side: 'recto' | 'verso') => {
    const textId = (side === 'recto' ? 'b_card_' : 'txt_') + Date.now();
    const isVerso = side === 'verso';

    if (!isVerso) {
      const cardTextCount = data.blocks.filter(b => b.id.startsWith('b_card_')).length + 1;
      const newBlock: SignatureBlock = {
        id: textId,
        type: 'custom',
        label: `Texte Carte ${cardTextCount}`,
        value: 'Nouveau texte',
        color: data.primaryColor,
        fontSize: 14,
        businessCardFontSize: 14,
        businessCardLineHeight: DEFAULT_CONTACT_LINE_HEIGHT,
        isBold: false,
        isItalic: false,
        isUppercase: false,
        isVisible: false, // Automatically OFF when switching to email signature
        isBusinessCardVisible: true, // Automatically ON in business card mode
        displayLabel: false,
      };
      const nextBlocks = [...data.blocks, newBlock];
      const nextLayoutOrder = [...data.layoutOrder, textId];
      const nextCustomLayout = {
        ...data.customLayout,
        [textId]: { x: 50, y: 150 + data.blocks.length * 30 },
      };
      const nextCardLayout = {
        ...(data.businessCardCustomLayout || {}),
        [textId]: {
          x: DEFAULT_LEFT_X,
          y: 112,
          width: 220,
          fontSize: 14,
          lineHeight: DEFAULT_CONTACT_LINE_HEIGHT,
        },
      };
      commitChange({
        ...data,
        blocks: nextBlocks,
        layoutOrder: nextLayoutOrder,
        customLayout: nextCustomLayout,
        businessCardCustomLayout: nextCardLayout,
      });
      setSelectedElement(textId);
      return;
    }

    const newText: BusinessCardText = {
      id: textId,
      text: 'Texte au verso',
      x: 100,
      y: 190,
      width: 200,
      fontSize: 14,
      lineHeight: 1.2,
      color: data.businessCardVersoTextColor || '#FFFFFF',
      isBold: false,
      isItalic: false,
      isUppercase: false,
      side: 'verso',
      isBusinessCardVisible: true,
    };
    const nextTexts = [...(data.businessCardTexts || []), newText];
    commitChange({ ...data, businessCardTexts: nextTexts });
    setSelectedElement(textId);
  };

  const handleUpdateCardText = (id: string, patch: Partial<BusinessCardText>, debounce = false) => {
    const nextTexts = (data.businessCardTexts || []).map(t => t.id === id ? { ...t, ...patch } : t);
    const nextData = { ...data, businessCardTexts: nextTexts };
    if (debounce) {
      commitDebouncedChange(nextData);
    } else {
      commitChange(nextData);
    }
  };

  const handleDeleteCardText = (id: string) => {
    const targetBlock = data.blocks.find(b => b.id === id);
    if (targetBlock) {
      // If it was a card-only added text not enabled in email signature, delete it; otherwise hide it on the business card only
      if (targetBlock.id.startsWith('b_card_') && !targetBlock.isVisible) {
        const nextBlocks = data.blocks.filter(b => b.id !== id);
        const nextLayoutOrder = data.layoutOrder.filter(bid => bid !== id);
        const nextCardLayout = { ...(data.businessCardCustomLayout || {}) };
        delete nextCardLayout[id];
        if (selectedElement === id) setSelectedElement(null);
        commitChange({
          ...data,
          blocks: nextBlocks,
          layoutOrder: nextLayoutOrder,
          businessCardCustomLayout: nextCardLayout,
        });
      } else {
        const nextBlocks = data.blocks.map(b =>
          b.id === id ? { ...b, isBusinessCardVisible: false } : b
        );
        if (selectedElement === id) setSelectedElement(null);
        commitChange({ ...data, blocks: nextBlocks });
      }
      return;
    }

    const nextTexts = (data.businessCardTexts || []).filter(t => t.id !== id);
    if (selectedElement === id) setSelectedElement(null);
    commitChange({ ...data, businessCardTexts: nextTexts });
  };

  // Reset positions, text sizes, and adjustments to standard defaults
  const handleConfirmResetLayout = () => {
    // 1. Reset blocks: remove businessCardFontSize and businessCardLineHeight
    const cleanBlocks = data.blocks.map(b => {
      const next = { ...b };
      delete next.businessCardFontSize;
      delete next.businessCardLineHeight;
      return next;
    });

    // 2. Reset custom medias business card positions
    const cleanMedias = (data.customMedias || []).map(m => ({
      ...m,
      businessCardX: 140,
      businessCardY: 90,
      businessCardWidth: 80,
      businessCardHeight: 80
    }));

    // 3. Reset card images
    const cleanImages = (data.businessCardImages || []).map(img => ({
      ...img,
      x: 140,
      y: 90,
      width: 80,
      height: 80
    }));

    const nextData: SignatureData = {
      ...data,
      blocks: cleanBlocks,
      businessCardCustomLayout: {},
      businessCardBackLogoOffsetX: 0,
      businessCardBackLogoOffsetY: 0,
      businessCardBackLogoScale: selectedBackLogos.length === 1 ? 165 : 100,
      businessCardBackLogoScales: {},
      businessCardBackLogoLayout: 'row',
      businessCardBackLogoOffsets: {},
      businessCardVersoTextFontSize: 30,
      businessCardVersoTextLineHeight: 1.2,
      businessCardImages: cleanImages,
      customMedias: cleanMedias,
      businessCardTexts: []
    };

    setSelectedElement(null);
    setIsFreeLayout(false);
    setShowResetConfirmModal(false);
    commitChange(nextData);
  };

  // Undo / Redo
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (canUndo) {
      const prevData = history[historyIndex - 1];
      setHistoryIndex(historyIndex - 1);
      lastEmittedRef.current = prevData;
      onChange?.(prevData);
    }
  };

  const handleRedo = () => {
    if (canRedo) {
      const nextData = history[historyIndex + 1];
      setHistoryIndex(historyIndex + 1);
      lastEmittedRef.current = nextData;
      onChange?.(nextData);
    }
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showResetConfirmModal) {
          setShowResetConfirmModal(false);
          return;
        }
        if (selectedElement) {
          setSelectedElement(null);
        } else if (focusedSide) {
          setFocusedSide(null);
        }
        return;
      }

      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      if (isCtrlOrCmd) {
        if (e.key.toLowerCase() === 'z') {
          if (e.shiftKey) {
            e.preventDefault();
            handleRedo();
          } else {
            e.preventDefault();
            handleUndo();
          }
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history, focusedSide, selectedElement, canUndo, canRedo]);

  const resolvedPositions = useMemo(
    () => computeBusinessCardPositions(data, measuredHeights),
    [data, measuredHeights]
  );

  // Position getter
  const getElementPos = (
    id: string,
    index = 0
  ): { x: number; y: number; width?: number; fontSize?: number; lineHeight?: number; displayText?: string } => {
    if (resolvedPositions[id]) return resolvedPositions[id];
    const custom = data.businessCardCustomLayout?.[id];
    if (custom) return custom;
    if (data.templateId === 'custom' && data.customLayout?.[id]) {
      const c = data.customLayout[id];
      return {
        x: Math.max(10, Math.min(360, c.x ?? DEFAULT_LEFT_X)),
        y: Math.max(10, Math.min(230, c.y ?? DEFAULT_TOP_Y)),
      };
    }
    const def = getDefaultPosition(id, index);
    return { x: def.x, y: def.y };
  };

  // Alignment handler for current selected element
  const handleAlignElement = (alignment: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => {
    if (!selectedElement) return;

    if (selectedElement === 'verso-logo' || selectedElement.startsWith('verso-logo-')) {
      let offsetX = data.businessCardBackLogoOffsetX || 0;
      let offsetY = data.businessCardBackLogoOffsetY || 0;
      if (alignment === 'left') offsetX = -110;
      else if (alignment === 'center-x') offsetX = 0;
      else if (alignment === 'right') offsetX = 110;
      else if (alignment === 'top') offsetY = -65;
      else if (alignment === 'center-y') offsetY = 0;
      else if (alignment === 'bottom') offsetY = 65;
      commitChange({ ...data, businessCardBackLogoOffsetX: offsetX, businessCardBackLogoOffsetY: offsetY });
      return;
    }

    if (selectedElement === 'logos' || selectedElement === 'socials') {
      const existing = data.businessCardCustomLayout?.[selectedElement];
      const pos = getElementPos(selectedElement);
      const w = 120;
      const h = 28;
      let newX = existing?.x ?? pos.x;
      let newY = existing?.y ?? pos.y;
      if (alignment === 'left') newX = 20;
      else if (alignment === 'center-x') newX = Math.round((400 - w) / 2);
      else if (alignment === 'right') newX = 400 - 20 - w;
      else if (alignment === 'top') newY = 20;
      else if (alignment === 'center-y') newY = Math.round((260 - h) / 2);
      else if (alignment === 'bottom') newY = 260 - 20 - h;
      const nextLayout = {
        ...(data.businessCardCustomLayout || {}),
        [selectedElement]: { ...(existing || {}), x: newX, y: newY }
      };
      commitChange({ ...data, businessCardCustomLayout: nextLayout });
      return;
    }

    const isCustomImg = (data.businessCardImages || []).some(img => img.id === selectedElement) || 
                         (data.customMedias || []).some(m => m.id === selectedElement);
    if (isCustomImg) {
      const img = allCardImages.find(i => i.id === selectedElement);
      const w = img?.width || 80;
      const h = img?.height || 80;
      let newX = img?.x || 140;
      let newY = img?.y || 90;
      if (alignment === 'left') newX = 20;
      else if (alignment === 'center-x') newX = Math.round((400 - w) / 2);
      else if (alignment === 'right') newX = 400 - 20 - w;
      else if (alignment === 'top') newY = 20;
      else if (alignment === 'center-y') newY = Math.round((260 - h) / 2);
      else if (alignment === 'bottom') newY = 260 - 20 - h;
      handleUpdateCardImage(selectedElement, { x: newX, y: newY });
      return;
    }

    const isCustomText = (data.businessCardTexts || []).some(t => t.id === selectedElement);
    if (isCustomText) {
      const txt = (data.businessCardTexts || []).find(t => t.id === selectedElement);
      const w = txt?.width || 200;
      const h = 36;
      let newX = txt?.x || 30;
      let newY = txt?.y || 100;
      if (alignment === 'left') newX = 20;
      else if (alignment === 'center-x') newX = Math.round((400 - w) / 2);
      else if (alignment === 'right') newX = Math.max(20, 400 - 20 - w);
      else if (alignment === 'top') newY = 20;
      else if (alignment === 'center-y') newY = Math.round((260 - h) / 2);
      else if (alignment === 'bottom') newY = 260 - 20 - h;
      handleUpdateCardText(selectedElement, { x: newX, y: newY });
      return;
    }

    if (selectedElement === 'avatar') {
      const existing = data.businessCardCustomLayout?.['avatar'];
      const avatarPos = getElementPos('avatar');
      const w = existing?.width || avatarPos.width || DEFAULT_AVATAR_SIZE;
      const h = existing?.height || avatarPos.width || DEFAULT_AVATAR_SIZE;
      let newX = existing?.x ?? avatarPos.x;
      let newY = existing?.y ?? avatarPos.y;
      if (alignment === 'left') newX = 20;
      else if (alignment === 'center-x') newX = Math.round((400 - w) / 2);
      else if (alignment === 'right') newX = 400 - 20 - w;
      else if (alignment === 'top') newY = 20;
      else if (alignment === 'center-y') newY = Math.round((260 - h) / 2);
      else if (alignment === 'bottom') newY = 260 - 20 - h;
      const nextLayout = {
        ...(data.businessCardCustomLayout || {}),
        avatar: { ...(existing || {}), x: newX, y: newY, width: w, height: h }
      };
      commitChange({ ...data, businessCardCustomLayout: nextLayout });
      return;
    }

    // Text block or verso-text
    const existing = data.businessCardCustomLayout?.[selectedElement];
    const pos = getElementPos(selectedElement);
    const w = existing?.width ?? pos.width ?? (selectedElement === 'verso-text' ? 360 : 260);
    const h = 36;
    let newX = existing?.x ?? pos.x;
    let newY = existing?.y ?? pos.y;
    if (alignment === 'left') newX = 20;
    else if (alignment === 'center-x') newX = Math.round((400 - w) / 2);
    else if (alignment === 'right') newX = Math.max(20, 400 - 20 - w);
    else if (alignment === 'top') newY = 20;
    else if (alignment === 'center-y') newY = Math.round((260 - h) / 2);
    else if (alignment === 'bottom') newY = 260 - 20 - h;

    const nextLayout = {
      ...(data.businessCardCustomLayout || {}),
      [selectedElement]: { ...(existing || {}), x: newX, y: newY, autoY: false }
    };
    commitChange({ ...data, businessCardCustomLayout: nextLayout });
  };

  // Start Drag interaction
  const handleStartDrag = (e: React.MouseEvent, id: string, initialPos: { x: number; y: number }) => {
    if (!focusedSide) return;
    const targetTag = (e.target as HTMLElement).tagName.toLowerCase();
    if (targetTag === 'input' && selectedElement === id) {
      return;
    }

    e.stopPropagation();
    setSelectedElement(id);

    const interaction: ActiveInteraction = {
      type: 'drag',
      id,
      startX: initialPos.x,
      startY: initialPos.y,
      mouseStartX: e.clientX,
      mouseStartY: e.clientY,
      moved: false,
    };
    setActiveInteraction(interaction);
    interactionRef.current = interaction;
  };

  // Start Resize Corner (adjust fontSize for text blocks, or width/height for images/avatars)
  const handleStartResizeCorner = (
    e: React.MouseEvent,
    id: string,
    kind: 'text-block' | 'verso-text' | 'card-image' | 'avatar' | 'verso-logo' | 'verso-logo-item' | 'custom-text',
    initialWidth: number,
    initialHeight: number,
    initialFontSize: number,
    initialScale?: number,
    initialScalesMap?: Record<string, number>
  ) => {
    if (!focusedSide) return;
    e.stopPropagation();
    setSelectedElement(id);

    const interaction: ActiveInteraction = {
      type: 'resize-corner',
      id,
      kind,
      mouseStartX: e.clientX,
      mouseStartY: e.clientY,
      initialWidth,
      initialHeight,
      initialFontSize,
      initialScale,
      initialScalesMap,
      moved: false,
    };
    setActiveInteraction(interaction);
    interactionRef.current = interaction;
  };

  // Start Resize Width (adjust container width for text blocks)
  const handleStartResizeWidth = (
    e: React.MouseEvent,
    id: string,
    initialWidth: number,
    pos: { x: number; y: number }
  ) => {
    if (!focusedSide) return;
    e.stopPropagation();
    setSelectedElement(id);

    const interaction: ActiveInteraction = {
      type: 'resize-width',
      id,
      mouseStartX: e.clientX,
      mouseStartY: e.clientY,
      initialWidth,
      startX: pos.x,
      startY: pos.y,
      moved: false,
    };
    setActiveInteraction(interaction);
    interactionRef.current = interaction;
  };

  // Window mousemove & mouseup for drag & resize
  useEffect(() => {
    if (!activeInteraction) return;

    const handleMouseMove = (e: MouseEvent) => {
      const current = interactionRef.current;
      if (!current) return;

      const dx = e.clientX - current.mouseStartX;
      const dy = e.clientY - current.mouseStartY;

      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        current.moved = true;
      }

      if (!current.moved) return;

      if (current.type === 'drag') {
        let rawX = current.startX + dx;
        let rawY = current.startY + dy;

        // Snapping calculations when snap is enabled
        const snapEnabled = data.businessCardSnapEnabled !== false;
        const newGuidesX: number[] = [];
        const newGuidesY: number[] = [];

        // Determine element dimensions
        let elemW = 100;
        let elemH = 40;
        const customTxt = (data.businessCardTexts || []).find(t => t.id === current.id);
        if (customTxt) {
          elemW = customTxt.width || 200;
          elemH = 36;
        } else if (current.id === 'avatar') {
          elemW = data.businessCardCustomLayout?.['avatar']?.width || DEFAULT_AVATAR_SIZE;
          elemH = data.businessCardCustomLayout?.['avatar']?.height || elemW;
        } else if (current.id === 'verso-logo') {
          const backLogosCount = Array.isArray(data.businessCardBackLogos) && data.businessCardBackLogos.length > 0
            ? data.businessCardBackLogos.length
            : (data.businessCardBackLogo && data.businessCardBackLogo !== 'none' ? 1 : 0);
          elemW = backLogosCount === 1 ? 200 : backLogosCount === 2 ? 260 : 240;
          elemH = backLogosCount === 1 ? 80 : backLogosCount === 2 ? 75 : 120;
        } else {
          const cardImg = allCardImages.find(i => i.id === current.id);
          if (cardImg) {
            elemW = cardImg.width || 80;
            elemH = cardImg.height || 80;
          } else {
            const blockPos = getElementPos(current.id);
            elemW = blockPos.width || (current.id === 'verso-text' ? 360 : 260);
            elemH = 36;
          }
        }

        if (snapEnabled) {
          const SNAP_THRESHOLD = 6;
          // Vertical snap targets (X positions): Left margin (20), Center (200), Right margin (380)
          const elemCenterX = rawX + elemW / 2;
          if (Math.abs(elemCenterX - 200) <= SNAP_THRESHOLD) {
            rawX = 200 - elemW / 2;
            newGuidesX.push(200);
          } else if (Math.abs(rawX - 20) <= SNAP_THRESHOLD) {
            rawX = 20;
            newGuidesX.push(20);
          } else if (Math.abs(rawX + elemW - 380) <= SNAP_THRESHOLD) {
            rawX = 380 - elemW;
            newGuidesX.push(380);
          }

          // Horizontal snap targets (Y positions): Top margin (20), Center (130), Bottom margin (240)
          const elemCenterY = rawY + elemH / 2;
          if (Math.abs(elemCenterY - 130) <= SNAP_THRESHOLD) {
            rawY = 130 - elemH / 2;
            newGuidesY.push(130);
          } else if (Math.abs(rawY - 20) <= SNAP_THRESHOLD) {
            rawY = 20;
            newGuidesY.push(20);
          } else if (Math.abs(rawY + elemH - 240) <= SNAP_THRESHOLD) {
            rawY = 240 - elemH;
            newGuidesY.push(240);
          }
        }

        setActiveSnapGuides({ x: newGuidesX, y: newGuidesY });

        const newX = Math.round(Math.max(-20, Math.min(380, rawX)));
        const newY = Math.round(Math.max(-20, Math.min(240, rawY)));

        const isCustomImg = (data.businessCardImages || []).some(img => img.id === current.id);
        const isCustomText = (data.businessCardTexts || []).some(t => t.id === current.id);
        if (isCustomImg) {
          const nextImages = (data.businessCardImages || []).map(img => 
            img.id === current.id ? { ...img, x: newX, y: newY } : img
          );
          lastEmittedRef.current = { ...data, businessCardImages: nextImages };
          onChange?.({ ...data, businessCardImages: nextImages });
        } else if (isCustomText) {
          const nextTexts = (data.businessCardTexts || []).map(t =>
            t.id === current.id ? { ...t, x: newX, y: newY } : t
          );
          lastEmittedRef.current = { ...data, businessCardTexts: nextTexts };
          onChange?.({ ...data, businessCardTexts: nextTexts });
        } else if (current.id.startsWith('verso-logo-') && data.businessCardBackLogoLayout === 'free') {
          const logoId = current.id.replace('verso-logo-', '');
          const newX = Math.round(Math.max(-175, Math.min(175, current.startX + dx)));
          const newY = Math.round(Math.max(-105, Math.min(105, current.startY + dy)));
          const nextOffsets = {
            ...(data.businessCardBackLogoOffsets || {}),
            [logoId]: { x: newX, y: newY }
          };
          lastEmittedRef.current = { ...data, businessCardBackLogoOffsets: nextOffsets };
          onChange?.({ ...data, businessCardBackLogoOffsets: nextOffsets });
        } else if (current.id === 'verso-logo' || current.id.startsWith('verso-logo-')) {
          let newOffsetX = current.startX + dx;
          let newOffsetY = current.startY + dy;

          if (snapEnabled) {
            const SNAP_THRESHOLD = 6;
            // Center snap
            if (Math.abs(newOffsetX) <= SNAP_THRESHOLD) {
              newOffsetX = 0;
              newGuidesX.push(200);
            }
            if (Math.abs(newOffsetY) <= SNAP_THRESHOLD) {
              newOffsetY = 0;
              newGuidesY.push(130);
            }
          }

          setActiveSnapGuides({ x: newGuidesX, y: newGuidesY });

          newOffsetX = Math.round(Math.max(-160, Math.min(160, newOffsetX)));
          newOffsetY = Math.round(Math.max(-95, Math.min(95, newOffsetY)));

          lastEmittedRef.current = { ...data, businessCardBackLogoOffsetX: newOffsetX, businessCardBackLogoOffsetY: newOffsetY };
          onChange?.({ ...data, businessCardBackLogoOffsetX: newOffsetX, businessCardBackLogoOffsetY: newOffsetY });
        } else {
          const existing = data.businessCardCustomLayout?.[current.id];
          const nextLayout = { 
            ...(data.businessCardCustomLayout || {}), 
            [current.id]: { ...(existing || {}), x: newX, y: newY, autoY: false } 
          };
          lastEmittedRef.current = { ...data, businessCardCustomLayout: nextLayout };
          onChange?.({ ...data, businessCardCustomLayout: nextLayout });
        }
      } else if (current.type === 'resize-corner') {
        if (current.kind === 'card-image') {
          const ratio = (current.initialHeight && current.initialWidth) 
            ? current.initialHeight / current.initialWidth 
            : 1;
          const newWidth = Math.round(Math.max(20, Math.min(370, current.initialWidth + dx)));
          const newHeight = Math.round(newWidth * ratio);
          const nextImages = (data.businessCardImages || []).map(img =>
            img.id === current.id ? { ...img, width: newWidth, height: newHeight } : img
          );
          const nextMedias = (data.customMedias || []).map(m =>
            m.id === current.id ? { ...m, width: newWidth, height: newHeight, businessCardWidth: newWidth, businessCardHeight: newHeight } : m
          );
          lastEmittedRef.current = { ...data, businessCardImages: nextImages, customMedias: nextMedias };
          onChange?.({ ...data, businessCardImages: nextImages, customMedias: nextMedias });
        } else if (current.kind === 'custom-text') {
          const deltaFont = Math.round(dx / 5);
          const newFontSize = Math.round(Math.max(9, Math.min(52, current.initialFontSize + deltaFont)));
          const nextTexts = (data.businessCardTexts || []).map(t =>
            t.id === current.id ? { ...t, fontSize: newFontSize } : t
          );
          lastEmittedRef.current = { ...data, businessCardTexts: nextTexts };
          onChange?.({ ...data, businessCardTexts: nextTexts });
        } else if (current.kind === 'avatar') {
          // Isolate avatar size to business card layout so signature mode is unaffected
          const newSize = Math.round(Math.max(28, Math.min(160, current.initialWidth + dx)));
          const existing = data.businessCardCustomLayout?.['avatar'];
          const avatarPos = getElementPos('avatar');
          const nextLayout = {
            ...(data.businessCardCustomLayout || {}),
            avatar: {
              ...(existing || { x: avatarPos.x, y: avatarPos.y }),
              width: newSize,
              height: newSize
            }
          };
          lastEmittedRef.current = { ...data, businessCardCustomLayout: nextLayout };
          onChange?.({ ...data, businessCardCustomLayout: nextLayout });
        } else if (current.kind === 'verso-logo') {
          const moveDelta = (dx + dy) / 2;
          const scaleDelta = Math.round((moveDelta / 90) * 80);
          const initialScale = current.initialScale || 100;
          const newGroupScale = Math.round(Math.max(20, Math.min(400, initialScale + scaleDelta)));
          const diff = newGroupScale - initialScale;

          const nextScales: Record<string, number> = {};
          selectedBackLogos.forEach((l: any) => {
            const startLogoScale = current.initialScalesMap?.[l.id] ?? initialScale;
            nextScales[l.id] = Math.round(Math.max(20, Math.min(400, startLogoScale + diff)));
          });

          const nextUpdate: any = {
            businessCardBackLogoScale: newGroupScale,
            businessCardBackLogoScales: nextScales
          };
          lastEmittedRef.current = { ...data, ...nextUpdate };
          onChange?.({ ...data, ...nextUpdate });
        } else if (current.kind === 'verso-logo-item') {
          const moveDelta = (dx + dy) / 2;
          const scaleDelta = Math.round((moveDelta / 90) * 80);
          const newScale = Math.round(Math.max(20, Math.min(400, (current.initialScale || 100) + scaleDelta)));
          const targetLogoId = current.id.startsWith('verso-logo-')
            ? current.id.replace('verso-logo-', '')
            : current.id;
          const nextScales = {
            ...(data.businessCardBackLogoScales || {}),
            [targetLogoId]: newScale
          };
          const isOnlyOneLogo = (!data.businessCardBackLogos || data.businessCardBackLogos.length <= 1);
          const nextUpdate: any = {
            businessCardBackLogoScales: nextScales
          };
          if (isOnlyOneLogo) {
            nextUpdate.businessCardBackLogoScale = newScale;
          }
          lastEmittedRef.current = { ...data, ...nextUpdate };
          onChange?.({ ...data, ...nextUpdate });
        } else if (current.kind === 'text-block') {
          // Enlarge font size without mutating signature fontSize
          const deltaFont = Math.round(dx / 5);
          const newFontSize = Math.round(Math.max(9, Math.min(52, current.initialFontSize + deltaFont)));
          const existing = data.businessCardCustomLayout?.[current.id];
          const blockPos = getElementPos(current.id);
          const nextLayout = {
            ...(data.businessCardCustomLayout || {}),
            [current.id]: {
              ...(existing || { x: blockPos.x, y: blockPos.y, autoY: true }),
              fontSize: newFontSize
            }
          };
          const nextBlocks = data.blocks.map(b => b.id === current.id ? { ...b, businessCardFontSize: newFontSize } : b);
          lastEmittedRef.current = { ...data, businessCardCustomLayout: nextLayout, blocks: nextBlocks };
          onChange?.({ ...data, businessCardCustomLayout: nextLayout, blocks: nextBlocks });
        } else if (current.kind === 'verso-text') {
          const deltaFont = Math.round(dx / 5);
          const newFontSize = Math.round(Math.max(10, Math.min(56, current.initialFontSize + deltaFont)));
          const existing = data.businessCardCustomLayout?.['verso-text'];
          const nextLayout = {
            ...(data.businessCardCustomLayout || {}),
            'verso-text': {
              ...(existing || { x: 20, y: 80 }),
              fontSize: newFontSize
            }
          };
          lastEmittedRef.current = { ...data, businessCardVersoTextFontSize: newFontSize, businessCardCustomLayout: nextLayout };
          onChange?.({ ...data, businessCardVersoTextFontSize: newFontSize, businessCardCustomLayout: nextLayout });
        }
      } else if (current.type === 'resize-width') {
        const newWidth = Math.round(Math.max(60, Math.min(370, current.initialWidth + dx)));
        const isCustomText = (data.businessCardTexts || []).some(t => t.id === current.id);
        if (isCustomText) {
          const nextTexts = (data.businessCardTexts || []).map(t =>
            t.id === current.id ? { ...t, width: newWidth } : t
          );
          lastEmittedRef.current = { ...data, businessCardTexts: nextTexts };
          onChange?.({ ...data, businessCardTexts: nextTexts });
        } else {
          const existing = data.businessCardCustomLayout?.[current.id];
          const nextLayout = {
            ...(data.businessCardCustomLayout || {}),
            [current.id]: {
              ...(existing || { x: current.startX, y: current.startY, autoY: true }),
              width: newWidth
            }
          };
          lastEmittedRef.current = { ...data, businessCardCustomLayout: nextLayout };
          onChange?.({ ...data, businessCardCustomLayout: nextLayout });
        }
      }
    };

    const handleMouseUp = () => {
      const current = interactionRef.current;
      setActiveSnapGuides({});
      if (current?.moved && lastEmittedRef.current) {
        commitChange(lastEmittedRef.current);
      }
      setActiveInteraction(null);
      interactionRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [activeInteraction, data, onChange, commitChange]);

  // Blocks & elements (strictly respecting business card mode visibility)
  const nameBlock = data.blocks.find((b: any) => b.label === 'Nom Complet' || b.id === 'b1');
  const roleBlock = data.blocks.find((b: any) => b.label === 'Poste' || b.id === 'b2');
  const isNameVisible = Boolean(nameBlock && (nameBlock.isBusinessCardVisible ?? nameBlock.isVisible));
  const isRoleVisible = Boolean(roleBlock && (roleBlock.isBusinessCardVisible ?? roleBlock.isVisible));
  const otherBlocks = data.blocks.filter((b: any) => b.id !== 'b1' && b.id !== 'b2' && (b.isBusinessCardVisible ?? b.isVisible));
  const avatar = data.images.find((i: any) => i.placement === 'avatar');
  const isAvatarVisible = Boolean(avatar && (avatar.isBusinessCardVisible ?? avatar.isVisible) && avatar.url);

  // Available logos & multi-logo selection for verso (static only for printed card)
  const availableLogos = (data.logos || [])
    .map(l => {
      const staticUrl = getBusinessCardLogoUrl(l);
      return staticUrl ? { ...l, url: staticUrl } : null;
    })
    .filter((l): l is CompanyLogo => l !== null);
  const selectedBackLogos = useMemo(() => {
    if (data.businessCardBackLogo === 'none') return [];
    if (Array.isArray(data.businessCardBackLogos) && data.businessCardBackLogos.length > 0) {
      return availableLogos.filter(l => data.businessCardBackLogos!.includes(l.id));
    }
    const legacy = availableLogos.find(l => l.id === data.businessCardBackLogo);
    if (legacy) return [legacy];
    if (availableLogos.length > 0 && data.businessCardBackLogo !== 'none') return [availableLogos[0]];
    return [];
  }, [availableLogos, data.businessCardBackLogo, data.businessCardBackLogos]);

  const hasBackLogos = selectedBackLogos.length > 0;

  // Handle switching side from toolbar
  const handleSelectSide = (side: 'recto' | 'verso') => {
    setFocusedSide(side);
    if (side === 'recto') {
      setSelectedElement('b1');
    } else {
      setSelectedElement(hasBackLogos ? 'verso-logo' : 'verso-text');
    }
  };

  const handleExitFocus = () => {
    setFocusedSide(null);
    setSelectedElement(null);
    setActiveInteraction(null);
    interactionRef.current = null;
  };

  // When exiting focus mode (returning to dual-card preview), systematically center the view
  const prevFocusedSideRef = useRef<'recto' | 'verso' | null>(focusedSide);
  useEffect(() => {
    if (prevFocusedSideRef.current !== null && focusedSide === null) {
      if (cardContainerRef.current) {
        cardContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const scrollParent = cardContainerRef.current?.closest('.overflow-auto');
      if (scrollParent) {
        const maxScroll = scrollParent.scrollHeight - scrollParent.clientHeight;
        if (maxScroll > 0) {
          scrollParent.scrollTo({ top: Math.round(maxScroll / 2), behavior: 'smooth' });
        } else {
          scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    }
    prevFocusedSideRef.current = focusedSide;
  }, [focusedSide]);

  const isRectoFocused = focusedSide === 'recto';
  const isVersoFocused = focusedSide === 'verso';

  // Custom card images for current side: sync with both businessCardImages and customMedias
  const allCardImages: BusinessCardImage[] = useMemo(() => {
    const map = new Map<string, BusinessCardImage>();
    const hiddenMediaIds = new Set<string>();
    // First incorporate customMedias that are toggled active for business card
    (data.customMedias || []).forEach(m => {
      if (m.isBusinessCardVisible === false) {
        hiddenMediaIds.add(m.id);
        return;
      }
      if (m.isBusinessCardVisible && m.url) {
        map.set(m.id, {
          id: m.id,
          url: m.url,
          x: m.businessCardX ?? 140,
          y: m.businessCardY ?? 90,
          width: m.businessCardWidth ?? m.width ?? 80,
          height: m.businessCardHeight ?? m.height ?? 80,
          borderRadius: m.borderRadius ?? 6,
          side: m.businessCardSide || 'recto'
        });
      }
    });
    // Overlay businessCardImages unless explicitly toggled OFF in customMedias
    (data.businessCardImages || []).forEach(img => {
      if (hiddenMediaIds.has(img.id)) return;
      const existing = map.get(img.id);
      map.set(img.id, { ...(existing || {}), ...img });
    });
    return Array.from(map.values());
  }, [data.businessCardImages, data.customMedias]);

  const rectoCustomImages = allCardImages.filter(img => img.side === 'recto' || !img.side);
  const versoCustomImages = allCardImages.filter(img => img.side === 'verso');

  // Render alignment guides and grid overlay
  const renderGuidesAndGrid = () => {
    if (!focusedSide) return null;
    return (
      <div className="absolute inset-0 pointer-events-none z-20">
        {data.businessCardShowGrid && (
          <div 
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: 'linear-gradient(to right, rgba(0, 102, 255, 0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 102, 255, 0.4) 1px, transparent 1px)',
              backgroundSize: '20px 20px'
            }}
          />
        )}
        {data.businessCardShowGrid && (
          <div className="absolute inset-[20px] border border-blue-400/40 rounded pointer-events-none border-dashed" />
        )}
        {activeSnapGuides.x?.map(x => (
          <div 
            key={`snap-x-${x}`} 
            style={{ left: `${x}px` }} 
            className="absolute top-0 bottom-0 w-px bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)] z-30 pointer-events-none"
          />
        ))}
        {activeSnapGuides.y?.map(y => (
          <div 
            key={`snap-y-${y}`} 
            style={{ top: `${y}px` }} 
            className="absolute left-0 right-0 h-px bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.9)] z-30 pointer-events-none"
          />
        ))}
      </div>
    );
  };

  // Helper renderer for Recto content
  const renderRectoContent = (isFocused: boolean) => {
    return (
      <div 
        className="absolute inset-0 w-[400px] h-[260px] overflow-hidden" 
        style={{ fontFamily: data.fontFamily }}
        onClick={(e) => {
          if (e.target === e.currentTarget && isFocused) {
            setSelectedElement(null);
          }
        }}
      >
        {renderGuidesAndGrid()}
        
        {/* --- NAME BLOCK --- */}
        {isNameVisible && (() => {
          const pos = getElementPos('b1', 0);
          const isSelected = isFocused && selectedElement === 'b1';
          const color = nameBlock?.color === 'secondary' ? data.secondaryColor : (nameBlock?.color === 'primary' ? data.primaryColor : (nameBlock?.color || data.primaryColor));
          const currentFontSize = pos.fontSize ?? nameBlock?.businessCardFontSize ?? nameBlock?.fontSize ?? DEFAULT_NAME_FONT_SIZE;
          const currentLineHeight = pos.lineHeight ?? nameBlock?.businessCardLineHeight ?? DEFAULT_NAME_LINE_HEIGHT;
          const currentWidth = pos.width || 260;

          return (
            <div
              ref={(el) => registerBlockNode('b1', el)}
              data-block-measure-id="b1"
              style={{ 
                left: `${pos.x}px`, 
                top: `${pos.y}px`,
                width: `${currentWidth}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'pointer'
              }}
              onMouseDown={(e) => handleStartDrag(e, 'b1', pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement('b1');
                }
              }}
              className={`absolute z-10 px-0.5 py-0 rounded transition-shadow ${
                isSelected 
                  ? 'ring-2 ring-blue-500 bg-blue-50/40' 
                  : isFocused 
                    ? 'hover:ring-1 hover:ring-blue-300' 
                    : ''
              }`}
            >
              {/* Controls when selected */}
              {isSelected && (
                <>
                  {/* Top Drag Handle */}
                  <div 
                    onMouseDown={(e) => handleStartDrag(e, 'b1', pos)}
                    className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                    title="Cliquer-glisser pour déplacer le nom"
                  >
                    <Move size={9} strokeWidth={2.5} />
                    <span>Nom</span>
                  </div>

                  {/* Right Edge Resize Handle (Width) */}
                  <div
                    onMouseDown={(e) => handleStartResizeWidth(e, 'b1', currentWidth, pos)}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-blue-600 hover:bg-blue-700 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                    title="Ajuster la largeur de la zone de texte"
                  >
                    <div className="w-0.5 h-2.5 bg-white rounded-full" />
                  </div>

                  {/* Bottom-Right Corner Handle (Text Font Size & Box) */}
                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, 'b1', 'text-block', currentWidth, 0, currentFontSize)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                    title="Agrandir / réduire la taille du texte"
                  />
                </>
              )}

              {isFocused && isSelected ? (
                <AutoExpandingTextarea
                  value={nameBlock?.value || ''}
                  width={currentWidth}
                  onChange={(e) => handleUpdateBlock('b1', { value: e.target.value }, true)}
                  onFocus={() => setSelectedElement('b1')}
                  placeholder="Nom Prénom"
                  style={{ 
                    color,
                    fontWeight: nameBlock?.isBold ? 'bold' : 'normal',
                    fontStyle: nameBlock?.isItalic ? 'italic' : 'normal',
                    textTransform: nameBlock?.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="w-full bg-transparent outline-none tracking-tight break-words whitespace-pre-wrap block p-0 m-0"
                />
              ) : (
                <h1 
                  className="tracking-tight break-words whitespace-pre-wrap m-0 p-0" 
                  style={{ 
                    color,
                    fontWeight: nameBlock?.isBold ? 'bold' : 'normal',
                    fontStyle: nameBlock?.isItalic ? 'italic' : 'normal',
                    textTransform: nameBlock?.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight
                  }}
                >
                  {pos.displayText || nameBlock?.value || 'Nom Prénom'}
                </h1>
              )}
            </div>
          );
        })()}

        {/* --- ROLE BLOCK --- */}
        {isRoleVisible && (() => {
          const pos = getElementPos('b2', 1);
          const isSelected = isFocused && selectedElement === 'b2';
          const color = roleBlock?.color === 'secondary' ? data.secondaryColor : (roleBlock?.color === 'primary' ? data.primaryColor : (roleBlock?.color || data.primaryColor));
          const currentFontSize = pos.fontSize ?? roleBlock?.businessCardFontSize ?? roleBlock?.fontSize ?? DEFAULT_ROLE_FONT_SIZE;
          const currentLineHeight = pos.lineHeight ?? roleBlock?.businessCardLineHeight ?? DEFAULT_ROLE_LINE_HEIGHT;
          const currentWidth = pos.width || 260;

          return (
            <div
              ref={(el) => registerBlockNode('b2', el)}
              data-block-measure-id="b2"
              style={{ 
                left: `${pos.x}px`, 
                top: `${pos.y}px`,
                width: `${currentWidth}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'pointer'
              }}
              onMouseDown={(e) => handleStartDrag(e, 'b2', pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement('b2');
                }
              }}
              className={`absolute z-10 px-0.5 py-0 rounded transition-shadow ${
                isSelected 
                  ? 'ring-2 ring-blue-500 bg-blue-50/40' 
                  : isFocused 
                    ? 'hover:ring-1 hover:ring-blue-300' 
                    : ''
              }`}
            >
              {isSelected && (
                <>
                  <div 
                    onMouseDown={(e) => handleStartDrag(e, 'b2', pos)}
                    className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                    title="Cliquer-glisser pour déplacer le poste"
                  >
                    <Move size={9} strokeWidth={2.5} />
                    <span>Poste</span>
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeWidth(e, 'b2', currentWidth, pos)}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-blue-600 hover:bg-blue-700 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                    title="Ajuster la largeur de la zone de texte"
                  >
                    <div className="w-0.5 h-2.5 bg-white rounded-full" />
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, 'b2', 'text-block', currentWidth, 0, currentFontSize)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                    title="Agrandir / réduire la taille du texte"
                  />
                </>
              )}

              {isFocused ? (
                <AutoExpandingTextarea
                  value={roleBlock?.value || ''}
                  width={currentWidth}
                  onChange={(e) => handleUpdateBlock('b2', { value: e.target.value }, true)}
                  onFocus={() => setSelectedElement('b2')}
                  placeholder="Poste / Fonction"
                  style={{ 
                    color,
                    fontWeight: roleBlock?.isBold ? 'bold' : 'normal',
                    fontStyle: roleBlock?.isItalic ? 'italic' : 'normal',
                    textTransform: roleBlock?.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="w-full bg-transparent outline-none tracking-wider break-words whitespace-pre-wrap block p-0 m-0"
                />
              ) : (
                <h2 
                  className="tracking-wider break-words whitespace-pre-wrap" 
                  style={{ 
                    color,
                    fontWeight: roleBlock?.isBold ? 'bold' : 'normal',
                    fontStyle: roleBlock?.isItalic ? 'italic' : 'normal',
                    textTransform: roleBlock?.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight
                  }}
                >
                  {roleBlock?.value || 'Poste'}
                </h2>
              )}
            </div>
          );
        })()}

        {/* --- AVATAR ELEMENT --- */}
        {isAvatarVisible && avatar && (() => {
          const pos = getElementPos('avatar', 0);
          const isSelected = isFocused && selectedElement === 'avatar';
          const avatarSize = pos.width || DEFAULT_AVATAR_SIZE;
          const radiusStyle = avatar.borderRadius !== undefined ? `${avatar.borderRadius}%` : '50%';
          
          return (
            <div 
              style={{ 
                left: `${pos.x}px`, 
                top: `${pos.y}px`,
                width: `${avatarSize}px`,
                height: `${avatarSize}px`,
                borderRadius: radiusStyle,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'pointer'
              }}
              onMouseDown={(e) => handleStartDrag(e, 'avatar', pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement('avatar');
                }
              }}
              className={`absolute z-10 transition-all flex-shrink-0 select-none ${
                isSelected 
                  ? 'ring-2 ring-blue-500 shadow-md' 
                  : isFocused 
                    ? 'hover:ring-2 hover:ring-blue-300' 
                    : ''
              }`}
            >
              <img 
                src={avatar.url} 
                alt="Avatar" 
                draggable={false}
                style={{ 
                  width: '100%', 
                  height: '100%',
                  borderRadius: radiusStyle
                }} 
                className="object-cover border border-white/60 pointer-events-none block" 
                crossOrigin="anonymous" 
              />

              {isSelected && (
                <div
                  onMouseDown={(e) => handleStartResizeCorner(e, 'avatar', 'avatar', avatarSize, avatarSize, 0)}
                  className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                  title="Agrandir / réduire l'avatar"
                />
              )}
            </div>
          );
        })()}

        {/* --- CONTACT BLOCKS (REPOSITIONABLE & RESIZABLE) --- */}
        {otherBlocks.map((block: any, idx: number) => {
          const pos = getElementPos(block.id, idx + 2);
          const isSelected = isFocused && selectedElement === block.id;
          const blockColor = block.color === 'primary' ? data.primaryColor : (block.color === 'secondary' ? data.secondaryColor : (block.color || '#475569'));
          const currentFontSize = pos.fontSize ?? block.businessCardFontSize ?? block.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
          const currentLineHeight = pos.lineHeight ?? block.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
          const currentWidth = pos.width || 348;

          return (
            <div 
              key={block.id}
              ref={(el) => registerBlockNode(block.id, el)}
              data-block-measure-id={block.id}
              style={{ 
                left: `${pos.x}px`, 
                top: `${pos.y}px`,
                width: `${currentWidth}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'pointer'
              }}
              onMouseDown={(e) => handleStartDrag(e, block.id, pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement(block.id);
                }
              }}
              className={`absolute z-10 flex items-start gap-1.5 px-0.5 py-0 rounded transition-all ${
                isSelected 
                  ? 'ring-2 ring-blue-500 bg-blue-50/40' 
                  : isFocused 
                    ? 'hover:ring-1 hover:ring-blue-300' 
                    : ''
              }`}
            >
              {isSelected && (
                <>
                  <div 
                    onMouseDown={(e) => handleStartDrag(e, block.id, pos)}
                    className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                    title="Cliquer-glisser pour déplacer ce bloc"
                  >
                    <Move size={9} strokeWidth={2.5} />
                    <span>{block.customLabel || block.label}</span>
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeWidth(e, block.id, currentWidth, pos)}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-blue-600 hover:bg-blue-700 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                    title="Ajuster la largeur de la zone"
                  >
                    <div className="w-0.5 h-2.5 bg-white rounded-full" />
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, block.id, 'text-block', currentWidth, 0, currentFontSize)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                    title="Agrandir / réduire la taille du texte"
                  />
                </>
              )}

              {block.icon && (
                <span 
                  className="w-4 h-4 flex items-center justify-center rounded-full bg-slate-100 flex-shrink-0 mt-0.5" 
                  style={{ color: data.primaryColor }}
                >
                  <span dangerouslySetInnerHTML={{ __html: block.icon }} className="w-2.5 h-2.5" />
                </span>
              )}

              {isFocused ? (
                <AutoExpandingTextarea
                  value={block.type === 'link' && block.linkText ? block.linkText : block.value}
                  width={currentWidth}
                  onChange={(e) => {
                    if (block.type === 'link' && block.linkText) {
                      handleUpdateBlock(block.id, { linkText: e.target.value }, true);
                    } else {
                      handleUpdateBlock(block.id, { value: e.target.value }, true);
                    }
                  }}
                  onFocus={() => setSelectedElement(block.id)}
                  style={{ 
                    color: blockColor,
                    fontWeight: block.isBold ? 'bold' : 'normal',
                    fontStyle: block.isItalic ? 'italic' : 'normal',
                    textTransform: block.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="w-full bg-transparent outline-none break-words whitespace-pre-wrap block p-0 m-0"
                />
              ) : (
                <span 
                  style={{ 
                    color: blockColor,
                    fontWeight: block.isBold ? 'bold' : 'normal',
                    fontStyle: block.isItalic ? 'italic' : 'normal',
                    textTransform: block.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight
                  }}
                  className="break-words whitespace-pre-wrap flex-1"
                >
                  {block.displayLabel && <span className="mr-1 opacity-80">{block.customLabel || block.label}</span>}
                  {block.type === 'link' && block.linkText ? block.linkText : block.value}
                </span>
              )}
            </div>
          );
        })}

        {/* --- CUSTOM ADDED IMAGES (RECTO) --- */}
        {rectoCustomImages.map((img) => {
          const isSelected = isFocused && selectedElement === img.id;
          const imgWidth = img.width || 80;
          const imgHeight = img.height || img.width || 80;
          const borderRadius = img.borderRadius ?? 6;

          return (
            <div
              key={img.id}
              style={{
                left: `${img.x}px`,
                top: `${img.y}px`,
                width: `${imgWidth}px`,
                height: `${imgHeight}px`,
                borderRadius: `${borderRadius}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, img.id, { x: img.x, y: img.y })}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement(img.id);
                }
              }}
              className={`absolute z-15 select-none transition-shadow ${
                isSelected 
                  ? 'ring-2 ring-blue-500 shadow-md' 
                  : isFocused 
                    ? 'hover:ring-1 hover:ring-blue-300' 
                    : ''
              }`}
            >
              <img 
                src={img.url} 
                alt="" 
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRadius: `${borderRadius}px`
                }}
                className="pointer-events-none block"
              />

              {isSelected && (
                <>
                  {/* Info Badge */}
                  <div className="absolute -top-4.5 left-0 bg-blue-600 text-white text-[9px] font-semibold px-1 py-0.5 rounded-t select-none pointer-events-none">
                    {imgWidth} × {imgHeight}px
                  </div>

                  {/* Corner Resize Handle to enlarge/shrink image */}
                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, img.id, 'card-image', imgWidth, imgHeight, 0)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform flex items-center justify-center"
                    title="Agrandir / réduire l'image"
                  >
                    <div className="w-1 h-1 bg-blue-600 rounded-full" />
                  </div>
                </>
              )}
            </div>
          );
        })}

        {/* --- CUSTOM ADDED TEXTS (RECTO) --- */}
        {(data.businessCardTexts || []).filter(t => (t.side === 'recto' || !t.side) && t.isBusinessCardVisible !== false).map((txt) => {
          const isSelected = isFocused && selectedElement === txt.id;
          const currentWidth = txt.width || 200;
          const currentFontSize = txt.fontSize || 14;
          const currentLineHeight = txt.lineHeight || 1.2;
          const color = txt.color || data.primaryColor;

          return (
            <div
              key={txt.id}
              style={{
                left: `${txt.x}px`,
                top: `${txt.y}px`,
                width: `${currentWidth}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, txt.id, { x: txt.x, y: txt.y })}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement(txt.id);
                }
              }}
              className={`absolute z-15 p-0.5 rounded transition-all ${
                isSelected
                  ? 'ring-2 ring-blue-500 bg-blue-50/50 shadow-sm'
                  : isFocused
                    ? 'hover:ring-1 hover:ring-blue-300'
                    : ''
              }`}
            >
              {isSelected && (
                <>
                  <div
                    onMouseDown={(e) => handleStartDrag(e, txt.id, { x: txt.x, y: txt.y })}
                    className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                    title="Cliquer-glisser pour déplacer ce texte"
                  >
                    <Move size={9} strokeWidth={2.5} />
                    <span>Texte</span>
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeWidth(e, txt.id, currentWidth, { x: txt.x, y: txt.y })}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-blue-600 hover:bg-blue-700 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                    title="Ajuster la largeur"
                  >
                    <div className="w-0.5 h-2.5 bg-white rounded-full" />
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, txt.id, 'custom-text', currentWidth, 0, currentFontSize)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                    title="Agrandir / réduire la taille du texte"
                  />
                </>
              )}

              {isFocused ? (
                <AutoExpandingTextarea
                  value={txt.text || ''}
                  width={currentWidth}
                  onChange={(e) => handleUpdateCardText(txt.id, { text: e.target.value }, true)}
                  onFocus={() => setSelectedElement(txt.id)}
                  placeholder="Votre texte..."
                  style={{
                    color,
                    fontWeight: txt.isBold ? 'bold' : 'normal',
                    fontStyle: txt.isItalic ? 'italic' : 'normal',
                    textTransform: txt.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="w-full bg-transparent outline-none tracking-tight break-words whitespace-pre-wrap block p-0 m-0"
                />
              ) : (
                <div
                  style={{
                    color,
                    fontWeight: txt.isBold ? 'bold' : 'normal',
                    fontStyle: txt.isItalic ? 'italic' : 'normal',
                    textTransform: txt.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="tracking-tight break-words whitespace-pre-wrap"
                >
                  {txt.text || 'Texte'}
                </div>
              )}
            </div>
          );
        })}

        {/* --- RECTO COMPANY LOGOS (FOR CUSTOM TEMPLATE OR EXPLICIT RECTO PLACEMENT) --- */}
        {(() => {
          const visibleLogos = (data.logos || [])
            .filter(l => l.isVisible)
            .map(l => {
              const staticUrl = getBusinessCardLogoUrl(l);
              return staticUrl ? { ...l, url: staticUrl } : null;
            })
            .filter((l): l is CompanyLogo => l !== null);
          const isCustom = data.templateId === 'custom';
          const hasCustomPos = Boolean(data.businessCardCustomLayout?.['logos'] || (isCustom && data.customLayout?.['logos']));
          if (visibleLogos.length === 0 || (!isCustom && !hasCustomPos)) return null;

          const pos = getElementPos('logos', 8);
          const isSelected = isFocused && selectedElement === 'logos';

          return (
            <div
              key="recto-logos"
              style={{
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, 'logos', pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement('logos');
                }
              }}
              className={`absolute z-10 p-1 rounded transition-all inline-flex items-center gap-2 select-none ${
                isSelected
                  ? 'ring-2 ring-blue-500 bg-blue-50/40 shadow-sm'
                  : isFocused
                    ? 'hover:ring-1 hover:ring-blue-300'
                    : ''
              }`}
            >
              {isSelected && (
                <div
                  onMouseDown={(e) => handleStartDrag(e, 'logos', pos)}
                  className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30 whitespace-nowrap"
                  title="Cliquer-glisser pour déplacer les logos"
                >
                  <Move size={9} strokeWidth={2.5} />
                  <span>Logos</span>
                </div>
              )}
              {visibleLogos.map((logo) => (
                <img
                  key={logo.id}
                  src={logo.url}
                  alt="Logo"
                  crossOrigin="anonymous"
                  draggable={false}
                  style={{
                    height: `${logo.width ? Math.min(24, Math.round(logo.width * 0.3)) : 18}px`,
                    width: 'auto',
                    objectFit: 'contain',
                    marginTop: `${logo.marginTop || 0}px`,
                    marginLeft: `${logo.marginLeft || 0}px`
                  }}
                  className="pointer-events-none block drop-shadow-xs"
                />
              ))}
            </div>
          );
        })()}

        {/* --- RECTO SOCIALS (FOR CUSTOM TEMPLATE OR EXPLICIT RECTO PLACEMENT) --- */}
        {(() => {
          const visibleSocials = (data.socials || []).filter(s => s.isVisible && s.url);
          const isCustom = data.templateId === 'custom';
          const hasCustomPos = Boolean(data.businessCardCustomLayout?.['socials'] || (isCustom && data.customLayout?.['socials']));
          if (visibleSocials.length === 0 || (!isCustom && !hasCustomPos)) return null;

          const pos = getElementPos('socials', 9);
          const isSelected = isFocused && selectedElement === 'socials';

          return (
            <div
              key="recto-socials"
              style={{
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, 'socials', pos)}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement('socials');
                }
              }}
              className={`absolute z-10 p-1 rounded transition-all inline-flex items-center gap-1.5 select-none ${
                isSelected
                  ? 'ring-2 ring-blue-500 bg-blue-50/40 shadow-sm'
                  : isFocused
                    ? 'hover:ring-1 hover:ring-blue-300'
                    : ''
              }`}
            >
              {isSelected && (
                <div
                  onMouseDown={(e) => handleStartDrag(e, 'socials', pos)}
                  className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30 whitespace-nowrap"
                  title="Cliquer-glisser pour déplacer les réseaux sociaux"
                >
                  <Move size={9} strokeWidth={2.5} />
                  <span>Réseaux</span>
                </div>
              )}
              {visibleSocials.map((s) => {
                let iconUrl = s.icon;
                if (!iconUrl && s.network === 'website') iconUrl = 'website-svg';
                if (!iconUrl && s.network === 'linkedin') iconUrl = 'linkedin-svg';

                let innerIcon = <img src={iconUrl || ''} width="14" height="14" alt={s.network} crossOrigin="anonymous" style={{ display: 'block', border: 0 }} />;
                if (iconUrl === 'website-svg') {
                  innerIcon = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={data.primaryColor} strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"/></svg>;
                } else if (iconUrl === 'linkedin-svg') {
                  innerIcon = <svg width="14" height="14" viewBox="0 0 24 24" fill={data.primaryColor}><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>;
                }
                return (
                  <span key={s.id} className="block pointer-events-none">
                    {innerIcon}
                  </span>
                );
              })}
            </div>
          );
        })()}

      </div>
    );
  };

  // Helper renderer for Verso content
  const renderVersoContent = (isFocused: boolean) => {
    return (
      <div 
        className="absolute inset-0 w-[400px] h-[260px] overflow-hidden" 
        style={{ fontFamily: data.fontFamily }}
        onClick={(e) => {
          if (e.target === e.currentTarget && isFocused) {
            setSelectedElement(null);
          }
        }}
      >
        {renderGuidesAndGrid()}
        
        {hasBackLogos ? (
          /* Verso Logos */
          (() => {
            const count = selectedBackLogos.length;
            const isGroupSelected = isFocused && selectedElement === 'verso-logo';
            const posX = Math.round(200 + (data.businessCardBackLogoOffsetX || 0));
            const posY = Math.round(130 + (data.businessCardBackLogoOffsetY || 0));
            const defaultScale = count === 1 ? 165 : 100;
            const globalScale = data.businessCardBackLogoScale ?? defaultScale;
            const effectiveLayout = getEffectiveLogoLayout(data.businessCardBackLogoLayout, count);

            const renderLogoItem = (logo: any, idx: number, isFreeMode: boolean = false) => {
              const logoElId = `verso-logo-${logo.id}`;
              const isThisLogoSelected = isFocused && (
                selectedElement === logoElId || 
                (count === 1 && (selectedElement === 'verso-logo' || selectedElement === logoElId))
              );
              const thisLogoScale = (data.businessCardBackLogoScales?.[logo.id] ?? globalScale);
              const scaleFactor = thisLogoScale / 100;
              const { maxW, maxH } = getLogoDimensions(effectiveLayout, count, idx, scaleFactor);

              let itemStyle: React.CSSProperties = {
                cursor: isFocused ? (isFreeMode ? 'grab' : 'pointer') : 'default'
              };
              let onMouseDownHandler: ((e: React.MouseEvent) => void) | undefined = undefined;

              if (isFreeMode) {
                const freeOffset = data.businessCardBackLogoOffsets?.[logo.id] ?? getDefaultFreePosition(idx, count);
                const absX = Math.round(posX + freeOffset.x);
                const absY = Math.round(posY + freeOffset.y);
                itemStyle = {
                  position: 'absolute',
                  left: `${absX}px`,
                  top: `${absY}px`,
                  transform: 'translate(-50%, -50%)',
                  cursor: isFocused ? 'grab' : 'pointer'
                };
                onMouseDownHandler = (e) => handleStartDrag(e, logoElId, freeOffset);
              }

              return (
                <div
                  key={logo.id}
                  style={itemStyle}
                  onMouseDown={onMouseDownHandler}
                  onClick={(e) => {
                    if (isFocused) {
                      e.stopPropagation();
                      setSelectedElement(logoElId);
                    }
                  }}
                  className={`relative p-1 rounded-lg transition-all flex items-center justify-center ${
                    isThisLogoSelected 
                      ? 'ring-2 ring-blue-500 bg-white/20 shadow-sm z-20' 
                      : isFocused 
                        ? 'hover:ring-1 hover:ring-white/70 cursor-pointer z-10' 
                        : ''
                  }`}
                >
                  {isThisLogoSelected && count > 1 && (
                    <div className="absolute -top-4.5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[8px] font-bold px-1.5 py-0.2 rounded pointer-events-none whitespace-nowrap shadow-xs z-30">
                      <span>Logo {idx + 1}</span>
                    </div>
                  )}

                  <img 
                    src={getBusinessCardLogoUrl(logo) || logo.url} 
                    alt={logo.name || `Logo ${idx + 1}`} 
                    draggable={false}
                    crossOrigin="anonymous"
                    style={{ 
                      maxWidth: `${maxW}px`, 
                      maxHeight: `${maxH}px`, 
                      width: 'auto', 
                      height: 'auto', 
                      objectFit: 'contain'
                    }} 
                    className="pointer-events-none drop-shadow-xs"
                  />

                  {/* Corner resize handle for individual logo */}
                  {isThisLogoSelected && (
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        handleStartResizeCorner(
                          e,
                          logoElId,
                          'verso-logo-item',
                          0,
                          0,
                          0,
                          thisLogoScale
                        );
                      }}
                      className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform flex items-center justify-center"
                      title={`Redimensionner le logo (${thisLogoScale}%)`}
                    >
                      <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                    </div>
                  )}
                </div>
              );
            };

            // Free layout: logos positioned individually
            if (effectiveLayout === 'free') {
              return (
                <>
                  {selectedBackLogos.map((logo: any, idx: number) => renderLogoItem(logo, idx, true))}
                </>
              );
            }

            return (
              <div 
                style={{ 
                  left: `${posX}px`, 
                  top: `${posY}px`, 
                  transform: 'translate(-50%, -50%)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: isFocused ? 'pointer' : 'default'
                }}
                onMouseDown={(e) => handleStartDrag(e, 'verso-logo', { 
                  x: data.businessCardBackLogoOffsetX || 0, 
                  y: data.businessCardBackLogoOffsetY || 0 
                })}
                onClick={(e) => {
                  if (isFocused) {
                    e.stopPropagation();
                    if (count === 1) {
                      setSelectedElement(`verso-logo-${selectedBackLogos[0].id}`);
                    } else {
                      setSelectedElement('verso-logo');
                    }
                  }
                }}
                className={`absolute z-10 transition-shadow rounded-xl p-1.5 select-none ${
                  isGroupSelected 
                    ? 'ring-2 ring-white/90 bg-white/10 shadow-sm' 
                    : isFocused 
                      ? 'hover:ring-1 hover:ring-white/50 cursor-pointer' 
                      : ''
                }`}
              >
                {isGroupSelected && count > 1 && (
                  <div className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t select-none pointer-events-none whitespace-nowrap shadow-xs">
                    <ImageIcon size={9} strokeWidth={2.5} />
                    <span>Groupe ({count} logos)</span>
                  </div>
                )}

                {/* Layout Container */}
                {(() => {
                  if (effectiveLayout === 'column') {
                    return (
                      <div 
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: count > 2 ? '8px' : '12px',
                          flexDirection: 'column',
                          flexWrap: 'nowrap'
                        }}
                        className="relative"
                      >
                        {selectedBackLogos.map((logo: any, idx: number) => renderLogoItem(logo, idx))}
                      </div>
                    );
                  }

                  if (effectiveLayout === 'grid') {
                    return (
                      <div 
                        style={{
                          display: 'grid',
                          gridTemplateColumns: count <= 4 ? 'repeat(2, auto)' : 'repeat(3, auto)',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: count > 2 ? '10px 16px' : '12px 16px'
                        }}
                        className="relative"
                      >
                        {selectedBackLogos.map((logo: any, idx: number) => renderLogoItem(logo, idx))}
                      </div>
                    );
                  }

                  if (effectiveLayout === 'hero-top' && count > 1) {
                    return (
                      <div 
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '10px'
                        }}
                        className="relative"
                      >
                        {renderLogoItem(selectedBackLogos[0], 0)}
                        <div 
                          style={{
                            display: 'flex',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            flexWrap: 'nowrap'
                          }}
                        >
                          {selectedBackLogos.slice(1).map((logo: any, subIdx: number) => renderLogoItem(logo, subIdx + 1))}
                        </div>
                      </div>
                    );
                  }

                  if (effectiveLayout === 'hero-left' && count > 1) {
                    return (
                      <div 
                        style={{
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '16px'
                        }}
                        className="relative"
                      >
                        {renderLogoItem(selectedBackLogos[0], 0)}
                        <div 
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            flexWrap: 'nowrap'
                          }}
                        >
                          {selectedBackLogos.slice(1).map((logo: any, subIdx: number) => renderLogoItem(logo, subIdx + 1))}
                        </div>
                      </div>
                    );
                  }

                  // Default 'row'
                  return (
                    <div 
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: count > 3 ? '8px' : '14px',
                        flexDirection: 'row',
                        flexWrap: 'nowrap'
                      }}
                      className="relative"
                    >
                      {selectedBackLogos.map((logo: any, idx: number) => renderLogoItem(logo, idx))}
                    </div>
                  );
                })()}

                {/* Overall group corner resize handle if count > 1 and group is selected */}
                {isGroupSelected && count > 1 && (
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      const currentScalesMap: Record<string, number> = {};
                      selectedBackLogos.forEach((l: any) => {
                        currentScalesMap[l.id] = data.businessCardBackLogoScales?.[l.id] ?? globalScale;
                      });
                      handleStartResizeCorner(
                        e,
                        'verso-logo',
                        'verso-logo',
                        0,
                        0,
                        0,
                        globalScale,
                        currentScalesMap
                      );
                    }}
                    className="absolute -bottom-1.5 -right-1.5 w-4 h-4 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform flex items-center justify-center"
                    title={`Redimensionner tous les logos ensemble (${globalScale}%)`}
                  >
                    <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          /* Verso Brand Text */
          (() => {
            const pos = getElementPos('verso-text', 0);
            const isSelected = isFocused && selectedElement === 'verso-text';
            const currentFontSize = pos.fontSize ?? data.businessCardVersoTextFontSize ?? 30;
            const currentLineHeight = pos.lineHeight ?? data.businessCardVersoTextLineHeight ?? 1.2;
            const currentWidth = pos.width || 360;

            return (
              <div 
                style={{ 
                  left: `${pos.x}px`, 
                  top: `${pos.y}px`,
                  width: `${currentWidth}px`,
                  cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'pointer'
                }}
                onMouseDown={(e) => handleStartDrag(e, 'verso-text', pos)}
                onClick={(e) => {
                  if (isFocused) {
                    e.stopPropagation();
                    setSelectedElement('verso-text');
                  }
                }}
                className={`absolute z-10 text-center px-4 py-2 rounded-xl transition-all ${
                  isSelected 
                    ? 'ring-2 ring-white/90 bg-white/10' 
                    : isFocused 
                      ? 'hover:ring-1 hover:ring-white/50' 
                      : ''
                }`}
              >
                {isSelected && (
                  <>
                    <div 
                      onMouseDown={(e) => handleStartDrag(e, 'verso-text', pos)}
                      className="absolute -top-5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-2 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                      title="Cliquer-glisser pour déplacer le texte"
                    >
                      <Move size={9} strokeWidth={2.5} />
                      <span>Texte Verso</span>
                    </div>

                    <div
                      onMouseDown={(e) => handleStartResizeWidth(e, 'verso-text', currentWidth, pos)}
                      className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-white hover:bg-slate-200 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                      title="Ajuster la largeur de la zone"
                    >
                      <div className="w-0.5 h-2.5 bg-slate-900 rounded-full" />
                    </div>

                    <div
                      onMouseDown={(e) => handleStartResizeCorner(e, 'verso-text', 'verso-text', currentWidth, 60, currentFontSize)}
                      className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                      title="Agrandir / réduire la taille du texte"
                    />
                  </>
                )}

                {isFocused ? (
                  <AutoExpandingTextarea
                    value={data.businessCardVersoText ?? (data.blocks.find((b: any) => b.label === 'Entreprise' || b.id === 'b3')?.value || 'LOGO')}
                    width={currentWidth}
                    onChange={(e) => handleUpdateData({ businessCardVersoText: e.target.value }, true)}
                    onFocus={() => setSelectedElement('verso-text')}
                    placeholder="Nom de marque..."
                    style={{ 
                      fontFamily: data.fontFamily, 
                      color: data.businessCardVersoTextColor || '#FFFFFF',
                      fontSize: `${currentFontSize}px`,
                      lineHeight: currentLineHeight
                    }}
                    className="font-bold tracking-widest text-center bg-transparent outline-none w-full break-words whitespace-pre-wrap block p-0 m-0"
                  />
                ) : (
                  <div 
                    className="font-bold tracking-widest break-words whitespace-pre-wrap" 
                    style={{ 
                      fontFamily: data.fontFamily, 
                      color: data.businessCardVersoTextColor || '#FFFFFF',
                      fontSize: `${currentFontSize}px`,
                      lineHeight: currentLineHeight
                    }}
                  >
                    {data.businessCardVersoText || data.blocks.find((b: any) => b.label === 'Entreprise' || b.id === 'b3')?.value || 'LOGO'}
                  </div>
                )}
              </div>
            );
          })()
        )}

        {/* --- CUSTOM ADDED IMAGES (VERSO) --- */}
        {versoCustomImages.map((img) => {
          const isSelected = isFocused && selectedElement === img.id;
          const imgWidth = img.width || 80;
          const imgHeight = img.height || img.width || 80;
          const borderRadius = img.borderRadius ?? 6;

          return (
            <div
              key={img.id}
              style={{
                left: `${img.x}px`,
                top: `${img.y}px`,
                width: `${imgWidth}px`,
                height: `${imgHeight}px`,
                borderRadius: `${borderRadius}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, img.id, { x: img.x, y: img.y })}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement(img.id);
                }
              }}
              className={`absolute z-15 select-none transition-shadow ${
                isSelected 
                  ? 'ring-2 ring-white shadow-md' 
                  : isFocused 
                    ? 'hover:ring-1 hover:ring-white/60' 
                    : ''
              }`}
            >
              <img 
                src={img.url} 
                alt="" 
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  borderRadius: `${borderRadius}px`
                }}
                className="pointer-events-none block"
              />

              {isSelected && (
                <>
                  <div className="absolute -top-4.5 left-0 bg-blue-600 text-white text-[9px] font-semibold px-1 py-0.5 rounded-t select-none pointer-events-none">
                    {imgWidth} × {imgHeight}px
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, img.id, 'card-image', imgWidth, imgHeight, 0)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform flex items-center justify-center"
                    title="Agrandir / réduire l'image"
                  >
                    <div className="w-1 h-1 bg-blue-600 rounded-full" />
                  </div>
                </>
              )}
            </div>
          );
        })}

        {/* --- CUSTOM ADDED TEXTS (VERSO) --- */}
        {(data.businessCardTexts || []).filter(t => t.side === 'verso' && t.isBusinessCardVisible !== false).map((txt) => {
          const isSelected = isFocused && selectedElement === txt.id;
          const currentWidth = txt.width || 200;
          const currentFontSize = txt.fontSize || 14;
          const currentLineHeight = txt.lineHeight || 1.2;
          const color = txt.color || (data.businessCardVersoTextColor || '#FFFFFF');

          return (
            <div
              key={txt.id}
              style={{
                left: `${txt.x}px`,
                top: `${txt.y}px`,
                width: `${currentWidth}px`,
                cursor: isFocused ? (isFreeLayout ? 'grab' : 'pointer') : 'default'
              }}
              onMouseDown={(e) => handleStartDrag(e, txt.id, { x: txt.x, y: txt.y })}
              onClick={(e) => {
                if (isFocused) {
                  e.stopPropagation();
                  setSelectedElement(txt.id);
                }
              }}
              className={`absolute z-15 p-0.5 rounded transition-all ${
                isSelected
                  ? 'ring-2 ring-white/90 bg-white/10 shadow-sm'
                  : isFocused
                    ? 'hover:ring-1 hover:ring-white/50'
                    : ''
              }`}
            >
              {isSelected && (
                <>
                  <div
                    onMouseDown={(e) => handleStartDrag(e, txt.id, { x: txt.x, y: txt.y })}
                    className="absolute -top-5 left-0 flex items-center gap-1 bg-blue-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-t cursor-grab active:cursor-grabbing shadow-xs select-none z-30"
                    title="Cliquer-glisser pour déplacer ce texte"
                  >
                    <Move size={9} strokeWidth={2.5} />
                    <span>Texte</span>
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeWidth(e, txt.id, currentWidth, { x: txt.x, y: txt.y })}
                    className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2 h-5 bg-white hover:bg-slate-200 rounded-full cursor-ew-resize shadow-xs z-30 flex items-center justify-center"
                    title="Ajuster la largeur"
                  >
                    <div className="w-0.5 h-2.5 bg-slate-900 rounded-full" />
                  </div>

                  <div
                    onMouseDown={(e) => handleStartResizeCorner(e, txt.id, 'custom-text', currentWidth, 0, currentFontSize)}
                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border-2 border-blue-600 hover:scale-125 rounded-full cursor-nwse-resize shadow-md z-30 transition-transform"
                    title="Agrandir / réduire la taille du texte"
                  />
                </>
              )}

              {isFocused ? (
                <AutoExpandingTextarea
                  value={txt.text || ''}
                  width={currentWidth}
                  onChange={(e) => handleUpdateCardText(txt.id, { text: e.target.value }, true)}
                  onFocus={() => setSelectedElement(txt.id)}
                  placeholder="Votre texte au verso..."
                  style={{
                    color,
                    fontWeight: txt.isBold ? 'bold' : 'normal',
                    fontStyle: txt.isItalic ? 'italic' : 'normal',
                    textTransform: txt.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="w-full bg-transparent outline-none tracking-tight break-words whitespace-pre-wrap block p-0 m-0"
                />
              ) : (
                <div
                  style={{
                    color,
                    fontWeight: txt.isBold ? 'bold' : 'normal',
                    fontStyle: txt.isItalic ? 'italic' : 'normal',
                    textTransform: txt.isUppercase ? 'uppercase' : 'none',
                    fontSize: `${currentFontSize}px`,
                    lineHeight: currentLineHeight,
                    fontFamily: data.fontFamily
                  }}
                  className="tracking-tight break-words whitespace-pre-wrap"
                >
                  {txt.text || 'Texte'}
                </div>
              )}
            </div>
          );
        })}

      </div>
    );
  };

  return (
    <div className={`w-full min-h-full h-full flex-1 flex flex-col items-center justify-center relative ${hideRecto ? 'h-auto p-0 pb-16' : ''}`}>
      
      {/* Backdrop overlay strictly inside preview area when focused */}
      {focusedSide && (
        <div 
          className="absolute inset-0 bg-slate-900/15 backdrop-blur-[2px] z-20 transition-opacity duration-300 animate-fadeIn cursor-pointer"
          onClick={handleExitFocus}
        />
      )}

      {/* Main Workspace: Centered when focused and Systematically Centered when in Normal View */}
      <div 
        ref={cardContainerRef}
        onClick={(e) => {
          if (e.target === e.currentTarget && selectedElement) {
            setSelectedElement(null);
          }
        }}
        className={`w-full flex-1 flex flex-col items-center justify-center transition-all ${
          focusedSide 
            ? 'py-6 min-h-[calc(100vh-140px)] relative z-30' 
            : 'my-auto min-h-full h-full perspective-1000'
        }`}
      >
        {/* Floating toolbar */}
        {focusedSide && (
          <div className="mb-6 sm:mb-8 z-40 animate-fadeIn pointer-events-auto flex flex-col items-center justify-center w-full">
            <BusinessCardToolbar
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              focusedSide={focusedSide}
              onSelectSide={handleSelectSide}
              onExitFocus={handleExitFocus}
              selectedElement={selectedElement}
              onSelectElement={setSelectedElement}
              data={data}
              onUpdateBlock={handleUpdateBlock}
              onUpdateData={handleUpdateData}
              onUpdateAvatar={handleUpdateAvatar}
              onAddCardImage={handleAddCardImage}
              onUpdateCardImage={handleUpdateCardImage}
              onDeleteCardImage={handleDeleteCardImage}
              onResetLayout={() => setShowResetConfirmModal(true)}
              isFreeLayout={isFreeLayout}
              onToggleFreeLayout={() => setIsFreeLayout(!isFreeLayout)}
              availableLogos={availableLogos}
              hideRecto={hideRecto}
              onAlignElement={handleAlignElement}
              onAddCardText={handleAddCardText}
              onUpdateCardText={handleUpdateCardText}
              onDeleteCardText={handleDeleteCardText}
            />
          </div>
        )}

        {/* ======================================================== */}
        {/* CARD CONTAINER: FLIP 3D ANIMATION IN FOCUS MODE          */}
        {/* ======================================================== */}
        {focusedSide ? (
          /* Focused 3D Card with seamless Recto/Verso flip rotation */
          <div className="relative z-30 flex flex-col items-center origin-top scale-[1.15] sm:scale-[1.25] animate-fadeIn">
            <div 
              style={{ perspective: 1400 }} 
              className="relative w-[400px] h-[260px]"
            >
              <motion.div
                className="relative w-full h-full"
                style={{ transformStyle: 'preserve-3d' }}
                animate={{ 
                  rotateY: isVersoFocused ? 180 : 0,
                  scale: [1, 1.05, 1],
                  rotateZ: isVersoFocused ? [-0.5, 0] : [0.5, 0]
                }}
                transition={{ 
                  duration: 0.7, 
                  ease: [0.34, 1.25, 0.64, 1] 
                }}
              >
                {/* FRONT / RECTO (0 deg) */}
                <div
                  className="absolute inset-0 w-[400px] h-[260px] rounded-xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] ring-2 ring-blue-500/80 cursor-default select-none border border-black/10"
                  style={{
                    backgroundColor: data.businessCardRectoColor || '#FFFFFF',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg)',
                    pointerEvents: isRectoFocused ? 'auto' : 'none'
                  }}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setSelectedElement(null);
                    }
                  }}
                >
                  {renderRectoContent(true)}
                </div>

                {/* BACK / VERSO (180 deg) */}
                <div
                  className="absolute inset-0 w-[400px] h-[260px] rounded-xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] ring-2 ring-blue-500/80 cursor-default select-none border border-black/10"
                  style={{
                    backgroundColor: data.businessCardVersoColor || data.primaryColor,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    pointerEvents: isVersoFocused ? 'auto' : 'none'
                  }}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setSelectedElement(null);
                    }
                  }}
                >
                  {renderVersoContent(true)}
                </div>
              </motion.div>
            </div>

            {/* Reset button: positioned UNDER the card in focus mode */}
            <div className="mt-8 flex justify-center z-40">
              <button
                type="button"
                onClick={() => setShowResetConfirmModal(true)}
                className="group flex items-center gap-1.5 px-3.5 py-1.5 bg-white/95 hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200/90 hover:border-red-200 rounded-full text-xs font-medium shadow-xs hover:shadow transition-all active:scale-95 cursor-pointer backdrop-blur-xs"
                title="Réinitialiser toutes les modifications et la mise en page de la carte"
              >
                <RotateCcw size={12} className="text-slate-400 group-hover:text-red-500 transition-colors" />
                <span>Réinitialiser la carte</span>
              </button>
            </div>
          </div>
        ) : (
          /* Normal View (Dual Cards stacked vertically with Recto above Verso) - Systematic Center */
          <div className="w-full my-auto flex-1 flex flex-col items-center justify-center py-6 sm:py-8 gap-5 sm:gap-6">
            {/* RECTO (AU-DESSUS) */}
            {!hideRecto && (
              <div className="flex flex-col items-center gap-2.5 relative z-10">
                <h3 className="font-semibold text-xs uppercase tracking-widest text-slate-400">
                  Recto
                </h3>
                <TiltCard 
                  className="w-[400px] h-[260px] rounded-xl overflow-hidden cursor-pointer hover:shadow-xl select-none"
                  style={{ backgroundColor: data.businessCardRectoColor || '#FFFFFF' }}
                  onClick={() => {
                    setFocusedSide('recto');
                    setSelectedElement('b1');
                  }}
                >
                  {renderRectoContent(false)}
                </TiltCard>
              </div>
            )}

            {/* VERSO (EN-DESSOUS) */}
            <div className="flex flex-col items-center gap-2.5 relative z-10">
              <h3 className="font-semibold text-xs uppercase tracking-widest text-slate-400">
                Verso
              </h3>
              <TiltCard 
                className="w-[400px] h-[260px] rounded-xl overflow-hidden cursor-pointer hover:shadow-xl select-none relative"
                style={{ backgroundColor: data.businessCardVersoColor || data.primaryColor }}
                onClick={() => {
                  setFocusedSide('verso');
                  setSelectedElement(hasBackLogos ? 'verso-logo' : 'verso-text');
                }}
              >
                {renderVersoContent(false)}
              </TiltCard>
            </div>

            {/* Reset button: positioned UNDER the cards in normal view */}
            <div className="pt-1 flex justify-center z-10">
              <button
                type="button"
                onClick={() => setShowResetConfirmModal(true)}
                className="group flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200 hover:border-red-200 rounded-full text-xs font-medium shadow-xs hover:shadow transition-all active:scale-95 cursor-pointer"
                title="Réinitialiser la mise en page et les tailles des cartes"
              >
                <RotateCcw size={12} className="text-slate-400 group-hover:text-red-500 transition-colors" />
                <span>Réinitialiser la carte</span>
              </button>
            </div>
          </div>
        )}

      </div>

      {/* ======================================================== */}
      {/* WARNING POPUP / MODAL: CONFIRM RESET OF BUSINESS CARD    */}
      {/* ======================================================== */}
      {showResetConfirmModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowResetConfirmModal(false)}
        >
          <div 
            className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 flex flex-col gap-4 text-left animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle size={20} strokeWidth={2.2} />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-slate-900 leading-tight">
                  Réinitialiser la mise en page ?
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Toutes vos modifications de mise en page (tailles de police agrandies ou réduites, interlignage, retour à la ligne personnalisé, largeurs de blocs, déplacements libres, dimensions des photos et échelle du logo) vont être remises aux tailles et positions normales d'origine.
                </p>
                <div className="mt-2.5 p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/70 text-[11px] text-amber-800 flex items-center gap-2">
                  <span className="font-semibold">Note :</span> Le texte et vos coordonnées personnelles sont conservés.
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowResetConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmResetLayout}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Oui, réinitialiser</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
