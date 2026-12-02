export type LandingPlanId = 'essentiel' | 'pro' | 'entreprise';
export type BillingCycle = 'mensuel' | 'annuel';

export interface LandingPlanConfig {
  id: LandingPlanId;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  annualOriginalPrice: number;
  popular?: boolean;
  badge?: string;
  features: string[];
}

export const LANDING_PLANS: LandingPlanConfig[] = [
  {
    id: 'essentiel',
    name: 'Forfait Essentiel',
    tagline: 'Idéal pour démarrer ou petit atelier solo',
    monthlyPrice: 5000,
    annualPrice: 50000,
    annualOriginalPrice: 60000,
    features: [
      'Fiches clients & carnet de mesures digital',
      'Gestion des commandes et dates de livraison',
      'Reçus clients et suivi des acomptes',
      'Accès web & mobile sécurisé dans le cloud',
    ],
  },
  {
    id: 'pro',
    name: 'Forfait Pro',
    tagline: 'Pour ateliers actifs en pleine croissance',
    monthlyPrice: 10000,
    annualPrice: 100000,
    annualOriginalPrice: 120000,
    popular: true,
    badge: 'Le plus populaire',
    features: [
      'Commandes et clients étendus',
      "Gestion d'équipe & répartition par tailleur",
      'Stock de tissus & alertes de stock bas',
      'Caisse POS, factures & relances WhatsApp 1 clic',
    ],
  },
  {
    id: 'entreprise',
    name: 'Forfait Maison / Entreprise',
    tagline: 'Pour grandes maisons et multi-utilisateurs',
    monthlyPrice: 25000,
    annualPrice: 250000,
    annualOriginalPrice: 300000,
    features: [
      'Accès équipe complet & multi-rôles',
      'Statistiques avancées & rapports de clôture Z',
      'Suivi global de production & essayages',
      'Support technique prioritaire SenServices Technology',
    ],
  },
];

export function getLandingPlanById(id?: string | null): LandingPlanConfig {
  return LANDING_PLANS.find((p) => p.id === id) || LANDING_PLANS[1];
}
