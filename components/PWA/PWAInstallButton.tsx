import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall, useOnlineStatus } from './usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isMacSafari, isElectron, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isElectron) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        title="Installer l'application"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span className="hidden sm:inline">Installer</span>
      </button>

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-slate-900">
                {isMacSafari
                  ? 'Installer sur Mac (Safari)'
                  : isIOS
                    ? 'Installer sur iPhone / iPad'
                    : 'Installer Loyus Signature'}
              </h3>

              {isMacSafari ? (
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  1. Cliquez sur <strong>Fichier</strong> dans la barre de menu Safari en haut de l'écran.<br />
                  2. Cliquez sur <strong>Ajouter au Dock</strong>.
                </p>
              ) : isIOS ? (
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  1. Touchez le bouton <strong>Partager</strong> dans Safari.<br />
                  2. Touchez <strong>Sur l'écran d'accueil</strong>.
                </p>
              ) : (
                <div className="mt-2.5 text-sm text-slate-600 leading-relaxed space-y-2">
                  {isInIframe && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2">
                      L’installation directe est bloquée dans un aperçu intégré. Ouvrez l’application dans un onglet Chrome dédié.
                    </p>
                  )}
                  <p>
                    1. Dans <strong>Chrome</strong> ou <strong>Edge</strong>, cliquez sur l’icône d’installation à droite de la barre d’adresse.<br />
                    2. Ou ouvrez le menu <strong>⋮ → Caster, enregistrer et partager → Installer la page en tant qu’application</strong>.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      Mode hors-ligne
    </div>
  );
};
