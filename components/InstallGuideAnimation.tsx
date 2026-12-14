import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  HelpCircle,
  Mail,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Settings,
  X,
} from 'lucide-react';

export type InstallPlatform = 'gmail' | 'mac' | 'windows' | 'iphone' | 'android';

export interface InstallGuideStep {
  title: string;
  description: string;
}

export interface PlatformGuideConfig {
  id: InstallPlatform;
  label: string;
  shortLabel: string;
  steps: InstallGuideStep[];
  note?: string;
}

export const PLATFORM_GUIDES: Record<InstallPlatform, PlatformGuideConfig> = {
  gmail: {
    id: 'gmail',
    label: 'Gmail Web',
    shortLabel: 'Gmail',
    steps: [
      {
        title: 'Copier la signature',
        description: 'Cliquez sur « Copier HTML » en haut de cette fenêtre.',
      },
      {
        title: 'Ouvrir les paramètres',
        description: 'Dans Gmail, cliquez sur la roue dentée ⚙ puis « Voir tous les paramètres ».',
      },
      {
        title: 'Créer la signature',
        description: 'Descendez à « Signature », cliquez sur « + Créer » et donnez-lui un nom.',
      },
      {
        title: 'Coller la signature',
        description: 'Cliquez dans le cadre à droite puis collez (Ctrl+V ou Cmd+V).',
      },
      {
        title: 'Définir par défaut & Enregistrer',
        description: 'Choisissez-la par défaut, puis cliquez sur « Enregistrer les modifications » en bas.',
      },
    ],
  },
  mac: {
    id: 'mac',
    label: 'Apple Mail (Mac)',
    shortLabel: 'Apple Mail',
    steps: [
      {
        title: 'Copier la signature',
        description: 'Cliquez sur « Copier HTML » en haut de cette fenêtre.',
      },
      {
        title: 'Ouvrir Réglages › Signatures',
        description: 'Dans l’app Mail, cliquez sur « Mail » (en haut à gauche) › « Réglages… », puis l’onglet « Signatures ».',
      },
      {
        title: 'Créer & décocher la police',
        description: 'Choisissez votre compte, cliquez sur « + », puis décochez « Toujours utiliser la police par défaut des messages ».',
      },
      {
        title: 'Coller dans l’aperçu (⌘A puis ⌘V)',
        description: 'Cliquez dans la zone d’aperçu à droite, faites ⌘A puis ⌘V, puis choisissez-la par défaut en bas.',
      },
    ],
    note: 'Les images peuvent apparaître sous forme de petits carrés vides dans les Réglages : elles s’afficheront bien dans vos vrais e-mails.',
  },
  windows: {
    id: 'windows',
    label: 'Outlook',
    shortLabel: 'Outlook',
    steps: [
      {
        title: 'Copier la signature',
        description: 'Cliquez sur « Copier HTML » en haut de cette fenêtre.',
      },
      {
        title: 'Ouvrir Paramètres › Signatures',
        description: 'Dans Outlook, cliquez sur la roue dentée ⚙ en haut à droite › « Compte » › « Signatures ».',
      },
      {
        title: 'Créer & coller la signature',
        description: 'Cliquez sur « + Nouvelle signature », nommez-la, puis collez dans le grand cadre (Ctrl+V).',
      },
      {
        title: 'Définir par défaut & Enregistrer',
        description: 'Sélectionnez-la pour les nouveaux messages et réponses, puis cliquez sur « Enregistrer ».',
      },
    ],
    note: 'Sur Outlook classique (bureau) : Fichier › Options › Courrier › Signatures, puis collez avec Ctrl+V.',
  },
  iphone: {
    id: 'iphone',
    label: 'iPhone (Mail iOS)',
    shortLabel: 'iPhone',
    steps: [
      {
        title: 'Envoyer la signature sur l’iPhone',
        description: 'Cliquez sur « Copier HTML », collez-la dans un e-mail et envoyez-le-vous (ou ouvrez cet outil sur iPhone).',
      },
      {
        title: 'Copier depuis l’e-mail sur iPhone',
        description: 'Ouvrez cet e-mail dans Mail sur votre iPhone, appuyez longuement › « Tout sélectionner » › « Copier ».',
      },
      {
        title: 'Coller dans Réglages › Mail',
        description: 'Ouvrez l’app Réglages (⚙) › Mail › Signature, touchez la zone de texte puis « Coller ».',
      },
      {
        title: 'Secouer l’iPhone & « Annuler »',
        description: 'Secouez aussitôt l’iPhone puis touchez « Annuler » pour conserver vos couleurs et votre mise en page.',
      },
    ],
  },
  android: {
    id: 'android',
    label: 'Android',
    shortLabel: 'Android',
    steps: [
      {
        title: 'Envoyer la signature sur Android',
        description: 'Cliquez sur « Copier HTML », envoyez-vous la signature par e-mail, puis copiez-la depuis l’e-mail sur votre téléphone.',
      },
      {
        title: 'Ouvrir les paramètres du compte',
        description: 'Dans Samsung Email ou Outlook mobile : menu ☰ › Paramètres (⚙) › touchez votre compte e-mail.',
      },
      {
        title: 'Coller dans Signature & Enregistrer',
        description: 'Touchez « Signature », appuyez longuement dans le champ › « Coller », puis validez.',
      },
    ],
    note: 'L’application Gmail Android ne gère que le texte simple. Pour garder le design HTML sur Android, utilisez Samsung Email, Outlook mobile ou Gmail sur navigateur.',
  },
};

const STEP_DURATION_MS = 6000;

/** Authentic brand marks for each platform tab */
export const PlatformLogo: React.FC<{ platform: InstallPlatform; size?: number }> = ({
  platform,
  size = 16,
}) => {
  if (platform === 'gmail') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
        <path d="M3 7.5V18a1.5 1.5 0 0 0 1.5 1.5H7V11.2L3 7.5Z" fill="#4285F4" />
        <path d="M21 7.5V18a1.5 1.5 0 0 1-1.5 1.5H17V11.2l4-3.7Z" fill="#34A853" />
        <path d="M17 11.2V6.3L12 10l-5-3.7v4.9l5 3.8 5-3.8Z" fill="#EA4335" />
        <path d="M21 6.2a1.7 1.7 0 0 0-2.72-1.36L17 5.8v5.4l4-3.7V6.2Z" fill="#FBBC04" />
        <path d="M3 6.2a1.7 1.7 0 0 1 2.72-1.36L7 5.8v5.4L3 7.5V6.2Z" fill="#C5221F" />
      </svg>
    );
  }
  if (platform === 'mac') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
        <rect x="2" y="2" width="20" height="20" rx="5" fill="url(#macMailGradV3)" />
        <path
          d="M5.5 8.5L12 13.2L18.5 8.5M6.2 16.2H17.8C18.46 16.2 19 15.66 19 15V9C19 8.34 18.46 7.8 17.8 7.8H6.2C5.54 7.8 5 8.34 5 9V15C5 15.66 5.54 16.2 6.2 16.2Z"
          stroke="white"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <defs>
          <linearGradient id="macMailGradV3" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
        </defs>
      </svg>
    );
  }
  if (platform === 'windows') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
        <rect x="9" y="5" width="12.5" height="14" rx="2" fill="#28A8EA" />
        <path d="M9 8.2L15.25 12.2L21.5 8.2V17C21.5 18.1 20.6 19 19.5 19H9V8.2Z" fill="#0078D4" />
        <rect x="2.5" y="6.5" width="10.5" height="11" rx="2" fill="#0F6CBD" />
        <circle cx="7.75" cy="12" r="2.6" stroke="white" strokeWidth="1.7" />
      </svg>
    );
  }
  if (platform === 'iphone') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
        <rect x="6" y="2.2" width="12" height="19.6" rx="3" stroke="currentColor" strokeWidth="1.8" />
        <rect x="10" y="4.2" width="4" height="1.1" rx="0.55" fill="currentColor" />
        <line x1="10" y1="19.2" x2="14" y2="19.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path
        d="M5.5 14.5C5.5 10.6 8.4 8 12 8C15.6 8 18.5 10.6 18.5 14.5V16.5H5.5V14.5Z"
        fill="#3DDC84"
      />
      <line x1="8.2" y1="5.2" x2="9.8" y2="8.2" stroke="#3DDC84" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="15.8" y1="5.2" x2="14.2" y2="8.2" stroke="#3DDC84" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="9.6" cy="12.2" r="1" fill="white" />
      <circle cx="14.4" cy="12.2" r="1" fill="white" />
    </svg>
  );
};

