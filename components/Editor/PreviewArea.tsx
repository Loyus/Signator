
import React, { useRef, useState, useEffect } from 'react';
import { Maximize2, Minimize2, Minus, Plus } from 'lucide-react';
import { SignatureData, SignatureBlock, SocialItem, SignatureImage, CustomMedia, NewsletterConfig } from '../../types';
import { BusinessCardPreview } from './BusinessCardPreview';
import { ExportCardModal } from '../ExportCardModal';
import {
  getBannerSemantics,
  getBlockSemanticRole,
  getCustomMediaSemantics,
  getLogoAltText,
  getSocialAccessibleLabel,
  resolveAiMetadata,
} from './aiMetadata';

interface PreviewAreaProps {
  data: SignatureData;
  onChange?: (newData: SignatureData) => void;
  isBulkMode?: boolean; // New prop for visual masking
  previewMode: 'signature' | 'businessCard';
  setPreviewMode: (mode: 'signature' | 'businessCard') => void;
  showExportCardModal?: boolean;
  setShowExportCardModal?: (show: boolean) => void;
  onNavigateToEditor?: (target: { tab: string; targetId: string }) => void;
}

interface Guide {
    id: string;
    type: 'h' | 'v';
    pos: number;
}

// Helper for Rulers
const Ruler = ({ type, onMouseDown }: { type: 'h' | 'v', onMouseDown: (e: React.MouseEvent) => void }) => {
    const isH = type === 'h';
    return (
        <div 
            className={`absolute bg-slate-50 border-slate-200 select-none z-30 flex ${isH ? 'top-0 left-0 w-full h-6 border-b cursor-row-resize' : 'top-0 left-0 h-full w-6 border-r cursor-col-resize flex-col'}`}
            onMouseDown={onMouseDown}
        >
            {/* Ticks */}
            {Array.from({ length: 100 }).map((_, i) => (
                <div 
                    key={i} 
                    className="absolute bg-slate-300 text-[8px] text-slate-400 font-mono flex items-center justify-center overflow-hidden"
                    style={isH ? { 
                        left: `${i * 50}px`, bottom: 0, height: i % 2 === 0 ? '100%' : '30%', width: '1px' 
                    } : {
                        top: `${i * 50}px`, right: 0, width: i % 2 === 0 ? '100%' : '30%', height: '1px' 
                    }}
                >
                    {(i % 2 === 0 && i > 0) && <span className={isH ? 'mt-1 ml-4' : 'mt-4 mr-1'}>{i * 50}</span>}
                </div>
            ))}
        </div>
    );
};

