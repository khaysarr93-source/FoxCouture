/**
 * Service de Synchronisation Supabase & Cache Local (Offline-First)
 * Fox Couture — Synchronisation complète multi-tables
 */

import { supabase, isSupabaseConfigured } from './supabase';
import {
  AppNotification,
  AppSettings,
  Client,
  Commande,
  Employe,
  Facture,
  FicheMesure,
  Fournisseur,
  RendezVous,
  Retouche,
  SessionCaisse,
  SortieCaisse,
  TicketCaisse,
  Tissu,
} from '../types';

export const FOX_SUPABASE_SETUP_SQL = `-- ==============================================================================
-- FOX COUTURE — INSTALLATION PRODUCTION SUPABASE (NON-DESTRUCTIF)
-- À coller dans Supabase -> SQL Editor -> New Query -> RUN
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.fox_entreprises (
    id TEXT PRIMARY KEY,
    raison_sociale TEXT NOT NULL,
    telephone TEXT,
    email TEXT,
    adresse TEXT,
    ninea TEXT,
    devise TEXT DEFAULT 'FCFA',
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

CREATE INDEX IF NOT EXISTS idx_fox_clients_tenant ON public.fox_clients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_mesures_tenant ON public.fox_mesures(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_commandes_tenant ON public.fox_commandes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_tissus_tenant ON public.fox_tissus(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_fournisseurs_tenant ON public.fox_fournisseurs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_employes_tenant ON public.fox_employes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_rdv_tenant ON public.fox_rendez_vous(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fox_factures_tenant ON public.fox_factures(tenant_id);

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

NOTIFY pgrst, 'reload schema';`;

export interface TenantCloudSnapshot {
  settings: AppSettings;
  clients: Client[];
  ficheMesures: FicheMesure[];
  commandes: Commande[];
  tissus: Tissu[];
  fournisseurs: Fournisseur[];
  employes: Employe[];
  rendezVous: RendezVous[];
  factures: Facture[];
  retouches: Retouche[];
  sessionsCaisse: SessionCaisse[];
  ticketsCaisse: TicketCaisse[];
  sortiesCaisse: SortieCaisse[];
  notifications: AppNotification[];
}

export type FoxCloudTable =
  | 'fox_clients'
  | 'fox_mesures'
  | 'fox_commandes'
  | 'fox_tissus'
  | 'fox_fournisseurs'
  | 'fox_employes'
  | 'fox_rendez_vous'
  | 'fox_factures';

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

/**
 * Teste la connectivité et vérifie si les tables fox_* existent dans Supabase.
 */
export async function testSupabaseConnection(): Promise<{
  connected: boolean;
  tablesReady: boolean;
  message: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      connected: false,
      tablesReady: false,
      message: "Supabase n'est pas configuré dans .env. Mode local actif.",
    };
  }

  try {
    const { error } = await supabase
      .from('fox_entreprises')
      .select('id', { count: 'exact', head: true });

    if (error) {
      if (isMissingTableError(error)) {
        return {
          connected: true,
          tablesReady: false,
          message:
            'Connexion Supabase OK, mais les tables fox_* ne sont pas encore créées. Copiez le script SQL ci-dessous et exécutez-le dans Supabase SQL Editor.',
        };
      }
      return {
        connected: false,
        tablesReady: false,
        message: `Erreur Supabase : ${error.message}`,
      };
    }

    return {
      connected: true,
      tablesReady: true,
      message: 'Connexion Supabase active et tables prêtes pour vos données réelles.',
    };
  } catch (e: any) {
    return {
      connected: false,
      tablesReady: false,
      message: `Erreur réseau : ${e?.message || 'inconnue'}`,
    };
  }
}

/**
 * Charge l'ensemble des données d'un atelier depuis Supabase.
 */
export async function loadTenantFromSupabase(tenantId: string): Promise<
  | { status: 'not_configured' }
  | { status: 'needs_sql' }
  | { status: 'error'; error: string }
  | { status: 'ok'; hasCloudData: boolean; snapshot?: Partial<TenantCloudSnapshot> }
