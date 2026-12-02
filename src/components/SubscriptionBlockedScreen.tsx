import React, { useState } from 'react';
import { Lock, LogOut, Mail, MessageCircle, RefreshCw } from 'lucide-react';
import FoxLogo from './FoxLogo';
import { buildWhatsAppLink } from '../lib/whatsapp';
import {
  SUPER_ADMIN_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_NUMBER,
} from '../lib/superAdmin';

interface SubscriptionBlockedScreenProps {
  atelierNom: string;
  statusLabel?: string;
  dateExpiration?: string | null;
  onRetryCheck: () => Promise<void> | void;
  onLogout: () => void;
}

export default function SubscriptionBlockedScreen({
  atelierNom,
  statusLabel = 'Abonnement en pause ou expiré',
  dateExpiration,
  onRetryCheck,
  onLogout,
}: SubscriptionBlockedScreenProps) {
  const [checking, setChecking] = useState(false);

  const supportMsg = `Bonjour SenServices Technology, je souhaite réactiver l'abonnement Fox Couture pour l'atelier « ${atelierNom} ».`;
  const whatsappUrl = buildWhatsAppLink(SUPPORT_WHATSAPP_NUMBER, supportMsg);
  const mailtoUrl = `mailto:${SUPER_ADMIN_EMAIL}?subject=${encodeURIComponent(
    `Réactivation abonnement Fox Couture - ${atelierNom}`
  )}&body=${encodeURIComponent(supportMsg)}`;

  const handleRetry = async () => {
    setChecking(true);
    try {
      await onRetryCheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#110F0E] text-[#191716] dark:text-[#F5F0EA] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white dark:bg-[#1B1816] rounded-[2rem] border border-stone-200/80 dark:border-white/10 shadow-[0_24px_70px_-20px_rgba(25,23,22,0.25)] p-7 sm:p-10 text-center space-y-6 animate-fox-pop">
        <div className="flex justify-center">
          <FoxLogo size="lg" lightText={false} />
        </div>

        <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 flex items-center justify-center text-rose-600 dark:text-rose-400">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
            {statusLabel}
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight">
            Accès temporairement suspendu
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            Votre abonnement est actuellement en pause ou expiré. Veuillez contacter le support{' '}
            <strong className="text-[#191716] dark:text-white">SenServices Technology</strong> pour le réactiver.
          </p>
        </div>

        <div className="rounded-2xl bg-[#FBF8F3] dark:bg-[#14110F] border border-stone-200/70 dark:border-white/10 p-4 text-xs space-y-1.5 text-left">
          <div className="flex justify-between gap-2">
            <span className="text-stone-500 dark:text-stone-400">Atelier concerné</span>
            <span className="font-bold text-[#191716] dark:text-[#F5F0EA]">{atelierNom}</span>
          </div>
          {dateExpiration && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-500 dark:text-stone-400">Date d&apos;échéance</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400 tabular">{dateExpiration}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-stone-500 dark:text-stone-400">Téléphone / WhatsApp</span>
            <a
              href={`tel:${SUPPORT_WHATSAPP_NUMBER}`}
              className="font-bold text-[#191716] dark:text-[#F5F0EA] tabular hover:text-[#F05A22]"
            >
              {SUPPORT_PHONE_DISPLAY}
            </a>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-stone-500 dark:text-stone-400">Email support</span>
            <span className="font-semibold text-[#F05A22]">{SUPER_ADMIN_EMAIL}</span>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-2xl bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>Contacter le support sur WhatsApp</span>
          </a>

          <a
            href={mailtoUrl}
            className="w-full py-2.5 px-4 rounded-2xl bg-[#FBF8F3] dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 hover:border-[#F05A22]/50 text-[#191716] dark:text-[#F5F0EA] font-semibold text-xs flex items-center justify-center gap-2 transition"
          >
            <Mail className="w-4 h-4 text-[#F05A22]" />
            <span>Envoyer un email ({SUPER_ADMIN_EMAIL})</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleRetry}
              disabled={checking}
              className="py-2.5 px-3 rounded-xl bg-white dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-[#2E2925] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#F05A22] ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Vérification...' : 'Vérifier mon statut'}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="py-2.5 px-3 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-stone-700 dark:text-stone-200 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
