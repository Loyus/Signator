import React, { useState, useRef } from 'react';
import { SignatureData, CompanyLogo } from '../types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { getEffectiveLogoLayout, getLogoDimensions, getDefaultFreePosition } from './Editor/versoLogoLayout';
import { getBusinessCardLogoUrl } from './Editor/logoPresets';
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
} from './Editor/businessCardLayout';

interface ExportCardModalProps {
  data: SignatureData;
  onClose: () => void;
  renderCustomLayout?: () => React.ReactNode;
}

export const ExportCardModal: React.FC<ExportCardModalProps> = ({ data, onClose, renderCustomLayout }) => {
  const [bleed, setBleed] = useState(true);
  const [cropMarks, setCropMarks] = useState(true);
  const [paperFormat, setPaperFormat] = useState<'a4' | 'a3'>('a4');
  const [dpi, setDpi] = useState<number>(300);
  const [layoutMode, setLayoutMode] = useState<'single' | 'grid'>('grid');
  const [previewTab, setPreviewTab] = useState<'recto' | 'verso'>('recto');
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [isExporting, setIsExporting] = useState(false);

  const bleedPad = bleed ? 14 : 0;
  const containerW = bleed ? 428 : 400;
  const containerH = bleed ? 288 : 260;

  const rectoRef = useRef<HTMLDivElement>(null);
  const versoRef = useRef<HTMLDivElement>(null);

  const nameBlock = data.blocks.find((b: any) => b.label === 'Nom Complet' || b.id === 'b1');
  const roleBlock = data.blocks.find((b: any) => b.label === 'Poste' || b.id === 'b2');
  const isNameVisible = Boolean(nameBlock && (nameBlock.isBusinessCardVisible ?? nameBlock.isVisible));
  const isRoleVisible = Boolean(roleBlock && (roleBlock.isBusinessCardVisible ?? roleBlock.isVisible));
  const otherBlocks = data.blocks.filter((b: any) => b.id !== 'b1' && b.id !== 'b2' && (b.isBusinessCardVisible ?? b.isVisible));
  const avatar = data.images.find((i: any) => i.placement === 'avatar');
  const isAvatarVisible = Boolean(avatar && (avatar.isBusinessCardVisible ?? avatar.isVisible) && avatar.url);

  // Get available logos (static only for print)
  const availableLogos = (data.logos || [])
    .map(l => {
      const staticUrl = getBusinessCardLogoUrl(l);
      return staticUrl ? { ...l, url: staticUrl } : null;
    })
    .filter((l): l is CompanyLogo => l !== null);
  
  // Determine which logos to show on the back
  const selectedBackLogos = React.useMemo(() => {
    if (data.businessCardBackLogo === 'none') return [];
    if (data.businessCardBackLogos && data.businessCardBackLogos.length > 0) {
      return availableLogos.filter((l: any) => data.businessCardBackLogos!.includes(l.id));
    }
    if (data.businessCardBackLogo && data.businessCardBackLogo !== 'none') {
      const found = availableLogos.find((l: any) => l.id === data.businessCardBackLogo);
      if (found) return [found];
    }
    return availableLogos.length > 0 ? [availableLogos[0]] : [];
  }, [data.businessCardBackLogo, data.businessCardBackLogos, availableLogos]);

  const resolvedPositions = React.useMemo(
    () => computeBusinessCardPositions(data),
    [data]
  );

  // Position & dimension getter matching BusinessCardPreview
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
        width: 280
      };
    }
    switch (id) {
      case 'b1': return { x: DEFAULT_LEFT_X, y: DEFAULT_TOP_Y, width: 280 };
      case 'b2': return { x: DEFAULT_LEFT_X, y: 52, width: 280 };
      case 'avatar': return { x: DEFAULT_AVATAR_X, y: DEFAULT_AVATAR_Y, width: DEFAULT_AVATAR_SIZE };
      case 'logos': return { x: DEFAULT_LEFT_X, y: 220, width: 140 };
      case 'socials': return { x: DEFAULT_LEFT_X, y: 195, width: 140 };
      default: return { x: DEFAULT_LEFT_X, y: 150 + (index - 2) * 17, width: 348 };
    }
  };

  // Combined custom card images matching BusinessCardPreview
  const allCardImages = React.useMemo(() => {
    const map = new Map<string, any>();
    const hiddenMediaIds = new Set<string>();
    (data.customMedias || []).forEach((m: any) => {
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
    (data.businessCardImages || []).forEach((img: any) => {
      if (hiddenMediaIds.has(img.id)) return;
      const existing = map.get(img.id);
      map.set(img.id, { ...(existing || {}), ...img });
    });
    return Array.from(map.values());
  }, [data.businessCardImages, data.customMedias]);

  const rectoCustomImages = allCardImages.filter((img: any) => img.side === 'recto' || !img.side);
  const versoCustomImages = allCardImages.filter((img: any) => img.side === 'verso');

  const handleExportPDF = async () => {
    if (!rectoRef.current || !versoRef.current) return;
    setIsExporting(true);
    try {
      // Ensure all custom fonts and font faces are 100% loaded before rendering canvas
      if (document.fonts) {
        await document.fonts.ready;
      }
      // Small pause to guarantee accurate layout box calculations in the browser
      await new Promise(resolve => setTimeout(resolve, 60));

      const scaleMap: Record<number, number> = { 72: 1, 150: 2, 300: 4, 600: 8 };
      const scale = scaleMap[dpi] || 4;
      const canvasOptions = { 
        scale, 
        useCORS: true, 
        backgroundColor: null,
        logging: false,
        letterRendering: true,
      };
      
      const rectoCanvas = await html2canvas(rectoRef.current, canvasOptions);
      const versoCanvas = await html2canvas(versoRef.current, canvasOptions);

      const quality = dpi >= 300 ? 1.0 : 0.8;
      const rectoImg = rectoCanvas.toDataURL('image/jpeg', quality);
      const versoImg = versoCanvas.toDataURL('image/jpeg', quality);

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: paperFormat });
      const cardWidth = bleed ? 91 : 85;
      const cardHeight = bleed ? 61 : 55;
      const bleedOffset = bleed ? 3 : 0;
      
      const pageWidth = paperFormat === 'a3' ? 297 : 210;
      const pageHeight = paperFormat === 'a3' ? 420 : 297;

      const drawAllCropMarks = (startX: number, startY: number, cols: number, rows: number, cardWidth: number, cardHeight: number) => {
        if (!cropMarks) return;
        const markLength = 5;
        const offset = 2; // Distance from the bleed edge into margins
        pdf.setDrawColor(0, 0, 0);
        pdf.setLineWidth(0.2);

        const gridW = cols * cardWidth;
        const gridH = rows * cardHeight;

        // Cutting coordinates on the sheet
        const rawVCuts: number[] = [];
        for (let col = 0; col < cols; col++) {
          rawVCuts.push(startX + col * cardWidth + bleedOffset); // Left cut
          rawVCuts.push(startX + col * cardWidth + cardWidth - bleedOffset); // Right cut
        }

        const rawHCuts: number[] = [];
        for (let row = 0; row < rows; row++) {
          rawHCuts.push(startY + row * cardHeight + bleedOffset); // Top cut
          rawHCuts.push(startY + row * cardHeight + cardHeight - bleedOffset); // Bottom cut
        }

        // Deduplicate cutting lines that coincide (e.g. adjacent edges when bleed = 0)
        const dedupe = (cuts: number[]) => {
          const sorted = [...cuts].sort((a, b) => a - b);
          const result: number[] = [];
          for (const val of sorted) {
            if (result.length === 0 || Math.abs(val - result[result.length - 1]) > 0.1) {
              result.push(val);
            }
          }
          return result;
        };

        const vCuts = dedupe(rawVCuts);
        const hCuts = dedupe(rawHCuts);

        // Outer crop marks in sheet margins ONLY (never inside or across the cards!)
        vCuts.forEach(x => {
          // Top margin
          pdf.line(x, startY - offset, x, startY - offset - markLength);
          // Bottom margin
          pdf.line(x, startY + gridH + offset, x, startY + gridH + offset + markLength);
        });

        hCuts.forEach(y => {
          // Left margin
          pdf.line(startX - offset, y, startX - offset - markLength, y);
          // Right margin
          pdf.line(startX + gridW + offset, y, startX + gridW + offset + markLength, y);
        });
      };

      const drawPage = (imgData: string, isVerso: boolean) => {
        let cols = 1;
        let rows = 1;
        
        if (layoutMode === 'grid') {
            cols = Math.floor(pageWidth / cardWidth);
            rows = Math.floor(pageHeight / cardHeight);
        }

        const startX = (pageWidth - (cardWidth * cols)) / 2;
        const startY = (pageHeight - (cardHeight * rows)) / 2;

        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const actualCol = isVerso && cols > 1 ? (cols - 1 - col) : col;
            const x = startX + actualCol * cardWidth;
            const y = startY + row * cardHeight;
            pdf.addImage(imgData, 'JPEG', x, y, cardWidth, cardHeight);
          }
        }
        
        drawAllCropMarks(startX, startY, cols, rows, cardWidth, cardHeight);
      };

      drawPage(rectoImg, false);
      pdf.addPage();
      drawPage(versoImg, true);
      pdf.save(`cartes_de_visite_${paperFormat.toUpperCase()}_${dpi}dpi.pdf`);
      onClose();
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Une erreur est survenue lors de la génération du PDF.");
    } finally {
      setIsExporting(false);
    }
  };

  // Sheet preview geometry calculations
  const previewPageW = paperFormat === 'a3' ? 297 : 210;
  const previewPageH = paperFormat === 'a3' ? 420 : 297;
  const previewCardW = bleed ? 91 : 85;
  const previewCardH = bleed ? 61 : 55;
  const previewBleedOffset = bleed ? 3 : 0;

  const previewCols = layoutMode === 'grid' ? Math.floor(previewPageW / previewCardW) : 1;
  const previewRows = layoutMode === 'grid' ? Math.floor(previewPageH / previewCardH) : 1;
  const previewTotalCards = previewCols * previewRows;

  // Visual sheet scale in modal
  const sheetH = 340; // px
  const sheetScale = sheetH / previewPageH;
  const sheetW = Math.round(previewPageW * sheetScale); // ~240px

  const miniCardW = previewCardW * sheetScale;
  const miniCardH = previewCardH * sheetScale;
  const miniGridW = previewCols * miniCardW;
  const miniGridH = previewRows * miniCardH;
  const miniStartX = (sheetW - miniGridW) / 2;
  const miniStartY = (sheetH - miniGridH) / 2;
  const miniBleedOffset = previewBleedOffset * sheetScale;

  const previewRawVCuts: number[] = [];
  for (let c = 0; c < previewCols; c++) {
    previewRawVCuts.push(miniStartX + c * miniCardW + miniBleedOffset);
    previewRawVCuts.push(miniStartX + c * miniCardW + miniCardW - miniBleedOffset);
  }
  const previewRawHCuts: number[] = [];
  for (let r = 0; r < previewRows; r++) {
    previewRawHCuts.push(miniStartY + r * miniCardH + miniBleedOffset);
    previewRawHCuts.push(miniStartY + r * miniCardH + miniCardH - miniBleedOffset);
  }
  const dedupePreview = (cuts: number[]) => {
    const sorted = [...cuts].sort((a, b) => a - b);
    const res: number[] = [];
    for (const v of sorted) {
      if (res.length === 0 || Math.abs(v - res[res.length - 1]) > 0.8) {
        res.push(v);
      }
    }
    return res;
  };
  const previewVCuts = dedupePreview(previewRawVCuts);
  const previewHCuts = dedupePreview(previewRawHCuts);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Options d'impression (PDF)</h2>
            <p className="text-xs text-slate-500">Aperçu en direct de la planche d'impression selon vos réglages.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>

        {/* 2-column layout: Left = Live Sheet Preview, Right = Configuration */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* Left Column: Interactive Sheet Preview */}
          <div className="md:col-span-7 bg-slate-100/80 p-5 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-200">
            {/* Top Toolbar: Page tabs & Zoom controls */}
            <div className="w-full flex items-center justify-between mb-3 select-none flex-wrap gap-2">
              {/* Page tabs */}
              <div className="flex items-center gap-1 bg-slate-200/90 p-1 rounded-xl text-xs font-semibold text-slate-600">
                <button
                  type="button"
                  onClick={() => setPreviewTab('recto')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${previewTab === 'recto' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'hover:text-slate-900'}`}
                >
                  Page 1 : Recto
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('verso')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${previewTab === 'verso' ? 'bg-white text-slate-900 shadow-xs font-bold' : 'hover:text-slate-900'}`}
                >
                  Page 2 : Verso
                </button>
              </div>

              {/* Zoom controls */}
              <div className="flex items-center gap-1 bg-slate-200/90 p-1 rounded-xl text-xs font-semibold text-slate-700">
                <button
                  type="button"
                  onClick={() => setPreviewZoom(z => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
                  disabled={previewZoom <= 0.75}
                  className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white text-slate-700 disabled:opacity-40 transition-colors text-sm font-bold"
                  title="Dézoomer"
                >
                  −
                </button>
                <span className="px-1.5 min-w-[38px] text-center font-mono text-[11px] text-slate-700">
                  {Math.round(previewZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(z => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
                  disabled={previewZoom >= 2.5}
                  className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white text-slate-700 disabled:opacity-40 transition-colors text-sm font-bold"
                  title="Zoomer"
                >
                  +
                </button>
                {previewZoom !== 1 && (
                  <button
                    type="button"
                    onClick={() => setPreviewZoom(1)}
                    className="px-1.5 py-0.5 text-[10px] bg-white rounded-md text-slate-600 hover:text-slate-900 shadow-xs transition-colors"
                    title="Réinitialiser à 100%"
                  >
                    1:1
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable zoom container for the Sheet Preview */}
            <div className="w-full flex-1 overflow-auto p-4 flex items-center justify-center min-h-[380px] max-h-[460px] rounded-xl border border-slate-200/80 bg-slate-200/40 shadow-inner">
              <div 
                style={{ 
                  transform: `scale(${previewZoom})`, 
                  transformOrigin: 'center center',
                  transition: 'transform 0.15s ease-out'
                }}
              >
                {/* The Sheet Preview */}
                <div 
                  style={{ width: `${sheetW}px`, height: `${sheetH}px` }} 
                  className="bg-white rounded-xs shadow-lg border border-slate-300 relative overflow-hidden select-none"
                >
                  {/* Cards on the sheet */}
                  {Array.from({ length: previewRows }).map((_, r) =>
                    Array.from({ length: previewCols }).map((_, c) => {
                      const isVerso = previewTab === 'verso';
                      const actualCol = isVerso && previewCols > 1 ? (previewCols - 1 - c) : c;
                      const left = miniStartX + actualCol * miniCardW;
                      const top = miniStartY + r * miniCardH;
                      const zoom = (miniCardW - 2 * miniBleedOffset) / 400;

                      return (
                        <div
                          key={`${r}-${c}`}
                          style={{
                            position: 'absolute',
                            left: `${left}px`,
                            top: `${top}px`,
                            width: `${miniCardW}px`,
                            height: `${miniCardH}px`,
                            backgroundColor: isVerso
                              ? (data.businessCardVersoColor || data.primaryColor)
                              : (data.businessCardRectoColor || '#FFFFFF'),
                            overflow: 'hidden'
                          }}
                          className="border border-slate-200/50"
                        >
                          {/* Safety / cut boundary box when bleed is active */}
                          {bleed && (
                            <div
                              style={{
                                position: 'absolute',
                                left: `${miniBleedOffset}px`,
                                top: `${miniBleedOffset}px`,
                                width: `${miniCardW - 2 * miniBleedOffset}px`,
                                height: `${miniCardH - 2 * miniBleedOffset}px`,
                                border: '1px dashed rgba(239, 68, 68, 0.4)',
                                pointerEvents: 'none',
                                zIndex: 10
                              }}
                            />
                          )}

                          {/* Authentic scaled card elements */}
                          <div
                            style={{
                              position: 'absolute',
                              left: `${miniBleedOffset}px`,
                              top: `${miniBleedOffset}px`,
                              width: '400px',
                              height: '260px',
                              transform: `scale(${zoom})`,
                              transformOrigin: 'top left',
                              pointerEvents: 'none',
                              fontFamily: data.fontFamily
                            }}
                          >
                            {isVerso ? (
                              selectedBackLogos.length > 0 ? (() => {
                                const count = selectedBackLogos.length;
                                const posX = Math.round(200 + (data.businessCardBackLogoOffsetX || 0));
                                const posY = Math.round(130 + (data.businessCardBackLogoOffsetY || 0));
                                const defaultScale = count === 1 ? 165 : 100;
                                const globalScale = data.businessCardBackLogoScale ?? defaultScale;
                                const effectiveLayout = getEffectiveLogoLayout(data.businessCardBackLogoLayout, count);

                                const renderMiniLogo = (logo: any, idx: number, isFree: boolean = false) => {
                                  const thisScale = (data.businessCardBackLogoScales?.[logo.id] ?? globalScale);
                                  const factor = thisScale / 100;
                                  const { maxW, maxH } = getLogoDimensions(effectiveLayout, count, idx, factor);

                                  let style: React.CSSProperties = {
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '4px'
                                  };

                                  if (isFree) {
                                    const freeOffset = data.businessCardBackLogoOffsets?.[logo.id] ?? getDefaultFreePosition(idx, count);
                                    style = {
                                      position: 'absolute',
                                      left: `${Math.round(posX + freeOffset.x)}px`,
                                      top: `${Math.round(posY + freeOffset.y)}px`,
                                      transform: 'translate(-50%, -50%)',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '4px'
                                    };
                                  }

                                  return (
                                    <div key={logo.id} style={style}>
                                      <img 
                                        src={logo.url} 
                                        alt="" 
                                        style={{ 
                                          maxWidth: `${maxW}px`, 
                                          maxHeight: `${maxH}px`, 
                                          width: 'auto', 
                                          height: 'auto', 
                                          objectFit: 'contain' 
                                        }} 
                                      />
                                    </div>
                                  );
                                };

                                if (effectiveLayout === 'free') {
                                  return (
                                    <>
                                      {selectedBackLogos.map((logo: any, idx: number) => renderMiniLogo(logo, idx, true))}
                                    </>
                                  );
                                }

                                return (
                                  <div 
                                    style={{ 
                                      position: 'absolute',
                                      left: `${posX}px`,
                                      top: `${posY}px`,
                                      transform: 'translate(-50%, -50%)',
                                      display: 'inline-flex', 
                                      alignItems: 'center', 
                                      justifyContent: 'center',
                                    }}
                                  >
                                    <div 
                                      style={{
                                        display: effectiveLayout === 'grid' ? 'grid' : 'flex',
                                        gridTemplateColumns: effectiveLayout === 'grid' ? (count <= 4 ? 'repeat(2, auto)' : 'repeat(3, auto)') : undefined,
                                        flexDirection: effectiveLayout === 'column' ? 'column' : 'row',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '12px'
                                      }}
                                    >
                                      {selectedBackLogos.map((logo: any, idx: number) => renderMiniLogo(logo, idx))}
                                    </div>
                                  </div>
                                );
                              })() : (
                                <div 
                                  style={{ 
                                    position: 'absolute',
                                    left: `${data.businessCardCustomLayout?.['verso-text']?.x ?? 20}px`,
                                    top: `${data.businessCardCustomLayout?.['verso-text']?.y ?? 100}px`,
                                    width: '360px',
                                    fontFamily: data.fontFamily, 
                                    color: data.businessCardVersoTextColor || '#FFFFFF',
                                    fontSize: data.businessCardVersoTextFontSize ? `${data.businessCardVersoTextFontSize}px` : '30px',
                                    lineHeight: '1.25'
                                  }}
                                  className="font-bold tracking-widest text-center px-4"
                                >
                                  {data.businessCardVersoText || data.blocks.find((b: any) => b.label === 'Entreprise' || b.id === 'b3')?.value || 'LOGO'}
                                </div>
                              )
                            ) : (
                              <div className="absolute inset-0 w-[400px] h-[260px] overflow-hidden" style={{ fontFamily: data.fontFamily }}>
                                  {/* Name block */}
                                  {isNameVisible && (() => {
                                    const pos = getElementPos('b1', 0);
                                    const color = nameBlock?.color === 'secondary' ? data.secondaryColor : (nameBlock?.color === 'primary' ? data.primaryColor : (nameBlock?.color || data.primaryColor));
                                    const currentFontSize = pos.fontSize ?? nameBlock?.businessCardFontSize ?? nameBlock?.fontSize ?? DEFAULT_NAME_FONT_SIZE;
                                    const currentLineHeight = pos.lineHeight ?? nameBlock?.businessCardLineHeight ?? DEFAULT_NAME_LINE_HEIGHT;
                                    const currentWidth = pos.width || 260;
                                    return (
                                      <div style={{ position: 'absolute', left: `${pos.x}px`, top: `${pos.y}px`, width: `${currentWidth}px` }} className="px-0.5 py-0">
                                        <h1 
                                          style={{ 
                                            color, 
                                            fontWeight: nameBlock?.isBold ? 'bold' : 'normal',
                                            fontStyle: nameBlock?.isItalic ? 'italic' : 'normal',
                                            textTransform: nameBlock?.isUppercase ? 'uppercase' : 'none',
                                            fontSize: `${currentFontSize}px`, 
                                            lineHeight: currentLineHeight,
                                            fontFamily: data.fontFamily,
                                            margin: 0
                                          }}
                                          className="tracking-tight break-words whitespace-pre-wrap"
                                        >
                                          {pos.displayText || nameBlock?.value || 'Nom Prénom'}
                                        </h1>
                                      </div>
                                    );
                                  })()}

                                  {/* Role block */}
                                  {isRoleVisible && (() => {
                                    const pos = getElementPos('b2', 1);
                                    const color = roleBlock?.color === 'secondary' ? data.secondaryColor : (roleBlock?.color === 'primary' ? data.primaryColor : (roleBlock?.color || data.primaryColor));
                                    const currentFontSize = pos.fontSize ?? roleBlock?.businessCardFontSize ?? roleBlock?.fontSize ?? DEFAULT_ROLE_FONT_SIZE;
                                    const currentLineHeight = pos.lineHeight ?? roleBlock?.businessCardLineHeight ?? DEFAULT_ROLE_LINE_HEIGHT;
                                    const currentWidth = pos.width || 260;
                                    return (
                                      <div style={{ position: 'absolute', left: `${pos.x}px`, top: `${pos.y}px`, width: `${currentWidth}px` }} className="px-0.5 py-0">
                                        <h2 
                                          style={{ 
                                            color, 
                                            fontWeight: roleBlock?.isBold ? 'bold' : 'normal',
                                            fontStyle: roleBlock?.isItalic ? 'italic' : 'normal',
                                            textTransform: roleBlock?.isUppercase ? 'uppercase' : 'none',
                                            fontSize: `${currentFontSize}px`, 
                                            lineHeight: currentLineHeight,
                                            fontFamily: data.fontFamily,
                                            margin: 0
                                          }}
                                          className="tracking-wider break-words whitespace-pre-wrap"
                                        >
                                          {roleBlock?.value || 'Poste'}
                                        </h2>
                                      </div>
                                    );
                                  })()}

                                  {/* Avatar */}
                                  {isAvatarVisible && avatar && (() => {
                                    const pos = getElementPos('avatar', 0);
                                    const avatarSize = pos.width || DEFAULT_AVATAR_SIZE;
                                    return (
                                      <div style={{ position: 'absolute', left: `${pos.x}px`, top: `${pos.y}px`, width: `${avatarSize}px`, height: `${avatarSize}px` }}>
                                        <img 
                                          src={avatar.url} 
                                          alt="Avatar" 
                                          style={{ 
                                            width: '100%', 
                                            height: '100%', 
                                            borderRadius: avatar.borderRadius !== undefined ? `${avatar.borderRadius}%` : '50%' 
                                          }} 
                                          className="object-cover border-2 border-white shadow-xs" 
                                        />
                                      </div>
                                    );
                                  })()}

                                  {/* ALL CONTACT BLOCKS - including the website */}
                                  {otherBlocks.map((block: any, idx: number) => {
                                    const pos = getElementPos(block.id, idx + 2);
                                    const blockColor = block.color === 'primary' ? data.primaryColor : (block.color === 'secondary' ? data.secondaryColor : (block.color || '#475569'));
                                    const currentFontSize = pos.fontSize ?? block.businessCardFontSize ?? block.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
                                    const currentLineHeight = pos.lineHeight ?? block.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
                                    const currentWidth = pos.width || 348;
                                    return (
                                      <div 
                                        key={block.id} 
                                        className="px-0.5 py-0"
                                        style={{ 
                                          position: 'absolute', 
                                          left: `${pos.x}px`, 
                                          top: `${pos.y}px`, 
                                          width: `${currentWidth}px`, 
                                          display: 'flex', 
                                          alignItems: 'flex-start', 
                                          gap: '6px' 
                                        }}
                                      >
                                        {block.icon && (
                                          <span 
                                            className="w-4 h-4 flex items-center justify-center rounded-full bg-slate-100 flex-shrink-0 mt-0.5" 
                                            style={{ color: data.primaryColor }}
                                          >
                                            <span dangerouslySetInnerHTML={{ __html: block.icon }} className="w-2.5 h-2.5" />
                                          </span>
                                        )}
                                        <span 
                                          style={{ 
                                            color: blockColor, 
                                            fontSize: `${currentFontSize}px`, 
                                            lineHeight: currentLineHeight,
                                            fontFamily: data.fontFamily
                                          }}
                                          className="break-words whitespace-pre-wrap flex-1"
                                        >
                                          {block.displayLabel && <span className="mr-1 opacity-80">{block.customLabel || block.label}</span>}
                                          {block.type === 'link' && block.linkText ? block.linkText : block.value}
                                        </span>
                                      </div>
                                    );
                                  })}

                                  {/* Custom texts */}
                                  {(data.businessCardTexts || []).filter(t => (t.side === 'recto' || !t.side) && t.isBusinessCardVisible !== false).map(txt => (
                                    <div
                                      key={txt.id}
                                      style={{
                                        position: 'absolute',
                                        left: `${txt.x}px`,
                                        top: `${txt.y}px`,
                                        width: `${txt.width || 200}px`,
                                        color: txt.color || data.primaryColor,
                                        fontSize: txt.fontSize ? `${txt.fontSize}px` : '14px',
                                        fontFamily: data.fontFamily
                                      }}
                                      className="break-words whitespace-pre-wrap"
                                    >
                                      {txt.text}
                                    </div>
                                  ))}

                                  {/* Logos (if custom or configured on recto) */}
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
                                    return (
                                      <div
                                        key="recto-logos"
                                        style={{
                                          position: 'absolute',
                                          left: `${pos.x}px`,
                                          top: `${pos.y}px`,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '8px'
                                        }}
                                      >
                                        {visibleLogos.map((logo) => (
                                          <img
                                            key={logo.id}
                                            src={logo.url}
                                            alt="Logo"
                                            crossOrigin="anonymous"
                                            style={{
                                              height: `${logo.width ? Math.min(24, Math.round(logo.width * 0.3)) : 18}px`,
                                              width: 'auto',
                                              objectFit: 'contain',
                                              marginTop: `${logo.marginTop || 0}px`,
                                              marginLeft: `${logo.marginLeft || 0}px`
                                            }}
                                            className="block"
                                          />
                                        ))}
                                      </div>
                                    );
                                  })()}

                                  {/* Socials (if custom or configured on recto) */}
                                  {(() => {
                                    const visibleSocials = (data.socials || []).filter(s => s.isVisible && s.url);
                                    const isCustom = data.templateId === 'custom';
                                    const hasCustomPos = Boolean(data.businessCardCustomLayout?.['socials'] || (isCustom && data.customLayout?.['socials']));
                                    if (visibleSocials.length === 0 || (!isCustom && !hasCustomPos)) return null;
                                    const pos = getElementPos('socials', 9);
                                    return (
                                      <div
                                        key="recto-socials"
                                        style={{
                                          position: 'absolute',
                                          left: `${pos.x}px`,
                                          top: `${pos.y}px`,
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px'
                                        }}
                                      >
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
                                          return <span key={s.id} className="block">{innerIcon}</span>;
                                        })}
                                      </div>
                                    );
                                  })()}
                                </div>
                              )}
                          </div>
                        </div>
                      );
                    })
                  )}

                  {/* Clean crop marks on the sheet margins */}
                  {cropMarks && (
                    <svg 
                      className="absolute inset-0 pointer-events-none w-full h-full"
                      style={{ shapeRendering: 'crispEdges' }}
                    >
                      {/* Vertical cut marks in Top & Bottom margins (standard 6px print marks) */}
                      {previewVCuts.map((x, i) => {
                        const sx = Math.round(x);
                        const markLen = 6;
                        const gap = 2;
                        return (
                          <React.Fragment key={`pv-${i}`}>
                            {/* Top margin */}
                            <line 
                              x1={sx} 
                              y1={Math.round(miniStartY - gap)} 
                              x2={sx} 
                              y2={Math.max(1, Math.round(miniStartY - gap - markLen))} 
                              stroke="#000000" 
                              strokeWidth="1" 
                            />
                            {/* Bottom margin */}
                            <line 
                              x1={sx} 
                              y1={Math.round(miniStartY + miniGridH + gap)} 
                              x2={sx} 
                              y2={Math.min(sheetH - 1, Math.round(miniStartY + miniGridH + gap + markLen))} 
                              stroke="#000000" 
                              strokeWidth="1" 
                            />
                          </React.Fragment>
                        );
                      })}
                      {/* Horizontal cut marks in Left & Right margins (standard 6px print marks) */}
                      {previewHCuts.map((y, i) => {
                        const sy = Math.round(y);
                        const markLen = 6;
                        const gap = 2;
                        return (
                          <React.Fragment key={`ph-${i}`}>
                            {/* Left margin */}
                            <line 
                              x1={Math.round(miniStartX - gap)} 
                              y1={sy} 
                              x2={Math.max(1, Math.round(miniStartX - gap - markLen))} 
                              y2={sy} 
                              stroke="#000000" 
                              strokeWidth="1" 
                            />
                            {/* Right margin */}
                            <line 
                              x1={Math.round(miniStartX + miniGridW + gap)} 
                              y1={sy} 
                              x2={Math.min(sheetW - 1, Math.round(miniStartX + miniGridW + gap + markLen))} 
                              y2={sy} 
                              stroke="#000000" 
                              strokeWidth="1" 
                            />
                          </React.Fragment>
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>
            </div>

            {/* Info Badge */}
            <div className="mt-3 text-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white text-slate-700 border border-slate-200 shadow-2xs">
                {layoutMode === 'grid' 
                  ? `${previewTotalCards} cartes / page (${previewCols} × ${previewRows})`
                  : '1 carte centrée'}
                {' • '}
                {paperFormat.toUpperCase()} ({previewPageW} × {previewPageH} mm)
              </span>
              {bleed && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Pointillés rouges = format fini 85 × 55 mm (+ 3 mm de fond perdu).
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Settings & Actions */}
          <div className="md:col-span-5 p-6 flex flex-col justify-between gap-5 bg-white">
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-slate-700">Format papier</span>
                  <select 
                    value={paperFormat} 
                    onChange={(e) => setPaperFormat(e.target.value as 'a4' | 'a3')}
                    className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-primary font-medium"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="a3">A3 (297 × 420 mm)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-slate-700">Qualité (DPI)</span>
                  <select 
                    value={dpi} 
                    onChange={(e) => setDpi(Number(e.target.value))}
                    className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-primary font-medium"
                  >
                    <option value={72}>72 DPI (Web)</option>
                    <option value={150}>150 DPI (Brouillon)</option>
                    <option value={300}>300 DPI (Standard)</option>
                    <option value={600}>600 DPI (Haute Qualité)</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-slate-700">Disposition</span>
                <select 
                  value={layoutMode} 
                  onChange={(e) => setLayoutMode(e.target.value as 'single' | 'grid')}
                  className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-primary font-medium"
                >
                  <option value="grid">Remplir la page (Grille maximale)</option>
                  <option value="single">1 carte (Centrée)</option>
                </select>
              </label>

              <div className="flex flex-col gap-3 pt-2 border-t border-slate-100">
                <label className="flex flex-col gap-0.5 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={bleed} onChange={(e) => setBleed(e.target.checked)} className="w-4 h-4 accent-primary" />
                    <span className="text-xs font-bold text-slate-800">Fonds perdus (3mm)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-6">Marge extérieure de sécurité pour la coupe.</p>
                </label>

                <label className="flex flex-col gap-0.5 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={cropMarks} onChange={(e) => setCropMarks(e.target.checked)} className="w-4 h-4 accent-primary" />
                    <span className="text-xs font-bold text-slate-800">Traits de coupe</span>
                  </div>
                  <p className="text-[11px] text-slate-500 pl-6">Repères visuels extérieurs pour le massicot.</p>
                </label>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-600 flex flex-col gap-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Format fini :</span>
                  <span className="font-semibold text-slate-800">85 × 55 mm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Avec fond perdu :</span>
                  <span className="font-semibold text-slate-800">{bleed ? '91 × 61 mm' : '85 × 55 mm'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total par feuille :</span>
                  <span className="font-semibold text-slate-800">{previewTotalCards} carte(s)</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
                Annuler
              </button>
              <button 
                onClick={handleExportPDF}
                disabled={isExporting}
                className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-md transition-all flex items-center gap-2 ${isExporting ? 'bg-slate-400 cursor-not-allowed' : 'bg-slate-900 hover:bg-slate-800 active:scale-[0.98]'}`}
              >
                {isExporting ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-1.5 h-3.5 w-3.5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    Génération...
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                    Générer PDF
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Hidden rendering elements for PDF capture (positioned completely off-screen) */}
        <div 
          style={{ 
            position: 'fixed', 
            top: '-9999px', 
            left: '-9999px', 
            width: `${containerW}px`,
            height: `${containerH}px`,
            overflow: 'hidden',
            pointerEvents: 'none' 
          }}
          aria-hidden="true"
        >
          {/* Recto */}
          <div 
            ref={rectoRef} 
            className="relative overflow-hidden"
            style={{ 
              width: `${containerW}px`, 
              height: `${containerH}px`, 
              backgroundColor: data.businessCardRectoColor || '#FFFFFF' 
            }}
          >
            <div
              className="relative w-[400px] h-[260px] overflow-hidden"
              style={{
                position: 'absolute',
                left: `${bleedPad}px`,
                top: `${bleedPad}px`,
                width: '400px',
                height: '260px'
              }}
            >
              <div className="absolute inset-0 w-[400px] h-[260px] overflow-hidden" style={{ fontFamily: data.fontFamily }}>
                {/* --- NAME BLOCK --- */}
                {isNameVisible && (() => {
                  const pos = getElementPos('b1', 0);
                  const color = nameBlock?.color === 'secondary' ? data.secondaryColor : (nameBlock?.color === 'primary' ? data.primaryColor : (nameBlock?.color || data.primaryColor));
                  const currentFontSize = pos.fontSize ?? nameBlock?.businessCardFontSize ?? nameBlock?.fontSize ?? DEFAULT_NAME_FONT_SIZE;
                  const currentLineHeight = pos.lineHeight ?? nameBlock?.businessCardLineHeight ?? DEFAULT_NAME_LINE_HEIGHT;
                  const currentWidth = pos.width || 260;

                  return (
                    <div
                      className="px-0.5 py-0"
                      style={{ 
                        position: 'absolute',
                        left: `${pos.x}px`, 
                        top: `${pos.y}px`,
                        width: `${currentWidth}px`,
                        overflow: 'visible'
                      }}
                    >
                      <h1 
                        className="tracking-tight break-words whitespace-pre-wrap" 
                        style={{ 
                          color,
                          fontWeight: nameBlock?.isBold ? 'bold' : 'normal',
                          fontStyle: nameBlock?.isItalic ? 'italic' : 'normal',
                          textTransform: nameBlock?.isUppercase ? 'uppercase' : 'none',
                          fontSize: `${currentFontSize}px`,
                          lineHeight: currentLineHeight,
                          fontFamily: data.fontFamily,
                          overflow: 'visible',
                          paddingBottom: '2px',
                          margin: 0
                        }}
                      >
                        {pos.displayText || nameBlock?.value || 'Nom Prénom'}
                      </h1>
                    </div>
                  );
                })()}

                {/* --- ROLE BLOCK --- */}
                {isRoleVisible && (() => {
                  const pos = getElementPos('b2', 1);
                  const color = roleBlock?.color === 'secondary' ? data.secondaryColor : (roleBlock?.color === 'primary' ? data.primaryColor : (roleBlock?.color || data.primaryColor));
                  const currentFontSize = pos.fontSize ?? roleBlock?.businessCardFontSize ?? roleBlock?.fontSize ?? DEFAULT_ROLE_FONT_SIZE;
                  const currentLineHeight = pos.lineHeight ?? roleBlock?.businessCardLineHeight ?? DEFAULT_ROLE_LINE_HEIGHT;
                  const currentWidth = pos.width || 260;

                  return (
                    <div
                      className="px-0.5 py-0"
                      style={{ 
                        position: 'absolute',
                        left: `${pos.x}px`, 
                        top: `${pos.y}px`,
                        width: `${currentWidth}px`,
                        overflow: 'visible'
                      }}
                    >
                      <h2 
                        className="tracking-wider break-words whitespace-pre-wrap" 
                        style={{ 
                          color,
                          fontWeight: roleBlock?.isBold ? 'bold' : 'normal',
                          fontStyle: roleBlock?.isItalic ? 'italic' : 'normal',
                          textTransform: roleBlock?.isUppercase ? 'uppercase' : 'none',
                          fontSize: `${currentFontSize}px`,
                          lineHeight: currentLineHeight,
                          fontFamily: data.fontFamily,
                          overflow: 'visible',
                          paddingBottom: '2px',
                          margin: 0
                        }}
                      >
                        {roleBlock?.value || 'Poste'}
                      </h2>
                    </div>
                  );
                })()}

                {/* --- AVATAR ELEMENT --- */}
                {isAvatarVisible && avatar && (() => {
                  const pos = getElementPos('avatar', 0);
                  const avatarSize = pos.width || DEFAULT_AVATAR_SIZE;
                  return (
                    <div 
                      style={{ 
                        position: 'absolute',
                        left: `${pos.x}px`, 
                        top: `${pos.y}px`,
                        width: `${avatarSize}px`,
                        height: `${avatarSize}px`
                      }}
                    >
                      <img 
                        src={avatar.url} 
                        alt="Avatar" 
                        style={{ 
                          width: '100%', 
                          height: '100%',
                          borderRadius: avatar.borderRadius !== undefined ? `${avatar.borderRadius}%` : '50%'
                        }} 
                        className="object-cover border-2 border-white shadow-sm" 
                        crossOrigin="anonymous" 
                      />
                    </div>
                  );
                })()}

                {/* --- CONTACT BLOCKS (UNCLIPPED, COMPACT LINE HEIGHT) --- */}
                {otherBlocks.map((block: any, idx: number) => {
                  const pos = getElementPos(block.id, idx + 2);
                  const blockColor = block.color === 'primary' ? data.primaryColor : (block.color === 'secondary' ? data.secondaryColor : (block.color || '#475569'));
                  const currentFontSize = pos.fontSize ?? block.businessCardFontSize ?? block.fontSize ?? DEFAULT_CONTACT_FONT_SIZE;
                  const currentLineHeight = pos.lineHeight ?? block.businessCardLineHeight ?? DEFAULT_CONTACT_LINE_HEIGHT;
                  const currentWidth = pos.width || 348;

                  return (
                    <div 
                      key={block.id} 
                      className="px-0.5 py-0"
                      style={{ 
                        position: 'absolute',
                        left: `${pos.x}px`, 
                        top: `${pos.y}px`,
                        width: `${currentWidth}px`,
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '6px',
                        overflow: 'visible'
                      }}
                    >
                      {block.icon && (
                        <span 
                          className="w-4 h-4 flex items-center justify-center rounded-full bg-slate-100 flex-shrink-0 mt-0.5" 
                          style={{ color: data.primaryColor }}
                        >
                          <span dangerouslySetInnerHTML={{ __html: block.icon }} className="w-2.5 h-2.5" />
                        </span>
                      )}
                      <span 
                        style={{ 
                          color: blockColor,
                          fontWeight: block.isBold ? 'bold' : 'normal',
                          fontStyle: block.isItalic ? 'italic' : 'normal',
                          textTransform: block.isUppercase ? 'uppercase' : 'none',
                          fontSize: `${currentFontSize}px`,
                          lineHeight: currentLineHeight,
                          fontFamily: data.fontFamily,
                          overflow: 'visible',
                          wordBreak: 'break-word',
                          paddingBottom: '1px'
                        }}
                        className="break-words whitespace-pre-wrap flex-1"
                      >
                        {block.displayLabel && <span className="mr-1 opacity-80">{block.customLabel || block.label}</span>}
                        {block.type === 'link' && block.linkText ? block.linkText : block.value}
                      </span>
                    </div>
                  );
                })}

                {/* --- CUSTOM ADDED IMAGES (RECTO) --- */}
                {rectoCustomImages.map((img: any) => (
                  <div
                    key={img.id}
                    style={{
                      position: 'absolute',
                      left: `${img.x}px`,
                      top: `${img.y}px`,
                      width: `${img.width}px`,
                      height: `${img.height || img.width}px`
                    }}
                  >
                    <img 
                      src={img.url} 
                      alt="" 
                      crossOrigin="anonymous" 
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'contain', 
                        borderRadius: `${img.borderRadius ?? 8}px` 
                      }} 
                    />
                  </div>
                ))}

                {/* --- CUSTOM ADDED TEXTS (RECTO) --- */}
                {(data.businessCardTexts || []).filter(t => (t.side === 'recto' || !t.side) && t.isBusinessCardVisible !== false).map(txt => (
                  <div
                    key={txt.id}
                    style={{
                      position: 'absolute',
                      left: `${txt.x}px`,
                      top: `${txt.y}px`,
                      width: `${txt.width || 200}px`,
                      color: txt.color || data.primaryColor,
                      fontSize: txt.fontSize ? `${txt.fontSize}px` : '14px',
                      lineHeight: `${Math.round((txt.fontSize || 14) * (txt.lineHeight || 1.3))}px`,
                      fontFamily: data.fontFamily,
                      fontWeight: txt.isBold ? 'bold' : 'normal',
                      fontStyle: txt.isItalic ? 'italic' : 'normal',
                      textTransform: txt.isUppercase ? 'uppercase' : 'none',
                      overflow: 'visible',
                      paddingBottom: '2px'
                    }}
                    className="break-words whitespace-pre-wrap"
                  >
                    {txt.text}
                  </div>
                ))}

                {/* --- RECTO COMPANY LOGOS --- */}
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
                  return (
                    <div
                      key="recto-logos-pdf"
                      style={{
                        position: 'absolute',
                        left: `${pos.x}px`,
                        top: `${pos.y}px`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}
                    >
                      {visibleLogos.map((logo) => (
                        <img
                          key={logo.id}
                          src={logo.url}
                          alt="Logo"
                          crossOrigin="anonymous"
                          style={{
                            height: `${logo.width ? Math.min(24, Math.round(logo.width * 0.3)) : 18}px`,
                            width: 'auto',
                            objectFit: 'contain',
                            marginTop: `${logo.marginTop || 0}px`,
                            marginLeft: `${logo.marginLeft || 0}px`
                          }}
                          className="block"
                        />
                      ))}
                    </div>
                  );
                })()}

                {/* --- RECTO SOCIALS --- */}
                {(() => {
                  const visibleSocials = (data.socials || []).filter(s => s.isVisible && s.url);
                  const isCustom = data.templateId === 'custom';
                  const hasCustomPos = Boolean(data.businessCardCustomLayout?.['socials'] || (isCustom && data.customLayout?.['socials']));
                  if (visibleSocials.length === 0 || (!isCustom && !hasCustomPos)) return null;
                  const pos = getElementPos('socials', 9);
                  return (
                    <div
                      key="recto-socials-pdf"
                      style={{
                        position: 'absolute',
                        left: `${pos.x}px`,
                        top: `${pos.y}px`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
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
                        return <span key={s.id} className="block">{innerIcon}</span>;
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Verso */}
          <div 
            ref={versoRef} 
            className="relative overflow-hidden" 
            style={{ 
              width: `${containerW}px`, 
              height: `${containerH}px`, 
              backgroundColor: data.businessCardVersoColor || data.primaryColor 
            }}
          >
            <div
              className="relative w-[400px] h-[260px] overflow-hidden"
              style={{
                position: 'absolute',
                left: `${bleedPad}px`,
                top: `${bleedPad}px`,
                width: '400px',
                height: '260px'
              }}
            >
            {selectedBackLogos.length > 0 ? (() => {
              const count = selectedBackLogos.length;
              const posX = Math.round(200 + (data.businessCardBackLogoOffsetX || 0));
              const posY = Math.round(130 + (data.businessCardBackLogoOffsetY || 0));
              const defaultScale = count === 1 ? 165 : 100;
              const globalScale = data.businessCardBackLogoScale ?? defaultScale;
              const effectiveLayout = getEffectiveLogoLayout(data.businessCardBackLogoLayout, count);

              const renderExportLogoItem = (logo: any, idx: number, isFreeMode: boolean = false) => {
                const thisLogoScale = (data.businessCardBackLogoScales?.[logo.id] ?? globalScale);
                const scaleFactor = thisLogoScale / 100;
                const { maxW, maxH } = getLogoDimensions(effectiveLayout, count, idx, scaleFactor);

                let itemStyle: React.CSSProperties = {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px'
                };

                if (isFreeMode) {
                  const freeOffset = data.businessCardBackLogoOffsets?.[logo.id] ?? getDefaultFreePosition(idx, count);
                  const absX = Math.round(posX + freeOffset.x);
                  const absY = Math.round(posY + freeOffset.y);
                  itemStyle = {
                    position: 'absolute',
                    left: `${absX}px`,
                    top: `${absY}px`,
                    transform: 'translate(-50%, -50%)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px'
                  };
                }

                return (
                  <div key={logo.id} style={itemStyle}>
                    <img 
                      src={logo.url} 
                      alt="Logo" 
                      crossOrigin="anonymous" 
                      style={{ 
                        maxWidth: `${maxW}px`, 
                        maxHeight: `${maxH}px`, 
                        width: 'auto', 
                        height: 'auto', 
                        objectFit: 'contain'
                      }} 
                    />
                  </div>
                );
              };

              if (effectiveLayout === 'free') {
                return (
                  <>
                    {selectedBackLogos.map((logo: any, idx: number) => renderExportLogoItem(logo, idx, true))}
                  </>
                );
              }

              return (
                <div 
                  style={{ 
                    position: 'absolute',
                    left: `${posX}px`,
                    top: `${posY}px`,
                    transform: 'translate(-50%, -50%)',
                    display: 'inline-flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                  }}
                >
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
                        >
                          {selectedBackLogos.map((logo: any, idx: number) => renderExportLogoItem(logo, idx))}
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
                        >
                          {selectedBackLogos.map((logo: any, idx: number) => renderExportLogoItem(logo, idx))}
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
                        >
                          {renderExportLogoItem(selectedBackLogos[0], 0)}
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
                            {selectedBackLogos.slice(1).map((logo: any, subIdx: number) => renderExportLogoItem(logo, subIdx + 1))}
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
                        >
                          {renderExportLogoItem(selectedBackLogos[0], 0)}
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
                            {selectedBackLogos.slice(1).map((logo: any, subIdx: number) => renderExportLogoItem(logo, subIdx + 1))}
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
                      >
                        {selectedBackLogos.map((logo: any, idx: number) => renderExportLogoItem(logo, idx))}
                      </div>
                    );
                  })()}
                </div>
              );
            })() : (
              <div 
                style={{ 
                  position: 'absolute',
                  left: `${data.businessCardCustomLayout?.['verso-text']?.x ?? 20}px`,
                  top: `${data.businessCardCustomLayout?.['verso-text']?.y ?? 100}px`,
                  width: '360px',
                  fontFamily: data.fontFamily, 
                  color: data.businessCardVersoTextColor || '#FFFFFF',
                  fontSize: data.businessCardVersoTextFontSize ? `${data.businessCardVersoTextFontSize}px` : '30px',
                  lineHeight: `${Math.round((data.businessCardVersoTextFontSize || 30) * (data.businessCardVersoTextLineHeight || 1.25))}px`,
                  overflow: 'visible',
                  paddingBottom: '4px'
                }}
                className="font-bold tracking-widest text-center px-4"
              >
                {data.businessCardVersoText || data.blocks.find((b: any) => b.label === 'Entreprise' || b.id === 'b3')?.value || 'LOGO'}
              </div>
            )}

            {/* --- CUSTOM ADDED IMAGES (VERSO) --- */}
            {versoCustomImages.map((img: any) => (
              <div
                key={img.id}
                style={{
                  position: 'absolute',
                  left: `${img.x}px`,
                  top: `${img.y}px`,
                  width: `${img.width}px`,
                  height: `${img.height || img.width}px`
                }}
              >
                <img 
                  src={img.url} 
                  alt="" 
                  crossOrigin="anonymous"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    borderRadius: `${img.borderRadius ?? 8}px`
                  }}
                />
              </div>
            ))}

            {/* --- CUSTOM ADDED TEXTS (VERSO) --- */}
            {(data.businessCardTexts || []).filter(t => t.side === 'verso' && t.isBusinessCardVisible !== false).map(txt => (
              <div
                key={txt.id}
                style={{
                  position: 'absolute',
                  left: `${txt.x}px`,
                  top: `${txt.y}px`,
                  width: `${txt.width || 200}px`,
                  color: txt.color || (data.businessCardVersoTextColor || '#FFFFFF'),
                  fontSize: txt.fontSize ? `${txt.fontSize}px` : '14px',
                  lineHeight: `${Math.round((txt.fontSize || 14) * (txt.lineHeight || 1.3))}px`,
                  fontFamily: data.fontFamily,
                  fontWeight: txt.isBold ? 'bold' : 'normal',
                  fontStyle: txt.isItalic ? 'italic' : 'normal',
                  textTransform: txt.isUppercase ? 'uppercase' : 'none',
                  overflow: 'visible',
                  paddingBottom: '2px'
                }}
                className="break-words whitespace-pre-wrap"
              >
                {txt.text}
              </div>
            ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