interface InstallGuideAnimationProps {
  platform: InstallPlatform;
  activeStep: number;
  onStepChange: (step: number) => void;
  previewName?: string;
  onCopyButtonPulse?: () => void;
}

/**
 * Target-anchored cursor: mounts directly inside the target button/control
 * (which must be `relative`), so it never drifts off-target or clips.
 */
const AnchoredCursor: React.FC<{
  delay?: number;
  fromX?: number;
  fromY?: number;
}> = ({ delay = 0.75, fromX = 32, fromY = 24 }) => (
  <motion.div
    aria-hidden="true"
    initial={{ opacity: 0, x: fromX, y: fromY, scale: 1 }}
    animate={{
      opacity: [0, 1, 1, 1, 1],
      x: [fromX, fromX * 0.4, 0, 0, 0],
      y: [fromY, fromY * 0.4, 0, 0, 0],
      scale: [1, 1, 1, 0.86, 1],
    }}
    transition={{
      duration: 1.45,
      delay,
      times: [0, 0.2, 0.62, 0.78, 1],
      ease: [0.22, 1, 0.36, 1],
    }}
    className="pointer-events-none absolute left-1/2 top-1/2 z-30"
  >
    <motion.span
      initial={{ scale: 0.3, opacity: 0 }}
      animate={{ scale: [0.3, 1.9], opacity: [0, 0.75, 0] }}
      transition={{ duration: 0.65, delay: delay + 1.0, ease: 'easeOut' }}
      className="absolute -top-2 -left-2 w-5 h-5 rounded-full border-2 border-[#007AFF] bg-[#007AFF]/20"
    />
    <svg width="18" height="20" viewBox="0 0 18 20" fill="none" className="drop-shadow-md">
      <path
        d="M2.2 1.8L15.4 10.6L9.4 11.6L6.6 17.5L2.2 1.8Z"
        fill="#0F172A"
        stroke="white"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  </motion.div>
);

