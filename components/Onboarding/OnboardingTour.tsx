import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  CreditCard,
  FileDown,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Move,
  Palette,
  Printer,
  SkipForward,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  setActiveTab: (tab: string) => void;
  setPreviewMode: (mode: 'signature' | 'businessCard') => void;
}

type TourPlacement = 'center' | 'right' | 'left' | 'bottom';

interface TourStep {
  id: string;
  category: string;
  title: string;
  description: string;
  tip: string;
  tab?: string;
  previewMode?: 'signature' | 'businessCard';
  targetSelector?: string;
  secondaryTargetSelector?: string;
  placement: TourPlacement;
  stageTint: string;
  accentColor: string;
}

const LOYUS_MONOGRAM_PATH =
  'M26.48,76.73v-9.5c-5.64-2.84-10.71-7.66-13.45-13.38H0v-7.51h10.06c-2.07-8.25-.69-17.67,3.6-24.98,4.41-7.53,11.46-13.65,20.34-14.97v39.95h37.68c.59,0-.14,2.34-.25,2.72-.44,1.51-1.24,3.15-2,4.53-6.97,12.86-21.01,19.26-35.44,16.48v6.67h-7.52ZM26.48,46.33v-28.48c-7.4,5.49-11.07,13.59-10.49,22.85.11,1.79.46,4.04,1.29,5.63h9.2ZM26.48,53.85h-5.54c1.56,2.12,3.42,3.98,5.54,5.54v-5.54ZM59.71,53.85h-25.72v8.6c0,.51,4.38,1.06,5.04,1.1,8.09.48,15.93-3.24,20.68-9.7Z';

