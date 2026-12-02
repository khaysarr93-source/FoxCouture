import React, { useState } from 'react';
import { useStore } from '../store';
import {
  AlertTriangle,
  ArrowLeft,
  Building,
  CheckCircle2,
  Cloud,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Phone,
  Scissors,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import FoxLogo from './FoxLogo';
import {
  COUNTRY_CODES,
  normalizePhone,
  phonesMatch,
  sendPhoneOtpSupabase,
  signInWithGoogleSupabase,
  signUpSupabaseBestEffort,
  verifyPhoneOtpSupabase,
} from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { pushTenantToSupabase } from '../lib/sync';
import { useTheme } from '../lib/theme';
import {
  BillingCycle,
  getLandingPlanById,
  LANDING_PLANS,
  LandingPlanId,
} from '../lib/pricingPlans';
import { AppSettings, Employe } from '../types';

interface RegisterScreenProps {
  initialPlan?: LandingPlanId;
  initialCycle?: BillingCycle;
  onBackToLanding?: () => void;
  onBackToLogin: () => void;
  onRegisterSuccess: (tenantId: string, user: any) => void;
}

export default function RegisterScreen({
  initialPlan = 'pro',
  initialCycle = 'mensuel',
  onBackToLanding,
  onBackToLogin,
  onRegisterSuccess,
}: RegisterScreenProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { tenants, settings, registerTenant, setCurrentTenantId, setUserRole } = useStore();

  const [selectedPlan, setSelectedPlan] = useState<LandingPlanId>(initialPlan);
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(initialCycle);
  const selectedPlanConfig = getLandingPlanById(selectedPlan);
  const selectedPlanPrice =
    selectedCycle === 'mensuel'
      ? selectedPlanConfig.monthlyPrice
      : selectedPlanConfig.annualPrice;

  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [atelierNom, setAtelierNom] = useState('');
  const [fullName, setFullName] = useState('');
  const [countryCode, setCountryCode] = useState('+221');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Optional SMS OTP flow
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerifiedPhone, setOtpVerifiedPhone] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [needsGoogleSetup, setNeedsGoogleSetup] = useState(false);

  const pwdScore = (() => {
    if (!password) return 0;
    let s = 0;
    if (password.length >= 6) s++;
    if (password.length >= 8 && /[A-Z0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password) || (password.length >= 10 && /[A-Z]/.test(password) && /[0-9]/.test(password))) s++;
    return s;
  })();

  const handleGoogleRegister = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setNeedsGoogleSetup(false);
    setGoogleBusy(true);
    const res = await signInWithGoogleSupabase();
    setGoogleBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message || 'Connexion Google indisponible.');
      if (res.needsProviderSetup) setNeedsGoogleSetup(true);
    }
  };

  const handleSendOtp = async () => {
    setErrorMsg('');
    setInfoMsg('');
    const formatted = normalizePhone(countryCode, phoneInput);
    if (!formatted || formatted.replace(/\D/g, '').length < 8) {
      setErrorMsg('Entrez un numéro de téléphone valide avant de demander un code SMS.');
      return;
    }
    setOtpBusy(true);
    const res = await sendPhoneOtpSupabase(formatted);
    setOtpBusy(false);
    if (res.ok) {
      setOtpRequested(true);
      setInfoMsg(res.message);
    } else {
      setInfoMsg(res.message);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg('');
    const formatted = normalizePhone(countryCode, phoneInput);
    if (!otpCode.trim()) {
      setErrorMsg('Saisissez le code SMS reçu.');
      return;
    }
    setOtpBusy(true);
    const res = await verifyPhoneOtpSupabase(formatted, otpCode);
    setOtpBusy(false);
    if (res.ok) {
      setOtpVerifiedPhone(formatted);
      setOtpRequested(false);
      setInfoMsg(`Numéro ${formatted} vérifié avec succès !`);
    } else {
      setErrorMsg(res.message || 'Code incorrect.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanAtelier = atelierNom.trim();
    const cleanName = fullName.trim();
    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPhone = normalizePhone(countryCode, phoneInput);

    if (!cleanAtelier || !cleanName) {
      setErrorMsg('Veuillez renseigner le nom de votre atelier et votre nom complet.');
      return;
    }

    if (method === 'phone' && (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 8)) {
      setErrorMsg('Veuillez saisir un numéro de téléphone valide.');
      return;
    }

    if (method === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Veuillez saisir une adresse email valide.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    // Check duplicates
    if (method === 'email' && tenants.some((t) => t.admin.email?.toLowerCase() === cleanEmail)) {
      setErrorMsg('Cette adresse email est déjà associée à un atelier. Connectez-vous.');
      return;
    }
    if (method === 'phone' && tenants.some((t) => phonesMatch(t.admin.telephone, cleanPhone))) {
      setErrorMsg('Ce numéro de téléphone est déjà associé à un atelier. Connectez-vous.');
      return;
    }

    setSubmitting(true);

    const syntheticEmail =
      method === 'email'
        ? cleanEmail
        : `${cleanPhone.replace(/\D/g, '')}@phone.foxcouture.local`;

    const created = registerTenant({
      raisonSociale: cleanAtelier,
      secteur: 'Atelier de Couture',
      adresse: 'Dakar, Sénégal',
      statut: 'essai',
      dateExpiration: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      formule: 'essai',
      notes: `Forfait choisi : ${selectedPlanConfig.name} (${selectedCycle === 'annuel' ? 'Annuel · 2 mois offerts' : 'Mensuel'})`,
      admin: {
        nom: cleanName,
        email: syntheticEmail,
        telephone: method === 'phone' ? cleanPhone : undefined,
        motDePasse: password,
      },
    });

    const nameParts = cleanName.split(/\s+/);
    const prenom = nameParts[0] || cleanName;
    const nom = nameParts.slice(1).join(' ') || '(Gérant)';

    const ownerEmployee: Employe = {
      id: `emp-owner-${Date.now()}`,
      prenom,
      nom: nameParts.slice(1).join(' ') || 'Gérant',
      role: 'chef_atelier',
      specialite: ['Direction', 'Coupe', 'Essayage'],
      statut: 'actif',
      chargeTravail: 0,
      avatarColor: 'bg-[#F05A22] text-white',
      telephone: method === 'phone' ? cleanPhone : '',
      email: syntheticEmail,
      motDePasse: password,
      roleSaaS: 'tenant_admin',
      accesActif: true,
    };

    const newSettings: AppSettings = {
      ...settings,
      raisonSociale: cleanAtelier,
      slogan: '',
      adresse: '',
      ninea: '',
      siteWebAtelier: '',
      telephone: method === 'phone' ? cleanPhone : '',
      emailAtelier: method === 'email' ? cleanEmail : '',
    };

    // Pre-populate tenant keys in localStorage so StoreProvider hydrates immediately without demo data
    localStorage.setItem(`fox_couture_${created.id}_production_mode`, 'true');
    localStorage.setItem(`fox_couture_${created.id}_settings`, JSON.stringify(newSettings));
    localStorage.setItem(`fox_couture_${created.id}_employes`, JSON.stringify([ownerEmployee]));
    localStorage.setItem(`fox_couture_${created.id}_clients`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_mesures`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_commandes`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_tissus`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_fournisseurs`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_rendezvous`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_factures`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_retouches`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_notifications`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_sessions_caisse`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_tickets_caisse`, JSON.stringify([]));
    localStorage.setItem(`fox_couture_${created.id}_sorties_caisse`, JSON.stringify([]));

    if (isSupabaseConfigured) {
      await signUpSupabaseBestEffort({
        email: method === 'email' ? cleanEmail : undefined,
        phone: method === 'phone' ? cleanPhone : undefined,
        password,
        fullName: cleanName,
        atelierName: cleanAtelier,
      });

      await pushTenantToSupabase(
        created.id,
        {
          settings: newSettings,
          clients: [],
          ficheMesures: [],
          commandes: [],
          tissus: [],
          fournisseurs: [],
          employes: [ownerEmployee],
          rendezVous: [],
          factures: [],
          retouches: [],
          sessionsCaisse: [],
          ticketsCaisse: [],
          sortiesCaisse: [],
          notifications: [],
        },
        {
          gerantNom: cleanName,
          dateInscription: created.dateInscription,
          dateDebutAbonnement: created.dateInscription,
          dateFinAbonnement: created.dateExpiration,
          statutAbonnement: 'essai',
          plan: `${selectedPlan}_${selectedCycle}`,
          statutPaiement: 'en_attente',
          montantAbonnement: 0,
        }
      );
    }

    setCurrentTenantId(created.id);
    setUserRole('tenant_admin');
    setSubmitting(false);

    onRegisterSuccess(created.id, {
      id: ownerEmployee.id,
      prenom,
      nom,
      email: syntheticEmail,
      telephone: method === 'phone' ? cleanPhone : undefined,
      roleSaaS: 'tenant_admin',
      avatarColor: 'bg-[#F05A22] text-white',
    });
  };

  return (
    <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl bg-white rounded-[2rem] shadow-[0_24px_70px_-20px_rgba(25,23,22,0.18)] border border-stone-200/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fox-in">
        {/* Left Dark Editorial Panel */}
        <div className="lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#231f1c] via-[#161412] to-[#0f0d0c] text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#F05A22]/25 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-[#E5A855]/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between gap-2">
              <FoxLogo size="md" lightText={true} />
              {onBackToLanding && (
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-stone-200 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Accueil</span>
                </button>
              )}
            </div>

            <div className="space-y-3 pt-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F2B866] bg-white/8 border border-white/10 px-3 py-1 rounded-full">
                <Sparkles className="w-3 h-3" /> Essai gratuit 15 jours
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display leading-tight">
                Lancez votre atelier sur Fox Couture en 30 secondes.
              </h1>
              <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
                Aucune carte bancaire requise. Démarrez avec un espace propre prêt pour vos vraies commandes.
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-3 pt-4 border-t border-white/10">
            {[
              { title: 'Commandes & Kanban visuel', desc: 'Suivez coupe, assemblage, essayage et livraison en un coup d’œil.' },
              { title: 'Mesures clients centralisées', desc: 'Mensurations réutilisables et modifiables sur chaque tenue.' },
              { title: 'Caisse & relances WhatsApp', desc: 'Suivez les acomptes et envoyez les reçus en 1 clic.' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-3 bg-white/5 border border-white/8 rounded-2xl p-3">
                <span className="w-6 h-6 rounded-lg bg-[#F05A22]/20 text-[#FF8A52] flex items-center justify-center shrink-0 mt-0.5">
                  <Scissors className="w-3.5 h-3.5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">{item.desc}</p>
                </div>
              </div>
            ))}

            <div className="flex items-center gap-2 text-[11px] text-emerald-300/90 pt-1">
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span>Synchronisation automatique avec votre base Supabase Cloud</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between bg-white space-y-6">
          <div className="space-y-5">
            {/* Top Mode Switcher */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-xl font-extrabold text-[#191716] font-display tracking-tight">
                  Créer votre compte
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Choisissez Google, votre numéro de téléphone ou votre email
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="w-9 h-9 rounded-full bg-[#EFEAE1] dark:bg-[#231F1C] border border-stone-200/70 dark:border-white/10 flex items-center justify-center text-stone-700 dark:text-[#F2B866] hover:border-[#F05A22]/40 transition cursor-pointer"
                  title={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
                  aria-label={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="w-4 h-4" />
                  ) : (
                    <Moon className="w-4 h-4" />
                  )}
                </button>
                <div className="bg-[#EFEAE1] dark:bg-[#231F1C] p-1 rounded-full flex items-center">
                  <button
                    type="button"
                    onClick={onBackToLogin}
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white transition cursor-pointer"
                  >
                    Connexion
                  </button>
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#191716] dark:bg-[#F05A22] text-white shadow-xs">
                    Créer un compte
                  </span>
                </div>
              </div>
            </div>

            {/* Bannière Forfait présélectionné */}
            <div className="rounded-2xl bg-[#FBF8F3] dark:bg-[#14110F] border border-[#F05A22]/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#FFEDE5] dark:bg-[#F05A22]/20 text-[#F05A22] flex items-center justify-center shrink-0">
                  <Crown className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-[#191716] dark:text-[#F5F0EA]">
                      {selectedPlanConfig.name}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#191716] dark:bg-[#F05A22] text-[#F2B866] dark:text-white">
                      15j gratuits
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 tabular">
                    Puis {selectedPlanPrice.toLocaleString('fr-FR')} FCFA /{' '}
                    {selectedCycle === 'mensuel' ? 'mois' : 'an (2 mois offerts)'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={selectedPlan}
                  onChange={(e) => setSelectedPlan(e.target.value as LandingPlanId)}
                  aria-label="Choisir le forfait"
                  className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#231F1C] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                >
                  {LANDING_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name.replace('Forfait ', '')}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCycle((c) => (c === 'mensuel' ? 'annuel' : 'mensuel'))
                  }
                  className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#231F1C] px-2.5 py-1.5 text-[11px] font-bold text-[#F05A22] cursor-pointer"
                  title="Basculer Mensuel / Annuel"
                >
                  {selectedCycle === 'mensuel' ? 'Mensuel' : 'Annuel'}
                </button>
              </div>
            </div>

            {/* Google Sign-Up Button */}
            <button
              type="button"
              onClick={handleGoogleRegister}
              disabled={googleBusy}
              className="w-full py-3 px-4 rounded-2xl bg-white border border-stone-200 hover:border-stone-300 hover:bg-[#FBF8F3] transition shadow-xs flex items-center justify-center gap-3 text-xs font-bold text-[#191716] cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>{googleBusy ? 'Redirection vers Google...' : 'Continuer avec Google'}</span>
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-stone-200/80 w-full" />
              <span className="bg-white px-3 text-[11px] font-semibold text-stone-400 shrink-0">
                ou créer avec
              </span>
              <div className="border-t border-stone-200/80 w-full" />
            </div>

            {/* Method Toggle: Phone vs Email */}
            <div className="grid grid-cols-2 gap-2 bg-[#FBF8F3] p-1 rounded-2xl border border-stone-200/70">
              <button
                type="button"
                onClick={() => {
                  setMethod('phone');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  method === 'phone'
                    ? 'bg-white text-[#191716] shadow-xs border border-stone-200/60'
                    : 'text-stone-500 hover:text-[#191716]'
                }`}
              >
                <Phone className="w-3.5 h-3.5 text-[#F05A22]" />
                <span>Téléphone</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMethod('email');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  method === 'email'
                    ? 'bg-white text-[#191716] shadow-xs border border-stone-200/60'
                    : 'text-stone-500 hover:text-[#191716]'
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-[#F05A22]" />
                <span>Email</span>
              </button>
            </div>

            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 text-xs font-medium text-rose-800 space-y-2 animate-fox-pop">
                <div className="flex gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
                {needsGoogleSetup && (
                  <a
                    href="https://supabase.com/dashboard/project/ttctagiehgusgoksctxv/auth/providers"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F05A22] hover:underline pl-6"
                  >
                    <span>Activer Google dans Supabase Auth Providers</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs font-medium text-emerald-800 flex gap-2.5 animate-fox-pop">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{infoMsg}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700 block">Nom de votre atelier *</label>
                  <div className="relative">
                    <Building className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={atelierNom}
                      onChange={(e) => setAtelierNom(e.target.value)}
                      placeholder="Ex: Maison Sarr Couture"
                      className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700 block">Votre nom complet *</label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex: Moussa Sarr"
                      className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                </div>
              </div>

              {method === 'phone' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-700">Numéro de téléphone *</label>
                    {!otpVerifiedPhone && (
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={otpBusy}
                        className="text-[11px] font-bold text-[#F05A22] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {otpBusy ? 'Envoi...' : 'Vérifier par code SMS (OTP)'}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-[#FBF8F3] border border-stone-200/90 rounded-xl px-3 py-2.5 text-xs font-bold text-stone-800 shrink-0"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.code}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1">
                      <Phone className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                      <input
                        type="tel"
                        required
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="77 123 45 67"
                        className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-4 py-2.5 text-sm font-semibold tabular"
                      />
                    </div>
                  </div>

                  {otpRequested && (
                    <div className="flex gap-2 pt-1 animate-fox-pop">
                      <input
                        type="text"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Code SMS à 6 chiffres"
                        className="flex-1 bg-white border border-[#F05A22]/50 rounded-xl px-3.5 py-2 text-xs font-bold tabular"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={otpBusy}
                        className="px-4 py-2 rounded-xl bg-[#191716] text-white text-xs font-bold cursor-pointer"
                      >
                        Vérifier
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-700 block">Adresse email *</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="contact@monatelier.sn"
                      className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-4 py-2.5 text-sm font-semibold"
                    />
                  </div>
                </div>
              )}

              {/* Password Field + 3-bar strength */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 block">Mot de passe * (6 caractères min.)</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Choisissez un mot de passe"
                    className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-10 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {password.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-1">
                    {[1, 2, 3].map((bar) => (
                      <div
                        key={bar}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          pwdScore >= bar
                            ? pwdScore === 3
                              ? 'bg-emerald-500'
                              : pwdScore === 2
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            : 'bg-stone-200'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-fox-primary w-full !py-3.5 text-center justify-center font-bold text-sm disabled:opacity-60"
              >
                {submitting ? 'Création de votre espace...' : 'Créer mon atelier gratuitement'}
              </button>
            </form>
          </div>

          <p className="text-center text-xs text-stone-500 pt-2 border-t border-stone-100">
            Vous avez déjà un atelier ?{' '}
            <button
              type="button"
              onClick={onBackToLogin}
              className="font-bold text-[#F05A22] hover:underline cursor-pointer"
            >
              Se connecter
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
