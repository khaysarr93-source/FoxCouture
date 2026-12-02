import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  Box,
  Calendar,
  Check,
  Cloud,
  Crown,
  Layers,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Ruler,
  Scissors,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import FoxLogo from './FoxLogo';
import { useTheme } from '../lib/theme';
import {
  BillingCycle,
  LANDING_PLANS,
  LandingPlanId,
} from '../lib/pricingPlans';
import { buildWhatsAppLink } from '../lib/whatsapp';
import {
  SUPER_ADMIN_EMAIL,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_WHATSAPP_NUMBER,
} from '../lib/superAdmin';

interface LandingPageProps {
  onGoToLogin: () => void;
  onStartRegister: (plan?: LandingPlanId, cycle?: BillingCycle) => void;
}

export default function LandingPage({
  onGoToLogin,
  onStartRegister,
}: LandingPageProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('mensuel');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const whatsappContactUrl = buildWhatsAppLink(
    SUPPORT_WHATSAPP_NUMBER,
    "Bonjour SenServices Technology, je souhaite en savoir plus sur Fox'Couture pour mon atelier de couture."
  );

  const features = [
    {
      icon: Ruler,
      title: 'Carnet de Mesures Digital',
      desc: "Historique complet des mensurations par client, réutilisable et ajustable à chaque nouvelle tenue sans jamais perdre une fiche papier.",
      tag: 'Sur-mesure',
    },
    {
      icon: Scissors,
      title: 'Commandes & Essayages',
      desc: "Suivi clair des étapes (En coupe, En couture, Essayage, Livré) avec tableau Kanban et dates de livraison sous contrôle.",
      tag: 'Production',
    },
    {
      icon: Box,
      title: 'Stock & Tissus',
      desc: "Suivi précis de vos rouleaux de bazin, soie, wax et fournitures avec alertes automatiques de stock bas avant la rupture.",
      tag: 'Inventaire',
    },
    {
      icon: Wallet,
      title: 'Caisse, Factures & Acomptes',
      desc: "Suivi des avances, restes à payer, reçus clients et clôture de caisse quotidienne en Espèces, Wave, Orange Money ou CB.",
      tag: 'Encaissements',
    },
    {
      icon: Users,
      title: 'Équipe & Tailleurs',
      desc: "Répartition du travail par couturier, coupeur ou vendeur avec accès sécurisés par rôle et suivi de charge en atelier.",
      tag: 'Collaboration',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#110F0E] text-[#191716] dark:text-[#F5F0EA] font-sans transition-colors duration-200 selection:bg-[#F05A22]/20">
      {/* ========================================================
          1. BARRE DE NAVIGATION FIXE EN HAUT
         ======================================================== */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#FBF8F3]/85 dark:bg-[#110F0E]/85 backdrop-blur-xl border-b border-stone-200/70 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4">
          <a
            href="#hero"
            className="flex items-center focus:outline-none"
            aria-label="Fox'Couture Accueil"
          >
            <FoxLogo size="md" lightText={resolvedTheme === 'dark'} />
          </a>

          {/* Liens d'ancrage Desktop */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-bold text-stone-600 dark:text-stone-300">
            <a
              href="#fonctionnalites"
              className="hover:text-[#F05A22] transition-colors"
            >
              Fonctionnalités
            </a>
            <a
              href="#forfaits"
              className="hover:text-[#F05A22] transition-colors"
            >
              Forfaits
            </a>
            <a
              href="#contact"
              className="hover:text-[#F05A22] transition-colors"
            >
              Contact
            </a>
          </nav>

          {/* Actions Droite */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-full bg-white/90 dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 flex items-center justify-center text-stone-700 dark:text-[#F2B866] hover:border-[#F05A22]/50 transition cursor-pointer"
              title={
                resolvedTheme === 'dark'
                  ? 'Passer en mode clair'
                  : 'Passer en mode sombre'
              }
              aria-label={
                resolvedTheme === 'dark'
                  ? 'Passer en mode clair'
                  : 'Passer en mode sombre'
              }
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onGoToLogin}
              className="btn-fox-ghost !py-2 !px-4 text-xs font-bold"
            >
              Se connecter
            </button>

            <button
              type="button"
              onClick={() => onStartRegister('pro', billingCycle)}
              className="btn-fox-primary !py-2.5 !px-4 text-xs font-bold"
            >
              <span>Essai gratuit 15 jours</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Contrôles Mobile */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-full bg-white dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 flex items-center justify-center text-stone-700 dark:text-[#F2B866] cursor-pointer"
              aria-label="Changer de thème"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="w-9 h-9 rounded-xl bg-white dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 flex items-center justify-center cursor-pointer"
              aria-label="Menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Menu Mobile Déroulant */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-[#1B1816] border-t border-stone-200/80 dark:border-white/10 px-5 py-4 space-y-3 animate-fox-pop">
            <div className="flex flex-col gap-2 text-sm font-bold">
              <a
                href="#fonctionnalites"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#F05A22]"
              >
                Fonctionnalités
              </a>
              <a
                href="#forfaits"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#F05A22]"
              >
                Forfaits
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-[#F05A22]"
              >
                Contact
              </a>
            </div>
            <div className="pt-2 border-t border-stone-100 dark:border-white/10 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onGoToLogin();
                }}
                className="w-full py-2.5 rounded-xl border border-stone-200 dark:border-white/15 text-xs font-bold cursor-pointer"
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartRegister('pro', billingCycle);
                }}
                className="w-full btn-fox-primary !py-2.5 text-xs font-bold"
              >
                Essai gratuit 15 jours
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ========================================================
          2. SECTION HÉRO
         ======================================================== */}
      <section
        id="hero"
        className="relative overflow-hidden pt-28 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8"
      >
        {/* Halos lumineux de marque */}
        <div className="pointer-events-none absolute -top-24 right-0 w-[420px] h-[420px] rounded-full bg-[#F05A22]/15 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -left-24 w-[340px] h-[340px] rounded-full bg-[#F2B866]/15 blur-3xl" />

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Colonne Gauche : Message & CTA */}
          <div className="lg:col-span-6 space-y-6 animate-fox-in">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-extrabold uppercase tracking-[0.14em] bg-[#191716] dark:bg-[#231F1C] text-[#F2B866] border border-[#F2B866]/30 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#F05A22]" />
              Haute Confection · Gestion Tout-en-Un
            </span>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold font-display tracking-tight leading-[1.08] text-[#191716] dark:text-[#F5F0EA]">
              Pilotez votre maison de couture avec{' '}
              <span className="text-gradient-fox">élégance.</span>
            </h1>

            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
              Fiches de mesures clients, suivi des commandes et essayages,
              gestion des tissus, facturation et relances réunies dans un seul
              espace.
            </p>

            {/* Boutons d'action */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onStartRegister('pro', billingCycle)}
                className="btn-fox-primary !py-3.5 !px-6 text-sm font-bold"
              >
                <span>Créer mon atelier (15j d&apos;essai)</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onGoToLogin}
                className="btn-fox-ghost !py-3.5 !px-6 text-sm font-bold justify-center"
              >
                Se connecter
              </button>
            </div>

            {/* Points de réassurance rapides */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-500" />
                Aucune carte bancaire requise
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-500" />
                Atelier opérationnel en 30 secondes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-500" />
                Compatible Mobile, Tablette & PC
              </span>
            </div>
          </div>

          {/* Colonne Droite : Aperçu Visuel Moderne de l'Interface Fox'Couture */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-[2rem] bg-gradient-to-br from-[#231f1c] via-[#161412] to-[#0f0d0c] p-4 sm:p-5 shadow-[0_30px_80px_-20px_rgba(25,23,22,0.45)] border border-white/10 overflow-hidden">
              <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#F05A22]/25 blur-3xl pointer-events-none" />
              <div className="absolute -left-12 -bottom-12 w-44 h-44 rounded-full bg-[#F2B866]/15 blur-3xl pointer-events-none" />

              {/* Fenêtre Mockup App */}
              <div className="relative z-10 rounded-2xl bg-[#FBF8F3] dark:bg-[#171412] border border-white/15 overflow-hidden shadow-inner">
                {/* Topbar Mockup */}
                <div className="flex items-center justify-between px-4 py-3 bg-[#161412] text-white border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <img
                      src="/logo-fox.svg"
                      alt="Fox Couture"
                      className="w-6 h-6 rounded-md"
                    />
                    <span className="text-xs font-extrabold font-display tracking-tight">
                      Fox&apos;<span className="text-[#FF8A52]">Couture</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Cloud Synchronisé
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#F05A22]/20 text-[#FF8A52] flex items-center justify-center">
                      <Bell className="w-3 h-3" />
                    </span>
                  </div>
                </div>

                {/* Corps Mockup (Sidebar + Contenu) */}
                <div className="grid grid-cols-12 min-h-[300px]">
                  {/* Mini Sidebar */}
                  <div className="hidden sm:flex sm:col-span-4 bg-[#1B1816] text-stone-300 p-3 flex-col justify-between border-r border-white/5">
                    <div className="space-y-1.5 text-[11px] font-semibold">
                      <div className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#FF7A3D] to-[#F05A22] text-white flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5" />
                        <span>Tableau de bord</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-xl text-stone-400 flex items-center gap-2">
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Clients & mesures</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-xl text-stone-400 flex items-center gap-2">
                        <Scissors className="w-3.5 h-3.5" />
                        <span>Commandes</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-xl text-stone-400 flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Essayages</span>
                      </div>
                      <div className="px-2.5 py-1.5 rounded-xl text-stone-400 flex items-center gap-2">
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Caisse & Wave/OM</span>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/5 border border-[#F2B866]/25 p-2.5">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#F2B866] block">
                        PLAN PRO · ESSAI
                      </span>
                      <span className="text-[10px] text-stone-300">
                        15 jours gratuits
                      </span>
                    </div>
                  </div>

                  {/* Contenu aperçu */}
                  <div className="col-span-12 sm:col-span-8 p-4 space-y-3 bg-[#FBF8F3] dark:bg-[#14110F]">
                    {/* Mini KPIs */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl bg-[#191716] text-white p-3 border border-white/10">
                        <span className="text-[10px] text-stone-400 block">
                          Encaissements
                        </span>
                        <span className="text-sm font-extrabold font-display text-[#F2B866] tabular">
                          1 245 000 F
                        </span>
                      </div>
                      <div className="rounded-2xl bg-white dark:bg-[#1E1A18] p-3 border border-stone-200/80 dark:border-white/10">
                        <span className="text-[10px] text-stone-500 block">
                          Commandes actives
                        </span>
                        <span className="text-sm font-extrabold font-display text-[#191716] dark:text-[#F5F0EA] tabular">
                          18 tenues
                        </span>
                      </div>
                    </div>

                    {/* Carte Commande Kanban */}
                    <div className="rounded-2xl bg-white dark:bg-[#1E1A18] p-3 border border-stone-200/80 dark:border-white/10 space-y-2 shadow-xs">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-extrabold text-[#191716] dark:text-white">
                            Boubou brodé col royal
                          </p>
                          <p className="text-[10px] text-stone-500">
                            Aminata Fall · Tailleur : Modou Sarr
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FCECE4] dark:bg-[#F05A22]/20 text-[#C84B18] dark:text-[#FF9E70]">
                          En coupe
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 text-center pt-1">
                        {[
                          ['Épaule', '46'],
                          ['Poitrine', '104'],
                          ['Longueur', '142'],
                          ['Manche', '62'],
                        ].map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-lg bg-[#FBF8F3] dark:bg-[#14110F] py-1 border border-stone-200/60 dark:border-white/5"
                          >
                            <span className="text-[8px] text-stone-400 block">
                              {k}
                            </span>
                            <span className="text-[10px] font-extrabold tabular">
                              {v} cm
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Relance WhatsApp + Stock bas */}
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#FF7A3D] to-[#F05A22] text-white p-3">
                      <div>
                        <p className="text-[11px] font-extrabold">
                          Rappel essayage & solde
                        </p>
                        <p className="text-[10px] text-white/85">
                          Reste 35 000 FCFA · Envoi 1 clic
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-white text-[#191716] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0">
                        <MessageCircle className="w-3 h-3 text-[#25D366] fill-[#25D366]" />
                        WhatsApp
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          3. SECTION FONCTIONNALITÉS CLÉS
         ======================================================== */}
      <section
        id="fonctionnalites"
        className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-stone-200/70 dark:border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F05A22]">
              Fonctionnalités Clés
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-display tracking-tight">
              Tout votre atelier de couture, sans cahiers perdus ni oublis.
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              Conçu spécialement pour les maisons de couture africaines et
              européennes, du premier essayage jusqu&apos;à la livraison finale.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="card-fox p-6 sm:p-7 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="w-11 h-11 rounded-2xl bg-[#FFEDE5] dark:bg-[#F05A22]/20 text-[#F05A22] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300">
                        {feat.tag}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-extrabold font-display tracking-tight">
                        {feat.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* 6ème carte CTA harmonieuse */}
            <div className="rounded-3xl p-6 sm:p-7 bg-gradient-to-br from-[#231f1c] via-[#161412] to-[#0f0d0c] text-white border border-white/10 flex flex-col justify-between gap-6 shadow-lg">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F2B866] bg-white/10 px-2.5 py-1 rounded-full">
                  <Crown className="w-3 h-3" /> Prêt à démarrer ?
                </span>
                <h3 className="text-xl font-extrabold font-display leading-snug">
                  Digitalisez votre atelier dès aujourd&apos;hui.
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Testez gratuitement toutes les fonctionnalités pendant 15
                  jours et centralisez vos clients dans le cloud.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartRegister('pro', billingCycle)}
                className="btn-fox-primary w-full text-xs font-bold"
              >
                <span>Démarrer mon essai gratuit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================
          4. SECTION FORFAITS (MENSUEL / ANNUEL)
         ======================================================== */}
      <section
        id="forfaits"
        className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 border-t border-stone-200/70 dark:border-white/10 bg-white/50 dark:bg-[#141210]"
      >
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F05A22]">
              Tarifs Transparents · FCFA
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-display tracking-tight">
              Des forfaits adaptés à la taille de votre atelier.
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400">
              Commencez avec <strong>15 jours d&apos;essai gratuit</strong>, sans
              engagement. Économisez sur la facturation annuelle.
            </p>

            {/* Sélecteur Mensuel / Annuel avec badge 2 mois offerts */}
            <div className="pt-2 flex flex-col items-center gap-2.5">
              <div className="inline-flex items-center p-1.5 rounded-full bg-[#EFEAE1] dark:bg-[#231F1C] border border-stone-200/80 dark:border-white/10 shadow-xs">
                <button
                  type="button"
                  onClick={() => setBillingCycle('mensuel')}
                  className={`px-5 py-2 rounded-full text-xs font-extrabold transition cursor-pointer ${
                    billingCycle === 'mensuel'
                      ? 'bg-[#191716] dark:bg-[#F05A22] text-white shadow-xs'
                      : 'text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white'
                  }`}
                >
                  Mensuel
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annuel')}
                  className={`px-5 py-2 rounded-full text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
                    billingCycle === 'annuel'
                      ? 'bg-[#191716] dark:bg-[#F05A22] text-white shadow-xs'
                      : 'text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white'
                  }`}
                >
                  <span>Annuel</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#F2B866] text-[#191716]">
                    2 mois offerts
                  </span>
                </button>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                10 mois payés pour 12 mois d&apos;accès sur tous les forfaits annuels
              </span>
            </div>
          </div>

          {/* Grille des 3 cartes de forfaits */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {LANDING_PLANS.map((plan) => {
              const isPro = Boolean(plan.popular);
              const price =
                billingCycle === 'mensuel'
                  ? plan.monthlyPrice
                  : plan.annualPrice;
              const periodLabel = billingCycle === 'mensuel' ? '/ mois' : '/ an';

              return (
                <div
                  key={plan.id}
                  className={`relative rounded-[2rem] p-7 sm:p-8 flex flex-col justify-between gap-7 transition-transform duration-300 hover:-translate-y-1 ${
                    isPro
                      ? 'bg-gradient-to-br from-[#231f1c] via-[#161412] to-[#0f0d0c] text-white border-2 border-[#F05A22] shadow-[0_24px_60px_-20px_rgba(240,90,34,0.45)]'
                      : 'card-fox'
                  }`}
                >
                  {plan.badge && (
                    <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-gradient-to-r from-[#FF7A3D] to-[#F05A22] text-white shadow-md whitespace-nowrap">
                      {plan.badge}
                    </span>
                  )}

                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <h3
                        className={`text-xl font-extrabold font-display ${
                          isPro
                            ? 'text-white'
                            : 'text-[#191716] dark:text-[#F5F0EA]'
                        }`}
                      >
                        {plan.name}
                      </h3>
                      <p
                        className={`text-xs leading-relaxed ${
                          isPro
                            ? 'text-stone-300'
                            : 'text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        {plan.tagline}
                      </p>
                    </div>

                    <div className="space-y-1 pt-1">
                      <div className="flex items-baseline gap-2 flex-wrap tabular">
                        <span
                          className={`text-3xl sm:text-4xl font-extrabold font-display ${
                            isPro
                              ? 'text-[#F2B866]'
                              : 'text-[#191716] dark:text-[#F5F0EA]'
                          }`}
                        >
                          {price.toLocaleString('fr-FR')} FCFA
                        </span>
                        <span
                          className={`text-xs font-bold ${
                            isPro ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          {periodLabel}
                        </span>
                      </div>

                      {billingCycle === 'annuel' ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="line-through text-stone-400 tabular">
                            {plan.annualOriginalPrice.toLocaleString('fr-FR')} FCFA
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isPro
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            2 mois offerts
                          </span>
                        </div>
                      ) : (
                        <p
                          className={`text-[11px] ${
                            isPro ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          Ou {plan.annualPrice.toLocaleString('fr-FR')} FCFA / an (2 mois offerts)
                        </p>
                      )}
                    </div>

                    <ul
                      className={`space-y-3 pt-4 border-t ${
                        isPro
                          ? 'border-white/10'
                          : 'border-stone-100 dark:border-white/10'
                      }`}
                    >
                      {plan.features.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-xs sm:text-sm"
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                              isPro
                                ? 'bg-[#F05A22]/25 text-[#FF8A52]'
                                : 'bg-[#FFEDE5] dark:bg-[#F05A22]/20 text-[#F05A22]'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                          <span
                            className={
                              isPro
                                ? 'text-stone-200'
                                : 'text-stone-700 dark:text-stone-300'
                            }
                          >
                            {item}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => onStartRegister(plan.id, billingCycle)}
                      className={`w-full py-3.5 px-5 rounded-2xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ${
                        isPro
                          ? 'btn-fox-primary'
                          : 'bg-[#191716] dark:bg-[#2A2421] hover:bg-[#F05A22] dark:hover:bg-[#F05A22] text-white'
                      }`}
                    >
                      <span>Choisir ce forfait</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <p
                      className={`text-center text-[10px] font-semibold ${
                        isPro ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      15 jours d&apos;essai gratuit inclus
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ========================================================
          5. PIED DE PAGE (FOOTER & CONTACT)
         ======================================================== */}
      <footer
        id="contact"
        className="bg-[#161412] text-white border-t border-white/10 pt-14 pb-10 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          {/* 3 Avantages clés */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pb-10 border-b border-white/10">
            <div className="flex items-start gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="w-10 h-10 rounded-xl bg-[#F05A22]/20 text-[#FF8A52] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Accès Web & Mobile
                </h4>
                <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                  Consultez vos mesures et commandes depuis votre téléphone,
                  tablette ou ordinateur.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                <Cloud className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Données sécurisées dans le Cloud
                </h4>
                <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                  Vos clients, mensurations et paiements restent sauvegardés et
                  synchronisés en continu.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 bg-white/5 border border-white/10 rounded-2xl p-4">
              <span className="w-10 h-10 rounded-xl bg-[#F2B866]/20 text-[#F2B866] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">
                  Support technique local
                </h4>
                <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                  Accompagnement réactif par l&apos;équipe SenServices Technology
                  sur WhatsApp et email.
                </p>
              </div>
            </div>
          </div>

          {/* Colonnes Footer */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5 space-y-3">
              <FoxLogo size="md" lightText={true} />
              <p className="text-xs text-stone-400 leading-relaxed max-w-sm">
                La plateforme de référence pour gérer votre atelier de couture
                moderne : mesures digitales, production, stocks et facturation.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-stone-400 text-[10px]">
                Navigation
              </p>
              <div className="flex flex-col gap-2 text-stone-300 font-semibold">
                <a href="#fonctionnalites" className="hover:text-[#FF8A52]">
                  Fonctionnalités
                </a>
                <a href="#forfaits" className="hover:text-[#FF8A52]">
                  Forfaits
                </a>
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="text-left hover:text-[#FF8A52] cursor-pointer"
                >
                  Se connecter
                </button>
                <button
                  type="button"
                  onClick={() => onStartRegister('pro', billingCycle)}
                  className="text-left text-[#FF8A52] hover:underline cursor-pointer"
                >
                  Créer mon atelier (15j gratuits)
                </button>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-stone-400 text-[10px]">
                Contact & Support
              </p>
              <div className="space-y-2.5">
                <a
                  href={`tel:${SUPPORT_WHATSAPP_NUMBER}`}
                  className="flex items-center gap-2 text-stone-200 hover:text-white font-bold tabular"
                >
                  <Phone className="w-4 h-4 text-[#F05A22]" />
                  <span>{SUPPORT_PHONE_DISPLAY}</span>
                </a>
                <a
                  href={`mailto:${SUPER_ADMIN_EMAIL}`}
                  className="flex items-center gap-2 text-stone-300 hover:text-white"
                >
                  <Mail className="w-4 h-4 text-[#F05A22]" />
                  <span>{SUPER_ADMIN_EMAIL}</span>
                </a>
                <a
                  href={whatsappContactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 text-[#6EE7B7] font-bold hover:bg-[#25D366]/25 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp ({SUPPORT_PHONE_DISPLAY})</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-400">
            <p className="font-semibold text-stone-300">
              Fox&apos;Couture — SenServices Technology (SST)
            </p>
            <p>© {new Date().getFullYear()} Tous droits réservés.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
