import React, { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import {
  AlertTriangle,
  Building,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Database,
  ExternalLink,
  Mail,
  PauseCircle,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  TrendingUp,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { FormuleSaaS, StatutSaaS, Tenant } from '../types';
import {
  CloudEntrepriseRecord,
  deleteEntrepriseCompletelyFromSupabase,
  fetchAllEntreprisesFromSupabase,
  updateEntrepriseSubscriptionInSupabase,
} from '../lib/sync';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  computeEndDateFromDuration,
  DURATION_OPTIONS,
  isSuperAdminUser,
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_MIGRATION_SQL,
  SubscriptionDuration,
} from '../lib/superAdmin';
import LiveClock from './LiveClock';

interface SuperAdminSectionProps {
  currentUser: any;
}

interface UnifiedCompanyRow {
  id: string;
  raisonSociale: string;
  gerantNom: string;
  email: string;
  telephone: string;
  adresse: string;
  dateInscription: string;
  dateDebutAbonnement: string;
  dateFinAbonnement: string;
  statutAbonnement: 'actif' | 'essai' | 'pause' | 'suspendu' | 'impaye';
  plan: string;
  statutPaiement: 'paye' | 'en_attente' | 'impaye';
  montantAbonnement: number;
  inCloud: boolean;
  isExpired: boolean;
  daysLeft: number | null;
}

function isDatePast(dateStr?: string | null): { isExpired: boolean; daysLeft: number | null } {
  if (!dateStr) return { isExpired: false, daysLeft: null };
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return { isExpired: false, daysLeft: null };
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const diffDays = Math.ceil((endStart.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
  return {
    isExpired: diffDays < 0,
    daysLeft: diffDays,
  };
}

function normalizeStatut(raw?: string | null): UnifiedCompanyRow['statutAbonnement'] {
  const s = (raw || '').toLowerCase();
  if (s === 'actif') return 'actif';
  if (s === 'pause') return 'pause';
  if (s === 'impaye') return 'impaye';
  if (s === 'suspendu' || s === 'resilie') return 'suspendu';
  return 'essai';
}

function formatPlanLabel(plan?: string | null): string {
  switch ((plan || '').toLowerCase()) {
    case 'mensuel':
      return 'Pro · 1 mois';
    case 'trimestriel':
      return 'Pro · 3 mois';
    case 'semestriel':
      return 'Pro · 6 mois';
    case 'annuel':
      return 'Pro · 1 an';
    default:
      return 'Essai gratuit';
  }
}

export default function SuperAdminSection({ currentUser }: SuperAdminSectionProps) {
  const { tenants, updateTenant, deleteTenant, setCurrentTenantId } = useStore();

  // Sécurité stricte côté composant
  if (!isSuperAdminUser(currentUser)) {
    return null;
  }

  const [cloudRows, setCloudRows] = useState<CloudEntrepriseRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);

  // Recherche & Filtres
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'actif' | 'essai' | 'pause' | 'suspendu' | 'impaye'
  >('all');

  // Modal Valider Paiement / Activer
  const [activatingCompany, setActivatingCompany] = useState<UnifiedCompanyRow | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<SubscriptionDuration>('1_mois');
  const [paymentAmountInput, setPaymentAmountInput] = useState<number>(15000);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Modal Suppression stricte
  const [deletingCompany, setDeletingCompany] = useState<UnifiedCompanyRow | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadCompaniesFromSupabase = async () => {
    if (!isSupabaseConfigured) return;
    setLoadingCloud(true);
    const res = await fetchAllEntreprisesFromSupabase();
    setLoadingCloud(false);
    if (res.ok) {
      setCloudRows(res.entreprises);
      setNeedsMigration(Boolean(res.needsMigration));
    } else if (res.error) {
      setFeedback({ ok: false, text: `Lecture Supabase : ${res.error}` });
    }
  };

  useEffect(() => {
    loadCompaniesFromSupabase();
  }, []);

  // Fusionne les entreprises Supabase (prioritaires) et locales
  const allCompanies = useMemo<UnifiedCompanyRow[]>(() => {
    const map = new Map<string, UnifiedCompanyRow>();

    cloudRows.forEach((c) => {
      const localMatch = tenants.find((t) => t.id === c.id);
      const { isExpired, daysLeft } = isDatePast(c.date_fin_abonnement);
      map.set(c.id, {
        id: c.id,
        raisonSociale: c.raison_sociale,
        gerantNom: c.gerant_nom || localMatch?.admin?.nom || 'Non renseigné',
        email: c.email || localMatch?.admin?.email || '—',
        telephone: c.telephone || localMatch?.admin?.telephone || '—',
        adresse: c.adresse || localMatch?.adresse || '—',
        dateInscription: c.date_inscription || localMatch?.dateInscription || '—',
        dateDebutAbonnement: c.date_debut_abonnement || '—',
        dateFinAbonnement: c.date_fin_abonnement || localMatch?.dateExpiration || '',
        statutAbonnement: normalizeStatut(c.statut_abonnement),
        plan: c.plan || localMatch?.formule || 'essai',
        statutPaiement: c.statut_paiement || 'en_attente',
        montantAbonnement: Number(c.montant_abonnement || 0),
        inCloud: true,
        isExpired,
        daysLeft,
      });
    });

    tenants.forEach((t) => {
      if (map.has(t.id)) return;
      const { isExpired, daysLeft } = isDatePast(t.dateExpiration);
      const paidSum = t.paiements
        .filter((p) => p.statut === 'reussi')
        .reduce((acc, p) => acc + p.montant, 0);
      map.set(t.id, {
        id: t.id,
        raisonSociale: t.raisonSociale,
        gerantNom: t.admin?.nom || 'Gérant',
        email: t.admin?.email || '—',
        telephone: t.admin?.telephone || '—',
        adresse: t.adresse || '—',
        dateInscription: t.dateInscription || '—',
        dateDebutAbonnement: t.dateDebutAbonnement || t.dateInscription || '—',
        dateFinAbonnement: t.dateExpiration || '',
        statutAbonnement: normalizeStatut(t.statut),
        plan: t.formule || 'essai',
        statutPaiement:
          t.statutPaiement || (paidSum > 0 ? 'paye' : t.statut === 'suspendu' ? 'impaye' : 'en_attente'),
        montantAbonnement: t.montantAbonnement ?? paidSum,
        inCloud: false,
        isExpired,
        daysLeft,
      });
    });

    return Array.from(map.values()).sort((a, b) =>
      (b.dateInscription || '').localeCompare(a.dateInscription || '')
    );
  }, [cloudRows, tenants]);

  // Indicateurs clés (KPIs)
  const kpis = useMemo(() => {
    const total = allCompanies.length;
    const activePaid = allCompanies.filter(
      (c) => c.statutAbonnement === 'actif' && !c.isExpired
    ).length;
    const trial = allCompanies.filter((c) => c.statutAbonnement === 'essai' && !c.isExpired).length;
    const paused = allCompanies.filter((c) => c.statutAbonnement === 'pause').length;
    const suspendedOrExpired = allCompanies.filter(
      (c) =>
        c.statutAbonnement === 'suspendu' ||
        c.statutAbonnement === 'impaye' ||
        c.isExpired
    ).length;

    const totalRevenue = allCompanies.reduce(
      (sum, c) => (c.statutPaiement === 'paye' ? sum + (c.montantAbonnement || 0) : sum),
      0
    );

    const monthlyMRR = allCompanies.reduce((sum, c) => {
      if (c.statutAbonnement !== 'actif' || c.statutPaiement !== 'paye') return sum;
      const amt = c.montantAbonnement || 0;
      switch (c.plan.toLowerCase()) {
        case 'trimestriel':
          return sum + Math.round(amt / 3);
        case 'semestriel':
          return sum + Math.round(amt / 6);
        case 'annuel':
          return sum + Math.round(amt / 12);
        default:
          return sum + amt;
      }
    }, 0);

    return {
      total,
      activePaid,
      trial,
      paused,
      suspendedOrExpired,
      totalRevenue,
      monthlyMRR,
    };
  }, [allCompanies]);

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCompanies.filter((c) => {
      const matchesSearch =
        !q ||
        c.raisonSociale.toLowerCase().includes(q) ||
        c.gerantNom.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.telephone.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'all') return true;
      return c.statutAbonnement === statusFilter;
    });
  }, [allCompanies, search, statusFilter]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPER_ADMIN_MIGRATION_SQL);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 3000);
    } catch {
      setShowSqlModal(true);
    }
  };

  const openActivateModal = (company: UnifiedCompanyRow) => {
    setActivatingCompany(company);
    setSelectedDuration('1_mois');
    setPaymentAmountInput(15000);
    setFeedback(null);
  };

  const handleSelectDuration = (durId: SubscriptionDuration) => {
    setSelectedDuration(durId);
    const opt = DURATION_OPTIONS.find((o) => o.id === durId);
    if (opt) {
      setPaymentAmountInput(opt.defaultAmount);
    }
  };

  const previewDates = useMemo(() => {
    const opt = DURATION_OPTIONS.find((o) => o.id === selectedDuration) || DURATION_OPTIONS[0];
    return computeEndDateFromDuration(opt.months, activatingCompany?.dateFinAbonnement);
  }, [selectedDuration, activatingCompany]);

  const handleConfirmActivatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activatingCompany) return;

    const opt = DURATION_OPTIONS.find((o) => o.id === selectedDuration) || DURATION_OPTIONS[0];
    const { startDate, endDate } = previewDates;
    const amount = Math.max(0, Number(paymentAmountInput) || 0);

    setActionBusyId(activatingCompany.id);
    setFeedback(null);

    if (activatingCompany.inCloud && isSupabaseConfigured) {
      const res = await updateEntrepriseSubscriptionInSupabase(activatingCompany.id, {
        statut_abonnement: 'actif',
        plan: opt.planKey,
        date_debut_abonnement: startDate,
        date_fin_abonnement: endDate,
        statut_paiement: 'paye',
        montant_abonnement: amount,
      });

      if (!res.ok) {
        setActionBusyId(null);
        if (res.needsMigration) setNeedsMigration(true);
        setFeedback({ ok: false, text: res.message });
        return;
      }
    }

    const localMatch = tenants.find((t) => t.id === activatingCompany.id);
    if (localMatch) {
      const updatedLocal: Tenant = {
        ...localMatch,
        statut: 'actif',
        formule: opt.planKey as FormuleSaaS,
        dateDebutAbonnement: startDate,
        dateExpiration: endDate,
        statutPaiement: 'paye',
        montantAbonnement: amount,
      };
      updateTenant(updatedLocal);
    }

    setCloudRows((prev) =>
      prev.map((row) =>
        row.id === activatingCompany.id
          ? {
              ...row,
              statut_abonnement: 'actif',
              plan: opt.planKey,
              date_debut_abonnement: startDate,
              date_fin_abonnement: endDate,
              statut_paiement: 'paye',
              montant_abonnement: amount,
            }
          : row
      )
    );

    setActionBusyId(null);
    setFeedback({
      ok: true,
      text: `Abonnement activé pour « ${activatingCompany.raisonSociale} » (${opt.label}, fin le ${endDate}).`,
    });
    setActivatingCompany(null);
  };

  const handleQuickStatusChange = async (
    company: UnifiedCompanyRow,
    targetStatus: 'pause' | 'suspendu'
  ) => {
    setActionBusyId(company.id);
    setFeedback(null);

    const paymentPatch = targetStatus === 'suspendu' ? 'impaye' : company.statutPaiement;

    if (company.inCloud && isSupabaseConfigured) {
      const res = await updateEntrepriseSubscriptionInSupabase(company.id, {
        statut_abonnement: targetStatus,
        statut_paiement: paymentPatch,
      });

      if (!res.ok) {
        setActionBusyId(null);
        if (res.needsMigration) setNeedsMigration(true);
        setFeedback({ ok: false, text: res.message });
        return;
      }
    }

    const localMatch = tenants.find((t) => t.id === company.id);
    if (localMatch) {
      updateTenant({
        ...localMatch,
        statut: targetStatus as StatutSaaS,
        statutPaiement: paymentPatch,
      });
    }

    setCloudRows((prev) =>
      prev.map((row) =>
        row.id === company.id
          ? {
              ...row,
              statut_abonnement: targetStatus,
              statut_paiement: paymentPatch,
            }
          : row
      )
    );

    setActionBusyId(null);
    setFeedback({
      ok: true,
      text:
        targetStatus === 'pause'
          ? `Accès mis en pause pour « ${company.raisonSociale} ».`
          : `Accès suspendu pour « ${company.raisonSociale} ».`,
    });
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletingCompany) return;
    if (deleteConfirmInput.trim() !== deletingCompany.raisonSociale.trim()) return;

    setDeleteBusy(true);
    setFeedback(null);

    if (deletingCompany.inCloud && isSupabaseConfigured) {
      const res = await deleteEntrepriseCompletelyFromSupabase(deletingCompany.id);
      if (!res.ok) {
        setDeleteBusy(false);
        setFeedback({ ok: false, text: res.message });
        return;
      }
    }

    deleteTenant(deletingCompany.id);
    setCloudRows((prev) => prev.filter((row) => row.id !== deletingCompany.id));

    setDeleteBusy(false);
    setFeedback({
      ok: true,
      text: `L'entreprise « ${deletingCompany.raisonSociale} » et toutes ses données liées ont été supprimées.`,
    });
    setDeletingCompany(null);
    setDeleteConfirmInput('');
  };

  const renderStatusBadge = (company: UnifiedCompanyRow) => {
    if (company.statutAbonnement === 'pause') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-500/30">
          <PauseCircle className="w-3 h-3" /> En pause
        </span>
      );
    }
    if (company.statutAbonnement === 'suspendu' || company.statutAbonnement === 'impaye') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-500/30">
          <XCircle className="w-3 h-3" /> {company.statutAbonnement === 'impaye' ? 'Impayé' : 'Suspendu'}
        </span>
      );
    }
    if (company.statutAbonnement === 'actif') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" /> Actif
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-500/20 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-500/30">
        <Clock className="w-3 h-3" /> Essai
      </span>
    );
  };

  const renderPaymentBadge = (company: UnifiedCompanyRow) => {
    if (company.statutPaiement === 'paye') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
          Payé
        </span>
      );
    }
    if (company.statutPaiement === 'impaye') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
          Impayé
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
        En attente
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fox-in" id="super-admin-saas-dashboard">
      {/* Header Editorial Super Admin */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <LiveClock variant="inline" />
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[#191716] dark:bg-[#F2B866]/15 text-[#F2B866] border border-[#F2B866]/30">
              <Crown className="w-3 h-3" /> Propriétaire SaaS · {SUPER_ADMIN_EMAIL}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#191716] dark:text-[#F5F0EA] tracking-tight font-display">
            Administration <span className="text-gradient-fox">SaaS</span>
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Contrôle global multi-tenant des ateliers inscrits, abonnements, encaissements et accès Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowSqlModal(true)}
            className="btn-fox-ghost !py-2 !px-3.5 text-xs"
          >
            <Database className="w-3.5 h-3.5 text-[#F05A22]" />
            <span>SQL Supabase</span>
          </button>

          <button
            type="button"
            onClick={loadCompaniesFromSupabase}
            disabled={loadingCloud}
            className="btn-fox-primary text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
            <span>{loadingCloud ? 'Synchronisation...' : 'Actualiser Supabase'}</span>
          </button>
        </div>
      </div>

      {/* Alerte migration SQL si colonnes manquantes */}
      {needsMigration && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Migration SQL Super Admin requise dans Supabase
              </p>
              <p className="text-amber-800 dark:text-amber-300/90">
                Ajoutez les colonnes <code>statut_abonnement</code>, <code>plan</code>, <code>date_fin_abonnement</code>, <code>statut_paiement</code> et les politiques RLS Super Admin.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopySql}
              className="px-3 py-1.5 rounded-xl bg-[#191716] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {sqlCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{sqlCopied ? 'SQL copié !' : 'Copier le script SQL'}</span>
            </button>
            <a
              href="https://supabase.com/dashboard/project/ttctagiehgusgoksctxv/sql/new"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#231F1C] border border-amber-300 dark:border-amber-500/30 text-xs font-bold flex items-center gap-1"
            >
              <span>SQL Editor</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

      {/* Feedback notification */}
      {feedback && (
        <div
          className={`rounded-2xl p-3.5 text-xs font-semibold flex items-center justify-between gap-3 border animate-fox-pop ${
            feedback.ok
              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPIs Strip (5 cartes) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card-fox p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">Total entreprises</span>
            <span className="w-8 h-8 rounded-xl bg-[#FFEDE5] text-[#F05A22] flex items-center justify-center">
              <Building className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-extrabold font-display tabular mt-2">{kpis.total}</div>
          <span className="text-[11px] text-stone-500 font-medium">Ateliers inscrits</span>
        </div>

        <div className="card-fox p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">Actifs (payés)</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-extrabold font-display text-emerald-700 dark:text-emerald-400 tabular mt-2">
            {kpis.activePaid}
          </div>
          <span className="text-[11px] text-stone-500 font-medium">Accès complet actif</span>
        </div>

        <div className="card-fox p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">En essai</span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-extrabold font-display tabular mt-2">{kpis.trial}</div>
          <span className="text-[11px] text-stone-500 font-medium">En pause : {kpis.paused}</span>
        </div>

        <div className="card-fox p-5 flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">Suspendus / Expirés</span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </span>
          </div>
          <div className="text-3xl font-extrabold font-display text-rose-600 dark:text-rose-400 tabular mt-2">
            {kpis.suspendedOrExpired}
          </div>
          <span className="text-[11px] text-stone-500 font-medium">Bloqués ou échus</span>
        </div>

        <div className="bg-gradient-to-br from-[#231f1c] via-[#191716] to-[#110f0e] text-white rounded-3xl p-5 flex flex-col justify-between min-h-[124px] border border-white/10 shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-400 font-semibold">Revenu encaissé</span>
            <span className="w-8 h-8 rounded-xl bg-white/10 text-[#F2B866] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-display text-[#F2B866] tabular mt-2">
            {kpis.totalRevenue.toLocaleString('fr-FR')} F
          </div>
          <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> MRR : {kpis.monthlyMRR.toLocaleString('fr-FR')} F/mois
          </span>
        </div>
      </div>

      {/* Barre de recherche & filtres par statut */}
      <div className="card-fox p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom d'atelier, gérant, email ou téléphone..."
            className="w-full bg-[#FBF8F3] dark:bg-[#14110F] border border-stone-200/80 dark:border-white/10 rounded-2xl py-2.5 pl-10 pr-4 text-xs font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tous' },
              { id: 'actif', label: 'Actif' },
              { id: 'essai', label: 'Essai' },
              { id: 'pause', label: 'En pause' },
              { id: 'suspendu', label: 'Suspendu' },
              { id: 'impaye', label: 'Impayé' },
            ] as const
          ).map((f) => {
            const count =
              f.id === 'all'
                ? allCompanies.length
                : allCompanies.filter((c) => c.statutAbonnement === f.id).length;
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#191716] dark:bg-[#F05A22] text-white shadow-xs'
                    : 'bg-[#EFEAE1] dark:bg-[#231F1C] text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-[#2E2925]'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular ${
                    active ? 'bg-white/20 text-white' : 'bg-white/70 dark:bg-white/10'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tableau multi-tenant complet (fox_entreprises) */}
      <div className="card-fox overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FBF8F3] dark:bg-[#14110F] text-stone-500 font-bold text-[11px] uppercase tracking-wider border-b border-stone-200/80 dark:border-white/10">
              <tr>
                <th className="p-4">Entreprise / Atelier</th>
                <th className="p-4">Gérant & Contact</th>
                <th className="p-4">Inscription & Expiration</th>
                <th className="p-4">Plan & Paiement</th>
                <th className="p-4">Statut</th>
                <th className="p-4 text-right">Actions SaaS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-white/5">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-stone-500">
                    Aucune entreprise trouvée pour ce filtre.
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((c) => {
                  const isBusy = actionBusyId === c.id;
                  return (
                    <tr key={c.id} className="hover:bg-[#FBF8F3] dark:hover:bg-white/5 transition">
                      {/* Entreprise */}
                      <td className="p-4 align-top">
                        <div className="font-extrabold text-sm text-[#191716] dark:text-[#F5F0EA]">
                          {c.raisonSociale}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[10px] font-mono text-stone-400">{c.id}</span>
                          {c.inCloud ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Cloud
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/10 text-stone-500">
                              Local
                            </span>
                          )}
                          {tenants.some((t) => t.id === c.id) && (
                            <button
                              type="button"
                              onClick={() => setCurrentTenantId(c.id)}
                              className="text-[10px] font-bold text-[#F05A22] hover:underline cursor-pointer"
                              title="Basculer sur cet atelier local"
                            >
                              Ouvrir
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Gérant & Contact */}
                      <td className="p-4 align-top space-y-1">
                        <div className="font-semibold text-[#191716] dark:text-[#F5F0EA] flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[#F05A22] shrink-0" />
                          <span>{c.gerantNom}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 flex items-center gap-1.5">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[190px]">{c.email}</span>
                        </div>
                        <div className="text-[11px] text-stone-500 flex items-center gap-1.5">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span>{c.telephone}</span>
                        </div>
                      </td>

                      {/* Dates */}
                      <td className="p-4 align-top space-y-1 tabular">
                        <div className="text-[11px] text-stone-500">
                          Inscrit : <strong className="text-stone-800 dark:text-stone-200">{c.dateInscription}</strong>
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Expire :{' '}
                          <strong
                            className={
                              c.isExpired
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-stone-800 dark:text-stone-200'
                            }
                          >
                            {c.dateFinAbonnement || '—'}
                          </strong>
                        </div>
                        {c.daysLeft !== null && (
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              c.daysLeft < 0
                                ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                : c.daysLeft <= 5
                                  ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                                  : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300'
                            }`}
                          >
                            {c.daysLeft < 0
                              ? `Expiré depuis ${Math.abs(c.daysLeft)} j`
                              : `${c.daysLeft} j restant(s)`}
                          </span>
                        )}
                      </td>

                      {/* Plan & Paiement */}
                      <td className="p-4 align-top space-y-1.5">
                        <div className="font-bold text-[#191716] dark:text-[#F5F0EA]">
                          {formatPlanLabel(c.plan)}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {renderPaymentBadge(c)}
                          {c.montantAbonnement > 0 && (
                            <span className="text-[11px] font-extrabold text-[#F05A22] tabular">
                              {c.montantAbonnement.toLocaleString('fr-FR')} F
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Statut */}
                      <td className="p-4 align-top">{renderStatusBadge(c)}</td>

                      {/* Actions */}
                      <td className="p-4 align-top">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openActivateModal(c)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                            title="Valider le paiement et activer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Activer</span>
                          </button>

                          {c.statutAbonnement !== 'pause' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickStatusChange(c, 'pause')}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-300/60 dark:border-amber-500/30 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                              title="Mettre l'accès en pause"
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </button>
                          )}

                          {c.statutAbonnement !== 'suspendu' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleQuickStatusChange(c, 'suspendu')}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-200 border border-rose-300/60 dark:border-rose-500/30 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
                              title="Suspendre pour impayé ou fin d'abonnement"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Suspendre</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setDeletingCompany(c);
                              setDeleteConfirmInput('');
                            }}
                            className="p-1.5 rounded-xl bg-stone-100 dark:bg-white/10 hover:bg-rose-600 hover:text-white text-stone-500 dark:text-stone-300 transition cursor-pointer disabled:opacity-50"
                            title="Supprimer définitivement l'entreprise"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal : Activer / Valider un paiement */}
      {activatingCompany && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#1B1816] rounded-3xl border border-stone-200/80 dark:border-white/10 shadow-2xl p-6 space-y-5 animate-fox-pop">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#191716] dark:text-[#F5F0EA] font-display">
                  Valider le paiement & activer
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Atelier : <strong className="text-[#F05A22]">{activatingCompany.raisonSociale}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivatingCompany(null)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmActivatePayment} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold block">Choisir la durée d&apos;abonnement</label>
                <div className="grid grid-cols-2 gap-2">
                  {DURATION_OPTIONS.map((opt) => {
                    const selected = selectedDuration === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDuration(opt.id)}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          selected
                            ? 'border-[#F05A22] bg-[#FFEDE5] dark:bg-[#F05A22]/20'
                            : 'border-stone-200 dark:border-white/10 hover:border-[#F05A22]/40'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.label}</div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-300 tabular mt-0.5">
                          {opt.defaultAmount.toLocaleString('fr-FR')} FCFA
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">Montant encaissé (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={paymentAmountInput}
                  onChange={(e) => setPaymentAmountInput(Number(e.target.value))}
                  className="w-full rounded-xl border border-stone-200 dark:border-white/10 bg-[#FBF8F3] dark:bg-[#14110F] px-3.5 py-2.5 text-sm font-bold tabular"
                />
              </div>

              <div className="rounded-2xl bg-[#FBF8F3] dark:bg-[#14110F] border border-stone-200/70 dark:border-white/10 p-3.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-stone-500">Nouveau statut :</span>
                  <strong className="text-emerald-600 dark:text-emerald-400">Actif · Payé</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Début :</span>
                  <strong className="tabular">{previewDates.startDate}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Nouvelle expiration :</span>
                  <strong className="text-[#F05A22] tabular">{previewDates.endDate}</strong>
                </div>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActivatingCompany(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 dark:border-white/10 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={actionBusyId === activatingCompany.id}
                  className="flex-1 btn-fox-primary !py-2.5 text-xs font-bold"
                >
                  {actionBusyId === activatingCompany.id ? 'Activation...' : 'Confirmer et activer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal : Suppression stricte (saisie du nom exact de l'entreprise) */}
      {deletingCompany && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#1B1816] rounded-3xl border border-rose-200 dark:border-rose-500/30 shadow-2xl p-6 space-y-4 animate-fox-pop">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-rose-700 dark:text-rose-300 font-display">
                    Supprimer définitivement
                  </h3>
                  <p className="text-[11px] text-stone-500">Action irréversible dans Supabase & en local</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeletingCompany(null)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              Cette action supprimera l&apos;entreprise <strong>{deletingCompany.raisonSociale}</strong> et toutes ses données liées (clients, commandes, mesures, employés, tissus, factures, rendez-vous et fournisseurs).
            </p>

            <form onSubmit={handleConfirmDelete} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  Recopiez exactement <span className="font-extrabold text-rose-600">{deletingCompany.raisonSociale}</span> pour confirmer :
                </label>
                <input
                  type="text"
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder={deletingCompany.raisonSociale}
                  className="w-full rounded-xl border border-rose-200 dark:border-rose-500/30 bg-[#FBF8F3] dark:bg-[#14110F] px-3.5 py-2.5 text-xs font-bold"
                />
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeletingCompany(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-200 dark:border-white/10 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={
                    deleteBusy ||
                    deleteConfirmInput.trim() !== deletingCompany.raisonSociale.trim()
                  }
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {deleteBusy ? 'Suppression...' : 'Supprimer tout'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal : Script SQL Super Admin */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-[#1B1816] rounded-3xl border border-stone-200/80 dark:border-white/10 shadow-2xl p-6 space-y-4 animate-fox-pop">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold font-display">
                  Script SQL Super Administrateur (Supabase)
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Ajoute les colonnes d&apos;abonnement et autorise <strong>{SUPER_ADMIN_EMAIL}</strong> via RLS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="max-h-72 overflow-auto rounded-2xl bg-[#161412] text-stone-200 p-4 text-[11px] font-mono leading-relaxed">
              {SUPER_ADMIN_MIGRATION_SQL}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="https://supabase.com/dashboard/project/ttctagiehgusgoksctxv/sql/new"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#F05A22] hover:underline inline-flex items-center gap-1"
              >
                <span>Ouvrir Supabase SQL Editor</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="btn-fox-primary text-xs font-bold"
                >
                  {sqlCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{sqlCopied ? 'Copié !' : 'Copier le SQL'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
