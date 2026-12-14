import React, { useState } from 'react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const [showAbout, setShowAbout] = useState(false);

  const tabs = [
    { id: 'details', label: 'Infos', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
    )},
    { id: 'images', label: 'Médias', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
    )},
    { id: 'social', label: 'Réseaux', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
    )},
    { id: 'logos', label: 'Logos', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
    )},
    { id: 'design', label: 'Style', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
    )},
    { id: 'templates', label: 'Modèles', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/></svg>
    )},
    { id: 'saved', label: 'Sauvegardés', icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
    )},
  ];

  return (
    <>
      <div className="bg-white/60 backdrop-blur-xl border-t lg:border-t-0 lg:border-r border-slate-200/50 flex flex-row lg:flex-col items-center py-2 lg:py-6 lg:pt-24 shadow-sm z-20 w-full lg:w-24 overflow-x-auto lg:overflow-visible relative">
        <div className="flex flex-row lg:flex-col gap-2 lg:gap-6 w-full px-2 justify-evenly lg:justify-start flex-1 relative z-10">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-tour={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`group flex flex-col items-center justify-center gap-1 lg:gap-2 p-2 lg:p-3 rounded-xl transition-all duration-300 active:scale-95 active:bg-slate-100 min-w-[60px] lg:min-w-0 ${
                activeTab === tab.id
                  ? 'bg-primary/10 text-primary scale-105'
                  : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
              }`}
            >
              <div className="group-hover:animate-wiggle">
                  {tab.icon}
              </div>
              <span className="text-[10px] font-medium whitespace-nowrap">{tab.label}</span>
            </button>
          ))}
        </div>
        <button 
          onClick={() => setShowAbout(true)}
          className="hidden lg:flex flex-col items-center justify-end pb-4 text-slate-300 hover:text-primary transition-colors text-[10px] font-mono cursor-pointer outline-none"
        >
          v{__APP_VERSION__}
        </button>
      </div>

      {showAbout && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" onClick={() => setShowAbout(false)}>
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-fade-in"></div>
          
          <div 
            className="relative bg-white/80 backdrop-blur-2xl border border-white/50 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] rounded-3xl p-8 max-w-sm w-full overflow-hidden transform transition-all animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/20 rounded-full blur-3xl"></div>
            <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl"></div>

            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-24 h-24 bg-white rounded-3xl shadow-xl flex items-center justify-center mb-6 transform hover:scale-105 transition-transform duration-300 p-3 border border-slate-100 relative group">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-purple-500/10 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <img src="./icon.png" alt="Loyus Signature Logo" className="w-full h-full object-contain drop-shadow-md relative z-10" />
              </div>

              <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-600 mb-1">
                Loyus Signature
              </h2>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold font-mono mb-6 border border-primary/20">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                </span>
                Version {__APP_VERSION__}
              </div>

              <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                L'outil ultime pour créer et gérer vos signatures d'e-mail professionnelles avec style et efficacité.
              </p>

              <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent mb-6"></div>

              <div className="text-xs text-slate-400 font-medium">
                Développé avec ❤️ par <br/>
                <span className="text-slate-700 font-bold text-sm mt-1 block">Loyus Creations</span>
              </div>
            </div>

            <button
              onClick={() => setShowAbout(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors outline-none"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
};