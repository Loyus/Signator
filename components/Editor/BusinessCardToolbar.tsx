import React, { useRef, useState, useEffect, useMemo } from 'react';
import { 
  Undo2, 
  Redo2, 
  X, 
  Bold, 
  Italic, 
  Type, 
  Palette, 
  RotateCcw, 
  Minus, 
  Plus, 
  ImagePlus, 
  Move, 
  MoveVertical,
  MoveHorizontal,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Magnet,
  Grid,
  Check,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  MousePointerClick,
  Sparkles,
  ArrowLeftRight,
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  LayoutTemplate,
  Columns3
} from 'lucide-react';
import { SignatureData, SignatureBlock, SignatureImage, CompanyLogo, BusinessCardImage, BusinessCardText, BusinessCardBackLogoLayout } from '../../types';
import { LOGO_LAYOUT_OPTIONS, getEffectiveLogoLayout } from './versoLogoLayout';
import {
  CARD_WIDTH,
  CARD_HEIGHT,
  DEFAULT_AVATAR_SIZE,
  DEFAULT_AVATAR_X,
  DEFAULT_AVATAR_Y,
  DEFAULT_NAME_FONT_SIZE,
  DEFAULT_NAME_LINE_HEIGHT,
  DEFAULT_ROLE_FONT_SIZE,
  DEFAULT_ROLE_LINE_HEIGHT,
  DEFAULT_CONTACT_FONT_SIZE,
  DEFAULT_CONTACT_LINE_HEIGHT,
} from './businessCardLayout';

interface BusinessCardToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  focusedSide: 'recto' | 'verso';
  onSelectSide: (side: 'recto' | 'verso') => void;
  onExitFocus: () => void;
  selectedElement: string | null;
  onSelectElement: (el: string | null) => void;
  data: SignatureData;
  onUpdateBlock: (blockId: string, patch: Partial<SignatureBlock>, debounce?: boolean) => void;
  onUpdateData: (patch: Partial<SignatureData>, debounce?: boolean) => void;
  onUpdateAvatar: (patch: Partial<SignatureImage>, debounce?: boolean) => void;
  onAddCardImage: (image: BusinessCardImage) => void;
  onUpdateCardImage: (id: string, patch: Partial<BusinessCardImage>) => void;
  onDeleteCardImage: (id: string) => void;
  onAddCardText?: (side: 'recto' | 'verso') => void;
  onUpdateCardText?: (id: string, patch: Partial<BusinessCardText>, debounce?: boolean) => void;
  onDeleteCardText?: (id: string) => void;
  onResetLayout: () => void;
  isFreeLayout: boolean;
  onToggleFreeLayout: () => void;
  availableLogos: CompanyLogo[];
  hideRecto?: boolean;
  onAlignElement?: (alignment: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom') => void;
}