/** Animated mobile touch ripple anchored directly to a touch target */
const TouchTap: React.FC<{ delay?: number }> = ({ delay = 1.1 }) => (
  <motion.span
    aria-hidden="true"
    initial={{ scale: 0.4, opacity: 0 }}
    animate={{ scale: [0.4, 1.35, 1.85], opacity: [0, 0.75, 0] }}
    transition={{ duration: 0.75, delay, ease: 'easeOut' }}
    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-[#007AFF] bg-[#007AFF]/20 z-30"
  />
);

/** Crisp physical keyboard keycap with timed single press */
const KeyCap: React.FC<{ children: React.ReactNode; pressDelay?: number }> = ({
  children,
  pressDelay,
}) => (
  <motion.span
    animate={
      pressDelay !== undefined
        ? { y: [0, 2, 0], scale: [1, 0.93, 1] }
        : undefined
    }
    transition={
      pressDelay !== undefined
        ? { duration: 0.42, delay: pressDelay, ease: 'easeInOut' }
        : undefined
    }
    className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[10px] font-semibold font-mono border bg-white border-slate-300 text-slate-800 shadow-[0_2px_0_0_#cbd5e1]"
  >
    {children}
  </motion.span>
);

/** Realistic mini rendered email signature using the user's actual name */
const RenderedMiniSignature: React.FC<{
  name: string;
  compact?: boolean;
  plain?: boolean;
}> = ({ name, compact = false, plain = false }) => {
  const displayName = (name || 'Votre Prénom Nom').replace(/\s*#\d+$/, '');
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (plain) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left space-y-0.5 font-serif text-slate-600">
        <div className="text-[10.5px] leading-tight">{displayName}</div>
        <div className="text-[9px] leading-tight">Équipe - Association</div>
        <div className="text-[8.5px] text-slate-400 leading-tight">+33 6 00 00 00 00</div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-slate-200/90 bg-white flex items-center gap-2.5 shadow-sm ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
      }`}
    >
      <div
        className={`${
          compact ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs'
        } rounded-full bg-[#007AFF] text-white font-bold flex items-center justify-center shrink-0`}
      >
        {initials || 'VN'}
      </div>
      <div className="w-[2.5px] self-stretch rounded-full bg-[#007AFF] shrink-0" />
      <div className="min-w-0 flex-1 text-left">
        <div className="text-[11px] font-bold text-slate-900 truncate leading-tight">
          {displayName}
        </div>
        <div className="text-[9.5px] font-semibold text-[#007AFF] leading-tight mt-0.5">
          Équipe · Association
        </div>
        <div className="flex items-center gap-1.5 mt-1 text-[8.5px] text-slate-400">
          <span>+33 6 00 00 00 00</span>
          <span>•</span>
          <span className="truncate">www.exemple.org</span>
        </div>
      </div>
    </div>
  );
};

/** Helper hook to fire onCopyButtonPulse at the exact millisecond the tutorial clicks Copier HTML */
function useCopyPulseAt(delayMs: number, onCopyButtonPulse?: () => void) {
  const cbRef = useRef(onCopyButtonPulse);
  cbRef.current = onCopyButtonPulse;

  useEffect(() => {
    const id = window.setTimeout(() => {
      cbRef.current?.();
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);
}

/** Shared Step 1 scene: clicks "Copier HTML" in exact sync with vibrating the real button above */
const CopyHtmlStage: React.FC<{
  name: string;
  subtitle?: string;
  onCopyButtonPulse?: () => void;
}> = ({ name, subtitle, onCopyButtonPulse }) => {
  useCopyPulseAt(1450, onCopyButtonPulse);

  return (
    <div className="w-full max-w-[385px] rounded-xl border border-slate-200 bg-white shadow-md p-5 flex flex-col items-center gap-4">
      <div className="w-full max-w-[270px]">
        <RenderedMiniSignature name={name} />
      </div>

      <div className="relative">
        <motion.div
          animate={{
            scale: [1, 1, 0.93, 1],
            backgroundColor: ['#007AFF', '#007AFF', '#059669', '#059669'],
          }}
          transition={{
            duration: 1.85,
            times: [0, 0.72, 0.82, 1],
          }}
          className="relative flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#007AFF] text-white text-xs font-semibold shadow-md"
        >
          <Copy size={14} />
          <span>Copier HTML</span>
          <AnchoredCursor delay={0.45} fromX={40} fromY={24} />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.65, duration: 0.35 }}
        className="flex flex-col items-center gap-0.5 text-center"
      >
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <Check size={13} strokeWidth={2.6} />
          <span>Signature copiée !</span>
        </div>
        {subtitle && <span className="text-[10.5px] text-slate-500">{subtitle}</span>}
      </motion.div>
    </div>
  );
};

/** Step 1 for Mobile (iPhone & Android): clearly explains copying on computer & sending to phone */
const CopyAndSendToPhoneStage: React.FC<{
  name: string;
  phoneLabel: string;
  onCopyButtonPulse?: () => void;
}> = ({ name, phoneLabel, onCopyButtonPulse }) => {
  useCopyPulseAt(1300, onCopyButtonPulse);

  return (
    <div className="w-full max-w-[420px] rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-semibold text-slate-700">
          1. Copiez ici puis envoyez-vous un e-mail
        </span>
        <motion.div
          animate={{
            scale: [1, 1, 0.93, 1],
            backgroundColor: ['#007AFF', '#007AFF', '#059669', '#059669'],
          }}
          transition={{ duration: 1.7, times: [0, 0.72, 0.82, 1] }}
          className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#007AFF] text-white text-[10px] font-semibold shrink-0"
        >
          <Copy size={11} />
          <span>Copier HTML</span>
          <AnchoredCursor delay={0.3} fromX={-24} fromY={22} />
        </motion.div>
      </div>

      {/* Mini "Nouveau message" sent to yourself */}
      <motion.div
        initial={{ opacity: 0.35, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.65, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="p-3 space-y-2 bg-white"
      >
        <div className="flex items-center justify-between text-[10px] pb-1.5 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-400">À :</span>
            <span className="font-semibold text-slate-800 truncate">
              votre.adresse@mail.fr (vous-même)
            </span>
          </div>
          <span className="text-[9.5px] text-slate-400 shrink-0">Objet : Ma signature</span>
        </div>

        <RenderedMiniSignature name={name} compact />

        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-slate-500">
            Pour la récupérer sur votre {phoneLabel}
          </span>
          <motion.span
            animate={{ scale: [1, 0.93, 1] }}
            transition={{ delay: 3.1, duration: 0.32 }}
            className="relative inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 text-white text-[10px] font-semibold"
          >
            <Send size={10} />
            <span>Envoyer</span>
            <AnchoredCursor delay={2.15} fromX={-26} fromY={-18} />
          </motion.span>
        </div>
      </motion.div>
    </div>
  );
};

/* ============================================================================
 * 1. GMAIL WEB — Authentic Gmail Interface (5 steps)
 * ========================================================================== */
const GmailScene: React.FC<{
  step: number;
  name: string;
  onCopyButtonPulse?: () => void;
}> = ({ step, name, onCopyButtonPulse }) => {
  if (step === 0) {
    return (
      <CopyHtmlStage
        name={name}
        subtitle="Cliquez sur le bouton « Copier HTML » juste au-dessus"
        onCopyButtonPulse={onCopyButtonPulse}
      />
    );
  }

  if (step === 1) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-200 bg-[#F6F8FC] shadow-md overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 bg-[#F6F8FC] border-b border-slate-200/80">
          <div className="flex flex-col gap-[2.5px] opacity-60 shrink-0">
            <span className="w-3 h-[1.5px] bg-slate-600 rounded" />
            <span className="w-3 h-[1.5px] bg-slate-600 rounded" />
            <span className="w-3 h-[1.5px] bg-slate-600 rounded" />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PlatformLogo platform="gmail" size={16} />
            <span className="text-[12px] font-semibold text-slate-700 tracking-tight">Gmail</span>
          </div>
          <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF1FB] text-slate-500 text-[10px] min-w-0">
            <Search size={11} className="shrink-0" />
            <span className="truncate">Rechercher dans les messages</span>
          </div>
          <HelpCircle size={13} className="text-slate-400 shrink-0 hidden sm:block" />
          <motion.div
            animate={{
              backgroundColor: ['rgba(211,227,253,0)', '#D3E3FD', '#D3E3FD'],
              scale: [1, 0.92, 1],
            }}
            transition={{ delay: 0.7, duration: 0.6 }}
            className="relative p-1.5 rounded-full text-[#0B57D0] shrink-0"
          >
            <Settings size={13} />
            <AnchoredCursor delay={0.25} fromX={-24} fromY={22} />
          </motion.div>
          <div className="w-5 h-5 rounded-full bg-slate-800 text-white text-[9px] font-bold flex items-center justify-center shrink-0">
            M
          </div>
        </div>

        <div className="relative flex h-[186px] overflow-hidden">
          <div className="w-[100px] p-2 space-y-1.5 border-r border-slate-200/70 bg-[#F6F8FC] shrink-0">
            <div className="px-2 py-1.5 rounded-xl bg-[#C2E7FF] text-[#001D35] text-[9.5px] font-semibold text-center">
              ✎ Nouveau
            </div>
            <div className="px-2 py-1 rounded-full bg-[#D3E3FD] text-[#001D35] text-[9px] font-bold flex justify-between">
              <span>Boîte réc.</span>
              <span>12</span>
            </div>
            <div className="px-2 py-0.5 text-[9px] text-slate-500">Messages suivis</div>
            <div className="px-2 py-0.5 text-[9px] text-slate-500">Envoyés</div>
          </div>

          <div className="flex-1 bg-white p-2.5 space-y-2">
            {['Réunion saison 2027', 'Planning de la saison', 'Facture imprimeur', 'Invitation vernissage'].map(
              (subj) => (
                <div key={subj} className="flex items-center gap-2 pb-1.5 border-b border-slate-100 text-[9.5px]">
                  <span className="w-2.5 h-2.5 rounded-sm border border-slate-300 shrink-0" />
                  <span className="font-semibold text-slate-700 truncate">{subj}</span>
                </div>
              )
            )}
          </div>

          <motion.div
            initial={{ x: 185 }}
            animate={{ x: 0 }}
            transition={{ delay: 1.45, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-0 bottom-0 w-[184px] bg-white border-l border-slate-200 shadow-xl p-3 flex flex-col justify-between z-20"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold text-slate-800">Configuration rapide</span>
                <X size={11} className="text-slate-400" />
              </div>
              <motion.div
                animate={{ scale: [1, 0.95, 1] }}
                transition={{ delay: 3.1, duration: 0.38 }}
                className="relative w-full py-1.5 px-2 rounded-full border border-[#0B57D0] bg-[#EDF3FC] text-[#0B57D0] text-[10px] font-semibold text-center"
              >
                Voir tous les paramètres
                <AnchoredCursor delay={2.15} fromX={22} fromY={30} />
              </motion.div>
            </div>
            <div className="space-y-1.5 opacity-60">
              <div className="text-[9px] font-semibold text-slate-500">Densité d&apos;affichage</div>
              <div className="h-2 w-24 rounded bg-slate-200" />
              <div className="h-2 w-16 rounded bg-slate-100" />
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
        <div className="px-3.5 pt-2.5 bg-[#F6F8FC] border-b border-slate-200">
          <div className="text-[12px] font-semibold text-slate-800 mb-1.5">Gmail — Paramètres</div>
          <div className="flex items-center gap-4 text-[10px] font-semibold">
            <span className="pb-1.5 text-[#0B57D0] border-b-2 border-[#0B57D0]">Général</span>
            <span className="pb-1.5 text-slate-400">Libellés</span>
            <span className="pb-1.5 text-slate-400">Boîte de réception</span>
            <span className="pb-1.5 text-slate-400">Comptes</span>
          </div>
        </div>

        <div className="p-4 flex gap-4 items-start bg-white h-[176px]">
          <div className="w-24 shrink-0">
            <div className="text-[11px] font-bold text-slate-800">Signature :</div>
            <div className="text-[9px] text-slate-400 mt-0.5 leading-snug">
              Ajoutée à la fin de tous vos messages
            </div>
          </div>
          <div className="flex-1 space-y-2.5">
            <motion.div
              animate={{ scale: [1, 0.94, 1] }}
              transition={{ delay: 1.5, duration: 0.35 }}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#0B57D0] bg-[#EDF3FC] text-[#0B57D0] text-[11px] font-semibold"
            >
              <span>+ Créer</span>
              <AnchoredCursor delay={0.5} fromX={36} fromY={22} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 1.9, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-lg border border-slate-200 bg-white shadow-lg p-2.5 space-y-2 max-w-[225px]"
            >
              <div className="text-[10px] font-semibold text-slate-700">Nommer la signature</div>
              <div className="px-2 py-1 rounded border border-[#0B57D0] text-[10.5px] font-medium text-slate-800 bg-slate-50/40">
                Pro 2027<span className="animate-pulse text-[#0B57D0]">|</span>
              </div>
              <div className="flex justify-end items-center gap-2">
                <span className="text-[9.5px] text-slate-400">Annuler</span>
                <motion.span
                  animate={{ scale: [1, 0.92, 1] }}
                  transition={{ delay: 3.45, duration: 0.32 }}
                  className="relative px-2.5 py-0.5 rounded bg-[#0B57D0] text-white text-[9.5px] font-semibold"
                >
                  Créer
                  <AnchoredCursor delay={2.5} fromX={-26} fromY={-16} />
                </motion.span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
        <div className="px-3.5 py-2 bg-[#F6F8FC] border-b border-slate-200 flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-700">Gmail › Paramètres › Signature</span>
          <div className="flex items-center gap-1">
            <KeyCap pressDelay={1.2}>Ctrl</KeyCap>
            <span className="text-[10px] text-slate-400">+</span>
            <KeyCap pressDelay={1.2}>V</KeyCap>
          </div>
        </div>

        <div className="grid grid-cols-[108px_1fr] h-[184px]">
          <div className="border-r border-slate-200 bg-slate-50/60 p-2 space-y-1.5">
            <div className="px-2 py-1.5 rounded bg-[#D3E3FD] text-[#0B57D0] text-[10.5px] font-semibold flex items-center justify-between">
              <span className="truncate">Pro 2027</span>
              <span className="text-[9px]">✎</span>
            </div>
            <div className="px-2 py-1 text-[9.5px] text-slate-400">+ Créer</div>
          </div>

          <div className="p-2.5 flex flex-col justify-between bg-white">
            <div className="relative flex-1 rounded-lg border-2 border-[#0B57D0]/50 bg-[#F8FAFC] p-2.5 flex items-center justify-center">
              <motion.span
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ delay: 1.35, duration: 0.2 }}
                className="absolute text-[10px] text-slate-400"
              >
                Cliquez ici puis Ctrl + V…
              </motion.span>
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ delay: 1.45, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="w-full"
              >
                <RenderedMiniSignature name={name} compact />
              </motion.div>
            </div>
            <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center gap-3 text-[10px] font-semibold text-slate-500 px-1">
              <span>Sans Serif ▾</span>
              <span className="font-bold">B</span>
              <span className="italic">I</span>
              <span className="underline">U</span>
              <span>A ▾</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[430px] rounded-xl border border-slate-200 bg-white shadow-md overflow-hidden">
      <div className="px-3.5 py-2 bg-[#F6F8FC] border-b border-slate-200 text-[11px] font-bold text-slate-700">
        Gmail › Paramètres par défaut de la signature
      </div>
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="text-[9px] font-bold text-slate-400 tracking-wide">
              NOUVEAUX E-MAILS
            </div>
            <motion.div
              animate={{
                borderColor: ['#cbd5e1', '#0B57D0', '#0B57D0'],
                backgroundColor: ['#ffffff', '#EDF3FC', '#EDF3FC'],
              }}
              transition={{ delay: 0.8, duration: 0.5 }}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 text-[11px] font-semibold text-[#0B57D0] flex items-center justify-between"
            >
              <span>Pro 2027</span>
              <span>▾</span>
            </motion.div>
          </div>
          <div className="space-y-1">
            <div className="text-[9px] font-bold text-slate-400 tracking-wide">
              RÉPONSE / TRANSFERT
            </div>
            <motion.div
              animate={{
                borderColor: ['#cbd5e1', '#0B57D0', '#0B57D0'],
                backgroundColor: ['#ffffff', '#EDF3FC', '#EDF3FC'],
              }}
              transition={{ delay: 1.35, duration: 0.5 }}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 text-[11px] font-semibold text-[#0B57D0] flex items-center justify-between"
            >
              <span>Pro 2027</span>
              <span>▾</span>
            </motion.div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 3.1, duration: 0.35 }}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700"
          >
            <Check size={12} strokeWidth={2.6} /> Enregistré
          </motion.span>
          <motion.div
            animate={{ scale: [1, 0.94, 1] }}
            transition={{ delay: 2.9, duration: 0.36 }}
            className="relative px-4 py-1.5 rounded-md bg-[#0B57D0] text-white text-[11px] font-semibold shadow-sm"
          >
            Enregistrer les modifications
            <AnchoredCursor delay={1.9} fromX={-34} fromY={-22} />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. APPLE MAIL (MAC) — Simple, Direct, Crystal-Clear 4-Step macOS Mail Guide
 * ========================================================================== */
const MacTrafficLights = () => (
  <div className="flex items-center gap-1.5 shrink-0">
    <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F56] border border-[#E0443E]" />
    <span className="w-2.5 h-2.5 rounded-full bg-[#FFBD2E] border border-[#DEA123]" />
    <span className="w-2.5 h-2.5 rounded-full bg-[#27C93F] border border-[#1AAB29]" />
  </div>
);

const MacScene: React.FC<{
  step: number;
  name: string;
  onCopyButtonPulse?: () => void;
}> = ({ step, name, onCopyButtonPulse }) => {
  if (step === 0) {
    return (
      <CopyHtmlStage
        name={name}
        subtitle="Cliquez sur « Copier HTML » juste au-dessus"
        onCopyButtonPulse={onCopyButtonPulse}
      />
    );
  }

  if (step === 1) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-[#ECEEF2] shadow-lg overflow-hidden h-[222px] flex flex-col">
        {/* Authentic macOS Menu Bar clearly identifying Apple Mail */}
        <div className="flex items-center gap-3 px-3 py-1.5 bg-white/95 border-b border-slate-200 text-[10.5px] text-slate-700 shrink-0">
          <span className="font-bold text-slate-900"></span>
          <span className="px-2 py-0.5 rounded bg-[#007AFF] text-white font-bold">Mail</span>
          <span>Fichier</span>
          <span>Édition</span>
          <span className="text-slate-400">Présentation</span>
          <div className="ml-auto flex items-center gap-1">
            <KeyCap pressDelay={1.2}>⌘</KeyCap>
            <KeyCap pressDelay={1.2}>,</KeyCap>
          </div>
        </div>

        {/* Left: Mail dropdown menu + Right: Réglages Mail window */}
        <div className="flex-1 p-2.5 flex items-start gap-2.5">
          {/* Mail dropdown */}
          <div className="w-[138px] rounded-lg bg-white border border-slate-200 shadow-lg p-1 text-[10px] space-y-0.5 shrink-0">
            <div className="px-2 py-1 text-slate-400">À propos de Mail</div>
            <div className="border-t border-slate-100 my-0.5" />
            <motion.div
              animate={{ scale: [1, 0.96, 1] }}
              transition={{ delay: 1.45, duration: 0.35 }}
              className="relative px-2 py-1.5 rounded bg-[#007AFF] text-white font-semibold flex items-center justify-between"
            >
              <span>Réglages…</span>
              <span className="text-[9px] opacity-85 font-mono">⌘,</span>
              <AnchoredCursor delay={0.45} fromX={22} fromY={22} />
            </motion.div>
            <div className="px-2 py-1 text-slate-400">Comptes…</div>
          </div>

          {/* Réglages Mail window appears right after clicking Réglages */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 1.75, duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 rounded-lg border border-slate-300 bg-white shadow-lg overflow-hidden"
          >
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#F5F5F7] border-b border-slate-200">
              <MacTrafficLights />
              <span className="text-[10px] font-semibold text-slate-700">Réglages Mail</span>
              <span className="w-6" />
            </div>
            <div className="px-2 py-2 bg-[#F5F5F7]/70 border-b border-slate-200 flex items-center justify-around text-[9px] text-slate-500">
              <span>Général</span>
              <span>Comptes</span>
              <motion.span
                animate={{ scale: [1, 0.94, 1] }}
                transition={{ delay: 3.3, duration: 0.32 }}
                className="relative px-2 py-1 rounded-md bg-[#007AFF]/15 text-[#007AFF] font-bold"
              >
                Signatures
                <AnchoredCursor delay={2.35} fromX={-18} fromY={20} />
              </motion.span>
            </div>
            <div className="p-3 text-center text-[9.5px] text-slate-400">
              Ouvre la gestion de vos signatures Apple Mail
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#F5F5F7] border-b border-slate-200">
          <MacTrafficLights />
          <div className="flex items-center gap-1.5">
            <PlatformLogo platform="mac" size={13} />
            <span className="text-[10.5px] font-semibold text-slate-700">
              Apple Mail › Réglages › Signatures
            </span>
          </div>
          <span className="w-8" />
        </div>

        {/* Unmistakable 3-column Apple Mail Signatures panel */}
        <div className="grid grid-cols-[88px_102px_1fr] h-[138px] text-[10px] border-b border-slate-200">
          <div className="border-r border-slate-200 p-2 bg-[#F5F5F7]/70 space-y-1">
            <div className="text-[8.5px] font-bold text-slate-400 uppercase">Compte</div>
            <div className="px-2 py-1 rounded bg-[#007AFF] text-white font-semibold truncate">
              Mon Mail
            </div>
            <div className="px-2 py-0.5 text-slate-500 truncate">iCloud</div>
          </div>

          <div className="border-r border-slate-200 p-2 flex flex-col justify-between">
            <div className="space-y-1">
              <div className="text-[8.5px] font-bold text-slate-400 uppercase">Signatures</div>
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.45, duration: 0.3 }}
                className="px-2 py-1 rounded bg-[#007AFF]/15 text-[#007AFF] font-semibold truncate"
              >
                Pro 2027
              </motion.div>
            </div>
            <div className="flex items-center gap-1 pt-1 border-t border-slate-100">
              <motion.span
                animate={{ scale: [1, 0.88, 1] }}
                transition={{ delay: 1.2, duration: 0.32 }}
                className="relative w-5 h-5 rounded border border-[#007AFF]/50 bg-blue-50 flex items-center justify-center font-bold text-[#007AFF]"
              >
                +
                <AnchoredCursor delay={0.3} fromX={22} fromY={-18} />
              </motion.span>
              <span className="w-5 h-5 rounded border border-slate-200 flex items-center justify-center text-slate-400">
                −
              </span>
            </div>
          </div>

          <div className="p-2.5 flex flex-col justify-between bg-white">
            <div className="text-[8.5px] font-bold text-slate-400 uppercase">Aperçu</div>
            <div className="flex-1 my-1 rounded border border-dashed border-slate-200 bg-slate-50/70 flex items-center justify-center text-[9.5px] text-slate-400">
              Nouvelle signature vide
            </div>
          </div>
        </div>

        {/* Crucial macOS checkbox: uncheck "Toujours utiliser la police par défaut des messages" */}
        <div className="px-3 py-2.5 bg-amber-50/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <motion.div
              animate={{
                backgroundColor: ['#007AFF', '#007AFF', '#ffffff', '#ffffff'],
                borderColor: ['#007AFF', '#007AFF', '#94a3b8', '#94a3b8'],
              }}
              transition={{ duration: 3.1, times: [0, 0.78, 0.88, 1] }}
              className="relative w-4 h-4 rounded border flex items-center justify-center text-white shrink-0"
            >
              <motion.span
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ delay: 2.65, duration: 0.2 }}
              >
                <Check size={11} strokeWidth={3} />
              </motion.span>
              <AnchoredCursor delay={1.75} fromX={28} fromY={-18} />
            </motion.div>
            <span className="text-[10px] font-semibold text-slate-800 truncate">
              Toujours utiliser la police par défaut des messages
            </span>
          </div>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.8, duration: 0.3 }}
            className="text-[9.5px] font-bold text-amber-800 shrink-0"
          >
            À décocher
          </motion.span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#F5F5F7] border-b border-slate-200">
        <MacTrafficLights />
        <span className="text-[10.5px] font-semibold text-slate-700">
          Apple Mail › Signatures
        </span>
        <div className="flex items-center gap-1">
          <KeyCap pressDelay={1.0}>⌘A</KeyCap>
          <KeyCap pressDelay={1.55}>⌘V</KeyCap>
        </div>
      </div>

      <div className="grid grid-cols-[96px_1fr] h-[142px] border-b border-slate-200">
        <div className="border-r border-slate-200 bg-[#F5F5F7]/70 p-2 space-y-1 text-[10px]">
          <div className="text-[8.5px] font-bold text-slate-400 uppercase">Signatures</div>
          <div className="px-2 py-1 rounded bg-[#007AFF] text-white font-semibold truncate">
            Pro 2027
          </div>
        </div>

        <div className="p-2.5 flex items-center justify-center bg-white">
          <div className="relative w-full h-full rounded-lg border-2 border-[#007AFF]/50 bg-[#F8FAFC] p-2 flex items-center justify-center">
            <motion.span
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ delay: 1.65, duration: 0.2 }}
              className="absolute text-[10px] text-slate-400"
            >
              Collez ici avec ⌘A puis ⌘V…
            </motion.span>
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 1.75, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <RenderedMiniSignature name={name} compact />
            </motion.div>
          </div>
        </div>
      </div>

      {/* Bottom default signature selector */}
      <div className="px-3 py-2 bg-[#F5F5F7]/80 flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-2">
          <span className="text-slate-600 font-medium">Choisir la signature :</span>
          <motion.span
            animate={{
              borderColor: ['#cbd5e1', '#007AFF', '#007AFF'],
              backgroundColor: ['#ffffff', '#EDF3FC', '#EDF3FC'],
            }}
            transition={{ delay: 2.5, duration: 0.45 }}
            className="px-2 py-0.5 rounded border border-slate-300 font-semibold text-[#007AFF]"
          >
            Pro 2027 ▾
          </motion.span>
        </div>
        <motion.span
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.95, duration: 0.35 }}
          className="inline-flex items-center gap-1 font-semibold text-emerald-700"
        >
          <Check size={12} strokeWidth={2.6} /> Prêt
        </motion.span>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. OUTLOOK — Simple, Direct 4-Step Guide (No Win+R, No AppData, No Notepad)
 * ========================================================================== */
