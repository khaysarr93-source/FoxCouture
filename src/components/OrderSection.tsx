import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { Commande, ModePaiement, StatutCommande } from '../types';
import {
  Check,
  Coins,
  MessageCircle,
  Plus,
  Printer,
  Ruler,
  Scissors,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { buildWhatsAppLink, WhatsAppTemplates } from '../lib/whatsapp';
import LiveClock from './LiveClock';
import NewOrderView from './NewOrderView';

interface OrderSectionProps {
  initialCreateMode?: boolean;
  onConsumeCreateMode?: () => void;
}

type StageKey = 'confirmee' | 'en_coupe' | 'en_assemblage' | 'essayage' | 'pret';

const KANBAN_COLUMNS: {
  key: StageKey;
  title: string;
  bgClass: string;
  matches: StatutCommande[];
}[] = [
  { key: 'confirmee', title: 'Confirmée', bgClass: 'bg-[#EFEAE1] dark:bg-[#201D1A]', matches: ['confirmee', 'attente', 'devis'] },
  { key: 'en_coupe', title: 'En coupe', bgClass: 'bg-[#FCECE4] dark:bg-[#2A1D17]', matches: ['en_coupe'] },
  { key: 'en_assemblage', title: 'Assemblage', bgClass: 'bg-[#FCF5D9] dark:bg-[#282216]', matches: ['en_assemblage', 'production'] },
  { key: 'essayage', title: 'Essayage', bgClass: 'bg-[#E8F5EE] dark:bg-[#17261F]', matches: ['essayage'] },
  { key: 'pret', title: 'Prête / livrée', bgClass: 'bg-[#EDF2F7] dark:bg-[#1A212B]', matches: ['pret', 'livre'] },
];

const AVATAR_PALETTE = [
  'bg-[#5B534B]',
  'bg-[#1B7A68]',
  'bg-[#6D47D9]',
  'bg-[#D9531E]',
  'bg-[#8A5A1E]',
  'bg-[#2C5B9E]',
  'bg-[#B8862D]',
];

function getAvatarBg(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function getStageIndex(statut: StatutCommande): number {
  if (statut === 'en_coupe') return 1;
  if (statut === 'en_assemblage' || statut === 'production') return 2;
  if (statut === 'essayage') return 3;
  if (statut === 'pret' || statut === 'livre') return 4;
  return 0;
}

function getStageBadge(statut: StatutCommande): { label: string; className: string } {
  switch (statut) {
    case 'en_coupe':
      return { label: 'En coupe', className: 'bg-[#FCECE4] dark:bg-[#F05A22]/20 text-[#C84B18] dark:text-[#FF9E70]' };
    case 'en_assemblage':
    case 'production':
      return { label: 'Assemblage', className: 'bg-[#FCF5D9] dark:bg-amber-500/20 text-[#9A6B13] dark:text-amber-300' };
    case 'essayage':
      return { label: 'Essayage', className: 'bg-[#E8F5EE] dark:bg-emerald-500/20 text-[#1B5E3A] dark:text-emerald-300' };
    case 'pret':
      return { label: 'Prête', className: 'bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200' };
    case 'livre':
      return { label: 'Livrée', className: 'bg-stone-200 dark:bg-white/10 text-stone-800 dark:text-stone-200' };
    case 'devis':
      return { label: 'Brouillon', className: 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300' };
    case 'annule':
      return { label: 'Annulée', className: 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300' };
    default:
      return { label: 'Confirmée', className: 'bg-[#EFEAE1] dark:bg-white/10 text-stone-800 dark:text-stone-200' };
  }
}

function formatShortDayMonth(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function getDeliveryChipClass(dateStr?: string, statut?: StatutCommande, priorite?: 'normale' | 'urgente'): string {
  if (statut === 'livre') return 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300';
  if (priorite === 'urgente') return 'bg-rose-100/90 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border border-transparent dark:border-rose-500/30';
  if (!dateStr) return 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300';
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'bg-rose-100/90 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200 border border-transparent dark:border-rose-500/30';
  if (diffDays <= 3) return 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-transparent dark:border-amber-500/30';
  return 'bg-emerald-100/80 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border border-transparent dark:border-emerald-500/30';
}

export default function OrderSection({ initialCreateMode = false, onConsumeCreateMode }: OrderSectionProps) {
  const {
    commandes,
    clients,
    employes,
    ficheMesures,
    factures,
    settings,
    updateCommande,
    updateCommandeStatut,
    deleteCommande,
    addReglement,
  } = useStore();

  const [isCreatingOrder, setIsCreatingOrder] = useState(initialCreateMode);
  const [viewMode, setViewMode] = useState<'kanban' | 'liste'>('kanban');
  const [searchTerm, setSearchTerm] = useState('');
  const [tailorFilter, setTailorFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'week' | 'today' | 'late'>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(commandes[0]?.id || null);

  const [showEncaisserForm, setShowEncaisserForm] = useState(false);
  const [encaisseAmount, setEncaisseAmount] = useState<number>(0);
  const [encaisseMode, setEncaisseMode] = useState<ModePaiement>('especes');
  const [showMesures, setShowMesures] = useState(false);

  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialCreateMode) {
      setIsCreatingOrder(true);
      onConsumeCreateMode?.();
    }
  }, [initialCreateMode, onConsumeCreateMode]);

  const getOrderTailor = (order: Commande) => {
    const id = order.tailleurId || order.etapesProduction?.[0]?.responsableId;
    return employes.find((e) => e.id === id) || null;
  };

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);

    return commandes.filter((o) => {
      if (o.statut === 'annule') return false;
      const client = clients.find((c) => c.id === o.clientId);
      const clientName = client ? `${client.prenom} ${client.nom}`.toLowerCase() : '';
      const matchesSearch =
        !q ||
        o.reference.toLowerCase().includes(q) ||
        o.modeleNom.toLowerCase().includes(q) ||
        clientName.includes(q) ||
        (client?.telephone || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (tailorFilter !== 'all') {
        const orderTailor = getOrderTailor(o);
        const assignedAnyStep = o.etapesProduction?.some((s) => s.responsableId === tailorFilter);
        if (orderTailor?.id !== tailorFilter && !assignedAnyStep) return false;
      }

      if (periodFilter !== 'all' && o.delaiLivraison) {
        const d = new Date(o.delaiLivraison);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(0, 0, 0, 0);
          if (periodFilter === 'today' && d.getTime() !== today.getTime()) return false;
          if (periodFilter === 'week' && (d < today || d > weekEnd)) return false;
          if (periodFilter === 'late' && (d >= today || o.statut === 'livre')) return false;
        }
      }

      return true;
    });
  }, [commandes, clients, employes, searchTerm, tailorFilter, periodFilter]);

  const selectedOrder = useMemo(
    () => filteredOrders.find((o) => o.id === selectedOrderId) || filteredOrders[0] || null,
    [filteredOrders, selectedOrderId]
  );

  const selectedClient = useMemo(
    () => (selectedOrder ? clients.find((c) => c.id === selectedOrder.clientId) || null : null),
    [clients, selectedOrder]
  );

  const selectedMeasure = useMemo(
    () => (selectedOrder ? ficheMesures.find((m) => m.id === selectedOrder.ficheMesureId) || null : null),
    [ficheMesures, selectedOrder]
  );

  useEffect(() => {
    if (selectedOrder) {
      const remaining =
        selectedOrder.soldeDu !== undefined
          ? selectedOrder.soldeDu
          : Math.max(0, selectedOrder.montantTotal - selectedOrder.acompteVerse);
      setEncaisseAmount(remaining);
      setShowEncaisserForm(false);
    }
  }, [selectedOrder?.id]);

  if (isCreatingOrder) {
    return (
      <NewOrderView
        onBack={() => setIsCreatingOrder(false)}
        onOrderCreated={(newId) => {
          setSelectedOrderId(newId);
          setIsCreatingOrder(false);
        }}
      />
    );
  }

  const handleSelectOrder = (id: string) => {
    setSelectedOrderId(id);
    if (window.innerWidth < 1280) {
      setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleConfirmEncaissement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || encaisseAmount <= 0) return;

    const matchingFacture = factures.find(
      (f) => f.id === selectedOrder.factureId || f.commandeId === selectedOrder.id
    );

    if (matchingFacture) {
      addReglement(matchingFacture.id, {
        montant: Number(encaisseAmount),
        mode: encaisseMode,
        reference: `Règlement ${selectedOrder.reference}`,
      });
    } else {
      const newAcompte = Math.min(
        selectedOrder.montantTotal,
        selectedOrder.acompteVerse + Number(encaisseAmount)
      );
      updateCommande({
        ...selectedOrder,
        acompteVerse: newAcompte,
      });
    }

    setShowEncaisserForm(false);
  };

  const handlePrintAtelierSheet = () => {
    if (!selectedOrder) return;
    const win = window.open('', '_blank', 'width=720,height=840');
    if (!win) return;
    const clientName = selectedClient ? `${selectedClient.prenom} ${selectedClient.nom}` : 'Client';
    const tailor = getOrderTailor(selectedOrder);
    const mRows = selectedMeasure
      ? Object.entries(selectedMeasure.mensurations)
          .map(
            ([k, v]) =>
              `<div class="m-item"><span>${k.replace(/_/g, ' ')}</span><strong>${v} cm</strong></div>`
          )
          .join('')
      : '<p>Aucune fiche de mesures rattachée.</p>';

    win.document.write(`
      <html><head><title>Fiche Atelier ${selectedOrder.reference}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 32px; color: #191716; }
        .top { display: flex; justify-content: space-between; border-bottom: 2px solid #F05A22; padding-bottom: 14px; margin-bottom: 20px; }
        h1 { margin: 0; font-size: 22px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: #fbf8f3; padding: 14px; border-radius: 12px; margin-bottom: 20px; font-size: 13px; }
        .m-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
        .m-item { border: 1px solid #e7e2d9; border-radius: 10px; padding: 10px; font-size: 12px; text-transform: capitalize; }
        .m-item strong { display: block; font-size: 16px; margin-top: 4px; }
        .notes { margin-top: 20px; padding: 14px; border-left: 4px solid #F05A22; background: #fff7f3; font-size: 13px; }
      </style></head><body onload="window.print()">
        <div class="top">
          <div><h1>${settings.raisonSociale || 'Fox Couture'}</h1><small>Fiche de confection atelier</small></div>
          <div style="text-align:right"><strong>${selectedOrder.reference}</strong><br/><small>Livraison : ${formatShortDayMonth(selectedOrder.delaiLivraison)}</small></div>
        </div>
        <div class="grid">
          <div><strong>Client :</strong> ${clientName}</div>
          <div><strong>Téléphone :</strong> ${selectedClient?.telephone || '—'}</div>
          <div><strong>Modèle :</strong> ${selectedOrder.modeleNom}</div>
          <div><strong>Tailleur :</strong> ${tailor ? `${tailor.prenom} ${tailor.nom}` : 'Atelier'}</div>
          <div><strong>Tissu :</strong> ${selectedOrder.tissuNom}</div>
          <div><strong>Métrage :</strong> ${selectedOrder.metrageRequis || 0} m</div>
        </div>
        <h3>Mesures (cm)</h3>
        <div class="m-grid">${mRows}</div>
        ${selectedOrder.remarquesProduction ? `<div class="notes"><strong>Notes atelier :</strong> ${selectedOrder.remarquesProduction}</div>` : ''}
      </body></html>
    `);
    win.document.close();
  };

  const getNextActionForOrder = (
    statut: StatutCommande
  ): { label: string; nextStatut: StatutCommande | null } => {
    const idx = getStageIndex(statut);
    if (idx === 0) return { label: 'Passer à « En coupe »', nextStatut: 'en_coupe' };
    if (idx === 1) return { label: 'Passer à « Assemblage »', nextStatut: 'en_assemblage' };
    if (idx === 2) return { label: 'Passer à « Essayage »', nextStatut: 'essayage' };
    if (idx === 3) return { label: 'Passer à « Prête »', nextStatut: 'pret' };
    if (statut === 'pret') return { label: 'Marquer comme livrée', nextStatut: 'livre' };
    return { label: 'Commande livrée ✓', nextStatut: null };
  };

  const getSelectedWhatsAppLink = (): string => {
    if (!selectedOrder || !selectedClient?.telephone) return '';
    const clientName = `${selectedClient.prenom} ${selectedClient.nom}`;
    const atelierNom = settings.raisonSociale || 'Fox Couture';
    const remaining =
      selectedOrder.soldeDu !== undefined
        ? selectedOrder.soldeDu
        : Math.max(0, selectedOrder.montantTotal - selectedOrder.acompteVerse);

    let msg = '';
    if (selectedOrder.statut === 'pret') {
      msg = WhatsAppTemplates.commandePrete({
        clientNom: clientName,
        reference: selectedOrder.reference,
        modele: selectedOrder.modeleNom,
        solde: remaining,
        atelierNom,
      });
    } else if (selectedOrder.statut === 'essayage') {
      msg = WhatsAppTemplates.invitationEssayage({
        clientNom: clientName,
        reference: selectedOrder.reference,
        modele: selectedOrder.modeleNom,
        atelierNom,
      });
    } else if (remaining > 0) {
      msg = WhatsAppTemplates.rappelSolde({
        clientNom: clientName,
        reference: selectedOrder.reference,
        solde: remaining,
        atelierNom,
      });
    } else {
      msg = WhatsAppTemplates.recuCommande({
        clientNom: clientName,
        reference: selectedOrder.reference,
        modele: selectedOrder.modeleNom,
        total: selectedOrder.montantTotal,
        acompte: selectedOrder.acompteVerse,
        solde: remaining,
        dateLivraison: selectedOrder.delaiLivraison,
        atelierNom,
      });
    }
    return buildWhatsAppLink(selectedClient.telephone, msg);
  };

  const renderOrderCard = (order: Commande) => {
    const client = clients.find((c) => c.id === order.clientId);
    const clientName = client ? `${client.prenom} ${client.nom}` : 'Client Atelier';
    const initials = `${client?.prenom?.[0] || ''}${client?.nom?.[0] || ''}`.toUpperCase() || 'FC';
    const tailor = getOrderTailor(order);
    const solde =
      order.soldeDu !== undefined
        ? order.soldeDu
        : Math.max(0, order.montantTotal - order.acompteVerse);
    const isSelected = selectedOrder?.id === order.id;

    return (
      <div
        key={order.id}
        onClick={() => handleSelectOrder(order.id)}
        className={`bg-white rounded-2xl p-4 cursor-pointer transition-all space-y-2.5 ${
          isSelected
            ? 'border-2 border-[#D9531E] shadow-[0_8px_22px_-8px_rgba(217,83,30,0.32)]'
            : 'border border-white/90 hover:border-stone-300 shadow-xs'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`w-8 h-8 rounded-full ${getAvatarBg(initials + order.id)} text-white text-[11px] font-bold flex items-center justify-center shrink-0`}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-extrabold text-[#191716] truncate leading-tight">
              {clientName}
            </h4>
            <span className="text-[10px] font-semibold text-stone-400 block mt-0.5">
              {order.reference}
            </span>
          </div>
        </div>

        <p className="text-xs font-medium text-stone-700 truncate">{order.modeleNom}</p>

        <div className="flex items-center justify-between gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getDeliveryChipClass(
              order.delaiLivraison,
              order.statut,
              order.priorite
            )}`}
          >
            Livr. {formatShortDayMonth(order.delaiLivraison)}
          </span>
          <span className="text-[11px] font-medium text-stone-500 truncate">
            {tailor?.prenom || 'Atelier'}
          </span>
        </div>

        <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between text-[11px]">
          <span className="text-stone-400 font-medium">Reste à payer</span>
          {solde > 0 ? (
            <span className="font-extrabold text-[#D9531E] tabular">
              {solde.toLocaleString('fr-FR')} F
            </span>
          ) : (
            <span className="font-bold text-emerald-700 dark:text-emerald-400">Soldé ✓</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 animate-fox-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <LiveClock variant="inline" />
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#191716] tracking-tight font-display">
            Commandes
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setIsCreatingOrder(true)}
          className="btn-fox-primary text-xs sm:text-sm font-bold self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Nouvelle commande</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Client, n° de commande, modèle..."
            className="w-full bg-white border border-stone-200/80 rounded-2xl py-2.5 pl-10 pr-4 text-xs font-medium text-[#191716] shadow-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setSearchTerm('');
            setTailorFilter('all');
            setPeriodFilter('all');
          }}
          className="bg-[#191716] dark:bg-[#F05A22] text-white rounded-full px-4 py-2 text-xs font-bold shadow-xs cursor-pointer tabular"
        >
          Toutes · {filteredOrders.length}
        </button>

        <select
          value={tailorFilter}
          onChange={(e) => setTailorFilter(e.target.value)}
          className="bg-[#EFEAE1] dark:bg-[#231F1C] hover:bg-[#E7E0D3] dark:hover:bg-[#2E2925] border-0 dark:border dark:border-white/10 rounded-full px-4 py-2 text-xs font-semibold text-stone-800 dark:text-[#F5F0EA] cursor-pointer"
        >
          <option value="all">Mes tailleurs</option>
          {employes.map((emp) => (
            <option key={emp.id} value={emp.id}>
              {emp.prenom} {emp.nom}
            </option>
          ))}
        </select>

        <select
          value={periodFilter}
          onChange={(e) => setPeriodFilter(e.target.value as any)}
          className="bg-[#EFEAE1] dark:bg-[#231F1C] hover:bg-[#E7E0D3] dark:hover:bg-[#2E2925] border-0 dark:border dark:border-white/10 rounded-full px-4 py-2 text-xs font-semibold text-stone-800 dark:text-[#F5F0EA] cursor-pointer"
        >
          <option value="all">Toutes les dates</option>
          <option value="week">Cette semaine</option>
          <option value="today">Aujourd'hui</option>
          <option value="late">En retard</option>
        </select>

        <div className="bg-[#EFEAE1] dark:bg-[#231F1C] border border-transparent dark:border-white/10 p-1 rounded-full flex items-center">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              viewMode === 'kanban'
                ? 'bg-white dark:bg-[#F05A22] text-[#191716] dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white'
            }`}
          >
            Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode('liste')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              viewMode === 'liste'
                ? 'bg-white dark:bg-[#F05A22] text-[#191716] dark:text-white shadow-xs'
                : 'text-stone-600 dark:text-stone-300 hover:text-[#191716] dark:hover:text-white'
            }`}
          >
            Liste
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Kanban Board or Liste View */}
        <div className="xl:col-span-8 min-w-0">
          {viewMode === 'kanban' ? (
            <div className="flex gap-4 overflow-x-auto pb-4">
              {KANBAN_COLUMNS.map((col) => {
                const colOrders = filteredOrders.filter((o) => col.matches.includes(o.statut));
                return (
                  <div
                    key={col.key}
                    className={`w-[252px] shrink-0 rounded-3xl p-3.5 flex flex-col gap-3 min-h-[540px] ${col.bgClass}`}
                  >
                    <div className="flex items-center justify-between px-1 pt-0.5">
                      <h3 className="text-sm font-extrabold text-[#191716] font-display">
                        {col.title}
                      </h3>
                      <span className="w-6 h-6 rounded-full bg-white text-[11px] font-bold text-[#191716] flex items-center justify-center shadow-xs tabular">
                        {colOrders.length}
                      </span>
                    </div>

                    <div className="space-y-3 flex-1">
                      {colOrders.length > 0 ? (
                        colOrders.map((order) => renderOrderCard(order))
                      ) : (
                        <div className="h-28 rounded-2xl border border-dashed border-black/10 flex items-center justify-center text-[11px] text-stone-400 font-medium">
                          Aucune commande
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-stone-200/70 shadow-xs overflow-hidden">
              {filteredOrders.length > 0 ? (
                <div className="divide-y divide-stone-100">
                  {filteredOrders.map((order) => {
                    const client = clients.find((c) => c.id === order.clientId);
                    const clientName = client ? `${client.prenom} ${client.nom}` : 'Client Atelier';
                    const initials = `${client?.prenom?.[0] || ''}${client?.nom?.[0] || ''}`.toUpperCase() || 'FC';
                    const tailor = getOrderTailor(order);
                    const badge = getStageBadge(order.statut);
                    const solde =
                      order.soldeDu !== undefined
                        ? order.soldeDu
                        : Math.max(0, order.montantTotal - order.acompteVerse);
                    const isSelected = selectedOrder?.id === order.id;

                    return (
                      <div
                        key={order.id}
                        onClick={() => handleSelectOrder(order.id)}
                        className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition ${
                          isSelected ? 'bg-[#FDF4EE] border-l-4 border-[#F05A22]' : 'hover:bg-[#FBF8F3]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-full ${getAvatarBg(initials + order.id)} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-[#191716] truncate">
                                {clientName}
                              </span>
                              <span className="text-[10px] font-semibold text-stone-400">
                                {order.reference}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 truncate mt-0.5">
                              {order.modeleNom} · {tailor?.prenom || 'Atelier'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getDeliveryChipClass(
                              order.delaiLivraison,
                              order.statut,
                              order.priorite
                            )}`}
                          >
                            Livr. {formatShortDayMonth(order.delaiLivraison)}
                          </span>
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                          <div className="text-right min-w-[80px] tabular">
                            {solde > 0 ? (
                              <span className="text-xs font-extrabold text-[#D9531E]">
                                {solde.toLocaleString('fr-FR')} F
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-emerald-700">Soldé ✓</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-16 text-center text-stone-400">
                  <Scissors className="w-8 h-8 mx-auto mb-2 text-stone-300" />
                  <p className="text-xs font-semibold">Aucune commande trouvée</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Sticky Suivi & Actions Panel */}
        <aside ref={detailRef} className="xl:col-span-4 xl:sticky xl:top-24">
          {selectedOrder ? (
            (() => {
              const stageIndex = getStageIndex(selectedOrder.statut);
              const badge = getStageBadge(selectedOrder.statut);
              const tailor = getOrderTailor(selectedOrder);
              const remaining =
                selectedOrder.soldeDu !== undefined
                  ? selectedOrder.soldeDu
                  : Math.max(0, selectedOrder.montantTotal - selectedOrder.acompteVerse);
              const nextAction = getNextActionForOrder(selectedOrder.statut);
              const waHref = getSelectedWhatsAppLink();

              const steps: {
                key: StatutCommande;
                label: string;
                subtext: string;
              }[] = [
                {
                  key: 'confirmee',
                  label: 'Commande confirmée',
                  subtext: `${formatShortDayMonth(selectedOrder.dateCommande)} · acompte ${selectedOrder.acompteVerse.toLocaleString('fr-FR')} F`,
                },
                {
                  key: 'en_coupe',
                  label: 'En coupe',
                  subtext: `${tailor?.prenom || 'Atelier'} · depuis le ${formatShortDayMonth(selectedOrder.dateCommande)}`,
                },
                {
                  key: 'en_assemblage',
                  label: 'Assemblage',
                  subtext: stageIndex >= 2 ? 'En confection' : 'À venir',
                },
                {
                  key: 'essayage',
                  label: 'Essayage',
                  subtext: selectedOrder.dateEssayage
                    ? `Prévu le ${formatShortDayMonth(selectedOrder.dateEssayage)}`
                    : 'À planifier',
                },
                {
                  key: 'pret',
                  label: 'Prête / livrée',
                  subtext: `Livraison le ${formatShortDayMonth(selectedOrder.delaiLivraison)}`,
                },
              ];

              return (
                <div className="bg-white rounded-3xl border border-stone-200/70 shadow-sm p-6 space-y-5">
                  {/* Top Title + Stage Pill */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-stone-400 block">
                        {selectedOrder.reference}
                      </span>
                      <h2 className="text-xl font-extrabold text-[#191716] font-display leading-tight mt-0.5">
                        {selectedClient ? `${selectedClient.prenom} ${selectedClient.nom}` : 'Client Atelier'}
                      </h2>
                      <p className="text-xs font-medium text-stone-500 mt-1">
                        {selectedOrder.modeleNom}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* Avancement Vertical Stepper */}
                  <div className="space-y-3 pt-1">
                    <span className="text-xs font-extrabold text-[#191716] block">Avancement</span>

                    <div className="relative pl-1 space-y-3.5">
                      <div className="absolute left-[13px] top-3 bottom-3 w-[1.5px] bg-stone-200" />
                      {steps.map((step, idx) => {
                        const isDone =
                          idx < stageIndex || (idx === 4 && selectedOrder.statut === 'livre');
                        const isCurrent = idx === stageIndex && selectedOrder.statut !== 'livre';
                        return (
                          <button
                            type="button"
                            key={step.key}
                            onClick={() => updateCommandeStatut(selectedOrder.id, step.key)}
                            className="relative w-full text-left flex items-start gap-3 group cursor-pointer"
                          >
                            <span
                              className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition ${
                                isDone
                                  ? 'bg-[#1B5E3A] text-white'
                                  : isCurrent
                                    ? 'bg-[#D9531E] text-white ring-4 ring-[#D9531E]/15'
                                    : 'bg-white border-2 border-stone-300 group-hover:border-[#D9531E]/60'
                              }`}
                            >
                              {isDone && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <span
                                className={`text-xs block leading-tight ${
                                  isCurrent || isDone
                                    ? 'font-bold text-[#191716]'
                                    : 'font-semibold text-stone-600 group-hover:text-[#191716]'
                                }`}
                              >
                                {step.label}
                              </span>
                              <span className="text-[11px] text-stone-400 block mt-0.5">
                                {step.subtext}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Financial Box */}
                  <div className="bg-[#FAF6F0] rounded-2xl p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 font-medium">Total</span>
                      <span className="font-extrabold text-[#191716] tabular">
                        {selectedOrder.montantTotal.toLocaleString('fr-FR')} F
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500 font-medium">Acompte reçu</span>
                      <span className="font-bold text-[#191716] tabular">
                        {selectedOrder.acompteVerse.toLocaleString('fr-FR')} F
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-stone-200/70">
                      <span className="text-stone-500 font-medium">Reste à payer</span>
                      <span
                        className={`font-extrabold tabular ${
                          remaining > 0 ? 'text-[#D9531E]' : 'text-emerald-700'
                        }`}
                      >
                        {remaining.toLocaleString('fr-FR')} F
                      </span>
                    </div>
                  </div>

                  {/* Next Stage CTA */}
                  <div className="space-y-2.5">
                    {nextAction.nextStatut ? (
                      <button
                        type="button"
                        onClick={() => updateCommandeStatut(selectedOrder.id, nextAction.nextStatut!)}
                        className="btn-fox-primary w-full !py-3 text-xs font-bold"
                      >
                        {nextAction.label}
                      </button>
                    ) : (
                      <div className="w-full py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold text-center">
                        {nextAction.label}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowEncaisserForm((v) => !v)}
                        disabled={remaining <= 0}
                        className="py-2.5 px-3 rounded-xl bg-white border border-stone-200/80 hover:border-[#F05A22]/40 text-xs font-bold text-[#191716] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        <Coins className="w-3.5 h-3.5 text-[#F05A22]" />
                        <span>Encaisser</span>
                      </button>

                      {waHref ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2.5 px-3 rounded-xl bg-white border border-stone-200/80 hover:border-emerald-300 text-xs font-bold text-[#191716] transition flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                          <span>WhatsApp</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="py-2.5 px-3 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-400 opacity-50 flex items-center justify-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Quick Encaissement Form */}
                  {showEncaisserForm && remaining > 0 && (
                    <form
                      onSubmit={handleConfirmEncaissement}
                      className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#F05A22]/30 space-y-2.5 animate-fox-pop"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#191716]">Encaisser un règlement</span>
                        <button
                          type="button"
                          onClick={() => setShowEncaisserForm(false)}
                          className="text-stone-400 hover:text-stone-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={100}
                          max={remaining}
                          value={encaisseAmount}
                          onChange={(e) => setEncaisseAmount(Number(e.target.value))}
                          className="flex-1 bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs font-bold tabular"
                        />
                        <select
                          value={encaisseMode}
                          onChange={(e) => setEncaisseMode(e.target.value as ModePaiement)}
                          className="bg-white border border-stone-200 rounded-xl px-2.5 py-2 text-xs font-semibold"
                        >
                          <option value="especes">Espèces</option>
                          <option value="wave">Wave</option>
                          <option value="orange_money">Orange M.</option>
                        </select>
                      </div>
                      <button type="submit" className="btn-fox-primary w-full !py-2 text-xs">
                        Confirmer ({encaisseAmount.toLocaleString('fr-FR')} F)
                      </button>
                    </form>
                  )}

                  {/* Expandable Mesures preview */}
                  {showMesures && (
                    <div className="p-3.5 rounded-2xl bg-[#FBF8F3] border border-stone-200/70 space-y-2 animate-fox-pop">
                      <span className="text-[11px] font-bold text-stone-700 block">
                        Mesures enregistrées
                      </span>
                      {selectedMeasure ? (
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          {Object.entries(selectedMeasure.mensurations).map(([k, v]) => (
                            <div
                              key={k}
                              className="bg-white px-2.5 py-1.5 rounded-lg border border-stone-100 flex items-center justify-between"
                            >
                              <span className="text-stone-500 capitalize">{k.replace(/_/g, ' ')}</span>
                              <strong className="text-[#191716] tabular">{v} cm</strong>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-stone-400">Aucune mesure associée.</p>
                      )}
                    </div>
                  )}

                  {/* Compact Footer Utilities */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-500">
                    <button
                      type="button"
                      onClick={() => setShowMesures((v) => !v)}
                      className="inline-flex items-center gap-1 hover:text-[#F05A22] font-semibold cursor-pointer transition"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>{showMesures ? 'Masquer mesures' : 'Mesures'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintAtelierSheet}
                      className="inline-flex items-center gap-1 hover:text-[#191716] font-semibold cursor-pointer transition"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Fiche atelier</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Supprimer la commande ${selectedOrder.reference} ?`)) {
                          deleteCommande(selectedOrder.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 hover:text-rose-600 font-semibold cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="bg-white rounded-3xl border border-stone-200/70 p-10 text-center space-y-3">
              <Scissors className="w-9 h-9 text-stone-300 mx-auto" />
              <p className="text-xs font-bold text-stone-700">Aucune commande sélectionnée</p>
              <button
                type="button"
                onClick={() => setIsCreatingOrder(true)}
                className="btn-fox-primary !py-2 !px-4 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Créer une commande</span>
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