export const BusinessCardToolbar: React.FC<BusinessCardToolbarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  focusedSide,
  onSelectSide,
  onExitFocus,
  selectedElement,
  onSelectElement,
  data,
  onUpdateBlock,
  onUpdateData,
  onUpdateAvatar,
  onAddCardImage,
  onUpdateCardImage,
  onDeleteCardImage,
  onAddCardText,
  onUpdateCardText,
  onDeleteCardText,
  onResetLayout,
  isFreeLayout,
  onToggleFreeLayout,
  availableLogos,
  hideRecto,
  onAlignElement,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoUploadInputRef = useRef<HTMLInputElement>(null);
  const logoDropdownRef = useRef<HTMLDivElement>(null);
  const [isLogoDropdownOpen, setIsLogoDropdownOpen] = useState(false);
  const isRecto = focusedSide === 'recto';

  // Find active block or custom text if selected
  const activeBlock = data.blocks.find(b => b.id === selectedElement);
  const activeCardText = (data.businessCardTexts || []).find(t => t.id === selectedElement);
  const isCustomText = Boolean(activeCardText);
  const isName = selectedElement === 'b1';
  const isRole = selectedElement === 'b2';
  const isVersoText = selectedElement === 'verso-text';
  const isVersoLogo = selectedElement === 'verso-logo';
  const isAvatar = selectedElement === 'avatar';
  const activeCustomImage = (data.businessCardImages || []).find(img => img.id === selectedElement);
  const isTextBlock = isName || isRole || isVersoText || Boolean(activeBlock) || isCustomText;

  // Background color depending on face
  const currentBgColor = isRecto 
    ? (data.businessCardRectoColor || '#FFFFFF')
    : (data.businessCardVersoColor || data.primaryColor);

  // Active text block font size, line-height & style
  let currentFontSize = 14;
  let currentLineHeight = 1.2;
  let isBold = false;
  let isItalic = false;
  let isUppercase = false;
  let textColor = data.primaryColor;

  const activePos = selectedElement && data.businessCardCustomLayout ? data.businessCardCustomLayout[selectedElement] : undefined;

  if (isCustomText && activeCardText) {
    currentFontSize = activeCardText.fontSize ?? 14;
    currentLineHeight = activeCardText.lineHeight ?? 1.2;
    isBold = Boolean(activeCardText.isBold);
    isItalic = Boolean(activeCardText.isItalic);
    isUppercase = Boolean(activeCardText.isUppercase);
    textColor = activeCardText.color || (isRecto ? data.primaryColor : (data.businessCardVersoTextColor || '#FFFFFF'));
  } else if (isName) {
    const b = data.blocks.find(b => b.id === 'b1' || b.label === 'Nom Complet');
    currentFontSize = activePos?.fontSize ?? b?.businessCardFontSize ?? b?.fontSize ?? DEFAULT_NAME_FONT_SIZE;
    currentLineHeight = activePos?.lineHeight ?? b?.businessCardLineHeight ?? DEFAULT_NAME_LINE_HEIGHT;
    isBold = activePos?.isBold !== undefined ? activePos.isBold : (b?.isBold ?? true);
    isItalic = activePos?.isItalic !== undefined ? activePos.isItalic : (b?.isItalic ?? false);
    isUppercase = activePos?.isUppercase !== undefined ? activePos.isUppercase : (b?.isUppercase ?? false);
    textColor = activePos?.color || (b?.color === 'secondary' ? data.secondaryColor : (b?.color === 'primary' ? data.primaryColor : (b?.color || data.primaryColor)));
  } else if (isRole) {
    const b = data.blocks.find(b => b.id === 'b2' || b.label === 'Poste');
    currentFontSize = activePos?.fontSize ?? b?.businessCardFontSize ?? b?.fontSize ?? DEFAULT_ROLE_FONT_SIZE;
    currentLineHeight = activePos?.lineHeight ?? b?.businessCardLineHeight ?? DEFAULT_ROLE_LINE_HEIGHT;
    isBold = activePos?.isBold !== undefined ? activePos.isBold : (b?.isBold ?? false);
    isItalic = activePos?.isItalic !== undefined ? activePos.isItalic : (b?.isItalic ?? false);
    isUppercase = activePos?.isUppercase !== undefined ? activePos.isUppercase : (b?.isUppercase ?? false);
    textColor = activePos?.color || (b?.color === 'secondary' ? data.secondaryColor : (b?.color === 'primary' ? data.primaryColor : (b?.color || data.primaryColor)));
  } else if (isVersoText) {
    currentFontSize = activePos?.fontSize ?? data.businessCardVersoTextFontSize ?? 30;
    currentLineHeight = activePos?.lineHeight ?? data.businessCardVersoTextLineHeight ?? 1.2;
    textColor = data.businessCardVersoTextColor || '#FFFFFF';
  } else if (activeBlock) {
    currentFontSize = activePos?.fontSize ?? activeBlock.businessCardFontSize ?? activeBlock.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
    currentLineHeight = activePos?.lineHeight ?? activeBlock.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
    isBold = activePos?.isBold !== undefined ? activePos.isBold : (activeBlock.isBold ?? false);
    isItalic = activePos?.isItalic !== undefined ? activePos.isItalic : (activeBlock.isItalic ?? false);
    isUppercase = activePos?.isUppercase !== undefined ? activePos.isUppercase : (activeBlock.isUppercase ?? false);
    textColor = activePos?.color || (activeBlock.color === 'secondary' ? data.secondaryColor : (activeBlock.color === 'primary' ? data.primaryColor : (activeBlock.color || '#475569')));
  }

  // Update text size (strictly isolated to business card)
  const handleSizeChange = (delta: number) => {
    let nextSize = currentFontSize + delta;
    if (isCustomText && activeCardText && onUpdateCardText) {
      nextSize = Math.max(8, Math.min(60, nextSize));
      onUpdateCardText(activeCardText.id, { fontSize: nextSize });
      return;
    }
    if (isName) {
      nextSize = Math.max(10, Math.min(52, nextSize));
      onUpdateBlock('b1', { businessCardFontSize: nextSize });
      if (data.businessCardCustomLayout?.['b1']) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            b1: { ...data.businessCardCustomLayout['b1'], fontSize: nextSize }
          }
        });
      }
    } else if (isRole) {
      nextSize = Math.max(9, Math.min(36, nextSize));
      onUpdateBlock('b2', { businessCardFontSize: nextSize });
      if (data.businessCardCustomLayout?.['b2']) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            b2: { ...data.businessCardCustomLayout['b2'], fontSize: nextSize }
          }
        });
      }
    } else if (isVersoText) {
      nextSize = Math.max(12, Math.min(56, nextSize));
      onUpdateData({ 
        businessCardVersoTextFontSize: nextSize,
        ...(data.businessCardCustomLayout?.['verso-text'] ? {
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            'verso-text': { ...data.businessCardCustomLayout['verso-text'], fontSize: nextSize }
          }
        } : {})
      });
    } else if (activeBlock) {
      nextSize = Math.max(8, Math.min(32, nextSize));
      onUpdateBlock(activeBlock.id, { businessCardFontSize: nextSize });
      if (data.businessCardCustomLayout?.[activeBlock.id]) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            [activeBlock.id]: { ...data.businessCardCustomLayout[activeBlock.id], fontSize: nextSize }
          }
        });
      }
    }
  };

  // Update line height / interlignage (strictly isolated to business card)
  const handleLineHeightChange = (delta: number) => {
    const nextLH = Math.round(Math.max(0.7, Math.min(2.5, currentLineHeight + delta)) * 10) / 10;
    if (isCustomText && activeCardText && onUpdateCardText) {
      onUpdateCardText(activeCardText.id, { lineHeight: nextLH });
      return;
    }
    if (isName) {
      onUpdateBlock('b1', { businessCardLineHeight: nextLH });
      if (data.businessCardCustomLayout?.['b1']) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            b1: { ...data.businessCardCustomLayout['b1'], lineHeight: nextLH }
          }
        });
      }
    } else if (isRole) {
      onUpdateBlock('b2', { businessCardLineHeight: nextLH });
      if (data.businessCardCustomLayout?.['b2']) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            b2: { ...data.businessCardCustomLayout['b2'], lineHeight: nextLH }
          }
        });
      }
    } else if (isVersoText) {
      onUpdateData({ 
        businessCardVersoTextLineHeight: nextLH,
        ...(data.businessCardCustomLayout?.['verso-text'] ? {
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            'verso-text': { ...data.businessCardCustomLayout['verso-text'], lineHeight: nextLH }
          }
        } : {})
      });
    } else if (activeBlock) {
      onUpdateBlock(activeBlock.id, { businessCardLineHeight: nextLH });
      if (data.businessCardCustomLayout?.[activeBlock.id]) {
        onUpdateData({
          businessCardCustomLayout: {
            ...data.businessCardCustomLayout,
            [activeBlock.id]: { ...data.businessCardCustomLayout[activeBlock.id], lineHeight: nextLH }
          }
        });
      }
    }
  };

  // Toggle format (bold, italic, uppercase)
  const handleToggleFormat = (type: 'isBold' | 'isItalic' | 'isUppercase') => {
    if (isCustomText && activeCardText && onUpdateCardText) {
      onUpdateCardText(activeCardText.id, { [type]: !activeCardText[type] });
      return;
    }
    if (isName) {
      const b = data.blocks.find(b => b.id === 'b1' || b.label === 'Nom Complet');
      onUpdateBlock('b1', { [type]: !b?.[type] });
    } else if (isRole) {
      const b = data.blocks.find(b => b.id === 'b2' || b.label === 'Poste');
      onUpdateBlock('b2', { [type]: !b?.[type] });
    } else if (activeBlock) {
      onUpdateBlock(activeBlock.id, { [type]: !activeBlock[type] });
    }
  };

  // Change text color
  const handleTextColorChange = (newColor: string) => {
    if (isCustomText && activeCardText && onUpdateCardText) {
      onUpdateCardText(activeCardText.id, { color: newColor });
      return;
    }
    if (isName) {
      onUpdateBlock('b1', { color: newColor });
    } else if (isRole) {
      onUpdateBlock('b2', { color: newColor });
    } else if (isVersoText) {
      onUpdateData({ businessCardVersoTextColor: newColor });
    } else if (activeBlock) {
      onUpdateBlock(activeBlock.id, { color: newColor });
    }
  };

  // Avatar sizing (isolated to business card layout)
  const avatar = data.images.find(img => img.placement === 'avatar');
  const avatarPos = data.businessCardCustomLayout?.['avatar'];
  const avatarSize = Math.round(avatarPos?.width || DEFAULT_AVATAR_SIZE);

  const handleAvatarSizeChange = (delta: number) => {
    const nextSize = Math.max(48, Math.min(170, avatarSize + delta));
    const currentX = avatarPos?.x ?? DEFAULT_AVATAR_X;
    const currentY = avatarPos?.y ?? DEFAULT_AVATAR_Y;
    const nextX = Math.max(12, Math.min(CARD_WIDTH - nextSize - 12, currentX - Math.round((nextSize - avatarSize) / 2)));
    const nextY = Math.max(12, Math.min(CARD_HEIGHT - nextSize - 12, currentY));
    onUpdateData({
      businessCardCustomLayout: {
        ...(data.businessCardCustomLayout || {}),
        avatar: {
          ...(avatarPos || {}),
          x: nextX,
          y: nextY,
          width: nextSize,
          height: nextSize,
        },
      },
    });
  };

  // Selected back logos (from multi-selection array or fallback)
  const selectedLogoIds = useMemo(() => {
    if (data.businessCardBackLogo === 'none') return [];
    if (Array.isArray(data.businessCardBackLogos)) {
      return data.businessCardBackLogos;
    }
    if (data.businessCardBackLogo) {
      return [data.businessCardBackLogo];
    }
    if (availableLogos.length > 0) {
      return [availableLogos[0].id];
    }
    return [];
  }, [data.businessCardBackLogo, data.businessCardBackLogos, availableLogos]);

  const defaultScale = selectedLogoIds.length === 1 ? 165 : 100;
  const logoScale = data.businessCardBackLogoScale ?? defaultScale;
  const isTextMode = selectedLogoIds.length === 0;

  const isSingleLogo = selectedLogoIds.length === 1;
  const activeSelectedLogoId = selectedElement?.startsWith('verso-logo-')
    ? selectedElement.replace('verso-logo-', '')
    : (isSingleLogo ? selectedLogoIds[0] : null);

  const isGroupActive = !activeSelectedLogoId || selectedElement === 'verso-logo';

  const activeLogoScale = !isGroupActive && activeSelectedLogoId
    ? (data.businessCardBackLogoScales?.[activeSelectedLogoId] ?? logoScale)
    : logoScale;

  const hasMixedScales = selectedLogoIds.length > 1 && selectedLogoIds.some(
    id => (data.businessCardBackLogoScales?.[id] ?? logoScale) !== logoScale
  );

  const handleLogoScaleChange = (delta: number) => {
    if (activeSelectedLogoId && selectedElement !== 'verso-logo') {
      const nextScale = Math.round(Math.max(20, Math.min(400, activeLogoScale + delta)));
      const updates: any = {
        businessCardBackLogoScales: {
          ...(data.businessCardBackLogoScales || {}),
          [activeSelectedLogoId]: nextScale
        }
      };
      if (isSingleLogo) {
        updates.businessCardBackLogoScale = nextScale;
      }
      onUpdateData(updates);
    } else {
      // Resize ALL logos in the group together
      const nextScale = Math.round(Math.max(20, Math.min(400, logoScale + delta)));
      const nextScales: Record<string, number> = {};
      selectedLogoIds.forEach(id => {
        const currentLogoScale = data.businessCardBackLogoScales?.[id] ?? logoScale;
        nextScales[id] = Math.round(Math.max(20, Math.min(400, currentLogoScale + delta)));
      });
      onUpdateData({
        businessCardBackLogoScale: nextScale,
        businessCardBackLogoScales: nextScales
      });
    }
  };

  // Layout Dropdown State & Helpers
  const [isLayoutDropdownOpen, setIsLayoutDropdownOpen] = useState(false);
  const layoutDropdownRef = useRef<HTMLDivElement | null>(null);

  const currentLayout = getEffectiveLogoLayout(data.businessCardBackLogoLayout, selectedLogoIds.length);

  const handleSelectLayout = (layout: BusinessCardBackLogoLayout) => {
    onUpdateData({ businessCardBackLogoLayout: layout });
    setIsLayoutDropdownOpen(false);
  };

  // Reorder selected logos
  const handleReorderLogo = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= selectedLogoIds.length) return;
    const nextList = [...selectedLogoIds];
    const [moved] = nextList.splice(fromIdx, 1);
    nextList.splice(toIdx, 0, moved);
    onUpdateData({ businessCardBackLogos: nextList });
  };

  // Quick swap for 2 logos
  const handleSwapLogos = () => {
    if (selectedLogoIds.length < 2) return;
    const nextList = [...selectedLogoIds];
    const tmp = nextList[0];
    nextList[0] = nextList[1];
    nextList[1] = tmp;
    onUpdateData({ businessCardBackLogos: nextList });
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (logoDropdownRef.current && !logoDropdownRef.current.contains(e.target as Node)) {
        setIsLogoDropdownOpen(false);
      }
      if (layoutDropdownRef.current && !layoutDropdownRef.current.contains(e.target as Node)) {
        setIsLayoutDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const renderLayoutIcon = (layout: BusinessCardBackLogoLayout, size = 12) => {
    switch (layout) {
      case 'row':
        return <MoveHorizontal size={size} />;
      case 'column':
        return <MoveVertical size={size} />;
      case 'grid':
        return <LayoutGrid size={size} />;
      case 'hero-top':
        return <LayoutTemplate size={size} />;
      case 'hero-left':
        return <Columns3 size={size} />;
      case 'free':
        return <Move size={size} />;
      default:
        return <LayoutGrid size={size} />;
    }
  };

  const getLayoutLabel = (layout: BusinessCardBackLogoLayout) => {
    const found = LOGO_LAYOUT_OPTIONS.find(o => o.id === layout);
    return found ? found.label : 'Disposition';
  };

  // Toggle selection of a specific logo for card back
  const handleToggleLogo = (logoId: string) => {
    let nextIds: string[];
    if (selectedLogoIds.includes(logoId)) {
      nextIds = selectedLogoIds.filter(id => id !== logoId);
    } else {
      nextIds = [...selectedLogoIds, logoId];
    }
    
    const updates: any = {
      businessCardBackLogos: nextIds,
      businessCardBackLogo: nextIds.length === 0 ? 'none' : nextIds[0],
      businessCardBackLogoOffsetX: 0,
      businessCardBackLogoOffsetY: 0
    };
    if (nextIds.length === 1 && (!data.businessCardBackLogoScale || data.businessCardBackLogoScale === 100)) {
      updates.businessCardBackLogoScale = 165;
    }
    onUpdateData(updates);
    if (nextIds.length > 0) {
      onSelectElement('verso-logo');
    } else {
      onSelectElement('verso-text');
    }
  };

  // Select all or deselect all logos
  const handleSelectAllLogos = () => {
    if (selectedLogoIds.length === availableLogos.length) {
      onUpdateData({
        businessCardBackLogos: [],
        businessCardBackLogo: 'none',
        businessCardBackLogoOffsetX: 0,
        businessCardBackLogoOffsetY: 0
      });
      onSelectElement('verso-text');
    } else {
      const allIds = availableLogos.map(l => l.id);
      onUpdateData({
        businessCardBackLogos: allIds,
        businessCardBackLogo: allIds[0] || 'none',
        businessCardBackLogoOffsetX: 0,
        businessCardBackLogoOffsetY: 0
      });
      onSelectElement('verso-logo');
    }
  };

  // Switch to text mode only on verso
  const handleSelectTextOnly = () => {
    onUpdateData({
      businessCardBackLogos: [],
      businessCardBackLogo: 'none',
      businessCardBackLogoOffsetX: 0,
      businessCardBackLogoOffsetY: 0
    });
    onSelectElement('verso-text');
    setIsLogoDropdownOpen(false);
  };

  // Handle uploading a brand-new logo for the card
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const dataUrl = loadEvt.target?.result as string;
      if (dataUrl) {
        const newLogoId = 'logo_' + Date.now();
        const newLogo: CompanyLogo = {
          id: newLogoId,
          url: dataUrl,
          staticUrl: dataUrl,
          linkUrl: '',
          width: 80,
          isVisible: true
        };
        const nextLogos = [...data.logos, newLogo];
        const nextSelected = [...selectedLogoIds, newLogoId];
        const updates: any = {
          logos: nextLogos,
          businessCardBackLogos: nextSelected,
          businessCardBackLogo: newLogoId,
          businessCardBackLogoOffsetX: 0,
          businessCardBackLogoOffsetY: 0
        };
        if (nextSelected.length === 1 && (!data.businessCardBackLogoScale || data.businessCardBackLogoScale === 100)) {
          updates.businessCardBackLogoScale = 165;
        }
        onUpdateData(updates);
        onSelectElement('verso-logo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Handle local image file upload with exact aspect ratio detection
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (loadEvt) => {
      const dataUrl = loadEvt.target?.result as string;
      if (dataUrl) {
        const imgObj = new window.Image();
        imgObj.onload = () => {
          const natW = imgObj.naturalWidth || 80;
          const natH = imgObj.naturalHeight || 80;
          const aspect = natW / natH;
          let initW = 80;
          let initH = 80;
          if (aspect >= 1) {
            initW = Math.min(130, Math.max(60, Math.round(75 * aspect)));
            initH = Math.round(initW / aspect);
          } else {
            initH = Math.min(120, Math.max(60, Math.round(75 / aspect)));
            initW = Math.round(initH * aspect);
          }
          const imgId = 'cm_' + Date.now();
          const newImg: BusinessCardImage = {
            id: imgId,
            url: dataUrl,
            x: 150,
            y: 90,
            width: initW,
            height: initH,
            borderRadius: 6,
            side: focusedSide,
            aspectRatio: aspect
          };
          onAddCardImage(newImg);
          onSelectElement(imgId);
        };
        imgObj.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const islandClass = "bg-white border border-slate-200/90 text-slate-800 shadow-md shadow-slate-900/8 rounded-2xl px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 shrink-0 transition-all select-none ring-1 ring-black/5";

  return (
    <div className="relative z-40 flex flex-col items-center gap-2 max-w-[96vw] select-none">
      {/* Hidden file input for uploading custom images */}
      <input 
        ref={fileInputRef} 
        type="file" 
        accept="image/*" 
        className="hidden" 
        onChange={handleFileUpload} 
      />

      {/* Hidden file input for uploading a new company logo for the card */}
      <input 
        ref={logoUploadInputRef}
        type="file" 
        accept="image/*" 
        className="hidden" 
        onChange={handleLogoUpload} 
      />

      {/* ======================================================== */}
      {/* LIGNE 1 : ACTIONS PRINCIPALES & NAVIGATION               */}
      {/* ======================================================== */}
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-full">
        
        {/* ÎLOT 1 : FACE & HISTORIQUE (Recto / Verso en premier sur la gauche !) */}
        <div className={islandClass}>
          {!hideRecto && (
            <>
              <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-full border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectSide('recto')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    isRecto 
                      ? 'bg-blue-600 text-white shadow-xs' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Recto
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSide('verso')}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    !isRecto 
                      ? 'bg-blue-600 text-white shadow-xs' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Verso
                </button>
              </div>
              <div className="w-px h-3.5 bg-slate-200 mx-0.5" />
            </>
          )}

          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Annuler (Ctrl+Z)"
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                canUndo 
                  ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95' 
                  : 'text-slate-300 cursor-not-allowed'
              }`}
            >
              <Undo2 size={13} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Rétablir (Ctrl+Y)"
              className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                canRedo 
                  ? 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95' 
                  : 'text-slate-300 cursor-not-allowed'
              }`}
            >
              <Redo2 size={13} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* ÎLOT 2 : AJOUT DE CONTENU (+ Image & + Texte sur la face affichée) */}
        <div className={islandClass}>
          {/* Add Image */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-700 hover:text-blue-600 bg-slate-50 hover:bg-blue-50/70 border border-slate-200/90 rounded-full transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Ajouter une image ou une photo"
          >
            <ImagePlus size={13} className="text-blue-600" />
            <span>+ Image</span>
          </button>

          {/* Add Text on current face */}
          <button
            type="button"
            onClick={() => onAddCardText?.(focusedSide)}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-slate-700 hover:text-blue-600 bg-slate-50 hover:bg-blue-50/70 border border-slate-200/90 rounded-full transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Ajouter une zone de texte sur cette face"
          >
            <Type size={13} className="text-blue-600" />
            <span>+ Texte</span>
          </button>
        </div>

        {/* ÎLOT 3 : REPÈRES & ALIGNEMENT (LARGEUR FIXE ET STABLE) */}
        <div className={islandClass}>
          {/* Magnet Snapping Toggle */}
          <button
            type="button"
            onClick={() => onUpdateData({ businessCardSnapEnabled: !(data.businessCardSnapEnabled !== false) })}
            className={`h-6 px-2.5 rounded-full flex items-center gap-1 text-[11px] font-medium transition-all cursor-pointer ${
              data.businessCardSnapEnabled !== false
                ? 'bg-blue-600 text-white shadow-xs font-semibold'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
            title={data.businessCardSnapEnabled !== false ? 'Aimantage magnétique activé' : 'Activer l\'aimantage magnétique'}
          >
            <Magnet size={11} />
            <span className="hidden sm:inline">Aimant</span>
          </button>

          {/* Grid Overlay Toggle */}
          <button
            type="button"
            onClick={() => onUpdateData({ businessCardShowGrid: !data.businessCardShowGrid })}
            className={`w-6 h-6 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              data.businessCardShowGrid
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
            title={data.businessCardShowGrid ? 'Masquer la grille' : 'Afficher la grille'}
          >
            <Grid size={11} />
          </button>

          {/* Quick Align buttons always present with fixed dimensions so island never jumps */}
          <div className="w-px h-3.5 bg-slate-200 mx-0.5" />
          <div className={`flex items-center gap-0.5 transition-opacity ${selectedElement && onAlignElement ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
            <button
              type="button"
              disabled={!selectedElement}
              onClick={() => onAlignElement?.('left')}
              className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              title="Aligner à gauche (marge 20px)"
            >
              <AlignLeft size={11} />
            </button>
            <button
              type="button"
              disabled={!selectedElement}
              onClick={() => onAlignElement?.('center-x')}
              className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              title="Centrer horizontalement sur la carte"
            >
              <AlignCenter size={11} />
            </button>
            <button
              type="button"
              disabled={!selectedElement}
              onClick={() => onAlignElement?.('center-y')}
              className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              title="Centrer verticalement sur la carte"
            >
              <MoveVertical size={11} />
            </button>
            <button
              type="button"
              disabled={!selectedElement}
              onClick={() => onAlignElement?.('right')}
              className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
              title="Aligner à droite (marge 20px)"
            >
              <AlignRight size={11} />
            </button>
          </div>
        </div>

        {/* ÎLOT 4 : FOND DE CARTE & TERMINER */}
        <div className={islandClass}>
          {/* Card background color swatch */}
          <div className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 text-xs" title={`Couleur de fond du ${isRecto ? 'Recto' : 'Verso'}`}>
            <Palette size={11} className="text-slate-500" />
            <label className="relative cursor-pointer flex items-center">
              <span 
                className="w-3.5 h-3.5 rounded-full border border-slate-300 shadow-xs block"
                style={{ backgroundColor: currentBgColor }}
              />
              <input
                type="color"
                value={currentBgColor.startsWith('#') ? currentBgColor : '#ffffff'}
                onChange={(e) => {
                  if (isRecto) {
                    onUpdateData({ businessCardRectoColor: e.target.value });
                  } else {
                    onUpdateData({ businessCardVersoColor: e.target.value });
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
            </label>
          </div>

          <div className="w-px h-3.5 bg-slate-200" />

          {/* Close / Terminer button */}
          <button
            type="button"
            onClick={onExitFocus}
            className="flex items-center gap-1 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-[11px] font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
            title="Quitter le mode zoom (Échap)"
          >
            <X size={12} strokeWidth={2.5} />
            <span>Terminer</span>
          </button>
        </div>

      </div>

      {/* ======================================================== */}
      {/* LIGNE 2 : OPTIONS CONTEXTUELLES DÉDIÉES (BIEN REGROUPÉES)*/}
      {/* ======================================================== */}
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-full animate-fadeIn">

        {/* CAS A : TEXT BLOCK OU TEXTE PERSONNALISÉ (RECTO OU VERSO) */}
        {isTextBlock && (
          <div className={islandClass}>
            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200/80">
              {isName ? 'Nom' : isRole ? 'Poste' : isVersoText ? 'Marque' : isCustomText ? 'Texte' : (activeBlock?.customLabel || activeBlock?.label || 'Texte')}
            </span>

            {/* Quick text content edit input if custom text */}
            {isCustomText && activeCardText && onUpdateCardText && (
              <input
                type="text"
                value={activeCardText.text}
                onChange={(e) => onUpdateCardText(activeCardText.id, { text: e.target.value })}
                placeholder="Votre texte..."
                className="w-24 sm:w-32 px-2 py-0.5 text-xs bg-slate-100 hover:bg-slate-200/70 focus:bg-white border border-slate-200 focus:border-blue-400 rounded-lg outline-none text-slate-800 font-medium transition-all"
                title="Modifier le contenu du texte"
              />
            )}

            {/* Size Stepper */}
            <div className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200" title="Taille de la police">
              <button
                type="button"
                onClick={() => handleSizeChange(-1)}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Diminuer la taille"
              >
                <Minus size={11} />
              </button>
              <span className="px-1 text-[11px] font-semibold text-slate-800 min-w-[28px] text-center">
                {currentFontSize}px
              </span>
              <button
                type="button"
                onClick={() => handleSizeChange(1)}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Agrandir la taille"
              >
                <Plus size={11} />
              </button>
            </div>

            {/* Line Height Stepper */}
            <div className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200" title="Interlignage (espace entre les lignes)">
              <button
                type="button"
                onClick={() => handleLineHeightChange(-0.1)}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Diminuer l'interlignage"
              >
                <Minus size={10} />
              </button>
              <div className="flex items-center gap-0.5 px-1 min-w-[34px] justify-center text-[10px] font-semibold text-slate-800">
                <MoveVertical size={10} className="text-slate-400" />
                <span>{currentLineHeight.toFixed(1)}</span>
              </div>
              <button
                type="button"
                onClick={() => handleLineHeightChange(0.1)}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Augmenter l'interlignage"
              >
                <Plus size={10} />
              </button>
            </div>

            {/* Bold / Italic / Upper */}
            <div className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => handleToggleFormat('isBold')}
                className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-xs transition-colors cursor-pointer ${
                  isBold ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
                title="Gras"
              >
                <Bold size={11} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => handleToggleFormat('isItalic')}
                className={`w-5 h-5 rounded-full flex items-center justify-center font-serif italic text-xs transition-colors cursor-pointer ${
                  isItalic ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
                title="Italique"
              >
                <Italic size={11} />
              </button>
              <button
                type="button"
                onClick={() => handleToggleFormat('isUppercase')}
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold transition-colors cursor-pointer ${
                  isUppercase ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
                title="Majuscules"
              >
                AA
              </button>
            </div>

            {/* Text Color Swatch */}
            <div className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded-full border border-slate-200" title="Couleur du texte">
              <Type size={11} className="text-slate-500" />
              <label className="relative cursor-pointer flex items-center">
                <span 
                  className="w-3.5 h-3.5 rounded-full border border-slate-300 shadow-xs block"
                  style={{ backgroundColor: textColor }}
                />
                <input
                  type="color"
                  value={textColor.startsWith('#') ? textColor : (isRecto ? '#1e293b' : '#ffffff')}
                  onChange={(e) => handleTextColorChange(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </label>
            </div>

            {/* Delete custom text or hide/delete card text block */}
            {onDeleteCardText && ((isCustomText && activeCardText) || (activeBlock && activeBlock.id !== 'b1' && activeBlock.id !== 'b2')) && (
              <button
                type="button"
                onClick={() => onDeleteCardText(isCustomText && activeCardText ? activeCardText.id : activeBlock!.id)}
                className="w-6 h-6 rounded-full flex items-center justify-center text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors ml-0.5 cursor-pointer"
                title={isCustomText || activeBlock?.id.startsWith('b_card_') ? 'Supprimer cette zone de texte' : 'Masquer ce champ sur la carte de visite'}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        )}

        {/* CAS B : IMAGE PERSONNALISÉE SÉLECTIONNÉE */}
        {activeCustomImage && (
          <div className={`${islandClass} animate-fadeIn`}>
            <span className="text-[11px] text-slate-500 font-semibold pl-0.5">Image :</span>
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  const ratio = (activeCustomImage.height && activeCustomImage.width) ? (activeCustomImage.height / activeCustomImage.width) : (activeCustomImage.aspectRatio ? (1 / activeCustomImage.aspectRatio) : 1);
                  const newW = Math.max(20, activeCustomImage.width - 5);
                  const newH = Math.round(newW * ratio);
                  onUpdateCardImage(activeCustomImage.id, { width: newW, height: newH });
                }}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Réduire l'image"
              >
                <Minus size={11} />
              </button>
              <span className="px-1 text-[11px] font-semibold text-slate-800 min-w-[28px] text-center">
                {activeCustomImage.width}px
              </span>
              <button
                type="button"
                onClick={() => {
                  const ratio = (activeCustomImage.height && activeCustomImage.width) ? (activeCustomImage.height / activeCustomImage.width) : (activeCustomImage.aspectRatio ? (1 / activeCustomImage.aspectRatio) : 1);
                  const newW = Math.min(300, activeCustomImage.width + 5);
                  const newH = Math.round(newW * ratio);
                  onUpdateCardImage(activeCustomImage.id, { width: newW, height: newH });
                }}
                className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 hover:text-slate-900 active:scale-95 transition-all cursor-pointer"
                title="Agrandir l'image"
              >
                <Plus size={11} />
              </button>
            </div>

            {/* Border radius presets */}
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-[11px]">
              <button
                type="button"
                onClick={() => onUpdateCardImage(activeCustomImage.id, { borderRadius: 999 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${activeCustomImage.borderRadius === 999 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Rond
              </button>
              <button
                type="button"
                onClick={() => onUpdateCardImage(activeCustomImage.id, { borderRadius: 8 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${activeCustomImage.borderRadius === 8 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Arrondi
              </button>
              <button
                type="button"
                onClick={() => onUpdateCardImage(activeCustomImage.id, { borderRadius: 0 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${activeCustomImage.borderRadius === 0 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Carré
              </button>
            </div>

            {/* Delete image */}
            <button
              type="button"
              onClick={() => onDeleteCardImage(activeCustomImage.id)}
              className="w-6 h-6 rounded-full flex items-center justify-center text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors ml-0.5 cursor-pointer"
              title="Supprimer cette image"
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}

        {/* CAS C : AVATAR SÉLECTIONNÉ SUR LE RECTO */}
        {isRecto && isAvatar && avatar && (
          <div className={`${islandClass} animate-fadeIn`}>
            <span className="text-[11px] text-slate-500 font-semibold pl-0.5">Photo :</span>
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                type="button"
                onClick={() => handleAvatarSizeChange(-4)}
                className="w-6 h-6 flex items-center justify-center rounded hover:bg-white text-slate-600 cursor-pointer"
                title="Réduire"
              >
                <Minus size={12} />
              </button>
              <span className="px-1.5 text-[11px] font-semibold text-slate-800 min-w-[32px] text-center">
                {avatarSize}px
              </span>
              <button
                type="button"
                onClick={() => handleAvatarSizeChange(4)}
                className="w-6 h-6 flex items-center justify-center rounded hover:bg-white text-slate-600 cursor-pointer"
                title="Agrandir"
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-[11px]">
              <button
                type="button"
                onClick={() => onUpdateAvatar({ borderRadius: 50 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${avatar.borderRadius === 50 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Rond
              </button>
              <button
                type="button"
                onClick={() => onUpdateAvatar({ borderRadius: 20 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${avatar.borderRadius === 20 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Arrondi
              </button>
              <button
                type="button"
                onClick={() => onUpdateAvatar({ borderRadius: 4 })}
                className={`px-2 py-0.5 rounded cursor-pointer ${avatar.borderRadius === 4 ? 'bg-blue-600 text-white font-semibold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Carré
              </button>
            </div>
          </div>
        )}

        {/* CAS D : LOGOS & CONTENU DU VERSO (quand aucune image ou texte spécifique n'est sélectionné) */}
        {!isRecto && !activeCustomImage && !isCustomText && (
          <div className={islandClass}>
            {/* Logo Selection Dropdown Menu */}
            <div className="relative" ref={logoDropdownRef}>
              <button
                type="button"
                onClick={() => setIsLogoDropdownOpen(prev => !prev)}
                className={`h-6 sm:h-7 px-2.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  isLogoDropdownOpen 
                    ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400' 
                    : selectedLogoIds.length > 0
                      ? 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                }`}
                title="Choisir les logos affichés au verso (menu déroulant)"
              >
                <ImageIcon size={13} className={selectedLogoIds.length > 0 ? (isLogoDropdownOpen ? 'text-white' : 'text-blue-600') : 'text-slate-500'} />
                <span className="font-semibold text-[11px]">
                  {selectedLogoIds.length === 0
                    ? 'Texte seul'
                    : selectedLogoIds.length === 1
                      ? '1 logo'
                      : `${selectedLogoIds.length} logos`}
                </span>
                <ChevronDown size={12} className={`transition-transform duration-200 ${isLogoDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Floating Dropdown Popover - FULLY OPAQUE SOLID BACKGROUND */}
              {isLogoDropdownOpen && (
                <div 
                  className="absolute top-full left-0 mt-2 w-76 sm:w-84 bg-white rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] border-2 border-slate-300 p-3.5 z-50 animate-in fade-in zoom-in-95 text-slate-800 ring-1 ring-slate-900/10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">Logos du Verso</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">
                        {selectedLogoIds.length} / {availableLogos.length}
                      </span>
                    </div>
                    {availableLogos.length > 1 && (
                      <button
                        type="button"
                        onClick={handleSelectAllLogos}
                        className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold hover:underline cursor-pointer"
                      >
                        {selectedLogoIds.length === availableLogos.length ? 'Tout décocher' : 'Tout cocher'}
                      </button>
                    )}
                  </div>

                  {/* List of logos with HIGH-CONTRAST checkered background so transparent white/dark logos are 100% visible */}
                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1 py-1 custom-scrollbar">
                    {availableLogos.map((logo, idx) => {
                      const isSelected = selectedLogoIds.includes(logo.id);
                      return (
                        <button
                          key={logo.id}
                          type="button"
                          onClick={() => handleToggleLogo(logo.id)}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all cursor-pointer text-left border-2 ${
                            isSelected 
                              ? 'bg-blue-50/90 border-blue-500 shadow-sm ring-1 ring-blue-400/40' 
                              : 'bg-white hover:bg-slate-50 border-slate-200'
                          }`}
                        >
                          {/* Checkbox indicator */}
                          <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                            isSelected ? 'bg-blue-600 text-white shadow-2xs' : 'border-2 border-slate-300 bg-white'
                          }`}>
                            {isSelected && <Check size={12} strokeWidth={3} />}
                          </div>

                          {/* Thumbnail with CHECKERED pattern + drop-shadow so transparent & white logos pop brightly */}
                          <div 
                            className="w-16 h-11 rounded-lg border-2 border-slate-300 p-1 flex items-center justify-center shrink-0 relative overflow-hidden shadow-2xs bg-slate-100"
                          >
                            <div 
                              className="absolute inset-0 opacity-40 pointer-events-none"
                              style={{
                                backgroundImage: `linear-gradient(45deg, #94a3b8 25%, transparent 25%), linear-gradient(-45deg, #94a3b8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #94a3b8 75%), linear-gradient(-45deg, transparent 75%, #94a3b8 75%)`,
                                backgroundSize: '8px 8px',
                                backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0'
                              }}
                            />
                            <img 
                              src={logo.url} 
                              alt={`Logo ${idx + 1}`} 
                              className="max-h-full max-w-full object-contain pointer-events-none relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]" 
                            />
                          </div>

                          {/* Logo title & status */}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {logo.name || `Logo ${idx + 1}`}
                            </p>
                            <p className={`text-[10px] font-medium truncate ${isSelected ? 'text-blue-700 font-semibold' : 'text-slate-400'}`}>
                              {isSelected ? `✓ Affiché (#${selectedLogoIds.indexOf(logo.id) + 1})` : 'Masqué au verso'}
                            </p>
                          </div>

                          {/* Reordering buttons when selected & multiple logos */}
                          {isSelected && selectedLogoIds.length > 1 && (() => {
                            const selectedIdx = selectedLogoIds.indexOf(logo.id);
                            return (
                              <div 
                                className="flex items-center gap-0.5 bg-white/90 p-0.5 rounded-lg border border-slate-200 shrink-0 shadow-2xs" 
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={selectedIdx <= 0}
                                  onClick={() => handleReorderLogo(selectedIdx, selectedIdx - 1)}
                                  className="w-5 h-5 rounded hover:bg-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                  title="Monter (afficher avant)"
                                >
                                  <ChevronUp size={12} />
                                </button>
                                <span className="text-[10px] font-bold text-blue-700 min-w-[16px] text-center">
                                  #{selectedIdx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={selectedIdx >= selectedLogoIds.length - 1}
                                  onClick={() => handleReorderLogo(selectedIdx, selectedIdx + 1)}
                                  className="w-5 h-5 rounded hover:bg-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                  title="Descendre (afficher après)"
                                >
                                  <ChevronDown size={12} />
                                </button>
                              </div>
                            );
                          })()}
                        </button>
                      );
                    })}
                  </div>

                  {/* Actions at bottom of dropdown */}
                  <div className="pt-2.5 mt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleSelectTextOnly}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        selectedLogoIds.length === 0
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                      }`}
                    >
                      Texte seul
                    </button>

                    <button
                      type="button"
                      onClick={() => logoUploadInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-300 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-2xs"
                      title="Importer un nouveau logo"
                    >
                      <Plus size={12} strokeWidth={2.5} />
                      <span>Nouveau logo</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* CONTROLS FOR ACTIVE LOGO(S) */}
            {!isTextMode && (
              <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                {/* When multiple logos are selected: selector tabs between 'Tous' and individual logos */}
                {selectedLogoIds.length > 1 && (
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-full border border-slate-200">
                    <button
                      type="button"
                      onClick={() => onSelectElement('verso-logo')}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                        !activeSelectedLogoId || selectedElement === 'verso-logo'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="Régler tous les logos ensemble"
                    >
                      Tous
                    </button>
                    {selectedLogoIds.map((id, index) => {
                      const isThisActive = activeSelectedLogoId === id && selectedElement !== 'verso-logo';
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectElement(`verso-logo-${id}`)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                            isThisActive
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                          title={`Sélectionner et redimensionner individuellement le Logo ${index + 1}`}
                        >
                          Logo {index + 1}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Quick Swap button if exactly 2 logos */}
                {selectedLogoIds.length === 2 && (
                  <button
                    type="button"
                    onClick={handleSwapLogos}
                    className="h-6 sm:h-7 px-2 rounded-full text-[10px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1 cursor-pointer transition-all active:scale-95 shadow-2xs"
                    title="Interchanger la position du Logo 1 et du Logo 2"
                  >
                    <ArrowLeftRight size={11} className="text-blue-600" />
                    <span className="hidden sm:inline">Inverser</span>
                  </button>
                )}

                {/* Reorder arrows when an individual logo is active */}
                {activeSelectedLogoId && selectedElement !== 'verso-logo' && selectedLogoIds.length > 1 && (() => {
                  const activeIdx = selectedLogoIds.indexOf(activeSelectedLogoId);
                  return (
                    <div className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200" title="Modifier la position de ce logo">
                      <button
                        type="button"
                        disabled={activeIdx <= 0}
                        onClick={() => handleReorderLogo(activeIdx, activeIdx - 1)}
                        className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 disabled:opacity-20 active:scale-95 transition-all cursor-pointer disabled:cursor-not-allowed"
                        title="Déplacer vers la gauche / avant"
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <span className="text-[10px] font-bold text-slate-500 px-1">
                        #{activeIdx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={activeIdx >= selectedLogoIds.length - 1}
                        onClick={() => handleReorderLogo(activeIdx, activeIdx + 1)}
                        className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 disabled:opacity-20 active:scale-95 transition-all cursor-pointer disabled:cursor-not-allowed"
                        title="Déplacer vers la droite / après"
                      >
                        <ArrowRight size={11} />
                      </button>
                    </div>
                  );
                })()}

                {/* Layout Selector Dropdown */}
                {selectedLogoIds.length > 1 && (
                  <div className="relative" ref={layoutDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsLayoutDropdownOpen(prev => !prev)}
                      className={`h-6 sm:h-7 px-2.5 rounded-full text-[10px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isLayoutDropdownOpen 
                          ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-400' 
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                      }`}
                      title="Choisir la disposition des logos (Ligne, Colonne, Grille, Vedette...)"
                    >
                      {renderLayoutIcon(currentLayout, 12)}
                      <span>{getLayoutLabel(currentLayout)}</span>
                      <ChevronDown size={10} className={`transition-transform duration-200 ${isLayoutDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>

                    {isLayoutDropdownOpen && (
                      <div 
                        className="absolute top-full left-0 mt-2 w-64 bg-white rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] border-2 border-slate-300 p-2 z-50 animate-in fade-in zoom-in-95 text-slate-800 ring-1 ring-slate-900/10 space-y-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Disposition des logos
                        </div>
                        {LOGO_LAYOUT_OPTIONS.map((opt) => {
                          const isActive = currentLayout === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleSelectLayout(opt.id)}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left transition-all cursor-pointer ${
                                isActive 
                                  ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200 shadow-2xs' 
                                  : 'hover:bg-slate-50 text-slate-700 font-medium'
                              }`}
                            >
                              <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {renderLayoutIcon(opt.id, 13)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-xs">{opt.label}</div>
                                <div className="text-[10px] text-slate-400 leading-tight truncate">{opt.description}</div>
                              </div>
                              {isActive && <Check size={13} className="text-blue-600 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Sizing stepper with range 20% to 400% */}
                <div 
                  className="flex items-center bg-slate-100 rounded-full p-0.5 border border-slate-200" 
                  title={activeSelectedLogoId && selectedElement !== 'verso-logo' 
                    ? `Taille du Logo ${selectedLogoIds.indexOf(activeSelectedLogoId) + 1} (${activeLogoScale}%)` 
                    : `Taille globale des logos (${activeLogoScale}%)`
                  }
                >
                  <button
                    type="button"
                    onClick={() => handleLogoScaleChange(-5)}
                    className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 active:scale-95 transition-all cursor-pointer"
                    title="Réduire le logo"
                  >
                    <Minus size={11} />
                  </button>
                  <span className="px-1.5 text-[11px] font-semibold text-slate-800 min-w-[36px] text-center">
                    {activeLogoScale}%
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLogoScaleChange(5)}
                    className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-white text-slate-600 active:scale-95 transition-all cursor-pointer"
                    title="Agrandir le logo (jusqu'à 400%)"
                  >
                    <Plus size={11} />
                  </button>
                </div>

                {isGroupActive && hasMixedScales && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetScale = logoScale;
                      const uniformScales: Record<string, number> = {};
                      selectedLogoIds.forEach(id => { uniformScales[id] = targetScale; });
                      onUpdateData({ businessCardBackLogoScales: uniformScales });
                    }}
                    className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-[10px] font-semibold border border-blue-200 transition-all cursor-pointer shadow-2xs"
                    title="Harmoniser tous les logos à la même taille"
                  >
                    <span>Harmoniser</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onUpdateData({ businessCardBackLogoOffsetX: 0, businessCardBackLogoOffsetY: 0 })}
                  className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[10px] font-medium transition-all cursor-pointer"
                  title="Recentrer les logos sur la carte"
                >
                  <RotateCcw size={10} />
                  <span className="hidden sm:inline">Recentrer</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* CAS E : INDICATION DISCRÈTE SUR LE RECTO QUAND RIEN N'EST SÉLECTIONNÉ */}
        {isRecto && !selectedElement && (
          <div className="bg-white/80 border border-slate-200/60 rounded-full px-3 py-1 flex items-center gap-1.5 text-[11px] text-slate-500 shadow-2xs">
            <MousePointerClick size={12} className="text-blue-500" />
            <span>Cliquez sur un élément de la carte pour régler sa taille, sa police ou sa couleur</span>
          </div>
        )}

      </div>
    </div>
  );
};
