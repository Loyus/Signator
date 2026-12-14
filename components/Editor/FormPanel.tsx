
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { SignatureData, SignatureBlock, SocialItem, SignatureImage, CompanyLogo, SavedTemplate, SavedSignature, CustomMedia, NewsletterConfig, DonationConfig, AiOptimizationConfig, AiOrganizationType, PRESET_SIGNATURES, INITIAL_DATA } from '../../types';
import { ensureBackLogoDefaultScale } from './versoLogoLayout';
import { cloneSignatureData, normalizeLoadedSignatureData } from '../../utils/signatureNormalizer';
import { PreviewArea } from './PreviewArea'; // Import for Bulk Modal
import { PRESET_BANNERS, BannerVariant, PresetBannerItem, PresetBannerCategory, DisplayBannerItem, DisplayBannerCategory } from './bannerPresets';
import { LOGO_PRESETS, LogoVariant, LogoPreset, getLogoVariantInfo, isAnimatedLogoUrl, getBusinessCardLogoUrl } from './logoPresets';
import { buildSemanticAudit, inferOrganizationFromData, resolveAiMetadata } from './aiMetadata';
import { BannerCreatorModal } from './BannerCreatorModal';
import { AlertTriangle, ChevronDown, ChevronRight, ImagePlus, Heart, Plus, Image as ImageIcon, Save, User, X, Check } from 'lucide-react';

export { PRESET_BANNERS, LOGO_PRESETS };
export type { BannerVariant, PresetBannerItem, PresetBannerCategory, DisplayBannerItem, DisplayBannerCategory, LogoVariant, LogoPreset };

interface SavedLogoEntry {
  id: string;
  name?: string;
  url: string;
  staticUrl?: string;
  animatedUrl?: string;
  linkUrl?: string;
  width?: number;
  height?: number;
  borderWidth?: number;
  borderColor?: string;
  borderRadius?: number;
  padding?: number;
}

const normalizeSavedLogo = (raw: any): SavedLogoEntry | null => {
  if (!raw) return null;
  let entry: SavedLogoEntry | null = null;

  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (!clean) return null;
    const isAnim = isAnimatedLogoUrl(clean);
    entry = {
      id: clean,
      url: clean,
      ...(isAnim ? { animatedUrl: clean } : { staticUrl: clean }),
    };
  } else if (typeof raw === 'object' && typeof raw.url === 'string' && raw.url.trim()) {
    const cleanUrl = raw.url.trim();
    const isAnim = isAnimatedLogoUrl(cleanUrl);
    const staticU = raw.staticUrl?.trim() || (!isAnim ? cleanUrl : undefined);
    const animU = raw.animatedUrl?.trim() || (isAnim ? cleanUrl : undefined);
    entry = {
      id: raw.id || cleanUrl,
      name: raw.name,
      url: staticU || cleanUrl,
      ...(staticU ? { staticUrl: staticU } : {}),
      ...(animU ? { animatedUrl: animU } : {}),
      linkUrl: raw.linkUrl || '',
      width: raw.width ?? 80,
      height: raw.height ?? 0,
      borderWidth: raw.borderWidth ?? 0,
      borderColor: raw.borderColor || '#000000',
      borderRadius: raw.borderRadius ?? 0,
      padding: raw.padding ?? 0,
    };
  }

  if (!entry) return null;

  // Canonicalize preset logos so fixed/animated variants share a single primary entry
  const candidateUrls = [entry.url, entry.staticUrl, entry.animatedUrl].filter((u): u is string => Boolean(u));
  for (const candidate of candidateUrls) {
    const presetInfo = getLogoVariantInfo(candidate);
    if (presetInfo) {
      const primaryStatic = presetInfo.preset.variants.find(v => !v.isAnimated)?.url;
      const primaryAnim = presetInfo.preset.variants.find(v => v.isAnimated)?.url;
      return {
        ...entry,
        id: `preset:${presetInfo.preset.name}`,
        name: entry.name || presetInfo.preset.name,
        url: primaryStatic || candidate,
        ...(primaryStatic ? { staticUrl: primaryStatic } : {}),
        ...(primaryAnim ? { animatedUrl: primaryAnim } : {}),
      };
    }
  }

  // Ensure primary displayed url prefers non-animated version when available
  if (entry.staticUrl && entry.url !== entry.staticUrl) {
    return { ...entry, url: entry.staticUrl };
  }

  return entry;
};

const dedupeSavedLogos = (entries: SavedLogoEntry[]): SavedLogoEntry[] => {
  const result: SavedLogoEntry[] = [];
  for (const rawEntry of entries) {
    const entry = normalizeSavedLogo(rawEntry);
    if (!entry) continue;

    const entryUrls = [entry.url, entry.staticUrl, entry.animatedUrl].filter((u): u is string => Boolean(u));
    const existingIdx = result.findIndex(item => {
      if (item.id === entry.id) return true;
      const itemUrls = [item.url, item.staticUrl, item.animatedUrl].filter((u): u is string => Boolean(u));
      return entryUrls.some(u => itemUrls.includes(u));
    });

    if (existingIdx === -1) {
      result.push(entry);
    } else {
      const existing = result[existingIdx];
      const mergedStatic = existing.staticUrl || entry.staticUrl;
      const mergedAnim = existing.animatedUrl || entry.animatedUrl;
      result[existingIdx] = {
        ...entry,
        ...existing,
        name: existing.name || entry.name,
        ...(mergedStatic ? { staticUrl: mergedStatic } : {}),
        ...(mergedAnim ? { animatedUrl: mergedAnim } : {}),
        url: mergedStatic || existing.url || entry.url,
        linkUrl: existing.linkUrl || entry.linkUrl || '',
      };
    }
  }
  return result;
};

interface FormPanelProps {
  activeTab: string;
  data: SignatureData;
  onChange: (newData: SignatureData) => void;
  previewMode: 'signature' | 'businessCard';
  focusRequest?: { tab: string; targetId: string; nonce: number } | null;
}

// --- Custom UI Components ---

export const InteractiveCard: React.FC<{ children: React.ReactNode, className?: string, onClick?: (e:any)=>void, style?: any, onDragStart?: any, onDragEnter?: any, onDragOver?: any, onDragEnd?: any, onDrop?: any, draggable?: boolean, editorTargetId?: string, isHighlighted?: boolean }> = ({ children, className = '', onClick, style, onDragStart, onDragEnter, onDragOver, onDragEnd, onDrop, draggable, editorTargetId, isHighlighted = false }) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [isHovered, setIsHovered] = useState(false);

  const classTokens = className.split(/\s+/).filter(Boolean);
  const innerSpacingClasses = classTokens.filter(t => /^-?space-[xy]-/.test(t)).join(' ');
  const outerClasses = classTokens.filter(t => !/^-?space-[xy]-/.test(t)).join(' ');

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <motion.div
      data-editor-target={editorTargetId}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      className={`relative overflow-hidden ${outerClasses} ${isHighlighted ? 'editor-target-highlight' : ''}`}
      style={style}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      draggable={draggable}
    >
      <motion.div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300 mix-blend-overlay"
        style={{
          background: useTransform(
            [mouseX, mouseY],
            ([x, y]) => `radial-gradient(circle 150px at ${x}px ${y}px, rgba(255,255,255,0.8), rgba(255,255,255,0) 100%)`
          ),
          opacity: isHovered ? 1 : 0,
          zIndex: 10
        }}
      />
      <div className={`relative z-10 w-full h-full ${innerSpacingClasses}`}>
        {children}
      </div>
    </motion.div>
  );
};

export const InteractiveButton: React.FC<{ children: React.ReactNode, className?: string, onClick?: (e:any)=>void, title?: string, disabled?: boolean }> = ({ children, className = '', onClick, title, disabled }) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <motion.button
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`relative overflow-hidden ${className}`}
    >
      <motion.div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300 mix-blend-overlay"
        style={{
          background: useTransform(
            [mouseX, mouseY],
            ([x, y]) => `radial-gradient(circle 60px at ${x}px ${y}px, rgba(255,255,255,0.8), rgba(255,255,255,0) 100%)`
          ),
          opacity: isHovered ? 1 : 0,
          zIndex: 10
        }}
      />
      <span className="relative z-20 flex items-center justify-center gap-2 w-full h-full">{children}</span>
    </motion.button>
  );
};

const Toggle = ({ checked, onChange }: { checked: boolean, onChange: (val: boolean) => void }) => (
    <button 
        onClick={() => onChange(!checked)}
        onMouseDown={(e) => e.stopPropagation()} // FIX WINDOWS
        className={`w-11 h-6 rounded-full p-1 transition-all duration-300 active:scale-95 shrink-0 ${checked ? 'bg-primary' : 'bg-slate-300'}`}
    >
        <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-300 ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
    </button>
);