> {
  if (!isSupabaseConfigured || !supabase) return { status: 'not_configured' };

  try {
    // Pré-vérification sur fox_entreprises pour éviter 9 requêtes 404 en parallèle avant l'exécution du SQL
    const entrepriseRes = await supabase
      .from('fox_entreprises')
      .select('*')
      .eq('id', tenantId)
      .maybeSingle();

    if (entrepriseRes.error) {
      if (isMissingTableError(entrepriseRes.error)) {
        return { status: 'needs_sql' };
      }
      return {
        status: 'error',
        error: entrepriseRes.error.message || 'Erreur de lecture Supabase',
      };
    }

    const [
      clientsRes,
      mesuresRes,
      commandesRes,
      tissusRes,
      fournRes,
      empRes,
      rdvRes,
      facturesRes,
    ] = await Promise.all([
      supabase.from('fox_clients').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_mesures').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_commandes').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_tissus').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_fournisseurs').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_employes').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_rendez_vous').select('*').eq('tenant_id', tenantId),
      supabase.from('fox_factures').select('*').eq('tenant_id', tenantId),
    ]);

    const firstError =
      clientsRes.error ||
      mesuresRes.error ||
      commandesRes.error ||
      tissusRes.error ||
      fournRes.error ||
      empRes.error ||
      rdvRes.error ||
      facturesRes.error;

    if (firstError) {
      if (isMissingTableError(firstError)) {
        return { status: 'needs_sql' };
      }
      return { status: 'error', error: firstError.message };
    }

    const hasAnyRow = Boolean(
      entrepriseRes.data ||
        (clientsRes.data && clientsRes.data.length > 0) ||
        (mesuresRes.data && mesuresRes.data.length > 0) ||
        (commandesRes.data && commandesRes.data.length > 0) ||
        (tissusRes.data && tissusRes.data.length > 0) ||
        (fournRes.data && fournRes.data.length > 0) ||
        (empRes.data && empRes.data.length > 0) ||
        (rdvRes.data && rdvRes.data.length > 0) ||
        (facturesRes.data && facturesRes.data.length > 0)
    );

    if (!hasAnyRow) {
      return { status: 'ok', hasCloudData: false };
    }

    const caisseState = (entrepriseRes.data?.caisse_state || {}) as Record<string, any>;

    const snapshot: Partial<TenantCloudSnapshot> = {
      ...(entrepriseRes.data?.settings ? { settings: entrepriseRes.data.settings as AppSettings } : {}),
      clients: (clientsRes.data || []).map((r: any) => ({
        id: r.id,
        prenom: r.prenom || '',
        nom: r.nom || '',
        telephone: r.telephone || '',
        email: r.email || '',
        adresse: r.adresse || '',
        avatarColor: r.avatar_color || '#D9531E',
        dateCreation: r.date_creation || new Date().toISOString().split('T')[0],
        preferences: r.preferences || {
          stylesFavoris: [],
          tissusPreferes: [],
          remarquesParticulieres: '',
        },
      })),
      ficheMesures: (mesuresRes.data || []).map((r: any) => ({
        id: r.id,
        clientId: r.client_id,
        typeVetement: r.type_vetement || 'autre',
        datePrise: r.date_prise || new Date().toISOString().split('T')[0],
        mensurations: r.mensurations || {},
        notes: r.notes || undefined,
      })),
      commandes: (commandesRes.data || []).map((r: any) => ({
        ...(r.payload || {}),
        id: r.id,
        reference: r.reference,
        clientId: r.client_id,
        dateCommande: r.date_commande || r.payload?.dateCommande || '',
        modeleNom: r.modele_nom,
        modeleCategorie: r.modele_categorie || 'homme',
        tissuNom: r.tissu_nom || '',
        tissuId: r.tissu_id || undefined,
        metrageRequis: Number(r.metrage_requis || 0),
        ficheMesureId: r.fiche_mesure_id || '',
        delaiLivraison: r.delai_livraison || '',
        dateEssayage: r.date_essayage || r.payload?.dateEssayage || undefined,
        priorite: r.priorite || r.payload?.priorite || undefined,
        tailleurId: r.tailleur_id || r.payload?.tailleurId || undefined,
        statut: r.statut,
        montantTotal: Number(r.montant_total || 0),
        acompteVerse: Number(r.acompte_verse || 0),
        soldeDu: Number(r.solde_du || 0),
        remarquesProduction: r.remarques || r.payload?.remarquesProduction || undefined,
        etapesProduction: r.payload?.etapesProduction || [],
        imagesModeles: r.payload?.imagesModeles || [],
      })),
      tissus: (tissusRes.data || []).map((r: any) => ({
        id: r.id,
        reference: r.reference || '',
        designation: r.designation,
        couleur: r.couleur || '',
        categorie: r.categorie || 'tissu',
        quantiteDisponible: Number(r.quantite_disponible || 0),
        unite: r.unite || 'm',
        seuilAlerte: Number(r.seuil_alerte || 5),
        prixAchat: Number(r.prix_achat || 0),
        fournisseurId: r.fournisseur_id || '',
      })),
      fournisseurs: (fournRes.data || []).map((r: any) => ({
        id: r.id,
        nom: r.nom,
        contact: r.contact || '',
        telephone: r.telephone || '',
        email: r.email || '',
        adresse: r.adresse || '',
      })),
      employes: (empRes.data || []).map((r: any) => ({
        ...(r.payload || {}),
        id: r.id,
        prenom: r.prenom,
        nom: r.nom,
        role: r.role || undefined,
        roleSaaS: r.role_saas || undefined,
        telephone: r.telephone || undefined,
        email: r.email || undefined,
        statut: r.statut || 'actif',
        accesActif: r.acces_actif ?? true,
        specialite: r.payload?.specialite || [],
        chargeTravail: Number(r.payload?.chargeTravail || 0),
        avatarColor: r.payload?.avatarColor || 'bg-[#191716] text-white',
      })),
      rendezVous: (rdvRes.data || []).map((r: any) => ({
        id: r.id,
        clientId: r.client_id,
        commandeId: r.commande_id || undefined,
        date: r.date,
        heure: r.heure,
        type: r.type,
        statut: r.statut,
        notes: r.notes || undefined,
      })),
      factures: (facturesRes.data || []).map((r: any) => ({
        id: r.id,
        numero: r.numero,
        commandeId: r.commande_id || undefined,
        clientId: r.client_id,
        dateEmission: r.date_emission,
        montantTotal: Number(r.montant_total || 0),
        soldeDu: Number(r.solde_du || 0),
        statut: r.statut,
        reglements: r.reglements || [],
        designationDirecte: r.designation_directe || undefined,
      })),
      retouches: caisseState.retouches || [],
      sessionsCaisse: caisseState.sessionsCaisse || [],
      ticketsCaisse: caisseState.ticketsCaisse || [],
      sortiesCaisse: caisseState.sortiesCaisse || [],
      notifications: caisseState.notifications || [],
    };

    return { status: 'ok', hasCloudData: true, snapshot };
  } catch (err: any) {
    return { status: 'error', error: err?.message || 'Erreur inconnue' };
  }
}

