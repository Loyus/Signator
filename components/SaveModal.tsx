import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Plus,
  X,
} from 'lucide-react';
import { SavedSignature } from '../types';
import {
  InstallGuideAnimation,
  InstallPlatform,
  PLATFORM_GUIDES,
  PlatformLogo,
} from './InstallGuideAnimation';

interface SaveModalProps {
  onSave: (name: string, category: string) => void;
  onClose: () => void;
  onCopy: () => void;
  onExport: (name: string) => void;
  onExportPng: (name: string) => void;
  initialName?: string;
}

const PLATFORMS: InstallPlatform[] = ['gmail', 'mac', 'windows', 'iphone', 'android'];

function computeAutoNumberedName(baseName: string, savedSignatures: SavedSignature[]): string {
  const trimmed = (baseName || 'Ma Signature').trim();
  const normalized = new Set(
    savedSignatures.map((sig) => (sig.name || '').trim().toLowerCase())
  );

  if (!normalized.has(trimmed.toLowerCase())) {
    return trimmed;
  }

  let counter = 2;
  while (normalized.has(`${trimmed} #${counter}`.toLowerCase())) {
    counter += 1;
  }
  return `${trimmed} #${counter}`;
}

export const SaveModal: React.FC<SaveModalProps> = ({
  onSave,
  onClose,
  onCopy,
  onExport,
  onExportPng,
  initialName = 'Ma Signature',
}) => {
  const [activeTab, setActiveTab] = useState<InstallPlatform>('gmail');
  const [activeStep, setActiveStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [category, setCategory] = useState('');
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [existingCategories, setExistingCategories] = useState<string[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryDraft, setNewCategoryDraft] = useState('');
  const [copiedFeedback, setCopiedFeedback] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const newCategoryInputRef = useRef<HTMLInputElement>(null);
  const copyBtnRef = useRef<HTMLButtonElement>(null);
  const copyPulseTimerRef = useRef<number | null>(null);

  const triggerCopyButtonVibration = useCallback(() => {
    const btn = copyBtnRef.current;
    if (!btn) return;
    btn.classList.remove('copy-btn-buzz');
    // Force layout reflow so repeated tutorial pulses always replay cleanly
    void btn.offsetWidth;
    btn.classList.add('copy-btn-buzz');

    if (copyPulseTimerRef.current) {
      window.clearTimeout(copyPulseTimerRef.current);
    }
    copyPulseTimerRef.current = window.setTimeout(() => {
      btn.classList.remove('copy-btn-buzz');
    }, 660);
  }, []);

  useEffect(() => {
    return () => {
      if (copyPulseTimerRef.current) {
        window.clearTimeout(copyPulseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let signatures: SavedSignature[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('loyus_my_signatures') || '[]');
      if (Array.isArray(parsed)) {
        signatures = parsed;
      }
    } catch {
      signatures = [];
    }

    const counts: Record<string, number> = {};
    signatures.forEach((sig) => {
      const cat = (sig.category || '').trim();
      if (cat) {
        counts[cat] = (counts[cat] || 0) + 1;
      }
    });

    setCategoryCounts(counts);
    setExistingCategories(Object.keys(counts).sort((a, b) => a.localeCompare(b, 'fr')));
    setName(computeAutoNumberedName(initialName, signatures));
  }, [initialName]);

  useEffect(() => {
    setActiveStep(0);
  }, [activeTab]);

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setIsCreatingCategory(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
        setIsCreatingCategory(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  useEffect(() => {
    if (isCreatingCategory) {
      newCategoryInputRef.current?.focus();
    }
  }, [isCreatingCategory]);

  const handleConfirmNewCategory = () => {
    const trimmed = newCategoryDraft.trim();
    if (!trimmed) return;

    const match = existingCategories.find(
      (cat) => cat.toLowerCase() === trimmed.toLowerCase()
    );
    const chosen = match || trimmed;

    if (!match) {
      setExistingCategories((prev) =>
        [...prev, chosen].sort((a, b) => a.localeCompare(b, 'fr'))
      );
    }

    setCategory(chosen);
    setNewCategoryDraft('');
    setIsCreatingCategory(false);
    setIsDropdownOpen(false);
  };

  const handleCopyClick = () => {
    onCopy();
    setCopiedFeedback(true);
    window.setTimeout(() => setCopiedFeedback(false), 2000);
  };

  const currentGuide = PLATFORM_GUIDES[activeTab];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 backdrop-blur-sm p-3 sm:p-5 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 flex justify-between items-center shrink-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Sauvegarder &amp; Installer
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500 hover:text-slate-800 cursor-pointer"
            aria-label="Fermer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Tier 1: Identity & Export Hierarchy */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Signature Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nom de la signature
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Prénom Nom"
                  className="w-full h-10 px-3.5 text-sm font-semibold text-slate-900 bg-slate-50/80 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none transition-all"
                />
              </div>

              {/* Custom Category Dropdown */}
              <div ref={dropdownRef} className="relative">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Catégorie
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen((open) => !open);
                    setIsCreatingCategory(false);
                  }}
                  aria-expanded={isDropdownOpen}
                  aria-haspopup="listbox"
                  className={`w-full h-10 px-3.5 flex items-center justify-between gap-2 rounded-xl border text-sm transition-all cursor-pointer ${
                    isDropdownOpen
                      ? 'bg-white border-blue-600 ring-2 ring-blue-600/15'
                      : 'bg-slate-50/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Folder
                      size={15}
                      className={category ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'}
                    />
                    <span
                      className={`truncate ${
                        category ? 'font-semibold text-slate-900' : 'text-slate-400 font-medium'
                      }`}
                    >
                      {category || 'Choisir une catégorie…'}
                    </span>
                  </span>
                  <ChevronDown
                    size={15}
                    className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180 text-blue-600' : ''
                    }`}
                  />
                </button>

                {isDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 overflow-hidden"
                  >
                    <div className="max-h-48 overflow-y-auto py-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCategory('');
                          setIsDropdownOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                          category === ''
                            ? 'bg-blue-50/70 text-blue-700 font-semibold'
                            : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <span>Sans catégorie</span>
                        {category === '' && <Check size={14} className="text-blue-600 shrink-0" />}
                      </button>

                      {existingCategories.length > 0 && (
                        <div className="my-1 border-t border-slate-100" />
                      )}

                      {existingCategories.map((cat) => {
                        const isSelected = category === cat;
                        const count = categoryCounts[cat] || 0;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setCategory(cat);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50 text-blue-700 font-semibold'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Folder
                                size={14}
                                className={isSelected ? 'text-blue-600 shrink-0' : 'text-slate-400 shrink-0'}
                              />
                              <span className="truncate">{cat}</span>
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              {count > 0 && (
                                <span className="text-[11px] text-slate-400 tabular-nums">
                                  {count}
                                </span>
                              )}
                              {isSelected && <Check size={14} className="text-blue-600" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-slate-100 bg-slate-50/80 p-2">
                      {!isCreatingCategory ? (
                        <button
                          type="button"
                          onClick={() => setIsCreatingCategory(true)}
                          className="w-full px-2.5 py-2 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50 flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <FolderPlus size={14} className="shrink-0" />
                          <span>Créer une catégorie</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            ref={newCategoryInputRef}
                            type="text"
                            value={newCategoryDraft}
                            onChange={(e) => setNewCategoryDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleConfirmNewCategory();
                              } else if (e.key === 'Escape') {
                                e.stopPropagation();
                                setIsCreatingCategory(false);
                                setNewCategoryDraft('');
                              }
                            }}
                            placeholder="Nom de la catégorie…"
                            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                          <button
                            type="button"
                            onClick={handleConfirmNewCategory}
                            disabled={!newCategoryDraft.trim()}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Plus size={13} />
                            <span>Créer</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Clear Action Hierarchy: Primary Copy HTML + Secondary File Exports */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                ref={copyBtnRef}
                type="button"
                onClick={handleCopyClick}
                className={`relative overflow-hidden flex-1 min-w-[200px] h-11 px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm active:scale-[0.98] ${
                  copiedFeedback
                    ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                    : 'bg-[#007AFF] hover:bg-[#0066D6] text-white shadow-[#007AFF]/20'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="copy-btn-sheen pointer-events-none absolute inset-y-0 left-0 w-24 opacity-0"
                  style={{
                    background:
                      'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%)',
                  }}
                />
                <span className="relative z-10 flex items-center gap-2">
                  {copiedFeedback ? <Check size={16} strokeWidth={2.5} /> : <Copy size={16} />}
                  <span>{copiedFeedback ? 'HTML copié !' : 'Copier HTML'}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => onExport(name || 'Ma Signature')}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download size={15} className="text-slate-500" />
                <span>JSON</span>
              </button>

              <button
                type="button"
                onClick={() => onExportPng(name || 'Ma Signature')}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImageIcon size={15} className="text-slate-500" />
                <span>PNG</span>
              </button>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-slate-200/80" />

          {/* Tier 2: Platform Selector + Side-by-Side Animated Guide */}
          <div className="space-y-4">
            {/* Segmented Platform Switcher with Authentic Icons */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 overflow-x-auto">
              {PLATFORMS.map((tab) => {
                const cfg = PLATFORM_GUIDES[tab];
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 min-w-fit px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <PlatformLogo platform={tab} size={15} />
                    <span>{cfg.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* 2-Column Split: Dominant Visual Mockup (Left) + Crisp Steps (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.28fr_1fr] gap-4 items-stretch">
              <InstallGuideAnimation
                platform={activeTab}
                activeStep={activeStep}
                onStepChange={setActiveStep}
                previewName={name}
                onCopyButtonPulse={triggerCopyButtonVibration}
              />

              <div className="flex flex-col justify-between gap-2">
                <div className="space-y-1.5">
                  {currentGuide.steps.map((step, i) => {
                    const isSelected = i === activeStep;
                    return (
                      <button
                        key={step.title}
                        type="button"
                        onClick={() => setActiveStep(i)}
                        className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/75 border-blue-200/90'
                            : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/70'
                        }`}
                      >
                        <span
                          className={`shrink-0 w-5 h-5 mt-0.5 rounded-full flex items-center justify-center text-[11px] font-bold tabular-nums transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-200/90 text-slate-600'
                          }`}
                        >
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-bold leading-snug ${
                              isSelected ? 'text-blue-950' : 'text-slate-800'
                            }`}
                          >
                            {step.title}
                          </div>
                          <p className="text-[11.5px] text-slate-600 leading-snug mt-0.5">
                            {step.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {currentGuide.note && (
                  <p className="text-[11px] text-slate-500 px-3 pt-1 leading-snug">
                    {currentGuide.note}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200/80 flex justify-end gap-2.5 bg-slate-50/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-slate-600 text-sm font-medium hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => onSave(name.trim() || 'Ma Signature', category.trim())}
            className="px-5 py-2 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            Enregistrer &amp; Terminer
          </button>
        </div>
      </div>
    </div>
  );
};
