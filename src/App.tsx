/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { StoreProvider, useStore } from './store';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LayoutDashboard, 
  Users, 
  ShoppingBag, 
  Calendar, 
  Wallet, 
  Box, 
  UserCheck, 
  Settings, 
  Sparkles,
  Menu, 
  X, 
  Bell, 
  LogOut,
  Scissors,
  CheckCircle,
  AlertTriangle,
  Download,
  FileDown,
  FileUp,
  RefreshCw,
  Plus,
  Sun,
  Moon,
  Crown
} from 'lucide-react';

import Dashboard from './components/Dashboard';
import ClientSection from './components/ClientSection';
import OrderSection from './components/OrderSection';
import AtelierSection from './components/AtelierSection';
import CalendarSection from './components/CalendarSection';
import StockSection from './components/StockSection';
import BillingSection from './components/BillingSection';
import PersonnelSection from './components/PersonnelSection';
import RetoucheSection from './components/RetoucheSection';
import SubscriptionSection from './components/SubscriptionSection';
import SuperAdminSection from './components/SuperAdminSection';
import SettingsSection from './components/SettingsSection';
import LoginScreen from './components/LoginScreen';
import RegisterScreen from './components/RegisterScreen';
import LandingPage from './components/LandingPage';
import PosCaisseSection from './components/PosCaisseSection';
import OnboardingModal from './components/OnboardingModal';
import FoxLogo from './components/FoxLogo';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import NetworkStatusBadge from './components/NetworkStatusBadge';
import LiveClock from './components/LiveClock';
import SubscriptionBlockedScreen from './components/SubscriptionBlockedScreen';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { cleanOAuthParamsFromUrl, hasOAuthCallbackInUrl, phonesMatch } from './lib/auth';
import {
  fetchEntrepriseSubscriptionStatus,
  pushTenantToSupabase,
} from './lib/sync';
import {
  evaluateTenantAccess,
  isSuperAdminEmail,
  isSuperAdminUser,
} from './lib/superAdmin';
import { useTheme } from './lib/theme';
import { BillingCycle, LandingPlanId } from './lib/pricingPlans';
import { AppSettings, Employe } from './types';


export type ActiveTab = 
  | 'dashboard' 
  | 'clients' 
  | 'commandes' 
  | 'atelier' 
  | 'calendrier' 
  | 'pos_caisse'
  | 'stocks' 
  | 'factures' 
  | 'equipe' 
  | 'retouches' 
  | 'saas_subscription' 
  | 'saas_superadmin' 
  | 'settings';