export interface InitialSubscriptionMeta {
  gerantNom?: string;
  dateInscription?: string;
  dateDebutAbonnement?: string;
  dateFinAbonnement?: string;
  statutAbonnement?: string;
  plan?: string;
  statutPaiement?: string;
  montantAbonnement?: number;
}

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    (msg.includes('column') && (msg.includes('does not exist') || msg.includes('schema cache')))
  );
}

/**
 * Envoie tout l'état d'un atelier vers Supabase (upsert sur chaque table fox_*).
 */
export async function pushTenantToSupabase(
  tenantId: string,
  snapshot: TenantCloudSnapshot,
  initialSubscriptionMeta?: InitialSubscriptionMeta
): Promise<{
  ok: boolean;
  needsSql?: boolean;
  message: string;
  counts?: { clients: number; commandes: number; tissus: number; factures: number };
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase non configuré (.env).' };
  }

  try {
    const nowIso = new Date().toISOString();

    const baseEntrepriseRow: Record<string, any> = {
      id: tenantId,
      raison_sociale: snapshot.settings.raisonSociale || 'Mon Atelier',
      telephone: snapshot.settings.telephone || null,
      email: snapshot.settings.emailAtelier || null,
      adresse: snapshot.settings.adresse || null,
      ninea: snapshot.settings.ninea || null,
      devise: snapshot.settings.devise || 'FCFA',
      settings: snapshot.settings,
      caisse_state: {
        sessionsCaisse: snapshot.sessionsCaisse,
        ticketsCaisse: snapshot.ticketsCaisse,
        sortiesCaisse: snapshot.sortiesCaisse,
        retouches: snapshot.retouches,
        notifications: snapshot.notifications,
      },
      updated_at: nowIso,
    };

    const extendedEntrepriseRow: Record<string, any> = initialSubscriptionMeta
      ? {
          ...baseEntrepriseRow,
          ...(initialSubscriptionMeta.gerantNom !== undefined ? { gerant_nom: initialSubscriptionMeta.gerantNom } : {}),
          ...(initialSubscriptionMeta.dateInscription ? { date_inscription: initialSubscriptionMeta.dateInscription } : {}),
          ...(initialSubscriptionMeta.dateDebutAbonnement ? { date_debut_abonnement: initialSubscriptionMeta.dateDebutAbonnement } : {}),
          ...(initialSubscriptionMeta.dateFinAbonnement ? { date_fin_abonnement: initialSubscriptionMeta.dateFinAbonnement } : {}),
          ...(initialSubscriptionMeta.statutAbonnement ? { statut_abonnement: initialSubscriptionMeta.statutAbonnement } : {}),
          ...(initialSubscriptionMeta.plan ? { plan: initialSubscriptionMeta.plan } : {}),
          ...(initialSubscriptionMeta.statutPaiement ? { statut_paiement: initialSubscriptionMeta.statutPaiement } : {}),
          ...(initialSubscriptionMeta.montantAbonnement !== undefined ? { montant_abonnement: initialSubscriptionMeta.montantAbonnement } : {}),
        }
      : baseEntrepriseRow;

    let entrepriseUpsert = await supabase
      .from('fox_entreprises')
      .upsert(extendedEntrepriseRow, { onConflict: 'id' });

    if (entrepriseUpsert.error && initialSubscriptionMeta && isMissingColumnError(entrepriseUpsert.error)) {
      entrepriseUpsert = await supabase
        .from('fox_entreprises')
        .upsert(baseEntrepriseRow, { onConflict: 'id' });
    }

    if (entrepriseUpsert.error) {
      if (isMissingTableError(entrepriseUpsert.error)) {
        return {
          ok: false,
          needsSql: true,
          message:
            'Tables fox_* absentes dans Supabase. Exécutez d\'abord le script SQL dans Supabase SQL Editor.',
        };
      }
      return { ok: false, message: `Erreur Supabase : ${entrepriseUpsert.error.message}` };
    }

    const ops: PromiseLike<any>[] = [];

    if (snapshot.clients.length > 0) {
      ops.push(
        supabase.from('fox_clients').upsert(
          snapshot.clients.map((c) => ({
            id: c.id,
            tenant_id: tenantId,
            prenom: c.prenom,
            nom: c.nom,
            telephone: c.telephone,
            email: c.email || null,
            adresse: c.adresse || null,
            avatar_color: c.avatarColor || '#D9531E',
            date_creation: c.dateCreation || null,
            preferences: c.preferences || {},
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.ficheMesures.length > 0) {
      ops.push(
        supabase.from('fox_mesures').upsert(
          snapshot.ficheMesures.map((m) => ({
            id: m.id,
            tenant_id: tenantId,
            client_id: m.clientId,
            type_vetement: m.typeVetement,
            date_prise: m.datePrise,
            mensurations: m.mensurations || {},
            notes: m.notes || null,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.commandes.length > 0) {
      ops.push(
        supabase.from('fox_commandes').upsert(
          snapshot.commandes.map((cmd) => ({
            id: cmd.id,
            tenant_id: tenantId,
            reference: cmd.reference,
            client_id: cmd.clientId,
            date_commande: cmd.dateCommande,
            modele_nom: cmd.modeleNom,
            modele_categorie: cmd.modeleCategorie,
            tissu_nom: cmd.tissuNom || null,
            tissu_id: cmd.tissuId || null,
            metrage_requis: cmd.metrageRequis || 0,
            fiche_mesure_id: cmd.ficheMesureId || null,
            delai_livraison: cmd.delaiLivraison || null,
            date_essayage: cmd.dateEssayage || null,
            priorite: cmd.priorite || null,
            tailleur_id: cmd.tailleurId || null,
            statut: cmd.statut,
            montant_total: cmd.montantTotal || 0,
            acompte_verse: cmd.acompteVerse || 0,
            solde_du: cmd.soldeDu || 0,
            remarques: cmd.remarquesProduction || null,
            payload: cmd,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.tissus.length > 0) {
      ops.push(
        supabase.from('fox_tissus').upsert(
          snapshot.tissus.map((t) => ({
            id: t.id,
            tenant_id: tenantId,
            reference: t.reference,
            designation: t.designation,
            couleur: t.couleur,
            categorie: t.categorie || 'tissu',
            quantite_disponible: t.quantiteDisponible,
            unite: t.unite || 'm',
            seuil_alerte: t.seuilAlerte,
            prix_achat: t.prixAchat,
            fournisseur_id: t.fournisseurId || null,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.fournisseurs.length > 0) {
      ops.push(
        supabase.from('fox_fournisseurs').upsert(
          snapshot.fournisseurs.map((f) => ({
            id: f.id,
            tenant_id: tenantId,
            nom: f.nom,
            contact: f.contact || null,
            telephone: f.telephone || null,
            email: f.email || null,
            adresse: f.adresse || null,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.employes.length > 0) {
      ops.push(
        supabase.from('fox_employes').upsert(
          snapshot.employes.map((e) => ({
            id: e.id,
            tenant_id: tenantId,
            prenom: e.prenom,
            nom: e.nom,
            role: e.role || null,
            role_saas: e.roleSaaS || null,
            telephone: e.telephone || null,
            email: e.email || null,
            statut: e.statut || 'actif',
            acces_actif: e.accesActif !== false,
            payload: e,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.rendezVous.length > 0) {
      ops.push(
        supabase.from('fox_rendez_vous').upsert(
          snapshot.rendezVous.map((r) => ({
            id: r.id,
            tenant_id: tenantId,
            client_id: r.clientId,
            commande_id: r.commandeId || null,
            date: r.date,
            heure: r.heure,
            type: r.type,
            statut: r.statut,
            notes: r.notes || null,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    if (snapshot.factures.length > 0) {
      ops.push(
        supabase.from('fox_factures').upsert(
          snapshot.factures.map((f) => ({
            id: f.id,
            tenant_id: tenantId,
            numero: f.numero,
            commande_id: f.commandeId || null,
            client_id: f.clientId,
            date_emission: f.dateEmission,
            montant_total: f.montantTotal,
            solde_du: f.soldeDu,
            statut: f.statut,
            reglements: f.reglements || [],
            designation_directe: f.designationDirecte || null,
            updated_at: nowIso,
          })),
          { onConflict: 'id' }
        )
      );
    }

    const results = await Promise.all(ops);
    const errRes = results.find((r) => r?.error);
    if (errRes?.error) {
      if (isMissingTableError(errRes.error)) {
        return {
          ok: false,
          needsSql: true,
          message:
            'Tables fox_* absentes dans Supabase. Exécutez d\'abord le script SQL dans Supabase SQL Editor.',
        };
      }
      return { ok: false, message: `Erreur Supabase : ${errRes.error.message}` };
    }

    return {
      ok: true,
      message: `Synchronisé vers Supabase (${snapshot.clients.length} client(s), ${snapshot.commandes.length} commande(s), ${snapshot.tissus.length} article(s) stock).`,
      counts: {
        clients: snapshot.clients.length,
        commandes: snapshot.commandes.length,
        tissus: snapshot.tissus.length,
        factures: snapshot.factures.length,
      },
    };
  } catch (e: any) {
    return { ok: false, message: `Erreur réseau : ${e?.message || 'inconnue'}` };
  }
}

export async function deleteRowFromSupabase(table: FoxCloudTable, id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !id) return;
  try {
    await supabase.from(table).delete().eq('id', id);
  } catch {
    // Offline-first: ignore transient network deletion errors
  }
}

export async function clearTenantInSupabase(tenantId: string): Promise<{ needsSql?: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return {};
  const tables: FoxCloudTable[] = [
    'fox_factures',
    'fox_rendez_vous',
    'fox_commandes',
    'fox_mesures',
    'fox_clients',
    'fox_tissus',
    'fox_fournisseurs',
    'fox_employes',
  ];

  try {
    const results = await Promise.all([
      ...tables.map((t) => supabase.from(t).delete().eq('tenant_id', tenantId)),
      supabase.from('fox_entreprises').delete().eq('id', tenantId),
    ]);
    const missingErr = results.find((r) => r?.error && isMissingTableError(r.error));
    if (missingErr) return { needsSql: true };
    const firstErr = results.find((r) => r?.error);
    if (firstErr?.error) return { error: firstErr.error.message };
    return {};
  } catch (e: any) {
    return { error: e?.message || 'Erreur suppression' };
  }
}

export interface CloudEntrepriseRecord {
  id: string;
  raison_sociale: string;
  gerant_nom?: string | null;
  telephone?: string | null;
  email?: string | null;
  adresse?: string | null;
  ninea?: string | null;
  devise?: string | null;
  date_inscription?: string | null;
  statut_abonnement: 'actif' | 'essai' | 'pause' | 'suspendu' | 'impaye';
  plan: string;
  date_debut_abonnement?: string | null;
  date_fin_abonnement?: string | null;
  statut_paiement: 'paye' | 'en_attente' | 'impaye';
  montant_abonnement: number;
  updated_at?: string | null;
  settings?: Record<string, any> | null;
}

export async function fetchAllEntreprisesFromSupabase(): Promise<{
  ok: boolean;
  entreprises: CloudEntrepriseRecord[];
  needsMigration?: boolean;
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, entreprises: [], error: 'Supabase non configuré.' };
  }

  try {
    const { data, error } = await supabase
      .from('fox_entreprises')
      .select('*')
      .order('updated_at', { ascending: false });

    if (error) {
      return { ok: false, entreprises: [], error: error.message };
    }

    const rows = data || [];
    const needsMigration =
      rows.length > 0 && !Object.prototype.hasOwnProperty.call(rows[0], 'statut_abonnement');

    const entreprises: CloudEntrepriseRecord[] = rows.map((row: any) => ({
      id: row.id,
      raison_sociale: row.raison_sociale || row.settings?.raisonSociale || 'Atelier sans nom',
      gerant_nom: row.gerant_nom || null,
      telephone: row.telephone || row.settings?.telephone || null,
      email: row.email || row.settings?.emailAtelier || null,
      adresse: row.adresse || row.settings?.adresse || null,
      ninea: row.ninea || null,
      devise: row.devise || 'FCFA',
      date_inscription:
        row.date_inscription ||
        (row.updated_at ? String(row.updated_at).slice(0, 10) : null),
      statut_abonnement: (row.statut_abonnement || 'essai') as CloudEntrepriseRecord['statut_abonnement'],
      plan: row.plan || 'essai',
      date_debut_abonnement: row.date_debut_abonnement || null,
      date_fin_abonnement: row.date_fin_abonnement || null,
      statut_paiement: (row.statut_paiement || 'en_attente') as CloudEntrepriseRecord['statut_paiement'],
      montant_abonnement: Number(row.montant_abonnement || 0),
      updated_at: row.updated_at || null,
      settings: row.settings || null,
    }));

    return { ok: true, entreprises, needsMigration };
  } catch (e: any) {
    return { ok: false, entreprises: [], error: e?.message || 'Erreur réseau' };
  }
}

export async function fetchEntrepriseSubscriptionStatus(tenantId: string): Promise<{
  found: boolean;
  statut?: string;
  dateFin?: string | null;
  plan?: string;
  statutPaiement?: string;
} | null> {
  if (!isSupabaseConfigured || !supabase || !tenantId) return null;
  try {
    const { data, error } = await supabase
      .from('fox_entreprises')
      .select('*')
      .eq('id', tenantId)
      .maybeSingle();

    if (error || !data) {
      return error ? null : { found: false };
    }

    return {
      found: true,
      statut: data.statut_abonnement || undefined,
      dateFin: data.date_fin_abonnement || null,
      plan: data.plan || undefined,
      statutPaiement: data.statut_paiement || undefined,
    };
  } catch {
    return null;
  }
}

export async function updateEntrepriseSubscriptionInSupabase(
  tenantId: string,
  patch: {
    statut_abonnement?: string;
    plan?: string;
    date_debut_abonnement?: string;
    date_fin_abonnement?: string;
    statut_paiement?: string;
    montant_abonnement?: number;
    gerant_nom?: string;
  }
): Promise<{ ok: boolean; needsMigration?: boolean; message: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Supabase non configuré.' };
  }

  try {
    const { error } = await supabase
      .from('fox_entreprises')
      .update({
        ...patch,
        updated_at: new Date().toISOString(),
      })
      .eq('id', tenantId);

    if (error) {
      if (isMissingColumnError(error)) {
        return {
          ok: false,
          needsMigration: true,
          message:
            "Colonnes d'abonnement manquantes dans Supabase : exécutez le script SQL Super Admin.",
        };
      }
      return { ok: false, message: error.message };
    }

    return { ok: true, message: 'Abonnement mis à jour dans Supabase.' };
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Erreur réseau' };
  }
}

export async function deleteEntrepriseCompletelyFromSupabase(
  tenantId: string
): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, message: 'Entreprise supprimée en local.' };
  }
  const res = await clearTenantInSupabase(tenantId);
  if (res.error) {
    return { ok: false, message: res.error };
  }
  return {
    ok: true,
    message: 'Entreprise et toutes ses données associées supprimées de Supabase.',
  };
}
