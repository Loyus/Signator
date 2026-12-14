import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { X, Image as ImageIcon, Palette, Check, Link as LinkIcon, Mail, AlignLeft, AlignCenter, ChevronUp, Plus } from 'lucide-react';
import { SignatureImage } from '../../types';
import { DisplayBannerCategory } from './bannerPresets';

interface BannerCreatorModalProps {
  image: SignatureImage;
  primaryColor: string;
  fontFamily: string;
  allPresetBanners: DisplayBannerCategory[];
  savedBanners: string[];
  onApply: (patch: Partial<SignatureImage>, saveToCatalog?: { category: string }) => void;
  onClose: () => void;
}

interface BannerTemplatePreset {
  id: string;
  label: string;
  badgeText: string;
  title: string;
  text: string;
  buttonText: string;
  backgroundColor: string;
  textColor: string;
  buttonColor: string;
  buttonTextColor: string;
  overlayOpacity: number;
  backgroundBlur: number;
  textAlign: 'left' | 'center';
  borderRadius: number;
  height: number;
  url?: string;
}

const EDITOR_PRIORITY_BACKGROUNDS = [
  'https://placehold.co/600x300/007AFF/FFFFFF?text=Fond+1',
  'https://placehold.co/600x300/509E2F/FFFFFF?text=Fond+2',
  'https://placehold.co/600x300/D4145A/FFFFFF?text=Fond+3',
  'https://placehold.co/600x300/4282C0/FFFFFF?text=Fond+4',
  'https://placehold.co/600x300/1C1C1E/FFFFFF?text=Fond+5',
  'https://placehold.co/600x300/F5A524/FFFFFF?text=Fond+6',
];

const StepHeading: React.FC<{ step: number; title: string; right?: React.ReactNode }> = ({ step, title, right }) => (
  <div className="flex items-center justify-between gap-2 mb-2.5">
    <div className="flex items-center gap-2">
      <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
        {step}
      </span>
      <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">{title}</h3>
    </div>
    {right}
  </div>
);