const WindowsScene: React.FC<{
  step: number;
  name: string;
  onCopyButtonPulse?: () => void;
}> = ({ step, name, onCopyButtonPulse }) => {
  if (step === 0) {
    return (
      <CopyHtmlStage
        name={name}
        subtitle="Cliquez sur « Copier HTML » juste au-dessus"
        onCopyButtonPulse={onCopyButtonPulse}
      />
    );
  }

  if (step === 1) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden">
        {/* Authentic Microsoft Outlook blue top bar */}
        <div className="flex items-center gap-2 px-3 py-2 bg-[#0F6CBD] text-white">
          <PlatformLogo platform="windows" size={15} />
          <span className="text-[11.5px] font-semibold tracking-tight shrink-0">Outlook</span>
          <div className="flex-1 flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/20 text-white/85 text-[10px] min-w-0">
            <Search size={11} className="shrink-0" />
            <span className="truncate">Rechercher</span>
          </div>
          <motion.div
            animate={{
              backgroundColor: ['rgba(255,255,255,0)', 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0.28)'],
              scale: [1, 0.9, 1],
            }}
            transition={{ delay: 0.75, duration: 0.55 }}
            className="relative p-1.5 rounded-md shrink-0"
          >
            <Settings size={13} />
            <AnchoredCursor delay={0.25} fromX={-24} fromY={22} />
          </motion.div>
        </div>

        {/* Outlook Settings panel slides in */}
        <div className="relative h-[182px] bg-[#F3F4F6] p-3 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 1.45, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full rounded-lg border border-slate-200 bg-white shadow-md grid grid-cols-[112px_1fr] overflow-hidden text-[10.5px]"
          >
            <div className="border-r border-slate-200 bg-[#FAFAFA] p-2 space-y-1">
              <div className="text-[9px] font-bold text-slate-400 px-2 pb-0.5 uppercase">
                Paramètres
              </div>
              <div className="px-2 py-1 text-slate-500">Général</div>
              <div className="px-2 py-1 rounded bg-[#EBF3FC] text-[#0F6CBD] font-bold">
                Compte
              </div>
              <div className="px-2 py-1 text-slate-500">Courrier</div>
            </div>

            <div className="p-2.5 space-y-1.5">
              <div className="text-[10px] font-bold text-slate-800 pb-1 border-b border-slate-100">
                Compte
              </div>
              <div className="px-2 py-1 text-slate-500 text-[10px]">Comptes de messagerie</div>
              <motion.div
                animate={{ scale: [1, 0.96, 1] }}
                transition={{ delay: 3.1, duration: 0.34 }}
                className="relative px-2.5 py-1.5 rounded-md bg-[#0F6CBD] text-white font-semibold flex items-center justify-between"
              >
                <span>Signatures</span>
                <span>›</span>
                <AnchoredCursor delay={2.15} fromX={-24} fromY={18} />
              </motion.div>
              <div className="px-2 py-1 text-slate-500 text-[10px]">Réponses automatiques</div>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-[#0F6CBD] text-white">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <PlatformLogo platform="windows" size={14} />
            <span>Outlook › Signatures</span>
          </div>
          <div className="flex items-center gap-1">
            <KeyCap pressDelay={2.05}>Ctrl</KeyCap>
            <span className="text-[10px] text-white/75">+</span>
            <KeyCap pressDelay={2.05}>V</KeyCap>
          </div>
        </div>

        <div className="p-3 space-y-2.5 bg-white">
          <div className="flex items-center gap-2">
            <motion.span
              animate={{ scale: [1, 0.94, 1] }}
              transition={{ delay: 1.2, duration: 0.32 }}
              className="relative px-2.5 py-1 rounded-md border border-[#0F6CBD] bg-[#EBF3FC] text-[#0F6CBD] text-[10px] font-semibold shrink-0"
            >
              + Nouvelle signature
              <AnchoredCursor delay={0.3} fromX={24} fromY={20} />
            </motion.span>
            <motion.div
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.4, duration: 0.3 }}
              className="flex-1 px-2.5 py-1 rounded-md border border-slate-300 text-[10.5px] font-semibold text-slate-800 bg-slate-50/50 truncate"
            >
              Pro 2027
            </motion.div>
          </div>

          <div className="relative rounded-lg border-2 border-[#0F6CBD]/50 bg-[#F8FAFC] p-2.5 min-h-[96px] flex items-center justify-center">
            <motion.span
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ delay: 2.2, duration: 0.2 }}
              className="absolute text-[10px] text-slate-400"
            >
              Cliquez dans le cadre puis Ctrl + V…
            </motion.span>
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 2.3, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              <RenderedMiniSignature name={name} compact />
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[430px] rounded-xl border border-slate-300 bg-white shadow-lg overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 bg-[#0F6CBD] text-white text-[11px] font-semibold">
        <PlatformLogo platform="windows" size={14} />
        <span>Outlook › Signatures par défaut</span>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="text-[9px] font-bold text-slate-400 tracking-wide">
              NOUVEAUX MESSAGES
            </div>
            <motion.div
              animate={{
                borderColor: ['#cbd5e1', '#0F6CBD', '#0F6CBD'],
                backgroundColor: ['#ffffff', '#EBF3FC', '#EBF3FC'],
              }}
              transition={{ delay: 0.75, duration: 0.45 }}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 text-[11px] font-semibold text-[#0F6CBD] flex items-center justify-between"
            >
              <span>Pro 2027</span>
              <span>▾</span>
            </motion.div>
          </div>
          <div className="space-y-1">
            <div className="text-[9px] font-bold text-slate-400 tracking-wide">
              RÉPONSES &amp; TRANSFERTS
            </div>
            <motion.div
              animate={{
                borderColor: ['#cbd5e1', '#0F6CBD', '#0F6CBD'],
                backgroundColor: ['#ffffff', '#EBF3FC', '#EBF3FC'],
              }}
              transition={{ delay: 1.3, duration: 0.45 }}
              className="px-2.5 py-1.5 rounded-md border border-slate-300 text-[11px] font-semibold text-[#0F6CBD] flex items-center justify-between"
            >
              <span>Pro 2027</span>
              <span>▾</span>
            </motion.div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 3.0, duration: 0.35 }}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700"
          >
            <Check size={12} strokeWidth={2.6} /> Signature enregistrée
          </motion.span>
          <motion.div
            animate={{ scale: [1, 0.94, 1] }}
            transition={{ delay: 2.8, duration: 0.34 }}
            className="relative px-4 py-1.5 rounded-md bg-[#0F6CBD] text-white text-[11px] font-semibold shadow-sm"
          >
            Enregistrer
            <AnchoredCursor delay={1.85} fromX={-28} fromY={-20} />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. IPHONE (iOS MAIL) — Clear App Context + Before/After Shake Demonstration
 * ========================================================================== */
