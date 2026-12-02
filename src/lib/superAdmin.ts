export const SUPER_ADMIN_EMAIL = 'khay.sarr93@gmail.com';
export const SUPPORT_WHATSAPP_NUMBER = '+221784904698';
export const SUPPORT_PHONE_DISPLAY = '+221 78 490 46 98';

export function isSuperAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === SUPER_ADMIN_EMAIL);
}

export function isSuperAdminUser(user: any): boolean {
  return isSuperAdminEmail(user?.email);
}

export type SubscriptionDuration = '1_mois' | '3_mois' | '6_mois' | '1_an';

export const DURATION_OPTIONS: {
  id: SubscriptionDuration;
  label: string;
  months: number;
  planKey: 'mensuel' | 'trimestriel' | 'semestriel' | 'annuel';
  defaultAmount: number;
}[] = [
  { id: '1_mois', label: '1 mois', months: 1, planKey: 'mensuel', defaultAmount: 15000 },
  { id: '3_mois', label: '3 mois', months: 3, planKey: 'trimestriel', defaultAmount: 40000 },
  { id: '6_mois', label: '6 mois', months: 6, planKey: 'semestriel', defaultAmount: 75000 },
  { id: '1_an', label: '1 an', months: 12, planKey: 'annuel', defaultAmount: 140000 },
];

export function computeEndDateFromDuration(
  months: number,
  baseDate?: string | null
): { startDate: string; endDate: string } {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const formatYMD = (d: Date) =>
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  let anchor = todayStart;
  if (baseDate) {
    const parsed = new Date(baseDate);
    if (!Number.isNaN(parsed.getTime())) {
      const parsedStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      if (parsedStart > todayStart) {
        anchor = parsedStart;
      }
    }
  }

  const end = new Date(anchor.getFullYear(), anchor.getMonth() + months, anchor.getDate());
  return {
    startDate: formatYMD(todayStart),
    endDate: formatYMD(end),
  };
}

export function evaluateTenantAccess(params: {
  userEmail?: string | null;
  statut?: string | null;
  dateFin?: string | null;
}): {
  blocked: boolean;
  reason?: 'pause' | 'suspendu' | 'expire';
  statusLabel?: string;
} {
  if (isSuperAdminEmail(params.userEmail)) {
    return { blocked: false };
  }

  const statut = (params.statut || '').toLowerCase();
  if (statut === 'pause') {
    return {
      blocked: true,
      reason: 'pause',
      statusLabel: 'Abonnement en pause',
    };
  }

  if (statut === 'suspendu' || statut === 'impaye' || statut === 'resilie') {
    return {
      blocked: true,
      reason: 'suspendu',
      statusLabel: statut === 'impaye' ? 'Abonnement impayé / suspendu' : 'Abonnement suspendu',
    };
  }

  if (params.dateFin) {
    const endParsed = new Date(params.dateFin);
    if (!Number.isNaN(endParsed.getTime())) {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const endStart = new Date(endParsed.getFullYear(), endParsed.getMonth(), endParsed.getDate());
      if (endStart < todayStart) {
        return {
          blocked: true,
          reason: 'expire',
          statusLabel: 'Abonnement expiré',
        };
      }
    }
  }

  return { blocked: false };
}

export const SUPER_ADMIN_MIGRATION_SQL = `-- ==============================================================================
-- FOX COUTURE — MIGRATION SUPER ADMINISTRATEUR SAAS (khay.sarr93@gmail.com)
-- À coller dans Supabase -> SQL Editor -> New Query -> RUN
-- ==============================================================================

ALTER TABLE public.fox_entreprises
    ADD COLUMN IF NOT EXISTS gerant_nom TEXT,
    ADD COLUMN IF NOT EXISTS date_inscription DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS statut_abonnement TEXT DEFAULT 'essai',
    ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'essai',
    ADD COLUMN IF NOT EXISTS date_debut_abonnement DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS date_fin_abonnement DATE DEFAULT (CURRENT_DATE + INTERVAL '15 days'),
    ADD COLUMN IF NOT EXISTS statut_paiement TEXT DEFAULT 'en_attente',
    ADD COLUMN IF NOT EXISTS montant_abonnement NUMERIC DEFAULT 0;

UPDATE public.fox_entreprises
SET
    date_inscription = COALESCE(date_inscription, CURRENT_DATE),
    statut_abonnement = COALESCE(statut_abonnement, 'essai'),
    plan = COALESCE(plan, 'essai'),
    date_debut_abonnement = COALESCE(date_debut_abonnement, CURRENT_DATE),
    date_fin_abonnement = COALESCE(date_fin_abonnement, (CURRENT_DATE + INTERVAL '15 days')::date),
    statut_paiement = COALESCE(statut_paiement, 'en_attente'),
    montant_abonnement = COALESCE(montant_abonnement, 0)
WHERE statut_abonnement IS NULL
   OR plan IS NULL
   OR date_fin_abonnement IS NULL
   OR statut_paiement IS NULL;

CREATE INDEX IF NOT EXISTS idx_fox_entreprises_statut_abo ON public.fox_entreprises(statut_abonnement);
CREATE INDEX IF NOT EXISTS idx_fox_entreprises_date_fin ON public.fox_entreprises(date_fin_abonnement);

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_entreprises;
CREATE POLICY "fox_super_admin_all" ON public.fox_entreprises FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_clients;
CREATE POLICY "fox_super_admin_all" ON public.fox_clients FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_mesures;
CREATE POLICY "fox_super_admin_all" ON public.fox_mesures FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_commandes;
CREATE POLICY "fox_super_admin_all" ON public.fox_commandes FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_tissus;
CREATE POLICY "fox_super_admin_all" ON public.fox_tissus FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_fournisseurs;
CREATE POLICY "fox_super_admin_all" ON public.fox_fournisseurs FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_employes;
CREATE POLICY "fox_super_admin_all" ON public.fox_employes FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_rendez_vous;
CREATE POLICY "fox_super_admin_all" ON public.fox_rendez_vous FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_factures;
CREATE POLICY "fox_super_admin_all" ON public.fox_factures FOR ALL TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

NOTIFY pgrst, 'reload schema';`;
