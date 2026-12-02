-- ==============================================================================
-- FOX COUTURE — MIGRATION SUPER ADMINISTRATEUR SAAS (khay.sarr93@gmail.com)
-- À coller dans Supabase -> SQL Editor -> New Query -> RUN
-- ==============================================================================

-- 1. Ajout des colonnes d'abonnement et de gestion SaaS sur fox_entreprises
ALTER TABLE public.fox_entreprises
    ADD COLUMN IF NOT EXISTS gerant_nom TEXT,
    ADD COLUMN IF NOT EXISTS date_inscription DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS statut_abonnement TEXT DEFAULT 'essai',
    ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'essai',
    ADD COLUMN IF NOT EXISTS date_debut_abonnement DATE DEFAULT CURRENT_DATE,
    ADD COLUMN IF NOT EXISTS date_fin_abonnement DATE DEFAULT (CURRENT_DATE + INTERVAL '15 days'),
    ADD COLUMN IF NOT EXISTS statut_paiement TEXT DEFAULT 'en_attente',
    ADD COLUMN IF NOT EXISTS montant_abonnement NUMERIC DEFAULT 0;

-- 2. Initialisation des lignes existantes qui n'ont pas encore ces colonnes renseignées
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

-- 3. Index pour filtrage rapide par statut et date de fin d'abonnement
CREATE INDEX IF NOT EXISTS idx_fox_entreprises_statut_abo ON public.fox_entreprises(statut_abonnement);
CREATE INDEX IF NOT EXISTS idx_fox_entreprises_date_fin ON public.fox_entreprises(date_fin_abonnement);

-- 4. Politiques RLS dédiées au Super Administrateur SaaS (khay.sarr93@gmail.com)
-- Autorise lecture, modification et suppression multi-tenant sur toutes les tables fox_*
DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_entreprises;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_entreprises
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_clients;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_clients
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_mesures;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_mesures
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_commandes;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_commandes
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_tissus;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_tissus
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_fournisseurs;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_fournisseurs
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_employes;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_employes
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_rendez_vous;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_rendez_vous
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

DROP POLICY IF EXISTS "fox_super_admin_all" ON public.fox_factures;
CREATE POLICY "fox_super_admin_all"
    ON public.fox_factures
    FOR ALL
    TO authenticated
    USING (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com')
    WITH CHECK (lower(coalesce(auth.jwt() ->> 'email', '')) = 'khay.sarr93@gmail.com');

-- 5. Rafraîchir le cache PostgREST
NOTIFY pgrst, 'reload schema';