const IphoneFrame: React.FC<{ children: React.ReactNode; shake?: boolean }> = ({
  children,
  shake = false,
}) => (
  <motion.div
    animate={shake ? { rotate: [0, -7, 7, -6, 6, -3, 0] } : undefined}
    transition={shake ? { duration: 0.9, delay: 0.7, ease: 'easeInOut' } : undefined}
    className="w-[254px] rounded-[28px] border-[4px] border-slate-900 bg-[#F2F2F7] shadow-xl overflow-hidden flex flex-col shrink-0"
  >
    <div className="px-4 pt-1.5 pb-1 bg-white flex items-center justify-between text-[9px] font-bold text-slate-900">
      <span>9:41</span>
      <span className="w-14 h-3.5 rounded-full bg-slate-900" />
      <span>5G</span>
    </div>
    <div className="flex-1">{children}</div>
    <div className="py-1.5 bg-white flex justify-center">
      <span className="w-16 h-1 rounded-full bg-slate-900/25" />
    </div>
  </motion.div>
);

const IphoneScene: React.FC<{
  step: number;
  name: string;
  onCopyButtonPulse?: () => void;
}> = ({ step, name, onCopyButtonPulse }) => {
  if (step === 0) {
    return (
      <CopyAndSendToPhoneStage
        name={name}
        phoneLabel="iPhone"
        onCopyButtonPulse={onCopyButtonPulse}
      />
    );
  }

  if (step === 1) {
    return (
      <IphoneFrame>
        <div className="bg-white h-[190px] flex flex-col">
          {/* Unmistakable iOS Mail app header */}
          <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between text-[9.5px]">
            <span className="text-[#007AFF] font-semibold">‹ Boîte</span>
            <span className="font-bold text-slate-800 flex items-center gap-1">
              <Mail size={10} className="text-[#007AFF]" /> Mail (iPhone)
            </span>
            <span className="w-8" />
          </div>

          <div className="px-3 pt-2 pb-1 text-left border-b border-slate-100">
            <div className="text-[10px] font-bold text-slate-900">Objet : Ma signature</div>
            <div className="text-[8.5px] text-slate-400">De : Moi · À l&apos;instant</div>
          </div>

          <div className="flex-1 p-2.5 flex flex-col justify-center gap-2">
            <motion.div
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.3 }}
              className="mx-auto inline-flex items-center rounded-lg bg-slate-900 text-white text-[9.5px] font-semibold shadow-md overflow-hidden"
            >
              <span className="px-2 py-1 border-r border-slate-700">Tout sélect.</span>
              <span className="relative px-2.5 py-1 bg-[#007AFF]">
                Copier
                <TouchTap delay={1.6} />
              </span>
            </motion.div>
            <div className="ring-2 ring-[#007AFF]/65 rounded-lg bg-blue-50/30 p-0.5">
              <RenderedMiniSignature name={name} compact />
            </div>
          </div>
        </div>
      </IphoneFrame>
    );
  }

  if (step === 2) {
    return (
      <IphoneFrame>
        <div className="bg-[#F2F2F7] h-[190px] flex flex-col">
          {/* Unmistakable iOS Settings header */}
          <div className="px-3 py-1.5 bg-white border-b border-slate-200/80 flex items-center justify-between text-[9.5px]">
            <span className="text-[#007AFF] font-semibold">‹ Mail</span>
            <span className="font-bold text-slate-900">Réglages › Signature</span>
            <span className="w-6" />
          </div>

          <div className="p-2.5 space-y-2 flex-1">
            <div className="text-[8.5px] font-semibold text-slate-500 uppercase px-1 text-left">
              Tous les comptes
            </div>
            <div className="rounded-xl bg-white p-2 shadow-sm space-y-2">
              <div className="flex justify-center">
                <span className="relative px-3 py-0.5 rounded-md bg-slate-900 text-white text-[9.5px] font-semibold">
                  Coller
                  <TouchTap delay={1.1} />
                </span>
              </div>
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1.5, duration: 0.35 }}
              >
                <RenderedMiniSignature name={name} compact />
              </motion.div>
            </div>
          </div>
        </div>
      </IphoneFrame>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <IphoneFrame shake>
        <div className="relative bg-[#F2F2F7] p-2.5 h-[190px] flex flex-col justify-between">
          {/* Background signature transforming from stripped plain text -> restored styled design */}
          <div className="relative">
            <motion.div
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ delay: 3.1, duration: 0.25 }}
            >
              <RenderedMiniSignature name={name} compact plain />
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 3.15, duration: 0.3 }}
              className="absolute inset-0"
            >
              <RenderedMiniSignature name={name} compact />
            </motion.div>
          </div>

          {/* Native iOS Shake Alert */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.9, 1, 1, 0.95] }}
            transition={{
              delay: 1.45,
              duration: 2.0,
              times: [0, 0.16, 0.82, 1],
            }}
            className="w-full rounded-xl bg-white shadow-lg border border-slate-200 overflow-hidden text-center"
          >
            <div className="px-2.5 py-2">
              <div className="text-[9.5px] font-bold text-slate-900 leading-tight">
                Annuler Attributs de modification
              </div>
            </div>
            <div className="grid grid-cols-2 border-t border-slate-200 text-[10px]">
              <div className="py-1.5 text-[#007AFF] border-r border-slate-200">Ignorer</div>
              <div className="relative py-1.5 font-bold text-[#007AFF] bg-blue-50/70">
                Annuler
                <TouchTap delay={2.45} />
              </div>
            </div>
          </motion.div>
        </div>
      </IphoneFrame>

      <div className="hidden sm:block text-left max-w-[138px] space-y-1.5">
        <div className="text-xs font-bold text-slate-800">Astuce Apple</div>
        <div className="text-[11px] text-slate-600 leading-snug">
          Secouez l&apos;iPhone puis touchez <strong className="text-[#007AFF]">Annuler</strong> : vos couleurs reviennent aussitôt.
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. ANDROID — Clear, Honest 3-Step Mobile Guide (Samsung Email / Outlook)
 * ========================================================================== */
const AndroidFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="w-[254px] rounded-[24px] border-[4px] border-slate-800 bg-white shadow-xl overflow-hidden flex flex-col">
    <div className="px-4 py-1.5 bg-white flex items-center justify-between text-[9px] font-semibold text-slate-700 border-b border-slate-100">
      <span>10:24</span>
      <span className="w-2.5 h-2.5 rounded-full bg-slate-900" />
      <span>5G 100%</span>
    </div>
    <div className="flex-1">{children}</div>
    <div className="py-1.5 bg-white flex justify-center">
      <span className="w-14 h-1 rounded-full bg-slate-300" />
    </div>
  </div>
);

const AndroidScene: React.FC<{
  step: number;
  name: string;
  onCopyButtonPulse?: () => void;
}> = ({ step, name, onCopyButtonPulse }) => {
  if (step === 0) {
    return (
      <CopyAndSendToPhoneStage
        name={name}
        phoneLabel="Android"
        onCopyButtonPulse={onCopyButtonPulse}
      />
    );
  }

  if (step === 1) {
    return (
      <AndroidFrame>
        <div className="p-2.5 bg-[#F8FAFD] h-[190px] space-y-2">
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-[10px] text-slate-800 font-bold">
            <span>☰</span>
            <span className="truncate">Paramètres (Samsung / Outlook)</span>
          </div>
          <div className="rounded-xl bg-white border border-slate-200/80 divide-y divide-slate-100 text-[10px] text-left">
            <div className="px-3 py-2 text-slate-400">Général</div>
            <div className="px-3 py-2">
              <div className="font-bold text-slate-800 truncate">votre.nom@entreprise.fr</div>
              <div className="text-[8.5px] text-slate-400">Compte sélectionné</div>
            </div>
            <div className="relative px-3 py-2 font-bold text-[#007AFF] bg-blue-50/70 flex items-center justify-between">
              <span>Signature</span>
              <span>›</span>
              <TouchTap delay={1.3} />
            </div>
          </div>
        </div>
      </AndroidFrame>
    );
  }

  return (
    <AndroidFrame>
      <div className="p-2.5 bg-[#F8FAFD] h-[190px] flex flex-col justify-between">
        <div className="flex items-center justify-between px-1">
          <span className="text-[10.5px] font-bold text-slate-900">Signature</span>
          <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-700">
            Activée
          </span>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-2 space-y-2">
          <div className="flex justify-center">
            <span className="relative px-3 py-0.5 rounded-full bg-slate-900 text-white text-[9.5px] font-semibold">
              Coller
              <TouchTap delay={0.95} />
            </span>
          </div>
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.4, duration: 0.35 }}
          >
            <RenderedMiniSignature name={name} compact />
          </motion.div>
        </div>

        <div className="flex justify-end">
          <span className="relative px-3.5 py-1 rounded-lg bg-[#007AFF] text-white text-[10px] font-semibold">
            Enregistrer
            <TouchTap delay={2.5} />
          </span>
        </div>
      </div>
    </AndroidFrame>
  );
};