export const PreviewArea: React.FC<PreviewAreaProps> = ({ data, onChange, isBulkMode = false, previewMode, setPreviewMode, showExportCardModal, setShowExportCardModal, onNavigateToEditor }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  // Custom Dragging State
  const [draggingItem, setDraggingItem] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // Selection & Tools State
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showGrid, setShowGrid] = useState(false);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [draggingGuide, setDraggingGuide] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [previewZoom, setPreviewZoom] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Reset selection & dragging when switching mode
  useEffect(() => {
    setSelectedItems([]);
    setDraggingItem(null);
    if (previewMode !== 'signature') {
      setIsExpanded(false);
    }
  }, [previewMode]);

  // Close expanded preview on Escape
  useEffect(() => {
    if (!isExpanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded]);

  // Measure preview viewport and unscaled signature dimensions for responsive fitting
  useEffect(() => {
    if (previewMode !== 'signature' || typeof ResizeObserver === 'undefined') return;

    const scrollEl = scrollAreaRef.current;
    const cardEl = containerRef.current;

    const updateViewport = () => {
      if (!scrollAreaRef.current) return;
      const w = scrollAreaRef.current.clientWidth;
      const h = scrollAreaRef.current.clientHeight;
      setViewportSize(prev => (prev.width !== w || prev.height !== h ? { width: w, height: h } : prev));
    };

    const updateNatural = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.offsetWidth;
      const h = containerRef.current.offsetHeight;
      setNaturalSize(prev => (prev.width !== w || prev.height !== h ? { width: w, height: h } : prev));
    };

    updateViewport();
    updateNatural();

    const observer = new ResizeObserver(() => {
      updateViewport();
      updateNatural();
    });

    if (scrollEl) observer.observe(scrollEl);
    if (cardEl) observer.observe(cardEl);

    return () => observer.disconnect();
  }, [previewMode, data.templateId, isExpanded]);

  // Common styles - STRICTLY INLINE FOR EMAIL CLIENTS
  const styles = {
    wrapper: {
      fontFamily: data.fontFamily,
      fontSize: '14px',
      lineHeight: data.lineHeight || 1.1,
      color: data.secondaryColor,
    },
    tableReset: {
      borderCollapse: 'collapse' as const,
      borderSpacing: '0',
      padding: 0,
      margin: 0,
      lineHeight: 'normal',
      border: 0,
      msoTableLspace: '0pt',
      msoTableRspace: '0pt'
    },
    tdReset: {
        padding: 0,
        margin: 0,
        border: 0,
        verticalAlign: 'top'
    }
  };

  const aiMeta = resolveAiMetadata(data);

  // Clear selection when clicking outside
  const handleBackgroundClick = (e: React.MouseEvent) => {
      if (e.target === e.currentTarget || e.target === scrollAreaRef.current) {
          setSelectedItems([]);
      }
  };

  // Click-to-edit navigation from signature preview directly to the matching FormPanel card
  const handlePreviewItemClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (previewMode !== 'signature' || isBulkMode || data.templateId === 'custom' || !onNavigateToEditor) {
          return;
      }
      const targetEl = (e.target as HTMLElement | null)?.closest('[id^="preview-item-"]') as HTMLElement | null;
      if (!targetEl) return;

      const rawId = targetEl.id.replace(/^preview-item-/, '');
      let navTarget: { tab: string; targetId: string } | null = null;

      if (rawId === 'avatar') {
          navTarget = { tab: 'images', targetId: 'image-avatar' };
      } else if (rawId === 'banner-top') {
          navTarget = { tab: 'images', targetId: 'image-banner-top' };
      } else if (rawId === 'banner-bottom') {
          navTarget = { tab: 'images', targetId: 'image-banner-bottom' };
      } else if (rawId === 'newsletter') {
          navTarget = { tab: 'images', targetId: 'newsletter' };
      } else if (rawId === 'donation') {
          navTarget = { tab: 'images', targetId: 'donation' };
      } else if (rawId.startsWith('media-')) {
          navTarget = { tab: 'images', targetId: rawId };
      } else if (rawId.startsWith('social-')) {
          navTarget = { tab: 'social', targetId: rawId };
      } else if (rawId === 'socials') {
          const firstSocial = data.socials.find(s => s.isVisible) || data.socials[0];
          navTarget = { tab: 'social', targetId: firstSocial ? `social-${firstSocial.id}` : 'socials-section' };
      } else if (rawId.startsWith('logo-')) {
          navTarget = { tab: 'logos', targetId: rawId };
      } else if (rawId === 'logos') {
          const firstLogo = data.logos.find(l => l.isVisible) || data.logos[0];
          navTarget = { tab: 'logos', targetId: firstLogo ? `logo-${firstLogo.id}` : 'logos-section' };
      } else {
          const matchedBlock = data.blocks.find(b => b.id === rawId);
          if (matchedBlock) {
              navTarget = { tab: 'details', targetId: `block-${matchedBlock.id}` };
          }
      }

      if (navTarget) {
          e.preventDefault();
          e.stopPropagation();
          if (isExpanded) setIsExpanded(false);
          onNavigateToEditor(navTarget);
      }
  };

  // --- Actions ---
  const duplicateItem = () => {
      if (selectedItems.length === 0 || !onChange) return;
      
      const newBlocks: SignatureBlock[] = [...data.blocks];
      const layoutData = previewMode === 'businessCard' ? (data.businessCardCustomLayout || data.customLayout) : data.customLayout;
      const newLayout = { ...layoutData };
      const newOrder = [...data.layoutOrder];
      let newSelection: string[] = [];

      selectedItems.forEach(id => {
         const blockToDup = data.blocks.find(b => b.id === id);
         if (blockToDup) {
             const newId = Math.random().toString(36).substr(2, 9);
             const newBlock: SignatureBlock = { ...blockToDup, id: newId, label: `${blockToDup.label} (Copie)`, isVisible: true };
             const currentPos = layoutData[id] || { x: 50, y: 50 };
             
             newBlocks.push(newBlock);
             newOrder.push(newId);
             newLayout[newId] = { x: currentPos.x + 20, y: currentPos.y + 20 };
             newSelection.push(newId);
         }
      });
      
      if (newSelection.length > 0) {
          if (previewMode === 'businessCard') {
              onChange({
                  ...data,
                  blocks: newBlocks,
                  layoutOrder: newOrder,
                  businessCardCustomLayout: newLayout
              });
          } else {
              onChange({
                  ...data,
                  blocks: newBlocks,
                  layoutOrder: newOrder,
                  customLayout: newLayout
              });
          }
          setSelectedItems(newSelection);
      }
  };

  const addTextItem = () => {
      if (!onChange) return;
      const newId = Math.random().toString(36).substr(2, 9);
      const newBlock: SignatureBlock = { 
          id: newId, type: 'text', label: 'Info', value: 'Nouveau Texte', isVisible: true, displayLabel: false, color: 'secondary'
      };
      
      if (previewMode === 'businessCard') {
          onChange({
              ...data,
              blocks: [...data.blocks, newBlock],
              layoutOrder: [...data.layoutOrder, newId],
              businessCardCustomLayout: { ...(data.businessCardCustomLayout || data.customLayout), [newId]: { x: 50, y: 50 } }
          });
      } else {
          onChange({
              ...data,
              blocks: [...data.blocks, newBlock],
              layoutOrder: [...data.layoutOrder, newId],
              customLayout: { ...data.customLayout, [newId]: { x: 50, y: 50 } }
          });
      }
      setSelectedItems([newId]);
  };
  
  // Create guide from Ruler
  const handleRulerMouseDown = (e: React.MouseEvent, type: 'h' | 'v') => {
      e.preventDefault();
      const newId = Math.random().toString(36);
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      const initialPos = type === 'h' 
        ? e.clientY - rect.top 
        : e.clientX - rect.left;
      
      setGuides([...guides, { id: newId, type, pos: initialPos }]);
      setDraggingGuide(newId);
  };
  
  const removeGuide = (id: string) => {
      setGuides(guides.filter(g => g.id !== id));
  };

  // --- Drag Logic ---
  const handleMouseDown = (e: React.MouseEvent, id: string) => {
    if (data.templateId !== 'custom' || !onChange) return;
    e.preventDefault();
    e.stopPropagation(); 

    // Multi-Selection Logic
    let newSelection = [...selectedItems];
    if (e.shiftKey) {
        if (newSelection.includes(id)) {
            newSelection = newSelection.filter(item => item !== id);
        } else {
            newSelection.push(id);
        }
    } else {
        if (!newSelection.includes(id)) {
            newSelection = [id];
        }
    }
    setSelectedItems(newSelection);

    const startX = e.clientX;
    const startY = e.clientY;
    
    // Store offset for the clicked item relative to mouse
    const layoutData = previewMode === 'businessCard' ? (data.businessCardCustomLayout || data.customLayout) : data.customLayout;
    const currentPos = layoutData[id] || { x: 0, y: 0 };
    setDragOffset({ x: startX - currentPos.x, y: startY - currentPos.y });
    setDraggingItem(id);
  };

  const handleGuideMouseDown = (e: React.MouseEvent, id: string) => {
      e.preventDefault();
      e.stopPropagation();
      setDraggingGuide(id);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (draggingGuide) {
             const guideIndex = guides.findIndex(g => g.id === draggingGuide);
             if (guideIndex === -1 || !containerRef.current) return;
             
             const rect = containerRef.current.getBoundingClientRect();
             const newGuides = [...guides];
             
             if (newGuides[guideIndex].type === 'v') {
                 newGuides[guideIndex].pos = e.clientX - rect.left;
             } else {
                 newGuides[guideIndex].pos = e.clientY - rect.top;
             }
             setGuides(newGuides);
             return;
        }

        if (!draggingItem || !onChange) return;

        // Calculate delta for the main dragged item
        let newX = e.clientX - dragOffset.x;
        let newY = e.clientY - dragOffset.y;

        if (showGrid) {
            newX = Math.round(newX / 10) * 10;
            newY = Math.round(newY / 10) * 10;
        }

        // Magnetism
        guides.forEach(g => {
             if (g.type === 'v') {
                 if (Math.abs(newX - g.pos) < 5) newX = g.pos;
             } else {
                 if (Math.abs(newY - g.pos) < 5) newY = g.pos;
             }
        });
        
        // Calculate difference from original position of the dragged item
        const layoutData = previewMode === 'businessCard' ? (data.businessCardCustomLayout || data.customLayout) : data.customLayout;
        const oldPos = layoutData[draggingItem] || { x: 0, y: 0 };
        const dx = newX - oldPos.x;
        const dy = newY - oldPos.y;

        // Update ALL selected items by the delta
        const newLayout = { ...layoutData };
        selectedItems.forEach(itemId => {
            const itemPos = newLayout[itemId] || { x: 0, y: 0 };
            newLayout[itemId] = { x: itemPos.x + dx, y: itemPos.y + dy };
        });

        if (previewMode === 'businessCard') {
            onChange({
                ...data,
                businessCardCustomLayout: newLayout
            });
        } else {
            onChange({
                ...data,
                customLayout: newLayout
            });
        }
    };

    const handleMouseUp = () => {
        setDraggingItem(null);
        setDraggingGuide(null);
    };

    if (draggingItem || draggingGuide) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingItem, dragOffset, data, onChange, showGrid, draggingGuide, guides, selectedItems]);


  // --- Toolbar Helpers ---
  const updateSelectedItem = (field: string, value: any) => {
      // Apply change to ALL selected items if possible
      if (selectedItems.length === 0 || !onChange) return;
      
      let newData = { ...data };
      
      selectedItems.forEach(itemId => {
          // 1. Blocks
          const blockIndex = newData.blocks.findIndex(b => b.id === itemId);
          if (blockIndex !== -1) {
              const newBlocks = [...newData.blocks];
              newBlocks[blockIndex] = { ...newBlocks[blockIndex], [field]: value };
              newData.blocks = newBlocks;
              return;
          }
          // 2. Avatar or Banner Images
          const imgIndex = newData.images.findIndex(img => 
             (itemId === 'avatar' && img.placement === 'avatar') ||
             (itemId === 'banner-top' && img.placement === 'banner-top') ||
             (itemId === 'banner-bottom' && img.placement === 'banner-bottom')
          );
          
          if (imgIndex !== -1) {
               const newImages = [...newData.images];
               newImages[imgIndex] = { ...newImages[imgIndex], [field]: value };
               newData.images = newImages;
               return;
          }

           // 3. Medias
          if (itemId.startsWith('media-')) {
              const index = parseInt(itemId.split('-')[1]);
              if (!isNaN(index) && newData.customMedias && newData.customMedias[index]) {
                  const newMedias = [...newData.customMedias];
                  newMedias[index] = { ...newMedias[index], [field]: value };
                  newData.customMedias = newMedias;
              }
              return;
          }
           // 4. Newsletter
           if (itemId === 'newsletter' && newData.newsletter) {
              newData.newsletter = { ...newData.newsletter, [field]: value };
              return;
           }
      });
      
      onChange(newData);
  };

  const primarySelection = selectedItems.length > 0 ? selectedItems[0] : null;

  type SelectionResult = 
    | { type: 'block'; data: SignatureBlock }
    | { type: 'image'; data: SignatureImage }
    | { type: 'media'; data: CustomMedia }
    | { type: 'newsletter'; data: NewsletterConfig }
    | null;

  const getSelectedData = (): SelectionResult => {
      if (!primarySelection) return null;
      const block = data.blocks.find(b => b.id === primarySelection);
      if (block) return { type: 'block', data: block };
      
      if (primarySelection === 'avatar') {
          const img = data.images.find(i => i.placement === 'avatar');
          if (img) return { type: 'image', data: img };
      }
      
      if (primarySelection === 'banner-top') {
          const img = data.images.find(i => i.placement === 'banner-top');
          if (img) return { type: 'image', data: img };
      }

      if (primarySelection === 'banner-bottom') {
          const img = data.images.find(i => i.placement === 'banner-bottom');
          if (img) return { type: 'image', data: img };
      }

      if (primarySelection && primarySelection.startsWith('media-')) {
          const idx = parseInt(primarySelection.split('-')[1]);
          const media = data.customMedias?.[idx];
          if (media) return { type: 'media', data: media };
      }

      if (primarySelection === 'newsletter' && data.newsletter) return { type: 'newsletter', data: data.newsletter };

      return null;
  };

  const selection = getSelectedData();

  // --- Render Helpers ---
  const getIconUrl = (item: SocialItem) => {
    const colorHex = data.primaryColor.replace('#', '');
    if (item.network === 'custom-text') {
        return null; // Render text instead
    }
    if (item.network === 'custom-icon' && item.icon) {
        return item.icon; // URL
    }
    // Hardcoded SVGs for reliability on common networks
    if (item.network === 'linkedin') return 'linkedin-svg'; // SVG Flag
    if (item.network === 'website') return 'website-svg'; // SVG Flag

    const map: Record<string, string> = {
        twitter: 'x', x: 'x', facebook: 'facebook', instagram: 'instagram',
        youtube: 'youtube', tiktok: 'tiktok', github: 'github',
        behance: 'behance', dribbble: 'dribbble', whatsapp: 'whatsapp', telegram: 'telegram',
        spotify: 'spotify', pinterest: 'pinterest', discord: 'discord',
        twitch: 'twitch'
    };
    const slug = map[item.network] || item.network;
    return `https://cdn.simpleicons.org/${slug}/${colorHex}`;
  };

  // --- Components ---

  // REFACTORED: Use TABLE for socials to guarantee horizontal alignment in Outlook/Gmail
  const RenderSocials = () => {
      const activeSocials = data.socials.filter(s => s.isVisible);
      if (activeSocials.length === 0) return null;

      return (
          <div id="preview-item-socials" style={{ marginTop: '10px' }}>
              <table cellPadding="0" cellSpacing="0" border={0} style={{ borderCollapse: 'collapse', borderSpacing: 0, border: 0 }}>
                  <tbody>
                      <tr>
                          {activeSocials.map((s, index) => {
                                const isLast = index === activeSocials.length - 1;
                                const socialMeta = getSocialAccessibleLabel(s, aiMeta.name, aiMeta.organizationName);
                                // Button Style for Custom Text
                                if (s.network === 'custom-text') {
                                    return (
                                        <td key={s.id} style={{ paddingRight: isLast ? '0' : '5px', verticalAlign: 'middle', paddingBottom: '2px' }}>
                                            <a
                                                id={`preview-item-social-${s.id}`}
                                                href={s.url}
                                                itemProp={aiMeta.enabled ? 'sameAs' : undefined}
                                                aria-label={aiMeta.enabled ? socialMeta.ariaLabel : undefined}
                                                style={{ display: 'inline-block', textDecoration: 'none', backgroundColor: data.primaryColor, color: '#fff', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', fontFamily: data.fontFamily }}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                {s.label || 'Lien'}
                                            </a>
                                        </td>
                                    );
                                }

                                const iconUrl = getIconUrl(s);
                                let innerIcon = <img src={iconUrl || ''} width="18" height="18" alt={aiMeta.enabled ? socialMeta.networkLabel : s.network} crossOrigin="anonymous" style={{ display: 'block', border: 0 }} />;

                                if (iconUrl === 'website-svg') {
                                    innerIcon = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={data.primaryColor} strokeWidth="2" style={{display:'block'}}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"/></svg>;
                                } else if (iconUrl === 'linkedin-svg') {
                                    innerIcon = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill={data.primaryColor} style={{display:'block'}}><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>;
                                }

                                return (
                                    <td key={s.id} style={{ paddingRight: isLast ? '0' : '5px', verticalAlign: 'middle', paddingBottom: '2px' }}>
                                        <a
                                            id={`preview-item-social-${s.id}`}
                                            href={s.url}
                                            itemProp={aiMeta.enabled ? 'sameAs' : undefined}
                                            aria-label={aiMeta.enabled ? socialMeta.ariaLabel : undefined}
                                            style={{ display: 'inline-block', textDecoration: 'none', border: 0 }}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            {innerIcon}
                                        </a>
                                    </td>
                                );
                          })}
                      </tr>
                  </tbody>
              </table>
          </div>
      );
  };
  
  const RenderCompanyLogos = () => {
      const visibleLogos = data.logos.filter(l => l.isVisible && l.url);
      if (visibleLogos.length === 0) return null;
      const isSpecialTemplate = data.templateId === 'association' || data.templateId === 'lieu';
      const hasVisibleSocials = data.socials.some(s => s.isVisible);
      const hasVisibleDonation = Boolean(data.donation && data.donation.isVisible);
      const globalScale = (data.logoScale ?? 100) / 100;
      const logoGap = data.logoGap ?? 15;
      const attachWorksForHere = aiMeta.enabled && Boolean(aiMeta.organizationName) && !aiMeta.hasVisibleCompanyBlock;

      return (
          <div
              id="preview-item-logos"
              itemProp={attachWorksForHere ? 'worksFor' : undefined}
              itemScope={attachWorksForHere ? true : undefined}
              itemType={attachWorksForHere ? aiMeta.orgSchemaUrl : undefined}
              aria-label={attachWorksForHere ? aiMeta.orgAriaLabel : undefined}
              style={{
                  marginTop: isSpecialTemplate ? ((hasVisibleSocials || hasVisibleDonation) ? '8px' : '0px') : '15px',
                  paddingTop: (data.templateId !== 'custom' && !isSpecialTemplate) ? '10px' : '0px',
                  borderTop: (data.templateId !== 'custom' && !isSpecialTemplate) ? '1px solid #eee' : 'none'
              }}
          >
              <table cellPadding="0" cellSpacing="0" border={0}>
                  <tbody>
                      <tr>
                          {visibleLogos.map((logo, idx) => {
                              const rawWidth = isSpecialTemplate ? Math.round(logo.width * 1.2) : logo.width;
                              const baseWidth = Math.max(12, Math.round(rawWidth * globalScale));
                              const hasCustomHeight = Boolean(logo.height && logo.height > 0);
                              const scaledHeight = hasCustomHeight ? Math.max(12, Math.round((logo.height || 0) * globalScale)) : undefined;
                              const borderWidth = logo.borderWidth || 0;
                              const borderStyle = borderWidth > 0 ? `${borderWidth}px solid ${logo.borderColor || '#000000'}` : 'none';
                              const borderRadiusStyle = logo.borderRadius ? `${logo.borderRadius}px` : undefined;
                              const paddingStyle = logo.padding ? `${logo.padding}px` : (borderWidth > 0 ? '3px' : undefined);
                              const logoAlt = aiMeta.enabled ? getLogoAltText(logo.url, aiMeta.organizationName) : (logo.name || 'Logo');

                              const imgStyle: React.CSSProperties = {
                                  display: 'block',
                                  width: hasCustomHeight ? 'auto' : `${baseWidth}px`,
                                  maxWidth: `${baseWidth}px`,
                                  height: hasCustomHeight ? `${scaledHeight}px` : 'auto',
                                  maxHeight: hasCustomHeight ? `${scaledHeight}px` : undefined,
                                  objectFit: 'contain',
                                  border: borderStyle,
                                  borderRadius: borderRadiusStyle,
                                  padding: paddingStyle,
                                  boxSizing: 'border-box'
                              };

                              return (
                                  <td key={logo.id} style={{ paddingRight: idx === visibleLogos.length - 1 ? '0px' : `${logoGap}px`, verticalAlign: 'middle' }}>
                                      {logo.linkUrl ? (
                                          <a
                                              id={`preview-item-logo-${logo.id}`}
                                              href={logo.linkUrl}
                                              target="_blank"
                                              rel="noreferrer"
                                              aria-label={aiMeta.enabled ? logoAlt : undefined}
                                              itemProp={attachWorksForHere && idx === 0 ? 'url' : undefined}
                                              style={{ textDecoration: 'none', border: 'none', display: 'inline-block', marginTop: `${logo.marginTop || 0}px`, marginLeft: `${logo.marginLeft || 0}px` }}
                                          >
                                            <img
                                                key={logo.url}
                                                src={logo.url}
                                                width={hasCustomHeight ? undefined : baseWidth}
                                                height={hasCustomHeight ? scaledHeight : undefined}
                                                crossOrigin="anonymous"
                                                style={imgStyle}
                                                alt={logoAlt}
                                                itemProp={attachWorksForHere && idx === 0 ? 'logo' : undefined}
                                            />
                                          </a>
                                      ) : (
                                          <div id={`preview-item-logo-${logo.id}`} style={{ display: 'inline-block', marginTop: `${logo.marginTop || 0}px`, marginLeft: `${logo.marginLeft || 0}px` }}>
                                              <img
                                                  key={logo.url}
                                                  src={logo.url}
                                                  width={hasCustomHeight ? undefined : baseWidth}
                                                  height={hasCustomHeight ? scaledHeight : undefined}
                                                  crossOrigin="anonymous"
                                                  style={imgStyle}
                                                  alt={logoAlt}
                                                  itemProp={attachWorksForHere && idx === 0 ? 'logo' : undefined}
                                              />
                                          </div>
                                      )}
                                  </td>
                              );
                          })}
                      </tr>
                  </tbody>
              </table>
          </div>
      );
  };
  
  const RenderCustomMedias = () => {
      if (!data.customMedias || data.customMedias.length === 0) return null;
      if (data.templateId === 'custom') return null;
      if (!data.customMedias.some(media => media.isVisible)) return null;

      return (
          <div style={{ marginTop: '15px' }}>
              {data.customMedias.map((media, i) => {
                  if (!media.isVisible) return null;
                  
                  const widthPx = `${media.width}px`;
                  const heightPx = `${media.height || 200}px`;
                  const borderRadius = { borderRadius: '8px' };
                  
                  // Fix for Apple Mail & Outlook: explicit pixel width on container & img (avoid max-width: 100% shrinking inside narrow Apple Mail Signatures pane)
                  const containerStyle: React.CSSProperties = {
                      position: 'relative',
                      width: widthPx,
                      overflow: 'hidden',
                      ...borderRadius,
                      backgroundColor: media.type === 'banner' ? media.backgroundColor : 'transparent', // Only colored if banner mode
                      lineHeight: '0', // FIX: Remove ghost space
                      fontSize: '0'    // FIX: Remove ghost space
                  };

                  let innerContent: React.ReactNode;
                  const mediaMeta = getCustomMediaSemantics(media, aiMeta);

                  // NOTE: Use basic styling for robustness
                  if (!media.originalRatio) {
                      innerContent = (
                            <div
                                id={`preview-item-media-${i}`}
                                itemScope={mediaMeta.schemaType ? true : undefined}
                                itemType={mediaMeta.schemaType}
                                aria-label={aiMeta.enabled ? mediaMeta.ariaLabel : undefined}
                                style={{ ...containerStyle, minHeight: heightPx }}
                            >
                                {media.type === 'banner' ? (
                                    <>
                                        {media.url && <div style={{ position: 'absolute', top: 0, left: 0, width: widthPx, height: '100%', zIndex: 0 }}>
                                            <img src={media.url} width={media.width} height={media.height || 200} alt={aiMeta.enabled ? mediaMeta.alt : ''} itemProp={mediaMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" style={{ width: widthPx, maxWidth: widthPx, height: '100%', objectFit: 'cover', filter: media.backgroundBlur ? `blur(${media.backgroundBlur}px)` : 'none', transform: media.backgroundBlur ? 'scale(1.1)' : 'none', border: 0, display: 'block' }} />
                                        </div>}
                                        <div style={{ position: media.url ? 'absolute' : 'relative', top: media.url ? 0 : 'auto', left: 0, width: '100%', height: media.url ? '100%' : 'auto', zIndex: 1, padding: '12px 16px', color: media.textColor, display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: heightPx, boxSizing: 'border-box', lineHeight: 'normal', fontSize: '14px' }}>
                                            {media.title && <div itemProp={mediaMeta.schemaType ? 'name' : undefined} style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '4px', fontFamily: data.fontFamily }}>{media.title}</div>}
                                            {media.text && <div itemProp={mediaMeta.schemaType ? 'description' : undefined} style={{ fontSize: '13px', opacity: 0.9, whiteSpace: 'pre-line', lineHeight: '1.1', fontFamily: data.fontFamily }}>{media.text}</div>}
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <img src={media.url} width={media.width} height={media.height || 200} alt={aiMeta.enabled ? mediaMeta.alt : ''} crossOrigin="anonymous" style={{ width: widthPx, maxWidth: widthPx, height: heightPx, objectFit: 'cover', display: 'block', borderRadius: '8px', filter: media.backgroundBlur ? `blur(${media.backgroundBlur}px)` : 'none', border: 0 }} />
                                        {media.text && <div style={{ position:'absolute', bottom:0, left:0, right:0, padding:'4px', background:'rgba(255,255,255,0.8)', fontSize: '10px', fontFamily: data.fontFamily, lineHeight: '1.2' }}>{media.text}</div>}
                                    </>
                                )}
                            </div>
                      );
                  } else {
                    innerContent = (
                        <div
                            id={`preview-item-media-${i}`}
                            itemScope={mediaMeta.schemaType ? true : undefined}
                            itemType={mediaMeta.schemaType}
                            aria-label={aiMeta.enabled ? mediaMeta.ariaLabel : undefined}
                            style={containerStyle}
                        >
                            {media.type === 'banner' ? (
                                <>
                                    {media.url ? (
                                        <img src={media.url} width={media.width} alt={aiMeta.enabled ? mediaMeta.alt : ''} itemProp={mediaMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" style={{ width: widthPx, maxWidth: widthPx, height: 'auto', display: 'block', borderRadius: '8px', filter: media.backgroundBlur ? `blur(${media.backgroundBlur}px)` : 'none', border: 0 }} />
                                    ) : (
                                        <div style={{ padding: '15px' }} />
                                    )}
                                    <div style={{ position: media.url ? 'absolute' : 'relative', top: 0, left: 0, right: 0, bottom: media.url ? 0 : 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '12px 16px', color: media.textColor, pointerEvents: 'none', lineHeight: 'normal', fontSize: '14px' }}>
                                        {media.title && <div itemProp={mediaMeta.schemaType ? 'name' : undefined} style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '4px', fontFamily: data.fontFamily }}>{media.title}</div>}
                                        {media.text && <div itemProp={mediaMeta.schemaType ? 'description' : undefined} style={{ fontSize: '13px', opacity: 0.9, whiteSpace: 'pre-line', lineHeight: '1.1', fontFamily: data.fontFamily }}>{media.text}</div>}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <img src={media.url} width={media.width} alt={aiMeta.enabled ? mediaMeta.alt : ''} crossOrigin="anonymous" style={{ width: widthPx, maxWidth: widthPx, height: 'auto', display: 'block', borderRadius: '8px', filter: media.backgroundBlur ? `blur(${media.backgroundBlur}px)` : 'none', border: 0 }} />
                                    {media.text && <div style={{ fontSize: '12px', marginTop: '4px', color: data.secondaryColor, whiteSpace: 'pre-line', lineHeight: '1.1', fontFamily: data.fontFamily }}>{media.text}</div>}
                                </>
                            )}
                        </div>
                    );
                  }

                  let finalLink = media.linkUrl;
                  if (media.linkType === 'mailto' && media.mailtoEmail) {
                      const params = new URLSearchParams();
                      if (media.mailtoSubject) params.append('subject', media.mailtoSubject);
                      if (media.mailtoBody) params.append('body', media.mailtoBody);
                      const qs = params.toString();
                      finalLink = `mailto:${media.mailtoEmail}${qs ? '?' + qs.replace(/\+/g, '%20') : ''}`;
                  }

                  if (finalLink) {
                      return (
                          <table key={media.id} cellPadding="0" cellSpacing="0" border={0} width={media.width} style={{ width: widthPx, borderCollapse: 'collapse', border: 0, marginBottom: '10px' }}>
                              <tbody>
                                  <tr>
                                      <td style={{ padding: 0, border: 0 }}>
                                          <a
                                              href={finalLink}
                                              target="_blank"
                                              rel="noreferrer"
                                              aria-label={aiMeta.enabled ? mediaMeta.ariaLabel : undefined}
                                              itemProp={mediaMeta.schemaType ? 'url' : undefined}
                                              style={{ display: 'block', textDecoration: 'none', border: 0, width: widthPx }}
                                          >
                                              {innerContent}
                                          </a>
                                      </td>
                                  </tr>
                              </tbody>
                          </table>
                      );
                  }

                  return (
                      <table key={media.id} cellPadding="0" cellSpacing="0" border={0} width={media.width} style={{ width: widthPx, borderCollapse: 'collapse', border: 0, marginBottom: '10px' }}>
                          <tbody>
                              <tr>
                                  <td style={{ padding: 0, border: 0 }}>
                                      {innerContent}
                                  </td>
                              </tr>
                          </tbody>
                      </table>
                  );
              })}
          </div>
      );
  };

  const RenderNewsletter = () => {
      const { newsletter } = data;
      if (!newsletter || !newsletter.isVisible) return null;
      return (
          <div
              id="preview-item-newsletter"
              role={aiMeta.enabled ? 'region' : undefined}
              aria-label={aiMeta.enabled ? (newsletter.title || 'Newsletter') : undefined}
              style={{ marginTop: '15px', width: newsletter.width ? `${newsletter.width}px` : '100%', maxWidth: '400px', backgroundColor: newsletter.backgroundColor || '#F5F5F7', color: newsletter.textColor || '#1C1C1E', borderRadius: '8px', padding: '15px', display: 'flex', flexDirection: 'column', gap: '10px', boxSizing: 'border-box', position: 'relative', overflow: 'hidden', border: '1px solid #e5e7eb' }}
          >
              {newsletter.backgroundImage && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundImage: `url(${newsletter.backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: newsletter.backgroundBlur ? `blur(${newsletter.backgroundBlur}px)` : 'none', zIndex: 0, transform: 'scale(1.1)' }} />}
              <div style={{ position: 'relative', zIndex: 1, fontFamily: data.fontFamily }}>
                {newsletter.title && <div style={{ fontWeight: 'bold', fontSize: '14px', lineHeight: '1.2' }}>{newsletter.title}</div>}
                {newsletter.text && <div style={{ fontSize: '12px', opacity: 0.9, lineHeight: '1.3', whiteSpace: 'pre-line' }}>{newsletter.text}</div>}
                <a href={newsletter.url || '#'} target="_blank" rel="noreferrer" aria-label={aiMeta.enabled ? `${newsletter.buttonText || "S'abonner"} — ${newsletter.title || 'Newsletter'}` : undefined} style={{ display: 'inline-block', backgroundColor: newsletter.buttonColor || data.primaryColor, color: newsletter.buttonTextColor || '#FFFFFF', padding: '8px 16px', borderRadius: '4px', textDecoration: 'none', fontSize: '12px', fontWeight: 'bold', textAlign: 'center', alignSelf: 'flex-start', marginTop: '5px' }}>{newsletter.buttonText || "S'abonner"}</a>
              </div>
          </div>
      );
  };

  const RenderDonation = () => {
      const { donation } = data;
      if (!donation || !donation.isVisible) return null;

      // TEXT MODE (Inline message + real button)
      if (!donation.style || donation.style === 'text') {
          const btnBg = donation.buttonColor || data.primaryColor || '#D4145A';
          const btnFg = donation.buttonTextColor || '#FFFFFF';
          return (
              <div
                  role={aiMeta.enabled ? 'region' : undefined}
                  aria-label={aiMeta.enabled ? (donation.title || donation.buttonText || 'Soutien') : undefined}
                  style={{ marginTop: '14px', fontFamily: data.fontFamily, fontSize: '13px', color: data.secondaryColor, lineHeight: '1.45' }}
              >
                  <span id="preview-item-donation" style={{ display: 'inline-block' }}>
                      <span style={{ fontSize: '15px', marginRight: '6px', verticalAlign: 'middle' }}>{donation.emoji}</span>
                      <span style={{ opacity: 0.9, marginRight: '8px', verticalAlign: 'middle' }}>{donation.text}</span>
                      {donation.buttonText && (
                          <a
                              href={donation.url || '#'}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={aiMeta.enabled ? `${donation.buttonText} — ${donation.text}` : undefined}
                              style={{
                                  display: 'inline-block',
                                  backgroundColor: btnBg,
                                  color: btnFg,
                                  fontWeight: 'bold',
                                  fontSize: '11.5px',
                                  padding: '5px 12px',
                                  borderRadius: '6px',
                                  textDecoration: 'none',
                                  lineHeight: '1.2',
                                  verticalAlign: 'middle',
                                  marginTop: '2px',
                                  marginBottom: '2px',
                              }}
                          >
                              {donation.buttonText}
                          </a>
                      )}
                  </span>
              </div>
          );
      }

      // BOX MODE - REWRITTEN TO USE TABLES (FIX FOR OUTLOOK/MOBILE)
      // Replaced 'div'/'flex' soup with a solid HTML Table structure
      return (
          <div
              id="preview-item-donation"
              role={aiMeta.enabled ? 'region' : undefined}
              aria-label={aiMeta.enabled ? (donation.title || donation.buttonText || 'Soutien') : undefined}
              style={{ marginTop: '15px', maxWidth: '400px' }}
          >
              <table 
                cellPadding="0" 
                cellSpacing="0" 
                border={0} 
                style={{ 
                    width: '100%', 
                    backgroundColor: donation.backgroundColor, 
                    borderRadius: '12px', 
                    borderCollapse: 'separate', // Needed for border-radius
                    border: `1px dashed ${donation.textColor}40`
                }}
              >
                  <tbody>
                      <tr>
                          <td style={{ padding: '16px', fontFamily: data.fontFamily, color: donation.textColor }}>
                              {/* Title + Emoji */}
                              {donation.title && (
                                  <div style={{ fontWeight: 'bold', fontSize: '14px', marginBottom: '4px' }}>
                                      {donation.emoji} {donation.title}
                                  </div>
                              )}
                              {/* Text */}
                              {donation.text && (
                                  <div style={{ fontSize: '12px', opacity: 0.85, lineHeight: '1.4', marginBottom: '8px' }}>
                                      {donation.text}
                                  </div>
                              )}
                              {/* Button */}
                              <table cellPadding="0" cellSpacing="0" border={0}>
                                  <tbody>
                                      <tr>
                                          <td 
                                            style={{ 
                                                backgroundColor: donation.buttonColor, 
                                                borderRadius: '20px', 
                                                padding: '6px 12px',
                                                textAlign: 'center' 
                                            }}
                                          >
                                              <a 
                                                href={donation.url || '#'} 
                                                target="_blank" 
                                                rel="noreferrer" 
                                                style={{ 
                                                    textDecoration: 'none', 
                                                    color: donation.buttonTextColor, 
                                                    fontSize: '11px', 
                                                    fontWeight: 'bold', 
                                                    display: 'block' 
                                                }}
                                              >
                                                  {donation.buttonText}
                                              </a>
                                          </td>
                                      </tr>
                                  </tbody>
                              </table>
                          </td>
                      </tr>
                  </tbody>
              </table>
          </div>
      );
  };

  // UPDATED RenderBlock: Uses Table Row approach for email safety
  const RenderBlock: React.FC<{ block: SignatureBlock, index?: number, isTableMode?: boolean }> = ({ block, index, isTableMode = false }) => {
     const isVisible = previewMode === 'businessCard' ? (block.isBusinessCardVisible ?? block.isVisible) : block.isVisible;
     if (!isVisible) return null;
     const isSpecialTemplate = data.templateId === 'association' || data.templateId === 'lieu';
     const isName = isSpecialTemplate && index === 0;
     const isRole = isSpecialTemplate && index === 1;

     // Detect if it's personal info for Bulk Mode Masking
     const isPersonal = isBulkMode && (isName || isRole || block.type === 'phone' || block.type === 'email');

     // Inline styles must be very explicit for Gmail
     // CRITICAL: We repeat font-family, font-size, color on every leaf node
     const baseStyle: React.CSSProperties = {
         color: (block.color === 'primary' || isRole) ? data.primaryColor : data.secondaryColor,
         fontWeight: (block.isBold || isRole) ? 'bold' : (isName ? 700 : 'normal'), 
         fontStyle: block.isItalic ? 'italic' : 'normal',
         fontSize: block.fontSize ? `${block.fontSize}px` : (isName ? '16px' : '13px'),
         textTransform: block.isUppercase ? 'uppercase' : 'none', 
         lineHeight: isName ? '1.2' : styles.wrapper.lineHeight,
         fontFamily: data.fontFamily, 
         margin: 0,
         padding: 0,
         // Bulk Mode Styles
         opacity: isPersonal ? 0.3 : 1,
         textDecoration: isPersonal ? 'line-through' : 'none',
     };
     
     const labelStyle: React.CSSProperties = {
         ...baseStyle,
         fontWeight: 'bold',
         opacity: isPersonal ? 0.3 : 0.7,
         marginRight: '5px',
         color: data.secondaryColor
     };
     
     const semanticRole = aiMeta.enabled ? getBlockSemanticRole(block) : null;

     const content = semanticRole === 'worksFor' ? (
        <span
            itemProp="worksFor"
            itemScope
            itemType={aiMeta.orgSchemaUrl}
            aria-label={aiMeta.activitySummary ? `${block.value} — ${aiMeta.activitySummary}` : undefined}
        >
            {block.displayLabel && <span style={labelStyle}>{block.customLabel || block.label}</span>}
            <span style={baseStyle} itemProp="name">{block.value}</span>
        </span>
     ) : (
        <>
            {block.displayLabel && <span style={labelStyle}>{block.customLabel || block.label}</span>}
            <span style={baseStyle} itemProp={semanticRole === 'name' || semanticRole === 'jobTitle' ? semanticRole : undefined}>{block.value}</span>
        </>
     );
     
     let inner = content;

     if (block.type === 'link' || block.type === 'email' || block.type === 'phone' || block.type === 'address') {
         let href = block.value;
         if (block.type === 'email') href = `mailto:${block.value}`;
         if (block.type === 'phone') href = `tel:${block.value.replace(/\s/g, '')}`;
         if (block.type === 'link' && !href.startsWith('http')) href = `https://${href}`;
         if (block.type === 'address') href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(block.value)}`;
         const displayText = (block.type === 'link' && block.linkText) ? block.linkText : block.value;
         const linkAriaLabel = aiMeta.enabled
             ? (block.type === 'phone'
                 ? `Téléphone : ${block.value}`
                 : block.type === 'email'
                     ? `E-mail : ${block.value}`
                     : block.type === 'address'
                         ? `${block.customLabel || block.label} : ${block.value}`
                         : `Site web : ${displayText}`)
             : undefined;
         
         // CRITICAL FIX FOR GMAIL LINKS: Explicit color and text-decoration on the Anchor tag itself
         inner = (
            <>
                {block.displayLabel && <span style={labelStyle}>{block.customLabel || block.label}</span>}
                <a 
                    href={href} 
                    target={block.type === 'address' || block.type === 'link' ? '_blank' : '_self'} 
                    aria-label={linkAriaLabel}
                    itemProp={semanticRole || undefined}
                    itemScope={semanticRole === 'workLocation' ? true : undefined}
                    itemType={semanticRole === 'workLocation' ? 'https://schema.org/Place' : undefined}
                    style={{ 
                        ...baseStyle, 
                        color: baseStyle.color, // Force Color
                        textDecoration: isPersonal ? 'line-through' : 'none', // Prevent blue underline
                    }} 
                    rel="noreferrer"
                >
                    <span
                        itemProp={semanticRole === 'workLocation' ? 'address' : undefined}
                        style={{ color: baseStyle.color, textDecoration: 'none' }}
                    >
                        {displayText}
                    </span>
                </a>
            </>
         );
     }

     // Use Table Rows for list mode to guarantee spacing; keep preview-item tightly fitted around the text
     if (isTableMode) {
         return (
             <tr>
                 <td style={{ ...styles.tdReset, paddingBottom: isName ? '4px' : '2px', fontFamily: data.fontFamily, lineHeight: baseStyle.lineHeight }}>
                     <span id={`preview-item-${block.id}`} style={{ display: 'inline-block', verticalAlign: 'top', lineHeight: baseStyle.lineHeight }}>
                         {inner}
                     </span>
                 </td>
             </tr>
         );
     }

     return (
         <div style={{ lineHeight: baseStyle.lineHeight }}>
             <span id={`preview-item-${block.id}`} style={{ display: 'inline-block', verticalAlign: 'top', lineHeight: baseStyle.lineHeight }}>
                 {inner}
             </span>
         </div>
     );
  };

  // UPDATED RenderBlocks: Returns a Table
  const RenderBlocks = () => (
      <table cellPadding="0" cellSpacing="0" border={0} style={{ width: '100%', borderCollapse: 'collapse', border: 0 }}>
          <tbody>
            {data.blocks.map((block, i) => (
                <RenderBlock key={block.id} block={block} index={i} isTableMode={true} />
            ))}
          </tbody>
      </table>
  );

  const Avatar = () => {
      const img = data.images.find(i => i.placement === 'avatar');
      if (!img || !img.isVisible) return null;
      return (
          <div id="preview-item-avatar" style={{ overflow: 'hidden', width: `${img.width}px`, height: `${img.width}px`, borderRadius: `${img.borderRadius}px`, opacity: isBulkMode ? 0.3 : 1, filter: isBulkMode ? 'grayscale(100%)' : 'none' }}>
            <img 
                src={img.url} 
                width={img.width} 
                height={img.width} 
                crossOrigin="anonymous"
                itemProp={aiMeta.enabled ? 'image' : undefined}
                style={{ width: '100%', height: '100%', display: 'block', objectFit: 'cover', border: 0 }} 
                alt={aiMeta.enabled ? aiMeta.avatarAlt : 'Avatar'} 
            />
          </div>
      );
  };

  const Banner = ({ place }: { place: 'banner-bottom' | 'banner-top' }) => {
      const img = data.images.find(i => i.placement === place);
      if (!img || !img.isVisible) return null;

      const bannerMeta = getBannerSemantics(img, aiMeta);
      const hasTextContent = Boolean(img.badgeText || img.title || img.text || img.buttonText) || img.type === 'banner';
      if (img.type !== 'banner' && !img.url && !hasTextContent) return null;
      const widthPx = `${img.width}px`;
      const heightPx = `${img.height || 200}px`;
      const marginStyle = {
          marginTop: place === 'banner-bottom' ? '15px' : '0',
          marginBottom: place === 'banner-top' ? '15px' : '0',
      };
      const borderRadius = { borderRadius: `${img.borderRadius}px` };
      const containerId = `preview-item-${place}`;

      // Fix for Apple Mail & Outlook: explicit pixel width on container & img (avoid max-width: 100% shrinking inside narrow Apple Mail Signatures pane)
      const wrapperStyle: React.CSSProperties = {
          position: 'relative', 
          width: widthPx,
          ...borderRadius, 
          backgroundColor: img.type === 'banner' ? (img.backgroundColor || '#1e293b') : 'transparent',
          overflow: 'hidden',
          lineHeight: '0', 
          fontSize: '0'
      };

      const overlayOpacity = img.url ? (img.overlayOpacity ?? 0) : 0;
      const align = img.textAlign || 'left';
      const btnBg = img.buttonColor || '#FFFFFF';
      const btnFg = img.buttonTextColor || '#0F172A';

      const renderTextBlocks = () => (
          <>
              {img.badgeText && (
                  <div style={{ marginBottom: '6px' }}>
                      <span
                          style={{
                              display: 'inline-block',
                              fontSize: '10px',
                              fontWeight: 700,
                              letterSpacing: '0.06em',
                              textTransform: 'uppercase',
                              padding: '2px 7px',
                              borderRadius: '999px',
                              backgroundColor: btnBg,
                              color: btnFg,
                              lineHeight: '1.2',
                          }}
                      >
                          {img.badgeText}
                      </span>
                  </div>
              )}
              {img.title && (
                  <div itemProp={bannerMeta.schemaType ? 'name' : undefined} style={{ fontWeight: 'bold', fontSize: '15px', lineHeight: '1.2', marginBottom: img.text ? '4px' : 0 }}>
                      {img.title}
                  </div>
              )}
              {img.text && (
                  <div itemProp={bannerMeta.schemaType ? 'description' : undefined} style={{ fontSize: '13px', opacity: 0.92, whiteSpace: 'pre-line', lineHeight: '1.2' }}>
                      {img.text}
                  </div>
              )}
              {img.buttonText && (
                  <div style={{ marginTop: '10px' }}>
                      <span
                          style={{
                              display: 'inline-block',
                              backgroundColor: btnBg,
                              color: btnFg,
                              fontSize: '11.5px',
                              fontWeight: 700,
                              padding: '5px 12px',
                              borderRadius: '6px',
                              lineHeight: '1.2',
                          }}
                      >
                          {img.buttonText}
                      </span>
                  </div>
              )}
          </>
      );

      const handleBannerImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
          const el = e.currentTarget;
          if (!el.dataset.corsFallback && img.url) {
              el.dataset.corsFallback = '1';
              el.removeAttribute('crossorigin');
              el.src = img.url;
          }
      };

      const isPureOriginalImage = Boolean(img.originalRatio && img.url && !hasTextContent && overlayOpacity === 0);

      // Explicit pixel widths directly on <img> prevent Apple Mail's narrow Signatures pane from shrinking banners
      const InnerContent = () => (
          isPureOriginalImage ? (
              <img
                  src={img.url}
                  width={img.width}
                  alt={aiMeta.enabled ? bannerMeta.alt : ''}
                  itemProp={bannerMeta.schemaType ? 'image' : undefined}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  onError={handleBannerImgError}
                  style={{
                      width: widthPx,
                      maxWidth: widthPx,
                      height: 'auto',
                      display: 'block',
                      border: 0,
                      borderRadius: `${img.borderRadius}px`,
                      filter: img.backgroundBlur ? `blur(${img.backgroundBlur}px)` : 'none',
                  }}
              />
          ) : !img.originalRatio ? (
              <div style={{ ...wrapperStyle, minHeight: heightPx }}>
                    {img.url && <div style={{ position: 'absolute', top: 0, left: 0, width: widthPx, height: '100%', zIndex: 0 }}>
                        <img src={img.url} width={img.width} height={img.height || 200} alt={aiMeta.enabled ? bannerMeta.alt : ''} itemProp={bannerMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" referrerPolicy="no-referrer" onError={handleBannerImgError} style={{ width: widthPx, maxWidth: widthPx, height: '100%', objectFit: 'cover', display: 'block', filter: img.backgroundBlur ? `blur(${img.backgroundBlur}px)` : 'none', transform: img.backgroundBlur ? 'scale(1.1)' : 'none', border: 0 }} />
                        {overlayOpacity > 0 && <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: `rgba(0,0,0,${overlayOpacity})` }} />}
                    </div>}
                    {hasTextContent && (
                        <div style={{ position: img.url ? 'absolute' : 'relative', top: img.url ? 0 : 'auto', left: 0, height: img.url ? '100%' : 'auto', width: '100%', zIndex: 1, padding: '16px 20px', color: img.textColor || 'inherit', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: align === 'center' ? 'center' : 'flex-start', textAlign: align, minHeight: heightPx, boxSizing: 'border-box', fontFamily: data.fontFamily, lineHeight: 'normal', fontSize: '14px' }}>
                            {renderTextBlocks()}
                        </div>
                    )}
              </div>
          ) : (
              <div style={wrapperStyle}>
                   {img.url ? (
                       <img src={img.url} width={img.width} alt={aiMeta.enabled ? bannerMeta.alt : ''} itemProp={bannerMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" referrerPolicy="no-referrer" onError={handleBannerImgError} style={{ width: widthPx, maxWidth: widthPx, height: 'auto', display: 'block', borderRadius: `${img.borderRadius}px`, filter: img.backgroundBlur ? `blur(${img.backgroundBlur}px)` : 'none', border: 0 }} />
                   ) : null}
                   {img.url && overlayOpacity > 0 && (
                       <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: `rgba(0,0,0,${overlayOpacity})`, pointerEvents: 'none' }} />
                   )}
                   {hasTextContent && (
                        <div style={{ position: img.url ? 'absolute' : 'relative', top: 0, left: 0, right: 0, bottom: img.url ? 0 : 'auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: align === 'center' ? 'center' : 'flex-start', textAlign: align, padding: '16px 20px', color: img.textColor || 'inherit', pointerEvents: 'none', fontFamily: data.fontFamily, lineHeight: 'normal', fontSize: '14px' }}>
                            {renderTextBlocks()}
                        </div>
                   )}
              </div>
          )
      );

      let finalLink = img.linkUrl;
      if (img.linkType === 'mailto' && img.mailtoEmail) {
          const params = new URLSearchParams();
          if (img.mailtoSubject) params.append('subject', img.mailtoSubject);
          if (img.mailtoBody) params.append('body', img.mailtoBody);
          const qs = params.toString();
          finalLink = `mailto:${img.mailtoEmail}${qs ? '?' + qs.replace(/\+/g, '%20') : ''}`;
      }

      return (
          <table
              id={containerId}
              cellPadding="0"
              cellSpacing="0"
              border={0}
              width={img.width}
              role={aiMeta.enabled ? 'region' : undefined}
              aria-label={aiMeta.enabled ? bannerMeta.ariaLabel : undefined}
              itemScope={bannerMeta.schemaType ? true : undefined}
              itemType={bannerMeta.schemaType}
              style={{ ...marginStyle, width: widthPx, borderCollapse: 'collapse', borderSpacing: 0, border: 0 }}
          >
              <tbody>
                  <tr>
                      <td style={{ padding: 0, border: 0, lineHeight: '0', fontSize: '0' }}>
                          {finalLink ? (
                              <a
                                  href={finalLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={aiMeta.enabled ? bannerMeta.ariaLabel : undefined}
                                  itemProp={bannerMeta.schemaType ? 'url' : undefined}
                                  style={{ display: 'block', textDecoration: 'none', border: 0, width: widthPx }}
                              >
                                  <InnerContent />
                              </a>
                          ) : <InnerContent />}
                      </td>
                  </tr>
              </tbody>
          </table>
      );
  };

  // --- Layout Engines ---

  const RenderCustomLayout = (isBusinessCard: boolean = false, isInteractive?: boolean) => {
      const interactive = isInteractive !== undefined 
          ? isInteractive 
          : (previewMode === 'signature' && data.templateId === 'custom');

      // Create a mapping of id -> content
      const items: Record<string, React.ReactNode> = {
          'avatar': <Avatar />,
          'socials': <RenderSocials />,
          'logos': <RenderCompanyLogos />,
          'newsletter': <RenderNewsletter />,
          'donation': <RenderDonation />
      };
      
      const topBanner = data.images.find(i => i.placement === 'banner-top');
      if (topBanner && topBanner.isVisible) items['banner-top'] = <Banner place="banner-top" />;

      const bottomBanner = data.images.find(i => i.placement === 'banner-bottom');
      if (bottomBanner && bottomBanner.isVisible) items['banner-bottom'] = <Banner place="banner-bottom" />;

      data.blocks.forEach(b => {
          items[b.id] = <RenderBlock block={b} />;
      });
      
      data.customMedias?.forEach((m, i) => {
          if (m.isVisible) {
              const heightStyle = m.originalRatio ? 'auto' : `${m.height || 200}px`;
              const objectFitStyle = m.originalRatio ? 'contain' : 'cover';
              const mediaMeta = getCustomMediaSemantics(m, aiMeta);

              let content;
              
              if (m.type === 'banner') {
                  if (!m.originalRatio) {
                      content = (
                        <div style={{ width: `${m.width}px`, minHeight: heightStyle, backgroundColor: m.backgroundColor, color: m.textColor, borderRadius: '8px', fontFamily: data.fontFamily, position: 'relative', overflow: 'hidden' }}>
                            {m.url && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0, overflow: 'hidden' }}>
                                <img src={m.url} alt={aiMeta.enabled ? mediaMeta.alt : ''} itemProp={mediaMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" style={{width:'100%', height:'100%', objectFit:'cover', filter: m.backgroundBlur ? `blur(${m.backgroundBlur}px)` : 'none', transform: 'scale(1.1)', border: 0, display: 'block'}} />
                            </div>}
                            <div style={{ position: m.url ? 'absolute' : 'relative', top: m.url ? 0 : 'auto', left: 0, width: '100%', height: m.url ? '100%' : 'auto', zIndex: 1, padding: '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: heightStyle, boxSizing: 'border-box' }}>
                                {m.title && <div itemProp={mediaMeta.schemaType ? 'name' : undefined} style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '4px' }}>{m.title}</div>}
                                {m.text && <div itemProp={mediaMeta.schemaType ? 'description' : undefined} style={{ fontSize: '13px', opacity: 0.9, whiteSpace: 'pre-line', lineHeight: '1.1' }}>{m.text}</div>}
                            </div>
                        </div>
                      );
                  } else {
                      content = (
                        <div style={{ width: `${m.width}px`, height: 'auto', backgroundColor: m.backgroundColor, color: m.textColor, borderRadius: '8px', fontFamily: data.fontFamily, position: 'relative', overflow: 'hidden' }}>
                            {m.url && <img src={m.url} alt={aiMeta.enabled ? mediaMeta.alt : ''} itemProp={mediaMeta.schemaType ? 'image' : undefined} crossOrigin="anonymous" style={{width:'100%', height:'auto', display:'block', filter: m.backgroundBlur ? `blur(${m.backgroundBlur}px)` : 'none', border: 0}} />}
                            <div style={{ position: m.url ? 'absolute' : 'relative', top: 0, left: 0, right: 0, bottom: m.url ? 0 : 'auto', zIndex: 1, padding: '12px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', pointerEvents: 'none' }}>
                                {m.title && <div itemProp={mediaMeta.schemaType ? 'name' : undefined} style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '4px' }}>{m.title}</div>}
                                {m.text && <div itemProp={mediaMeta.schemaType ? 'description' : undefined} style={{ fontSize: '13px', opacity: 0.9, whiteSpace: 'pre-line', lineHeight: '1.1' }}>{m.text}</div>}
                            </div>
                        </div>
                      );
                  }
              } else {
                  content = <div style={{ width: `${m.width}px`, height: heightStyle, borderRadius: '8px', overflow: 'hidden' }}>
                    <img src={m.url} alt={aiMeta.enabled ? mediaMeta.alt : ''} crossOrigin="anonymous" style={{width: '100%', height: '100%', objectFit: objectFitStyle, display:'block', filter: m.backgroundBlur ? `blur(${m.backgroundBlur}px)` : 'none', border: 0}} />
                  </div>;
              }
              
              items[`media-${i}`] = (
                <div
                  id={`preview-item-media-${i}`}
                  itemScope={mediaMeta.schemaType ? true : undefined}
                  itemType={mediaMeta.schemaType}
                  aria-label={aiMeta.enabled ? mediaMeta.ariaLabel : undefined}
                >
                  {content}
                </div>
              );
          }
      });

      let maxY = 150;
      const layoutData = isBusinessCard ? (data.businessCardCustomLayout || data.customLayout) : data.customLayout;
      Object.values(layoutData).forEach((pos: {x: number, y: number}) => {
           if (pos.y > maxY) maxY = pos.y;
       });

      const renderList: React.ReactNode[] = [];
      const allKeys = [...Object.keys(items)];
      
      allKeys.forEach(id => {
          const content = items[id];
          if (!content) return; 
          const pos = layoutData[id] || { x: 0, y: 0 };
          const isSelected = interactive && selectedItems.includes(id);

          renderList.push(
              <div 
                  key={id}
                  onMouseDown={interactive ? (e) => handleMouseDown(e, id) : undefined}
                  style={{
                      position: 'absolute',
                      left: `${pos.x}px`,
                      top: `${pos.y}px`,
                      cursor: interactive ? 'move' : 'default',
                      zIndex: isSelected || (interactive && draggingItem === id) ? 10 : 1,
                      userSelect: 'none',
                      whiteSpace: 'nowrap'
                  }}
                  className={interactive ? `group/item hover:ring-1 hover:ring-primary/50 rounded ${isSelected ? 'ring-2 ring-primary ring-offset-2' : ''}` : ''}
              >
                  {content}
                  {interactive && selectedItems.length > 1 && isSelected && (
                      <div className="absolute -top-2 -right-2 w-4 h-4 bg-primary text-white text-[10px] flex items-center justify-center rounded-full shadow-sm">
                          {selectedItems.indexOf(id) + 1}
                      </div>
                  )}
              </div>
          );
      });

      return (
          <div style={{ ...styles.wrapper, position: 'relative', height: isBusinessCard ? '260px' : `${maxY + 200}px`, width: isBusinessCard ? '400px' : 'auto', minWidth: isBusinessCard ? '400px' : '600px', overflow: 'hidden' }}>
              {renderList}
          </div>
      );
  };

  const renderContent = () => {
    const isAvatarVisible = data.images.find(i => i.placement === 'avatar')?.isVisible;

    if (data.templateId === 'custom') {
        return RenderCustomLayout(previewMode === 'businessCard');
    }

    const FooterItems = () => (<>
        <RenderDonation />
        <RenderCompanyLogos />
        <RenderCustomMedias />
    </>);

    switch (data.templateId) {
        case 'association':
        case 'lieu':
            return (
                <div style={{ ...styles.wrapper, fontFamily: data.fontFamily }}>
                    {/* Removed width='100%' to fix avatar pushing to far right on Desktop */}
                    <table cellPadding="0" cellSpacing="0" border={0} style={{ ...styles.tableReset, width: 'auto' }}>
                        <tbody>
                            <tr>
                                <td style={{ ...styles.tdReset, verticalAlign: 'middle' }}>
                                    <RenderBlocks />
                                    <RenderSocials />
                                </td>
                                {isAvatarVisible && (<td style={{ ...styles.tdReset, verticalAlign: 'middle', paddingLeft: '30px' }}><Avatar /></td>)}
                            </tr>
                        </tbody>
                    </table>
                    <FooterItems />
                </div>
            );
        case 'sidebar':
            return (
                <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (<td style={{ ...styles.tdReset, verticalAlign: 'top', paddingRight: '15px', borderRight: `${data.sidebarWidth || 4}px solid ${data.primaryColor}` }}><Avatar /></td>)}
                            <td style={{ ...styles.tdReset, verticalAlign: 'top', paddingLeft: isAvatarVisible ? '15px' : '0' }}>
                                <div style={styles.wrapper}><RenderBlocks /><RenderSocials /><FooterItems /></div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            );
        case 'classic':
            return (
                <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (<td style={{ ...styles.tdReset, verticalAlign: 'top', paddingRight: '20px' }}><Avatar /></td>)}
                            <td style={{ ...styles.tdReset, verticalAlign: 'top' }}>
                                <div style={styles.wrapper}><RenderBlocks /><div style={{ height: '1px', background: '#ddd', width: '100%', margin: '10px 0' }} /><RenderSocials /><FooterItems /></div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            );
        case 'modern':
            return (
                <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (
                                <td style={{ ...styles.tdReset, verticalAlign: 'top', paddingRight: '20px' }}>
                                    <Avatar />
                                </td>
                            )}
                            <td style={{ ...styles.tdReset, verticalAlign: 'top' }}>
                                <div style={styles.wrapper}>
                                    <div style={{ marginBottom: '5px' }}>
                                        {/* Since RenderBlock is now a TR/TD by default, we need to adapt for Modern if we want specific stacking */}
                                        <table cellPadding="0" cellSpacing="0" border={0}><tbody>
                                            {data.blocks.slice(0, 2).map((block, i) => <RenderBlock key={block.id} block={block} index={i} isTableMode={true} />)}
                                        </tbody></table>
                                    </div>
                                    <div style={{ borderTop: `2px solid ${data.primaryColor}`, paddingTop: '8px', marginTop: '8px' }}>
                                         <table cellPadding="0" cellSpacing="0" border={0}><tbody>
                                            {data.blocks.slice(2).map((block, i) => <RenderBlock key={block.id} block={block} index={i+2} isTableMode={true} />)}
                                         </tbody></table>
                                    </div>
                                    <RenderSocials /><FooterItems />
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            );
        case 'horizontal':
            return (
                 <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (
                                <td style={{ ...styles.tdReset, verticalAlign: 'middle', paddingRight: '20px' }}>
                                    <Avatar />
                                </td>
                            )}
                            {isAvatarVisible && (
                                <td style={{ ...styles.tdReset, verticalAlign: 'middle', borderRight: '1px solid #ddd', height: '60px' }}>
                                    {/* Divider */}
                                </td>
                            )}
                            <td style={{ ...styles.tdReset, verticalAlign: 'middle', paddingLeft: isAvatarVisible ? '20px' : '0' }}>
                                <div style={styles.wrapper}>
                                    <div style={{ fontWeight: 'bold', fontSize: '1.2em', color: data.primaryColor, marginBottom: '2px', fontFamily: data.fontFamily, lineHeight: '1.2' }}>
                                         <span
                                             id={`preview-item-${data.blocks.find(b => b.label === 'Nom Complet' || b.id === 'b1')?.id || 'b1'}`}
                                             itemProp={aiMeta.enabled ? 'name' : undefined}
                                             style={{ display: 'inline-block', lineHeight: '1.2' }}
                                         >
                                             {data.blocks.find(b => b.label === 'Nom Complet' || b.id === 'b1')?.value}
                                         </span>
                                    </div>
                                    <div style={{ fontSize: '0.9em', opacity: 0.8, marginBottom: '6px', fontFamily: data.fontFamily, lineHeight: '1.3' }}>
                                         <span
                                             id={`preview-item-${data.blocks.find(b => b.label === 'Poste' || b.id === 'b2')?.id || 'b2'}`}
                                             itemProp={aiMeta.enabled ? 'jobTitle' : undefined}
                                             style={{ display: 'inline-block', lineHeight: '1.3' }}
                                         >
                                             {data.blocks.find(b => b.label === 'Poste' || b.id === 'b2')?.value}
                                         </span>
                                    </div>
                                    
                                    {/* Inline Contact Info */}
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', fontSize: '0.85em' }}>
                                        {data.blocks.filter(b => b.id !== 'b1' && b.id !== 'b2').map((block, i) => (
                                            <span key={block.id} style={{ display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                                                <RenderBlock block={{...block, displayLabel: false}} index={i} />
                                                <span style={{ marginLeft: '10px', color: '#ccc' }}>|</span>
                                            </span>
                                        ))}
                                        <RenderSocials />
                                    </div>
                                    <FooterItems />
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            );
        case 'compact':
             return (
                 <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (
                                <td style={{ ...styles.tdReset, verticalAlign: 'middle', paddingRight: '15px' }}>
                                    <Avatar />
                                </td>
                            )}
                            {/* Content with Left Border */}
                            <td style={{ ...styles.tdReset, verticalAlign: 'top', borderLeft: `2px solid ${data.primaryColor}`, paddingLeft: '15px' }}>
                                <div style={{ ...styles.wrapper, fontFamily: data.fontFamily }}>
                                    {/* Identity */}
                                    <div style={{ marginBottom: '6px' }}>
                                        <div>
                                            <span
                                                id={`preview-item-${data.blocks[0]?.id || 'b1'}`}
                                                itemProp={aiMeta.enabled ? 'name' : undefined}
                                                style={{ display: 'inline-block', fontWeight: 700, fontSize: '15px', lineHeight: '1.25', color: data.secondaryColor, fontFamily: data.fontFamily }}
                                            >
                                                {data.blocks[0]?.value}
                                            </span>
                                        </div>
                                        <div>
                                            <span
                                                id={`preview-item-${data.blocks[1]?.id || 'b2'}`}
                                                itemProp={aiMeta.enabled ? 'jobTitle' : undefined}
                                                style={{ display: 'inline-block', fontSize: '11px', lineHeight: '1.3', fontWeight: 600, color: data.primaryColor, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: data.fontFamily }}
                                            >
                                                {data.blocks[1]?.value}
                                            </span>
                                        </div>
                                    </div>
                                    
                                    {/* Contact Info - Stacked compact via table */}
                                    <table cellPadding="0" cellSpacing="0" border={0}><tbody>
                                        {data.blocks.slice(2).map((block, i) => (
                                            <RenderBlock key={block.id} block={{...block, displayLabel: true}} index={i} isTableMode={true} />
                                        ))}
                                    </tbody></table>

                                    {/* Socials */}
                                    <RenderSocials />
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
             );
         case 'split':
             return (
                <table cellPadding="0" cellSpacing="0" border={0} style={styles.tableReset}>
                    <tbody>
                        <tr>
                            {isAvatarVisible && (
                                <td style={{ ...styles.tdReset, verticalAlign: 'middle', paddingRight: '20px', textAlign: 'right' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                        <Avatar />
                                        <RenderSocials />
                                    </div>
                                </td>
                            )}
                            <td style={{ ...styles.tdReset, verticalAlign: 'middle', borderLeft: `3px solid ${data.primaryColor}`, paddingLeft: '20px' }}>
                                <div style={styles.wrapper}>
                                    <RenderBlocks />
                                    <FooterItems />
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
             );
        default:
             return (
                <div style={styles.wrapper}>
                    <RenderBlocks /><RenderSocials /><FooterItems />
                </div>
             );
    }
  };

  return (
    <div
      data-tour="preview-area"
      className={
        isExpanded && previewMode === 'signature'
          ? 'fixed inset-0 top-20 z-30 bg-[#F5F5F7]/95 backdrop-blur-2xl flex flex-col overflow-hidden'
          : 'flex-1 flex flex-col h-full bg-transparent relative overflow-hidden'
      }
      onClick={handleBackgroundClick}
    >

        {/* Sticky Rulers for Custom Mode (Signature Only) */}
        {previewMode === 'signature' && data.templateId === 'custom' && (
            <>
                <div className="absolute top-0 left-10 right-0 z-40 h-6">
                    <Ruler type="h" onMouseDown={(e) => handleRulerMouseDown(e, 'h')} />
                </div>
                <div className="absolute top-6 bottom-0 left-0 z-40 w-6">
                    <Ruler type="v" onMouseDown={(e) => handleRulerMouseDown(e, 'v')} />
                </div>
            </>
        )}

        {/* Custom Mode Left Sidebar Tools (Signature Only) */}
        {previewMode === 'signature' && data.templateId === 'custom' && (
            <div className="absolute top-10 left-8 z-40 flex flex-col gap-2">
                <button 
                    onClick={(e) => { e.stopPropagation(); setShowGrid(!showGrid); }}
                    className={`p-2 rounded-lg shadow-sm border transition-all flex items-center justify-center ${showGrid ? 'bg-primary text-white border-primary' : 'bg-white text-slate-500 border-slate-200'}`}
                    title="Afficher la grille"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="3" y1="15" x2="21" y2="15"></line><line x1="9" y1="3" x2="9" y2="21"></line><line x1="15" y1="3" x2="15" y2="21"></line></svg>
                </button>
                <button 
                    onClick={(e) => { e.stopPropagation(); addTextItem(); }}
                    className="p-2 rounded-lg shadow-sm border bg-white text-slate-500 border-slate-200 hover:text-primary hover:border-primary font-serif font-bold text-xl flex items-center justify-center h-[38px]"
                    title="Ajouter du texte"
                >
                    T
                </button>
                <div className="mt-2 text-[9px] text-slate-400 text-center font-medium bg-white/50 rounded p-1">
                    SHIFT + Click<br/>Multi-select
                </div>
            </div>
        )}

        {/* Floating Context Toolbar (Signature Only) */}
        {previewMode === 'signature' && data.templateId === 'custom' && selection && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 animate-pop">
                <div className="bg-white/90 backdrop-blur-xl border border-white/20 shadow-2xl rounded-2xl p-2 flex items-center gap-2 ring-1 ring-black/5">
                    
                    {/* Duplicate Button (Only for blocks) */}
                    {selection.type === 'block' && (
                        <button 
                            onClick={(e) => { e.stopPropagation(); duplicateItem(); }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                            title="Dupliquer"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                        </button>
                    )}
                    <div className="w-px h-6 bg-slate-200 mx-1"></div>

                    {/* Text Tools */}
                    {selection.type === 'block' && (
                        <>
                            <button onClick={() => updateSelectedItem('isBold', !selection.data.isBold)} className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold transition-colors ${selection.data.isBold ? 'bg-slate-900 text-white' : 'hover:bg-slate-100 text-slate-700'}`}>B</button>
                            <button onClick={() => updateSelectedItem('isItalic', !selection.data.isItalic)} className={`w-8 h-8 rounded-lg flex items-center justify-center italic transition-colors ${selection.data.isItalic ? 'bg-slate-900 text-white' : 'hover:bg-slate-100 text-slate-700'}`}>I</button>
                            <button onClick={() => updateSelectedItem('isUppercase', !selection.data.isUppercase)} className={`w-8 h-8 rounded-lg flex items-center justify-center font-medium text-xs transition-colors ${selection.data.isUppercase ? 'bg-slate-900 text-white' : 'hover:bg-slate-100 text-slate-700'}`}>TT</button>
                            <div className="w-px h-6 bg-slate-200 mx-1"></div>
                            <div className="flex items-center gap-2 px-2">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Taille</span>
                                <input type="range" min="10" max="40" value={selection.data.fontSize || (selection.data.isBold ? 15 : 13)} onChange={(e) => updateSelectedItem('fontSize', parseInt(e.target.value))} className="w-20 accent-slate-900" />
                            </div>
                            <div className="w-px h-6 bg-slate-200 mx-1"></div>
                            <div className="flex items-center gap-1">
                                <button onClick={() => updateSelectedItem('color', 'primary')} className="w-6 h-6 rounded-full bg-primary ring-1 ring-slate-200"></button>
                                <button onClick={() => updateSelectedItem('color', 'secondary')} className="w-6 h-6 rounded-full bg-slate-800 ring-1 ring-slate-200"></button>
                            </div>
                        </>
                    )}

                    {/* Avatar Tools */}
                    {selection.type === 'image' && (
                        <>
                            <div className="flex items-center gap-2 px-2">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Taille</span>
                                <input type="range" min="20" max="600" value={selection.data.width} onChange={(e) => updateSelectedItem('width', parseInt(e.target.value))} className="w-24 accent-slate-900" />
                            </div>
                            <div className="w-px h-6 bg-slate-200 mx-1"></div>
                            <div className="flex items-center gap-2 px-2">
                                <span className="text-[10px] text-slate-400 font-bold uppercase">Arrondi</span>
                                <input type="range" min="0" max="100" value={selection.data.borderRadius} onChange={(e) => updateSelectedItem('borderRadius', parseInt(e.target.value))} className="w-24 accent-slate-900" />
                            </div>
                        </>
                    )}

                    {/* Custom Media / Newsletter Tools (Width Only) */}
                    {(selection.type === 'media' || selection.type === 'newsletter') && (
                        <div className="flex items-center gap-2 px-2">
                            <span className="text-[10px] text-slate-400 font-bold uppercase">Largeur</span>
                            <input type="range" min="50" max="600" value={selection.data.width || 350} onChange={(e) => updateSelectedItem('width', parseInt(e.target.value))} className="w-32 accent-slate-900" />
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* Scrollable Canvas Area */}
        {(() => {
            const isCustomSignature = previewMode === 'signature' && data.templateId === 'custom';
            const userScale = data.scale || 1;
            const padX = viewportSize.width > 0 && viewportSize.width < 640 ? 28 : 56;
            const padY = viewportSize.height > 0 && viewportSize.height < 520 ? 36 : 76;
            const availableW = Math.max(220, viewportSize.width - padX);
            const availableH = Math.max(200, viewportSize.height - padY);
            const maxAuto = isExpanded ? 1.65 : 1.18;
            const headroomW = isExpanded ? 0.92 : 0.84;
            const headroomH = isExpanded ? 0.9 : 0.82;

            let fitScale = 1;
            if (!isCustomSignature && !isBulkMode && viewportSize.width > 0 && naturalSize.width > 0) {
                const targetW = naturalSize.width * userScale;
                const targetH = naturalSize.height * userScale;
                const widthFit = (availableW * headroomW) / targetW;
                const heightFit = (availableH * headroomH) / targetH;
                if (targetW <= availableW * headroomW && targetH <= availableH * headroomH) {
                    fitScale = Math.max(0.35, Math.min(maxAuto, widthFit, heightFit));
                } else {
                    fitScale = Math.max(0.35, Math.min(1, widthFit, Math.max(0.62, heightFit)));
                }
            }

            const activeFit = (!isCustomSignature && !isBulkMode && previewZoom !== null) ? previewZoom : fitScale;
            const effectiveScale = userScale * activeFit;
            const hasScaledDimensions = !isCustomSignature && naturalSize.width > 0 && naturalSize.height > 0;
            const scaledBoxWidth = hasScaledDimensions ? Math.round(naturalSize.width * effectiveScale) : undefined;
            const scaledBoxHeight = hasScaledDimensions ? Math.round(naturalSize.height * effectiveScale) : undefined;

            const adjustZoom = (delta: number) => {
                const base = previewZoom !== null ? previewZoom : fitScale;
                const next = Math.min(2.2, Math.max(0.4, Math.round((base + delta) * 10) / 10));
                setPreviewZoom(next);
            };

            return (
                <>
                {previewMode === 'signature' && !isBulkMode && (
                    <div
                        className="absolute top-3 right-3 sm:top-4 sm:right-4 z-40 flex items-center gap-1 bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-xl p-1 shadow-sm"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {!isCustomSignature && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => adjustZoom(-0.1)}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                                    title="Réduire l'aperçu"
                                >
                                    <Minus size={13} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewZoom(null)}
                                    className={`px-2 h-7 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                        previewZoom === null ? 'text-slate-600 hover:bg-slate-100' : 'bg-slate-900 text-white'
                                    }`}
                                    title="Ajuster automatiquement à l'écran"
                                >
                                    {previewZoom === null ? `Auto (${Math.round(activeFit * 100)}%)` : `${Math.round(activeFit * 100)}%`}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => adjustZoom(0.1)}
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                                    title="Grossir l'aperçu"
                                >
                                    <Plus size={13} />
                                </button>
                                <div className="w-px h-4 bg-slate-200 mx-0.5" />
                            </>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsExpanded(prev => !prev)}
                            className={`px-2.5 h-7 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isExpanded ? 'bg-slate-900 text-white hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                            }`}
                            title={isExpanded ? 'Réduire la zone d’aperçu' : 'Agrandir la zone d’aperçu'}
                        >
                            {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                            <span>{isExpanded ? 'Réduire' : 'Agrandir'}</span>
                        </button>
                    </div>
                )}
                <div
                    ref={scrollAreaRef}
                    className={`flex-1 h-full min-h-0 overflow-auto relative flex flex-col ${
                        previewMode === 'businessCard'
                            ? 'p-0 mt-0 ml-0 items-center'
                            : isCustomSignature
                                ? 'p-4 sm:p-6 mt-6 ml-6 pb-16 lg:pb-12'
                                : 'p-3 sm:p-6 lg:p-8 mt-0 ml-0 pb-16 lg:pb-12'
                    }`}
                >
                    {previewMode === 'businessCard' ? (
                        <BusinessCardPreview data={data} renderCustomLayout={() => RenderCustomLayout(true, false)} onChange={onChange} />
                    ) : (
                        <div className="m-auto flex flex-col items-center">
                            <div
                                className={`relative inline-block ${isCustomSignature ? 'p-6' : ''}`}
                                style={
                                    scaledBoxWidth && scaledBoxHeight
                                        ? { width: `${scaledBoxWidth}px`, height: `${scaledBoxHeight}px` }
                                        : undefined
                                }
                            >
                                {/* Grid Overlay inside the canvas area */}
                                {isCustomSignature && showGrid && (
                                    <div
                                        className="absolute inset-0 pointer-events-none z-0 opacity-20"
                                        style={{
                                            backgroundImage: `linear-gradient(to right, #ccc 1px, transparent 1px), linear-gradient(to bottom, #ccc 1px, transparent 1px)`,
                                            backgroundSize: '10px 10px',
                                            margin: '24px'
                                        }}
                                    />
                                )}

                                {/* Guides Overlay */}
                                {isCustomSignature && guides.map(guide => (
                                    <div
                                        key={guide.id}
                                        onMouseDown={(e) => handleGuideMouseDown(e, guide.id)}
                                        className="absolute z-20 group"
                                        style={{
                                            left: guide.type === 'v' ? `${guide.pos + 24}px` : '24px',
                                            top: guide.type === 'h' ? `${guide.pos + 24}px` : '24px',
                                            width: guide.type === 'v' ? '1px' : 'calc(100% - 48px)',
                                            height: guide.type === 'h' ? '1px' : 'calc(100% - 48px)',
                                            backgroundColor: '#3b82f6',
                                            cursor: guide.type === 'v' ? 'col-resize' : 'row-resize',
                                        }}
                                    >
                                        <button
                                            onClick={(e) => {e.stopPropagation(); removeGuide(guide.id)}}
                                            className="absolute bg-blue-500 text-white w-4 h-4 text-[10px] flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 -translate-x-1/2 -translate-y-1/2"
                                            style={{ left: guide.type === 'h' ? '0px' : '0', top: guide.type === 'v' ? '0px' : '0' }}
                                        >×</button>
                                    </div>
                                ))}

                                <div
                                    ref={containerRef}
                                    id="signature-preview-container"
                                    onClick={handlePreviewItemClick}
                                    role={aiMeta.enabled ? 'contentinfo' : undefined}
                                    aria-label={aiMeta.enabled ? aiMeta.rootAriaLabel : undefined}
                                    itemScope={aiMeta.enabled ? true : undefined}
                                    itemType={aiMeta.enabled ? 'https://schema.org/Person' : undefined}
                                    className={`bg-white transition-shadow duration-300 rounded-2xl shadow-xl hover:shadow-2xl ${
                                        !isCustomSignature && !isBulkMode && onNavigateToEditor
                                            ? 'signature-interactive-preview'
                                            : ''
                                    } ${
                                        isCustomSignature
                                            ? 'p-6 lg:p-12 min-w-[600px] min-h-[400px]'
                                            : 'p-5 sm:p-8 lg:p-10 w-max'
                                    }`}
                                    style={{
                                        transform: effectiveScale !== 1 ? `scale(${effectiveScale})` : 'none',
                                        transformOrigin: 'top left',
                                        minWidth: !isCustomSignature ? '460px' : undefined,
                                        maxWidth: !isCustomSignature ? '680px' : undefined,
                                    }}
                                >
                                    {/* Banners are now handled inside RenderCustomLayout for custom mode */}
                                    {!isCustomSignature && <Banner place="banner-top" />}
                                    {renderContent()}
                                    {!isCustomSignature && <Banner place="banner-bottom" />}
                                    {/* Render newsletter if NOT in custom mode */}
                                    {!isCustomSignature && <RenderNewsletter />}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                </>
            );
        })()}
        
        <div className="text-center pb-24 lg:pb-4 text-xs text-slate-400 absolute bottom-0 left-0 w-full pointer-events-none">
            {previewMode === 'businessCard' ? (
                <div className="flex flex-col items-center gap-0.5">
                    <span className="font-semibold text-slate-500">Aperçu Carte de Visite</span>
                    <span className="text-[11px] text-slate-400">Cliquez sur une face pour zoomer & éditer directement</span>
                </div>
            ) : data.templateId === 'custom' ? (
                "Mode Personnalisé" 
            ) : (
                "Aperçu en temps réel"
            )}
        </div>

        {/* Export Card Modal */}
        {showExportCardModal && setShowExportCardModal && (
            <ExportCardModal
                data={data}
                onClose={() => setShowExportCardModal(false)}
                renderCustomLayout={() => RenderCustomLayout(true, false)}
            />
        )}
    </div>
  );
};
