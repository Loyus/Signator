
import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { Compass, Download, Save } from 'lucide-react';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Sidebar } from './components/Editor/Sidebar';
import { FormPanel } from './components/Editor/FormPanel';
import { PreviewArea } from './components/Editor/PreviewArea';
import { SaveModal } from './components/SaveModal';
import { OnboardingTour } from './components/Onboarding/OnboardingTour';
import { SignatureData, INITIAL_DATA, SavedSignature } from './types';
import { ensureBackLogoDefaultScale } from './components/Editor/versoLogoLayout';
import { cloneSignatureData, normalizeLoadedSignatureData } from './utils/signatureNormalizer';
import { detectIsFirstTimeUser, markOnboardingCompleted } from './utils/onboardingStorage';
import { OfflineIndicator } from './components/PWA/PWAInstallButton';

// Declare html2canvas globally
declare global {
  interface Window {
    html2canvas: any;
  }
}

const ExportPdfButton = ({ onClick }: { onClick: () => void }) => {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const [hovered, setHovered] = useState(false);

  const glareBg = useTransform(
    [mouseX, mouseY],
    ([x, y]) =>
      `radial-gradient(circle 72px at ${x}px ${y}px, rgba(255,255,255,0.28), rgba(255,255,255,0.08) 52%, rgba(255,255,255,0) 100%)`
  );

  return (
    <motion.button
      type="button"
      data-tour="export-pdf-button"
      onClick={onClick}
      initial={{ opacity: 0, y: -4, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -0.5 }}
      whileTap={{ scale: 0.97 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        mouseX.set(e.clientX - rect.left);
        mouseY.set(e.clientY - rect.top);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative overflow-hidden px-3.5 sm:px-4 py-2 bg-[#007AFF] hover:bg-[#0066D6] text-white border border-[#0066D6]/60 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
      style={{
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 12px -3px rgba(0,122,255,0.34)',
      }}
    >
      {/* Subtle chamfered top-edge metallic bevel highlight */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[1.5px] w-16"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.85) 50%, rgba(255,255,255,0) 100%)',
        }}
        initial={{ x: -80, opacity: 0 }}
        animate={{ x: [-80, 190], opacity: [0, 1, 1, 0] }}
        transition={{
          repeat: Infinity,
          repeatDelay: 3.4,
          duration: 1.15,
          ease: [0.25, 0.1, 0.25, 1],
        }}
      />
      {/* Soft, feathered optical glass reflection */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-y-2 left-0 w-24 blur-[1.5px]"
        style={{
          background:
            'linear-gradient(112deg, rgba(255,255,255,0) 12%, rgba(255,255,255,0.16) 38%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.12) 64%, rgba(255,255,255,0) 88%)',
        }}
        initial={{ x: -110 }}
        animate={{ x: [-110, 210] }}
        transition={{
          repeat: Infinity,
          repeatDelay: 3.4,
          duration: 1.15,
          ease: [0.25, 0.1, 0.25, 1],
        }}
      />
      {/* Gentle cursor-tracking specular glow on hover */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{ background: glareBg, opacity: hovered ? 1 : 0 }}
      />
      <Download size={15} className="relative z-10 shrink-0" strokeWidth={2.2} />
      <span className="relative z-10">Exporter PDF</span>
    </motion.button>
  );
};

// --- Monogram Component ---
const Monogram = ({ onClick }: { onClick?: () => void }) => {
  const [trigger, setTrigger] = useState(0);

  const triggerAnimation = () => {
    setTrigger(prev => prev + 1);
  };

  return (
    <div 
      className="relative group cursor-pointer" 
      onMouseEnter={triggerAnimation}
      onClick={onClick}
    >
      {/* Particles */}
      {[...Array(12)].map((_, i) => {
         const angle = (i / 12) * 360 * (Math.PI / 180);
         const dist = 35; // Explosion radius
         const tx = Math.cos(angle) * dist;
         const ty = Math.sin(angle) * dist;
         return (
           <div 
             key={i + trigger * 20} // Reset key to force re-render/replay animation
             className={`absolute left-1/2 top-1/2 w-1.5 h-1.5 bg-slate-900 rounded-full pointer-events-none opacity-0 ${trigger > 0 ? 'animate-particle' : ''}`}
             style={{
               '--tx': `${tx}px`,
               '--ty': `${ty}px`,
             } as React.CSSProperties}
           />
         );
      })}

      {/* The Box & Icon */}
      <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white group-hover:animate-wiggle transition-transform shadow-lg shadow-slate-900/20 relative z-10 overflow-hidden">
         {/* Scale Wrapper: Handles the grow effect independently of shake */}
         <div className="transition-transform duration-300 group-hover:scale-125 flex items-center justify-center">
             {/* Icon: Handles the shake vibration independently of rotate */}
             <svg className="w-7 h-7 fill-white group-hover:animate-shake" viewBox="0 0 76.62 76.62" xmlns="http://www.w3.org/2000/svg">
                <path d="M26.48,76.73v-9.5c-5.64-2.84-10.71-7.66-13.45-13.38H0v-7.51h10.06c-2.07-8.25-.69-17.67,3.6-24.98,4.41-7.53,11.46-13.65,20.34-14.97v39.95h37.68c.59,0-.14,2.34-.25,2.72-.44,1.51-1.24,3.15-2,4.53-6.97,12.86-21.01,19.26-35.44,16.48v6.67h-7.52ZM26.48,46.33v-28.48c-7.4,5.49-11.07,13.59-10.49,22.85.11,1.79.46,4.04,1.29,5.63h9.2ZM26.48,53.85h-5.54c1.56,2.12,3.42,3.98,5.54,5.54v-5.54ZM59.71,53.85h-25.72v8.6c0,.51,4.38,1.06,5.04,1.1,8.09.48,15.93-3.24,20.68-9.7Z"/>
             </svg>
         </div>
      </div>
    </div>
  );
};

function App() {
  const [hasStarted, setHasStarted] = useState(false);
  const [isFirstTimeUser, setIsFirstTimeUser] = useState<boolean>(() => detectIsFirstTimeUser());
  const [showOnboarding, setShowOnboarding] = useState(false);
  const onboardingTimerRef = useRef<number | null>(null);
  const [activeTab, setActiveTab] = useState('details');
  const [data, setData] = useState<SignatureData>(() => cloneSignatureData(INITIAL_DATA));
  const [notification, setNotification] = useState<string | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showExportCardModal, setShowExportCardModal] = useState(false);
  const [previewMode, setPreviewMode] = useState<'signature' | 'businessCard'>('signature');
  const [editorFocusRequest, setEditorFocusRequest] = useState<{ tab: string; targetId: string; nonce: number } | null>(null);

  const handleNavigateToEditor = (target: { tab: string; targetId: string }) => {
    setActiveTab(target.tab);
    setEditorFocusRequest({ ...target, nonce: Date.now() });
  };

  // Load last edited signature from LS on mount
  useEffect(() => {
     const lastSig = localStorage.getItem('loyus_last_signature');
     if (lastSig) {
         try {
             const parsed = JSON.parse(lastSig);
             setData(ensureBackLogoDefaultScale(normalizeLoadedSignatureData(parsed)));
         } catch(e) {}
     }

     return () => {
         if (onboardingTimerRef.current !== null) {
             window.clearTimeout(onboardingTimerRef.current);
         }
     };
  }, []);

  // Save current state to "last edited" with a short debounce so typing/dragging stays 60fps
  const latestDataRef = useRef<SignatureData>(data);
  latestDataRef.current = data;

  useEffect(() => {
    if (!hasStarted) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('loyus_last_signature', JSON.stringify(latestDataRef.current));
      } catch {
        // Ignore storage quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [data, hasStarted]);

  useEffect(() => {
    if (!hasStarted) return;
    const flushSave = () => {
      try {
        localStorage.setItem('loyus_last_signature', JSON.stringify(latestDataRef.current));
      } catch {
        // Ignore storage quota errors
      }
    };
    window.addEventListener('beforeunload', flushSave);
    return () => {
      window.removeEventListener('beforeunload', flushSave);
      flushSave();
    };
  }, [hasStarted]);

  const handleStart = () => {
    const shouldLaunchOnboarding = isFirstTimeUser;
    if (onboardingTimerRef.current !== null) {
      window.clearTimeout(onboardingTimerRef.current);
    }
    // Artificial delay for effect
    setTimeout(() => {
      setHasStarted(true);
      if (shouldLaunchOnboarding) {
        onboardingTimerRef.current = window.setTimeout(() => {
          setShowOnboarding(true);
          markOnboardingCompleted();
          setIsFirstTimeUser(false);
        }, 780);
      }
    }, 100);
  };

  const handleReset = () => {
      setHasStarted(false);
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  };

  const copyToClipboard = () => {
    const previewElement = document.getElementById('signature-preview-container');
    if (previewElement) {
        // Clone to remove draggable attributes before copying if in custom mode
        const clone = previewElement.cloneNode(true) as HTMLElement;
        
        // --- CLEANUP FOR EMAIL COMPATIBILITY ---
        
        // 1. Remove Editor-Specific Attributes & Classes
        const draggables = clone.querySelectorAll('[draggable]');
        draggables.forEach(d => {
            d.removeAttribute('draggable');
            d.classList.remove('cursor-move', 'hover:ring-2', 'ring-primary', 'ring-dashed');
        });

        // 2. Remove Container Styles (Shadow, Scale, Background, Editor Card Layout)
        // We only want the pure signature content inside, never the editor card or page background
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

        const cleanHtml = clone.outerHTML;
        const plainText = (previewElement.innerText || clone.textContent || '').trim();

        // --- COPY EXECUTION ---

        // Check for Electron Environment
        // @ts-ignore
        if (window.require) {
            try {
                // @ts-ignore
                const { clipboard } = window.require('electron');
                
                // Writing pure HTML ensures styles are preserved in Outlook/Gmail
                clipboard.write({
                    text: plainText,
                    html: cleanHtml
                });
                
                showNotification("Signature copiée (App) !");
            } catch (error) {
                console.error("Erreur copie Electron:", error);
                showNotification("Erreur lors de la copie.");
            }
        } else {
            // Web / Browser: write pure HTML directly so Chrome/Safari NEVER bake body's #F5F5F7 gray background into copied styles
            const fallbackCopyWithEvent = (): boolean => {
                let copied = false;
                const onCopy = (e: ClipboardEvent) => {
                    if (!e.clipboardData) return;
                    e.preventDefault();
                    e.clipboardData.setData('text/html', cleanHtml);
                    e.clipboardData.setData('text/plain', plainText);
                    copied = true;
                };
                document.addEventListener('copy', onCopy);
                try {
                    document.execCommand('copy');
                } finally {
                    document.removeEventListener('copy', onCopy);
                }
                return copied;
            };

            if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
                navigator.clipboard
                    .write([
                        new ClipboardItem({
                            'text/html': new Blob([cleanHtml], { type: 'text/html' }),
                            'text/plain': new Blob([plainText], { type: 'text/plain' }),
                        }),
                    ])
                    .then(() => {
                        showNotification("Signature copiée en HTML !");
                    })
                    .catch(() => {
                        if (fallbackCopyWithEvent()) {
                            showNotification("Signature copiée en HTML !");
                        } else {
                            showNotification("Erreur navigateur.");
                        }
                    });
            } else if (fallbackCopyWithEvent()) {
                showNotification("Signature copiée en HTML !");
            } else {
                showNotification("Erreur navigateur.");
            }
        }
    }
  };

  const exportJSON = (customName?: string) => {
    const fileName = customName 
      ? `signature_${customName.replace(/\s+/g, '_').toLowerCase()}.json` 
      : "ma_signature_loyus.json";

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", fileName);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    showNotification("Configuration exportée.");
  };

  const exportPNG = async (customName?: string) => {
      const fileName = customName 
      ? `signature_${customName.replace(/\s+/g, '_').toLowerCase()}.png` 
      : "ma_signature_loyus.png";

      const element = document.getElementById('signature-preview-container');
      if (element && window.html2canvas) {
          try {
              // Note: useCORS is required for external images, but might still fail if headers aren't set on server
              const canvas = await window.html2canvas(element, { 
                  backgroundColor: null,
                  useCORS: true,
                  scale: 2 // Higher resolution
              });
              const link = document.createElement('a');
              link.download = fileName;
              link.href = canvas.toDataURL();
              link.click();
              showNotification("Image PNG exportée !");
          } catch (e) {
              console.error(e);
              showNotification("Erreur lors de l'export PNG (Sécurité Navigateur).");
          }
      } else {
           showNotification("Erreur: Librairie d'export manquante.");
      }
  };

  const handleSaveSignature = (name: string, category: string) => {
      const newSignature: SavedSignature = {
          id: Math.random().toString(36).substr(2, 9),
          name: name,
          category: category,
          date: Date.now(),
          data: cloneSignatureData(data)
      };

      const existingSignatures = JSON.parse(localStorage.getItem('loyus_my_signatures') || '[]');
      const updatedSignatures = [newSignature, ...existingSignatures];
      localStorage.setItem('loyus_my_signatures', JSON.stringify(updatedSignatures));
      
      setShowSaveModal(false);
      showNotification(category ? `Sauvegardé dans ${category}` : "Signature sauvegardée");
      // Switch tab to show the saved list
      setActiveTab('saved');
  };

  const importJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (event.target.files && event.target.files[0]) {
      fileReader.readAsText(event.target.files[0], "UTF-8");
      fileReader.onload = e => {
        try {
            if (e.target?.result) {
                const parsedData = JSON.parse(e.target.result as string);
                // Merge with initial and normalize without ever auto-enabling or overwriting saved media
                setData(ensureBackLogoDefaultScale(normalizeLoadedSignatureData(parsedData)));
                showNotification("Signature importée avec succès !");
            }
        } catch (error) {
            showNotification("Erreur lors de l'import du fichier.");
        }
      };
    }
  };

  return (
    <div className="h-screen w-screen bg-[#F5F5F7] font-sans overflow-hidden flex flex-col relative">
      {/* Background Blobs for Glassmorphism (static for zero continuous GPU backdrop-blur repaints) */}
      <div aria-hidden="true" className="pointer-events-none absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/20 blur-[90px]" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-400/20 blur-[90px]" />
      <div aria-hidden="true" className="pointer-events-none absolute top-[40%] left-[30%] w-[30%] h-[30%] rounded-full bg-purple-400/10 blur-[75px]" />

      {/* Welcome Screen Overlay */}
      <div className={`fixed inset-0 z-50 transition-transform duration-1000 cubic-bezier(0.77, 0, 0.175, 1) ${hasStarted ? '-translate-y-full' : 'translate-y-0'}`}>
        <WelcomeScreen onStart={handleStart} visible={!hasStarted} isFirstTime={isFirstTimeUser} />
      </div>

      {/* Main Header */}
      <header className={`fixed top-0 left-0 w-full h-20 bg-white/60 backdrop-blur-xl border-b border-slate-200/50 z-30 flex items-center justify-between px-6 transition-all duration-1000 ${!hasStarted ? 'opacity-0 -translate-y-4' : 'opacity-100 translate-y-0'}`}>
        <div className="flex items-center gap-4">
          <Monogram onClick={handleReset} />
          <a href="https://www.linkedin.com/in/louis-claudepierre/" target="_blank" rel="noopener noreferrer" className="font-neighbor font-black text-3xl text-slate-900 tracking-tight hidden sm:block hover:text-primary transition-colors">
            Loyus Signature
          </a>
        </div>

        {/* Mode Toggle */}
        <div data-tour="mode-toggle" className="hidden md:flex absolute left-1/2 -translate-x-1/2 bg-slate-100 rounded-xl p-1 border border-slate-200 shadow-sm">
            <button 
                type="button"
                data-tour="mode-toggle-signature"
                onClick={() => setPreviewMode('signature')}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${previewMode === 'signature' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
            >
                {previewMode === 'signature' && (
                  <motion.span
                    layoutId="desktop-mode-toggle-slider"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-sm"
                  />
                )}
                <span className="relative z-10">Signature Mail</span>
            </button>
            <button 
                type="button"
                data-tour="mode-toggle-business-card"
                onClick={() => setPreviewMode('businessCard')}
                className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 cursor-pointer ${previewMode === 'businessCard' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
            >
                {previewMode === 'businessCard' && (
                  <motion.span
                    layoutId="desktop-mode-toggle-slider"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                  Carte de Visite
                </span>
            </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
            {/* Mobile Mode Toggle (shows only on small screens) */}
            <div className="flex md:hidden bg-slate-100 rounded-xl p-1 mr-2 border border-slate-200">
                <button 
                    type="button"
                    data-tour="mode-toggle-signature"
                    onClick={() => setPreviewMode('signature')}
                    className={`relative px-2 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${previewMode === 'signature' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
                    title="Signature Mail"
                >
                    {previewMode === 'signature' && (
                      <motion.span
                        layoutId="mobile-mode-toggle-slider"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-lg shadow-sm"
                      />
                    )}
                    <svg className="relative z-10" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                </button>
                <button 
                    type="button"
                    data-tour="mode-toggle-business-card"
                    onClick={() => setPreviewMode('businessCard')}
                    className={`relative px-2 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${previewMode === 'businessCard' ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'}`}
                    title="Carte de Visite"
                >
                    {previewMode === 'businessCard' && (
                      <motion.span
                        layoutId="mobile-mode-toggle-slider"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-lg shadow-sm"
                      />
                    )}
                    <svg className="relative z-10" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                </button>
            </div>

            <button
                type="button"
                onClick={() => setShowOnboarding(true)}
                className="px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Revoir la présentation guidée"
            >
                <Compass size={15} className="shrink-0" />
                <span className="hidden sm:inline">Guide</span>
            </button>
            <label className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors hidden sm:block whitespace-nowrap shrink-0">
                Importer
                <input type="file" accept=".json" onChange={importJSON} className="hidden" />
            </label>
            {previewMode === 'businessCard' && (
              <ExportPdfButton onClick={() => setShowExportCardModal(true)} />
            )}
            <button 
                data-tour="save-button"
                onClick={() => setShowSaveModal(true)}
                className="px-4 py-2 bg-slate-900 text-white text-xs sm:text-sm font-medium rounded-lg hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
                <Save size={15} className="shrink-0" strokeWidth={2} />
                Sauvegarder
            </button>
        </div>
      </header>

      {/* Main Workspace - Vertical on mobile, Horizontal on desktop */}
      <main className={`flex-1 flex flex-col lg:flex-row pt-20 transition-opacity duration-1000 delay-500 h-full ${!hasStarted ? 'opacity-0' : 'opacity-100'}`}>
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
        <FormPanel 
            activeTab={activeTab} 
            data={data} 
            onChange={setData} 
            previewMode={previewMode}
            focusRequest={editorFocusRequest}
        />
        <PreviewArea 
            data={data} 
            onChange={setData} 
            previewMode={previewMode}
            setPreviewMode={setPreviewMode}
            showExportCardModal={showExportCardModal}
            setShowExportCardModal={setShowExportCardModal}
            onNavigateToEditor={handleNavigateToEditor}
        />
      </main>

      {/* Save Modal */}
      {showSaveModal && (
          <SaveModal 
            onSave={handleSaveSignature}
            onClose={() => setShowSaveModal(false)}
            onCopy={copyToClipboard}
            onExport={exportJSON}
            onExportPng={exportPNG}
            initialName={
              data.blocks.find((b) => b.id === 'b1' || b.label === 'Nom Complet')?.value?.trim() ||
              'Ma Signature'
            }
          />
      )}

      {/* Guided Onboarding Tour */}
      <OnboardingTour
        isOpen={showOnboarding}
        onClose={() => {
          markOnboardingCompleted();
          setIsFirstTimeUser(false);
          setShowOnboarding(false);
        }}
        setActiveTab={setActiveTab}
        setPreviewMode={setPreviewMode}
      />

      {/* Notification Toast */}
      <div className={`fixed bottom-8 right-8 bg-slate-800/90 backdrop-blur text-white px-6 py-3 rounded-xl shadow-2xl transform transition-all duration-300 z-50 ${notification ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0'}`}>
        <div className="flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
            {notification}
        </div>
      </div>

      <OfflineIndicator />

    </div>
  );
}

export default App;