export const InstallGuideAnimation: React.FC<InstallGuideAnimationProps> = ({
  platform,
  activeStep,
  onStepChange,
  previewName = '',
  onCopyButtonPulse,
}) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [cycleKey, setCycleKey] = useState(0);
  const guide = PLATFORM_GUIDES[platform];
  const totalSteps = guide.steps.length;
  const safeStep = Math.min(activeStep, totalSteps - 1);
  const currentStep = guide.steps[safeStep];

  useEffect(() => {
    setIsPlaying(true);
    setCycleKey((k) => k + 1);
  }, [platform]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => {
      onStepChange((safeStep + 1) % totalSteps);
    }, STEP_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeStep, totalSteps, onStepChange, cycleKey]);

  const handlePrev = () => {
    setIsPlaying(false);
    onStepChange((safeStep - 1 + totalSteps) % totalSteps);
  };

  const handleNext = () => {
    setIsPlaying(false);
    onStepChange((safeStep + 1) % totalSteps);
  };

  const handleRestart = () => {
    onStepChange(0);
    setIsPlaying(true);
    setCycleKey((k) => k + 1);
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50 overflow-hidden flex flex-col h-full">
      {/* Main Interactive Visual Stage */}
      <div className="relative flex-1 min-h-[268px] px-4 py-5 flex items-center justify-center overflow-hidden bg-[radial-gradient(#cbd5e1_0.85px,transparent_0.85px)] [background-size:16px_16px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${platform}-${safeStep}-${cycleKey}`}
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.985 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full flex items-center justify-center"
          >
            {platform === 'gmail' && (
              <GmailScene step={safeStep} name={previewName} onCopyButtonPulse={onCopyButtonPulse} />
            )}
            {platform === 'mac' && (
              <MacScene step={safeStep} name={previewName} onCopyButtonPulse={onCopyButtonPulse} />
            )}
            {platform === 'windows' && (
              <WindowsScene step={safeStep} name={previewName} onCopyButtonPulse={onCopyButtonPulse} />
            )}
            {platform === 'iphone' && (
              <IphoneScene step={safeStep} name={previewName} onCopyButtonPulse={onCopyButtonPulse} />
            )}
            {platform === 'android' && (
              <AndroidScene step={safeStep} name={previewName} onCopyButtonPulse={onCopyButtonPulse} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Smooth Step Timing Bar */}
      <div className="h-[2.5px] w-full bg-slate-200/70 overflow-hidden">
        {isPlaying ? (
          <motion.div
            key={`bar-${platform}-${safeStep}-${cycleKey}`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: STEP_DURATION_MS / 1000, ease: 'linear' }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-[#007AFF]/85"
          />
        ) : (
          <div className="h-full w-full bg-slate-300/60" />
        )}
      </div>

      {/* Bottom Stage Controls & Restart */}
      <div className="px-3.5 py-2.5 bg-white border-t border-slate-200/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold text-[#007AFF] tabular-nums shrink-0">
            {safeStep + 1} / {totalSteps}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-semibold text-slate-800 truncate">{currentStep.title}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRestart}
            className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            title="Recommencer le tutoriel depuis le début"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Recommencer</span>
          </button>

          <div className="flex items-center gap-0.5 pl-1.5 border-l border-slate-200">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Étape précédente"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title={isPlaying ? 'Mettre en pause' : 'Lire'}
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Étape suivante"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