export const BannerCreatorModal: React.FC<BannerCreatorModalProps> = ({
  image,
  primaryColor,
  fontFamily,
  allPresetBanners,
  savedBanners,
  onApply,
  onClose,
}) => {
  const initialMode = image.type === 'banner' ? 'create' : 'image';
  const [mode, setMode] = useState<'image' | 'create'>(initialMode);

  // Image Import Mode State
  const [imageUrl, setImageUrl] = useState<string>(image.type !== 'banner' ? (image.url || '') : '');
  const [saveToCatalog, setSaveToCatalog] = useState<boolean>(false);
  const [selectedCat, setSelectedCat] = useState<string>(allPresetBanners[0]?.category || 'new');
  const [newCatName, setNewCatName] = useState<string>('');

  // Shared Link Settings
  const [linkType, setLinkType] = useState<'url' | 'mailto'>(image.linkType || 'url');
  const [linkUrl, setLinkUrl] = useState<string>(image.linkUrl || '');
  const [mailtoEmail, setMailtoEmail] = useState<string>(image.mailtoEmail || '');
  const [mailtoSubject, setMailtoSubject] = useState<string>(image.mailtoSubject || '');
  const [mailtoBody, setMailtoBody] = useState<string>(image.mailtoBody || '');

  // Studio Creation Mode State
  const [bgUrl, setBgUrl] = useState<string>(
    image.type === 'banner' ? (image.url || '') : EDITOR_PRIORITY_BACKGROUNDS[0]
  );
  const [badgeText, setBadgeText] = useState<string>(image.badgeText || '');
  const [title, setTitle] = useState<string>(image.title || 'Saison 2027');
  const [text, setText] = useState<string>(image.text || 'Découvrez nos prochaines dates et nouveautés.');
  const [buttonText, setButtonText] = useState<string>(image.buttonText ?? 'En savoir plus');
  const [backgroundColor, setBackgroundColor] = useState<string>(image.backgroundColor || primaryColor || '#1e293b');
  const [textColor, setTextColor] = useState<string>(image.textColor || '#FFFFFF');
  const [buttonColor, setButtonColor] = useState<string>(image.buttonColor || '#FFFFFF');
  const [buttonTextColor, setButtonTextColor] = useState<string>(image.buttonTextColor || '#0F172A');
  const [overlayOpacity, setOverlayOpacity] = useState<number>(image.overlayOpacity ?? 0.35);
  const [backgroundBlur, setBackgroundBlur] = useState<number>(image.backgroundBlur ?? 1);
  const [textAlign, setTextAlign] = useState<'left' | 'center'>(image.textAlign || 'left');
  const [borderRadius, setBorderRadius] = useState<number>(image.borderRadius ?? 8);
  const [width, setWidth] = useState<number>(image.width || 425);
  const [height, setHeight] = useState<number>(image.height || 130);
  const [originalRatio, setOriginalRatio] = useState<boolean>(Boolean(image.type === 'banner' ? image.originalRatio : false));
  const [showAllBackgrounds, setShowAllBackgrounds] = useState(false);

  const previewStripRef = useRef<HTMLDivElement>(null);
  const bannerInnerRef = useRef<HTMLDivElement>(null);
  const [previewDims, setPreviewDims] = useState({ stripW: 0, innerH: 130 });

  useEffect(() => {
    if (mode !== 'create' || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const stripW = previewStripRef.current ? previewStripRef.current.clientWidth : 0;
      const innerH = bannerInnerRef.current ? bannerInnerRef.current.offsetHeight : height;
      setPreviewDims(prev => (prev.stripW !== stripW || prev.innerH !== innerH ? { stripW, innerH } : prev));
    };
    measure();
    const obs = new ResizeObserver(measure);
    if (previewStripRef.current) obs.observe(previewStripRef.current);
    if (bannerInnerRef.current) obs.observe(bannerInnerRef.current);
    return () => obs.disconnect();
  }, [mode, width, height, badgeText, title, text, buttonText, bgUrl, originalRatio]);

  // Mouse-following gloss for "Créer une bannière" CTA tab when on Import mode
  const tabMouseX = useMotionValue(0);
  const tabMouseY = useMotionValue(0);
  const [isTabHovered, setIsTabHovered] = useState(false);
  const tabGlare = useTransform(
    [tabMouseX, tabMouseY],
    ([x, y]) => `radial-gradient(circle 75px at ${x}px ${y}px, rgba(255,255,255,0.85), rgba(255,255,255,0) 100%)`
  );

  // Curated backgrounds first, then static gallery presets & recents
  const backgroundSuggestions = React.useMemo(() => {
    const urls = new Set<string>(EDITOR_PRIORITY_BACKGROUNDS);
    allPresetBanners.forEach(cat => {
      if (cat.category === 'Archives') return;
      cat.items.forEach(item => {
        if (item.variants && item.variants.length > 0) {
          const staticVar = item.variants.find(v => !v.isAnimated);
          if (staticVar) urls.add(staticVar.url);
        } else if (item.url && !item.url.toLowerCase().endsWith('.gif')) {
          urls.add(item.url);
        }
      });
    });
    savedBanners.forEach(u => {
      if (u && !u.toLowerCase().endsWith('.gif')) urls.add(u);
    });
    return Array.from(urls);
  }, [allPresetBanners, savedBanners]);

  const templates: BannerTemplatePreset[] = [
    {
      id: 'dark-event',
      label: 'Événement',
      badgeText: 'NOUVEAU',
      title: 'Nouvelle programmation 2027',
      text: 'Retrouvez toutes nos dates et spectacles près de chez vous.',
      buttonText: 'Découvrir',
      backgroundColor: '#0F172A',
      textColor: '#FFFFFF',
      buttonColor: primaryColor || '#D4145A',
      buttonTextColor: '#FFFFFF',
      overlayOpacity: 0.42,
      backgroundBlur: 1.5,
      textAlign: 'left',
      borderRadius: 8,
      height: 130,
      url: EDITOR_PRIORITY_BACKGROUNDS[0],
    },
    {
      id: 'accent',
      label: 'Annonce Couleur',
      badgeText: 'INFO',
      title: 'Un projet à partager ?',
      text: 'Contactez notre équipe pour organiser votre prochain événement.',
      buttonText: 'Nous écrire',
      backgroundColor: primaryColor || '#1e293b',
      textColor: '#FFFFFF',
      buttonColor: '#FFFFFF',
      buttonTextColor: '#0F172A',
      overlayOpacity: 0,
      backgroundBlur: 0,
      textAlign: 'left',
      borderRadius: 8,
      height: 120,
      url: '',
    },
    {
      id: 'minimal',
      label: 'Épuré Clair',
      badgeText: '',
      title: 'Découvrez notre saison culturelle',
      text: 'Spectacles, ateliers et rendez-vous ouverts à tous.',
      buttonText: 'Voir le programme →',
      backgroundColor: '#F1F5F9',
      textColor: '#0F172A',
      buttonColor: '#0F172A',
      buttonTextColor: '#FFFFFF',
      overlayOpacity: 0,
      backgroundBlur: 0,
      textAlign: 'left',
      borderRadius: 8,
      height: 115,
      url: '',
    },
    {
      id: 'centered',
      label: 'Centré Impact',
      badgeText: 'À LA UNE',
      title: 'Réservez vos places dès maintenant',
      text: 'Billetterie ouverte pour les prochaines représentations.',
      buttonText: 'Réserver',
      backgroundColor: '#1E293B',
      textColor: '#FFFFFF',
      buttonColor: '#FFFFFF',
      buttonTextColor: '#0F172A',
      overlayOpacity: 0.5,
      backgroundBlur: 2,
      textAlign: 'center',
      borderRadius: 10,
      height: 140,
      url: EDITOR_PRIORITY_BACKGROUNDS[1] || EDITOR_PRIORITY_BACKGROUNDS[0],
    },
  ];

  const applyTemplate = (tpl: BannerTemplatePreset) => {
    setBadgeText(tpl.badgeText);
    setTitle(tpl.title);
    setText(tpl.text);
    setButtonText(tpl.buttonText);
    setBackgroundColor(tpl.backgroundColor);
    setTextColor(tpl.textColor);
    setButtonColor(tpl.buttonColor);
    setButtonTextColor(tpl.buttonTextColor);
    setOverlayOpacity(tpl.overlayOpacity);
    setBackgroundBlur(tpl.backgroundBlur);
    setTextAlign(tpl.textAlign);
    setBorderRadius(tpl.borderRadius);
    setHeight(tpl.height);
    setBgUrl(tpl.url || '');
    setOriginalRatio(false);
  };

  const handleConfirm = () => {
    const commonLink: Partial<SignatureImage> = {
      linkType,
      linkUrl: linkUrl.trim(),
      mailtoEmail: mailtoEmail.trim(),
      mailtoSubject: mailtoSubject.trim(),
      mailtoBody,
      isVisible: true,
    };

    if (mode === 'image') {
      const cleanUrl = imageUrl.trim();
      if (!cleanUrl) return;
      const catTarget = selectedCat === 'new' ? newCatName.trim() : selectedCat;
      onApply(
        {
          ...commonLink,
          type: 'image',
          url: cleanUrl,
          originalRatio: true,
        },
        saveToCatalog && catTarget ? { category: catTarget } : undefined
      );
    } else {
      onApply({
        ...commonLink,
        type: 'banner',
        url: bgUrl.trim(),
        badgeText: badgeText.trim(),
        title,
        text,
        buttonText: buttonText.trim(),
        buttonColor,
        buttonTextColor,
        overlayOpacity: bgUrl.trim() ? overlayOpacity : 0,
        backgroundBlur: bgUrl.trim() ? backgroundBlur : 0,
        backgroundColor,
        textColor,
        textAlign,
        borderRadius,
        width,
        height,
        originalRatio: bgUrl.trim() ? originalRatio : false,
      });
    }
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6 animate-fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Mode Switcher */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'image'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <ImageIcon size={14} />
              <span>Importer une image</span>
            </button>

            <motion.button
              type="button"
              onClick={() => setMode('create')}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                tabMouseX.set(e.clientX - rect.left);
                tabMouseY.set(e.clientY - rect.top);
              }}
              onMouseEnter={() => setIsTabHovered(true)}
              onMouseLeave={() => setIsTabHovered(false)}
              whileHover={{ scale: mode === 'image' ? 1.015 : 1 }}
              whileTap={{ scale: 0.985 }}
              className={`relative overflow-hidden px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                mode === 'create'
                  ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-900/5'
                  : 'bg-white/50 text-slate-700 border border-white/80 hover:bg-white/80 hover:text-slate-900'
              }`}
            >
              {mode === 'image' && (
                <>
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/90 to-transparent"
                    initial={{ x: -60 }}
                    animate={{ x: [-60, 210] }}
                    transition={{ repeat: Infinity, repeatDelay: 2.6, duration: 1.15, ease: 'easeInOut' }}
                  />
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-200"
                    style={{ background: tabGlare, opacity: isTabHovered ? 1 : 0 }}
                  />
                </>
              )}
              <Palette size={14} className="relative z-10" />
              <span className="relative z-10">Créer une bannière</span>
            </motion.button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sticky Live Preview Strip in Studio Mode (Full modal width, true signature proportions) */}
        {mode === 'create' && (() => {
          const baseW = Math.max(220, width || 425);
          const scale = previewDims.stripW > 0 ? previewDims.stripW / baseW : 1;
          const scaledH = Math.max(60, Math.round(previewDims.innerH * scale));
          return (
          <div className="px-5 py-4 bg-slate-100/90 border-b border-slate-200/80 shrink-0 max-h-[260px] overflow-y-auto">
            <div ref={previewStripRef} className="w-full relative">
              <div style={{ width: '100%', height: `${scaledH}px`, position: 'relative' }}>
                <div
                  ref={bannerInnerRef}
                  style={{
                    width: `${baseW}px`,
                    minHeight: originalRatio && bgUrl.trim() ? undefined : `${height}px`,
                    borderRadius: `${borderRadius}px`,
                    backgroundColor,
                    color: textColor,
                    fontFamily,
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: textAlign === 'center' ? 'center' : 'flex-start',
                    textAlign,
                    padding: '16px 20px',
                    boxSizing: 'border-box',
                    transform: scale !== 1 ? `scale(${scale})` : 'none',
                    transformOrigin: 'top left',
                  }}
                  className="shadow-md"
                >
                  {bgUrl.trim() && (
                    <>
                      <img
                        src={bgUrl.trim()}
                        alt=""
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          filter: backgroundBlur ? `blur(${backgroundBlur}px)` : 'none',
                          transform: backgroundBlur ? 'scale(1.08)' : 'none',
                        }}
                      />
                      {overlayOpacity > 0 && (
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            backgroundColor: `rgba(0,0,0,${overlayOpacity})`,
                          }}
                        />
                      )}
                    </>
                  )}
                  <div style={{ position: 'relative', zIndex: 1, maxWidth: '100%' }}>
                    {badgeText.trim() && (
                      <div
                        style={{
                          display: 'inline-block',
                          fontSize: '10px',
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          backgroundColor: buttonColor,
                          color: buttonTextColor,
                          marginBottom: '6px',
                          lineHeight: '1.2',
                        }}
                      >
                        {badgeText.trim()}
                      </div>
                    )}
                    {title && (
                      <div style={{ fontWeight: 'bold', fontSize: '15px', lineHeight: '1.2', marginBottom: text ? '4px' : 0 }}>
                        {title}
                      </div>
                    )}
                    {text && (
                      <div style={{ fontSize: '13px', opacity: 0.92, lineHeight: '1.2', whiteSpace: 'pre-line' }}>
                        {text}
                      </div>
                    )}
                    {buttonText.trim() && (
                      <div style={{ marginTop: '10px' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            backgroundColor: buttonColor,
                            color: buttonTextColor,
                            fontSize: '11.5px',
                            fontWeight: 700,
                            padding: '5px 12px',
                            borderRadius: '6px',
                            lineHeight: '1.2',
                          }}
                        >
                          {buttonText.trim()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          );
        })()}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {mode === 'image' ? (
            <>
              {/* 1. Aperçu */}
              <div>
                <StepHeading step={1} title="Aperçu" />
                <div className="bg-slate-100/80 border border-slate-200/80 rounded-xl p-4 flex items-center justify-center min-h-[130px]">
                  {imageUrl.trim() ? (
                    <img
                      src={imageUrl.trim()}
                      alt="Aperçu bannière"
                      className="max-h-36 max-w-full rounded-lg object-contain shadow-xs"
                    />
                  ) : (
                    <div className="text-xs text-slate-400 flex flex-col items-center gap-1.5">
                      <ImageIcon size={22} className="text-slate-300" />
                      <span>Collez le lien d'une image ou d'un GIF</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Source de l'image */}
              <div>
                <StepHeading step={2} title="Source de l'image" />
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Lien de l'image ou GIF
                    </label>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      autoFocus
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={saveToCatalog}
                        onChange={(e) => setSaveToCatalog(e.target.checked)}
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                      />
                      <span className="text-xs font-medium text-slate-700">Enregistrer aussi dans la galerie</span>
                    </label>

                    {saveToCatalog && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6">
                        <select
                          value={selectedCat}
                          onChange={(e) => setSelectedCat(e.target.value)}
                          className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
                        >
                          {allPresetBanners.map((c) => (
                            <option key={c.category} value={c.category}>{c.category}</option>
                          ))}
                          <option value="new">+ Nouvelle catégorie...</option>
                        </select>
                        {selectedCat === 'new' && (
                          <input
                            type="text"
                            value={newCatName}
                            onChange={(e) => setNewCatName(e.target.value)}
                            placeholder="Nom de la catégorie"
                            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
                          />
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* 1. Modèle de départ */}
              <div>
                <StepHeading step={1} title="Modèle de départ" />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="p-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white hover:border-slate-300 text-left transition-all cursor-pointer group"
                    >
                      <div
                        className="h-8 rounded-lg mb-1.5 flex items-center px-2 text-[9px] font-bold truncate relative overflow-hidden"
                        style={{ backgroundColor: tpl.backgroundColor, color: tpl.textColor }}
                      >
                        {tpl.url && (
                          <img src={tpl.url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-65" />
                        )}
                        <span className="relative z-10 truncate">{tpl.title}</span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-700 group-hover:text-slate-900 truncate">
                        {tpl.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Fond & image */}
              {(() => {
                const extraBackgrounds = backgroundSuggestions.filter((u) => !EDITOR_PRIORITY_BACKGROUNDS.includes(u));
                const displayedBackgrounds = showAllBackgrounds
                  ? backgroundSuggestions
                  : EDITOR_PRIORITY_BACKGROUNDS;

                return (
                <div>
                  <StepHeading
                    step={2}
                    title="Fond & image"
                    right={
                      bgUrl.trim() ? (
                        <button
                          type="button"
                          onClick={() => setBgUrl('')}
                          className="text-[11px] font-semibold text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          Sans image (couleur)
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Fond couleur unie</span>
                      )
                    }
                  />
                  <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-3">
                    {/* Galerie intégrée (Couleur unie + 8 visuels prioritaires + tuile "+ N" dans la même grille 5×2) */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <button
                        type="button"
                        onClick={() => setBgUrl('')}
                        className={`h-11 rounded-lg border relative overflow-hidden flex items-center justify-center transition-all cursor-pointer ${
                          !bgUrl.trim()
                            ? 'border-slate-900 ring-2 ring-slate-900/20 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 opacity-90 hover:opacity-100'
                        }`}
                        style={{ backgroundColor }}
                        title="Fond couleur unie"
                      >
                        <span
                          className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/20 backdrop-blur-[2px]"
                          style={{ color: textColor }}
                        >
                          Couleur
                        </span>
                      </button>
                      {displayedBackgrounds.map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setBgUrl(bgUrl === u ? '' : u)}
                          className={`h-11 rounded-lg overflow-hidden border transition-all cursor-pointer bg-slate-200 ${
                            bgUrl === u
                              ? 'border-slate-900 ring-2 ring-slate-900/20 opacity-100'
                              : 'border-slate-200 opacity-85 hover:opacity-100 hover:border-slate-300'
                          }`}
                        >
                          <img src={u} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                      {extraBackgrounds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowAllBackgrounds((prev) => !prev)}
                          className="h-11 rounded-lg border border-dashed border-slate-300 bg-white/80 hover:bg-white hover:border-slate-400 text-slate-600 hover:text-slate-900 text-[11px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                          title={showAllBackgrounds ? 'Afficher moins de fonds' : 'Afficher tous les fonds existants'}
                        >
                          {showAllBackgrounds ? (
                            <>
                              <ChevronUp size={13} />
                              <span>Réduire</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} />
                              <span>{extraBackgrounds.length} fonds</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                  {/* URL libre + Couleurs fond/texte */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1 border-t border-slate-200/60">
                    <div className="sm:col-span-6">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Image personnalisée</label>
                      <input
                        type="text"
                        value={bgUrl}
                        onChange={(e) => setBgUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Fond</label>
                      <label className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 cursor-pointer">
                        <span className="font-mono text-[10px] uppercase">{backgroundColor}</span>
                        <input type="color" value={backgroundColor} onChange={(e) => setBackgroundColor(e.target.value)} className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent" />
                      </label>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Texte</label>
                      <label className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 cursor-pointer">
                        <span className="font-mono text-[10px] uppercase">{textColor}</span>
                        <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent" />
                      </label>
                    </div>
                  </div>

                  {bgUrl.trim() && (
                    <div className="grid grid-cols-2 gap-4 pt-1">
                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                          <span>Flou de l'image</span>
                          <span>{backgroundBlur}</span>
                        </div>
                        <input type="range" min={0} max={10} step={0.5} value={backgroundBlur} onChange={(e) => setBackgroundBlur(parseFloat(e.target.value))} className="w-full accent-slate-900" />
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                          <span>Voile sombre</span>
                          <span>{Math.round(overlayOpacity * 100)}%</span>
                        </div>
                        <input type="range" min={0} max={0.85} step={0.05} value={overlayOpacity} onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))} className="w-full accent-slate-900" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
                );
              })()}

              {/* 3. Contenu & bouton */}
              <div>
                <StepHeading
                  step={3}
                  title="Texte & bouton"
                  right={
                    <div className="flex bg-slate-200/70 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setTextAlign('left')}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${textAlign === 'left' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                      >
                        <AlignLeft size={12} />
                        <span>Gauche</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTextAlign('center')}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${textAlign === 'center' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                      >
                        <AlignCenter size={12} />
                        <span>Centré</span>
                      </button>
                    </div>
                  }
                />
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Badge (optionnel)</label>
                      <input
                        type="text"
                        value={badgeText}
                        onChange={(e) => setBadgeText(e.target.value)}
                        placeholder="Ex : NOUVEAU"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Titre</label>
                      <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Titre principal"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">Description</label>
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Courte phrase d'accroche..."
                      rows={2}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-200/60">
                    <div className={buttonText.trim() ? 'sm:col-span-6' : 'sm:col-span-12'}>
                      <label className="block text-[10px] font-semibold text-slate-500 mb-1">Bouton d'action</label>
                      <input
                        type="text"
                        value={buttonText}
                        onChange={(e) => setButtonText(e.target.value)}
                        placeholder="Laisser vide pour masquer"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary"
                      />
                    </div>
                    {buttonText.trim() && (
                      <>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Fond bouton</label>
                          <label className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 cursor-pointer">
                            <span className="font-mono text-[10px] uppercase">{buttonColor}</span>
                            <input type="color" value={buttonColor} onChange={(e) => setButtonColor(e.target.value)} className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent" />
                          </label>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">Texte bouton</label>
                          <label className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 cursor-pointer">
                            <span className="font-mono text-[10px] uppercase">{buttonTextColor}</span>
                            <input type="color" value={buttonTextColor} onChange={(e) => setButtonTextColor(e.target.value)} className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent" />
                          </label>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. Dimensions */}
              <div>
                <StepHeading step={4} title="Dimensions" />
                <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                      <span>Hauteur</span>
                      <span>{height}px</span>
                    </div>
                    <input type="range" min={75} max={320} step={5} value={height} onChange={(e) => setHeight(parseInt(e.target.value, 10))} className="w-full accent-slate-900" />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-medium text-slate-500 mb-1">
                      <span>Arrondi</span>
                      <span>{borderRadius}px</span>
                    </div>
                    <input type="range" min={0} max={24} step={1} value={borderRadius} onChange={(e) => setBorderRadius(parseInt(e.target.value, 10))} className="w-full accent-slate-900" />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Dernière étape : Lien au clic */}
          <div>
            <StepHeading
              step={mode === 'image' ? 3 : 5}
              title="Lien au clic"
              right={
                <div className="flex bg-slate-200/70 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setLinkType('url')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      linkType === 'url' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    <LinkIcon size={11} />
                    <span>Site web</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkType('mailto')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                      linkType === 'mailto' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    <Mail size={11} />
                    <span>Email</span>
                  </button>
                </div>
              }
            />
            <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5">
              {linkType === 'url' ? (
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={mailtoEmail}
                    onChange={(e) => setMailtoEmail(e.target.value)}
                    placeholder="Destinataire"
                    className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={mailtoSubject}
                    onChange={(e) => setMailtoSubject(e.target.value)}
                    placeholder="Objet"
                    className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-primary"
                  />
                  <textarea
                    value={mailtoBody}
                    onChange={(e) => setMailtoBody(e.target.value)}
                    placeholder="Message pré-rempli..."
                    rows={2}
                    className="sm:col-span-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-primary resize-none"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={mode === 'image' && !imageUrl.trim()}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Check size={14} />
            <span>Utiliser cette bannière</span>
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  );
};
