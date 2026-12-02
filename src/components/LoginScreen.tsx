import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import FoxLogo from './FoxLogo';
import RegisterScreen from './RegisterScreen';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Lock,
  Mail,
  Moon,
  Phone,
  Scissors,
  Sun,
  User,
} from 'lucide-react';
import {
  COUNTRY_CODES,
  consumeOAuthErrorFromUrl,
  normalizePhone,
  phonesMatch,
  sendPhoneOtpSupabase,
  signInWithEmailSupabase,
  signInWithGoogleSupabase,
  verifyPhoneOtpSupabase,
} from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { isSuperAdminEmail } from '../lib/superAdmin';
import { useTheme } from '../lib/theme';

interface LoginScreenProps {
  onLoginSuccess: (user: any) => void;
  onBackToLanding?: () => void;
  onSwitchToRegister?: () => void;
}

export default function LoginScreen({
  onLoginSuccess,
  onBackToLanding,
  onSwitchToRegister,
}: LoginScreenProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const {
    employes,
    tenants,
    currentTenantId,
    setCurrentTenantId,
    setUserRole,
    updateEmploye,
  } = useStore();

  const [isRegistering, setIsRegistering] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'phone' | 'email'>('email');
  const [phoneAuthMode, setPhoneAuthMode] = useState<'password' | 'otp'>('password');

  // Form inputs
  const [countryCode, setCountryCode] = useState('+221');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [needsGoogleSetup, setNeedsGoogleSetup] = useState(false);

  useEffect(() => {
    const oauthErr = consumeOAuthErrorFromUrl();
    if (oauthErr) {
      setErrorMsg(oauthErr);
    }
  }, []);

  const activeTenant = tenants.find((t) => t.id === currentTenantId);

  if (isRegistering) {
    return (
      <RegisterScreen
        onBackToLogin={() => setIsRegistering(false)}
        onRegisterSuccess={(tenantId, user) => {
          setCurrentTenantId(tenantId);
          setUserRole('tenant_admin');
          onLoginSuccess(user);
        }}
      />
    );
  }

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsGoogleSetup(false);
    setBusy(true);
    const res = await signInWithGoogleSupabase();
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.message || 'Connexion Google indisponible.');
      if (res.needsProviderSetup) setNeedsGoogleSetup(true);
    }
  };

  const handleSendOtp = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    const formattedPhone = normalizePhone(countryCode, phoneInput);
    if (!formattedPhone || formattedPhone.replace(/\D/g, '').length < 8) {
      setErrorMsg('Saisissez un numéro de téléphone valide.');
      return;
    }
    setBusy(true);
    const res = await sendPhoneOtpSupabase(formattedPhone);
    setBusy(false);
    if (res.ok) {
      setOtpSent(true);
      setSuccessMsg(res.message);
    } else {
      setErrorMsg(res.message);
    }
  };

  const handleVerifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const formattedPhone = normalizePhone(countryCode, phoneInput);
    if (!otpCode.trim()) {
      setErrorMsg('Saisissez le code SMS reçu.');
      return;
    }
    setBusy(true);
    const res = await verifyPhoneOtpSupabase(formattedPhone, otpCode);
    setBusy(false);
    if (!res.ok || !res.user) {
      setErrorMsg(res.message || 'Code SMS invalide.');
      return;
    }

    const matchedTenant = tenants.find((t) => phonesMatch(t.admin.telephone, formattedPhone));
    if (matchedTenant) {
      setCurrentTenantId(matchedTenant.id);
    }
    setUserRole('tenant_admin');
    onLoginSuccess({
      id: res.user.id,
      prenom: matchedTenant?.admin.nom || 'Artisan',
      nom: '',
      telephone: formattedPhone,
      roleSaaS: 'tenant_admin',
      avatarColor: 'bg-[#F05A22] text-white',
    });
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsGoogleSetup(false);

    if (loginMethod === 'phone' && phoneAuthMode === 'otp') {
      handleVerifyOtpLogin(e);
      return;
    }

    const password = passwordInput;
    if (!password) {
      setErrorMsg('Veuillez saisir votre mot de passe.');
      return;
    }

    if (loginMethod === 'phone') {
      const normalized = normalizePhone(countryCode, phoneInput);
      if (!normalized || normalized.replace(/\D/g, '').length < 8) {
        setErrorMsg('Veuillez saisir un numéro de téléphone valide.');
        return;
      }

      // 1. Check all tenants by admin phone
      const matchedTenant = tenants.find(
        (t) => phonesMatch(t.admin.telephone, normalized) && t.admin.motDePasse === password
      );
      if (matchedTenant) {
        setCurrentTenantId(matchedTenant.id);
        setUserRole('tenant_admin');
        setSuccessMsg(`Connexion réussie : ${matchedTenant.raisonSociale}`);
        setTimeout(() => {
          onLoginSuccess({
            id: `tenant-admin-${matchedTenant.id}`,
            prenom: matchedTenant.admin.nom,
            nom: '(Gérant)',
            telephone: normalized,
            email: matchedTenant.admin.email,
            roleSaaS: 'tenant_admin',
            avatarColor: 'bg-[#191716] text-white',
          });
        }, 450);
        return;
      }

      // 2. Check active tenant employees by phone
      const matchedEmp = employes.find(
        (emp) => phonesMatch(emp.telephone, normalized) && emp.motDePasse === password
      );
      if (matchedEmp) {
        if (matchedEmp.accesActif === false) {
          setErrorMsg("Accès refusé : votre compte a été désactivé par l'administrateur.");
          return;
        }
        const updated = {
          ...matchedEmp,
          derniereConnexion: new Date().toISOString().replace('T', ' ').substring(0, 16),
        };
        updateEmploye(updated);
        setUserRole(matchedEmp.roleSaaS || 'couturier');
        setSuccessMsg(`Ravi de vous revoir, ${matchedEmp.prenom} !`);
        setTimeout(() => onLoginSuccess(updated), 450);
        return;
      }

      setErrorMsg('Numéro de téléphone ou mot de passe incorrect.');
      return;
    }

    // Email login
    const email = emailInput.trim().toLowerCase();
    if (!email) {
      setErrorMsg('Veuillez saisir votre adresse email.');
      return;
    }

    const isSuperAdmin = isSuperAdminEmail(email);

    // 1. Match ANY local tenant admin by email
    const matchedTenant = tenants.find(
      (t) => t.admin.email?.toLowerCase() === email && t.admin.motDePasse === password
    );
    if (matchedTenant) {
      setCurrentTenantId(matchedTenant.id);
      const assignedRole = isSuperAdmin ? 'super_admin' : 'tenant_admin';
      setUserRole(assignedRole);
      setSuccessMsg(
        isSuperAdmin
          ? 'Connexion Super-Administrateur SaaS réussie !'
          : `Connexion réussie : ${matchedTenant.raisonSociale}`
      );
      setTimeout(() => {
        onLoginSuccess({
          id: isSuperAdmin ? 'super-admin-khay' : `tenant-admin-${matchedTenant.id}`,
          prenom: isSuperAdmin ? 'Khay' : matchedTenant.admin.nom,
          nom: isSuperAdmin ? 'Sarr (Super Admin)' : '(Gérant)',
          email,
          roleSaaS: assignedRole,
          avatarColor: isSuperAdmin ? 'bg-emerald-600 text-white' : 'bg-[#191716] text-white',
        });
      }, 450);
      return;
    }

    // 2. Employee in active tenant
    const matchedEmployee = employes.find(
      (emp) => emp.email?.toLowerCase() === email && emp.motDePasse === password
    );
    if (matchedEmployee) {
      if (matchedEmployee.accesActif === false) {
        setErrorMsg("Accès refusé : votre compte a été désactivé par l'administrateur.");
        return;
      }
      const updated = {
        ...matchedEmployee,
        derniereConnexion: new Date().toISOString().replace('T', ' ').substring(0, 16),
      };
      updateEmploye(updated);
      const assignedRole = isSuperAdmin ? 'super_admin' : (matchedEmployee.roleSaaS || 'couturier');
      setUserRole(assignedRole);
      setSuccessMsg(`Ravi de vous revoir, ${matchedEmployee.prenom} !`);
      setTimeout(() => onLoginSuccess({ ...updated, roleSaaS: assignedRole }), 450);
      return;
    }

    // 3. Fallback Supabase Auth Email + Password (notamment pour khay.sarr93@gmail.com)
    if (isSupabaseConfigured) {
      setBusy(true);
      const supaRes = await signInWithEmailSupabase(email, password);
      setBusy(false);
      if (supaRes.ok && supaRes.user) {
        const meta = supaRes.user.user_metadata || {};
        const fullName = String(meta.full_name || meta.name || email.split('@')[0] || 'Utilisateur');
        const parts = fullName.trim().split(/\s+/);
        const matchedAny = tenants.find((t) => t.admin.email?.toLowerCase() === email);
        if (matchedAny) {
          setCurrentTenantId(matchedAny.id);
        }
        const assignedRole = isSuperAdmin ? 'super_admin' : 'tenant_admin';
        setUserRole(assignedRole);
        setSuccessMsg(
          isSuperAdmin
            ? 'Connexion Super-Administrateur SaaS réussie !'
            : 'Connexion Supabase réussie !'
        );
        setTimeout(() => {
          onLoginSuccess({
            id: supaRes.user.id,
            prenom: parts[0] || 'Artisan',
            nom: parts.slice(1).join(' '),
            email,
            roleSaaS: assignedRole,
            avatarColor: isSuperAdmin ? 'bg-emerald-600 text-white' : 'bg-[#F05A22] text-white',
          });
        }, 350);
        return;
      }
    }

    setErrorMsg('Identifiants incorrects. Vérifiez votre email et votre mot de passe.');
  };

  const quickFill = (opts: { email?: string; phone?: string; pass: string }) => {
    setErrorMsg('');
    setSuccessMsg('');
    setNeedsGoogleSetup(false);
    if (opts.phone) {
      setLoginMethod('phone');
      setPhoneAuthMode('password');
      setPhoneInput(opts.phone);
    } else if (opts.email) {
      setLoginMethod('email');
      setEmailInput(opts.email);
    }
    setPasswordInput(opts.pass);
  };

  return (
    <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl bg-white rounded-[2rem] shadow-[0_24px_70px_-20px_rgba(25,23,22,0.18)] border border-stone-200/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-fox-in">
        {/* Left Brand Editorial Panel */}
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

            <div className="space-y-2.5 pt-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F2B866] bg-white/8 border border-white/10 px-3 py-1 rounded-full">
                <Scissors className="w-3 h-3" /> Atelier & Haute Confection
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display leading-tight">
                Pilotez votre maison de couture avec élégance.
              </h1>
              <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
                Mesures, commandes sur-mesure, essayages, caisse et relances WhatsApp réunis dans un seul espace.
              </p>
            </div>
          </div>

          {/* Demo Helper */}
          <div className="relative z-10 space-y-3 pt-4 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-3.5 w-3.5 text-[#FF7A3D]" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-stone-300">
                  Accès rapide démo
                </h3>
              </div>
              <span className="text-[10px] text-stone-500">1 clic pour remplir</span>
            </div>

            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {activeTenant && (
                <button
                  type="button"
                  onClick={() =>
                    quickFill({
                      email: activeTenant.admin.email,
                      phone: activeTenant.admin.telephone,
                      pass: activeTenant.admin.motDePasse,
                    })
                  }
                  className="w-full text-left bg-white/6 hover:bg-white/12 border border-white/10 hover:border-[#F05A22]/50 p-3 rounded-2xl text-xs cursor-pointer transition-all flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF7A3D] to-[#F05A22] text-white flex items-center justify-center shrink-0">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-white block truncate">
                      Admin ({activeTenant.raisonSociale})
                    </span>
                    <span className="text-[11px] text-stone-400 block truncate">
                      {activeTenant.admin.telephone || activeTenant.admin.email}
                    </span>
                  </div>
                </button>
              )}

              {employes
                .filter((e) => (e.email || e.telephone) && e.motDePasse)
                .map((emp) => {
                  const isBlocked = emp.accesActif === false;
                  return (
                    <button
                      type="button"
                      key={emp.id}
                      onClick={() =>
                        quickFill({
                          email: emp.email,
                          phone: !emp.email ? emp.telephone : undefined,
                          pass: emp.motDePasse!,
                        })
                      }
                      className={`w-full text-left border p-3 rounded-2xl text-xs cursor-pointer transition-all flex items-center gap-3 ${
                        isBlocked
                          ? 'bg-rose-500/10 border-rose-500/20 text-stone-400'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isBlocked ? 'bg-rose-500/20 text-rose-300' : 'bg-white/10 text-stone-200'
                        }`}
                      >
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-white flex items-center gap-1.5 truncate">
                          {emp.prenom} {emp.nom}
                          <span className="text-[10px] text-stone-400 font-medium">
                            · {emp.roleSaaS === 'chef_atelier' ? 'Chef' : emp.roleSaaS === 'vendeur' ? 'Vendeur' : emp.roleSaaS === 'coupeur' ? 'Coupeur' : 'Couturier'}
                          </span>
                          {isBlocked && (
                            <span className="text-[9px] bg-rose-500 text-white px-1.5 py-0.5 rounded-md">
                              Bloqué
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-stone-400 block truncate">
                          {emp.email || emp.telephone}
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>

        {/* Right Main Login Column */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between bg-white space-y-5">
          <div className="space-y-5">
            {/* Top Mode Switcher */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-xl font-extrabold text-[#191716] font-display tracking-tight">
                  Bon retour
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Connectez-vous avec Google, votre téléphone ou votre email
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
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#191716] dark:bg-[#F05A22] text-white shadow-xs">
                    Connexion
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwitchToRegister) onSwitchToRegister();
                      else setIsRegistering(true);
                    }}
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white transition cursor-pointer"
                  >
                    Créer un compte
                  </button>
                </div>
              </div>
            </div>

            {/* Google Sign-In Button */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="w-full py-3 px-4 rounded-2xl bg-white border border-stone-200 hover:border-stone-300 hover:bg-[#FBF8F3] transition shadow-xs flex items-center justify-center gap-3 text-xs font-bold text-[#191716] cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              <span>{busy ? 'Redirection...' : 'Continuer avec Google'}</span>
            </button>

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-stone-200/80 w-full" />
              <span className="bg-white px-3 text-[11px] font-semibold text-stone-400 shrink-0">
                ou se connecter avec
              </span>
              <div className="border-t border-stone-200/80 w-full" />
            </div>

            {/* Method Toggle: Phone vs Email */}
            <div className="grid grid-cols-2 gap-2 bg-[#FBF8F3] p-1 rounded-2xl border border-stone-200/70">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('phone');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  loginMethod === 'phone'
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
                  setLoginMethod('email');
                  setErrorMsg('');
                }}
                className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  loginMethod === 'email'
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
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-6">
                    <a
                      href="https://supabase.com/dashboard/project/ttctagiehgusgoksctxv/auth/providers"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F05A22] hover:underline"
                    >
                      <span>Activer Google (Auth Providers)</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://supabase.com/dashboard/project/ttctagiehgusgoksctxv/auth/url-configuration"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#F05A22] hover:underline"
                    >
                      <span>Configurer l'URL du site hébergé</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs font-medium text-emerald-800 flex gap-2.5 animate-fox-pop">
                <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{successMsg}</p>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {loginMethod === 'phone' ? (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-stone-700">Numéro de téléphone *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneAuthMode((m) => (m === 'password' ? 'otp' : 'password'));
                          setErrorMsg('');
                          setOtpSent(false);
                        }}
                        className="text-[11px] font-bold text-[#F05A22] hover:underline cursor-pointer"
                      >
                        {phoneAuthMode === 'password'
                          ? 'Se connecter par code SMS (OTP)'
                          : 'Utiliser mon mot de passe'}
                      </button>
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
                        <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-stone-400" />
                        <input
                          type="tel"
                          required
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="77 123 45 67"
                          className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-4 py-3 text-sm font-semibold tabular"
                        />
                      </div>
                    </div>
                  </div>

                  {phoneAuthMode === 'password' ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-stone-700 block">Mot de passe *</label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-stone-400" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-10 py-3 text-sm"
                          placeholder="••••••••"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-3.5 text-stone-400 hover:text-stone-700 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  ) : !otpSent ? (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={busy}
                      className="btn-fox-primary w-full !py-3.5 text-center justify-center font-bold text-sm"
                    >
                      {busy ? 'Envoi du code...' : 'Recevoir mon code par SMS'}
                    </button>
                  ) : (
                    <div className="space-y-3 animate-fox-pop">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-stone-700 block">Code SMS reçu *</label>
                        <input
                          type="text"
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="Ex: 123456"
                          className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl px-4 py-3 text-sm font-bold tabular text-center tracking-widest"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="btn-fox-primary w-full !py-3.5 text-center justify-center font-bold text-sm"
                      >
                        {busy ? 'Vérification...' : 'Valider et me connecter'}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700 block">Adresse email *</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-stone-400" />
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-4 py-3 text-sm"
                        placeholder="votre.email@foxcouture.sn"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-700 block">Mot de passe *</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-stone-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        className="w-full bg-[#FBF8F3] text-stone-900 border border-stone-200/90 rounded-xl pl-10 pr-10 py-3 text-sm"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-3.5 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {(loginMethod === 'email' || phoneAuthMode === 'password') && (
                <button
                  type="submit"
                  className="btn-fox-primary w-full !py-3.5 text-center justify-center font-bold text-sm"
                >
                  Se connecter à l'atelier
                </button>
              )}
            </form>

            <div className="text-center pt-1">
              <p className="text-xs text-stone-500">
                Pas encore d'atelier ?{' '}
                <button
                  type="button"
                  onClick={() => setIsRegistering(true)}
                  className="font-bold text-[#F05A22] hover:underline transition cursor-pointer"
                >
                  Créer un compte gratuitement (15j)
                </button>
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100 text-[11px] text-stone-400 text-center flex items-center justify-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-stone-400" />
            <span>Connexion sécurisée · Fox Couture © {new Date().getFullYear()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