const CARD_SPRING = { type: 'spring' as const, stiffness: 220, damping: 30, mass: 1 };
const CURTAIN_DURATION_MS = 3400;
const OUTRO_DURATION_MS = 1900;

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    category: 'Vue d’ensemble',
    title: 'Votre atelier signature & carte en direct',
    description:
      'Modifiez vos informations à gauche, observez le rendu instantanément à droite. Une seule saisie génère à la fois votre signature mail HTML et votre carte de visite.',
    tip: 'Vous pouvez passer n’importe quelle étape ou quitter ce guide à tout instant.',
    tab: 'details',
    previewMode: 'signature',
    placement: 'center',
    stageTint: 'linear-gradient(135deg, rgba(0, 122, 255, 0.14) 0%, rgba(99, 102, 241, 0.10) 55%, rgba(236, 72, 153, 0.08) 100%)',
    accentColor: '#007AFF',
  },
  {
    id: 'presets',
    category: 'Sauvegardés',
    title: 'Démarrez en 3 secondes depuis une fiche',
    description:
      'L’onglet Sauvegardés contient déjà les fiches prêtes de la compagnie. Cliquez sur « Charger » sur votre nom ou celui d’un collègue pour pré-remplir toute la mise en page.',
    tip: 'Vous n’aurez plus qu’à ajuster un détail, un numéro ou votre photo.',
    tab: 'saved',
    previewMode: 'signature',
    targetSelector: '[data-tour="form-panel"]',
    secondaryTargetSelector: '[data-tour="tab-saved"]',
    placement: 'right',
    stageTint: 'linear-gradient(135deg, rgba(14, 165, 233, 0.15) 0%, rgba(0, 122, 255, 0.08) 100%)',
    accentColor: '#0284C7',
  },
  {
    id: 'details',
    category: 'Infos',
    title: 'Gardez uniquement les lignes utiles',
    description:
      'Activez ou masquez chaque champ en un clic, mettez en gras ou italique, personnalisez les labels et glissez les cartes pour réordonner votre signature.',
    tip: 'Les blocs essentiels s’adaptent aussi séparément sur la carte de visite.',
    tab: 'details',
    previewMode: 'signature',
    targetSelector: '[data-tour="form-panel"]',
    secondaryTargetSelector: '[data-tour="tab-details"]',
    placement: 'right',
    stageTint: 'linear-gradient(135deg, rgba(79, 70, 229, 0.13) 0%, rgba(124, 58, 237, 0.09) 100%)',
    accentColor: '#4F46E5',
  },
  {
    id: 'media',
    category: 'Médias & Logos',
    title: 'Photo, personas, bannières et logos',
    description:
      'Ajoutez votre photo ou un persona illustré (rond, arrondi ou carré), choisissez une bannière d’actualité animée ou créez la vôtre avec lien cliquable, et gérez vos logos partenaires.',
    tip: 'Tout est pensé pour rester net dans Gmail, Apple Mail et Outlook.',
    tab: 'images',
    previewMode: 'signature',
    targetSelector: '[data-tour="form-panel"]',
    secondaryTargetSelector: '[data-tour="tab-images"]',
    placement: 'right',
    stageTint: 'linear-gradient(135deg, rgba(236, 72, 153, 0.13) 0%, rgba(99, 102, 241, 0.10) 100%)',
    accentColor: '#DB2777',
  },
  {
    id: 'style',
    category: 'Style & Modèles',
    title: 'Couleurs officielles et mise en page libre',
    description:
      'Ajustez vos couleurs, typographie et taille globale dans Style, ou basculez dans Modèles pour choisir un agencement prédéfini ou tout placer librement à la souris.',
    tip: 'Astuce : le mode Custom débloque des règles et une grille magnétique.',
    tab: 'design',
    previewMode: 'signature',
    targetSelector: '[data-tour="form-panel"]',
    secondaryTargetSelector: '[data-tour="tab-design"]',
    placement: 'right',
    stageTint: 'linear-gradient(135deg, rgba(16, 185, 129, 0.13) 0%, rgba(2, 132, 199, 0.09) 100%)',
    accentColor: '#059669',
  },
  {
    id: 'businessCard',
    category: 'Carte de Visite',
    title: 'Passez de l’e-mail à la carte recto-verso',
    description:
      'En haut au centre, cliquez sur « Carte de Visite » : vos données créent instantanément une vraie carte recto-verso interactive. Éditez les textes au clic et déplacez librement les logos au verso.',
    tip: 'Regardez l’aperçu à droite : nous venons de basculer en mode Carte de Visite pour vous montrer.',
    tab: 'details',
    previewMode: 'businessCard',
    targetSelector: '[data-tour="preview-area"]',
    secondaryTargetSelector: '[data-tour="mode-toggle"]',
    placement: 'left',
    stageTint: 'linear-gradient(135deg, rgba(0, 122, 255, 0.14) 0%, rgba(245, 158, 11, 0.10) 100%)',
    accentColor: '#007AFF',
  },
  {
    id: 'exportPdf',
    category: 'Impression PDF',
    title: 'Exportez un PDF prêt pour l’imprimeur',
    description:
      'Lorsque vous êtes sur « Carte de Visite », le bouton lumineux « Exporter PDF » apparaît en haut. Choisissez vos repères d’impression (traits de coupe, fond perdu 3 mm) et téléchargez votre fichier haute définition.',
    tip: 'Recto typographique et verso couleur avec logo centré sont générés automatiquement.',
    tab: 'details',
    previewMode: 'businessCard',
    targetSelector: '[data-tour="export-pdf-button"]',
    placement: 'bottom',
    stageTint: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(234, 88, 12, 0.09) 100%)',
    accentColor: '#D97706',
  },
  {
    id: 'exportSignature',
    category: 'Installation',
    title: 'Copiez et installez votre signature en 1 clic',
    description:
      'Cliquez sur « Sauvegarder » en haut à droite pour enregistrer votre fiche, copier le code HTML fidèle à 100% et suivre le guide pas-à-pas pour Gmail, Apple Mail ou Outlook.',
    tip: 'Vos modifications restent sauvegardées automatiquement dans ce navigateur.',
    tab: 'details',
    previewMode: 'signature',
    targetSelector: '[data-tour="save-button"]',
    placement: 'bottom',
    stageTint: 'linear-gradient(135deg, rgba(0, 122, 255, 0.13) 0%, rgba(16, 185, 129, 0.10) 100%)',
    accentColor: '#007AFF',
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

type AttachSide = 'left' | 'top' | 'none';

function detectAttachSide(
  primary: SpotlightRect | null,
  secondary: SpotlightRect | null
): AttachSide {
  if (!primary || !secondary) return 'none';
  if (
    secondary.left < primary.left - 2 &&
    secondary.left + secondary.width <= primary.left + 32
  ) {
    return 'left';
  }
  if (
    secondary.top < primary.top - 2 &&
    secondary.top + secondary.height <= primary.top + 40 &&
    secondary.left >= primary.left + 2 &&
    secondary.left + secondary.width <= primary.left + primary.width - 2
  ) {
    return 'top';
  }
  return 'none';
}

/**
 * Builds ONE single continuous counter-clockwise (CCW) SVG path fusing the
 * primary panel and its attached tab/toggle into a seamless folder-tab shape.
 * Because it is strictly CCW, pairing it with a clockwise viewport rect inside
 * CSS `clip-path: path(...)` punches a razor-sharp cutout in all browsers while
 * preserving real `backdrop-filter: blur(...)` across 100% of the viewport.
 */
function buildUnifiedCutoutPathCCW(
  primary: SpotlightRect,
  secondary: SpotlightRect | null,
  side: AttachSide
): string {
  const px = primary.left;
  const py = primary.top;
  const pw = primary.width;
  const ph = primary.height;
  const R = Math.max(6, Math.min(16, pw / 4, ph / 4));

  if (side === 'left' && secondary) {
    const tx = Math.min(secondary.left, px - 10);
    const ty = Math.max(py, Math.min(py + ph - 24, secondary.top));
    const tb = Math.max(ty + 24, Math.min(py + ph, secondary.top + secondary.height));
    const neck = Math.max(8, px - tx);
    const r = Math.max(5, Math.min(14, neck / 2 - 1, (tb - ty) / 2 - 1));

    const topGap = ty - py;
    const botGap = py + ph - tb;
    const flushTop = topGap < 14;
    const flushBot = botGap < 14;

    const tyEff = flushTop ? py : ty;
    const tbEff = flushBot ? py + ph : tb;
    const Rtl = flushTop ? 0 : Math.min(R, topGap * 0.45);
    const cTop = flushTop ? 0 : Math.min(11, neck * 0.45, topGap * 0.45);
    const Rbl = flushBot ? 0 : Math.min(R, botGap * 0.45);
    const cBot = flushBot ? 0 : Math.min(11, neck * 0.45, botGap * 0.45);

    const startX = flushTop ? tx + r : px + Rtl;
    const segs: string[] = [`M ${startX.toFixed(1)},${py.toFixed(1)}`];

    if (!flushTop) {
      segs.push(
        `Q ${px.toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${(py + Rtl).toFixed(1)}`,
        `L ${px.toFixed(1)},${(ty - cTop).toFixed(1)}`,
        `Q ${px.toFixed(1)},${ty.toFixed(1)} ${(px - cTop).toFixed(1)},${ty.toFixed(1)}`,
        `L ${(tx + r).toFixed(1)},${ty.toFixed(1)}`
      );
    }

    segs.push(
      `Q ${tx.toFixed(1)},${tyEff.toFixed(1)} ${tx.toFixed(1)},${(tyEff + r).toFixed(1)}`,
      `L ${tx.toFixed(1)},${(tbEff - r).toFixed(1)}`,
      `Q ${tx.toFixed(1)},${tbEff.toFixed(1)} ${(tx + r).toFixed(1)},${tbEff.toFixed(1)}`
    );

    if (!flushBot) {
      segs.push(
        `L ${(px - cBot).toFixed(1)},${tb.toFixed(1)}`,
        `Q ${px.toFixed(1)},${tb.toFixed(1)} ${px.toFixed(1)},${(tb + cBot).toFixed(1)}`,
        `L ${px.toFixed(1)},${(py + ph - Rbl).toFixed(1)}`,
        `Q ${px.toFixed(1)},${(py + ph).toFixed(1)} ${(px + Rbl).toFixed(1)},${(py + ph).toFixed(1)}`
      );
    }

    segs.push(
      `L ${(px + pw - R).toFixed(1)},${(py + ph).toFixed(1)}`,
      `Q ${(px + pw).toFixed(1)},${(py + ph).toFixed(1)} ${(px + pw).toFixed(1)},${(py + ph - R).toFixed(1)}`,
      `L ${(px + pw).toFixed(1)},${(py + R).toFixed(1)}`,
      `Q ${(px + pw).toFixed(1)},${py.toFixed(1)} ${(px + pw - R).toFixed(1)},${py.toFixed(1)}`,
      `L ${startX.toFixed(1)},${py.toFixed(1)}`,
      'Z'
    );

    return segs.join(' ');
  }

  if (side === 'top' && secondary) {
    const ty = Math.min(secondary.top, py - 10);
    const tx = Math.max(px + R + 4, Math.min(px + pw - R - 28, secondary.left));
    const tr = Math.max(tx + 24, Math.min(px + pw - R - 4, secondary.left + secondary.width));
    const neckY = Math.max(8, py - ty);
    const r = Math.max(5, Math.min(13, neckY / 2 - 1, (tr - tx) / 2 - 1));
    const cLeft = Math.min(10, neckY * 0.45, (tx - (px + R)) * 0.45);
    const cRight = Math.min(10, neckY * 0.45, (px + pw - R - tr) * 0.45);

    return [
      `M ${(px + R).toFixed(1)},${py.toFixed(1)}`,
      `Q ${px.toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${(py + R).toFixed(1)}`,
      `L ${px.toFixed(1)},${(py + ph - R).toFixed(1)}`,
      `Q ${px.toFixed(1)},${(py + ph).toFixed(1)} ${(px + R).toFixed(1)},${(py + ph).toFixed(1)}`,
      `L ${(px + pw - R).toFixed(1)},${(py + ph).toFixed(1)}`,
      `Q ${(px + pw).toFixed(1)},${(py + ph).toFixed(1)} ${(px + pw).toFixed(1)},${(py + ph - R).toFixed(1)}`,
      `L ${(px + pw).toFixed(1)},${(py + R).toFixed(1)}`,
      `Q ${(px + pw).toFixed(1)},${py.toFixed(1)} ${(px + pw - R).toFixed(1)},${py.toFixed(1)}`,
      `L ${(tr + cRight).toFixed(1)},${py.toFixed(1)}`,
      `Q ${tr.toFixed(1)},${py.toFixed(1)} ${tr.toFixed(1)},${(py - cRight).toFixed(1)}`,
      `L ${tr.toFixed(1)},${(ty + r).toFixed(1)}`,
      `Q ${tr.toFixed(1)},${ty.toFixed(1)} ${(tr - r).toFixed(1)},${ty.toFixed(1)}`,
      `L ${(tx + r).toFixed(1)},${ty.toFixed(1)}`,
      `Q ${tx.toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${(ty + r).toFixed(1)}`,
      `L ${tx.toFixed(1)},${(py - cLeft).toFixed(1)}`,
      `Q ${tx.toFixed(1)},${py.toFixed(1)} ${(tx - cLeft).toFixed(1)},${py.toFixed(1)}`,
      `L ${(px + R).toFixed(1)},${py.toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  // Case 3: Single standalone rounded rect (CCW)
  return [
    `M ${(px + R).toFixed(1)},${py.toFixed(1)}`,
    `Q ${px.toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${(py + R).toFixed(1)}`,
    `L ${px.toFixed(1)},${(py + ph - R).toFixed(1)}`,
    `Q ${px.toFixed(1)},${(py + ph).toFixed(1)} ${(px + R).toFixed(1)},${(py + ph).toFixed(1)}`,
    `L ${(px + pw - R).toFixed(1)},${(py + ph).toFixed(1)}`,
    `Q ${(px + pw).toFixed(1)},${(py + ph).toFixed(1)} ${(px + pw).toFixed(1)},${(py + ph - R).toFixed(1)}`,
    `L ${(px + pw).toFixed(1)},${(py + R).toFixed(1)}`,
    `Q ${(px + pw).toFixed(1)},${py.toFixed(1)} ${(px + pw - R).toFixed(1)},${py.toFixed(1)}`,
    `L ${(px + R).toFixed(1)},${py.toFixed(1)}`,
    'Z',
  ].join(' ');
}

interface RectVelocity {
  left: number;
  top: number;
  width: number;
  height: number;
}

const ZERO_VEL: RectVelocity = { left: 0, top: 0, width: 0, height: 0 };

function rectDiff(a: SpotlightRect, b: SpotlightRect): number {
  return Math.max(
    Math.abs(a.left - b.left),
    Math.abs(a.top - b.top),
    Math.abs(a.width - b.width),
    Math.abs(a.height - b.height)
  );
}

function sameRect(a: SpotlightRect | null, b: SpotlightRect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return rectDiff(a, b) < 0.5;
}

function velSpeed(v: RectVelocity): number {
  return Math.max(Math.abs(v.left), Math.abs(v.top), Math.abs(v.width), Math.abs(v.height));
}

function stepSpringRect(
  curr: SpotlightRect,
  vel: RectVelocity,
  target: SpotlightRect,
  stiffness: number,
  damping: number,
  dt: number
): { rect: SpotlightRect; vel: RectVelocity } {
  const steps = dt > 0.012 ? 2 : 1;
  const h = dt / steps;
  let { left, top, width, height } = curr;
  let { left: vl, top: vt, width: vw, height: vh } = vel;

  for (let i = 0; i < steps; i++) {
    const al = (target.left - left) * stiffness - vl * damping;
    const at = (target.top - top) * stiffness - vt * damping;
    const aw = (target.width - width) * stiffness - vw * damping;
    const ah = (target.height - height) * stiffness - vh * damping;

    vl += al * h;
    vt += at * h;
    vw += aw * h;
    vh += ah * h;

    left += vl * h;
    top += vt * h;
    width += vw * h;
    height += vh * h;
  }

  return {
    rect: {
      left,
      top,
      width: Math.max(12, width),
      height: Math.max(12, height),
    },
    vel: { left: vl, top: vt, width: vw, height: vh },
  };
}

const StepIllustration: React.FC<{ stepId: string }> = ({ stepId }) => {
  switch (stepId) {
    case 'welcome':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-5">
          <div className="flex items-center gap-3 w-full max-w-[330px] justify-center">
            <motion.div
              animate={{ y: [0, -4, 0], rotate: [-1.5, 0, -1.5] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
              className="w-[152px] bg-white rounded-2xl p-2.5 border border-slate-200/90 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.18)]"
            >
              <div className="text-[8px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Signature Mail</div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#007AFF] to-indigo-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                  CE
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="h-2 w-16 rounded-full bg-slate-900" />
                  <div className="h-1.5 w-12 rounded-full bg-[#007AFF]" />
                </div>
              </div>
              <motion.div
                animate={{ scaleX: [0.85, 1, 0.85] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                className="mt-2 h-4 rounded-md bg-gradient-to-r from-[#007AFF]/15 to-indigo-500/15 border border-[#007AFF]/20 origin-left"
              />
            </motion.div>

            <div className="flex flex-col items-center gap-1 shrink-0">
              <motion.div
                animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.75, 1, 0.75] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="w-6 h-6 rounded-full bg-[#007AFF] text-white flex items-center justify-center shadow-md shadow-[#007AFF]/30"
              >
                <Layers size={12} />
              </motion.div>
            </div>

            <motion.div
              animate={{ y: [0, 4, 0], rotate: [1.5, 0, 1.5] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
              className="w-[126px] aspect-[85/55] rounded-xl bg-gradient-to-br from-[#007AFF] to-indigo-600 p-2.5 text-white shadow-[0_14px_30px_-10px_rgba(0,122,255,0.45)] border border-white/50 flex flex-col justify-between relative overflow-hidden"
            >
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                animate={{ x: [-60, 170] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
              />
              <div className="text-[8px] font-bold uppercase tracking-wider text-white/85">Carte 3D</div>
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="h-1.5 w-12 rounded-full bg-white" />
                  <div className="h-1 w-8 rounded-full bg-white/60" />
                </div>
                <CreditCard size={13} className="text-white/95" />
              </div>
            </motion.div>
          </div>
        </div>
      );

    case 'presets':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="relative w-[290px] h-[104px]">
            <motion.div
              animate={{ y: [0, -3, 0], rotate: [-2.5, -1.5, -2.5] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-x-6 top-1 h-16 rounded-2xl bg-white/75 border border-white shadow-sm backdrop-blur-sm"
            />
            <motion.div
              animate={{ y: [0, -2, 0] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.15 }}
              className="absolute inset-x-0 top-4 rounded-2xl bg-white p-3.5 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.18)] border border-slate-200/80 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200/70 text-[#0284C7] flex items-center justify-center shrink-0">
                  <FolderOpen size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">Association Exemple</div>
                  <div className="text-[11px] text-slate-500">9 fiches d’équipe prêtes</div>
                </div>
              </div>
              <motion.span
                animate={{ scale: [1, 1.07, 1] }}
                transition={{ duration: 1.7, repeat: Infinity }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[10px] font-bold shadow-sm shrink-0"
              >
                Charger
              </motion.span>
            </motion.div>
          </div>
        </div>
      );

    case 'details':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="w-[285px] space-y-2">
            {[
              { label: 'Nom & Fonction', bold: true, delay: 0, dir: 1 },
              { label: 'Téléphone & Bureau', bold: false, delay: 0.35, dir: -1 },
            ].map((row) => (
              <motion.div
                key={row.label}
                animate={{ y: [0, 3 * row.dir, 0] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: row.delay }}
                className="bg-white text-slate-900 rounded-xl px-3.5 py-2.5 shadow-[0_10px_25px_-10px_rgba(15,23,42,0.14)] border border-slate-200/80 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal size={13} className="text-indigo-500 shrink-0" />
                  <span className="text-xs font-bold truncate">{row.label}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded ${
                      row.bold ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    B
                  </span>
                  <div className="w-7 h-4 rounded-full bg-[#007AFF] p-0.5 flex justify-end">
                    <div className="w-3 h-3 rounded-full bg-white shadow-sm" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      );

    case 'media':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="w-[292px] bg-white rounded-2xl p-3.5 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.16)] border border-slate-200/80 space-y-2.5">
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ borderRadius: ['999px', '12px', '6px', '999px'] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="w-10 h-10 bg-gradient-to-br from-pink-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-sm"
              >
                <ImageIcon size={17} />
              </motion.div>
              <div className="flex-1 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-800">Rond · Arrondi · Carré</div>
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-slate-100 border border-slate-200" />
                  <span className="w-5 h-5 rounded-full bg-pink-50 border border-pink-200" />
                  <span className="w-5 h-5 rounded-full bg-indigo-50 border border-indigo-200" />
                </div>
              </div>
            </div>
            <div className="relative overflow-hidden h-7 w-full rounded-lg bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-800 px-3 flex items-center justify-between text-white">
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: [-50, 290] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
              />
              <span className="text-[10px] font-semibold relative z-10">Bannière Saison 2027</span>
              <span className="text-[9px] px-2 py-0.5 rounded bg-white text-slate-900 font-bold relative z-10">Lien</span>
            </div>
          </div>
        </div>
      );

    case 'style':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="w-[285px] flex items-center gap-3 bg-white rounded-2xl p-3.5 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.16)] border border-slate-200/80">
            <div className="flex flex-col gap-1.5 shrink-0">
              {['#007AFF', '#D4145A', '#509E2F'].map((col, idx) => (
                <motion.span
                  key={col}
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 2.6, repeat: Infinity, delay: idx * 0.8 }}
                  className="w-4 h-4 rounded-full border border-black/10 shadow-sm"
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <div className="flex-1 flex items-center gap-3 min-w-0">
              <motion.div
                animate={{ backgroundColor: ['#007AFF', '#D4145A', '#509E2F', '#007AFF'] }}
                transition={{ duration: 4.8, repeat: Infinity }}
                className="w-1.5 h-14 rounded-full shrink-0"
              />
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Palette size={13} className="text-slate-500" />
                    <span className="text-xs font-bold text-slate-900">Charte & Custom</span>
                  </div>
                  <motion.div
                    animate={{ x: [0, -4, 3, 0], y: [0, 3, -2, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-5 h-5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center"
                  >
                    <Move size={10} />
                  </motion.div>
                </div>
                <div className="h-2 w-28 rounded-full bg-slate-200" />
                <div className="h-2 w-20 rounded-full bg-slate-100" />
              </div>
            </div>
          </div>
        </div>
      );

    case 'businessCard':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-5" style={{ perspective: 900 }}>
          <div className="flex items-center gap-4">
            <motion.div
              animate={{
                rotateY: [-7, 5, -7],
                rotateX: [4, -4, 4],
                y: [0, -3, 0],
              }}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-[144px] aspect-[85/55] rounded-xl bg-white border border-slate-200/90 p-3 shadow-[0_18px_36px_-10px_rgba(15,23,42,0.22)] flex flex-col justify-between relative overflow-hidden"
            >
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-12 -skew-x-20 bg-gradient-to-r from-transparent via-blue-100/60 to-transparent"
                animate={{ x: [-60, 190] }}
                transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
              />
              <div className="flex items-center justify-between">
                <span className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Recto</span>
                <span className="w-2 h-2 rounded-full bg-[#007AFF]" />
              </div>
              <div className="space-y-1">
                <div className="h-2 w-20 rounded-full bg-slate-900" />
                <div className="h-1.5 w-14 rounded-full bg-[#007AFF]" />
                <div className="h-1 w-24 rounded-full bg-slate-200 mt-1" />
              </div>
            </motion.div>

            <motion.div
              animate={{
                rotateY: [7, -5, 7],
                rotateX: [-4, 4, -4],
                y: [0, 3, 0],
              }}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
              className="w-[144px] aspect-[85/55] rounded-xl bg-gradient-to-br from-[#007AFF] to-indigo-600 border border-white/40 p-3 shadow-[0_20px_38px_-10px_rgba(0,122,255,0.45)] flex flex-col justify-between text-white relative overflow-hidden"
            >
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-12 -skew-x-20 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                animate={{ x: [-60, 190] }}
                transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 1.5, delay: 0.4, ease: 'easeInOut' }}
              />
              <span className="text-[8px] font-bold uppercase tracking-wider text-white/80">Verso</span>
              <div className="flex items-center justify-center my-auto">
                <div className="w-8 h-8 rounded-lg bg-white/20 border border-white/30 flex items-center justify-center">
                  <svg className="w-4 h-4 fill-white" viewBox="0 0 76.62 76.62">
                    <path d={LOYUS_MONOGRAM_PATH} />
                  </svg>
                </div>
              </div>
              <span className="text-[8px] text-white/80 text-right font-medium">85 × 55 mm</span>
            </motion.div>
          </div>
        </div>
      );

    case 'exportPdf':
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="relative bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.18)] w-[290px] flex items-center justify-between gap-3">
            <div className="relative w-20 h-14 border border-dashed border-amber-400/90 rounded-lg bg-amber-50/40 flex items-center justify-center shrink-0">
              <span className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-slate-700" />
              <span className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-slate-700" />
              <span className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-slate-700" />
              <span className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-slate-700" />
              <Printer size={18} className="text-amber-600" />
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="text-xs font-bold text-slate-900">Planche Print HD</div>
              <div className="text-[10px] text-slate-500">Traits de coupe · Fond perdu 3 mm</div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-b from-white to-slate-50 border border-slate-200 text-[10px] font-bold text-slate-800 shadow-sm relative overflow-hidden">
                <motion.span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-7 -skew-x-20 bg-gradient-to-r from-transparent via-amber-200/60 to-transparent"
                  animate={{ x: [-30, 120] }}
                  transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
                />
                <FileDown size={11} className="text-amber-600 relative z-10" />
                <span className="relative z-10">Exporter PDF</span>
              </div>
            </div>
          </div>
        </div>
      );

    case 'exportSignature':
    default:
      return (
        <div className="relative w-full h-full flex items-center justify-center px-6">
          <div className="w-[290px] bg-white rounded-2xl p-3.5 shadow-[0_16px_35px_-12px_rgba(15,23,42,0.18)] border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
                <Copy size={17} />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">Copier HTML prêt</div>
                <div className="text-[11px] text-slate-500">Gmail · Apple Mail · Outlook</div>
              </div>
            </div>
            <motion.div
              animate={{ scale: [0.92, 1.1, 0.92] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/25 shrink-0"
            >
              <Check size={15} strokeWidth={2.75} />
            </motion.div>
          </div>
        </div>
      );
  }
};

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  isOpen,
  onClose,
  setActiveTab,
  setPreviewMode,
}) => {
  const [phase, setPhase] = useState<'curtain' | 'tour' | 'outro'>('curtain');
  const [curtainStage, setCurtainStage] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);
  const [secondaryRect, setSecondaryRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 800 }
  );

  const cardMouseX = useMotionValue(210);
  const cardMouseY = useMotionValue(120);
  const cardGlare = useTransform(
    [cardMouseX, cardMouseY],
    ([x, y]) =>
      `radial-gradient(circle 280px at ${x}px ${y}px, rgba(0, 122, 255, 0.08), rgba(255, 255, 255, 0) 70%)`
  );

  const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];

  const finishTour = useCallback(() => {
    setPreviewMode('signature');
    setActiveTab('details');
    onClose();
  }, [onClose, setActiveTab, setPreviewMode]);

  const startOutro = useCallback(() => {
    setPreviewMode('signature');
    setActiveTab('details');
    setPhase('outro');
  }, [setActiveTab, setPreviewMode]);

  const enterTourNow = useCallback(() => {
    setPhase('tour');
  }, []);

  const goToStep = useCallback((nextIdx: number) => {
    setStepIndex((prev) => {
      setDirection(nextIdx >= prev ? 1 : -1);
      return nextIdx;
    });
  }, []);

  const handleNext = useCallback(() => {
    if (phase === 'curtain') {
      setPhase('tour');
      return;
    }
    if (phase === 'outro') {
      finishTour();
      return;
    }
    if (stepIndex < TOUR_STEPS.length - 1) {
      setDirection(1);
      setStepIndex((prev) => prev + 1);
    } else {
      startOutro();
    }
  }, [phase, stepIndex, finishTour, startOutro]);

  const handlePrev = useCallback(() => {
    if (phase === 'tour' && stepIndex > 0) {
      setDirection(-1);
      setStepIndex((prev) => prev - 1);
    }
  }, [phase, stepIndex]);

  // Auto-close smoothly at the end of the celebratory outro animation
  useEffect(() => {
    if (!isOpen || phase !== 'outro') return;
    const tEnd = window.setTimeout(() => {
      onClose();
    }, OUTRO_DURATION_MS);
    return () => window.clearTimeout(tEnd);
  }, [isOpen, phase, onClose]);

  // Orchestrate 3.4s multi-beat dramatic opening before entering Step 1
  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
    setDirection(1);
    setPhase('curtain');
    setCurtainStage(0);

    const tStage1 = window.setTimeout(() => setCurtainStage(1), 950);
    const tStage2 = window.setTimeout(() => setCurtainStage(2), 2100);
    const tDone = window.setTimeout(() => setPhase('tour'), CURTAIN_DURATION_MS);

    return () => {
      window.clearTimeout(tStage1);
      window.clearTimeout(tStage2);
      window.clearTimeout(tDone);
    };
  }, [isOpen]);

  const [clickDemo, setClickDemo] = useState<{
    x: number;
    y: number;
    stage: 'approach' | 'press' | 'release';
  } | null>(null);

  // Sync workspace tab & preview mode cleanly when changing step
  // For the businessCard step, wait until the spotlight has framed the area,
  // then animate a live cursor click so the user sees the toggle pill slide over.
  useEffect(() => {
    if (!isOpen || phase !== 'tour') {
      setClickDemo(null);
      return;
    }

    if (currentStep.tab) {
      setActiveTab(currentStep.tab);
    }

    if (currentStep.id !== 'businessCard') {
      setClickDemo(null);
      if (currentStep.previewMode) {
        setPreviewMode(currentStep.previewMode);
      }
      return;
    }

    // Start in Signature Mail mode while spotlight & card frame PreviewArea + Mode Toggle
    setPreviewMode('signature');
    setClickDemo(null);

    const timers: number[] = [];

    const findVisibleBusinessCardButton = (): HTMLElement | null => {
      const candidates = Array.from(
        document.querySelectorAll('[data-tour="mode-toggle-business-card"]')
      ) as HTMLElement[];
      return (
        candidates.find((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }) || null
      );
    };

    // Beat 1 (560ms): spotlight & card have settled -> glide pointer onto "Carte de Visite"
    timers.push(
      window.setTimeout(() => {
        const btn = findVisibleBusinessCardButton();
        if (!btn) {
          setPreviewMode('businessCard');
          return;
        }
        const rect = btn.getBoundingClientRect();
        const targetX = Math.round(rect.left + rect.width * 0.54);
        const targetY = Math.round(rect.top + rect.height * 0.56);

        setClickDemo({ x: targetX, y: targetY, stage: 'approach' });

        // Beat 2 (+440ms): crisp click press + expanding ripple
        timers.push(
          window.setTimeout(() => {
            setClickDemo({ x: targetX, y: targetY, stage: 'press' });
          }, 440)
        );

        // Beat 3 (+560ms): trigger actual mode switch so the white pill slides right & card appears
        timers.push(
          window.setTimeout(() => {
            setClickDemo({ x: targetX, y: targetY, stage: 'release' });
            setPreviewMode('businessCard');
          }, 560)
        );

        // Beat 4 (+1220ms): fade pointer cleanly away
        timers.push(
          window.setTimeout(() => {
            setClickDemo(null);
          }, 1220)
        );
      }, 560)
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      setClickDemo(null);
    };
  }, [isOpen, phase, currentStep, setActiveTab, setPreviewMode]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, finishTour, handleNext, handlePrev]);

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));

    // Keep the last spotlight geometry intact while the outro iris opens outward
    if (phase === 'outro') return;

    if (phase !== 'tour' || !currentStep.targetSelector || currentStep.placement === 'center') {
      setSpotlightRect((prev) => (prev === null ? prev : null));
      setSecondaryRect((prev) => (prev === null ? prev : null));
      return;
    }

    let el = document.querySelector(currentStep.targetSelector) as HTMLElement | null;
    if ((!el || el.getBoundingClientRect().width === 0) && currentStep.id === 'exportPdf') {
      el = document.querySelector('[data-tour="mode-toggle"]') as HTMLElement | null;
    }

    if (!el) {
      setSpotlightRect((prev) => (prev === null ? prev : null));
      setSecondaryRect((prev) => (prev === null ? prev : null));
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setSpotlightRect((prev) => (prev === null ? prev : null));
      setSecondaryRect((prev) => (prev === null ? prev : null));
      return;
    }

    const pad = 4;
    const left = Math.max(3, r.left - pad);
    const top = Math.max(3, r.top - pad);
    const right = Math.min(vw - 3, r.right + pad);
    const bottom = Math.min(vh - 3, r.bottom + pad);
    const nextPrimary: SpotlightRect = {
      left,
      top,
      width: Math.max(28, right - left),
      height: Math.max(28, bottom - top),
    };
    setSpotlightRect((prev) => (sameRect(prev, nextPrimary) ? prev : nextPrimary));

    let nextSecondary: SpotlightRect | null = null;
    if (currentStep.secondaryTargetSelector) {
      const secEl = document.querySelector(currentStep.secondaryTargetSelector) as HTMLElement | null;
      if (secEl) {
        const sr = secEl.getBoundingClientRect();
        if (sr.width > 0 && sr.height > 0) {
          const secPad = 3;
          const sLeft = Math.max(3, sr.left - secPad);
          const sTop = Math.max(3, sr.top - secPad);
          const sRight = Math.min(vw - 3, sr.right + secPad);
          const sBottom = Math.min(vh - 3, sr.bottom + secPad);
          nextSecondary = {
            left: sLeft,
            top: sTop,
            width: Math.max(24, sRight - sLeft),
            height: Math.max(24, sBottom - sTop),
          };
        }
      }
    }
    setSecondaryRect((prev) => (sameRect(prev, nextSecondary) ? prev : nextSecondary));
  }, [phase, currentStep]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measureTarget();
    const raf = requestAnimationFrame(measureTarget);
    const t1 = window.setTimeout(measureTarget, 120);
    const t2 = window.setTimeout(measureTarget, 340);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, phase, stepIndex, measureTarget]);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const contourSvgRef = useRef<SVGSVGElement | null>(null);
  const contourPathRef = useRef<SVGPathElement | null>(null);
  const animStateRef = useRef<{
    primary: SpotlightRect | null;
    primaryVel: RectVelocity;
    secondary: SpotlightRect | null;
    secondaryVel: RectVelocity;
    side: AttachSide;
  }>({
    primary: null,
    primaryVel: { ...ZERO_VEL },
    secondary: null,
    secondaryVel: { ...ZERO_VEL },
    side: 'none',
  });

  // Critically-damped 60/120fps spring interpolation synced with CARD_SPRING (zero React re-renders per frame)
  useEffect(() => {
    if (!isOpen || phase === 'curtain') {
      animStateRef.current = {
        primary: null,
        primaryVel: { ...ZERO_VEL },
        secondary: null,
        secondaryVel: { ...ZERO_VEL },
        side: 'none',
      };
      return;
    }

    const isOutro = phase === 'outro';
    const targetPrimary: SpotlightRect | null = isOutro
      ? { left: -72, top: -72, width: viewport.w + 144, height: viewport.h + 144 }
      : spotlightRect;
    const targetSide: AttachSide = isOutro ? 'none' : detectAttachSide(spotlightRect, secondaryRect);
    const targetSecondary: SpotlightRect | null =
      isOutro || targetSide === 'none' ? null : secondaryRect;

    const applyDOM = (
      p: SpotlightRect | null,
      s: SpotlightRect | null,
      side: AttachSide,
      hideVeil = false
    ) => {
      const backdrop = backdropRef.current;
      const contourPath = contourPathRef.current;
      const contourSvg = contourSvgRef.current;
      if (!backdrop) return;

      if (hideVeil) {
        backdrop.style.visibility = 'hidden';
        if (contourSvg) contourSvg.style.opacity = '0';
        return;
      }

      backdrop.style.visibility = 'visible';

      if (!p) {
        backdrop.style.clipPath = 'none';
        if (contourPath) contourPath.setAttribute('d', '');
        if (contourSvg) contourSvg.style.opacity = '0';
        return;
      }

      const innerCCW = buildUnifiedCutoutPathCCW(p, s, side);
      const vw = viewport.w;
      const vh = viewport.h;
      backdrop.style.clipPath = `path("M 0,0 L ${vw},0 L ${vw},${vh} L 0,${vh} Z ${innerCCW}")`;
      if (contourPath) contourPath.setAttribute('d', innerCCW);
      if (contourSvg) contourSvg.style.opacity = isOutro ? '0' : '1';
    };

    if (!targetPrimary) {
      animStateRef.current = {
        primary: null,
        primaryVel: { ...ZERO_VEL },
        secondary: null,
        secondaryVel: { ...ZERO_VEL },
        side: 'none',
      };
      applyDOM(null, null, 'none');
      return;
    }

    const curr = animStateRef.current;
    // First spotlight appearing after centered welcome step: open gently from a slightly inset frame
    if (!curr.primary) {
      if (isOutro) {
        curr.primary = {
          left: viewport.w * 0.25,
          top: viewport.h * 0.25,
          width: viewport.w * 0.5,
          height: viewport.h * 0.5,
        };
      } else {
        const insetX = Math.min(28, targetPrimary.width * 0.08);
        const insetY = Math.min(28, targetPrimary.height * 0.08);
        curr.primary = {
          left: targetPrimary.left + insetX,
          top: targetPrimary.top + insetY,
          width: Math.max(24, targetPrimary.width - insetX * 2),
          height: Math.max(24, targetPrimary.height - insetY * 2),
        };
      }
      curr.primaryVel = { ...ZERO_VEL };
      curr.secondary = targetSecondary;
      curr.secondaryVel = { ...ZERO_VEL };
      curr.side = targetSide;
    }

    // If attachment side changed (e.g. left sidebar -> top toggle, or tab -> standalone button),
    // detach/reattach secondary cleanly so the silhouette never twists mid-flight while primary glides
    if (curr.side !== targetSide) {
      curr.side = targetSide;
      curr.secondary = targetSecondary;
      curr.secondaryVel = { ...ZERO_VEL };
    } else if (targetSecondary && !curr.secondary) {
      curr.secondary = targetSecondary;
      curr.secondaryVel = { ...ZERO_VEL };
    }

    const stiffness = isOutro ? 170 : 220;
    const damping = isOutro ? 26 : 30;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (!backdropRef.current) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = animStateRef.current;
      if (!st.primary) return;

      const nextP = stepSpringRect(
        st.primary,
        st.primaryVel,
        targetPrimary,
        stiffness,
        damping,
        dt
      );
      st.primary = nextP.rect;
      st.primaryVel = nextP.vel;

      if (targetSecondary && st.secondary) {
        const nextS = stepSpringRect(
          st.secondary,
          st.secondaryVel,
          targetSecondary,
          stiffness,
          damping,
          dt
        );
        st.secondary = nextS.rect;
        st.secondaryVel = nextS.vel;
      } else {
        st.secondary = targetSecondary;
        st.secondaryVel = { ...ZERO_VEL };
      }

      if (
        isOutro &&
        st.primary.left <= -4 &&
        st.primary.top <= -4 &&
        st.primary.left + st.primary.width >= viewport.w + 4 &&
        st.primary.top + st.primary.height >= viewport.h + 4
      ) {
        applyDOM(targetPrimary, null, 'none', true);
        return;
      }

      const pDone = rectDiff(st.primary, targetPrimary) < 0.35 && velSpeed(st.primaryVel) < 4;
      const sDone =
        !targetSecondary ||
        !st.secondary ||
        (rectDiff(st.secondary, targetSecondary) < 0.35 && velSpeed(st.secondaryVel) < 4);

      if (pDone && sDone) {
        st.primary = targetPrimary;
        st.primaryVel = { ...ZERO_VEL };
        st.secondary = targetSecondary;
        st.secondaryVel = { ...ZERO_VEL };
        applyDOM(targetPrimary, targetSecondary, targetSide, isOutro);
        return;
      }

      applyDOM(st.primary, st.secondary, targetSide);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, phase, spotlightRect, secondaryRect, viewport.w, viewport.h]);

  if (!isOpen) return null;

  const isMobile = viewport.w < 920;
  const cardWidth = Math.min(448, viewport.w - 24);
  const approxCardHeight = 452;

  // Always compute exact numeric coordinates so Framer Motion glides smoothly between EVERY step
  let cardPos = {
    x: Math.round((viewport.w - cardWidth) / 2),
    y: Math.round(isMobile ? Math.max(16, viewport.h - approxCardHeight - 16) : (viewport.h - approxCardHeight) / 2),
  };

  if (!isMobile && currentStep.placement !== 'center' && spotlightRect) {
    const gap = 24;
    let left = (viewport.w - cardWidth) / 2;
    let top = (viewport.h - approxCardHeight) / 2;

    if (currentStep.placement === 'right') {
      left = spotlightRect.left + spotlightRect.width + gap;
      if (left + cardWidth > viewport.w - 16) {
        left = Math.max(16, spotlightRect.left - cardWidth - gap);
      }
      top = Math.min(
        Math.max(92, spotlightRect.top + 24),
        Math.max(92, viewport.h - approxCardHeight - 16)
      );
    } else if (currentStep.placement === 'left') {
      left = spotlightRect.left - cardWidth - gap;
      if (left < 16) {
        left = Math.min(viewport.w - cardWidth - 16, spotlightRect.left + spotlightRect.width + gap);
      }
      top = Math.min(
        Math.max(92, spotlightRect.top + 56),
        Math.max(92, viewport.h - approxCardHeight - 16)
      );
    } else if (currentStep.placement === 'bottom') {
      left = Math.min(
        Math.max(16, spotlightRect.left + spotlightRect.width - cardWidth),
        viewport.w - cardWidth - 16
      );
      top = Math.min(
        spotlightRect.top + spotlightRect.height + gap,
        viewport.h - approxCardHeight - 16
      );
    }

    cardPos = {
      x: Math.round(left),
      y: Math.round(top),
    };
  }

  const isLastStep = stepIndex === TOUR_STEPS.length - 1;
  const curtainStatuses = [
    'Ouverture de votre espace créatif…',
    'Synchronisation Signature Mail & Carte 3D…',
    'Votre visite guidée est prête',
  ];

  return createPortal(
    <div
      className={`fixed inset-0 z-[140] select-none ${phase === 'outro' ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal={phase !== 'outro'}
      aria-label="Présentation guidée de Loyus Signature"
    >
      <AnimatePresence mode="wait">
        {phase === 'curtain' ? (
          /* ACTE I : SÉQUENCE D'OUVERTURE SPECTACULAIRE (3.4s) */
          <motion.div
            key="loyus-curtain"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            onClick={enterTourNow}
            className="fixed inset-0 z-[145] bg-[#F5F5F7]/95 backdrop-blur-3xl flex flex-col items-center justify-center p-6 overflow-hidden cursor-pointer"
          >
            {/* Halos liquides vivants */}
            <motion.div
              animate={{
                scale: [0.85, 1.22, 1.05],
                opacity: [0.35, 0.8, 0.6],
                x: [-20, 20, 0],
              }}
              transition={{ duration: 3.2, ease: 'easeInOut' }}
              className="pointer-events-none absolute w-[600px] h-[600px] rounded-full bg-[#007AFF]/20 blur-[120px]"
            />
            <motion.div
              animate={{
                scale: [1.15, 0.9, 1.1],
                x: [-40, 40, 10],
                y: [20, -25, 0],
              }}
              transition={{ duration: 3.4, ease: 'easeInOut' }}
              className="pointer-events-none absolute -bottom-24 -right-20 w-[480px] h-[480px] rounded-full bg-indigo-400/20 blur-[110px]"
            />
            <motion.div
              animate={{
                scale: [0.9, 1.15, 0.95],
                x: [30, -30, 0],
              }}
              transition={{ duration: 3.4, ease: 'easeInOut' }}
              className="pointer-events-none absolute -top-24 -left-20 w-[420px] h-[420px] rounded-full bg-pink-400/15 blur-[100px]"
            />

            {/* Cercles orbitaux architecturaux en arrière-plan */}
            <motion.div
              initial={{ opacity: 0, scale: 0.75, rotate: -30 }}
              animate={{ opacity: [0, 0.55, 0.35], scale: 1, rotate: 60 }}
              transition={{ duration: 3.3, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute w-[540px] h-[540px] rounded-full border border-dashed border-[#007AFF]/20"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.8, rotate: 20 }}
              animate={{ opacity: [0, 0.45, 0.25], scale: 1.08, rotate: -55 }}
              transition={{ duration: 3.3, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute w-[700px] h-[700px] rounded-full border border-slate-900/10"
            />

            {/* Cartes flottantes satellites en perspective douce */}
            <motion.div
              initial={{ opacity: 0, x: -90, y: 20, rotate: -14, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, y: [0, -10, 0], rotate: [-10, -7, -10], scale: 1 }}
              transition={{
                opacity: { duration: 0.7, delay: 0.5 },
                x: { type: 'spring', stiffness: 160, damping: 20, delay: 0.45 },
                y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
                rotate: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
              }}
              className="hidden md:flex flex-col justify-between pointer-events-none absolute left-[7%] xl:left-[12%] top-[28%] w-48 rounded-2xl bg-white/95 backdrop-blur-xl border border-white p-3.5 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.18)]"
            >
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-2">Signature Mail</div>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#007AFF] to-indigo-600 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-2 w-20 rounded-full bg-slate-900" />
                  <div className="h-1.5 w-14 rounded-full bg-[#007AFF]" />
                </div>
              </div>
              <div className="mt-3 h-5 w-full rounded-lg bg-[#007AFF]/10 border border-[#007AFF]/20" />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 90, y: -15, rotate: 14, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, y: [0, 10, 0], rotate: [9, 6, 9], scale: 1 }}
              transition={{
                opacity: { duration: 0.7, delay: 0.65 },
                x: { type: 'spring', stiffness: 160, damping: 20, delay: 0.6 },
                y: { duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 },
                rotate: { duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 },
              }}
              className="hidden md:flex flex-col justify-between pointer-events-none absolute right-[7%] xl:right-[12%] bottom-[26%] w-48 aspect-[85/55] rounded-2xl bg-gradient-to-br from-[#007AFF] to-indigo-600 border border-white/50 p-4 text-white shadow-[0_26px_65px_-14px_rgba(0,122,255,0.48)] overflow-hidden"
            >
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-12 -skew-x-20 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                initial={{ x: -70 }}
                animate={{ x: 240 }}
                transition={{ duration: 1.3, delay: 1.1, repeat: Infinity, repeatDelay: 1.2 }}
              />
              <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-white/85">
                <span>Carte 3D Recto-Verso</span>
                <CreditCard size={13} />
              </div>
              <div className="space-y-1">
                <div className="h-2 w-24 rounded-full bg-white" />
                <div className="h-1.5 w-14 rounded-full bg-white/70" />
              </div>
            </motion.div>

            {/* Bouton Passer l'intro */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                enterTourNow();
              }}
              className="absolute top-6 right-6 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white border border-slate-200/90 text-slate-600 hover:text-slate-900 text-xs font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Commencer la visite</span>
              <ArrowRight size={14} />
            </button>

            {/* Monogramme central + Onde de choc + Titre */}
            <div className="relative flex flex-col items-center text-center max-w-xl z-10">
              <div className="relative mb-9 flex items-center justify-center">
                <motion.div
                  initial={{ scale: 0.3, opacity: 0.95 }}
                  animate={{ scale: 3.4, opacity: 0 }}
                  transition={{ duration: 1.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute w-24 h-24 rounded-3xl border-2 border-[#007AFF]/60 pointer-events-none"
                />
                <motion.div
                  initial={{ scale: 0.4, opacity: 0.8 }}
                  animate={{ scale: 4.3, opacity: 0 }}
                  transition={{ duration: 1.8, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute w-24 h-24 rounded-full border border-indigo-500/45 pointer-events-none"
                />
                <motion.div
                  initial={{ scale: 0.5, opacity: 0.65 }}
                  animate={{ scale: 5.0, opacity: 0 }}
                  transition={{ duration: 2.1, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute w-24 h-24 rounded-full border border-pink-400/35 pointer-events-none"
                />

                {[...Array(20)].map((_, i) => {
                  const angle = (i / 20) * Math.PI * 2;
                  const distance = 82 + (i % 4) * 20;
                  return (
                    <motion.span
                      key={i}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
                      animate={{
                        x: Math.cos(angle) * distance,
                        y: Math.sin(angle) * distance,
                        scale: [0, 1.3, 0],
                        opacity: [0, 0.95, 0],
                      }}
                      transition={{ duration: 1.5, delay: 0.25 + (i % 5) * 0.06, ease: 'easeOut' }}
                      className={`absolute w-2 h-2 rounded-full pointer-events-none ${
                        i % 3 === 0 ? 'bg-[#007AFF]' : i % 3 === 1 ? 'bg-indigo-500' : 'bg-slate-900'
                      }`}
                    />
                  );
                })}

                <motion.div
                  initial={{ scale: 0.35, rotate: -22, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.1 }}
                  className="w-24 h-24 rounded-3xl bg-slate-900 text-white flex items-center justify-center shadow-[0_26px_65px_-12px_rgba(15,23,42,0.5)] ring-4 ring-white relative overflow-hidden"
                >
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-12 -skew-x-20 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                    initial={{ x: -60 }}
                    animate={{ x: 140 }}
                    transition={{ duration: 1.05, delay: 0.55, ease: 'easeInOut' }}
                  />
                  <svg className="w-14 h-14 fill-white relative z-10" viewBox="0 0 76.62 76.62">
                    <path d={LOYUS_MONOGRAM_PATH} />
                  </svg>
                </motion.div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-3.5"
              >
                <div className="text-xs font-bold uppercase tracking-[0.28em] text-[#007AFF]">
                  Loyus Signature · Studio Visuel
                </div>
                <h2 className="text-4xl sm:text-6xl font-neighbor font-black tracking-tight text-slate-900 leading-[0.94] relative overflow-hidden px-2 py-1">
                  Votre atelier créatif est prêt
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-24 -skew-x-20 bg-gradient-to-r from-transparent via-white/80 to-transparent"
                    initial={{ x: -120 }}
                    animate={{ x: 640 }}
                    transition={{ duration: 1.25, delay: 0.9, ease: 'easeInOut' }}
                  />
                </h2>
                <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto leading-relaxed">
                  Signatures mail HTML haute couture & cartes de visite recto-verso imprimables, synchronisées en temps réel.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.7 }}
                className="mt-8 flex flex-col items-center gap-2.5"
              >
                <div className="w-64 h-1.5 rounded-full bg-slate-200 overflow-hidden shadow-inner">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: (CURTAIN_DURATION_MS - 450) / 1000, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full w-full origin-left bg-gradient-to-r from-[#007AFF] via-indigo-500 to-sky-400 rounded-full"
                  />
                </div>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={curtainStage}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.22 }}
                    className="text-[11px] font-semibold text-slate-500 tracking-wide"
                  >
                    {curtainStatuses[curtainStage]}
                  </motion.span>
                </AnimatePresence>
              </motion.div>
            </div>
          </motion.div>
        ) : (
          /* ACTE II & III : TOUR INTERACTIF + OUVERTURE IRIS DIRECTE SUR L'ATELIER */
          <motion.div
            key="loyus-tour-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed inset-0 ${phase === 'outro' ? 'pointer-events-none' : ''}`}
          >
            {/* Voile foncé et légèrement flouté sur 100% de l'écran, découpé en une seule forme unifiée */}
            <div
              ref={backdropRef}
              aria-hidden="true"
              className={`fixed inset-0 bg-slate-950/65 backdrop-blur-[3px] will-change-[clip-path] ${
                phase === 'outro' ? 'pointer-events-none' : 'pointer-events-auto'
              }`}
            />

            {/* Un seul contour continu ultra-propre épousant exactement la forme unifiée (sans drop-shadow plein écran) */}
            <svg
              ref={contourSvgRef}
              className="fixed inset-0 w-full h-full pointer-events-none transition-opacity duration-200"
              viewBox={`0 0 ${viewport.w} ${viewport.h}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              style={{
                opacity: phase === 'tour' && spotlightRect ? 1 : 0,
              }}
            >
              <path
                ref={contourPathRef}
                d=""
                fill="none"
                stroke={currentStep.accentColor}
                strokeOpacity={0.95}
                strokeWidth={1.75}
                strokeLinejoin="round"
              />
            </svg>

            {/* Démonstration de clic animé sur le bouton "Carte de Visite" une fois cadré */}
            <AnimatePresence>
              {phase === 'tour' && clickDemo && (
                <motion.div
                  key="loyus-click-demo"
                  aria-hidden="true"
                  initial={{ opacity: 0, x: clickDemo.x + 42, y: clickDemo.y + 34, scale: 0.92 }}
                  animate={{
                    opacity: 1,
                    x: clickDemo.x,
                    y: clickDemo.y,
                    scale: clickDemo.stage === 'press' ? 0.84 : 1,
                  }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.22 } }}
                  transition={{
                    opacity: { duration: 0.2 },
                    x: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                    y: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                    scale: { duration: 0.12, ease: 'easeOut' },
                  }}
                  className="fixed top-0 left-0 z-[150] pointer-events-none"
                >
                  {/* Onde de clic lumineuse à la pointe du curseur */}
                  {(clickDemo.stage === 'press' || clickDemo.stage === 'release') && (
                    <motion.span
                      initial={{ scale: 0.25, opacity: 0.95 }}
                      animate={{ scale: 2.5, opacity: 0 }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute -top-4 -left-4 w-8 h-8 rounded-full border-2 border-[#007AFF] bg-[#007AFF]/20"
                    />
                  )}
                  {/* Curseur macOS net */}
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    className="-translate-x-[3px] -translate-y-[2px] drop-shadow-[0_6px_12px_rgba(15,23,42,0.38)]"
                  >
                    <path
                      d="M4 2.5L4 19.5L8.6 15.2L11.7 21.5L14.2 20.2L11.1 14L17.4 14L4 2.5Z"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                  </svg>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Carte Coachmark — glisse au même ressort critique que le projecteur (zéro double flou GPU) */}
            <AnimatePresence>
              {phase === 'tour' && (
                <motion.div
                  key="loyus-coachmark-card"
                  initial={{ opacity: 0, scale: 0.96, x: cardPos.x, y: cardPos.y + 12 }}
                  animate={{ opacity: 1, scale: 1, x: cardPos.x, y: cardPos.y }}
                  exit={{
                    opacity: 0,
                    scale: 0.96,
                    y: cardPos.y + 14,
                    transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
                  }}
                  transition={{
                    opacity: { duration: 0.22, ease: 'easeOut' },
                    scale: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
                    x: CARD_SPRING,
                    y: CARD_SPRING,
                  }}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    cardMouseX.set(e.clientX - rect.left);
                    cardMouseY.set(e.clientY - rect.top);
                  }}
                  style={{ width: `${cardWidth}px` }}
                  className="fixed top-0 left-0 z-[145] bg-white/[0.98] text-slate-900 rounded-3xl border border-white ring-1 ring-slate-900/10 shadow-[0_28px_80px_-18px_rgba(15,23,42,0.32)] overflow-hidden will-change-transform"
                >
                  {/* Reflet interactif suivant la souris */}
                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20"
                    style={{ background: cardGlare }}
                  />

                  {/* Barre de progression supérieure */}
                  <div className="h-1 w-full bg-slate-100 relative z-10">
                    <motion.div
                      className="h-full origin-left rounded-r-full"
                      style={{
                        background: `linear-gradient(90deg, #007AFF, ${currentStep.accentColor})`,
                      }}
                      initial={false}
                      animate={{ scaleX: (stepIndex + 1) / TOUR_STEPS.length }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>

                  {/* Scène d'illustration lumineuse sur fond clair */}
                  <div
                    className="relative h-[150px] overflow-hidden border-b border-slate-200/80 bg-white/80"
                    style={{ backgroundImage: currentStep.stageTint }}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 opacity-35"
                      style={{
                        backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.14) 1px, transparent 1px)',
                        backgroundSize: '16px 16px',
                      }}
                    />

                    {/* Barre supérieure : Monogramme + Compteur + Quitter */}
                    <div className="absolute top-3 left-4 right-3.5 z-20 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-sm shrink-0">
                          <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 76.62 76.62">
                            <path d={LOYUS_MONOGRAM_PATH} />
                          </svg>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-slate-800 tabular-nums truncate">
                          <span>
                            {stepIndex + 1} / {TOUR_STEPS.length}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">
                            ·
                          </span>
                          <span className="truncate" style={{ color: currentStep.accentColor }}>
                            {currentStep.category}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={finishTour}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-slate-700 hover:text-slate-900 text-[11px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        title="Quitter le tutoriel (Échap)"
                      >
                        <span>Quitter</span>
                        <X size={13} />
                      </button>
                    </div>

                    {/* Animation contextuelle de l'étape — fondu glissé fluide directionnel */}
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.div
                        key={currentStep.id}
                        initial={{ opacity: 0, x: direction * 20, scale: 0.99 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: direction * -20, scale: 0.99 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="w-full h-full pt-8 relative z-10"
                      >
                        <StepIllustration stepId={currentStep.id} />
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Corps éditorial blanc net ultra lisible */}
                  <div className="p-5 sm:p-6 space-y-3 relative z-10 bg-white overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={currentStep.id}
                        initial={{ opacity: 0, x: direction * 12 }}
                        animate={{
                          opacity: 1,
                          x: 0,
                          transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                        }}
                        exit={{
                          opacity: 0,
                          x: direction * -10,
                          transition: { duration: 0.1, ease: 'easeIn' },
                        }}
                        className="space-y-2.5"
                      >
                        <h3 className="text-xl font-neighbor font-black tracking-tight text-slate-900 leading-snug">
                          {currentStep.title}
                        </h3>
                        <p className="text-[13.5px] font-medium text-slate-700 leading-relaxed">
                          {currentStep.description}
                        </p>
                        <p className="text-xs font-medium text-slate-500 leading-snug pt-0.5 flex items-start gap-1.5">
                          <Compass size={13} className="shrink-0 mt-0.5 text-[#007AFF]" />
                          <span>{currentStep.tip}</span>
                        </p>
                      </motion.div>
                    </AnimatePresence>

                    {/* Points de navigation cliquables */}
                    <div className="flex items-center justify-center gap-1.5 pt-1.5">
                      {TOUR_STEPS.map((s, idx) => {
                        const active = idx === stepIndex;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => goToStep(idx)}
                            aria-label={`Aller à l'étape ${idx + 1} : ${s.title}`}
                            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                              active
                                ? 'w-7 bg-[#007AFF]'
                                : idx < stepIndex
                                  ? 'w-2 bg-slate-400 hover:bg-slate-600'
                                  : 'w-2 bg-slate-300 hover:bg-slate-400'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  {/* Barre d'actions inférieure */}
                  <div className="px-5 py-3.5 bg-white border-t border-slate-200/80 flex items-center justify-between gap-2 relative z-10">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <SkipForward size={13} />
                      <span>{isLastStep ? 'Terminer' : 'Passer l’étape'}</span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {stepIndex > 0 && (
                        <button
                          type="button"
                          onClick={handlePrev}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <ArrowLeft size={13} />
                          <span>Précédent</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleNext}
                        className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-lg shadow-slate-900/20 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span className="relative z-10">
                          {isLastStep ? 'C’est parti !' : stepIndex === 0 ? 'Découvrir l’atelier' : 'Suivant'}
                        </span>
                        {isLastStep ? <Check size={14} className="relative z-10" /> : <ArrowRight size={14} className="relative z-10" />}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Clôture sobre : le voile s'ouvre directement sur l'atelier vivant + discret sceau studio en bas */}
            {phase === 'outro' && (
              <div className="fixed inset-x-0 bottom-6 z-[150] flex justify-center px-4 pointer-events-none">
                <motion.button
                  key="loyus-outro-seal"
                  type="button"
                  onClick={finishTour}
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{
                    opacity: [0, 1, 1, 0],
                    y: [18, 0, 0, 10],
                    scale: [0.98, 1, 1, 0.99],
                  }}
                  transition={{
                    duration: (OUTRO_DURATION_MS - 180) / 1000,
                    delay: 0.14,
                    times: [0, 0.18, 0.78, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pointer-events-auto cursor-pointer inline-flex items-center gap-3 pl-3 pr-4 py-2.5 rounded-2xl bg-slate-950 text-white border border-white/10 shadow-[0_20px_44px_-14px_rgba(15,23,42,0.5)]"
                >
                  <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 fill-white" viewBox="0 0 76.62 76.62">
                      <path d={LOYUS_MONOGRAM_PATH} />
                    </svg>
                  </span>
                  <span className="flex items-center gap-2 text-left leading-none">
                    <span className="text-[13px] font-neighbor font-bold tracking-tight text-white">
                      À vous de jouer
                    </span>
                    <span aria-hidden="true" className="w-px h-3.5 bg-white/20" />
                    <span className="text-xs font-medium text-slate-400">
                      Guide disponible en haut
                    </span>
                  </span>
                </motion.button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};
