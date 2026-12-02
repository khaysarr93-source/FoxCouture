-- ==============================================================================
-- FOX COUTURE — INSTALLATION PRODUCTION SUPABASE (NON-DESTRUCTIF)
-- À coller dans Supabase -> SQL Editor -> New Query -> RUN
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.fox_entreprises (
    id TEXT PRIMARY KEY,
    raison_sociale TEXT NOT NULL,
    gerant_nom TEXT,
    telephone TEXT,
    email TEXT,
    adresse TEXT,
    ninea TEXT,
    devise TEXT DEFAULT 'FCFA',
    date_inscription DATE DEFAULT CURRENT_DATE,
    statut_abonnement TEXT DEFAULT 'essai',
    plan TEXT DEFAULT 'essai',
    date_debut_abonnement DATE DEFAULT CURRENT_DATE,
    date_fin_abonnement DATE DEFAULT (CURRENT_DATE + INTERVAL '15 days'),
    statut_paiement TEXT DEFAULT 'en_attente',
    montant_abonnement NUMERIC DEFAULT 0,
    settings JSONB DEFAULT '{}'::jsonb,
    caisse_state JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_clients (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    prenom TEXT NOT NULL,
    nom TEXT NOT NULL,
    telephone TEXT,
    email TEXT,
    adresse TEXT,
    avatar_color TEXT,
    date_creation TEXT,
    preferences JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_mesures (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    type_vetement TEXT,
    date_prise TEXT,
    mensurations JSONB DEFAULT '{}'::jsonb,
    notes TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_commandes (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    reference TEXT NOT NULL,
    client_id TEXT NOT NULL,
    date_commande TEXT,
    modele_nom TEXT NOT NULL,
    modele_categorie TEXT,
    tissu_nom TEXT,
    tissu_id TEXT,
    metrage_requis NUMERIC DEFAULT 0,
    fiche_mesure_id TEXT,
    delai_livraison TEXT,
    date_essayage TEXT,
    priorite TEXT,
    tailleur_id TEXT,
    statut TEXT NOT NULL,
    montant_total NUMERIC DEFAULT 0,
    acompte_verse NUMERIC DEFAULT 0,
    solde_du NUMERIC DEFAULT 0,
    remarques TEXT,
    payload JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_tissus (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    reference TEXT,
    designation TEXT NOT NULL,
    couleur TEXT,
    categorie TEXT,
    quantite_disponible NUMERIC DEFAULT 0,
    unite TEXT DEFAULT 'm',
    seuil_alerte NUMERIC DEFAULT 5,
    prix_achat NUMERIC DEFAULT 0,
    fournisseur_id TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_fournisseurs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    nom TEXT NOT NULL,
    contact TEXT,
    telephone TEXT,
    email TEXT,
    adresse TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_employes (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    prenom TEXT NOT NULL,
    nom TEXT NOT NULL,
    role TEXT,
    role_saas TEXT,
    telephone TEXT,
    email TEXT,
    statut TEXT,
    acces_actif BOOLEAN DEFAULT true,
    payload JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_rendez_vous (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    client_id TEXT,
    commande_id TEXT,
    date TEXT,
    heure TEXT,
    type TEXT,
    statut TEXT,
    notes TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fox_factures (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    numero TEXT,
    commande_id TEXT,
    client_id TEXT,
    date_emission TEXT,
    montant_total NUMERIC DEFAULT 0,
    solde_du NUMERIC DEFAULT 0,
    statut TEXT,
    reglements JSONB DEFAULT '[]'::jsonb,
    designation_directe TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Index par tenant pour lecture rapide
CREATE INDEX IF NOT EXISTS idx_fox_clients_tenant ON public.fox_clients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_mesures_tenant ON public.fox_mesures(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_commandes_tenant ON public.fox_commandes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_tissus_tenant ON public.fox_tissus(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_fournisseurs_tenant ON public.fox_fournisseurs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_employes_tenant ON public.fox_employes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_rdv_tenant ON public.fox_rendez_vous(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_factures_tenant ON public.fox_factures(tenant_id);

-- RLS & Permissions pour la synchronisation directe depuis l'application
ALTER TABLE public.fox_entreprises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_mesures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_commandes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_tissus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_fournisseurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_employes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_rendez_vous ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fox_factures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_entreprises;
CREATE POLICY "fox_open_access" ON public.fox_entreprises FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_clients;
CREATE POLICY "fox_open_access" ON public.fox_clients FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_mesures;
CREATE POLICY "fox_open_access" ON public.fox_mesures FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_commandes;
CREATE POLICY "fox_open_access" ON public.fox_commandes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_tissus;
CREATE POLICY "fox_open_access" ON public.fox_tissus FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_fournisseurs;
CREATE POLICY "fox_open_access" ON public.fox_fournisseurs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_employes;
CREATE POLICY "fox_open_access" ON public.fox_employes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_rendez_vous;
CREATE POLICY "fox_open_access" ON public.fox_rendez_vous FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "fox_open_access" ON public.fox_factures;
CREATE POLICY "fox_open_access" ON public.fox_factures FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.fox_entreprises TO anon, authenticated;
GRANT ALL ON TABLE public.fox_clients TO anon, authenticated;
GRANT ALL ON TABLE public.fox_mesures TO anon, authenticated;
GRANT ALL ON TABLE public.fox_commandes TO anon, authenticated;
GRANT ALL ON TABLE public.fox_tissus TO anon, authenticated;
GRANT ALL ON TABLE public.fox_fournisseurs TO anon, authenticated;
GRANT ALL ON TABLE public.fox_employes TO anon, authenticated;
GRANT ALL ON TABLE public.fox_rendez_vous TO anon, authenticated;
GRANT ALL ON TABLE public.fox_factures TO anon, authenticated;

-- Rafraîchir le cache PostgREST immédiatement après création des tables
NOTIFY pgrst, 'reload schema';
