import React, { useState } from 'react';
import { useStore } from '../store';
import { 
  Plus, 
  MessageCircle,
  ChevronRight,
  TrendingUp,
  Wallet,
  CalendarClock,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  PackageCheck
} from 'lucide-react';
import { buildWhatsAppLink, WhatsAppTemplates } from '../lib/whatsapp';

interface DashboardProps {
  setActiveTab: (tab: string) => void;
  onNewOrder?: () => void;
}

export default function Dashboard({ setActiveTab, onNewOrder }: DashboardProps) {
  const { 
    settings,
    clients, 
    commandes, 
    tissus, 
    factures,
    ticketsCaisse,
    tenants,
    currentTenantId
  } = useStore();

  const activeTenant = tenants.find(t => t.id === currentTenantId);
  const atelierNom = activeTenant?.raisonSociale || settings.raisonSociale || 'Mon Atelier';

  // Filtre d'état des commandes en cours
  const [activeFilter, setActiveFilter] = useState<'toutes' | 'en_coupe' | 'en_assemblage' | 'essayage'>('toutes');

  // Date actuelle normalisée
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const toLocalYMD = (d: Date) =>
    `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayDateStr = toLocalYMD(todayStart);

  // Calculs financiers réels (factures + tickets POS directs non liés à une facture)
  let totalRevenue = 0;
  let revenueCount = 0;

  factures.forEach((f) => {
    f.reglements.forEach((r) => {
      totalRevenue += r.montant || 0;
      if ((r.montant || 0) > 0) revenueCount += 1;
    });
  });

  ticketsCaisse.forEach((t) => {
    if (t.statut === 'valide' && !t.factureId) {
      totalRevenue += t.montant || 0;
      if ((t.montant || 0) > 0) revenueCount += 1;
    }
  });

  // Dettes clients (Impayés totaux réels)
  const nonCancelledOrders = commandes.filter(c => c.statut !== 'annule');
  const totalDettes = nonCancelledOrders.reduce((sum, c) => sum + (c.soldeDu || 0), 0);
  const clientsAvecDettes = nonCancelledOrders.filter(c => (c.soldeDu || 0) > 0).length;

  // Livraisons aujourd'hui et retards réels
  const livraisonsAujourdhui = nonCancelledOrders.filter(
    c => c.delaiLivraison === todayDateStr && c.statut !== 'livre'
  ).length;
  const lateOrdersCount = nonCancelledOrders.filter(c => {
    if (c.statut === 'livre' || !c.delaiLivraison) return false;
    const d = new Date(c.delaiLivraison);
    if (Number.isNaN(d.getTime())) return false;
    d.setHours(0, 0, 0, 0);
    return d < todayStart;
  }).length;

  // Stock bas réel
  const lowStockItems = tissus.filter(t => t.quantiteDisponible <= t.seuilAlerte);
  const lowStockCount = lowStockItems.length;
  const lowStockSubtitle =
    lowStockCount > 0
      ? lowStockItems.map(t => t.designation).slice(0, 3).join(', ') +
        (lowStockItems.length > 3 ? '…' : '')
      : tissus.length === 0
        ? 'Aucun tissu enregistré'
        : 'Tous les stocks sont bons';

  // Commandes actives & filtrées (réelles uniquement)
  const activeOrders = nonCancelledOrders.filter(c => c.statut !== 'livre');

  const countEnCoupe = activeOrders.filter(c => c.statut === 'en_coupe').length;
  const countAssemblage = activeOrders.filter(
    c => c.statut === 'en_assemblage' || c.statut === 'production'
  ).length;
  const countEssayage = activeOrders.filter(c => c.statut === 'essayage').length;

  const filteredOrders = activeOrders.filter(c => {
    if (activeFilter === 'toutes') return true;
    if (activeFilter === 'en_assemblage') {
      return c.statut === 'en_assemblage' || c.statut === 'production';
    }
    return c.statut === activeFilter;
  });

  const displayOrders = filteredOrders.slice(0, 4);

  // Clients à relancer (données réelles uniquement)
  const relancesClients = nonCancelledOrders
    .filter(c => (c.soldeDu || 0) > 0)
    .slice(0, 3)
    .map(c => {
      const cl = clients.find(x => x.id === c.clientId);
      return {
        nom: cl ? `${cl.prenom} ${cl.nom}` : 'Client Atelier',
        solde: c.soldeDu || 0,
        tel: cl?.telephone || '',
        ref: c.reference || 'CMD-ATELIER'
      };
    });

  // Format montant FCFA en 2 parties élégantes (milliers / centaines)
  const formatSplitAmount = (val: number) => {
    const formatted = val.toLocaleString('fr-FR');
    const parts = formatted.split(/\s+/);
    if (parts.length > 1) {
      return {
        head: parts.slice(0, -1).join(' '),
        tail: `${parts[parts.length - 1]} FCFA`
      };
    }
    return { head: formatted, tail: 'FCFA' };
  };

  const revParts = formatSplitAmount(totalRevenue);
  const debtParts = formatSplitAmount(totalDettes);

  // Helper statut format
  const getStatutBadge = (statut: string) => {
    switch (statut) {
      case 'en_coupe':
        return { label: 'En coupe', className: 'bg-orange-100/90 text-orange-900 border border-orange-200/70' };
      case 'essayage':
        return { label: 'Essayage', className: 'bg-emerald-100/90 text-emerald-900 border border-emerald-200/70' };
      case 'en_assemblage':
      case 'production':
        return { label: 'Assemblage', className: 'bg-amber-100/90 text-amber-900 border border-amber-200/70' };
      default:
        return { label: 'Confirmée', className: 'bg-stone-100 text-stone-800 border border-stone-200/80' };
    }
  };

  // Encaissements réels sur les 7 derniers jours
  const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const dailyBuckets: { ymd: string; jour: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart);
    d.setDate(todayStart.getDate() - i);
    dailyBuckets.push({
      ymd: toLocalYMD(d),
      jour: dayNames[d.getDay()],
      total: 0
    });
  }

  const dayMap = new Map(dailyBuckets.map(b => [b.ymd, b]));
  factures.forEach((f) => {
    f.reglements.forEach((r) => {
      const ymd = (r.date || '').slice(0, 10);
      const bucket = dayMap.get(ymd);
      if (bucket) bucket.total += r.montant || 0;
    });
  });
  ticketsCaisse.forEach((t) => {
    if (t.statut === 'valide' && !t.factureId) {
      const ymd = (t.dateHeure || '').slice(0, 10);
      const bucket = dayMap.get(ymd);
      if (bucket) bucket.total += t.montant || 0;
    }
  });

  const weeklyTotal = dailyBuckets.reduce((sum, d) => sum + d.total, 0);
  const maxDayTotal = Math.max(...dailyBuckets.map(d => d.total), 0);
  const peakDay = dailyBuckets.reduce(
    (best, d) => (d.total > best.total ? d : best),
    dailyBuckets[0]
  );

  const weeklyData = dailyBuckets.map(d => ({
    jour: d.jour,
    total: d.total,
    height: maxDayTotal > 0 ? `${Math.max(10, Math.round((d.total / maxDayTotal) * 100))}%` : '8%',
    amount: `${d.total.toLocaleString('fr-FR')} F`,
    active: maxDayTotal > 0 && d.ymd === peakDay.ymd
  }));

  return (
    <div className="space-y-8 pb-12 animate-fox-in">
      
      {/* 1. Header supérieur */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#191716] tracking-tight font-display">
            Bonjour, <span className="text-gradient-fox">{atelierNom}</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Bouton Nouvelle Commande */}
          <button
            onClick={() => {
              if (onNewOrder) onNewOrder();
              else setActiveTab('commandes');
            }}
            className="btn-fox-primary text-xs sm:text-sm font-bold"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Nouvelle commande</span>
          </button>
        </div>
      </div>

      {/* 2. Ligne des 4 Cartes KPIs Premium */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        
        {/* KPI 1 : Chiffre d'affaires encaissé (Carte Noire Dégradée) */}
        <div
          onClick={() => setActiveTab('pos_caisse')}
          className="group relative overflow-hidden bg-gradient-to-br from-[#231f1c] via-[#191716] to-[#110f0e] text-white rounded-3xl p-6 shadow-[0_14px_34px_-14px_rgba(25,23,22,0.55)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between min-h-[158px] cursor-pointer border border-white/10"
        >
          <div className="absolute -right-8 -top-8 w-28 h-28 rounded-full bg-[#F05A22]/20 blur-2xl group-hover:bg-[#F05A22]/30 transition-colors" />
          <div className="flex items-center justify-between relative z-10">
            <span className="text-xs text-stone-400 font-semibold">Chiffre d'affaires</span>
            <span className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-[#F2B866]">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          
          <div className="my-2 relative z-10 tabular">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display leading-none">
              {revParts.head}
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-[#F2B866] tracking-tight font-display leading-tight mt-0.5">
              {revParts.tail}
            </div>
          </div>

          <div className="flex items-center justify-between relative z-10">
            {totalRevenue > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                <ArrowUpRight className="w-3 h-3" /> {revenueCount} {revenueCount > 1 ? 'encaissements' : 'encaissement'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-400 bg-white/8 px-2.5 py-0.5 rounded-full">
                Aucun encaissement
              </span>
            )}
          </div>
        </div>

        {/* KPI 2 : Dettes clients */}
        <div
          onClick={() => setActiveTab('commandes')}
          className="card-fox group p-6 flex flex-col justify-between min-h-[158px] cursor-pointer hover:-translate-y-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">Dettes clients</span>
            <span className="w-8 h-8 rounded-xl bg-[#FFEDE5] flex items-center justify-center text-[#F05A22] group-hover:scale-110 transition-transform">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          
          <div className="my-2 tabular">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#191716] tracking-tight font-display leading-none">
              {debtParts.head}
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-[#F05A22] tracking-tight font-display leading-tight mt-0.5">
              {debtParts.tail}
            </div>
          </div>

          <span className="text-[11px] text-stone-500 font-semibold">
            {clientsAvecDettes === 0
              ? 'Aucun impayé'
              : `${clientsAvecDettes} ${clientsAvecDettes > 1 ? 'commandes à solder' : 'commande à solder'}`}
          </span>
        </div>

        {/* KPI 3 : Livraisons aujourd'hui */}
        <div
          onClick={() => setActiveTab('calendrier')}
          className="card-fox group p-6 flex flex-col justify-between min-h-[158px] cursor-pointer hover:-translate-y-1"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500 font-semibold">Livraisons aujourd'hui</span>
            <span className="w-8 h-8 rounded-xl bg-stone-100 flex items-center justify-center text-stone-700 group-hover:bg-[#191716] group-hover:text-white transition-colors">
              <CalendarClock className="w-4 h-4" />
            </span>
          </div>
          
          <div className="my-2 tabular">
            <div className="text-3xl sm:text-4xl font-extrabold text-[#191716] tracking-tight font-display">
              {livraisonsAujourdhui}
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
            <span className={`w-1.5 h-1.5 rounded-full ${lateOrdersCount > 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            {lateOrdersCount > 0
              ? `${lateOrdersCount} en retard`
              : 'Aucun retard'}
          </span>
        </div>

        {/* KPI 4 : Stock bas */}
        <div
          onClick={() => setActiveTab('stocks')}
          className={`group relative overflow-hidden rounded-3xl p-6 transition-all duration-300 flex flex-col justify-between min-h-[158px] cursor-pointer hover:-translate-y-1 ${
            lowStockCount > 0
              ? 'bg-gradient-to-br from-[#FFF9EC] to-[#F7EED6] dark:from-[#2C2214] dark:to-[#1F1810] shadow-[0_8px_24px_-12px_rgba(180,130,40,0.22)] border border-amber-200/70 dark:border-amber-500/35 hover:border-amber-300 dark:hover:border-amber-400/50'
              : 'card-fox'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${lowStockCount > 0 ? 'text-[#8C6D32] dark:text-[#F2B866]' : 'text-stone-500'}`}>
              Stock bas
            </span>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform ${
              lowStockCount > 0
                ? 'bg-amber-500/15 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300'
                : 'bg-emerald-50 text-emerald-700'
            }`}>
              {lowStockCount > 0 ? <AlertTriangle className="w-4 h-4" /> : <PackageCheck className="w-4 h-4" />}
            </span>
          </div>
          
          <div className="my-2 tabular">
            <div className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-display flex items-baseline gap-2 ${
              lowStockCount > 0 ? 'text-[#191716] dark:text-[#FFF8EB]' : 'text-[#191716]'
            }`}>
              <span>{lowStockCount}</span>
              <span className={`text-base font-bold ${
                lowStockCount > 0 ? 'text-[#7A5E28] dark:text-[#E5C17B]' : 'text-stone-500'
              }`}>
                {lowStockCount > 1 ? 'articles' : 'article'}
              </span>
            </div>
          </div>

          <span className={`text-[11px] font-semibold truncate block ${
            lowStockCount > 0 ? 'text-[#8C6D32] dark:text-[#F2B866]' : 'text-stone-500'
          }`}>
            {lowStockSubtitle}
          </span>
        </div>

      </div>

      {/* 3. Disposition principale 2 Colonnes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        
        {/* Colonne de Gauche : Commandes en cours (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* En-tête Commandes en cours + Tout voir */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#191716] tracking-tight font-display">
                Commandes en cours
              </h2>
            </div>
            <button 
              onClick={() => setActiveTab('commandes')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#F05A22] hover:text-[#D94E1B] bg-[#FFEDE5]/70 hover:bg-[#FFEDE5] px-3 py-1.5 rounded-full transition cursor-pointer"
            >
              <span>Tout voir</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Pilules de Filtres */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5 pb-1">
            {[
              { id: 'toutes', label: 'Toutes', count: activeOrders.length },
              { id: 'en_coupe', label: 'En coupe', count: countEnCoupe },
              { id: 'en_assemblage', label: 'Assemblage', count: countAssemblage },
              { id: 'essayage', label: 'Essayage', count: countEssayage },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setActiveFilter(f.id as any)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeFilter === f.id
                    ? 'bg-[#191716] dark:bg-[#F05A22] text-white shadow-[0_4px_12px_-2px_rgba(25,23,22,0.35)]'
                    : 'bg-white/80 border border-stone-200/80 text-stone-700 hover:bg-white hover:border-[#F05A22]/40'
                }`}
              >
                <span>{f.label}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular ${
                  activeFilter === f.id ? 'bg-white/15 text-white' : 'bg-stone-100 text-stone-500'
                }`}>
                  {f.count}
                </span>
              </button>
            ))}
          </div>

          {/* Liste des Cartes de Commandes */}
          <div className="space-y-3">
            {displayOrders.length === 0 ? (
              <div className="card-fox !rounded-2xl p-8 text-center space-y-3 border border-dashed border-stone-200/80">
                <p className="text-sm font-bold text-[#191716]">
                  {activeFilter === 'toutes'
                    ? 'Aucune commande en cours pour le moment'
                    : 'Aucune commande à cette étape'}
                </p>
                <p className="text-xs text-stone-500 max-w-md mx-auto">
                  {activeFilter === 'toutes'
                    ? 'Créez votre première commande client pour suivre la coupe, l’assemblage, les essayages et les paiements.'
                    : 'Changez de filtre ou créez une nouvelle commande pour l’atelier.'}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (onNewOrder) onNewOrder();
                      else setActiveTab('commandes');
                    }}
                    className="btn-fox-primary text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Créer une commande</span>
                  </button>
                </div>
              </div>
            ) : (
              displayOrders.map((cmd) => {
                const client = clients.find(cl => cl.id === cmd.clientId);
                const nomAffiche = client ? `${client.prenom} ${client.nom}` : 'Client Atelier';
                const initiales = nomAffiche.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() || 'FC';
                const details = `${cmd.modeleNom || 'Modèle'} · livraison ${cmd.delaiLivraison || 'à définir'}`;
                const badgeInfo = getStatutBadge(cmd.statut);
                const soldeDu = cmd.soldeDu !== undefined ? cmd.soldeDu : Math.max(0, cmd.montantTotal - cmd.acompteVerse);

                return (
                  <div 
                    key={cmd.id}
                    onClick={() => setActiveTab('commandes')}
                    className="card-fox group !rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    {/* Partie gauche : Avatar & Informations */}
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF7A3D] to-[#F05A22] text-white flex items-center justify-center font-bold text-xs tracking-wider shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                        {initiales}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-[#191716] tracking-tight group-hover:text-[#F05A22] transition-colors truncate">
                          {nomAffiche}
                        </h4>
                        <p className="text-xs text-stone-500 font-medium mt-0.5 truncate">
                          {details}
                        </p>
                      </div>
                    </div>

                    {/* Partie droite : Badge statut & Reste à payer */}
                    <div className="flex items-center justify-between sm:justify-end gap-5 border-t sm:border-t-0 pt-3 sm:pt-0 border-stone-100 shrink-0">
                      <span className={`px-3 py-1 rounded-full text-[11px] font-bold tracking-wide ${badgeInfo.className}`}>
                        {badgeInfo.label}
                      </span>

                      <div className="text-right tabular min-w-[92px]">
                        {soldeDu === 0 ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-1 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Soldé
                          </span>
                        ) : (
                          <>
                            <span className="text-[10px] text-stone-400 font-semibold block leading-tight">
                              Reste à payer
                            </span>
                            <span className="text-sm font-extrabold text-[#191716] font-display">
                              {soldeDu.toLocaleString('fr-FR')} F
                            </span>
                          </>
                        )}
                      </div>

                      <ChevronRight className="hidden sm:block w-4 h-4 text-stone-300 group-hover:text-[#F05A22] group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Colonne de Droite : Relances & Encaissements 7 jours (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Bloc 1 : Relances à envoyer (Carte Orange Dégradée) */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#FF7A3D] via-[#F05A22] to-[#D94712] text-white rounded-3xl p-6 shadow-[0_18px_36px_-14px_rgba(240,90,34,0.55)] space-y-4">
            <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/15 blur-2xl pointer-events-none" />
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold tracking-tight font-display text-white">
                  Relances à envoyer
                </h3>
                <p className="text-[11px] text-white/80 font-medium mt-0.5">
                  Rappel de solde en 1 clic sur WhatsApp
                </p>
              </div>
              <span className="w-9 h-9 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center">
                <MessageCircle className="w-4.5 h-4.5 text-white" />
              </span>
            </div>

            <div className="space-y-2.5 relative z-10">
              {relancesClients.length === 0 ? (
                <div className="bg-white/12 border border-white/15 rounded-2xl p-4 text-center">
                  <p className="text-xs font-semibold text-white/95">
                    Aucune relance en attente
                  </p>
                  <p className="text-[11px] text-white/75 mt-0.5">
                    Les clients avec un solde restant dû apparaîtront ici.
                  </p>
                </div>
              ) : (
                relancesClients.map((relance, index) => {
                  const message = WhatsAppTemplates.rappelSolde({
                    clientNom: relance.nom,
                    reference: relance.ref,
                    solde: relance.solde,
                    atelierNom
                  });
                  const waLink = relance.tel ? buildWhatsAppLink(relance.tel, message) : '';

                  return (
                    <div key={index} className="flex items-center justify-between gap-3 bg-white/12 hover:bg-white/18 backdrop-blur-xs border border-white/15 rounded-2xl p-3 transition">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white tracking-tight truncate">
                          {relance.nom}
                        </h4>
                        <p className="text-xs text-white/90 font-semibold mt-0.5 tabular">
                          Solde {relance.solde.toLocaleString('fr-FR')} FCFA
                        </p>
                      </div>

                      {waLink ? (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-fox-white !py-2 !px-3 text-xs font-bold shadow-sm shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#25D366] fill-[#25D366]" />
                          <span>WhatsApp</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('clients')}
                          className="btn-fox-white !py-2 !px-3 text-xs font-bold shadow-sm shrink-0"
                        >
                          <span>Fiche</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bloc 2 : Encaissements · 7 jours */}
          <div className="card-fox p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#191716] tracking-tight font-display">
                  Encaissements · 7 jours
                </h3>
                <p className="text-[11px] text-stone-400 font-medium mt-0.5">
                  {weeklyTotal > 0 ? `Pic d'activité ${peakDay.jour}` : 'Aucune transaction sur 7 jours'}
                </p>
              </div>
              <span className="text-xs font-extrabold text-[#F05A22] bg-[#FFEDE5] px-2.5 py-1 rounded-full tabular">
                {weeklyTotal.toLocaleString('fr-FR')} F
              </span>
            </div>

            {/* Histogramme des 7 jours */}
            <div className="pt-2">
              <div className="h-32 flex items-end justify-between gap-2 px-1">
                {weeklyData.map((bar, index) => (
                  <div key={index} className="group flex-1 flex flex-col items-center gap-2 h-full justify-end relative">
                    <span className="opacity-0 group-hover:opacity-100 -translate-y-1 group-hover:translate-y-0 transition-all pointer-events-none absolute -top-6 whitespace-nowrap bg-[#191716] text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-md tabular z-10">
                      {bar.amount}
                    </span>
                    <div 
                      style={{ height: bar.height }} 
                      className={`w-full max-w-[30px] rounded-xl transition-all duration-300 group-hover:scale-y-105 origin-bottom ${
                        bar.active 
                          ? 'bg-gradient-to-t from-[#E14A14] to-[#FF7A3D] shadow-[0_6px_14px_-3px_rgba(240,90,34,0.5)]' 
                          : bar.total > 0
                            ? 'bg-gradient-to-t from-[#F5C7B3] to-[#FBDCD0] group-hover:from-[#F05A22] group-hover:to-[#FF8A52]'
                            : 'bg-stone-200/70 dark:bg-white/10'
                      }`}
                    ></div>
                    <span className={`text-[11px] font-semibold ${bar.active ? 'text-[#191716] font-bold' : 'text-stone-400'}`}>
                      {bar.jour}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