function MainAppContent() {
  const { resolvedTheme, toggleTheme } = useTheme();

  // Session utilisateur
  const [currentUser, setCurrentUser] = useState<any>(() => {
    const stored = localStorage.getItem('fox_couture_current_user');
    return stored ? JSON.parse(stored) : null;
  });

  const isSuperAdmin = isSuperAdminUser(currentUser);

  const [publicView, setPublicView] = useState<'landing' | 'login' | 'register'>(() => {
    if (typeof window === 'undefined') return 'landing';
    const path = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash;
    if (path.startsWith('/register')) return 'register';
    if (
      path.startsWith('/login') ||
      search.includes('error=') ||
      hash.includes('error=')
    ) {
      return 'login';
    }
    return 'landing';
  });

  const [selectedPlan, setSelectedPlan] = useState<LandingPlanId>(() => {
    if (typeof window === 'undefined') return 'pro';
    const p = new URLSearchParams(window.location.search).get('plan');
    if (p === 'essentiel' || p === 'pro' || p === 'entreprise') return p;
    return 'pro';
  });

  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>(() => {
    if (typeof window === 'undefined') return 'mensuel';
    const c = new URLSearchParams(window.location.search).get('cycle');
    if (c === 'annuel' || c === 'mensuel') return c;
    return 'mensuel';
  });

  const navigatePublic = (
    view: 'landing' | 'login' | 'register',
    plan?: LandingPlanId,
    cycle?: BillingCycle
  ) => {
    const nextPlan = plan || selectedPlan;
    const nextCycle = cycle || selectedCycle;
    if (plan) setSelectedPlan(plan);
    if (cycle) setSelectedCycle(cycle);
    setPublicView(view);

    if (typeof window !== 'undefined') {
      if (view === 'landing') {
        window.history.pushState({}, document.title, '/');
      } else if (view === 'login') {
        window.history.pushState({}, document.title, '/login');
      } else {
        window.history.pushState(
          {},
          document.title,
          `/register?plan=${nextPlan}&cycle=${nextCycle}`
        );
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('fox_couture_current_user');
        const parsed = stored ? JSON.parse(stored) : null;
        if (isSuperAdminUser(parsed)) return 'saas_superadmin';
      } catch {
        // Ignore parse error
      }
    }
    return 'dashboard';
  });
  const [openNewOrder, setOpenNewOrder] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);
  const [isSettingsDropdownOpen, setIsSettingsDropdownOpen] = useState(false);
  const [cloudSubStatus, setCloudSubStatus] = useState<{
    found: boolean;
    statut?: string;
    dateFin?: string | null;
  } | null>(null);
  const [subCheckNonce, setSubCheckNonce] = useState(0);
  
  // Modal Onboarding (CDC Section 5)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('fox_couture_onboarded') !== 'true';
    }
    return false;
  });

  const [oauthPending, setOauthPending] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      isSupabaseConfigured &&
      !localStorage.getItem('fox_couture_current_user') &&
      hasOAuthCallbackInUrl()
    );
  });

  const handleLoginSuccess = (user: any) => {
    const superAdmin = isSuperAdminUser(user);
    const normalizedUser = superAdmin
      ? { ...user, roleSaaS: 'super_admin' }
      : user?.roleSaaS === 'super_admin'
        ? { ...user, roleSaaS: 'tenant_admin' }
        : user;
    setCurrentUser(normalizedUser);
    localStorage.setItem('fox_couture_current_user', JSON.stringify(normalizedUser));
    if (superAdmin) {
      setActiveTab('saas_superadmin');
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/super-admin')) {
        window.history.replaceState({}, document.title, '/super-admin');
      }
    } else {
      setActiveTab('dashboard');
      if (
        typeof window !== 'undefined' &&
        (window.location.pathname.startsWith('/super-admin') ||
          window.location.pathname.startsWith('/login') ||
          window.location.pathname.startsWith('/register'))
      ) {
        window.history.replaceState({}, document.title, '/');
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCloudSubStatus(null);
    setPublicView('landing');
    localStorage.removeItem('fox_couture_current_user');
    setUserRole('couturier');
    setActiveTab('dashboard');
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, document.title, '/');
    }
    if (isSupabaseConfigured) {
      supabase.auth.signOut().catch(() => {});
    }
  };

  const { 
    settings,
    notifications, 
    markAllNotificationsAsRead, 
    exportDatabase, 
    resetDatabase,
    tenants,
    currentTenantId,
    setCurrentTenantId,
    registerTenant,
    userRole,
    setUserRole,
    isProductionMode,
  } = useStore();

  // Synchronise le retour OAuth (Google) ou OTP depuis Supabase Auth
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    const timeoutId = oauthPending
      ? window.setTimeout(() => setOauthPending(false), 6000)
      : undefined;

    const applySupabaseSession = (session: any) => {
      if (!session?.user) return;
      const existingStored = localStorage.getItem('fox_couture_current_user');
      if (existingStored) {
        cleanOAuthParamsFromUrl();
        setOauthPending(false);
        return;
      }

      const supaUser = session.user;
      const meta = supaUser.user_metadata || {};
      const fullName = String(meta.full_name || meta.name || supaUser.email?.split('@')[0] || 'Artisan');
      const parts = fullName.trim().split(/\s+/);
      const email = supaUser.email?.toLowerCase() || '';
      const phone = supaUser.phone || meta.phone || '';
      const avatarUrl = (meta.avatar_url || meta.picture || undefined) as string | undefined;

      const matched = tenants.find(
        (t) =>
          (email && t.admin.email?.toLowerCase() === email) ||
          (phone && phonesMatch(t.admin.telephone, phone))
      );

      const oauthSuperAdmin = isSuperAdminEmail(email);

      if (matched) {
        setCurrentTenantId(matched.id);
      } else if (!oauthSuperAdmin && (email || phone)) {
        const atelierName = String(meta.atelier_name || `Atelier ${parts[0]}`);
        const created = registerTenant({
          raisonSociale: atelierName,
          secteur: 'Atelier de Couture',
          adresse: 'Dakar, Sénégal',
          statut: 'essai',
          dateExpiration: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          formule: 'essai',
          admin: {
            nom: fullName,
            email: email || `${phone.replace(/\D/g, '')}@phone.foxcouture.local`,
            telephone: phone || undefined,
            motDePasse: `oauth-${supaUser.id.slice(0, 8)}`,
          },
        });

        const ownerEmployee: Employe = {
          id: `emp-owner-${Date.now()}`,
          prenom: parts[0] || 'Artisan',
          nom: parts.slice(1).join(' ') || 'Gérant',
          role: 'chef_atelier',
          specialite: ['Direction', 'Coupe', 'Essayage'],
          statut: 'actif',
          chargeTravail: 0,
          avatarColor: 'bg-[#F05A22] text-white',
          telephone: phone || '',
          email: email || `${phone.replace(/\D/g, '')}@phone.foxcouture.local`,
          motDePasse: `oauth-${supaUser.id.slice(0, 8)}`,
          roleSaaS: 'tenant_admin',
          accesActif: true,
        };

        const newSettings: AppSettings = {
          ...settings,
          raisonSociale: atelierName,
          slogan: '',
          adresse: '',
          ninea: '',
          siteWebAtelier: '',
          telephone: phone || '',
          emailAtelier: email || '',
        };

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

        pushTenantToSupabase(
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
            gerantNom: fullName,
            dateInscription: created.dateInscription,
            dateDebutAbonnement: created.dateInscription,
            dateFinAbonnement: created.dateExpiration,
            statutAbonnement: 'essai',
            plan: 'essai',
            statutPaiement: 'en_attente',
            montantAbonnement: 0,
          }
        ).catch(() => {});

        setCurrentTenantId(created.id);
      }

      const resolvedRole = oauthSuperAdmin ? 'super_admin' : 'tenant_admin';
      setUserRole(resolvedRole);
      handleLoginSuccess({
        id: supaUser.id,
        prenom: parts[0] || 'Artisan',
        nom: parts.slice(1).join(' '),
        email: email || undefined,
        telephone: phone || undefined,
        avatarUrl,
        roleSaaS: resolvedRole,
        avatarColor: oauthSuperAdmin ? 'bg-emerald-600 text-white' : 'bg-[#F05A22] text-white',
      });

      cleanOAuthParamsFromUrl();
      setOauthPending(false);
      if (timeoutId) window.clearTimeout(timeoutId);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) applySupabaseSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        applySupabaseSession(session);
      } else if (event === 'INITIAL_SESSION') {
        setOauthPending(false);
      }
    });

    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
      listener.subscription.unsubscribe();
    };
  }, [tenants.length]);

  const activeTenant = tenants.find(t => t.id === currentTenantId);
  const unreadNotifications = notifications.filter(n => !n.lue);

  // Calcul jours restants période d'essai (pour l'encart PLAN PRO de la sidebar)
  const today = new Date();
  const expDate = activeTenant ? new Date(activeTenant.dateExpiration) : today;
  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
  const trialDaysDisplay = diffDays > 0 ? diffDays : 12;

  // Définition des items de menu de la sidebar (fidèle au PDF)
  const menuItems = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'clients', label: 'Clients & mesures', icon: Users },
    { id: 'commandes', label: 'Commandes', icon: ShoppingBag },
    { id: 'agenda', label: 'Agenda', icon: Calendar, targetTab: 'calendrier' as ActiveTab },
    { id: 'caisse', label: 'Caisse & paiements', icon: Wallet, targetTab: 'pos_caisse' as ActiveTab },
    { id: 'stock', label: 'Stock', icon: Box, targetTab: 'stocks' as ActiveTab },
    { id: 'equipe', label: 'Équipe', icon: UserCheck, targetTab: 'equipe' as ActiveTab },
  ];

  const handleNavigate = (tab: ActiveTab) => {
    if (tab === 'saas_superadmin' && !isSuperAdmin) {
      setActiveTab('dashboard');
      setIsMobileDrawerOpen(false);
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/super-admin')) {
        window.history.replaceState({}, document.title, '/');
      }
      return;
    }

    setActiveTab(tab);
    setIsMobileDrawerOpen(false);

    if (typeof window !== 'undefined') {
      if (tab === 'saas_superadmin') {
        if (!window.location.pathname.startsWith('/super-admin')) {
          window.history.pushState({}, document.title, '/super-admin');
        }
      } else if (window.location.pathname.startsWith('/super-admin')) {
        window.history.pushState({}, document.title, '/');
      }
    }
  };

  // Garde stricte de sécurité pour /super-admin, rôle Super Admin & redirection depuis /login ou /register
  useEffect(() => {
    if (!currentUser) return;
    if (isSuperAdmin) {
      if (userRole !== 'super_admin') setUserRole('super_admin');
      if (typeof window !== 'undefined') {
        const p = window.location.pathname;
        if (
          p.startsWith('/login') ||
          p.startsWith('/register') ||
          (activeTab === 'saas_superadmin' && !p.startsWith('/super-admin'))
        ) {
          setActiveTab('saas_superadmin');
          window.history.replaceState({}, document.title, '/super-admin');
        }
      }
    } else {
      if (userRole === 'super_admin') setUserRole('tenant_admin');
      if (
        activeTab === 'saas_superadmin' ||
        (typeof window !== 'undefined' &&
          (window.location.pathname.startsWith('/super-admin') ||
            window.location.pathname.startsWith('/login') ||
            window.location.pathname.startsWith('/register')))
      ) {
        if (activeTab === 'saas_superadmin') setActiveTab('dashboard');
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, document.title, '/');
        }
      }
    }
  }, [currentUser, isSuperAdmin, userRole, activeTab]);

  // Synchronise navigation navigateur (/ <-> /login <-> /register <-> /super-admin)
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      if (!currentUser) {
        if (path.startsWith('/register')) {
          const sp = new URLSearchParams(window.location.search);
          const p = sp.get('plan');
          const c = sp.get('cycle');
          if (p === 'essentiel' || p === 'pro' || p === 'entreprise') setSelectedPlan(p);
          if (c === 'annuel' || c === 'mensuel') setSelectedCycle(c);
          setPublicView('register');
        } else if (path.startsWith('/login')) {
          setPublicView('login');
        } else {
          setPublicView('landing');
        }
        return;
      }

      if (path.startsWith('/super-admin')) {
        if (isSuperAdmin) {
          setActiveTab('saas_superadmin');
        } else {
          setActiveTab('dashboard');
          window.history.replaceState({}, document.title, '/');
        }
      } else if (activeTab === 'saas_superadmin') {
        setActiveTab('dashboard');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser, isSuperAdmin, activeTab]);

  // Vérification en direct du statut d'abonnement dans Supabase pour blocage automatique
  useEffect(() => {
    if (!currentUser || isSuperAdmin || !currentTenantId || !isSupabaseConfigured) {
      setCloudSubStatus(null);
      return;
    }
    let cancelled = false;
    fetchEntrepriseSubscriptionStatus(currentTenantId).then((res) => {
      if (!cancelled && res) {
        setCloudSubStatus(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser, isSuperAdmin, currentTenantId, subCheckNonce]);

  const accessCheck = (() => {
    if (isSuperAdmin) return { blocked: false };
    if (cloudSubStatus?.found) {
      return evaluateTenantAccess({
        userEmail: currentUser?.email,
        statut: cloudSubStatus.statut,
        dateFin: cloudSubStatus.dateFin,
      });
    }
    if (activeTenant && (currentTenantId !== 'tenant-fox' || isProductionMode)) {
      return evaluateTenantAccess({
        userEmail: currentUser?.email,
        statut: activeTenant.statut,
        dateFin: activeTenant.dateExpiration,
      });
    }
    return { blocked: false };
  })();

  if (!currentUser && oauthPending) {
    return (
      <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_24px_60px_-20px_rgba(25,23,22,0.16)] px-8 py-10 flex flex-col items-center gap-5 max-w-sm w-full text-center animate-fox-pop">
          <FoxLogo size="lg" />
          <div className="flex items-center gap-3 text-sm font-bold text-[#191716]">
            <span className="w-4 h-4 rounded-full border-2 border-[#F05A22] border-t-transparent animate-spin" />
            <span>Connexion avec Google en cours...</span>
          </div>
          <p className="text-xs text-stone-500 leading-relaxed">
            Finalisation de votre session atelier sécurisée.
          </p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (publicView === 'register') {
      return (
        <RegisterScreen
          initialPlan={selectedPlan}
          initialCycle={selectedCycle}
          onBackToLanding={() => navigatePublic('landing')}
          onBackToLogin={() => navigatePublic('login')}
          onRegisterSuccess={(tenantId, user) => {
            setCurrentTenantId(tenantId);
            setUserRole('tenant_admin');
            handleLoginSuccess(user);
          }}
        />
      );
    }

    if (publicView === 'login') {
      return (
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          onBackToLanding={() => navigatePublic('landing')}
          onSwitchToRegister={() => navigatePublic('register')}
        />
      );
    }

    return (
      <LandingPage
        onGoToLogin={() => navigatePublic('login')}
        onStartRegister={(plan, cycle) => navigatePublic('register', plan || 'pro', cycle || 'mensuel')}
      />
    );
  }

  if (accessCheck.blocked) {
    return (
      <SubscriptionBlockedScreen
        atelierNom={activeTenant?.raisonSociale || settings.raisonSociale || 'Votre Atelier'}
        statusLabel={accessCheck.statusLabel}
        dateExpiration={cloudSubStatus?.dateFin || activeTenant?.dateExpiration || null}
        onRetryCheck={() => setSubCheckNonce((n) => n + 1)}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FBF8F3] dark:bg-[#110F0E] text-[#191716] dark:text-[#F5F0EA] flex flex-col lg:flex-row font-sans transition-colors duration-200">
      
      {/* ========================================================
          1. SIDEBAR SOMBRE (Desktop fixe & Mobile Drawer)
         ======================================================== */}
      
      {/* Overlay sombre pour mobile drawer */}
      {isMobileDrawerOpen && (
        <div 
          onClick={() => setIsMobileDrawerOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 lg:hidden"
        />
      )}

      {/* Sidebar principale */}
      <aside className={`
        fixed top-0 bottom-0 left-0 z-50
        w-64 bg-gradient-to-b from-[#1d1916] via-[#161412] to-[#100e0d] text-white flex flex-col justify-between
        border-r border-white/5 shadow-[8px_0_40px_-12px_rgba(0,0,0,0.5)]
        transition-transform duration-300 ease-in-out
        lg:translate-x-0 ${isMobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>

        
        {/* Haut de la sidebar : Logo & Navigation */}
        <div className="p-6 space-y-8 flex-1 overflow-y-auto">
          {/* Logo officiel Fox Couture */}
          <div className="flex items-center justify-between">
            <FoxLogo size="md" lightText={true} />
            <button 
              onClick={() => setIsMobileDrawerOpen(false)}
              className="lg:hidden text-stone-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Menu de navigation vertical officiel du PDF */}
          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const target = item.targetTab || (item.id as ActiveTab);
              const isActive = activeTab === target || (item.id === 'commandes' && activeTab === 'atelier');
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(target)}
                  className={`group relative w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#FF7A3D] to-[#F05A22] text-white shadow-[0_8px_20px_-6px_rgba(240,90,34,0.6)]'
                      : 'text-stone-400 hover:text-white hover:bg-white/5 hover:translate-x-0.5'
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] transition-transform group-hover:scale-110 ${isActive ? 'text-white' : 'text-stone-500 group-hover:text-[#FF7A3D]'}`} />
                  <span>{item.label}</span>
                  {isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white/90" />}
                </button>
              );

            })}

            {isSuperAdmin && (
              <div className="pt-3 mt-3 border-t border-white/10">
                <button
                  onClick={() => handleNavigate('saas_superadmin')}
                  className={`group relative w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                    activeTab === 'saas_superadmin'
                      ? 'bg-gradient-to-r from-[#F2B866] to-[#F05A22] text-[#161412] font-extrabold shadow-[0_8px_20px_-6px_rgba(242,184,102,0.5)]'
                      : 'text-[#F2B866] hover:text-white hover:bg-white/10 border border-[#F2B866]/25'
                  }`}
                >
                  <Crown
                    className={`w-[18px] h-[18px] transition-transform group-hover:scale-110 ${
                      activeTab === 'saas_superadmin' ? 'text-[#161412]' : 'text-[#F2B866]'
                    }`}
                  />
                  <span>Administration SaaS</span>
                  {activeTab === 'saas_superadmin' && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#161412]" />
                  )}
                </button>
              </div>
            )}
          </nav>
        </div>

        {/* Bas de la sidebar : Encart PLAN PRO & Profil */}
        <div className="p-4 border-t border-white/5 space-y-3 bg-black/20">
          
          {/* Badge PLAN PRO premium */}
          <div 
            onClick={() => handleNavigate('saas_subscription')}
            className="group relative overflow-hidden bg-gradient-to-br from-[#28221e] to-[#1d1916] hover:from-[#302823] hover:to-[#231e1a] transition-all rounded-2xl p-4 border border-[#E5A855]/25 cursor-pointer shadow-inner"
          >
            <div className="absolute -right-4 -top-4 w-16 h-16 rounded-full bg-[#F05A22]/15 blur-xl group-hover:bg-[#F05A22]/25 transition-colors" />
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F2B866] font-display">
                PLAN PRO
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F05A22]/20 text-[#FF8A52]">
                {trialDaysDisplay}j
              </span>
            </div>
            <div className="text-xs text-stone-300 font-medium mt-1.5 leading-snug">
              Essai gratuit : {trialDaysDisplay} jours restants
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF7A3D] to-[#F2B866]"
                style={{ width: `${Math.min(100, Math.max(15, (trialDaysDisplay / 30) * 100))}%` }}
              />
            </div>
          </div>

          {/* Profil utilisateur + Paramètres + Déconnexion */}
          <div className="flex items-center justify-between pt-1 px-1 gap-2">
            <button
              onClick={() => handleNavigate('settings')}
              className={`flex-1 p-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white/10 text-[#FF7A3D]'
                  : 'text-stone-400 hover:text-white hover:bg-white/5'
              }`}
              title="Paramètres de l'Atelier"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="truncate">Paramètres</span>
            </button>

            <button
              onClick={handleLogout}
              className="text-stone-500 hover:text-rose-400 hover:bg-rose-500/10 p-2 rounded-xl transition cursor-pointer"
              title="Se déconnecter"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>
      </aside>

      {/* ========================================================
          2. ZONE DE CONTENU PRINCIPALE (Responsive)
         ======================================================== */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        
        {/* Topbar verre dépoli */}
        <header className="sticky top-0 z-30 bg-[#FBF8F3]/80 dark:bg-[#141210]/85 backdrop-blur-xl px-4 sm:px-8 py-3.5 flex items-center justify-between border-b border-stone-200/50 dark:border-white/10 transition-colors">
          
          {/* Gauche : Menu burger mobile & badge atelier */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMobileDrawerOpen(true)}
              className="lg:hidden p-2.5 rounded-xl bg-white/90 border border-stone-200/70 shadow-xs text-stone-800 hover:bg-white hover:border-[#F05A22]/40 transition cursor-pointer"
              title="Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Atelier actif selector */}
            <div className="hidden sm:flex items-center gap-2.5 bg-white/85 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-stone-200/70 shadow-[0_2px_8px_-4px_rgba(25,23,22,0.08)] text-xs font-medium text-stone-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F05A22] opacity-60"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F05A22]"></span>
              </span>
              <span className="font-bold text-[#191716]">{activeTenant?.raisonSociale || settings.raisonSociale}</span>
              <span className="text-stone-300">•</span>
              <span className="text-[10px] uppercase tracking-wider text-stone-500 font-bold bg-stone-100 px-2 py-0.5 rounded-full">
                {userRole.replace('_', ' ')}
              </span>
            </div>

            {/* Horloge temps réel */}
            <LiveClock variant="pill" />
          </div>

          {/* Droite : Actions rapides, Statut Supabase, Notifications & Profil */}
          <div className="flex items-center gap-2.5">
            {/* Statut de synchronisation Supabase */}
            <NetworkStatusBadge />

            {/* Action rapide Nouvelle Commande (desktop) */}
            {activeTab !== 'commandes' && (
              <button
                onClick={() => {
                  setOpenNewOrder(true);
                  handleNavigate('commandes');
                }}
                className="hidden md:inline-flex btn-fox-primary !py-2 !px-3.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Commande</span>
              </button>
            )}

            {/* Bouton Mode Sombre / Clair */}
            <button
              type="button"
              onClick={toggleTheme}
              className="w-10 h-10 rounded-full bg-white/90 dark:bg-[#231F1C] border border-stone-200/70 dark:border-white/10 shadow-xs flex items-center justify-center text-stone-700 dark:text-[#F2B866] hover:bg-white dark:hover:bg-[#2E2925] hover:border-[#F05A22]/40 hover:text-[#F05A22] transition cursor-pointer"
              title={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label={resolvedTheme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Cloche de notifications */}
            <div className="relative">
              <button
                onClick={() => setIsNotifDropdownOpen(!isNotifDropdownOpen)}
                className="w-10 h-10 rounded-full bg-white/90 border border-stone-200/70 shadow-xs flex items-center justify-center text-stone-700 hover:bg-white hover:border-[#F05A22]/40 hover:text-[#F05A22] transition relative cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#F05A22] ring-2 ring-white"></span>
                )}
              </button>

              {/* Dropdown notifications */}
              {isNotifDropdownOpen && (
                <div className="absolute right-0 mt-2.5 w-80 bg-white/95 backdrop-blur-xl rounded-2xl shadow-[0_20px_50px_-15px_rgba(25,23,22,0.2)] border border-stone-200/80 p-4 z-50 animate-fox-pop">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-100">
                    <span className="text-xs font-extrabold text-[#191716]">Alertes ({unreadNotifications.length})</span>
                    {unreadNotifications.length > 0 && (
                      <button 
                        onClick={() => markAllNotificationsAsRead()}
                        className="text-[11px] font-semibold text-[#F05A22] hover:underline cursor-pointer"
                      >
                        Tout marquer comme lu
                      </button>
                    )}
                  </div>
                  <div className="py-2 space-y-2 max-h-64 overflow-y-auto">
                    {notifications.length > 0 ? (
                      notifications.slice(0, 5).map(n => (
                        <div key={n.id} className="p-3 rounded-xl bg-[#FBF8F3] border border-stone-200/50 text-xs space-y-1 hover:border-[#F05A22]/30 transition">
                          <p className="font-bold text-stone-900">{n.titre}</p>
                          <p className="text-stone-600 text-[11px] leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-stone-400 text-center py-6">Aucune nouvelle alerte</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Guide d'accueil Atelier */}
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="hidden sm:inline-flex btn-fox-ghost !py-2 !px-3 !text-xs"
              title="Guide d'accueil"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F05A22]" />
              <span>Guide</span>
            </button>

            {/* Avatar utilisateur */}
            <div
              className="hidden sm:flex w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-[#FF7A3D] to-[#F05A22] text-white font-bold text-xs items-center justify-center shadow-[0_4px_12px_-2px_rgba(240,90,34,0.45)] ring-2 ring-white select-none"
              title={
                [currentUser?.prenom, currentUser?.nom].filter(Boolean).join(' ') ||
                currentUser?.email ||
                'Utilisateur'
              }
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.prenom || 'Profil'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                (
                  (currentUser?.prenom?.[0] || '') + (currentUser?.nom?.[0] || '') ||
                  (currentUser?.email || 'FC').slice(0, 2)
                ).toUpperCase()
              )}
            </div>

          </div>
        </header>

        {/* Contenu principal de la page sélectionnée */}
        <main className="flex-1 px-4 sm:px-8 py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {activeTab === 'dashboard' && (
                <Dashboard 
                  setActiveTab={(tab: string) => handleNavigate(tab as ActiveTab)} 
                  onNewOrder={() => {
                    setOpenNewOrder(true);
                    handleNavigate('commandes');
                  }}
                />
              )}
              {activeTab === 'clients' && <ClientSection />}
              {activeTab === 'commandes' && (
                <OrderSection
                  initialCreateMode={openNewOrder}
                  onConsumeCreateMode={() => setOpenNewOrder(false)}
                />
              )}
              {activeTab === 'atelier' && <AtelierSection />}
              {activeTab === 'calendrier' && <CalendarSection />}
              {activeTab === 'pos_caisse' && <PosCaisseSection />}
              {activeTab === 'stocks' && <StockSection />}
              {activeTab === 'factures' && <BillingSection />}
              {activeTab === 'equipe' && <PersonnelSection />}
              {activeTab === 'retouches' && <RetoucheSection />}
              {activeTab === 'saas_subscription' && <SubscriptionSection />}
              {activeTab === 'saas_superadmin' && isSuperAdmin && (
                <SuperAdminSection currentUser={currentUser} />
              )}
              {activeTab === 'settings' && <SettingsSection />}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Modal d'onboarding en 3 étapes */}
        <OnboardingModal
          isOpen={isOnboardingOpen}
          onClose={() => setIsOnboardingOpen(false)}
        />

        {/* Invite d'installation PWA native */}
        <PWAInstallPrompt />

        {/* ========================================================
            3. BARRE DE NAVIGATION INFÉRIEURE MOBILE FLOTTANTE
           ======================================================== */}
        <nav className="lg:hidden fixed bottom-3 left-3 right-3 z-40 bg-[#161412]/95 backdrop-blur-xl border border-white/10 rounded-2xl px-2 py-2 flex items-center justify-around shadow-[0_12px_36px_-8px_rgba(0,0,0,0.45)]">
          {[
            { id: 'dashboard', label: 'Accueil', icon: LayoutDashboard },
            { id: 'clients', label: 'Clients', icon: Users },
            { id: 'commandes', label: 'Commandes', icon: ShoppingBag, primary: true },
            { id: 'pos_caisse', label: 'Caisse', icon: Wallet },
            { id: 'settings', label: 'Réglages', icon: Settings },
          ].map((nav) => {
            const isActive = activeTab === nav.id;
            const Icon = nav.icon;
            if (nav.primary) {
              return (
                <button
                  key={nav.id}
                  onClick={() => handleNavigate(nav.id as ActiveTab)}
                  className="flex flex-col items-center -mt-6 cursor-pointer"
                >
                  <span className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-[#FF7A3D] to-[#F05A22] text-white shadow-[0_8px_20px_-4px_rgba(240,90,34,0.65)] ring-4 ring-[#FBF8F3] dark:ring-[#110F0E] transition-transform active:scale-95 ${isActive ? 'scale-105' : ''}`}>
                    <Icon className="w-5 h-5 stroke-[2.2]" />
                  </span>
                  <span className={`text-[10px] mt-1 font-bold ${isActive ? 'text-[#FF7A3D]' : 'text-stone-400'}`}>{nav.label}</span>
                </button>
              );
            }
            return (
              <button
                key={nav.id}
                onClick={() => handleNavigate(nav.id as ActiveTab)}
                className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                  isActive ? 'text-[#FF7A3D] font-bold' : 'text-stone-400 hover:text-white font-medium'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : ''}`} />
                <span className="text-[10px]">{nav.label}</span>
              </button>
            );
          })}
        </nav>

      </div>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <MainAppContent />
    </StoreProvider>
  );
}