const Slider = ({ value, min, max, onChange, label, step = 1, unit }: { value: number, min: number, max: number, onChange: (val: number) => void, label: string, step?: number, unit?: string }) => (
    <div className="space-y-2">
        <div className="flex justify-between text-xs text-slate-500 font-medium">
            <span>{label}</span>
            <span>{value}{unit !== undefined ? unit : (step < 1 ? '' : 'px')}</span>
        </div>
        <input 
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onMouseDown={(e) => e.stopPropagation()} // FIX WINDOWS
            onChange={(e) => onChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-primary hover:accent-primary-dark transition-all active:scale-[0.99]"
        />
    </div>
);

// --- Constants ---
const ICON_LIST = [
    { id: 'custom-text', name: 'Texte (Bouton)' },
    { id: 'linkedin', name: 'LinkedIn' },
    { id: 'website', name: 'Site Web' }, 
    { id: 'facebook', name: 'Facebook' },
    { id: 'instagram', name: 'Instagram' },
    { id: 'x', name: 'X (Twitter)' },
    { id: 'youtube', name: 'YouTube' },
    { id: 'tiktok', name: 'TikTok' },
    { id: 'whatsapp', name: 'WhatsApp' },
    { id: 'github', name: 'GitHub' },
    { id: 'discord', name: 'Discord' },
    { id: 'spotify', name: 'Spotify' },
    { id: 'pinterest', name: 'Pinterest' },
    { id: 'behance', name: 'Behance' },
    { id: 'dribbble', name: 'Dribbble' },
    { id: 'twitch', name: 'Twitch' },
    { id: 'telegram', name: 'Telegram' },
    { id: 'custom-icon', name: 'Icone Custom' }, // New option
];

const PRESET_AVATARS = [
    "https://placehold.co/100x100/007AFF/FFFFFF?text=Avatar+1",
    "https://placehold.co/100x100/509E2F/FFFFFF?text=Avatar+2",
    "https://placehold.co/100x100/D4145A/FFFFFF?text=Avatar+3",
    "https://placehold.co/100x100/4282C0/FFFFFF?text=Avatar+4"
];

const PRESET_REAL_PHOTOS = [
    "https://placehold.co/300x300/4282C0/FFFFFF?text=Photo+1",
    "https://placehold.co/300x300/509E2F/FFFFFF?text=Photo+2",
    "https://placehold.co/300x300/D4145A/FFFFFF?text=Photo+3"
];




// --- BULK EDITOR COMPONENT ---
const BulkEditor = ({ 
    onClose, 
    onSave, 
    selection, 
    baseSignature,
    allSignatures
}: { 
    onClose: () => void, 
    onSave: (newData: SignatureData, flags: Record<string, boolean>) => void,
    selection: string[],
    baseSignature: SavedSignature,
    allSignatures: SavedSignature[]
}) => {
    // We clone the base signature data to edit it
    const [tempData, setTempData] = useState<SignatureData>(JSON.parse(JSON.stringify(baseSignature.data)));
    
    // Flags to know WHICH fields to apply
    const [flags, setFlags] = useState<Record<string, boolean>>({
        design: false,
        banners: false,
        logos: false,
        newsletter: false,
        donation: false,
        customMedias: false,
    });

    const toggleFlag = (key: string) => setFlags(prev => ({ ...prev, [key]: !prev[key] }));

    const handleExportSelection = () => {
        const selectedSigs = allSignatures.filter(s => selection.includes(s.id));
        let count = 0;
        
        selectedSigs.forEach((sig, index) => {
            setTimeout(() => {
                const fileName = `${sig.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(sig));
                const a = document.createElement('a');
                a.href = dataStr;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
            }, index * 200); // Stagger downloads to avoid browser blocking
            count++;
        });
        
        alert(`Export de ${count} signature(s) lancé ! Surveillez vos téléchargements.`);
    };

    const addTempMedia = () => {
        const newMedia: CustomMedia = {
            id: Math.random().toString(36).substr(2, 9),
            name: 'Nouveau Média',
            type: 'image',
            url: 'https://via.placeholder.com/300x150?text=Media+Custom',
            linkUrl: '',
            width: 300,
            text: '',
            title: '',
            backgroundColor: '#007AFF',
            textColor: '#FFFFFF',
            isVisible: true,
            originalRatio: true
        };
        const newMedias = [...(tempData.customMedias || []), newMedia];
        
        // Update layout to place it roughly correctly in preview
        const newLayout = { ...tempData.customLayout };
        // Determine a safe Y position
        let maxY = 0;
        Object.values(newLayout).forEach((pos: any) => maxY = Math.max(maxY, pos.y));
        newLayout[`media-${newMedias.length - 1}`] = { x: 20, y: maxY + 50 };

        setTempData({ ...tempData, customMedias: newMedias, customLayout: newLayout });
        
        // Auto-enable flag if user adds a media
        if (!flags.customMedias) toggleFlag('customMedias');
    };

    const addTempAdhesion = () => {
        const adhesionTemplate = INITIAL_DATA.customMedias?.find(m => m.id === 'membership-banner-default') || {
            id: 'membership-banner-default',
            name: "Bouton Adhésion",
            type: 'banner',
            url: 'https://placehold.co/500x100/007AFF/FFFFFF?text=Adh%C3%A9sion',
            linkUrl: 'https://example.org/adhesion',
            width: 500,
            height: 100,
            title: "Adhérez à l'association !",
            text: "Montrez votre soutien et rendez nos actions encore plus fortes !",
            backgroundColor: '#007AFF',
            textColor: '#FFFFFF',
            isVisible: true,
            backgroundBlur: 1.5,
            originalRatio: false
        };

        const newMedia: CustomMedia = {
            ...adhesionTemplate,
            id: Math.random().toString(36).substr(2, 9),
        };

        const newMedias = [...(tempData.customMedias || []), newMedia];
        
        const newLayout = { ...tempData.customLayout };
        let maxY = 0;
        Object.values(newLayout).forEach((pos: any) => maxY = Math.max(maxY, pos.y));
        newLayout[`media-${newMedias.length - 1}`] = { x: 20, y: maxY + 50 };

        setTempData({ ...tempData, customMedias: newMedias, customLayout: newLayout });
        
        if (!flags.customMedias) toggleFlag('customMedias');
    };

    const hasTopBanner = tempData.images.some(i => i.placement === 'banner-top');
    const hasBottomBanner = tempData.images.some(i => i.placement === 'banner-bottom');

    const addBanner = (placement: 'banner-top' | 'banner-bottom') => {
        const newBanner: SignatureImage = {
            id: Math.random().toString(36).substr(2, 9),
            placement,
            type: 'image',
            url: 'https://via.placeholder.com/600x100?text=Banniere',
            linkUrl: '',
            width: 425, // Updated default width
            height: 100,
            originalRatio: true,
            borderRadius: 0,
            isVisible: true
        };
        setTempData({ ...tempData, images: [...tempData.images, newBanner] });
    };

    // USE PORTAL TO RENDER OUTSIDE THE CONSTRAINED PARENT
    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">Édition Multiple</h2>
                        <p className="text-xs text-slate-500">Modification de {selection.length} signatures. Cochez les éléments à mettre à jour.</p>
                    </div>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-4 py-2 text-slate-500 hover:bg-slate-200 rounded-lg text-sm font-medium">Annuler</button>
                        
                        <button 
                            onClick={handleExportSelection} 
                            className="px-5 py-2 bg-slate-800 text-white rounded-lg text-sm font-bold shadow-md hover:bg-slate-900 flex items-center gap-2"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                            Exporter la sélection
                        </button>
                        
                        <button 
                            onClick={() => onSave(tempData, flags)} 
                            className="px-6 py-2 bg-primary text-white rounded-lg text-sm font-bold shadow-lg hover:bg-primary-dark border border-primary/20"
                        >
                            Appliquer modifications
                        </button>
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {/* Left: Controls */}
                    <div className="w-1/3 border-r border-slate-200 overflow-y-auto p-6 space-y-8 bg-white text-left">
                        
                        {/* 1. Design & Colors */}
                        <div className={`p-4 rounded-xl border-2 transition-colors ${flags.design ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">Design & Couleurs</h3>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('design')}>Appliquer à tous</label>
                                    <Toggle checked={flags.design} onChange={() => toggleFlag('design')} />
                                </div>
                            </div>
                            <div className={`space-y-4 transition-opacity ${flags.design ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                <div className="grid grid-cols-2 gap-4">
                                    <div><label className="text-xs font-bold text-slate-500">Primaire</label><input type="color" value={tempData.primaryColor} onChange={(e) => setTempData({...tempData, primaryColor: e.target.value})} className="w-full h-8 rounded cursor-pointer" /></div>
                                    <div><label className="text-xs font-bold text-slate-500">Secondaire</label><input type="color" value={tempData.secondaryColor} onChange={(e) => setTempData({...tempData, secondaryColor: e.target.value})} className="w-full h-8 rounded cursor-pointer" /></div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-500">Police</label>
                                    <select value={tempData.fontFamily} onChange={(e) => setTempData({...tempData, fontFamily: e.target.value})} className="w-full p-2 border rounded text-sm">
                                        <option value="Helvetica, Arial, sans-serif">Helvetica / Arial</option>
                                        <option value="'Times New Roman', Times, serif">Times New Roman</option>
                                        <option value="'Inter', sans-serif">Inter</option>
                                        <option value="'neighbor', sans-serif">Neighbor</option>
                                        <option value="'fractul-variable', sans-serif">Fractul Variable</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* 2. Banners & Medias */}
                        <div className={`p-4 rounded-xl border-2 transition-colors ${flags.banners ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">Bannières Fixes</h3>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('banners')}>Appliquer à tous</label>
                                    <Toggle checked={flags.banners} onChange={() => toggleFlag('banners')} />
                                </div>
                            </div>
                            <div className={`space-y-4 transition-opacity ${flags.banners ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                <p className="text-xs text-slate-500">Modifie uniquement les bannières fixes (Haut / Bas) définies dans le modèle.</p>
                                
                                {tempData.images.filter(i => i.placement.includes('banner')).map((img) => (
                                    <div key={img.id} className="flex gap-2 items-center text-sm group">
                                        <div className="w-10 h-6 bg-slate-200 rounded overflow-hidden flex-shrink-0"><img crossOrigin="anonymous" src={img.url} className="w-full h-full object-cover" /></div>
                                        <input type="text" value={img.url} onChange={(e) => {
                                            const newImages = [...tempData.images];
                                            const idx = newImages.findIndex(x => x.id === img.id);
                                            if(idx > -1) newImages[idx] = { ...newImages[idx], url: e.target.value };
                                            setTempData({...tempData, images: newImages});
                                        }} className="flex-1 p-1 border rounded" />
                                        <button onClick={() => {
                                            const newImages = tempData.images.filter(x => x.id !== img.id);
                                            setTempData({...tempData, images: newImages});
                                        }} className="text-slate-300 hover:text-red-500 p-1" title="Supprimer la bannière">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                        </button>
                                    </div>
                                ))}

                                {/* Add Banner Buttons if missing */}
                                <div className="flex gap-2">
                                    {!hasTopBanner && (
                                        <button onClick={() => addBanner('banner-top')} className="text-xs py-1 px-2 border border-dashed rounded text-slate-500 hover:border-primary hover:text-primary transition-colors flex-1">
                                            + Bannière Haut
                                        </button>
                                    )}
                                    {!hasBottomBanner && (
                                        <button onClick={() => addBanner('banner-bottom')} className="text-xs py-1 px-2 border border-dashed rounded text-slate-500 hover:border-primary hover:text-primary transition-colors flex-1">
                                            + Bannière Bas
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 3. Logos */}
                        <div className={`p-4 rounded-xl border-2 transition-colors ${flags.logos ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">Logos & Partenaires</h3>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('logos')}>Appliquer à tous</label>
                                    <Toggle checked={flags.logos} onChange={() => toggleFlag('logos')} />
                                </div>
                            </div>
                            <div className={`grid grid-cols-4 gap-2 transition-opacity ${flags.logos ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                {tempData.logos.map((l, i) => (
                                    <div key={i} className="border p-1 rounded bg-white relative group">
                                        <img crossOrigin="anonymous" src={l.url} className="w-full h-8 object-contain" />
                                        <button onClick={() => {
                                            const newLogos = tempData.logos.filter((_, idx) => idx !== i);
                                            setTempData({...tempData, logos: newLogos});
                                        }} className="absolute -top-1 -right-1 bg-red-500 text-white w-4 h-4 rounded-full text-[8px] hidden group-hover:flex items-center justify-center">X</button>
                                    </div>
                                ))}
                                <button onClick={() => {
                                    setTempData({...tempData, logos: [...tempData.logos, { id: Math.random().toString(), url: 'https://placehold.co/100x50', width: 80, linkUrl: '', isVisible: true }]});
                                }} className="border-2 border-dashed border-slate-300 rounded flex items-center justify-center text-slate-400 h-10">+</button>
                            </div>
                        </div>

                        {/* 4. MODULES SEPARÉS */}
                        
                        {/* 4.1 Newsletter */}
                        <div className={`p-4 rounded-xl border-2 transition-colors ${flags.newsletter ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">Module Newsletter</h3>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('newsletter')}>Appliquer à tous</label>
                                    <Toggle checked={flags.newsletter} onChange={() => toggleFlag('newsletter')} />
                                </div>
                            </div>
                            <div className={`space-y-3 transition-opacity ${flags.newsletter ? 'opacity-100' : 'opacity-60'}`}>
                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="bulk-news-viz" checked={tempData.newsletter?.isVisible} onChange={(e) => setTempData({...tempData, newsletter: {...tempData.newsletter, isVisible: e.target.checked}})} className="rounded text-primary focus:ring-primary" />
                                    <label htmlFor="bulk-news-viz" className="text-sm font-medium">Afficher la newsletter</label>
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-slate-400">Titre</label>
                                    <input type="text" value={tempData.newsletter?.title} onChange={(e) => setTempData({...tempData, newsletter: {...tempData.newsletter, title: e.target.value}})} className="w-full text-sm border-b border-slate-300 bg-transparent py-1" />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-slate-400">Lien (Brevo...)</label>
                                    <input type="text" value={tempData.newsletter?.url} onChange={(e) => setTempData({...tempData, newsletter: {...tempData.newsletter, url: e.target.value}})} className="w-full text-sm border-b border-slate-300 bg-transparent py-1" placeholder="https://..." />
                                </div>
                            </div>
                        </div>

                         {/* 4.2 Donation */}
                         <div className={`p-4 rounded-xl border-2 transition-colors ${flags.donation ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">Module Don</h3>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('donation')}>Appliquer à tous</label>
                                    <Toggle checked={flags.donation} onChange={() => toggleFlag('donation')} />
                                </div>
                            </div>
                            <div className={`space-y-3 transition-opacity ${flags.donation ? 'opacity-100' : 'opacity-60'}`}>
                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="bulk-don-viz" checked={tempData.donation?.isVisible} onChange={(e) => setTempData({...tempData, donation: {...tempData.donation, isVisible: e.target.checked}})} className="rounded text-primary focus:ring-primary" />
                                    <label htmlFor="bulk-don-viz" className="text-sm font-medium">Afficher le module don</label>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => setTempData({...tempData, donation: {...tempData.donation, style: 'box'}})} className={`flex-1 text-xs py-1 rounded ${tempData.donation?.style === 'box' ? 'bg-slate-800 text-white' : 'bg-white border'}`}>Box Fun</button>
                                    <button onClick={() => setTempData({...tempData, donation: {...tempData.donation, style: 'text'}})} className={`flex-1 text-xs py-1 rounded ${tempData.donation?.style === 'text' ? 'bg-slate-800 text-white' : 'bg-white border'}`}>Texte</button>
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-slate-400">Titre</label>
                                    <input type="text" value={tempData.donation?.title} onChange={(e) => setTempData({...tempData, donation: {...tempData.donation, title: e.target.value}})} className="w-full text-sm border-b border-slate-300 bg-transparent py-1" />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase font-bold text-slate-400">Lien (page d'adhésion...)</label>
                                    <input type="text" value={tempData.donation?.url} onChange={(e) => setTempData({...tempData, donation: {...tempData.donation, url: e.target.value}})} className="w-full text-sm border-b border-slate-300 bg-transparent py-1" placeholder="https://..." />
                                </div>
                            </div>
                        </div>

                        {/* 4.3 Custom Medias */}
                        <div className={`p-4 rounded-xl border-2 transition-colors ${flags.customMedias ? 'border-primary bg-primary/5' : 'border-slate-100 bg-slate-50'}`}>
                            <div className="flex justify-between items-center mb-3">
                                <span className="font-bold text-slate-700">Médias Personnalisés</span>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-primary uppercase cursor-pointer" onClick={() => toggleFlag('customMedias')}>Appliquer à tous</label>
                                    <Toggle checked={flags.customMedias} onChange={() => toggleFlag('customMedias')} />
                                </div>
                            </div>
                            
                            <div className={`space-y-2 transition-opacity ${flags.customMedias ? 'opacity-100' : 'opacity-60 pointer-events-none'}`}>
                                {(tempData.customMedias || []).length === 0 && <p className="text-xs text-slate-400 italic">Aucun média personnalisé.</p>}
                                
                                {(tempData.customMedias || []).map((media, idx) => (
                                    <div key={media.id || idx} className="flex gap-2 items-center bg-white p-2 rounded border border-slate-200">
                                        <div className="w-8 h-8 bg-slate-100 rounded overflow-hidden flex-shrink-0">
                                            <img crossOrigin="anonymous" src={media.url} className="w-full h-full object-cover" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <input 
                                                type="text" 
                                                value={media.name || 'Média'} 
                                                onChange={(e) => {
                                                    const newMedias = [...(tempData.customMedias || [])];
                                                    newMedias[idx] = { ...newMedias[idx], name: e.target.value };
                                                    setTempData({...tempData, customMedias: newMedias});
                                                }}
                                                className="text-xs font-bold w-full bg-transparent border-none p-0 focus:ring-0"
                                                placeholder="Nom du média"
                                            />
                                            <div className="flex gap-2 text-[10px] mt-1">
                                                <button 
                                                    onClick={() => {
                                                        const newMedias = [...(tempData.customMedias || [])];
                                                        newMedias[idx] = { ...newMedias[idx], isVisible: !newMedias[idx].isVisible };
                                                        setTempData({...tempData, customMedias: newMedias});
                                                    }}
                                                    className={`${media.isVisible ? 'text-green-600 bg-green-50 px-1 rounded' : 'text-slate-400 bg-slate-100 px-1 rounded'}`}
                                                >
                                                    {media.isVisible ? 'Visible' : 'Masqué'}
                                                </button>
                                                <input 
                                                    type="text" 
                                                    value={media.url} 
                                                    onChange={(e) => {
                                                        const newMedias = [...(tempData.customMedias || [])];
                                                        newMedias[idx] = { ...newMedias[idx], url: e.target.value };
                                                        setTempData({...tempData, customMedias: newMedias});
                                                    }}
                                                    className="flex-1 bg-transparent border-b border-slate-100 focus:border-primary focus:outline-none"
                                                    placeholder="URL..."
                                                />
                                            </div>
                                        </div>
                                        <button 
                                            onClick={() => {
                                                const newMedias = (tempData.customMedias || []).filter((_, i) => i !== idx);
                                                setTempData({...tempData, customMedias: newMedias});
                                            }}
                                            className="text-slate-300 hover:text-red-500 px-2"
                                        >
                                            ×
                                        </button>
                                    </div>
                                ))}

                                <div className="flex gap-2 mt-2">
                                    <button 
                                        onClick={addTempMedia}
                                        className="flex-1 py-2 border border-dashed border-slate-300 text-slate-500 rounded text-xs hover:border-primary hover:text-primary transition-colors"
                                    >
                                        + Média Image
                                    </button>
                                    <button 
                                        onClick={addTempAdhesion}
                                        className="flex-1 py-2 border border-dashed border-indigo-300 text-indigo-500 rounded text-xs hover:border-indigo-600 hover:text-indigo-600 transition-colors bg-indigo-50/50"
                                    >
                                        + Bouton Adhésion
                                    </button>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Right: Preview */}
                    <div className="flex-1 bg-slate-200 flex flex-col items-center justify-center p-8 relative overflow-hidden">
                        <div className="absolute top-4 left-4 bg-white/90 backdrop-blur px-3 py-1 rounded text-xs font-bold text-slate-500 shadow-sm z-10">
                            Aperçu basé sur : {baseSignature.name}
                        </div>
                        
                        {/* Visual Helper for Locked Fields */}
                        <div className="absolute top-4 right-4 flex flex-col gap-1 items-end z-10">
                            <div className="flex items-center gap-2 bg-red-100/90 text-red-800 px-3 py-1 rounded text-xs font-bold border border-red-200">
                                <span className="line-through opacity-50">Données Personnelles</span>
                                <span>(Verrouillées)</span>
                            </div>
                            <div className="flex items-center gap-2 bg-green-100/90 text-green-800 px-3 py-1 rounded text-xs font-bold border border-green-200">
                                <span>Données Partagées</span>
                                <span>(Modifiables)</span>
                            </div>
                        </div>

                        {/* The Preview Component */}
                        <div className="transform scale-90 origin-center pointer-events-none select-none shadow-2xl rounded-xl overflow-hidden bg-white">
                            <PreviewArea data={tempData} isBulkMode={true} previewMode="signature" setPreviewMode={() => {}} />
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export const FormPanel: React.FC<FormPanelProps> = ({ activeTab, data, onChange, previewMode, focusRequest }) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const panelScrollRef = useRef<HTMLDivElement>(null);
  const [highlightedTargetId, setHighlightedTargetId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const lastHandledFocusNonceRef = useRef<number | null>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const dragItem = useRef<number | null>(null);
  const [activeDraggableId, setActiveDraggableId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  
  // Local Storage States
  const [savedAvatars, setSavedAvatars] = useState<string[]>([]);
  const [savedLogos, setSavedLogos] = useState<SavedLogoEntry[]>([]);
  const [savedBanners, setSavedBanners] = useState<string[]>([]);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);
  const [mySignatures, setMySignatures] = useState<SavedSignature[]>([]);
  
  // UI States
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [expandAvatars, setExpandAvatars] = useState(false);
  const [showCustomAvatarInput, setShowCustomAvatarInput] = useState(false);
  const [customAvatarDraft, setCustomAvatarDraft] = useState('');
  const [customAvatarTarget, setCustomAvatarTarget] = useState<'photo' | 'persona'>('photo');
  const [avatarDraftImgError, setAvatarDraftImgError] = useState(false);
  const [openAvatarPersonas, setOpenAvatarPersonas] = useState(false);
  const [avatarAddModal, setAvatarAddModal] = useState<{ imageId: string; target: 'photo' | 'persona' } | null>(null);
  const [avatarModalUrl, setAvatarModalUrl] = useState('');
  const [avatarModalTarget, setAvatarModalTarget] = useState<'photo' | 'persona'>('photo');
  const [avatarModalImgError, setAvatarModalImgError] = useState(false);
  const [customRealPhotos, setCustomRealPhotos] = useState<string[]>(() => {
      try {
          const saved = localStorage.getItem('loyus_custom_real_photos');
          const parsed = saved ? JSON.parse(saved) : [];
          if (!Array.isArray(parsed)) return [];
          const cleaned = Array.from(
              new Set(parsed.filter((u): u is string => typeof u === 'string' && !PRESET_REAL_PHOTOS.includes(u)))
          );
          if (cleaned.length !== parsed.length) {
              localStorage.setItem('loyus_custom_real_photos', JSON.stringify(cleaned));
          }
          return cleaned;
      } catch {
          return [];
      }
  });
  const [customPersonas, setCustomPersonas] = useState<string[]>(() => {
      try {
          const saved = localStorage.getItem('loyus_custom_personas');
          const parsed = saved ? JSON.parse(saved) : [];
          if (!Array.isArray(parsed)) return [];
          const cleaned = Array.from(
              new Set(parsed.filter((u): u is string => typeof u === 'string' && !PRESET_AVATARS.includes(u)))
          );
          if (cleaned.length !== parsed.length) {
              localStorage.setItem('loyus_custom_personas', JSON.stringify(cleaned));
          }
          return cleaned;
      } catch {
          return [];
      }
  });
  const [expandBanners, setExpandBanners] = useState(false);
  const [expandedLogos, setExpandedLogos] = useState<string[]>([]);
  const [bannerCategoryFilter, setBannerCategoryFilter] = useState<string>('Tous');
  const [openArchivedBanners, setOpenArchivedBanners] = useState(false);
  const [socialDropdown, setSocialDropdown] = useState<number | null>(null);
  const [showNewLogoForm, setShowNewLogoForm] = useState(false);
  const [newLogoDraft, setNewLogoDraft] = useState({
      name: '',
      staticUrl: '',
      animatedUrl: '',
      defaultMode: 'static' as 'static' | 'animated',
      linkUrl: '',
  });
  const [openAiSection, setOpenAiSection] = useState(false);
  const [showAiAudit, setShowAiAudit] = useState(false);
  const [showAiBestPractices, setShowAiBestPractices] = useState(false);
  const [copiedSemanticHtml, setCopiedSemanticHtml] = useState(false);
  
  const [customPresetBanners, setCustomPresetBanners] = useState<{category: string, items: string[]}[]>(() => {
      try {
          const saved = localStorage.getItem('customPresetBanners');
          return saved ? JSON.parse(saved) : [];
      } catch {
          return [];
      }
  });
  const [hiddenPresetBanners, setHiddenPresetBanners] = useState<string[]>(() => {
      try {
          const saved = localStorage.getItem('hiddenPresetBanners');
          return saved ? JSON.parse(saved) : [];
      } catch {
          return [];
      }
  });
  const [bannerModalImageId, setBannerModalImageId] = useState<string | null>(null);
  const [openBannerLink, setOpenBannerLink] = useState<Record<string, boolean>>({});
  const [openBannerFormat, setOpenBannerFormat] = useState<Record<string, boolean>>({});
  const bannerListRef = useRef<HTMLDivElement>(null);
  const [bannerScrollState, setBannerScrollState] = useState({ canScrollUp: false, canScrollDown: false });

  const updateBannerScrollState = () => {
      const el = bannerListRef.current;
      if (!el) return;
      setBannerScrollState({
          canScrollUp: el.scrollTop > 4,
          canScrollDown: el.scrollHeight - el.scrollTop - el.clientHeight > 6,
      });
  };

  const bannerVisibilityKey = data.images.map(i => `${i.id}:${i.isVisible}`).join(',');
  useEffect(() => {
      if (activeTab !== 'images') return;
      const raf = requestAnimationFrame(updateBannerScrollState);
      return () => cancelAnimationFrame(raf);
  }, [activeTab, bannerCategoryFilter, openArchivedBanners, customPresetBanners, hiddenPresetBanners, bannerVisibilityKey]);

  const allPresetBanners = useMemo<DisplayBannerCategory[]>(() => {
      const mergedMap = new Map<string, DisplayBannerItem[]>();
      PRESET_BANNERS.forEach(c => {
          const visibleItems: DisplayBannerItem[] = [];
          c.items.forEach(rawItem => {
              const item: DisplayBannerItem = typeof rawItem === 'string' ? { url: rawItem } : { ...rawItem };
              const allUrls = item.variants && item.variants.length > 0 
                  ? [item.url, ...item.variants.map(v => v.url)]
                  : [item.url];
              if (!allUrls.every(u => hiddenPresetBanners.includes(u))) {
                  visibleItems.push(item);
              }
          });
          if (visibleItems.length > 0) {
              mergedMap.set(c.category, [...visibleItems]);
          }
      });
      customPresetBanners.forEach(c => {
          const visibleItems: DisplayBannerItem[] = c.items
              .filter(url => !hiddenPresetBanners.includes(url))
              .map(url => ({ url }));
          if (visibleItems.length > 0) {
              if (mergedMap.has(c.category)) {
                  const existing = mergedMap.get(c.category)!;
                  visibleItems.forEach(vi => {
                      if (!existing.some(ex => ex.url === vi.url)) {
                          existing.push(vi);
                      }
                  });
              } else {
                  mergedMap.set(c.category, [...visibleItems]);
              }
          }
      });
      return Array.from(mergedMap.entries()).map(([category, items]) => ({ category, items }));
  }, [customPresetBanners, hiddenPresetBanners]);

  const addBannerToCatalog = (url: string, category: string) => {
      const cleanUrl = url.trim();
      const cleanCategory = category.trim();
      if (!cleanUrl || !cleanCategory) return;

      const newCustom = customPresetBanners.map(c => ({ ...c, items: [...c.items] }));
      const existingCat = newCustom.find(c => c.category === cleanCategory);
      if (existingCat) {
          if (!existingCat.items.includes(cleanUrl)) {
              existingCat.items.push(cleanUrl);
          }
      } else {
          newCustom.push({ category: cleanCategory, items: [cleanUrl] });
      }

      setCustomPresetBanners(newCustom);
      localStorage.setItem('customPresetBanners', JSON.stringify(newCustom));
  };

  const removePresetBanner = (category: string, url: string, e: React.MouseEvent) => {
      e.stopPropagation();
      
      const defaultCat = PRESET_BANNERS.find(c => c.category === category);
      const isDefault = defaultCat && defaultCat.items.some(i => {
          if (typeof i === 'string') return i === url;
          return i.url === url || (i.variants && i.variants.some(v => v.url === url));
      });
      if (isDefault) {
          const newHidden = [...hiddenPresetBanners, url];
          setHiddenPresetBanners(newHidden);
          localStorage.setItem('hiddenPresetBanners', JSON.stringify(newHidden));
      } else {
          const newCustom = customPresetBanners.map(c => {
              if (c.category === category) {
                  return { ...c, items: c.items.filter(i => i !== url) };
              }
              return c;
          }).filter(c => c.items.length > 0);
          setCustomPresetBanners(newCustom);
          localStorage.setItem('customPresetBanners', JSON.stringify(newCustom));
      }
  };
  
  // EDIT MODAL STATE (Replaces Inline Renaming)
  const [editSignatureModal, setEditSignatureModal] = useState<{ isOpen: boolean, id: string, name: string, category: string } | null>(null);
  const [overwriteConfirmSig, setOverwriteConfirmSig] = useState<SavedSignature | null>(null);
  const [overwrittenSigId, setOverwrittenSigId] = useState<string | null>(null);

  // Folders State
  const [openFolders, setOpenFolders] = useState<string[]>([]);

  // BULK SELECTION STATE
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkModal, setShowBulkModal] = useState(false);

  const inputClass = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all";
  const labelClass = "block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5";
  const groupClass = "space-y-6 animate-fade-in pb-24 lg:pb-10";
  const addBtnClass = "w-full p-4 border-2 border-dashed rounded-xl text-left transition-all active:scale-[0.98] group flex items-center gap-4 border-slate-300 bg-slate-50 hover:border-slate-400 mt-4";

  // Safety cleanup so dragged cards never stay grayed out if drag ends outside target
  useEffect(() => {
      if (!draggingId) return;
      const resetDrag = () => {
          dragItem.current = null;
          setDraggingId(null);
          setActiveDraggableId(null);
      };
      window.addEventListener('dragend', resetDrag);
      window.addEventListener('drop', resetDrag);
      window.addEventListener('mouseup', resetDrag);
      return () => {
          window.removeEventListener('dragend', resetDrag);
          window.removeEventListener('drop', resetDrag);
          window.removeEventListener('mouseup', resetDrag);
      };
  }, [draggingId]);

  // One-time initialization & migrations on mount
  useEffect(() => {
      const rawLogos = JSON.parse(localStorage.getItem('loyus_saved_logos') || '[]');
      let loadedLogos: SavedLogoEntry[] = Array.isArray(rawLogos)
          ? dedupeSavedLogos(rawLogos.map(normalizeSavedLogo).filter((x): x is SavedLogoEntry => x !== null))
          : [];
      if (!localStorage.getItem('loyus_logos_seeded_v1')) {
          const presetSeedEntries: SavedLogoEntry[] = LOGO_PRESETS.map(preset => {
              const staticVar = preset.variants.find(v => !v.isAnimated);
              const animVar = preset.variants.find(v => v.isAnimated);
              return {
                  id: `preset:${preset.name}`,
                  name: preset.name,
                  url: staticVar?.url || animVar?.url || preset.variants[0].url,
                  ...(staticVar ? { staticUrl: staticVar.url } : {}),
                  ...(animVar ? { animatedUrl: animVar.url } : {}),
              };
          });
          loadedLogos = dedupeSavedLogos([...presetSeedEntries, ...loadedLogos]);
          localStorage.setItem('loyus_saved_logos', JSON.stringify(loadedLogos));
          localStorage.setItem('loyus_logos_seeded_v1', 'true');
      } else if (Array.isArray(rawLogos) && loadedLogos.length !== rawLogos.length) {
          localStorage.setItem('loyus_saved_logos', JSON.stringify(loadedLogos));
      }

      let loadedSignatures: SavedSignature[] = JSON.parse(localStorage.getItem('loyus_my_signatures') || '[]');
      const presetIds = PRESET_SIGNATURES.map(p => p.id);

      const hasInitialized = localStorage.getItem('loyus_presets_initialized_v7');
      if (!hasInitialized) {
          loadedSignatures = loadedSignatures.filter(s => !presetIds.includes(s.id));

          loadedSignatures = loadedSignatures.map(sig => {
              const newData = cloneSignatureData(sig.data);

              if (newData.images) {
                  newData.images = newData.images.map(img => {
                      const modified = { ...img };
                      if ((modified.placement === 'banner-bottom' || modified.placement === 'banner-top') && modified.width === 500) {
                          modified.width = 425;
                      }
                      return modified;
                  });
              }

              return { ...sig, data: newData };
          });

          loadedSignatures = [...cloneSignatureData(PRESET_SIGNATURES), ...loadedSignatures];
          localStorage.setItem('loyus_my_signatures', JSON.stringify(loadedSignatures));
          localStorage.setItem('loyus_presets_initialized_v7', 'true');
      }

      if (!localStorage.getItem('loyus_presets_initialized_v19')) {
          loadedSignatures = loadedSignatures.filter(s => !presetIds.includes(s.id));
          loadedSignatures = [...cloneSignatureData(PRESET_SIGNATURES), ...loadedSignatures];
          localStorage.setItem('loyus_my_signatures', JSON.stringify(loadedSignatures));
          localStorage.setItem('loyus_presets_initialized_v19', 'true');
      }
  }, []);

  // Read-only sync of lists from localStorage when switching tabs (never modifies active signature data)
  useEffect(() => {
      const rawAvatars = JSON.parse(localStorage.getItem('loyus_saved_avatars') || '[]');
      const loadedAvatars: string[] = Array.isArray(rawAvatars)
          ? Array.from(new Set(rawAvatars.filter((u): u is string => typeof u === 'string' && u.length > 0)))
          : [];
      if (Array.isArray(rawAvatars) && loadedAvatars.length !== rawAvatars.length) {
          localStorage.setItem('loyus_saved_avatars', JSON.stringify(loadedAvatars));
      }
      const rawLogos = JSON.parse(localStorage.getItem('loyus_saved_logos') || '[]');
      const loadedLogos: SavedLogoEntry[] = Array.isArray(rawLogos)
          ? dedupeSavedLogos(rawLogos.map(normalizeSavedLogo).filter((x): x is SavedLogoEntry => x !== null))
          : [];
      const rawBanners = JSON.parse(localStorage.getItem('loyus_saved_banners') || '[]');
      const loadedBanners: string[] = Array.isArray(rawBanners)
          ? Array.from(new Set(rawBanners.filter((u): u is string => typeof u === 'string' && u.length > 0)))
          : [];
      if (Array.isArray(rawBanners) && loadedBanners.length !== rawBanners.length) {
          localStorage.setItem('loyus_saved_banners', JSON.stringify(loadedBanners));
      }
      const loadedTemplates = JSON.parse(localStorage.getItem('loyus_saved_templates') || '[]');
      const loadedSignatures: SavedSignature[] = JSON.parse(localStorage.getItem('loyus_my_signatures') || '[]');

      setSavedAvatars(loadedAvatars);
      setSavedLogos(loadedLogos);
      setSavedBanners(loadedBanners);
      setSavedTemplates(loadedTemplates);
      setMySignatures(loadedSignatures);

      if (openFolders.length === 0) {
          const categories = Array.from(new Set(loadedSignatures.map(s => s.category || 'Non classé'))).filter(c => c !== 'Archives');
          setOpenFolders(categories);
      }
  }, [activeTab]);

  // Fast, animated scroll & highlight when clicking an item in the signature preview (runs once per click nonce)
  useEffect(() => {
      if (!focusRequest || activeTab !== focusRequest.tab) {
          setHighlightedTargetId(null);
          if (highlightTimerRef.current) {
              window.clearTimeout(highlightTimerRef.current);
              highlightTimerRef.current = null;
          }
          return;
      }

      if (lastHandledFocusNonceRef.current === focusRequest.nonce) {
          return;
      }
      lastHandledFocusNonceRef.current = focusRequest.nonce;

      const { targetId } = focusRequest;
      if (targetId.startsWith('logo-')) {
          const clickedLogoId = targetId.slice(5);
          setExpandedLogos((prev) => (prev.includes(clickedLogoId) ? prev : [...prev, clickedLogoId]));
      }

      setHighlightedTargetId(null);
      if (highlightTimerRef.current) {
          window.clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = null;
      }

      let raf2 = 0;
      let focusTimer = 0;
      const raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
              const container = panelScrollRef.current;
              const targetEl = (container || document).querySelector(
                  `[data-editor-target="${targetId}"]`
              ) as HTMLElement | null;

              if (targetEl) {
                  if (container) {
                      const containerRect = container.getBoundingClientRect();
                      const targetRect = targetEl.getBoundingClientRect();
                      const offsetTop = targetRect.top - containerRect.top + container.scrollTop;
                      const desiredTop = Math.max(
                          0,
                          offsetTop - Math.max(24, (container.clientHeight - targetRect.height) / 2.6)
                      );
                      container.scrollTo({ top: desiredTop, behavior: 'smooth' });
                  } else {
                      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }

                  setHighlightedTargetId(targetId);

                  if (window.innerWidth >= 1024 && targetId.startsWith('block-')) {
                      focusTimer = window.setTimeout(() => {
                          const inputEl = targetEl.querySelector(
                              'input[data-primary-field="true"]'
                          ) as HTMLInputElement | null;
                          inputEl?.focus({ preventScroll: true });
                      }, 220);
                  }

                  highlightTimerRef.current = window.setTimeout(() => {
                      setHighlightedTargetId(null);
                  }, 1450);
              }
          });
      });

      return () => {
          window.cancelAnimationFrame(raf1);
          window.cancelAnimationFrame(raf2);
          if (focusTimer) window.clearTimeout(focusTimer);
      };
  }, [focusRequest, activeTab]);

  useEffect(() => {
      return () => {
          if (highlightTimerRef.current) {
              window.clearTimeout(highlightTimerRef.current);
          }
      };
  }, []);

  // --- Handlers ---

  // FIX: Functional update for reliable toggling
  const toggleFolder = (cat: string) => {
      setOpenFolders(prev => {
          if (prev.includes(cat)) {
              return prev.filter(c => c !== cat);
          } else {
              return [...prev, cat];
          }
      });
  };

  // NEW: Delete a whole group/folder
  const deleteGroup = (category: string, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      
      const count = mySignatures.filter(s => (s.category || 'Non classé') === category).length;
      if (!window.confirm(`Êtes-vous sûr de vouloir supprimer le dossier "${category}" et ses ${count} signatures ? Cette action est irréversible.`)) {
          return;
      }

      // Remove signatures belonging to this category
      const newSignatures = mySignatures.filter(s => (s.category || 'Non classé') !== category);
      setMySignatures(newSignatures);
      localStorage.setItem('loyus_my_signatures', JSON.stringify(newSignatures));
      
      // Clean up selection if any deleted signature was selected
      const idsToDelete = mySignatures.filter(s => (s.category || 'Non classé') === category).map(s => s.id);
      setSelectedIds(prev => prev.filter(id => !idsToDelete.includes(id)));
  };

  // NEW: Export a whole group/folder
  const exportGroup = (category: string, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();

      const groupSignatures = mySignatures.filter(s => (s.category || 'Non classé') === category);
      
      if (groupSignatures.length === 0) return;

      const fileName = `dossier_${category.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(groupSignatures));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", fileName);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  // Bulk Selection Handlers
  const toggleSelection = (id: string) => {
      if (selectedIds.includes(id)) {
          setSelectedIds(selectedIds.filter(i => i !== id));
      } else {
          setSelectedIds([...selectedIds, id]);
      }
  };

  const toggleFolderSelection = (cat: string, signaturesInFolder: SavedSignature[]) => {
      const idsInFolder = signaturesInFolder.map(s => s.id);
      const allSelected = idsInFolder.every(id => selectedIds.includes(id));
      
      if (allSelected) {
          // Deselect all in this folder
          setSelectedIds(selectedIds.filter(id => !idsInFolder.includes(id)));
      } else {
          // Select all in this folder
          const newIds = [...selectedIds];
          idsInFolder.forEach(id => {
              if (!newIds.includes(id)) newIds.push(id);
          });
          setSelectedIds(newIds);
      }
  };

  const applyBulkChanges = (newData: SignatureData, flags: Record<string, boolean>) => {
      const updatedSignatures = mySignatures.map(sig => {
          if (selectedIds.includes(sig.id)) {
              let updatedData = { ...sig.data };
              
              // 1. Design & Colors
              if (flags.design) {
                  updatedData.primaryColor = newData.primaryColor;
                  updatedData.secondaryColor = newData.secondaryColor;
                  updatedData.fontFamily = newData.fontFamily;
              }

              // 2. Banners Fixed
              if (flags.banners) {
                  // Only update banners (banner-top, banner-bottom) and NOT customMedias
                  const originalAvatar = updatedData.images.find(i => i.placement === 'avatar');
                  const newBanners = newData.images.filter(i => i.placement !== 'avatar');
                  
                  updatedData.images = [
                      ...(originalAvatar ? [originalAvatar] : []),
                      ...newBanners
                  ];
              }

              // 3. Logos
              if (flags.logos) {
                  updatedData.logos = newData.logos;
                  updatedData.logoScale = newData.logoScale;
                  updatedData.logoGap = newData.logoGap;
              }

              // 4. Modules
              if (flags.newsletter) {
                  updatedData.newsletter = newData.newsletter;
              }
              if (flags.donation) {
                  updatedData.donation = newData.donation;
              }

              // 5. Custom Medias (NEW)
              if (flags.customMedias) {
                  updatedData.customMedias = newData.customMedias;
                  // Merge custom layout for new medias to ensure they have positions
                  // We merge specifically media keys from the bulk editor state
                  updatedData.customLayout = {
                      ...updatedData.customLayout,
                      ...newData.customLayout
                  };
              }

              return { ...sig, data: updatedData, date: Date.now() };
          }
          return sig;
      });

      setMySignatures(updatedSignatures);
      localStorage.setItem('loyus_my_signatures', JSON.stringify(updatedSignatures));
      setShowBulkModal(false);
      setSelectedIds([]); // Reset selection
      alert(`${selectedIds.length} signatures mises à jour avec succès !`);
  };

  const updateBlock = (index: number, field: keyof SignatureBlock, value: any) => {
    const newBlocks = [...data.blocks];
    const current = newBlocks[index];
    const patch: Partial<SignatureBlock> = { [field]: value };
    // Freeze business card visibility when toggling email signature visibility so modes stay strictly independent
    if (field === 'isVisible' && current.isBusinessCardVisible === undefined) {
      patch.isBusinessCardVisible = current.isVisible;
    }
    newBlocks[index] = { ...current, ...patch };
    onChange({ ...data, blocks: newBlocks });
  };

  const updateSocial = (index: number, field: keyof SocialItem, value: any) => {
    const newSocials = [...data.socials];
    newSocials[index] = { ...newSocials[index], [field]: value };
    onChange({ ...data, socials: newSocials });
  };

  const updateImage = (id: string, field: keyof SignatureImage, value: any) => {
    const newImages = data.images.map(img => {
      if (img.id !== id) return img;
      const patch: Partial<SignatureImage> = { [field]: value };
      // Keep avatar visibility independent between email signature and business card modes
      if (img.placement === 'avatar' && field === 'isVisible' && img.isBusinessCardVisible === undefined) {
        patch.isBusinessCardVisible = img.isVisible;
      }
      return { ...img, ...patch };
    });
    onChange({ ...data, images: newImages });

    if (field === 'url' && typeof value === 'string' && value.startsWith('http')) {
        const img = data.images.find(i => i.id === id);
        if (img?.placement === 'avatar') {
            saveToHistory('avatar', value);
        }
    }
  };

  const applyPresetBanner = (id: string, categoryName: string, url: string, customLink?: string) => {
    const newImages = data.images.map(img => {
      if (img.id !== id) return img;
      
      let updates: Partial<SignatureImage> = { url, type: 'image', originalRatio: true };
      
      const catLower = categoryName.toLowerCase();
      
      if (customLink) {
          updates.linkType = 'url';
          updates.linkUrl = customLink;
      }
      
      return { ...img, ...updates };
    });
    
    onChange({ ...data, images: newImages });
  };

  const addCustomMedia = () => {
      const isCardMode = previewMode === 'businessCard';
      const newId = 'cm_' + Math.random().toString(36).substr(2, 9);
      const newMedia: CustomMedia = {
          id: newId,
          name: isCardMode ? `Photo Carte ${(data.customMedias || []).length + 1}` : 'Nouveau Média',
          type: 'image',
          url: 'https://placehold.co/500x100/007AFF/FFFFFF?text=Adh%C3%A9sion',
          linkUrl: '',
          width: isCardMode ? 80 : 300,
          height: isCardMode ? 80 : undefined,
          text: '',
          title: 'Mon Titre',
          backgroundColor: '#007AFF',
          textColor: '#FFFFFF',
          isVisible: !isCardMode, // Hidden in signature if added in card mode
          isBusinessCardVisible: isCardMode, // Visible in card mode
          businessCardSide: 'recto',
          businessCardX: 140,
          businessCardY: 90,
          businessCardWidth: 80,
          businessCardHeight: 80,
          borderRadius: 6,
          originalRatio: true
      };
      
      const nextCustomMedias = [...(data.customMedias || []), newMedia];
      let nextBusinessCardImages = data.businessCardImages || [];
      if (isCardMode) {
        nextBusinessCardImages = [...nextBusinessCardImages, {
          id: newId,
          url: newMedia.url,
          x: 140,
          y: 90,
          width: 80,
          height: 80,
          borderRadius: 6,
          side: 'recto'
        }];
      }

      const newData = { ...data, customMedias: nextCustomMedias, businessCardImages: nextBusinessCardImages };
      if (!isCardMode) {
        const count = data.customMedias?.length || 0;
        const safeLayout = { ...newData.customLayout };
        safeLayout[`media-${(data.customMedias || []).length}`] = { x: 50, y: 300 + (count * 50) };
        newData.customLayout = safeLayout;
      }

      onChange(newData);
  };

  const updateCustomMedia = (index: number, field: keyof CustomMedia, value: any) => {
      const newMedias = [...(data.customMedias || [])];
      const prevMedia = newMedias[index];
      const patch: Partial<CustomMedia> = { [field]: value };
      if (field === 'isVisible' && prevMedia.isBusinessCardVisible === undefined) {
        patch.isBusinessCardVisible = false;
      }
      newMedias[index] = { ...prevMedia, ...patch };

      const targetId = newMedias[index].id;
      let nextCardImages = data.businessCardImages || [];

      if (field === 'isBusinessCardVisible' && value === false) {
        // Save latest card geometry back onto customMedia before hiding it from businessCardImages
        const existingCardImg = nextCardImages.find(img => img.id === targetId);
        if (existingCardImg) {
          newMedias[index] = {
            ...newMedias[index],
            businessCardX: existingCardImg.x,
            businessCardY: existingCardImg.y,
            businessCardWidth: existingCardImg.width,
            businessCardHeight: existingCardImg.height,
            businessCardSide: existingCardImg.side || newMedias[index].businessCardSide || 'recto',
            borderRadius: existingCardImg.borderRadius ?? newMedias[index].borderRadius,
          };
        }
        nextCardImages = nextCardImages.filter(img => img.id !== targetId);
      } else if (nextCardImages.some(img => img.id === targetId)) {
        nextCardImages = nextCardImages.map(img => {
          if (img.id === targetId) {
            return {
              ...img,
              ...(field === 'url' ? { url: value } : {}),
              ...(field === 'width' ? { width: value } : {}),
              ...(field === 'height' ? { height: value } : {}),
              ...(field === 'borderRadius' ? { borderRadius: value } : {}),
              ...(field === 'businessCardSide' ? { side: value } : {}),
              ...(field === 'businessCardX' ? { x: value } : {}),
              ...(field === 'businessCardY' ? { y: value } : {})
            };
          }
          return img;
        });
      } else if (newMedias[index].isBusinessCardVisible && (field === 'isBusinessCardVisible' && value === true)) {
        // If it wasn't in businessCardImages, add it back using preserved coordinates
        nextCardImages = [...nextCardImages, {
          id: targetId,
          url: newMedias[index].url,
          x: newMedias[index].businessCardX ?? 140,
          y: newMedias[index].businessCardY ?? 90,
          width: newMedias[index].businessCardWidth ?? newMedias[index].width ?? 80,
          height: newMedias[index].businessCardHeight ?? newMedias[index].height ?? 80,
          borderRadius: newMedias[index].borderRadius ?? 6,
          side: newMedias[index].businessCardSide || 'recto'
        }];
      }

      onChange({ ...data, customMedias: newMedias, businessCardImages: nextCardImages });
  };

  const removeCustomMedia = (index: number) => {
      const targetId = (data.customMedias || [])[index]?.id;
      const newMedias = (data.customMedias || []).filter((_, i) => i !== index);
      const nextCardImages = (data.businessCardImages || []).filter(img => img.id !== targetId);
      onChange({ ...data, customMedias: newMedias, businessCardImages: nextCardImages });
  };

  const updateNewsletter = (field: keyof NewsletterConfig, value: any) => {
      const currentNewsletter = data.newsletter || {
        isVisible: false,
        title: "Newsletter",
        text: "S'abonner",
        buttonText: "Go",
        url: "",
        backgroundColor: "#F5F5F7",
        textColor: "#1C1C1E",
        buttonColor: "#007AFF",
        buttonTextColor: "#FFFFFF",
        backgroundBlur: 0
      };
      onChange({ ...data, newsletter: { ...currentNewsletter, [field]: value } });
  };

  const updateDonation = (field: keyof DonationConfig, value: any) => {
      const currentDonation = data.donation || {
          isVisible: false,
          style: 'text',
          title: "Un petit geste ?",
          text: "Vos dons sont précieux",
          buttonText: "Je donne",
          url: "",
          emoji: "🎁",
          backgroundColor: "#FFF0F5",
          textColor: "#5F0A30",
          buttonColor: "#D4145A",
          buttonTextColor: "#FFFFFF"
      };
      onChange({ ...data, donation: { ...currentDonation, [field]: value } });
  };

  const buildCompanyLogo = (entry: {
      name?: string;
      url: string;
      staticUrl?: string;
      animatedUrl?: string;
      linkUrl?: string;
      width?: number;
      height?: number;
      borderWidth?: number;
      borderColor?: string;
      borderRadius?: number;
      padding?: number;
      isVisible?: boolean;
  }): CompanyLogo => ({
      id: Math.random().toString(36).substr(2, 9),
      ...(entry.name ? { name: entry.name } : {}),
      url: entry.url.trim(),
      ...(entry.staticUrl ? { staticUrl: entry.staticUrl.trim() } : {}),
      ...(entry.animatedUrl ? { animatedUrl: entry.animatedUrl.trim() } : {}),
      linkUrl: entry.linkUrl || '',
      width: entry.width ?? 80,
      ...(entry.height ? { height: entry.height } : {}),
      ...(entry.borderWidth ? { borderWidth: entry.borderWidth } : {}),
      ...(entry.borderColor ? { borderColor: entry.borderColor } : {}),
      ...(entry.borderRadius ? { borderRadius: entry.borderRadius } : {}),
      ...(entry.padding ? { padding: entry.padding } : {}),
      isVisible: entry.isVisible ?? true,
  });

  const addLogo = (url: string, name?: string) => {
      const cleanUrl = url.trim();
      if (!cleanUrl) return;
      const isAnim = isAnimatedLogoUrl(cleanUrl);
      const newLogo = buildCompanyLogo({
          name,
          url: cleanUrl,
          ...(isAnim ? { animatedUrl: cleanUrl } : { staticUrl: cleanUrl }),
      });
      const newData = { ...data, logos: [...data.logos, newLogo] };
      if (!newData.layoutOrder.includes('logos')) {
          newData.layoutOrder = [...newData.layoutOrder, 'logos'];
      }
      if (!newData.customLayout['logos']) {
          newData.customLayout = { ...newData.customLayout, 'logos': { x: 140, y: 220 } };
      }

      onChange(newData);

      if (cleanUrl.startsWith('http')) {
          saveToHistory('logo', cleanUrl);
      }
  };

  const findSavedEntryIndexInSignature = (entry: SavedLogoEntry) => {
      const candidates = [entry.url, entry.staticUrl, entry.animatedUrl].filter((u): u is string => Boolean(u));
      return data.logos.findIndex(l =>
          candidates.includes(l.url) ||
          (l.staticUrl && candidates.includes(l.staticUrl)) ||
          (l.animatedUrl && candidates.includes(l.animatedUrl))
      );
  };

  const toggleSavedLogoInSignature = (entry: SavedLogoEntry) => {
      const existingIdx = findSavedEntryIndexInSignature(entry);
      if (existingIdx !== -1) {
          const removedId = data.logos[existingIdx].id;
          const nextLogos = data.logos.filter((_, i) => i !== existingIdx);
          const nextBackLogos = (data.businessCardBackLogos || []).filter(id => id !== removedId);
          onChange({
              ...data,
              logos: nextLogos,
              ...(data.businessCardBackLogos ? { businessCardBackLogos: nextBackLogos } : {}),
              ...(data.businessCardBackLogo === removedId ? { businessCardBackLogo: nextBackLogos[0] || (nextLogos[0]?.id ?? 'none') } : {}),
          });
      } else {
          const newLogo = buildCompanyLogo(entry);
          const newData: SignatureData = { ...data, logos: [...data.logos, newLogo] };
          if (!newData.layoutOrder.includes('logos')) {
              newData.layoutOrder = [...newData.layoutOrder, 'logos'];
          }
          if (!newData.customLayout['logos']) {
              newData.customLayout = { ...newData.customLayout, 'logos': { x: 140, y: 220 } };
          }
          onChange(newData);
      }
  };

  const updateLogo = (index: number, field: keyof CompanyLogo, value: any) => {
      const newLogos = [...data.logos];
      newLogos[index] = { ...newLogos[index], [field]: value };
      onChange({ ...data, logos: newLogos });

      if (field === 'url' && typeof value === 'string' && value.startsWith('http')) {
        saveToHistory('logo', value);
      }
  };
  
  const removeLogo = (index: number) => {
      const removedId = data.logos[index]?.id;
      const newLogos = data.logos.filter((_, i) => i !== index);
      const nextBackLogos = (data.businessCardBackLogos || []).filter(id => id !== removedId);
      onChange({
          ...data,
          logos: newLogos,
          ...(data.businessCardBackLogos ? { businessCardBackLogos: nextBackLogos } : {}),
          ...(removedId && data.businessCardBackLogo === removedId ? { businessCardBackLogo: nextBackLogos[0] || (newLogos[0]?.id ?? 'none') } : {}),
      });
  };

  const moveLogo = (fromIndex: number, toIndex: number) => {
      if (toIndex < 0 || toIndex >= data.logos.length || fromIndex === toIndex) return;
      const newLogos = [...data.logos];
      const [moved] = newLogos.splice(fromIndex, 1);
      newLogos.splice(toIndex, 0, moved);
      onChange({ ...data, logos: newLogos });
  };

  const addBlock = () => {
    const isCardMode = previewMode === 'businessCard';
    const newId = Math.random().toString(36).substr(2, 9);
    const newBlock: SignatureBlock = {
      id: newId,
      type: 'custom',
      label: isCardMode ? 'Info Carte' : 'Info',
      value: isCardMode ? 'Nouveau texte' : '',
      isVisible: !isCardMode, // Hidden in email signature if added in card mode
      isBusinessCardVisible: true, // Active in card mode (and explicitly tracked if added in signature mode)
      displayLabel: false,
    };
    const newData = { ...data, blocks: [...data.blocks, newBlock] };
    newData.layoutOrder = [...newData.layoutOrder, newId];
    newData.customLayout = { ...newData.customLayout, [newId]: { x: 50, y: 150 + (data.blocks.length * 30) } };
    onChange(newData);
  };

  const getLogoLabel = (url: string) => {
      const info = getLogoVariantInfo(url);
      if (info) return info.preset.name;
      return "Logo Personnalisé";
  };

  const openSystemFolder = () => {
      // @ts-ignore
      if (window.require) {
          // @ts-ignore
          const { ipcRenderer } = window.require('electron');
          ipcRenderer.send('open-user-data');
      } else {
          alert("Disponible uniquement sur l'application Desktop");
      }
  };

  // --- HELPER FUNCTIONS ---
  const getSocialIcon = (network: string, customIcon?: string) => {
      if (network === 'custom-text') return <span className="font-bold text-[10px]">TXT</span>;
      if (network === 'custom-icon') return customIcon ? <img src={customIcon} className="w-4 h-4 object-contain" alt="" /> : <span className="font-bold text-[10px]">IMG</span>;
      
      if (network === 'linkedin') return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>;
      
      if (network === 'website') return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"/></svg>;

      const map: Record<string, string> = {
        twitter: 'x', x: 'x', facebook: 'facebook', instagram: 'instagram',
        youtube: 'youtube', tiktok: 'tiktok', github: 'github',
        behance: 'behance', dribbble: 'dribbble', whatsapp: 'whatsapp', telegram: 'telegram',
        spotify: 'spotify', pinterest: 'pinterest', discord: 'discord',
        twitch: 'twitch'
      };
      
      const slug = map[network] || network;
      return <img src={`https://cdn.simpleicons.org/${slug}/000`} width="14" height="14" alt={network} />;
  };

  const changeTemplate = (tplId: string) => {
      let newData = { ...data, templateId: tplId as any };

      // Revert font to default if switching away from the Lieu template and font was Fractul
      if (tplId !== 'lieu' && data.fontFamily === "'fractul-variable', sans-serif") {
          newData.fontFamily = "Helvetica, Arial, sans-serif";
      }

      // Spécificités du modèle Association
      if (tplId === 'association') {
          newData.primaryColor = '#D4145A'; // Magenta
          // Activer les 3 logos principaux
          newData.logos = newData.logos.map(l => {
              if (['l1', 'l2', 'l3'].includes(l.id)) return { ...l, isVisible: true };
              return l;
          });
      }

      // Spécificités du modèle Lieu
      if (tplId === 'lieu') {
          newData.primaryColor = '#509E2F'; // Vert Forêt
          newData.fontFamily = "'fractul-variable', sans-serif"; // Police par défaut
          // Activer les logos 1 et 2, désactiver le logo 3
          newData.logos = newData.logos.map(l => {
              if (['l1', 'l2'].includes(l.id)) return { ...l, isVisible: true };
              if (l.id === 'l3') return { ...l, isVisible: false }; 
              return l;
          });
      }

      onChange(newData);
  };

  const createCustomModel = () => {
        // Clone current layout to start
        const newLayout: Record<string, { x: number, y: number }> = {};
        
        // Determine layout strategy based on current template
        const tpl = data.templateId;
        const isRightAvatar = ['association', 'lieu'].includes(tpl);
        const isLeftAvatar = ['modern', 'classic', 'sidebar', 'compact', 'split'].includes(tpl);
        const isHorizontal = tpl === 'horizontal';

        // Base Coordinates
        let startX = 20;
        let startY = 20;
        let contentX = 20;
        let contentY = 20;

        // Avatar Handling
        const avatar = data.images.find(i => i.placement === 'avatar');
        const hasAvatar = avatar && avatar.isVisible;
        const avatarW = avatar?.width || 100;

        if (hasAvatar) {
            if (isLeftAvatar) {
                newLayout['avatar'] = { x: 20, y: 20 };
                contentX = 20 + avatarW + 20; // Offset content
                if (tpl === 'sidebar') contentX += (data.sidebarWidth || 4) + 15;
            } else if (isRightAvatar) {
                // Content stays at 20, Avatar moves right
                // We assume a content width approx 300px for text
                newLayout['avatar'] = { x: 350, y: 20 };
                contentX = 20;
            } else {
                // Fallback / Horizontal (Avatar often middle or left)
                newLayout['avatar'] = { x: 20, y: 20 };
                if (isHorizontal) contentX = 20 + avatarW + 20;
            }
        }

        // Banners (Top)
        const topBanner = data.images.find(i => i.placement === 'banner-top');
        if (topBanner && topBanner.isVisible) {
            newLayout['banner-top'] = { x: 20, y: startY };
            startY += (topBanner.height || 150) + 15;
            contentY = startY;
            if (hasAvatar && isLeftAvatar) newLayout['avatar'].y = startY;
            if (hasAvatar && isRightAvatar) newLayout['avatar'].y = startY;
        }

        // Blocks Loop
        let blockY = contentY;
        data.blocks.forEach((block) => {
            if (block.isVisible) {
                newLayout[block.id] = { x: contentX, y: blockY };
                // Increment Y (Estimate height based on font size)
                const fontSize = block.fontSize || (block.label === 'Nom Complet' ? 18 : 13);
                blockY += fontSize * (data.lineHeight || 1.1) + 8;
            }
        });

        // Socials
        if (data.socials.some(s => s.isVisible)) {
            blockY += 5;
            newLayout['socials'] = { x: contentX, y: blockY };
            blockY += 35; // Icon height approx
        }

        // Footer items (Logos, Medias, Donation, Newsletter)
        // Usually start below the lowest element (either avatar or text)
        let footerY = blockY;
        if (hasAvatar && newLayout['avatar'] && (newLayout['avatar'].y + avatarW) > footerY) {
            footerY = newLayout['avatar'].y + avatarW + 20;
        }

        // Logos
        if (data.logos.some(l => l.isVisible)) {
             newLayout['logos'] = { x: 20, y: footerY };
             footerY += 70; // Logos usually take some height
        }

        // Donation
        if (data.donation?.isVisible) {
             footerY += 10;
             newLayout['donation'] = { x: 20, y: footerY };
             footerY += 100;
        }

        // Newsletter
        if (data.newsletter?.isVisible) {
             footerY += 10;
             newLayout['newsletter'] = { x: 20, y: footerY };
             footerY += 120;
        }

        // Custom Medias
        data.customMedias?.forEach((m, i) => {
            if (m.isVisible) {
                footerY += 10;
                newLayout[`media-${i}`] = { x: 20, y: footerY };
                footerY += (m.height || 100) + 15;
            }
        });

        // Bottom Banner
        const botBanner = data.images.find(i => i.placement === 'banner-bottom');
        if (botBanner && botBanner.isVisible) {
             footerY += 10;
             newLayout['banner-bottom'] = { x: 20, y: footerY };
        }

        onChange({ ...data, templateId: 'custom', customLayout: newLayout });
  };

  // --- Persistence Logic ---

  const saveToHistory = (type: 'avatar' | 'logo' | 'banner', url: string) => {
      if (!url) return;
      if (type === 'avatar') {
          setSavedAvatars(prev => {
              if (prev.includes(url)) return prev;
              const newArr = [url, ...prev].slice(0, 10);
              localStorage.setItem('loyus_saved_avatars', JSON.stringify(newArr));
              return newArr;
          });
      } else if (type === 'logo') {
          setSavedLogos(prev => {
            const entry = normalizeSavedLogo(url);
            if (!entry) return prev;
            const newArr = dedupeSavedLogos([...prev, entry]).slice(-48);
            localStorage.setItem('loyus_saved_logos', JSON.stringify(newArr));
            return newArr;
          });
      } else if (type === 'banner') {
          setSavedBanners(prev => {
            if (prev.includes(url)) return prev;
            const newArr = [url, ...prev].slice(0, 10);
            localStorage.setItem('loyus_saved_banners', JSON.stringify(newArr));
            return newArr;
          });
      }
  };

  const saveConfiguredLogoToLibrary = (entry: SavedLogoEntry) => {
      setSavedLogos(prev => {
          const newArr = dedupeSavedLogos([...prev, entry]).slice(-48);
          localStorage.setItem('loyus_saved_logos', JSON.stringify(newArr));
          return newArr;
      });
  };

  const removeFromHistory = (type: 'avatar' | 'logo' | 'banner', url: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (type === 'avatar') {
          const newArr = savedAvatars.filter(u => u !== url);
          setSavedAvatars(newArr);
          localStorage.setItem('loyus_saved_avatars', JSON.stringify(newArr));
      } else if (type === 'logo') {
          const newArr = savedLogos.filter(u => u.id !== url && u.url !== url);
          setSavedLogos(newArr);
          localStorage.setItem('loyus_saved_logos', JSON.stringify(newArr));
      } else if (type === 'banner') {
          const newArr = savedBanners.filter(u => u !== url);
          setSavedBanners(newArr);
          localStorage.setItem('loyus_saved_banners', JSON.stringify(newArr));
      }
  };

  const addCustomAvatarToCollection = (url: string, target: 'photo' | 'persona') => {
      const clean = url.trim();
      if (!clean) return;
      if (target === 'photo') {
          setCustomRealPhotos(prev => {
              if (prev.includes(clean) || PRESET_REAL_PHOTOS.includes(clean)) return prev;
              const next = [clean, ...prev];
              localStorage.setItem('loyus_custom_real_photos', JSON.stringify(next));
              return next;
          });
      } else {
          setCustomPersonas(prev => {
              if (prev.includes(clean) || PRESET_AVATARS.includes(clean)) return prev;
              const next = [clean, ...prev];
              localStorage.setItem('loyus_custom_personas', JSON.stringify(next));
              return next;
          });
      }
  };

  const removeCustomAvatarFromCollection = (url: string, target: 'photo' | 'persona', e: React.MouseEvent) => {
      e.stopPropagation();
      if (target === 'photo') {
          const next = customRealPhotos.filter(u => u !== url);
          setCustomRealPhotos(next);
          localStorage.setItem('loyus_custom_real_photos', JSON.stringify(next));
      } else {
          const next = customPersonas.filter(u => u !== url);
          setCustomPersonas(next);
          localStorage.setItem('loyus_custom_personas', JSON.stringify(next));
      }
  };

  const openAvatarAddModal = (imageId: string, target: 'photo' | 'persona') => {
      setAvatarModalUrl('');
      setAvatarModalImgError(false);
      setAvatarModalTarget(target);
      setAvatarAddModal({ imageId, target });
  };

  const openTemplateModal = () => {
      setNewTemplateName('');
      setShowSaveTemplateModal(true);
  };

  const confirmSaveTemplate = () => {
      if (!newTemplateName.trim()) return;
      
      const newTemplate: SavedTemplate = {
          id: Math.random().toString(36).substr(2, 9),
          name: newTemplateName,
          customLayout: data.customLayout,
          layoutOrder: data.layoutOrder
      };
      
      const newArr = [...savedTemplates, newTemplate];
      setSavedTemplates(newArr);
      localStorage.setItem('loyus_saved_templates', JSON.stringify(newArr));
      setShowSaveTemplateModal(false);
      setNewTemplateName('');
  };

  const deleteTemplate = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!window.confirm("Supprimer ce modèle ?")) return;
      const newArr = savedTemplates.filter(t => t.id !== id);
      setSavedTemplates(newArr);
      localStorage.setItem('loyus_saved_templates', JSON.stringify(newArr));
  };

  const exportTemplates = () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(savedTemplates));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", "loyus_templates_backup.json");
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  const exportSingleTemplate = (tpl: SavedTemplate, e: React.MouseEvent) => {
      e.stopPropagation();
      const fileName = `modele_${tpl.name.replace(/\s+/g, '_').toLowerCase()}.json`;
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tpl));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", fileName);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  const importTemplates = (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileReader = new FileReader();
      if (e.target.files && e.target.files[0]) {
          fileReader.readAsText(e.target.files[0], "UTF-8");
          fileReader.onload = (event) => {
              try {
                  if (event.target?.result) {
                      const parsed = JSON.parse(event.target.result as string);
                      let newItems: SavedTemplate[] = [];

                      if (Array.isArray(parsed)) {
                          // Bulk Import
                          newItems = parsed;
                      } else if (parsed.id && parsed.customLayout) {
                          // Single Template Import
                          newItems = [parsed];
                      }

                      if (newItems.length > 0) {
                          const currentIds = savedTemplates.map(t => t.id);
                          const uniqueNewItems = newItems.filter((t: SavedTemplate) => !currentIds.includes(t.id));
                          
                          const readyItems = uniqueNewItems.map(item => ({
                              ...item,
                              id: Math.random().toString(36).substr(2, 9)
                          }));

                          const merged = [...savedTemplates, ...readyItems];
                          setSavedTemplates(merged);
                          localStorage.setItem('loyus_saved_templates', JSON.stringify(merged));
                      }
                  }
              } catch (err) {
                  // alert("Erreur lors de l'import : Format invalide.");
              }
          };
      }
  };

  const loadTemplate = (tpl: SavedTemplate) => {
      onChange({
          ...data,
          templateId: 'custom',
          customLayout: cloneSignatureData(tpl.customLayout),
          layoutOrder: cloneSignatureData(tpl.layoutOrder)
      });
  };

  // --- SIGNATURES MANAGEMENT (Saved Tab) ---

  // EDIT MODAL LOGIC
  const startEditingSignature = (sig: SavedSignature, e: React.MouseEvent) => {
      e.stopPropagation();
      setEditSignatureModal({
          isOpen: true,
          id: sig.id,
          name: sig.name,
          category: sig.category || ''
      });
  };

  const saveEditedSignature = () => {
      if (!editSignatureModal) return;
      
      const { id, name, category } = editSignatureModal;
      const updatedSignatures = mySignatures.map(s => {
          if (s.id === id) {
              return { ...s, name: name, category: category };
          }
          return s;
      });
      
      setMySignatures(updatedSignatures);
      localStorage.setItem('loyus_my_signatures', JSON.stringify(updatedSignatures));
      
      // Update open folders just in case the category changed
      if (category && !openFolders.includes(category)) {
          setOpenFolders([...openFolders, category]);
      }

      setEditSignatureModal(null);
  };

  const confirmOverwriteSignature = () => {
      if (!overwriteConfirmSig) return;
      const targetId = overwriteConfirmSig.id;
      const updatedSignatures = mySignatures.map(s => {
          if (s.id === targetId) {
              return {
                  ...s,
                  data: cloneSignatureData(data),
                  date: Date.now()
              };
          }
          return s;
      });
      setMySignatures(updatedSignatures);
      localStorage.setItem('loyus_my_signatures', JSON.stringify(updatedSignatures));
      setOverwriteConfirmSig(null);
      setOverwrittenSigId(targetId);
      window.setTimeout(() => {
          setOverwrittenSigId(prev => (prev === targetId ? null : prev));
      }, 2200);
  };

  const importSignatures = (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileReader = new FileReader();
      if (e.target.files && e.target.files[0]) {
          fileReader.readAsText(e.target.files[0], "UTF-8");
          fileReader.onload = (event) => {
              try {
                  if (event.target?.result) {
                      const parsed = JSON.parse(event.target.result as string);
                      let newItems: SavedSignature[] = [];

                      if (Array.isArray(parsed)) {
                          // Bulk Import (Backup list)
                          newItems = parsed;
                      } else if (parsed.data && parsed.name) {
                          // Single Signature Import (SavedSignature type)
                          newItems = [parsed];
                      } else if (parsed.blocks && parsed.templateId) {
                          // Raw SignatureData Import -> Wrap it
                          newItems = [{
                              id: Math.random().toString(36).substr(2, 9),
                              name: 'Signature Importée',
                              category: 'Import',
                              date: Date.now(),
                              data: parsed as SignatureData
                          }];
                      }

                      if (newItems.length > 0) {
                          const currentIds = mySignatures.map(s => s.id);
                          // Generate new IDs for conflicts to avoid accidental overwrites during simple import
                          const readyItems = newItems.map(item => ({
                              ...item,
                              id: currentIds.includes(item.id) ? Math.random().toString(36).substr(2, 9) : item.id
                          }));

                          const merged = [...mySignatures, ...readyItems];
                          setMySignatures(merged);
                          localStorage.setItem('loyus_my_signatures', JSON.stringify(merged));
                          alert(`${readyItems.length} signature(s) importée(s) !`);
                      }
                  }
              } catch (err) {
                   alert("Erreur lors de l'import. Format invalide.");
              }
          };
      }
  };

  const exportAllSignatures = () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(mySignatures));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", "loyus_signatures_backup.json");
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  const exportSingleSignature = (sig: SavedSignature, e: React.MouseEvent) => {
      e.stopPropagation();
      const fileName = `${sig.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.json`;
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(sig));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", fileName);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
  };

  const updateSignatureFromFile = (targetId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
        fileReader.readAsText(e.target.files[0], "UTF-8");
        fileReader.onload = (event) => {
            try {
                if (event.target?.result) {
                    const parsed = JSON.parse(event.target.result as string);
                    let newData: SignatureData | null = null;
                    
                    // Detect format
                    if (parsed.data && parsed.blocks) {
                         newData = parsed.data; // It's a SavedSignature object
                    } else if (parsed.blocks && parsed.templateId) {
                         newData = parsed; // It's a raw SignatureData object
                    }

                    if (newData) {
                        const updatedSignatures = mySignatures.map(sig => {
                            if (sig.id === targetId) {
                                return { ...sig, data: newData!, date: Date.now() };
                            }
                            return sig;
                        });
                        setMySignatures(updatedSignatures);
                        localStorage.setItem('loyus_my_signatures', JSON.stringify(updatedSignatures));
                        // Reload if it's currently displayed? Optional.
                        if (window.confirm("Signature mise à jour ! Voulez-vous la charger dans l'éditeur maintenant ?")) {
                            onChange(ensureBackLogoDefaultScale(normalizeLoadedSignatureData(newData)));
                        }
                    } else {
                        alert("Le fichier ne contient pas de données de signature valides.");
                    }
                }
            } catch (err) {
                alert("Erreur lors de la lecture du fichier.");
            }
        };
    }
  };

  const loadSignature = (sig: SavedSignature) => {
      setBannerModalImageId(null);
      setAvatarAddModal(null);
      onChange(ensureBackLogoDefaultScale(normalizeLoadedSignatureData(sig.data)));
  };

  const deleteSignature = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      
      if (!window.confirm("Supprimer définitivement cette signature ?")) return;
      const newArr = mySignatures.filter(s => s.id !== id);
      setMySignatures(newArr);
      localStorage.setItem('loyus_my_signatures', JSON.stringify(newArr));
  };

  // Group Signatures by Category
  const groupedSignatures: Record<string, SavedSignature[]> = {};
  mySignatures.forEach(sig => {
      const cat = sig.category || 'Non classé';
      if (!groupedSignatures[cat]) groupedSignatures[cat] = [];
      groupedSignatures[cat].push(sig);
  });
  const categories = Object.keys(groupedSignatures).sort((a, b) => {
      if (a === 'Archives') return 1;
      if (b === 'Archives') return -1;
      return a.localeCompare(b);
  });


  return (
    <motion.div 
      ref={panelScrollRef}
      data-tour="form-panel"
      onMouseMove={handleMouseMove}
      className="w-full lg:w-96 h-[44vh] min-h-[240px] lg:h-full lg:min-h-0 shrink-0 bg-white/60 backdrop-blur-2xl border-b lg:border-b-0 lg:border-r border-slate-200/50 p-6 lg:pt-24 overflow-y-auto shadow-[5px_0_30px_-10px_rgba(0,0,0,0.05)] z-10 scroll-smooth relative"
    >
      <motion.div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background: useTransform(
            [mouseX, mouseY],
            ([x, y]) => `radial-gradient(circle 600px at ${x}px ${y}px, rgba(255,255,255,0.8), rgba(255,255,255,0) 50%)`
          ),
        }}
      />
      
      <div className="relative z-10">
        {activeTab === 'saved' && (
          <div className={groupClass}>
            
            {/* EDIT SIGNATURE MODAL (PORTAL) */}
            {editSignatureModal && editSignatureModal.isOpen && createPortal(
                <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 text-lg mb-4">Modifier la signature</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nom</label>
                                <input 
                                    type="text" 
                                    value={editSignatureModal.name} 
                                    onChange={(e) => setEditSignatureModal({ ...editSignatureModal, name: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                    autoFocus
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Dossier / Groupe</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        list="category-suggestions"
                                        value={editSignatureModal.category} 
                                        onChange={(e) => setEditSignatureModal({ ...editSignatureModal, category: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                        placeholder="Nouveau ou existant"
                                    />
                                    <select 
                                        onChange={(e) => setEditSignatureModal({ ...editSignatureModal, category: e.target.value })}
                                        className="bg-slate-100 border-none rounded-lg text-slate-600 text-xs w-8 cursor-pointer focus:ring-2 focus:ring-primary"
                                        title="Choisir existant"
                                    >
                                        <option value="">📂</option>
                                        {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                <datalist id="category-suggestions">
                                    {categories.map(cat => <option key={cat} value={cat} />)}
                                </datalist>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 mt-6">
                            <button 
                                onClick={() => setEditSignatureModal(null)}
                                className="px-4 py-2 text-slate-500 text-sm font-medium hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                Annuler
                            </button>
                            <button 
                                onClick={saveEditedSignature}
                                className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 shadow-lg"
                            >
                                Enregistrer
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* OVERWRITE SIGNATURE CONFIRMATION MODAL (PORTAL) */}
            {overwriteConfirmSig && createPortal(
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setOverwriteConfirmSig(null);
                    }}
                >
                    <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-200">
                        <div className="flex items-start gap-3 mb-4">
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 shrink-0">
                                <AlertTriangle size={20} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-bold text-slate-900 text-base leading-snug">
                                    Remplacer cette signature ?
                                </h3>
                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                    La signature <span className="font-semibold text-slate-800">« {overwriteConfirmSig.name} »</span> sera remplacée par la signature actuellement ouverte dans l&apos;éditeur.
                                </p>
                            </div>
                        </div>
                        <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/80 rounded-lg px-3 py-2 mb-5 leading-relaxed">
                            L&apos;ancien contenu sera écrasé définitivement (son nom et son dossier seront conservés).
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setOverwriteConfirmSig(null)}
                                className="px-4 py-2 text-slate-600 text-sm font-medium hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            >
                                Annuler
                            </button>
                            <button
                                type="button"
                                onClick={confirmOverwriteSignature}
                                className="px-4 py-2 bg-amber-600 text-white text-sm font-semibold rounded-lg hover:bg-amber-700 shadow-sm transition-colors cursor-pointer"
                            >
                                Confirmer le remplacement
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* BULK EDITOR MODAL */}
            {showBulkModal && selectedIds.length > 0 && (
                <BulkEditor 
                    onClose={() => setShowBulkModal(false)} 
                    onSave={applyBulkChanges}
                    selection={selectedIds}
                    baseSignature={mySignatures.find(s => s.id === selectedIds[0]) || mySignatures[0]}
                    allSignatures={mySignatures}
                />
            )}

            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-800">Mes Signatures</h2>
                <div className="flex gap-2">
                    <label className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors cursor-pointer" title="Importer des signatures (.json)">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                          <input type="file" accept=".json" onChange={importSignatures} className="hidden" />
                    </label>
                    <button onClick={exportAllSignatures} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors" title="Tout Exporter (Backup)">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    </button>
                </div>
            </div>

            {/* BULK SELECTION ACTION BAR */}
            {selectedIds.length > 0 && (
                <div className="mb-4 p-3 bg-slate-900 text-white rounded-xl shadow-lg flex justify-between items-center animate-pop">
                    <span className="text-xs font-bold pl-2">{selectedIds.length} sélectionné(s)</span>
                    <button 
                        onClick={() => setShowBulkModal(true)}
                        className="bg-white text-slate-900 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-slate-100 transition-colors"
                    >
                        Modifier la sélection
                    </button>
                </div>
            )}

            {mySignatures.length === 0 ? (
                <div className="text-center py-10 text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                    <p>Aucune signature sauvegardée.</p>
                    <p className="text-xs mt-2">Cliquez sur "Sauvegarder" en haut à droite pour enregistrer votre travail.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    {categories.map(cat => {
                        const idsInFolder = groupedSignatures[cat].map(s => s.id);
                        const isFolderAllSelected = idsInFolder.every(id => selectedIds.includes(id));
                        
                        return (
                        <div key={cat} className="border border-slate-200 rounded-xl overflow-hidden bg-white group/folder">
                            <div className="flex items-center w-full bg-slate-50 border-b border-slate-100">
                                {/* Folder Select Checkbox */}
                                <div className="pl-3 pr-2.5 py-3.5 flex items-center justify-center border-r border-slate-100 bg-slate-50/50 shrink-0">
                                    <input 
                                        type="checkbox" 
                                        checked={isFolderAllSelected} 
                                        onChange={() => toggleFolderSelection(cat, groupedSignatures[cat])}
                                        className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                                    />
                                </div>
                                {/* Clickable Title Area */}
                                <div 
                                    onClick={() => toggleFolder(cat)}
                                    className="flex-1 min-w-0 px-3 py-3.5 flex items-center gap-2 cursor-pointer hover:bg-slate-100 transition-colors"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 ${openFolders.includes(cat) ? 'text-primary' : 'text-slate-400'}`}>
                                        {openFolders.includes(cat) 
                                            ? <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path> 
                                            : <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" style={{fill: 'currentColor', opacity: 0.1}}></path>
                                        }
                                    </svg>
                                    <span className="font-bold text-slate-700 text-sm truncate leading-tight" title={cat}>
                                        {cat}
                                    </span>
                                    <span className="bg-slate-200 text-slate-500 text-[10px] px-1.5 py-0.5 rounded-full font-bold shrink-0">{groupedSignatures[cat].length}</span>
                                </div>

                                {/* Folder Actions (Export / Delete) */}
                                <div className="flex items-center gap-1 pr-1 relative z-50 shrink-0">
                                    {/* Export Button */}
                                    <button 
                                        onClick={(e) => exportGroup(cat, e)}
                                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-white border border-transparent hover:border-slate-200 rounded-lg transition-all"
                                        title="Exporter le dossier (Backup)"
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                                    </button>

                                    {/* Vertical Divider */}
                                    <div className="w-px h-4 bg-slate-200"></div>

                                    {/* Delete Button (Destructive) */}
                                    <button 
                                        onClick={(e) => deleteGroup(cat, e)}
                                        className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all group/del"
                                        title="Supprimer tout le dossier"
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="group-hover/del:scale-110 transition-transform pointer-events-none"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                    </button>
                                </div>

                                {/* Toggle Chevron */}
                                <div onClick={() => toggleFolder(cat)} className="pr-3.5 pl-1.5 py-3.5 cursor-pointer shrink-0 flex items-center justify-center">
                                    <svg 
                                        width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                        className={`text-slate-400 transition-transform duration-300 ${openFolders.includes(cat) ? 'rotate-180' : ''}`}
                                    >
                                        <polyline points="6 9 12 15 18 9"></polyline>
                                    </svg>
                                </div>
                            </div>
                            
                            {openFolders.includes(cat) && (
                                <div className="p-3 space-y-3 bg-white animate-fade-in">
                                    {groupedSignatures[cat].map((sig) => (
                                         <div key={sig.id} className={`border rounded-lg p-3 transition-all group relative flex gap-3 ${selectedIds.includes(sig.id) ? 'bg-primary/5 border-primary' : 'bg-slate-50 border-slate-100 hover:border-primary/30'}`}>
                                             
                                             {/* Individual Select Checkbox */}
                                             <div className="flex items-start pt-1">
                                                 <input 
                                                    type="checkbox" 
                                                    checked={selectedIds.includes(sig.id)} 
                                                    onChange={() => toggleSelection(sig.id)}
                                                    className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer"
                                                 />
                                             </div>

                                             <div className="flex-1 min-w-0">
                                                 <div className="flex justify-between items-start gap-2 mb-2">
                                                     <div className="flex-1 min-w-0">
                                                        <h3 className="font-bold text-slate-800 text-sm leading-snug break-words" title={sig.name}>
                                                            <span>{sig.name}</span>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => startEditingSignature(sig, e)}
                                                                className="inline-flex items-center justify-center align-middle ml-1.5 -mt-0.5 text-slate-400 hover:text-primary transition-colors cursor-pointer"
                                                                title="Modifier Nom & Dossier"
                                                            >
                                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                                                            </button>
                                                        </h3>
                                                        <span className="text-[10px] text-slate-400 block mt-0.5">
                                                            {new Date(sig.date).toLocaleDateString()}
                                                        </span>
                                                     </div>
                                                     <div className="flex items-center gap-1.5 bg-white rounded-lg p-1 border border-slate-100 shadow-sm relative z-50">
                                                         <label className="text-slate-400 hover:text-primary transition-colors p-1.5 cursor-pointer rounded-md hover:bg-slate-50" title="Mettre à jour depuis fichier (Écraser)">
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                                                            <input type="file" accept=".json" onChange={(e) => updateSignatureFromFile(sig.id, e)} className="hidden" />
                                                         </label>
                                                         
                                                         <button 
                                                            onClick={(e) => exportSingleSignature(sig, e)}
                                                            className="text-slate-400 hover:text-primary transition-colors p-1.5 rounded-md hover:bg-slate-50"
                                                            title="Exporter / Sauvegarder (Fichier)"
                                                         >
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                                                         </button>

                                                         <div className="w-px h-3 bg-slate-200 mx-0.5"></div>

                                                         {/* Delete Button - Always Visible now */}
                                                         <button 
                                                            onClick={(e) => deleteSignature(sig.id, e)}
                                                            className="text-slate-400 hover:text-red-500 transition-colors p-1.5 rounded-md hover:bg-red-50"
                                                            title="Supprimer"
                                                         >
                                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                                         </button>
                                                     </div>
                                                 </div>
                                                 <div className="flex items-center gap-2 mt-1">
                                                     <button 
                                                        type="button"
                                                        onClick={() => loadSignature(sig)}
                                                        className="flex-1 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-all active:scale-[0.99] shadow-sm cursor-pointer"
                                                     >
                                                         Charger
                                                     </button>
                                                     <button
                                                        type="button"
                                                        onClick={() => setOverwriteConfirmSig(sig)}
                                                        className={`px-3 py-2 text-xs font-medium rounded-lg border transition-all active:scale-[0.99] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                                                            overwrittenSigId === sig.id
                                                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                                                : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800'
                                                        }`}
                                                        title="Remplacer cette signature sauvegardée par la signature actuelle"
                                                     >
                                                         {overwrittenSigId === sig.id ? (
                                                             <>
                                                                 <Check size={13} />
                                                                 <span>Remplacée</span>
                                                             </>
                                                         ) : (
                                                             <>
                                                                 <Save size={13} />
                                                                 <span>Écraser</span>
                                                             </>
                                                         )}
                                                     </button>
                                                 </div>
                                             </div>
                                         </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        );
                    })}
                </div>
            )}
            
            <div className="pt-8 border-t border-slate-200 mt-8">
                <button 
                    onClick={openSystemFolder}
                    className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition-colors"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                    Ouvrir le dossier de stockage système
                </button>
                <p className="text-[10px] text-slate-400 mt-2 text-center leading-relaxed">
                    Les modèles sont stockés en base de données. Utilisez "Exporter" pour partager des fichiers .json.
                </p>
            </div>
          </div>
      )}

      {activeTab === 'details' && (
        <div className={groupClass}>
          {/* ... Rest of the existing code ... */}
          <h2 className="text-xl font-bold text-slate-800 mb-2">Informations</h2>
           <div className="pb-4 border-b border-slate-100 space-y-4">
                <Slider label="Taille Globale (Échelle)" value={data.scale} min={0.5} max={1.5} step={0.05} onChange={(v) => onChange({...data, scale: v})} />
                <Slider label="Espacement (Interlignage)" value={data.lineHeight || 1.1} min={0.8} max={2.0} step={0.05} onChange={(v) => onChange({ ...data, lineHeight: v })} />
            </div>
          <div className="space-y-3 pt-2">
            {data.blocks.map((block, index) => (
              <InteractiveCard 
                key={block.id}
                editorTargetId={`block-${block.id}`}
                isHighlighted={highlightedTargetId === `block-${block.id}`}
                draggable={activeDraggableId === block.id}
                onDragStart={(e: any) => {
                    dragItem.current = index;
                    setDraggingId(block.id);
                    e.dataTransfer.effectAllowed = 'move';
                    // Nécessaire pour Firefox
                    e.dataTransfer.setData('text/plain', block.id);
                }}
                onDragEnter={(e: any) => {
                    e.preventDefault();
                    if (dragItem.current !== null && dragItem.current !== index) {
                         const newBlocks = [...data.blocks];
                         const draggedItem = newBlocks[dragItem.current];
                         newBlocks.splice(dragItem.current, 1);
                         newBlocks.splice(index, 0, draggedItem);
                         onChange({ ...data, blocks: newBlocks });
                         dragItem.current = index;
                    }
                }}
                onDragOver={(e: any) => e.preventDefault()}
                onDragEnd={() => {
                    dragItem.current = null;
                    setActiveDraggableId(null);
                    setDraggingId(null);
                }}
                className={`bg-white/80 backdrop-blur-sm border rounded-lg p-3 transition-all ${((previewMode === 'signature' && block.isVisible) || (previewMode === 'businessCard' && (block.isBusinessCardVisible ?? block.isVisible))) ? 'border-slate-200' : 'border-slate-100 opacity-60'} ${draggingId === block.id ? 'opacity-40 ring-2 ring-primary ring-offset-2 scale-[0.98]' : ''}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div 
                      className="flex items-center gap-2 cursor-grab active:cursor-grabbing p-1 -ml-1 hover:bg-slate-50 rounded"
                      onMouseEnter={() => setActiveDraggableId(block.id)}
                      onMouseLeave={() => setActiveDraggableId(null)}
                      onTouchStart={() => setActiveDraggableId(block.id)}
                  >
                     <svg className="text-slate-300 w-4 h-4 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line></svg>
                     <span className="text-xs font-bold text-slate-700 uppercase pointer-events-none">{block.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                        <Toggle 
                            checked={previewMode === 'signature' ? block.isVisible : (block.isBusinessCardVisible ?? block.isVisible)} 
                            onChange={(v) => updateBlock(index, previewMode === 'signature' ? 'isVisible' : 'isBusinessCardVisible', v)} 
                        />
                    </div>
                    <button onClick={() => {
                        const newBlocks = data.blocks.filter((_, i) => i !== index);
                        const newLayoutOrder = data.layoutOrder.filter(id => id !== block.id);
                        onChange({ ...data, blocks: newBlocks, layoutOrder: newLayoutOrder });
                    }} className="text-slate-300 hover:text-red-500 active:scale-90 transition-transform ml-1">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                    </button>
                  </div>
                </div>
                {((previewMode === 'signature' && block.isVisible) || (previewMode === 'businessCard' && (block.isBusinessCardVisible ?? block.isVisible))) && (
                  <div className="space-y-3 mt-3 animate-fade-in">
                    <div className="flex gap-2">
                        <select value={block.type} onMouseDown={(e) => e.stopPropagation()} onChange={(e) => updateBlock(index, 'type', e.target.value)} className="bg-slate-50 border border-slate-200 text-xs rounded px-2 py-2 flex-1 focus:outline-none focus:border-primary">
                            <option value="text">Texte</option>
                            <option value="phone">Téléphone</option>
                            <option value="email">Email</option>
                            <option value="link">Lien</option>
                            <option value="address">Adresse</option>
                            <option value="custom">Autre</option>
                        </select>
                         <button onClick={() => updateBlock(index, 'isBold', !block.isBold)} onMouseDown={(e) => e.stopPropagation()} className={`px-3 py-2 rounded-lg border font-bold text-xs transition-all active:scale-95 ${block.isBold ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-200 text-slate-500'}`}>B</button>
                        <button onClick={() => updateBlock(index, 'isItalic', !block.isItalic)} onMouseDown={(e) => e.stopPropagation()} className={`px-3 py-2 rounded-lg border italic text-xs transition-all active:scale-95 ${block.isItalic ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-200 text-slate-500'}`}>I</button>
                        <button onClick={() => updateBlock(index, 'isUppercase', !block.isUppercase)} onMouseDown={(e) => e.stopPropagation()} className={`px-3 py-2 rounded-lg border uppercase text-xs transition-all active:scale-95 ${block.isUppercase ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-200 text-slate-500'}`}>TT</button>
                    </div>
                    <input type="text" data-primary-field="true" onMouseDown={(e) => e.stopPropagation()} value={block.value} onChange={(e) => updateBlock(index, 'value', e.target.value)} className={inputClass} placeholder={block.type === 'address' ? '12 rue des Fleurs...' : 'Contenu...'} />
                    {block.type === 'link' && (<input type="text" onMouseDown={(e) => e.stopPropagation()} value={block.linkText || ''} onChange={(e) => updateBlock(index, 'linkText', e.target.value)} className={inputClass} placeholder="Texte à afficher (ex: Mon Site Web)" />)}
                    <div className="flex gap-2">
                       <input type="text" onMouseDown={(e) => e.stopPropagation()} value={block.label} onChange={(e) => updateBlock(index, 'label', e.target.value)} className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 flex-1" placeholder="Intitulé (Interne)" />
                    </div>
                    <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                        <input type="checkbox" id={`showLabel-${block.id}`} checked={block.displayLabel || false} onChange={(e) => updateBlock(index, 'displayLabel', e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary" />
                        <label htmlFor={`showLabel-${block.id}`} className="text-xs text-slate-500 select-none cursor-pointer">Afficher le label :</label>
                        {block.displayLabel && (<input type="text" onMouseDown={(e) => e.stopPropagation()} value={block.customLabel || block.label} onChange={(e) => updateBlock(index, 'customLabel', e.target.value)} className="text-xs border-b border-slate-300 bg-transparent focus:outline-none focus:border-primary px-1 py-0.5 w-24" placeholder={block.label} />)}
                    </div>
                  </div>
                )}
              </InteractiveCard>
            ))}
          </div>

          {/* Textes ajoutés directement sur la carte (verso ou textes libres carte) */}
          {(data.businessCardTexts || []).length > 0 && (
            <div className="space-y-2.5 pt-4 mt-4 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Textes de la carte
                </span>
              </div>
              {(data.businessCardTexts || []).map((txt) => {
                const isCardMode = previewMode === 'businessCard';
                const isTxtActive = isCardMode ? (txt.isBusinessCardVisible !== false) : false;
                return (
                  <InteractiveCard
                    key={txt.id}
                    className={`bg-white/80 backdrop-blur-sm border rounded-lg p-3 transition-all ${
                      isTxtActive ? 'border-slate-200' : 'border-slate-100 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700 uppercase">Texte Carte</span>
                        <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-medium border border-blue-100">
                          {txt.side === 'verso' ? 'Verso' : 'Recto'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                          <Toggle
                            checked={isTxtActive}
                            onChange={(v) => {
                              if (isCardMode) {
                                const nextTexts = (data.businessCardTexts || []).map((t) =>
                                  t.id === txt.id ? { ...t, isBusinessCardVisible: v } : t
                                );
                                onChange({ ...data, businessCardTexts: nextTexts });
                              } else if (v) {
                                // Promote card text into a shared block enabled in email signature when toggled ON in signature mode
                                const newBlockId = txt.id;
                                const alreadyExists = data.blocks.some((b) => b.id === newBlockId);
                                const nextBlocks = alreadyExists
                                  ? data.blocks.map((b) => (b.id === newBlockId ? { ...b, isVisible: true } : b))
                                  : [
                                      ...data.blocks,
                                      {
                                        id: newBlockId,
                                        type: 'custom' as const,
                                        label: 'Texte Carte',
                                        value: txt.text,
                                        color: txt.color,
                                        isBold: txt.isBold,
                                        isItalic: txt.isItalic,
                                        isUppercase: txt.isUppercase,
                                        businessCardFontSize: txt.fontSize,
                                        businessCardLineHeight: txt.lineHeight,
                                        isVisible: true,
                                        isBusinessCardVisible: txt.side !== 'verso' && txt.isBusinessCardVisible !== false,
                                        displayLabel: false,
                                      },
                                    ];
                                const nextTexts =
                                  txt.side === 'verso'
                                    ? data.businessCardTexts || []
                                    : (data.businessCardTexts || []).filter((t) => t.id !== txt.id);
                                onChange({
                                  ...data,
                                  blocks: nextBlocks,
                                  layoutOrder: data.layoutOrder.includes(newBlockId)
                                    ? data.layoutOrder
                                    : [...data.layoutOrder, newBlockId],
                                  businessCardTexts: nextTexts,
                                });
                              }
                            }}
                          />
                        </div>
                        <button
                          onClick={() => {
                            const nextTexts = (data.businessCardTexts || []).filter((t) => t.id !== txt.id);
                            onChange({ ...data, businessCardTexts: nextTexts });
                          }}
                          className="text-slate-300 hover:text-red-500 active:scale-90 transition-transform ml-1"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                      </div>
                    </div>
                    {isTxtActive && (
                      <div className="space-y-2 mt-2 animate-fade-in">
                        <input
                          type="text"
                          value={txt.text}
                          onChange={(e) => {
                            const nextTexts = (data.businessCardTexts || []).map((t) =>
                              t.id === txt.id ? { ...t, text: e.target.value } : t
                            );
                            onChange({ ...data, businessCardTexts: nextTexts });
                          }}
                          className={inputClass}
                          placeholder="Contenu..."
                        />
                      </div>
                    )}
                  </InteractiveCard>
                );
              })}
            </div>
          )}

          <InteractiveButton onClick={addBlock} className="w-full py-2 border-2 border-dashed border-slate-200 rounded-lg text-slate-400 hover:border-primary hover:text-primary transition-colors text-sm font-medium mt-4 active:scale-[0.98]">
            + Ajouter un champ
          </InteractiveButton>
        </div>
      )}

      {/* ... Rest of existing tabs (Images, Social, Logos, Design, Templates) unchanged ... */}
      {activeTab === 'images' && (
        <div className={groupClass}>
          <h2 className="text-xl font-bold text-slate-800 mb-6">Photo & Bannière</h2>
          {data.images.map((img) => {
             const isAvatar = img.placement === 'avatar';

             // Match active banner variants for quick Fixe / Animée switcher
             let matchedPresetItem: DisplayBannerItem | undefined;
             let matchedPresetCategory = 'Spectacles';
             if (!isAvatar) {
                 for (const cat of allPresetBanners) {
                     const found = cat.items.find(it => it.url === img.url || (it.variants && it.variants.some(v => v.url === img.url)));
                     if (found && found.variants && found.variants.length > 0) {
                         matchedPresetItem = found;
                         matchedPresetCategory = cat.category;
                         break;
                     }
                 }
             }

             const mainCategories = allPresetBanners.filter(c => c.category !== 'Archives');
             const visibleCategories = bannerCategoryFilter === 'Tous'
                 ? allPresetBanners
                 : mainCategories.filter(c => c.category === bannerCategoryFilter);

             const shortCatLabel = (cat: string) => {
                 if (cat === 'Événements & Voeux') return 'Événements';
                 if (cat === 'Encarts Publicitaires') return 'Encarts';
                 return cat;
             };

             const isAvatarActiveInMode = isAvatar && previewMode === 'businessCard'
               ? (img.isBusinessCardVisible ?? img.isVisible)
               : img.isVisible;

             return (
              <InteractiveCard
                key={img.id}
                editorTargetId={`image-${img.placement}`}
                isHighlighted={highlightedTargetId === `image-${img.placement}`}
                className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-xl p-4 space-y-3.5"
              >
                <div className="flex justify-between items-center">
                   <span className="text-sm font-bold text-slate-800">{isAvatar ? 'Photo de profil' : 'Bannière'}</span>
                   <Toggle
                     checked={isAvatarActiveInMode}
                     onChange={(v) => updateImage(img.id, isAvatar && previewMode === 'businessCard' ? 'isBusinessCardVisible' : 'isVisible', v)}
                   />
                </div>

                {isAvatarActiveInMode && isAvatar && (() => {
                  const previewRadiusClass = img.borderRadius >= 50 ? 'rounded-full' : img.borderRadius === 10 ? 'rounded-xl' : 'rounded-md';
                  const trimmedDraft = customAvatarDraft.trim();
                  const totalPersonasCount = PRESET_AVATARS.length + customPersonas.length;
                  const handleApplyCustomAvatar = () => {
                      if (!trimmedDraft) return;
                      addCustomAvatarToCollection(trimmedDraft, customAvatarTarget);
                      updateImage(img.id, 'url', trimmedDraft);
                      if (customAvatarTarget === 'persona') {
                          setOpenAvatarPersonas(true);
                      }
                      setCustomAvatarDraft('');
                      setShowCustomAvatarInput(false);
                  };

                  return (
                  <div className="space-y-3 animate-fade-in">
                    {/* BLOC 1 : PHOTO ACTUELLE + FORME + PERSONAS JUSTE EN DESSOUS */}
                    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    if (!showCustomAvatarInput) setCustomAvatarDraft('');
                                    setShowCustomAvatarInput(!showCustomAvatarInput);
                                }}
                                title="Ajouter une photo ou un persona"
                                className="relative group/avatar shrink-0 cursor-pointer active:scale-95 transition-transform"
                            >
                                <div className={`w-14 h-14 ${previewRadiusClass} bg-white border-2 border-slate-200 group-hover/avatar:border-primary shadow-xs overflow-hidden flex items-center justify-center transition-colors`}>
                                    {img.url ? (
                                        <img crossOrigin="anonymous" src={img.url} alt="Photo de profil" className="w-full h-full object-cover" />
                                    ) : (
                                        <ImageIcon size={20} className="text-slate-300" />
                                    )}
                                </div>
                                <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center shadow-sm ring-2 ring-white transition-colors ${showCustomAvatarInput ? 'bg-primary text-white' : 'bg-slate-900 text-white group-hover/avatar:bg-primary'}`}>
                                    <Plus size={11} strokeWidth={2.75} className={`transition-transform duration-200 ${showCustomAvatarInput ? 'rotate-45' : 'rotate-0'}`} />
                                </span>
                            </button>

                            <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-700 truncate">Votre photo</span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!showCustomAvatarInput) setCustomAvatarDraft('');
                                            setShowCustomAvatarInput(!showCustomAvatarInput);
                                        }}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all cursor-pointer ${
                                            showCustomAvatarInput
                                                ? 'bg-slate-900 text-white'
                                                : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-100'
                                        }`}
                                    >
                                        <Plus size={12} className={`transition-transform duration-200 ${showCustomAvatarInput ? 'rotate-45' : 'rotate-0'}`} />
                                        <span>{showCustomAvatarInput ? 'Fermer' : 'Ajouter'}</span>
                                    </button>
                                </div>

                                {/* Sélecteur de forme compact et discret avec pill coulissante */}
                                <div className="grid grid-cols-3 w-full bg-slate-200/65 p-0.5 rounded-lg border border-slate-200/70">
                                    {[
                                        { label: 'Rond', value: 9999, shapeClass: 'rounded-full' },
                                        { label: 'Arrondi', value: 10, shapeClass: 'rounded-[3px]' },
                                        { label: 'Carré', value: 0, shapeClass: 'rounded-none' },
                                    ].map(shape => {
                                        const isActive = shape.value >= 50
                                            ? img.borderRadius >= 50
                                            : img.borderRadius === shape.value;
                                        return (
                                            <button
                                                key={shape.label}
                                                type="button"
                                                onClick={() => updateImage(img.id, 'borderRadius', shape.value)}
                                                className={`relative py-1 px-1 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer min-w-0 ${
                                                    isActive
                                                        ? 'text-primary'
                                                        : 'text-slate-500 hover:text-slate-800'
                                                }`}
                                            >
                                                {isActive && (
                                                    <motion.span
                                                        layoutId={`avatar-shape-pill-${img.id}`}
                                                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                                                        className="absolute inset-0 bg-white rounded-md shadow-xs ring-1 ring-primary/25"
                                                    />
                                                )}
                                                <span className={`relative z-10 w-2 h-2 shrink-0 border-[1.5px] ${shape.shapeClass} ${isActive ? 'border-primary bg-primary/15' : 'border-slate-400'}`} />
                                                <span className="relative z-10 truncate">{shape.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {showCustomAvatarInput && (
                            <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-2 shadow-xs animate-fade-in">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-slate-500">Ajouter dans :</span>
                                    <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
                                        <button
                                            type="button"
                                            onClick={() => setCustomAvatarTarget('photo')}
                                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${customAvatarTarget === 'photo' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                                        >
                                            Photos
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCustomAvatarTarget('persona')}
                                            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${customAvatarTarget === 'persona' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                                        >
                                            Personas
                                        </button>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className={`w-9 h-9 ${customAvatarTarget === 'persona' ? 'rounded-full' : previewRadiusClass} bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center select-none pointer-events-none`}>
                                        {trimmedDraft && !avatarDraftImgError ? (
                                            <img
                                                crossOrigin="anonymous"
                                                src={trimmedDraft}
                                                alt="Aperçu"
                                                onError={() => setAvatarDraftImgError(true)}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <ImageIcon size={14} className="text-slate-400" />
                                        )}
                                    </div>
                                    <input
                                        type="url"
                                        value={customAvatarDraft}
                                        onChange={(e) => {
                                            setCustomAvatarDraft(e.target.value);
                                            setAvatarDraftImgError(false);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                handleApplyCustomAvatar();
                                            }
                                        }}
                                        placeholder="Collez le lien de l'image (https://...)"
                                        className="flex-1 min-w-0 text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                                        autoFocus
                                    />
                                    <button
                                        type="button"
                                        onClick={handleApplyCustomAvatar}
                                        disabled={!trimmedDraft}
                                        className="px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer inline-flex items-center gap-1 shrink-0"
                                    >
                                        <Check size={13} />
                                        <span>OK</span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* BLOC 2 : PERSONAS JUSTE EN DESSOUS DE LA PHOTO DE PROFIL (REPLIÉ PAR DÉFAUT) */}
                        <div className="bg-white/75 border border-slate-200/80 rounded-xl px-2.5 py-2">
                            <button
                                type="button"
                                onClick={() => setOpenAvatarPersonas(!openAvatarPersonas)}
                                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer group/acc"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-600 group-hover/acc:text-slate-900 uppercase tracking-wider transition-colors">
                                        Personas ({totalPersonasCount})
                                    </span>
                                    {!openAvatarPersonas && (
                                        <div className="flex items-center -space-x-1.5">
                                            <span className="w-5 h-5 rounded-full border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400 ring-2 ring-white z-10">
                                                <Plus size={10} />
                                            </span>
                                            <img
                                                crossOrigin="anonymous"
                                                src={PRESET_AVATARS[0]}
                                                alt=""
                                                className="w-5 h-5 rounded-full object-cover ring-2 ring-white bg-white"
                                            />
                                        </div>
                                    )}
                                </div>
                                <span className="text-slate-400 group-hover/acc:text-slate-600 transition-colors">
                                    {openAvatarPersonas ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                                </span>
                            </button>

                            {openAvatarPersonas && (
                                <div className="grid grid-cols-4 gap-2.5 pt-2.5 mt-2 border-t border-slate-100 animate-fade-in">
                                    {/* 1. Bouton + en première position */}
                                    <button
                                        type="button"
                                        onClick={() => openAvatarAddModal(img.id, 'persona')}
                                        title="Ajouter un persona"
                                        className="aspect-square rounded-full border-2 border-dashed border-slate-300 bg-slate-50/80 hover:border-primary hover:bg-primary/5 hover:text-primary text-slate-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                                    >
                                        <Plus size={16} />
                                    </button>
                                    {/* 2. Persona principal */}
                                    <button
                                        type="button"
                                        onClick={() => updateImage(img.id, 'url', PRESET_AVATARS[0])}
                                        className={`aspect-square rounded-full border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${img.url === PRESET_AVATARS[0] ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                    >
                                        <img crossOrigin="anonymous" src={PRESET_AVATARS[0]} alt="Persona" className="w-full h-full object-cover" />
                                    </button>
                                    {/* 3. Personas personnalisés */}
                                    {customPersonas.map(url => {
                                        const isActive = img.url === url;
                                        return (
                                            <div key={`custom-persona-${url}`} className="relative group/item aspect-square">
                                                <button
                                                    type="button"
                                                    onClick={() => updateImage(img.id, 'url', url)}
                                                    className={`w-full h-full rounded-full border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${isActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                                >
                                                    <img crossOrigin="anonymous" src={url} alt="Persona ajouté" className="w-full h-full object-cover" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => removeCustomAvatarFromCollection(url, 'persona', e)}
                                                    className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[9px] flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity shadow-xs cursor-pointer"
                                                    title="Retirer"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        );
                                    })}
                                    {/* 4. Autres personas prédéfinis */}
                                    {PRESET_AVATARS.slice(1).map(url => {
                                        const isActive = img.url === url;
                                        return (
                                            <button
                                                key={`preset-persona-${url}`}
                                                type="button"
                                                onClick={() => updateImage(img.id, 'url', url)}
                                                className={`aspect-square rounded-full border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${isActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                            >
                                                <img crossOrigin="anonymous" src={url} alt="Persona" className="w-full h-full object-cover" />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* BLOC 3 : RÉCEMMENT UTILISÉS */}
                        {savedAvatars.length > 0 && (
                            <div className="pt-1 border-t border-slate-200/70">
                                <div className="flex justify-between items-center mb-1.5">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Récemment utilisés ({savedAvatars.length})</span>
                                    {savedAvatars.length > 4 && (
                                        <button
                                            type="button"
                                            onClick={() => setExpandAvatars(!expandAvatars)}
                                            className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                        >
                                            {expandAvatars ? 'Réduire' : `Voir tout`}
                                        </button>
                                    )}
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    {(expandAvatars ? savedAvatars : savedAvatars.slice(0, 4)).map(url => {
                                        const isActive = img.url === url;
                                        return (
                                            <div key={url} className="relative group/item aspect-square">
                                                <button
                                                    type="button"
                                                    onClick={() => updateImage(img.id, 'url', url)}
                                                    className={`w-full h-full ${previewRadiusClass} border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${isActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                                >
                                                    <img crossOrigin="anonymous" src={url} alt="Récemment utilisé" className="w-full h-full object-cover" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => removeFromHistory('avatar', url, e)}
                                                    className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[9px] flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity shadow-xs cursor-pointer"
                                                    title="Retirer"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* BLOC 4 : PHOTOS (AVEC ENCADRÉ + EN PREMIER) */}
                        <div className="pt-1.5 border-t border-slate-200/70 space-y-2">
                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">Photos</span>
                            <div className="grid grid-cols-4 gap-2">
                                <button
                                    type="button"
                                    onClick={() => openAvatarAddModal(img.id, 'photo')}
                                    title="Ajouter une photo"
                                    className="aspect-square rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 hover:border-primary hover:bg-primary/5 hover:text-primary text-slate-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                                >
                                    <Plus size={18} />
                                </button>
                                {customRealPhotos.map(url => {
                                    const isActive = img.url === url;
                                    return (
                                        <div key={url} className="relative group/item aspect-square">
                                            <button
                                                type="button"
                                                onClick={() => updateImage(img.id, 'url', url)}
                                                className={`w-full h-full rounded-2xl border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${isActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                            >
                                                <img crossOrigin="anonymous" src={url} alt="Photo ajoutée" className="w-full h-full object-cover" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => removeCustomAvatarFromCollection(url, 'photo', e)}
                                                className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[9px] flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity shadow-xs cursor-pointer"
                                                title="Retirer"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    );
                                })}
                                {PRESET_REAL_PHOTOS.map(url => {
                                    const isActive = img.url === url;
                                    return (
                                        <button
                                            key={url}
                                            type="button"
                                            onClick={() => updateImage(img.id, 'url', url)}
                                            className={`aspect-square rounded-2xl border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all cursor-pointer bg-white ${isActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'}`}
                                        >
                                            <img crossOrigin="anonymous" src={url} alt="Photo" className="w-full h-full object-cover" />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* BLOC 5 : TAILLE */}
                    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3">
                        <Slider label="Taille" value={img.width} min={20} max={600} onChange={(v) => updateImage(img.id, 'width', v)} />
                    </div>
                  </div>
                  );
                })()}

                {img.isVisible && !isAvatar && (() => {
                  const isLinkOpen = Boolean(openBannerLink[img.id]);
                  const isFormatOpen = Boolean(openBannerFormat[img.id]);
                  const linkSummary = img.linkType === 'mailto'
                      ? (img.mailtoEmail || 'Email')
                      : (img.linkUrl ? img.linkUrl.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] : 'Aucun');

                  return (
                  <div className="space-y-2.5 animate-fade-in">
                    {/* BLOC 1 : VISUEL & GALERIE */}
                    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Visuel</span>
                            {img.type === 'banner' && (
                                <button
                                    type="button"
                                    onClick={() => setBannerModalImageId(img.id)}
                                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                                >
                                    Modifier la création
                                </button>
                            )}
                        </div>

                        {/* Filtres catégories */}
                        <div className="flex flex-wrap gap-1">
                            <button
                                type="button"
                                onClick={() => setBannerCategoryFilter('Tous')}
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${bannerCategoryFilter === 'Tous' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'}`}
                            >
                                Tous
                            </button>
                            {mainCategories.map(c => (
                                <button
                                    key={c.category}
                                    type="button"
                                    onClick={() => setBannerCategoryFilter(c.category)}
                                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${bannerCategoryFilter === c.category ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100'}`}
                                >
                                    {shortCatLabel(c.category)}
                                </button>
                            ))}
                        </div>

                        {/* Galerie scrollable avec invitation visuelle */}
                        <div className="relative">
                            {bannerScrollState.canScrollUp && (
                                <div className="pointer-events-none absolute top-0 left-0 right-1 h-4 bg-gradient-to-b from-slate-50 to-transparent z-10" />
                            )}
                            <div
                                ref={bannerListRef}
                                onScroll={updateBannerScrollState}
                                className="space-y-2.5 max-h-40 overflow-y-auto pr-1 scroll-smooth pb-3"
                            >
                                {visibleCategories.map((category) => {
                                    const isArchives = category.category === 'Archives';
                                    const isCollapsed = isArchives && !openArchivedBanners;
                                    return (
                                        <div key={category.category} className={isArchives ? 'pt-2 border-t border-slate-200/80' : ''}>
                                            {isArchives ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setOpenArchivedBanners(!openArchivedBanners)}
                                                    className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-400 hover:text-slate-600 uppercase tracking-wider py-0.5 transition-colors cursor-pointer"
                                                >
                                                    <span>Archives ({category.items.length})</span>
                                                    <span>{openArchivedBanners ? '▲' : '▼'}</span>
                                                </button>
                                            ) : bannerCategoryFilter === 'Tous' && (
                                                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">{category.category}</div>
                                            )}
                                            {!isCollapsed && (
                                                <div className={`grid grid-cols-2 gap-2 ${isArchives ? 'mt-1.5' : ''}`}>
                                                    {category.items.map((item) => {
                                                        const hasVariants = item.variants && item.variants.length > 0;
                                                        const isCurrentActive = img.type !== 'banner' && (img.url === item.url || (hasVariants && item.variants!.some(v => v.url === img.url)));
                                                        const activeVariant = item.variants?.find(v => v.url === img.url) || item.variants?.[0];
                                                        const displayUrl = activeVariant ? activeVariant.url : item.url;
                                                        return (
                                                            <div key={item.url} className={`relative group/item ${item.fullWidth ? 'col-span-2' : ''} ${hasVariants ? 'space-y-1' : ''}`}>
                                                                <div className="relative">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => applyPresetBanner(img.id, category.category, item.url, item.linkUrl)}
                                                                        className={`w-full ${item.fullWidth ? 'h-12' : 'h-11'} rounded-lg border overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all bg-white flex items-center justify-center cursor-pointer ${
                                                                            isCurrentActive ? 'border-primary ring-2 ring-primary' : 'border-slate-200'
                                                                        } ${isArchives ? 'opacity-80 hover:opacity-100' : ''}`}
                                                                    >
                                                                        <img
                                                                            src={displayUrl}
                                                                            alt={item.title || 'Bannière'}
                                                                            crossOrigin="anonymous"
                                                                            referrerPolicy="no-referrer"
                                                                            onError={(e) => {
                                                                                const el = e.currentTarget;
                                                                                if (!el.dataset.corsFallback) {
                                                                                    el.dataset.corsFallback = '1';
                                                                                    el.removeAttribute('crossorigin');
                                                                                    el.src = displayUrl;
                                                                                }
                                                                            }}
                                                                            className="w-full h-full object-cover"
                                                                        />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => removePresetBanner(category.category, item.url, e)}
                                                                        className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[8px] flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity shadow-sm z-10 cursor-pointer"
                                                                        title="Supprimer"
                                                                    >
                                                                        ✕
                                                                    </button>
                                                                </div>
                                                                {item.fullWidth && item.title && (
                                                                    <div className="flex items-center justify-between px-1 pt-0.5 text-[10px]">
                                                                        <span className="font-semibold text-slate-700 truncate">{item.title}</span>
                                                                        {item.badge && <span className="text-primary font-semibold shrink-0">{item.badge}</span>}
                                                                    </div>
                                                                )}
                                                                {hasVariants && (
                                                                    <div className="flex gap-1">
                                                                        {item.variants!.map(variant => {
                                                                            const isVariantActive = img.type !== 'banner' && img.url === variant.url;
                                                                            return (
                                                                                <button
                                                                                    key={variant.url}
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        applyPresetBanner(img.id, category.category, variant.url, item.linkUrl);
                                                                                    }}
                                                                                    className={`flex-1 py-0.5 px-1 rounded text-[9px] font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                                                                        isVariantActive
                                                                                            ? 'bg-primary text-white shadow-xs'
                                                                                            : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                                                                                    }`}
                                                                                >
                                                                                    {variant.isAnimated ? (
                                                                                        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" className="shrink-0"><polygon points="6 3 20 12 6 21 6 3" /></svg>
                                                                                    ) : (
                                                                                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0"><rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                                                                                    )}
                                                                                    <span>{variant.label}</span>
                                                                                </button>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                            {bannerScrollState.canScrollDown && (
                                <div className="pointer-events-none absolute bottom-0 left-0 right-1 h-9 bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent flex items-end justify-center pb-0.5 z-10">
                                    <button
                                        type="button"
                                        onClick={() => bannerListRef.current?.scrollBy({ top: 105, behavior: 'smooth' })}
                                        className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/95 border border-slate-200/90 shadow-xs text-[10px] font-semibold text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer"
                                    >
                                        <ChevronDown size={11} />
                                        <span>Autres bannières</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Sélecteur rapide Animée / Fixe si la bannière active possède des variantes */}
                        {img.type !== 'banner' && matchedPresetItem && matchedPresetItem.variants && (
                            <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800 truncate">{matchedPresetItem.title || 'Spectacle'}</span>
                                    <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                                        img.url.endsWith('.gif')
                                            ? 'bg-amber-100 text-amber-700 border border-amber-200/80'
                                            : 'bg-slate-100 text-slate-600 border border-slate-200/80'
                                    }`}>
                                        {img.url.endsWith('.gif') ? 'Animée' : 'Fixe'}
                                    </span>
                                </div>
                                <div className="bg-slate-100 p-1 rounded-lg flex gap-1">
                                    {matchedPresetItem.variants.map(v => {
                                        const isSelected = img.url === v.url;
                                        return (
                                            <button
                                                key={v.url}
                                                type="button"
                                                onClick={() => applyPresetBanner(img.id, matchedPresetCategory, v.url, matchedPresetItem?.linkUrl)}
                                                className={`flex-1 py-1 px-2.5 rounded-md text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-white text-slate-900 shadow-xs font-bold'
                                                        : 'text-slate-600 hover:text-slate-900 font-medium'
                                                }`}
                                            >
                                                <span>{v.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {savedBanners.length > 0 && (
                            <div className="pt-2 border-t border-slate-200/70">
                                <div className="flex justify-between items-center mb-1.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Récents</span>
                                    {savedBanners.length > 4 && (<button type="button" onClick={() => setExpandBanners(!expandBanners)} className="text-xs font-bold text-primary hover:text-primary-dark px-1.5 py-0.5 rounded hover:bg-primary/10 cursor-pointer">{expandBanners ? 'Moins' : '...'}</button>)}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    {(expandBanners ? savedBanners : savedBanners.slice(0, 4)).map(url => (<div key={url} className="relative group/item"><button type="button" onClick={() => onChange({ ...data, images: data.images.map(item => item.id === img.id ? { ...item, url, type: 'image', originalRatio: true } : item) })} className="w-full h-10 rounded-lg border border-slate-200 overflow-hidden hover:ring-2 ring-primary active:scale-95 transition-all bg-white cursor-pointer"><img src={url} crossOrigin="anonymous" referrerPolicy="no-referrer" onError={(e) => { const el = e.currentTarget; if (!el.dataset.corsFallback) { el.dataset.corsFallback = '1'; el.removeAttribute('crossorigin'); el.src = url; } }} className="w-full h-full object-cover" /></button><button type="button" onClick={(e) => removeFromHistory('banner', url, e)} className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[8px] flex items-center justify-center opacity-0 group-hover/item:opacity-100 transition-opacity cursor-pointer">X</button></div>))}
                                </div>
                            </div>
                        )}

                        {/* Bouton invitant vers la fenêtre d'ajout / création */}
                        <button
                            type="button"
                            onClick={() => setBannerModalImageId(img.id)}
                            className="w-full py-2.5 px-3 rounded-xl border border-dashed border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50/80 text-slate-700 hover:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                            <ImagePlus size={14} className="text-slate-500" />
                            <span>Ajouter ou créer une bannière</span>
                        </button>
                    </div>

                    {/* BLOC 2 : LIEN AU CLIC (refermé par défaut) */}
                    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setOpenBannerLink(prev => ({ ...prev, [img.id]: !prev[img.id] }))}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/60 transition-colors cursor-pointer"
                        >
                            <div className="flex items-center gap-1.5">
                                {isLinkOpen ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />}
                                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Lien au clic</span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium truncate max-w-[140px]">{linkSummary}</span>
                        </button>
                        {isLinkOpen && (
                            <div className="px-3 pb-3 pt-1 border-t border-slate-200/60 space-y-2.5">
                                <div className="flex bg-slate-200/70 p-0.5 rounded-lg">
                                    <button
                                        type="button"
                                        onClick={() => updateImage(img.id, 'linkType', 'url')}
                                        className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${!img.linkType || img.linkType === 'url' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                                    >
                                        Site web
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => updateImage(img.id, 'linkType', 'mailto')}
                                        className={`flex-1 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${img.linkType === 'mailto' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
                                    >
                                        Email
                                    </button>
                                </div>
                                {(!img.linkType || img.linkType === 'url') ? (
                                    <input type="text" value={img.linkUrl} onChange={(e) => updateImage(img.id, 'linkUrl', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" placeholder="https://..." />
                                ) : (
                                    <div className="space-y-2">
                                        <input type="email" value={img.mailtoEmail || ''} onChange={(e) => updateImage(img.id, 'mailtoEmail', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" placeholder="Destinataire (ex: contact@...)" />
                                        <input type="text" value={img.mailtoSubject || ''} onChange={(e) => updateImage(img.id, 'mailtoSubject', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" placeholder="Objet" />
                                        <textarea value={img.mailtoBody || ''} onChange={(e) => updateImage(img.id, 'mailtoBody', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none h-20" placeholder="Message pré-rempli..." />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* BLOC 3 : FORMAT (refermé par défaut) */}
                    <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setOpenBannerFormat(prev => ({ ...prev, [img.id]: !prev[img.id] }))}
                            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/60 transition-colors cursor-pointer"
                        >
                            <div className="flex items-center gap-1.5">
                                {isFormatOpen ? <ChevronDown size={14} className="text-slate-400" /> : <ChevronRight size={14} className="text-slate-400" />}
                                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Format</span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium">
                                {img.width}px{img.originalRatio ? ' · Auto' : ` × ${img.height || 200}px`}
                            </span>
                        </button>
                        {isFormatOpen && (
                            <div className="px-3 pb-3 pt-2 border-t border-slate-200/60 space-y-3">
                                <div className="flex items-center justify-end">
                                    <button
                                        type="button"
                                        onClick={() => updateImage(img.id, 'originalRatio', !img.originalRatio)}
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all border cursor-pointer ${
                                            img.originalRatio
                                                ? 'bg-primary/10 text-primary border-primary/30'
                                                : 'bg-white text-slate-500 border-slate-200 hover:text-slate-700'
                                        }`}
                                    >
                                        Hauteur auto
                                    </button>
                                </div>
                                <Slider label="Largeur" value={img.width} min={20} max={600} onChange={(v) => updateImage(img.id, 'width', v)} />
                                {!img.originalRatio && (
                                    <Slider label="Hauteur" value={img.height || 200} min={50} max={600} onChange={(v) => updateImage(img.id, 'height', v)} />
                                )}
                                {img.url && (
                                    <Slider label="Flou fond" value={img.backgroundBlur || 0} min={0} max={10} step={0.5} onChange={(v) => updateImage(img.id, 'backgroundBlur', v)} />
                                )}
                            </div>
                        )}
                    </div>
                  </div>
                  );
                })()}
              </InteractiveCard>
             );
          })}
          {bannerModalImageId && (() => {
              const targetImg = data.images.find(i => i.id === bannerModalImageId);
              if (!targetImg) return null;
              return (
                  <BannerCreatorModal
                      image={targetImg}
                      primaryColor={data.primaryColor}
                      fontFamily={data.fontFamily}
                      allPresetBanners={allPresetBanners}
                      savedBanners={savedBanners}
                      onApply={(patch, saveToCatalog) => {
                          const newImages = data.images.map(im => im.id === targetImg.id ? { ...im, ...patch } : im);
                          onChange({ ...data, images: newImages });
                          if (patch.type !== 'banner' && patch.url && patch.url.startsWith('http')) {
                              saveToHistory('banner', patch.url);
                          }
                          if (saveToCatalog?.category && patch.url) {
                              addBannerToCatalog(patch.url, saveToCatalog.category);
                          }
                      }}
                      onClose={() => setBannerModalImageId(null)}
                  />
              );
          })()}

          {avatarAddModal && (() => {
              const targetImg = data.images.find(i => i.id === avatarAddModal.imageId);
              if (!targetImg) return null;
              const cleanUrl = avatarModalUrl.trim();
              const modalFrameRadiusClass =
                  avatarModalTarget === 'persona'
                      ? 'rounded-full'
                      : targetImg.borderRadius >= 50
                        ? 'rounded-full'
                        : targetImg.borderRadius === 10
                          ? 'rounded-2xl'
                          : 'rounded-lg';

              const handleConfirmModal = () => {
                  if (!cleanUrl) return;
                  addCustomAvatarToCollection(cleanUrl, avatarModalTarget);
                  updateImage(targetImg.id, 'url', cleanUrl);
                  if (avatarModalTarget === 'persona') {
                      setOpenAvatarPersonas(true);
                  }
                  setAvatarAddModal(null);
                  setAvatarModalUrl('');
              };

              return createPortal(
                  <div
                      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-xs animate-fade-in"
                      onClick={() => setAvatarAddModal(null)}
                  >
                      <div
                          className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden"
                          onClick={(e) => e.stopPropagation()}
                      >
                          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                              <h3 className="text-sm font-bold text-slate-900">
                                  {avatarModalTarget === 'persona' ? 'Ajouter un persona' : 'Ajouter une photo'}
                              </h3>
                              <button
                                  type="button"
                                  onClick={() => setAvatarAddModal(null)}
                                  className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                  aria-label="Fermer"
                              >
                                  <X size={16} />
                              </button>
                          </div>

                          <div className="p-5 space-y-4">
                              {/* Choix de la catégorie cible */}
                              <div className="flex items-center justify-between gap-3">
                                  <span className="text-xs font-semibold text-slate-600">Enregistrer dans</span>
                                  <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                                      <button
                                          type="button"
                                          onClick={() => setAvatarModalTarget('photo')}
                                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                              avatarModalTarget === 'photo'
                                                  ? 'bg-white text-slate-900 shadow-xs'
                                                  : 'text-slate-500 hover:text-slate-800'
                                          }`}
                                      >
                                          <ImageIcon size={13} />
                                          <span>Photos</span>
                                      </button>
                                      <button
                                          type="button"
                                          onClick={() => setAvatarModalTarget('persona')}
                                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                              avatarModalTarget === 'persona'
                                                  ? 'bg-white text-slate-900 shadow-xs'
                                                  : 'text-slate-500 hover:text-slate-800'
                                          }`}
                                      >
                                          <User size={13} />
                                          <span>Personas</span>
                                      </button>
                                  </div>
                              </div>

                              {/* Prévisualisation de l'encart photo */}
                              <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 flex flex-col items-center justify-center gap-3">
                                  <div className="w-full max-w-xs bg-white border border-slate-200/90 rounded-xl p-3 flex items-center gap-3.5 shadow-xs">
                                      <div className={`w-16 h-16 shrink-0 ${modalFrameRadiusClass} bg-slate-50 border-2 border-slate-200 overflow-hidden flex items-center justify-center select-none pointer-events-none`}>
                                          {cleanUrl && !avatarModalImgError ? (
                                              <img
                                                  crossOrigin="anonymous"
                                                  src={cleanUrl}
                                                  alt="Aperçu de l'encart photo"
                                                  onError={() => setAvatarModalImgError(true)}
                                                  className="w-full h-full object-cover"
                                              />
                                          ) : (
                                              <ImageIcon size={22} className="text-slate-300" />
                                          )}
                                      </div>
                                      <div className="flex-1 min-w-0 space-y-1.5">
                                          <div className="h-2.5 w-24 rounded-full bg-slate-200/90" />
                                          <div className="h-2 w-16 rounded-full bg-slate-100" />
                                          <div className="h-2 w-28 rounded-full bg-slate-100" />
                                      </div>
                                  </div>
                                  <span className="text-[11px] font-medium text-slate-400">
                                      {cleanUrl && avatarModalImgError
                                          ? "Impossible de charger l'aperçu de ce lien"
                                          : `Aperçu de l'encart ${avatarModalTarget === 'persona' ? 'persona' : 'photo'}`}
                                  </span>
                              </div>

                              {/* Lien URL */}
                              <div className="space-y-1.5">
                                  <label className="block text-xs font-semibold text-slate-600">
                                      Lien de l'image
                                  </label>
                                  <input
                                      type="url"
                                      value={avatarModalUrl}
                                      onChange={(e) => {
                                          setAvatarModalUrl(e.target.value);
                                          setAvatarModalImgError(false);
                                      }}
                                      onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleConfirmModal();
                                          } else if (e.key === 'Escape') {
                                              setAvatarAddModal(null);
                                          }
                                      }}
                                      placeholder="https://..."
                                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                      autoFocus
                                  />
                              </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-50/70 border-t border-slate-100">
                              <button
                                  type="button"
                                  onClick={() => setAvatarAddModal(null)}
                                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                              >
                                  Annuler
                              </button>
                              <button
                                  type="button"
                                  onClick={handleConfirmModal}
                                  disabled={!cleanUrl}
                                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center gap-1.5"
                              >
                                  <Check size={14} />
                                  <span>Ajouter et appliquer</span>
                              </button>
                          </div>
                      </div>
                  </div>,
                  document.body
              );
          })()}
          
          <InteractiveCard
            editorTargetId="newsletter"
            isHighlighted={highlightedTargetId === 'newsletter'}
            className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-lg p-4 space-y-4 mt-6"
          >
               <div className="flex justify-between items-center"><span className="text-sm font-bold text-slate-700 capitalize">Newsletter (Brevo / Lien)</span><Toggle checked={data.newsletter?.isVisible || false} onChange={(v) => updateNewsletter('isVisible', v)} /></div>
               {(data.newsletter?.isVisible) && (
                   <div className="space-y-4 animate-fade-in">
                       <div><label className={labelClass}>Titre</label><input type="text" value={data.newsletter.title} onChange={(e) => updateNewsletter('title', e.target.value)} className={inputClass} /></div>
                       <div><label className={labelClass}>Description</label><textarea value={data.newsletter.text} onChange={(e) => updateNewsletter('text', e.target.value)} className={inputClass} rows={2} /></div>
                       <div><label className={labelClass}>Texte Bouton (CTA)</label><input type="text" value={data.newsletter.buttonText} onChange={(e) => updateNewsletter('buttonText', e.target.value)} className={inputClass} /></div>
                       <div><label className={labelClass}>Lien d'action (Brevo, Typeform...)</label><input type="text" value={data.newsletter.url} onChange={(e) => updateNewsletter('url', e.target.value)} className={inputClass} placeholder="https://..." /></div>
                       <div><label className={labelClass}>Image de fond (Optionnel)</label><input type="text" value={data.newsletter.backgroundImage || ''} onChange={(e) => updateNewsletter('backgroundImage', e.target.value)} className={inputClass} placeholder="URL Image" /></div>
                       {data.newsletter.backgroundImage && (<Slider label="Flou arrière-plan" value={data.newsletter.backgroundBlur || 0} min={0} max={10} step={0.5} onChange={(v) => updateNewsletter('backgroundBlur', v)} />)}
                       <div className="grid grid-cols-2 gap-4">
                           <div><label className={labelClass}>Fond</label><input type="color" value={data.newsletter.backgroundColor} onChange={(e) => updateNewsletter('backgroundColor', e.target.value)} className="w-full h-8 rounded" /></div>
                            <div><label className={labelClass}>Texte</label><input type="color" value={data.newsletter.textColor} onChange={(e) => updateNewsletter('textColor', e.target.value)} className="w-full h-8 rounded" /></div>
                           <div><label className={labelClass}>Bouton Fond</label><input type="color" value={data.newsletter.buttonColor} onChange={(e) => updateNewsletter('buttonColor', e.target.value)} className="w-full h-8 rounded" /></div>
                           <div><label className={labelClass}>Bouton Texte</label><input type="color" value={data.newsletter.buttonTextColor} onChange={(e) => updateNewsletter('buttonTextColor', e.target.value)} className="w-full h-8 rounded" /></div>
                       </div>
                   </div>
               )}
          </InteractiveCard>
          
          <div className="pt-4 border-t border-slate-100 mt-6">
               <h3 className="font-bold text-slate-700 mb-4">Médias Personnalisés</h3>
               
               {/* Module Donation Fun - Moved Here */}
               <div
                 data-editor-target="donation"
                 className={`relative overflow-hidden bg-gradient-to-br from-pink-50 to-white border border-pink-100 rounded-lg p-4 space-y-4 mb-6 shadow-sm transition-all ${highlightedTargetId === 'donation' ? 'editor-target-highlight' : ''}`}
               >
                   <div className="flex justify-between items-center">
                       <div className="flex items-center gap-2.5">
                           <span className="w-7 h-7 rounded-lg bg-rose-100/90 text-rose-600 flex items-center justify-center shrink-0">
                               <Heart size={15} />
                           </span>
                           <span className="text-sm font-bold text-slate-800">Bouton Faire un Don</span>
                       </div>
                       <Toggle checked={data.donation?.isVisible || false} onChange={(v) => updateDonation('isVisible', v)} />
                   </div>
                   {(data.donation?.isVisible) && (
                       <div className="space-y-4 animate-fade-in pt-2">
                           {/* ... Keep donation form content ... */}
                           <div>
                               <label className={labelClass}>Style d'affichage</label>
                               <div className="flex bg-slate-100 p-1 rounded-lg">
                                   <button 
                                       onClick={() => updateDonation('style', 'box')}
                                       className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${data.donation.style === 'box' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                                   >
                                       Encadré Fun
                                   </button>
                                   <button 
                                       onClick={() => updateDonation('style', 'text')}
                                       className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${!data.donation.style || data.donation.style === 'text' ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                                   >
                                       Texte Simple
                                   </button>
                               </div>
                           </div>

                           <div className="flex gap-2">
                               <div className="flex-1">
                                   <label className={labelClass}>Emoji / Icône</label>
                                   <input type="text" value={data.donation.emoji} onChange={(e) => updateDonation('emoji', e.target.value)} className={inputClass} placeholder="🌱, ❤️, 🚀..." />
                               </div>
                               <div className="flex-1">
                                   <label className={labelClass}>Titre (Accrocheur)</label>
                                   <input type="text" value={data.donation.title} onChange={(e) => updateDonation('title', e.target.value)} className={inputClass} disabled={data.donation.style === 'text'} style={{ opacity: data.donation.style === 'text' ? 0.5 : 1 }} />
                               </div>
                           </div>
                           <div><label className={labelClass}>Message (Phrase)</label><textarea value={data.donation.text} onChange={(e) => updateDonation('text', e.target.value)} className={inputClass} rows={2} /></div>
                           <div className="flex gap-2">
                               <div className="flex-1">
                                   <label className={labelClass}>Bouton Texte</label>
                                   <input type="text" value={data.donation.buttonText} onChange={(e) => updateDonation('buttonText', e.target.value)} className={inputClass} />
                               </div>
                               <div className="flex-1">
                                   <label className={labelClass}>Lien du Don</label>
                                   <input type="text" value={data.donation.url} onChange={(e) => updateDonation('url', e.target.value)} className={inputClass} placeholder="https://..." />
                               </div>
                           </div>
                           
                           {/* Colors */}
                           <div className={`grid gap-2 ${data.donation.style === 'box' ? 'grid-cols-4' : 'grid-cols-2'}`}>
                               {data.donation.style === 'box' && (
                                   <>
                                       <div><label className={labelClass}>Fond</label><input type="color" value={data.donation.backgroundColor} onChange={(e) => updateDonation('backgroundColor', e.target.value)} className="w-full h-8 rounded border border-slate-200" /></div>
                                       <div><label className={labelClass}>Texte</label><input type="color" value={data.donation.textColor} onChange={(e) => updateDonation('textColor', e.target.value)} className="w-full h-8 rounded border border-slate-200" /></div>
                                   </>
                               )}
                               <div><label className={labelClass}>Btn Fond</label><input type="color" value={data.donation.buttonColor} onChange={(e) => updateDonation('buttonColor', e.target.value)} className="w-full h-8 rounded border border-slate-200" /></div>
                               <div><label className={labelClass}>Btn Txt</label><input type="color" value={data.donation.buttonTextColor} onChange={(e) => updateDonation('buttonTextColor', e.target.value)} className="w-full h-8 rounded border border-slate-200" /></div>
                           </div>
                       </div>
                   )}
               </div>

               <div className="space-y-4">
                  {(data.customMedias || []).map((media, idx) => {
                      const isCardMode = previewMode === 'businessCard';
                      const isItemActive = isCardMode ? (media.isBusinessCardVisible ?? false) : media.isVisible;

                      return (
                      <InteractiveCard
                        key={media.id}
                        editorTargetId={`media-${idx}`}
                        isHighlighted={highlightedTargetId === `media-${idx}`}
                        className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-lg p-4 relative group"
                      >
                           <div className="flex justify-between items-center mb-3">
                               <div className="flex items-center gap-2 flex-wrap">
                                   <Toggle 
                                       checked={isItemActive} 
                                       onChange={(v) => updateCustomMedia(idx, isCardMode ? 'isBusinessCardVisible' : 'isVisible', v)} 
                                   />
                                   <input 
                                        type="text" 
                                        value={media.name || `Média ${idx + 1}`} 
                                        onChange={(e) => updateCustomMedia(idx, 'name', e.target.value)}
                                        className="text-sm font-bold text-slate-700 bg-transparent border-b border-transparent focus:border-primary focus:outline-none w-28"
                                        placeholder="Nom du calque..."
                                   />
                                   {isCardMode && (
                                       <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-medium border border-blue-100">
                                           Carte: {media.businessCardSide === 'verso' ? 'Verso' : 'Recto'}
                                       </span>
                                   )}
                               </div>
                               <button onClick={() => removeCustomMedia(idx)} className="text-slate-300 hover:text-red-500"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
                           </div>
                           {isItemActive && (
                           <div className="space-y-3">
                                {isCardMode && (
                                    <div>
                                        <label className={labelClass}>Face de la Carte</label>
                                        <div className="flex gap-2">
                                            <button 
                                                type="button" 
                                                onClick={() => updateCustomMedia(idx, 'businessCardSide', 'recto')} 
                                                className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${(!media.businessCardSide || media.businessCardSide === 'recto') ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                            >
                                                Recto
                                            </button>
                                            <button 
                                                type="button" 
                                                onClick={() => updateCustomMedia(idx, 'businessCardSide', 'verso')} 
                                                className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${media.businessCardSide === 'verso' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                            >
                                                Verso
                                            </button>
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className={labelClass}>Type</label>
                                    <div className="flex gap-2">
                                        <button onClick={() => updateCustomMedia(idx, 'type', 'image')} className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${media.type !== 'banner' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>Image</button>
                                        <button onClick={() => updateCustomMedia(idx, 'type', 'banner')} className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${media.type === 'banner' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>Bannière Custom</button>
                                    </div>
                                </div>
                                {media.type === 'banner' ? (
                                    <>
                                        <div><label className={labelClass}>URL Image (Optionnel)</label><input type="text" value={media.url} onChange={(e) => updateCustomMedia(idx, 'url', e.target.value)} className={inputClass} placeholder="https://..." /></div>
                                        {media.url && (<Slider label="Flou Image" value={media.backgroundBlur || 0} min={0} max={10} step={0.5} onChange={(v) => updateCustomMedia(idx, 'backgroundBlur', v)} />)}
                                        {/* Ratio switch for Custom Banner (often ignored if text grows, but applied if just image bg) */}
                                        {media.url && <div className="flex items-center gap-2 pt-1"><input type="checkbox" id={`cm-ratio-${idx}`} checked={media.originalRatio} onChange={(e) => updateCustomMedia(idx, 'originalRatio', e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary" /><label htmlFor={`cm-ratio-${idx}`} className="text-xs text-slate-500 select-none cursor-pointer">Ajuster à la hauteur de l'image (Auto)</label></div>}
                                        
                                        <div><label className={labelClass}>Titre</label><input type="text" value={media.title || ''} onChange={(e) => updateCustomMedia(idx, 'title', e.target.value)} className={inputClass} placeholder="Mon Titre..." /></div>
                                        <div><label className={labelClass}>Texte (Description)</label><textarea value={media.text} onChange={(e) => updateCustomMedia(idx, 'text', e.target.value)} className={inputClass} placeholder="En savoir plus..." rows={2} /></div>
                                        <div className="flex gap-2">
                                            <div className="flex-1"><label className={labelClass}>Couleur Fond</label><div className="flex gap-2 items-center"><input type="color" value={media.backgroundColor || '#007AFF'} onChange={(e) => updateCustomMedia(idx, 'backgroundColor', e.target.value)} className="h-8 w-8 rounded cursor-pointer border-0 p-0" /></div></div>
                                            <div className="flex-1"><label className={labelClass}>Couleur Texte</label><div className="flex gap-2 items-center"><input type="color" value={media.textColor || '#FFFFFF'} onChange={(e) => updateCustomMedia(idx, 'textColor', e.target.value)} className="h-8 w-8 rounded cursor-pointer border-0 p-0" /></div></div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div><label className={labelClass}>URL Image</label><input type="text" value={media.url} onChange={(e) => updateCustomMedia(idx, 'url', e.target.value)} className={inputClass} placeholder="https://..." /></div>
                                        {media.url && (
                                            <>
                                                <Slider label="Flou Image" value={media.backgroundBlur || 0} min={0} max={10} step={0.5} onChange={(v) => updateCustomMedia(idx, 'backgroundBlur', v)} />
                                                <div className="flex items-center gap-2 pt-1"><input type="checkbox" id={`cm-ratio-${idx}`} checked={media.originalRatio} onChange={(e) => updateCustomMedia(idx, 'originalRatio', e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary" /><label htmlFor={`cm-ratio-${idx}`} className="text-xs text-slate-500 select-none cursor-pointer">Ajuster à la hauteur de l'image (Auto)</label></div>
                                            </>
                                        )}
                                        <div><label className={labelClass}>Texte (Légende)</label><input type="text" value={media.text} onChange={(e) => updateCustomMedia(idx, 'text', e.target.value)} className={inputClass} placeholder="Optionnel..." /></div>
                                    </>
                                )}
                                <div>
                                    <label className={labelClass}>Lien (Clic)</label>
                                    <div className="flex gap-2 mb-2">
                                        <button onClick={() => updateCustomMedia(idx, 'linkType', 'url')} className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${!media.linkType || media.linkType === 'url' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>URL Classique</button>
                                        <button onClick={() => updateCustomMedia(idx, 'linkType', 'mailto')} className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${media.linkType === 'mailto' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'}`}>Envoi d'Email</button>
                                    </div>
                                    {(!media.linkType || media.linkType === 'url') ? (
                                        <input type="text" value={media.linkUrl} onChange={(e) => updateCustomMedia(idx, 'linkUrl', e.target.value)} className={inputClass} placeholder="https://..." />
                                    ) : (
                                        <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                                            <div>
                                                <label className="block text-xs text-slate-500 mb-1">Email du destinataire</label>
                                                <input type="email" value={media.mailtoEmail || ''} onChange={(e) => updateCustomMedia(idx, 'mailtoEmail', e.target.value)} className={inputClass} placeholder="contact@exemple.com" />
                                            </div>
                                            <div>
                                                <label className="block text-xs text-slate-500 mb-1">Objet (Optionnel)</label>
                                                <input type="text" value={media.mailtoSubject || ''} onChange={(e) => updateCustomMedia(idx, 'mailtoSubject', e.target.value)} className={inputClass} placeholder="Sujet de l'email" />
                                            </div>
                                            <div>
                                                <label className="block text-xs text-slate-500 mb-1">Contenu (Optionnel)</label>
                                                <textarea value={media.mailtoBody || ''} onChange={(e) => updateCustomMedia(idx, 'mailtoBody', e.target.value)} className={`${inputClass} resize-none h-20`} placeholder="Bonjour..." />
                                            </div>
                                        </div>
                                    )}
                                </div>
                                
                                {(!media.originalRatio) && (
                                    <Slider label="Hauteur Manuelle (Minimum)" value={media.height || 200} min={50} max={600} onChange={(v) => updateCustomMedia(idx, 'height', v)} />
                                )}

                                <Slider label="Largeur" value={media.width} min={50} max={600} onChange={(v) => updateCustomMedia(idx, 'width', v)} />
                           </div>
                           )}
                      </InteractiveCard>
                      );
                  })}
               </div>
               <InteractiveButton onClick={addCustomMedia} className={addBtnClass}>
                   <div className="w-10 h-10 rounded-full flex items-center justify-center font-light text-2xl transition-colors bg-slate-200 text-slate-400 group-hover:bg-slate-300">+</div>
                   <div><div className="font-bold text-slate-800">Ajouter Média</div><div className="text-xs text-slate-500">Image, Bannière ou Footer</div></div>
                </InteractiveButton>
          </div>
        </div>
      )}
      
      {activeTab === 'social' && (
          <div className={groupClass}>
              {/* ... Same Social Tab Code ... */}
              <h2 className="text-xl font-bold text-slate-800 mb-6">Réseaux Sociaux</h2>
              <div className="space-y-3" data-editor-target="socials-section">
                  {data.socials.map((social, index) => (
                      <InteractiveCard
                        key={social.id}
                        editorTargetId={`social-${social.id}`}
                        isHighlighted={highlightedTargetId === `social-${social.id}`}
                        className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-lg p-3"
                      >
                          <div className="flex items-center gap-3 mb-3 relative">
                              {/* Custom Dropdown Trigger */}
                              <button 
                                onClick={() => setSocialDropdown(socialDropdown === index ? null : index)}
                                className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-2 py-2 flex-1 flex items-center gap-2 hover:bg-slate-100 transition-colors"
                              >
                                  {getSocialIcon(social.network, social.icon)}
                                  <span className="capitalize">{ICON_LIST.find(i => i.id === social.network)?.name || social.network}</span>
                                  <svg className="ml-auto w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                              </button>

                              {/* Popup Grid */}
                              {socialDropdown === index && (
                                  <div className="absolute top-12 left-0 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-20 p-2 grid grid-cols-4 gap-2">
                                      {ICON_LIST.map(item => (
                                          <button 
                                            key={item.id}
                                            onClick={() => {
                                                updateSocial(index, 'network', item.id);
                                                setSocialDropdown(null);
                                            }}
                                            className="flex flex-col items-center justify-center p-2 rounded hover:bg-slate-50 transition-colors gap-1 text-[10px]"
                                            title={item.name}
                                          >
                                              {getSocialIcon(item.id)}
                                          </button>
                                      ))}
                                  </div>
                              )}

                              <Toggle checked={social.isVisible} onChange={(v) => updateSocial(index, 'isVisible', v)} />
                              <button onClick={() => {
                                  const newSocials = data.socials.filter((_, i) => i !== index);
                                  onChange({ ...data, socials: newSocials });
                              }} className="text-slate-300 hover:text-red-500"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
                          </div>
                          {social.isVisible && (
                            <div className="space-y-3 animate-fade-in">
                                {social.network === 'custom-icon' && (
                                    <div className="flex gap-2">
                                        <input type="text" value={social.icon || ''} onChange={(e) => updateSocial(index, 'icon', e.target.value)} className={inputClass} placeholder="URL de l'icône..." />
                                    </div>
                                )}
                                <input type="text" value={social.url} onChange={(e) => updateSocial(index, 'url', e.target.value)} className={inputClass} placeholder="https://..." />
                                {social.network === 'custom-text' && (
                                    <input type="text" value={social.label || ''} onChange={(e) => updateSocial(index, 'label', e.target.value)} className={inputClass} placeholder="Texte du bouton..." />
                                )}
                            </div>
                          )}
                      </InteractiveCard>
                  ))}
              </div>
              <InteractiveButton onClick={() => onChange({ ...data, socials: [...data.socials, { id: Math.random().toString(36), network: 'linkedin', url: '', isVisible: true }] })} className={addBtnClass}>
                   <div className="w-10 h-10 rounded-full flex items-center justify-center font-light text-2xl transition-colors bg-slate-200 text-slate-400 group-hover:bg-slate-300">+</div>
                   <div><div className="font-bold text-slate-800">Ajouter un réseau</div></div>
              </InteractiveButton>
          </div>
      )}

      {/* ... Rest of Logos, Design, Templates tabs remain same ... */}
      
      {activeTab === 'logos' && (() => {
          const globalLogoScale = data.logoScale ?? 100;
          const globalLogoGap = data.logoGap ?? 15;
          const visibleLogosCount = data.logos.filter(l => l.isVisible && l.url).length;
          const visibleLibraryLogos = dedupeSavedLogos(savedLogos);
          const missingPresetLogos = LOGO_PRESETS.filter(
              preset => !visibleLibraryLogos.some(entry =>
                  preset.variants.some(v => v.url === entry.url || v.url === entry.staticUrl || v.url === entry.animatedUrl)
              )
          );

          const hasStaticDraft = Boolean(newLogoDraft.staticUrl.trim());
          const hasAnimatedDraft = Boolean(newLogoDraft.animatedUrl.trim());
          const canConfirmNewLogo = hasStaticDraft || hasAnimatedDraft;

          const resetNewLogoDraft = () => {
              setNewLogoDraft({
                  name: '',
                  staticUrl: '',
                  animatedUrl: '',
                  defaultMode: 'static',
                  linkUrl: '',
              });
              setShowNewLogoForm(false);
          };

          const handleCreateConfiguredLogo = () => {
              const staticU = newLogoDraft.staticUrl.trim();
              const animU = newLogoDraft.animatedUrl.trim();
              if (!staticU && !animU) return;

              const activeUrl = (newLogoDraft.defaultMode === 'animated' && animU)
                  ? animU
                  : (staticU || animU);

              const libEntry: SavedLogoEntry = {
                  id: 'lib_' + Math.random().toString(36).substr(2, 9),
                  ...(newLogoDraft.name.trim() ? { name: newLogoDraft.name.trim() } : {}),
                  url: staticU || animU,
                  ...(staticU ? { staticUrl: staticU } : {}),
                  ...(animU ? { animatedUrl: animU } : {}),
                  linkUrl: newLogoDraft.linkUrl.trim(),
              };

              saveConfiguredLogoToLibrary(libEntry);

              const newLogo = buildCompanyLogo({
                  ...libEntry,
                  url: activeUrl,
                  isVisible: true,
              });

              const nextLogos = [...data.logos, newLogo];
              const nextData: SignatureData = { ...data, logos: nextLogos };
              if (!nextData.layoutOrder.includes('logos')) {
                  nextData.layoutOrder = [...nextData.layoutOrder, 'logos'];
              }
              if (!nextData.customLayout['logos']) {
                  nextData.customLayout = { ...nextData.customLayout, 'logos': { x: 140, y: 220 } };
              }

              // Carte de visite : synchronise automatiquement uniquement s'il y a une image fixe
              if (getBusinessCardLogoUrl(newLogo) && Array.isArray(data.businessCardBackLogos) && data.businessCardBackLogos.length > 0) {
                  const nextCardIds = Array.from(new Set([...data.businessCardBackLogos, newLogo.id]));
                  nextData.businessCardBackLogos = nextCardIds;
                  nextData.businessCardBackLogo = nextCardIds[0] || newLogo.id;
              }

              onChange(nextData);
              resetNewLogoDraft();
          };

          return (
          <div className={groupClass}>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Logos & Certifications</h2>

              {/* 1. RÉGLAGES GÉNÉRAUX (séparés des cartes, alignés sur Infos) */}
              <div className="pb-4 border-b border-slate-100 space-y-4">
                  <Slider
                      label="Échelle générale"
                      value={globalLogoScale}
                      min={50}
                      max={200}
                      step={5}
                      unit="%"
                      onChange={(v) => onChange({ ...data, logoScale: v })}
                  />
                  <Slider
                      label="Écart moyen"
                      value={globalLogoGap}
                      min={0}
                      max={50}
                      step={1}
                      unit="px"
                      onChange={(v) => onChange({ ...data, logoGap: v })}
                  />
                  {(globalLogoScale !== 100 || globalLogoGap !== 15) && (
                      <div className="flex justify-end">
                          <button
                              type="button"
                              onClick={() => onChange({ ...data, logoScale: 100, logoGap: 15 })}
                              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                          >
                              Réinitialiser
                          </button>
                      </div>
                  )}
              </div>

              {/* 2. BIBLIOTHÈQUE */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={labelClass + " mb-0 whitespace-nowrap"}>Bibliothèque</span>
                      <button
                          type="button"
                          onClick={() => setShowNewLogoForm(prev => !prev)}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              showNewLogoForm
                                  ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                      >
                          {showNewLogoForm ? 'Fermer' : '+ Nouveau logo'}
                      </button>
                  </div>

                  {/* Nouveau logo (structuré & concis) */}
                  {showNewLogoForm && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3 space-y-3 animate-fade-in">
                          {/* Bloc Infos */}
                          <div className="bg-white border border-slate-200/80 rounded-lg p-2.5 space-y-2">
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Informations</div>
                              <div>
                                  <label className="text-[10px] font-semibold text-slate-500 block mb-1">Nom</label>
                                  <input
                                      type="text"
                                      value={newLogoDraft.name}
                                      onChange={(e) => setNewLogoDraft(d => ({ ...d, name: e.target.value }))}
                                      placeholder="Ex : Partenaire"
                                      className={inputClass + " py-1.5 text-xs"}
                                  />
                              </div>
                              <div>
                                  <label className="text-[10px] font-semibold text-slate-500 block mb-1">Lien au clic</label>
                                  <input
                                      type="text"
                                      value={newLogoDraft.linkUrl}
                                      onChange={(e) => setNewLogoDraft(d => ({ ...d, linkUrl: e.target.value }))}
                                      placeholder="https://..."
                                      className={inputClass + " py-1.5 text-xs"}
                                  />
                              </div>
                          </div>

                          {/* Bloc Visuels */}
                          <div className="bg-white border border-slate-200/80 rounded-lg p-2.5 space-y-2">
                              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Visuel</div>
                              <div>
                                  <label className="text-[10px] font-semibold text-slate-500 block mb-1">Image principale (PNG, SVG, JPG)</label>
                                  <input
                                      type="text"
                                      value={newLogoDraft.staticUrl}
                                      onChange={(e) => setNewLogoDraft(d => ({ ...d, staticUrl: e.target.value }))}
                                      placeholder="https://...png"
                                      className={inputClass + " py-1.5 text-xs"}
                                  />
                              </div>
                              <div>
                                  <label className="text-[10px] font-semibold text-slate-500 block mb-1">Version animée (GIF, optionnel)</label>
                                  <input
                                      type="text"
                                      value={newLogoDraft.animatedUrl}
                                      onChange={(e) => setNewLogoDraft(d => ({ ...d, animatedUrl: e.target.value }))}
                                      placeholder="https://...gif"
                                      className={inputClass + " py-1.5 text-xs"}
                                  />
                              </div>
                              {hasStaticDraft && hasAnimatedDraft && (
                                  <div className="pt-0.5">
                                      <label className="text-[10px] font-semibold text-slate-500 block mb-1">Affichage par défaut</label>
                                      <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
                                          <button
                                              type="button"
                                              onClick={() => setNewLogoDraft(d => ({ ...d, defaultMode: 'static' }))}
                                              className={`text-[11px] py-1 rounded-md font-semibold transition-all cursor-pointer ${newLogoDraft.defaultMode === 'static' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                                          >
                                              Fixe
                                          </button>
                                          <button
                                              type="button"
                                              onClick={() => setNewLogoDraft(d => ({ ...d, defaultMode: 'animated' }))}
                                              className={`text-[11px] py-1 rounded-md font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${newLogoDraft.defaultMode === 'animated' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                                          >
                                              <span>Animé</span>
                                              <span className="text-[8px] px-1 rounded bg-amber-500 text-white font-extrabold">GIF</span>
                                          </button>
                                      </div>
                                  </div>
                              )}
                              {canConfirmNewLogo && (
                                  <div className="flex items-center gap-2 pt-1">
                                      {hasStaticDraft && (
                                          <div className="h-10 w-14 rounded-lg border border-slate-200 bg-slate-50 p-1 flex items-center justify-center">
                                              <img src={newLogoDraft.staticUrl.trim()} alt="" className="max-h-full max-w-full object-contain" />
                                          </div>
                                      )}
                                      {hasAnimatedDraft && (
                                          <div className="h-10 w-14 rounded-lg border border-amber-200 bg-amber-50/40 p-1 flex items-center justify-center relative">
                                              <img src={newLogoDraft.animatedUrl.trim()} alt="" className="max-h-full max-w-full object-contain" />
                                              <span className="absolute bottom-0.5 right-0.5 bg-amber-500 text-white text-[7px] font-extrabold px-1 rounded leading-tight">GIF</span>
                                          </div>
                                      )}
                                  </div>
                              )}
                          </div>

                          <div className="flex justify-end gap-2">
                              <button
                                  type="button"
                                  onClick={resetNewLogoDraft}
                                  className="px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200/60 rounded-lg cursor-pointer"
                              >
                                  Annuler
                              </button>
                              <button
                                  type="button"
                                  disabled={!canConfirmNewLogo}
                                  onClick={handleCreateConfiguredLogo}
                                  className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                              >
                                  Ajouter
                              </button>
                          </div>
                      </div>
                  )}

                  {/* Logos enregistrés (une seule entrée par logo, version principale non animée) */}
                  {visibleLibraryLogos.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                          {visibleLibraryLogos.map((entry) => {
                              const isInSignature = findSavedEntryIndexInSignature(entry) !== -1;
                              const mainThumb = entry.staticUrl || (!isAnimatedLogoUrl(entry.url) ? entry.url : entry.animatedUrl || entry.url);
                              const isAnimOnly = !entry.staticUrl && isAnimatedLogoUrl(mainThumb);
                              return (
                                  <div
                                      key={entry.id}
                                      className={`group relative rounded-xl p-1.5 flex items-center justify-center transition-all h-14 border ${
                                          isInSignature
                                              ? 'bg-primary/5 border-primary ring-1 ring-primary/25'
                                              : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
                                      }`}
                                  >
                                      <button
                                          type="button"
                                          onClick={() => toggleSavedLogoInSignature(entry)}
                                          className="h-full w-full flex items-center justify-center active:scale-95 cursor-pointer"
                                          title={entry.name || ''}
                                      >
                                          <img src={mainThumb} alt={entry.name || ''} className="max-h-full max-w-full object-contain" />
                                      </button>
                                      {isInSignature && (
                                          <span className="absolute top-1 left-1 bg-primary text-white rounded-full w-3.5 h-3.5 flex items-center justify-center text-[8px] font-bold pointer-events-none">
                                              ✓
                                          </span>
                                      )}
                                      {isAnimOnly && (
                                          <span className="absolute bottom-1 right-1 bg-amber-500 text-white text-[7px] font-extrabold px-1 rounded uppercase leading-tight pointer-events-none">
                                              GIF
                                          </span>
                                      )}
                                      <button
                                          type="button"
                                          onClick={(e) => removeFromHistory('logo', entry.id, e)}
                                          className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[9px] opacity-0 group-hover:opacity-100 transition-opacity shadow-sm cursor-pointer"
                                      >
                                          ✕
                                      </button>
                                  </div>
                              );
                          })}
                      </div>
                  )}

                  {/* Réajout rapide uniquement si un logo d'équipe a été retiré */}
                  {missingPresetLogos.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                          {missingPresetLogos.map((preset) => (
                              <button
                                  key={preset.name}
                                  type="button"
                                  onClick={() => addLogo(preset.variants[0].url)}
                                  className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 hover:bg-primary/10 hover:text-primary text-slate-600 transition-colors cursor-pointer"
                              >
                                  + {preset.name}
                              </button>
                          ))}
                      </div>
                  )}
              </div>

              {/* 3. LISTE ORDONNÉE DES LOGOS */}
              <div>
                  <div className="flex justify-between items-center mb-2.5">
                      <span className={labelClass + " mb-0 whitespace-nowrap"}>Logos de la signature</span>
                      <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                          {visibleLogosCount}/{data.logos.length}
                      </span>
                  </div>

                  {data.logos.length === 0 ? (
                      <div className="text-center py-5 px-4 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-400">
                          Aucun logo
                      </div>
                  ) : (
                  <div className="space-y-3">
                      {data.logos.map((logo, index) => {
                          const variantInfo = getLogoVariantInfo(logo.url);
                          const logoName = logo.name?.trim() || (variantInfo ? variantInfo.preset.name : "Logo personnalisé");
                          const fixedVariants = variantInfo ? variantInfo.preset.variants.filter(v => !v.isAnimated) : [];
                          const animatedVariants = variantInfo ? variantInfo.preset.variants.filter(v => v.isAnimated) : [];
                          const hasCustomPair = Boolean(logo.staticUrl && logo.animatedUrl);
                          const hasPresetModes = Boolean(variantInfo && fixedVariants.length > 0 && animatedVariants.length > 0);
                          const isAnimatedActive = variantInfo ? variantInfo.variant.isAnimated : isAnimatedLogoUrl(logo.url);
                          const isExpanded = expandedLogos.includes(logo.id);

                          const handleSwitchMode = (mode: 'static' | 'animated') => {
                              if (hasPresetModes && variantInfo) {
                                  const targetList = mode === 'animated' ? animatedVariants : fixedVariants;
                                  const sameStyle = variantInfo.variant.styleKey
                                      ? targetList.find(v => v.styleKey === variantInfo.variant.styleKey)
                                      : undefined;
                                  const nextVariant = sameStyle || targetList[0];
                                  if (nextVariant) updateLogo(index, 'url', nextVariant.url);
                              } else if (hasCustomPair) {
                                  const nextUrl = mode === 'animated' ? logo.animatedUrl : logo.staticUrl;
                                  if (nextUrl) updateLogo(index, 'url', nextUrl);
                              }
                          };

                          const activeSubVariants = isAnimatedActive ? animatedVariants : fixedVariants;

                          return (
                          <InteractiveCard 
                            key={logo.id}
                            editorTargetId={`logo-${logo.id}`}
                            isHighlighted={highlightedTargetId === `logo-${logo.id}`}
                            className={`rounded-xl p-3 relative group border transition-all ${
                                draggingId === logo.id
                                    ? 'opacity-50 ring-2 ring-primary ring-offset-1 scale-[0.98] bg-white border-primary/40'
                                    : logo.isVisible
                                        ? 'bg-white border-slate-200 shadow-xs'
                                        : 'bg-slate-50/75 border-slate-200/70 opacity-70'
                            }`}
                            draggable={activeDraggableId === logo.id}
                            onDragStart={(e: any) => {
                                dragItem.current = index;
                                setDraggingId(logo.id);
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', logo.id);
                            }}
                            onDragEnter={(e: any) => {
                                 e.preventDefault();
                                 if (dragItem.current !== null && dragItem.current !== index) {
                                    const newLogos = [...data.logos];
                                    const draggedItem = newLogos[dragItem.current];
                                    newLogos.splice(dragItem.current, 1);
                                    newLogos.splice(index, 0, draggedItem);
                                    onChange({ ...data, logos: newLogos });
                                    dragItem.current = index;
                                 }
                            }}
                            onDragOver={(e: any) => e.preventDefault()}
                            onDrop={() => {
                                dragItem.current = null;
                                setActiveDraggableId(null);
                                setDraggingId(null);
                            }}
                            onDragEnd={() => {
                                dragItem.current = null;
                                setActiveDraggableId(null);
                                setDraggingId(null);
                            }}
                          >
                               {/* Header row */}
                               <div className="flex items-center justify-between gap-2">
                                   <div className="flex items-center gap-2 min-w-0 flex-1">
                                       {/* Drag handle & up/down reorder */}
                                       <div
                                           className="flex items-center gap-0.5 shrink-0"
                                           onMouseEnter={() => setActiveDraggableId(logo.id)}
                                           onMouseLeave={() => {
                                               if (!draggingId) setActiveDraggableId(null);
                                           }}
                                           onTouchStart={() => setActiveDraggableId(logo.id)}
                                       >
                                           <div className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing p-1">
                                               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line></svg>
                                           </div>
                                           <div className="flex flex-col -space-y-0.5">
                                               <button
                                                   type="button"
                                                   onClick={() => moveLogo(index, index - 1)}
                                                   disabled={index === 0}
                                                   className="text-slate-400 hover:text-slate-700 disabled:opacity-25 disabled:pointer-events-none px-0.5 leading-none cursor-pointer"
                                               >
                                                   <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="18 15 12 9 6 15"></polyline></svg>
                                               </button>
                                               <button
                                                   type="button"
                                                   onClick={() => moveLogo(index, index + 1)}
                                                   disabled={index === data.logos.length - 1}
                                                   className="text-slate-400 hover:text-slate-700 disabled:opacity-25 disabled:pointer-events-none px-0.5 leading-none cursor-pointer"
                                               >
                                                   <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                               </button>
                                           </div>
                                       </div>

                                       {/* Thumbnail */}
                                       <div className="h-10 w-14 bg-slate-50 rounded-lg flex items-center justify-center border border-slate-200/70 shrink-0 relative overflow-hidden p-1">
                                           <img src={logo.url} alt={logoName} className="max-h-full max-w-full object-contain" />
                                           {isAnimatedActive && (
                                               <span className="absolute bottom-0 right-0 bg-amber-500 text-white text-[7px] font-extrabold px-1 py-0.2 rounded-tl uppercase leading-none">
                                                   GIF
                                               </span>
                                           )}
                                       </div>

                                       {/* Logo Name (sans #numéro) */}
                                       <span className="text-xs font-bold text-slate-800 truncate">{logoName}</span>
                                   </div>

                                   {/* Right Action Controls */}
                                   <div className="flex items-center gap-1.5 shrink-0">
                                       <Toggle checked={logo.isVisible} onChange={(v) => updateLogo(index, 'isVisible', v)} />
                                       <button 
                                           type="button"
                                           onClick={() => setExpandedLogos(prev => prev.includes(logo.id) ? prev.filter(id => id !== logo.id) : [...prev, logo.id])} 
                                           className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isExpanded ? 'bg-primary/10 text-primary' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}
                                       >
                                           <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                               <circle cx="12" cy="12" r="3"></circle>
                                               <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                                           </svg>
                                       </button>
                                       <button type="button" onClick={() => removeLogo(index)} className="p-1 text-slate-300 hover:text-red-500 transition-colors cursor-pointer">
                                           <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                       </button>
                                   </div>
                               </div>

                               {/* Unified 2-Tab Selector (Fixe vs Animé) + compact sub-style when needed */}
                               {(hasPresetModes || hasCustomPair) && (
                                   <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
                                       <div className="grid grid-cols-2 gap-1.5 bg-slate-100/80 p-1 rounded-lg">
                                           <button
                                               type="button"
                                               onClick={() => handleSwitchMode('static')}
                                               className={`text-[11px] py-1 px-2.5 rounded-md flex items-center justify-center transition-all cursor-pointer ${
                                                   !isAnimatedActive
                                                       ? 'bg-white text-slate-900 font-bold shadow-xs ring-1 ring-slate-200/80'
                                                       : 'text-slate-500 hover:text-slate-800 font-medium'
                                               }`}
                                           >
                                               Fixe
                                           </button>
                                           <button
                                               type="button"
                                               onClick={() => handleSwitchMode('animated')}
                                               className={`text-[11px] py-1 px-2.5 rounded-md flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                                                   isAnimatedActive
                                                       ? 'bg-white text-slate-900 font-bold shadow-xs ring-1 ring-slate-200/80'
                                                       : 'text-slate-500 hover:text-slate-800 font-medium'
                                               }`}
                                           >
                                               <span>Animé</span>
                                               <span className={`text-[8px] px-1 rounded font-extrabold uppercase ${isAnimatedActive ? 'bg-amber-500 text-white' : 'bg-amber-100 text-amber-700'}`}>
                                                   GIF
                                               </span>
                                           </button>
                                       </div>
                                       {activeSubVariants.length > 1 && (
                                           <div className="grid grid-cols-2 gap-1.5">
                                               {activeSubVariants.map((v) => {
                                                   const isSelected = logo.url === v.url;
                                                   return (
                                                       <button
                                                           key={v.url}
                                                           type="button"
                                                           onClick={() => updateLogo(index, 'url', v.url)}
                                                           className={`text-[10px] py-1 px-2 rounded-md border transition-all cursor-pointer ${
                                                               isSelected
                                                                   ? 'bg-slate-900 border-slate-900 text-white font-semibold'
                                                                   : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                                           }`}
                                                       >
                                                           {v.label}
                                                       </button>
                                                   );
                                               })}
                                           </div>
                                       )}
                                   </div>
                               )}

                               {/* Expanded Settings */}
                               {isExpanded && (
                                   <div className="space-y-3 pt-3 border-t border-slate-100 mt-3 animate-fade-in">
                                       <div className="space-y-2">
                                           <div>
                                               <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nom</label>
                                               <input
                                                   type="text"
                                                   onMouseDown={(e) => e.stopPropagation()}
                                                   value={logo.name ?? (variantInfo ? variantInfo.preset.name : '')}
                                                   onChange={(e) => updateLogo(index, 'name', e.target.value)}
                                                   className={inputClass}
                                                   placeholder="Nom du logo..."
                                               />
                                           </div>
                                           {!variantInfo && (
                                               <>
                                                   <div>
                                                       <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Image principale</label>
                                                       <input
                                                           type="text"
                                                           onMouseDown={(e) => e.stopPropagation()}
                                                           value={logo.staticUrl ?? (isAnimatedLogoUrl(logo.url) ? '' : logo.url)}
                                                           onChange={(e) => {
                                                               const val = e.target.value;
                                                               const nextLogos = [...data.logos];
                                                               nextLogos[index] = {
                                                                   ...nextLogos[index],
                                                                   staticUrl: val,
                                                                   ...(!isAnimatedActive || !nextLogos[index].animatedUrl ? { url: val || nextLogos[index].animatedUrl || '' } : {}),
                                                               };
                                                               onChange({ ...data, logos: nextLogos });
                                                           }}
                                                           className={inputClass}
                                                           placeholder="https://...png"
                                                       />
                                                   </div>
                                                   <div>
                                                       <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Version animée (GIF)</label>
                                                       <input
                                                           type="text"
                                                           onMouseDown={(e) => e.stopPropagation()}
                                                           value={logo.animatedUrl ?? (isAnimatedLogoUrl(logo.url) ? logo.url : '')}
                                                           onChange={(e) => {
                                                               const val = e.target.value;
                                                               const nextLogos = [...data.logos];
                                                               nextLogos[index] = {
                                                                   ...nextLogos[index],
                                                                   animatedUrl: val,
                                                                   ...(isAnimatedActive || !nextLogos[index].staticUrl ? { url: val || nextLogos[index].staticUrl || '' } : {}),
                                                               };
                                                               onChange({ ...data, logos: nextLogos });
                                                           }}
                                                           className={inputClass}
                                                           placeholder="https://...gif"
                                                       />
                                                   </div>
                                               </>
                                           )}
                                           <div>
                                               <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Lien au clic</label>
                                               <input type="text" onMouseDown={(e) => e.stopPropagation()} value={logo.linkUrl} onChange={(e) => updateLogo(index, 'linkUrl', e.target.value)} className={inputClass} placeholder="https://..." />
                                           </div>
                                       </div>
                                       
                                       {/* Dimensions & Bordure */}
                                       <div className="space-y-3 bg-slate-50/70 p-3 rounded-lg border border-slate-200/80">
                                           <Slider label="Largeur" value={logo.width} min={20} max={250} onChange={(v) => updateLogo(index, 'width', v)} />
                                           <div className="space-y-1">
                                               <Slider label={logo.height && logo.height > 0 ? "Hauteur" : "Hauteur (Auto)"} value={logo.height || 0} min={0} max={200} onChange={(v) => updateLogo(index, 'height', v)} />
                                               {Boolean(logo.height && logo.height > 0) && (
                                                   <div className="flex justify-end">
                                                       <button type="button" onClick={() => updateLogo(index, 'height', 0)} className="text-[10px] text-primary hover:underline font-semibold cursor-pointer">
                                                           Auto
                                                       </button>
                                                   </div>
                                               )}
                                           </div>
                                           <Slider label="Bordure" value={logo.borderWidth || 0} min={0} max={10} onChange={(v) => updateLogo(index, 'borderWidth', v)} />
                                           {Boolean((logo.borderWidth || 0) > 0) && (
                                               <div className="grid grid-cols-2 gap-3 pt-1">
                                                   <div>
                                                       <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Couleur</label>
                                                       <input type="color" value={logo.borderColor || '#000000'} onChange={(e) => updateLogo(index, 'borderColor', e.target.value)} className="w-full h-8 rounded border border-slate-200 cursor-pointer" />
                                                   </div>
                                                   <div>
                                                       <Slider label="Arrondi" value={logo.borderRadius || 0} min={0} max={20} onChange={(v) => updateLogo(index, 'borderRadius', v)} />
                                                   </div>
                                               </div>
                                           )}
                                           <Slider label="Padding" value={logo.padding || 0} min={0} max={20} onChange={(v) => updateLogo(index, 'padding', v)} />
                                       </div>

                                       <Slider label="Décalage vertical" value={logo.marginTop || 0} min={-50} max={50} onChange={(v) => updateLogo(index, 'marginTop', v)} />
                                       <Slider label="Décalage horizontal" value={logo.marginLeft || 0} min={-50} max={50} onChange={(v) => updateLogo(index, 'marginLeft', v)} />
                                   </div>
                               )}
                          </InteractiveCard>
                      )})}
                  </div>
                  )}
              </div>
          </div>
          );
      })()}

      {activeTab === 'design' && (
          <div className={groupClass}>
              {/* ... Same as original ... */}
              <h2 className="text-xl font-bold text-slate-800 mb-6">Style & Design</h2>
              <div className="grid grid-cols-2 gap-4">
                  <div><label className={labelClass}>Couleur Principale</label><div className="flex gap-2 items-center"><input type="color" value={data.primaryColor} onChange={(e) => onChange({...data, primaryColor: e.target.value})} className="h-10 w-full rounded-lg cursor-pointer border-0 p-0" /></div></div>
                  <div><label className={labelClass}>Couleur Secondaire</label><div className="flex gap-2 items-center"><input type="color" value={data.secondaryColor} onChange={(e) => onChange({...data, secondaryColor: e.target.value})} className="h-10 w-full rounded-lg cursor-pointer border-0 p-0" /></div></div>
              </div>
              
              {previewMode === 'businessCard' && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-bold text-slate-700 mb-4">Couleurs Carte de Visite</h3>
                  <div className="grid grid-cols-2 gap-4">
                      <div><label className={labelClass}>Fond Recto</label><div className="flex gap-2 items-center"><input type="color" value={data.businessCardRectoColor || '#FFFFFF'} onChange={(e) => onChange({...data, businessCardRectoColor: e.target.value})} className="h-10 w-full rounded-lg cursor-pointer border-0 p-0" /></div></div>
                      <div><label className={labelClass}>Fond Verso</label><div className="flex gap-2 items-center"><input type="color" value={data.businessCardVersoColor || data.primaryColor} onChange={(e) => onChange({...data, businessCardVersoColor: e.target.value})} className="h-10 w-full rounded-lg cursor-pointer border-0 p-0" /></div></div>
                      <div><label className={labelClass}>Texte Verso</label><div className="flex gap-2 items-center"><input type="color" value={data.businessCardVersoTextColor || '#FFFFFF'} onChange={(e) => onChange({...data, businessCardVersoTextColor: e.target.value})} className="h-10 w-full rounded-lg cursor-pointer border-0 p-0" /></div></div>
                  </div>
                  <div className="mt-4">
                      <label className={labelClass}>Visuel au Verso</label>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        {data.logos
                          .map(l => ({ logo: l, staticUrl: getBusinessCardLogoUrl(l) }))
                          .filter((x): x is { logo: CompanyLogo; staticUrl: string } => Boolean(x.staticUrl))
                          .map(({ logo, staticUrl }, idx) => {
                          const isSelected = (data.businessCardBackLogo === logo.id) || (!data.businessCardBackLogo && idx === 0);
                          return (
                            <button
                              key={logo.id}
                              type="button"
                              onClick={() => onChange({ ...data, businessCardBackLogo: logo.id, businessCardBackLogos: [logo.id] })}
                              className={`p-1.5 rounded-xl border flex items-center justify-center h-12 w-16 transition-all ${
                                isSelected 
                                  ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-500/30' 
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                              title={logo.name || `Logo ${idx + 1}`}
                            >
                              <img src={staticUrl} alt="" className="max-h-full max-w-full object-contain pointer-events-none" />
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => onChange({ ...data, businessCardBackLogo: 'none' })}
                          className={`px-3 py-2 h-12 rounded-xl border text-xs font-semibold transition-all ${
                            data.businessCardBackLogo === 'none'
                              ? 'border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-500/30'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          Texte seul
                        </button>
                      </div>
                  </div>
                  <div className="mt-4">
                      <label className={labelClass}>Texte Personnalisé (Verso)</label>
                      <input type="text" value={data.businessCardVersoText || ''} onChange={(e) => onChange({...data, businessCardVersoText: e.target.value})} className={inputClass} placeholder="Texte au verso (si pas de logo)" />
                  </div>
                </div>
              )}

              <div>
                  <label className={labelClass}>Police d'écriture</label>
                  <select value={data.fontFamily} onChange={(e) => onChange({...data, fontFamily: e.target.value})} className={inputClass}>
                      <option value="Helvetica, Arial, sans-serif">Helvetica / Arial</option>
                      <option value="'Times New Roman', Times, serif">Times New Roman</option>
                      <option value="'Courier New', Courier, monospace">Courier New</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value="Verdana, sans-serif">Verdana</option>
                      <option value="'Inter', sans-serif">Inter (Moderne)</option>
                      <option value="'neighbor', sans-serif">Neighbor (Loyus)</option>
                      <option value="'fractul-variable', sans-serif">Fractul Variable</option>
                  </select>
              </div>
              <div className="pt-4 border-t border-slate-100 space-y-6">
                  <Slider label="Échelle Globale" value={data.scale} min={0.5} max={1.5} step={0.05} onChange={(v) => onChange({...data, scale: v})} />
                  <Slider label="Interlignage Global" value={data.lineHeight || 1.1} min={0.8} max={2.0} step={0.05} onChange={(v) => onChange({...data, lineHeight: v})} />
                  {data.templateId === 'sidebar' && (
                      <Slider label="Épaisseur Barre Latérale" value={data.sidebarWidth || 4} min={1} max={20} step={1} onChange={(v) => onChange({...data, sidebarWidth: v})} />
                  )}
              </div>

              {previewMode === 'signature' && (() => {
                  const aiResolved = resolveAiMetadata(data);
                  const inferredOrg = inferOrganizationFromData(data);
                  const auditItems = buildSemanticAudit(data);
                  const currentCfg: AiOptimizationConfig = {
                      enabled: data.aiOptimization?.enabled ?? true,
                      organizationName: data.aiOptimization?.organizationName ?? inferredOrg.name,
                      organizationType: data.aiOptimization?.organizationType ?? inferredOrg.suggestedType,
                      activitySummary: data.aiOptimization?.activitySummary ?? inferredOrg.suggestedActivitySummary,
                      bannerEventTitle: data.aiOptimization?.bannerEventTitle ?? '',
                      includeBannerEventSchema: data.aiOptimization?.includeBannerEventSchema ?? false,
                  };
                  const updateAiCfg = (patch: Partial<AiOptimizationConfig>) => {
                      onChange({
                          ...data,
                          aiOptimization: {
                              ...currentCfg,
                              ...patch,
                          },
                      });
                  };
                  const handleCopyRawHtml = async () => {
                      const el = document.getElementById('signature-preview-container');
                      if (!el) return;
                      const clone = el.cloneNode(true) as HTMLElement;
                      clone.removeAttribute('class');
                      clone.style.transform = 'none';
                      clone.style.transformOrigin = '';
                      clone.style.boxShadow = 'none';
                      clone.style.background = 'none';
                      clone.style.backgroundColor = 'transparent';
                      clone.style.padding = '0px';
                      clone.style.margin = '0px';
                      clone.style.border = 'none';
                      clone.style.borderRadius = '0px';
                      clone.style.minWidth = '';
                      clone.style.maxWidth = '';
                      try {
                          await navigator.clipboard.writeText(clone.outerHTML);
                          setCopiedSemanticHtml(true);
                          setTimeout(() => setCopiedSemanticHtml(false), 2000);
                      } catch {
                          // Ignore clipboard errors in restricted frames
                      }
                  };

                  return (
                      <div className="pt-4 border-t border-slate-200/80">
                          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                              <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => setOpenAiSection(!openAiSection)}
                                  onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setOpenAiSection(!openAiSection);
                                      }
                                  }}
                                  className="w-full px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 transition-colors select-none"
                              >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
                                          </svg>
                                      </div>
                                      <div className="flex items-center gap-2 min-w-0">
                                          <span className="text-xs font-bold text-slate-800 truncate">Optimiser pour les IA</span>
                                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border shrink-0 ${aiResolved.enabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                              {aiResolved.enabled ? 'Actif' : 'Inactif'}
                                          </span>
                                      </div>
                                  </div>
                                  <div className="flex items-center gap-2.5 shrink-0">
                                      <button
                                          type="button"
                                          role="switch"
                                          aria-checked={aiResolved.enabled}
                                          onClick={(e) => {
                                              e.stopPropagation();
                                              updateAiCfg({ enabled: !aiResolved.enabled });
                                          }}
                                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${aiResolved.enabled ? 'bg-primary' : 'bg-slate-200'}`}
                                          title={aiResolved.enabled ? "Désactiver l'optimisation IA" : "Activer l'optimisation IA"}
                                      >
                                          <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ${aiResolved.enabled ? 'translate-x-4' : 'translate-x-0'}`} />
                                      </button>
                                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-slate-400 transition-transform duration-200 ${openAiSection ? 'rotate-180' : ''}`}>
                                          <polyline points="6 9 12 15 18 9"/>
                                      </svg>
                                  </div>
                              </div>

                              {openAiSection && (
                                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                                      <p className="text-[11px] text-slate-500 leading-snug">
                                          Aide Gmail, Outlook et Apple Mail à identifier votre structure, sans rien changer au visuel.
                                      </p>
                                      {aiResolved.enabled && (
                                          <div className="space-y-3">
                                      <div>
                                          <label className={labelClass}>Structure / Entreprise</label>
                                          <input
                                              type="text"
                                              value={currentCfg.organizationName || ''}
                                              onChange={(e) => updateAiCfg({ organizationName: e.target.value })}
                                              placeholder={inferredOrg.name || 'Ex : Association Exemple'}
                                              className={inputClass}
                                          />
                                      </div>

                                      <div>
                                          <label className={labelClass}>Catégorie</label>
                                          <select
                                              value={currentCfg.organizationType || 'Organization'}
                                              onChange={(e) => updateAiCfg({ organizationType: e.target.value as AiOrganizationType })}
                                              className={inputClass}
                                          >
                                              <option value="PerformingGroup">Compagnie artistique / Spectacle</option>
                                              <option value="Organization">Association / Organisation</option>
                                              <option value="LocalBusiness">Lieu culturel / Établissement</option>
                                          </select>
                                      </div>

                                      <div>
                                          <div className="flex items-center justify-between mb-1">
                                              <label className={labelClass + ' mb-0'}>Activité de la structure</label>
                                              {data.aiOptimization?.activitySummary !== undefined &&
                                                  inferredOrg.suggestedActivitySummary &&
                                                  data.aiOptimization.activitySummary !== inferredOrg.suggestedActivitySummary && (
                                                      <button
                                                          type="button"
                                                          onClick={() => updateAiCfg({ activitySummary: inferredOrg.suggestedActivitySummary })}
                                                          className="text-[10px] font-medium text-primary hover:underline"
                                                      >
                                                          Réinitialiser
                                                      </button>
                                              )}
                                          </div>
                                          <textarea
                                              rows={2}
                                              value={currentCfg.activitySummary || ''}
                                              onChange={(e) => updateAiCfg({ activitySummary: e.target.value })}
                                              placeholder={inferredOrg.suggestedActivitySummary || 'Ex : Association culturelle, création et programmation d\'événements.'}
                                              className={inputClass + ' resize-none'}
                                          />
                                      </div>

                                      <div className="bg-slate-50 rounded-xl p-3 space-y-2 border border-slate-200/70">
                                          <label className="flex items-start justify-between gap-2 cursor-pointer">
                                              <div>
                                                  <span className="text-xs font-semibold text-slate-700 block">Mettre en avant la bannière auprès des IA</span>
                                                  <span className="text-[10px] text-slate-400 leading-snug block mt-0.5">
                                                      À cocher uniquement si vos mails parlent de cette actualité (sinon elle reste décrite de façon neutre).
                                                  </span>
                                              </div>
                                              <input
                                                  type="checkbox"
                                                  checked={aiResolved.includeBannerEventSchema}
                                                  onChange={(e) => updateAiCfg({ includeBannerEventSchema: e.target.checked })}
                                                  className="rounded border-slate-300 text-primary focus:ring-primary mt-0.5 shrink-0"
                                              />
                                          </label>
                                          {aiResolved.includeBannerEventSchema && (
                                              <div className="space-y-1.5 pt-1">
                                                  {aiResolved.activeBannerMatch?.title && (
                                                      <div className="text-[11px] text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/70 flex items-center justify-between gap-2">
                                                          <span className="truncate">
                                                              Prérempli : <strong className="font-semibold text-slate-800">{aiResolved.activeBannerMatch.title}</strong>
                                                          </span>
                                                          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded shrink-0">
                                                              Auto
                                                          </span>
                                                      </div>
                                                  )}
                                                  <input
                                                      type="text"
                                                      value={currentCfg.bannerEventTitle || ''}
                                                      onChange={(e) => updateAiCfg({ bannerEventTitle: e.target.value })}
                                                      placeholder={aiResolved.activeBannerMatch?.title ? 'Personnaliser le titre (optionnel)' : 'Titre de l’actualité / spectacle (optionnel)'}
                                                      className={inputClass + ' bg-white text-xs py-1.5'}
                                                  />
                                              </div>
                                          )}
                                      </div>

                                      {/* Collapsible AI Preview */}
                                      <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                                          <button
                                              type="button"
                                              onClick={() => setShowAiAudit(!showAiAudit)}
                                              className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-left transition-colors"
                                          >
                                              <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                                                  Aperçu lu par l'IA ({auditItems.length})
                                              </span>
                                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-slate-400 transition-transform ${showAiAudit ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
                                          </button>
                                          {showAiAudit && (
                                              <div className="p-3 bg-white space-y-2 border-t border-slate-200/70">
                                                  {auditItems.map((item, idx) => (
                                                      <div key={idx} className="text-[11px] bg-slate-50 rounded-lg p-2 border border-slate-100">
                                                          <div className="flex items-center justify-between gap-2 mb-0.5">
                                                              <span className="font-semibold text-slate-700">{item.label}</span>
                                                              <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">{item.schemaType}</span>
                                                          </div>
                                                          <div className="text-slate-600 break-words">{item.value}</div>
                                                      </div>
                                                  ))}
                                                  <button
                                                      type="button"
                                                      onClick={handleCopyRawHtml}
                                                      className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors"
                                                  >
                                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                                                      {copiedSemanticHtml ? 'HTML copié' : 'Copier le code HTML'}
                                                  </button>
                                              </div>
                                          )}
                                      </div>

                                      {/* Collapsible Simple Tips */}
                                      <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                                          <button
                                              type="button"
                                              onClick={() => setShowAiBestPractices(!showAiBestPractices)}
                                              className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-left transition-colors"
                                          >
                                              <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                                                  Conseils pour vos mails
                                              </span>
                                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-slate-400 transition-transform ${showAiBestPractices ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
                                          </button>
                                          {showAiBestPractices && (
                                              <div className="p-3 bg-white space-y-2 text-[11px] text-slate-600 border-t border-slate-200/70 leading-relaxed">
                                                  <div>
                                                      <span className="font-semibold text-slate-800">1. Aucun texte caché :</span> rien n'est dissimulé dans la signature pour éviter les filtres anti-spam.
                                                  </div>
                                                  <div>
                                                      <span className="font-semibold text-slate-800">2. L'essentiel dès le début :</span> les IA résument surtout l'objet et les 2 premières lignes du mail.
                                                  </div>
                                                  <div>
                                                      <span className="font-semibold text-slate-800">3. Adresse officielle :</span> privilégiez votre adresse professionnelle (<code className="text-slate-700">@exemple.org</code>) pour maximiser la confiance.
                                                  </div>
                                              </div>
                                          )}
                                      </div>
                                  </div>
                                      )}
                                  </div>
                              )}
                          </div>
                      </div>
                  );
              })()}
          </div>
      )}

      {activeTab === 'templates' && (
          <div className={groupClass}>
              {/* ... Same as original ... */}
              <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-slate-800">Modèles</h2>
                  <div className="flex gap-2">
                      <label className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors cursor-pointer" title="Importer modèles">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                          <input type="file" accept=".json" onChange={importTemplates} className="hidden" />
                      </label>
                      <button onClick={exportTemplates} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors" title="Exporter modèles">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      </button>
                      <button onClick={openTemplateModal} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-600 transition-colors" title="Sauvegarder le modèle">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                      </button>
                  </div>
              </div>

              {/* SAVE TEMPLATE MODAL OVERLAY */}
              {showSaveTemplateModal && (
                  <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm p-6 animate-fade-in">
                      <div className="bg-white border border-slate-200 shadow-2xl rounded-2xl p-6 w-full max-w-sm">
                          <h3 className="font-bold text-slate-800 text-lg mb-2">Nouveau Modèle</h3>
                          <p className="text-xs text-slate-500 mb-4">Sauvegardez la disposition actuelle (positions et ordre) pour la réutiliser plus tard.</p>
                          <input 
                              type="text" 
                              autoFocus
                              value={newTemplateName}
                              onChange={(e) => setNewTemplateName(e.target.value)}
                              placeholder="Nom du modèle (ex: Layout Pro)"
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary mb-4"
                              onKeyDown={(e) => e.key === 'Enter' && confirmSaveTemplate()}
                          />
                          <div className="flex gap-2 justify-end">
                              <button onClick={() => setShowSaveTemplateModal(false)} className="px-4 py-2 text-slate-500 text-sm font-medium hover:bg-slate-50 rounded-lg">Annuler</button>
                              <button onClick={confirmSaveTemplate} className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800">Enregistrer</button>
                          </div>
                      </div>
                  </div>
              )}
              
              <div className="grid grid-cols-2 gap-3">
                  {[
                      { id: 'association', label: 'Association' },
                      { id: 'lieu', label: 'Lieu' },
                      { id: 'modern', label: 'Moderne' },
                      { id: 'classic', label: 'Classique' },
                      { id: 'horizontal', label: 'Horizontal' },
                      { id: 'sidebar', label: 'Barre Latérale' },
                      { id: 'compact', label: 'Compact' },
                      { id: 'split', label: 'Séparé' },
                  ].map(tpl => {
                      let btnStyle = "border-slate-200 bg-white text-slate-600 hover:border-slate-300";
                      if (data.templateId === tpl.id) btnStyle = "border-primary bg-primary/5 text-primary ring-1 ring-primary";
                      
                      // Special border overrides
                      if (tpl.id === 'association') btnStyle += " border-[#D4145A]/30 text-[#D4145A]";
                      if (tpl.id === 'lieu') btnStyle += " border-[#509E2F]/30 text-[#509E2F]";

                      return (
                      <button key={tpl.id} onClick={() => changeTemplate(tpl.id)} className={`p-4 rounded-xl border text-sm font-medium transition-all ${btnStyle}`}>{tpl.label}</button>
                  )})}
              </div>
              
              {/* Custom Templates List */}
              {savedTemplates.length > 0 && (
                  <div className="mt-6">
                      <h3 className="text-xs font-bold text-slate-500 uppercase mb-3">Modèles Personnalisés</h3>
                      <div className="grid grid-cols-2 gap-3">
                          {savedTemplates.map(tpl => (
                              <div key={tpl.id} className="group flex items-center justify-between bg-white border border-slate-200 rounded-xl p-3 hover:border-primary transition-all">
                                  <button 
                                    onClick={() => loadTemplate(tpl)} 
                                    className="flex-1 text-left text-sm font-medium text-slate-600 hover:text-primary truncate mr-2"
                                    title={`Charger le modèle ${tpl.name}`}
                                  >
                                      {tpl.name}
                                  </button>
                                  
                                  <div className="flex items-center gap-1">
                                      {/* Export Single */}
                                      <button 
                                        onClick={(e) => exportSingleTemplate(tpl, e)}
                                        className="p-1.5 text-slate-400 hover:text-primary hover:bg-slate-50 rounded-lg transition-colors"
                                        title="Télécharger (Partager)"
                                      >
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                                      </button>
                                      {/* Delete */}
                                      <button 
                                        onClick={(e) => deleteTemplate(tpl.id, e)}
                                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Supprimer"
                                      >
                                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                      </button>
                                  </div>
                              </div>
                          ))}
                      </div>
                  </div>
              )}

              <div className="mt-8 pt-8 border-t border-slate-200">
                  <InteractiveButton onClick={createCustomModel} className={addBtnClass}>
                       <div className="w-10 h-10 rounded-full flex items-center justify-center font-light text-2xl transition-colors bg-slate-200 text-slate-400 group-hover:bg-slate-300">+</div>
                       <div><div className="font-bold text-slate-800">Créer un modèle Custom</div><div className="text-xs text-slate-500">Déplacez les éléments librement</div></div>
                  </InteractiveButton>
              </div>
              
              <div className="pt-8 border-t border-slate-200 mt-8">
                <InteractiveButton 
                    onClick={openSystemFolder}
                    className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition-colors"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                    Ouvrir le dossier de stockage système
                </InteractiveButton>
                <p className="text-[10px] text-slate-400 mt-2 text-center leading-relaxed">
                    Les modèles sont stockés en base de données. Utilisez "Exporter" pour partager des fichiers .json.
                </p>
            </div>
          </div>
      )}
      </div>
    </motion.div>
  );
};
