import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { ArticleCommande, FicheMesure, ModePaiement, TypeVetement } from '../types';
import {
  ArrowLeft,
  Camera,
  Check,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { buildWhatsAppLink, WhatsAppTemplates } from '../lib/whatsapp';

interface NewOrderViewProps {
  onBack: () => void;
  onOrderCreated: (orderId: string) => void;
}

const CLOTHING_TYPES: {
  key: string;
  label: string;
  typeVetement: TypeVetement;
  categorie: 'homme' | 'femme';
  defaultModel: string;
}[] = [
  { key: 'boubou', label: 'Boubou', typeVetement: 'grand_boubou_homme', categorie: 'homme', defaultModel: 'Boubou brodé col rond' },
  { key: 'costume', label: 'Costume', typeVetement: 'costume_homme', categorie: 'homme', defaultModel: 'Costume 3 pièces sur-mesure' },
  { key: 'robe', label: 'Robe', typeVetement: 'robe_femme', categorie: 'femme', defaultModel: 'Robe de soirée doublée' },
  { key: 'tabaski', label: 'Tenue Tabaski', typeVetement: 'boubou_femme', categorie: 'femme', defaultModel: 'Ensemble Tabaski brodé' },
  { key: 'chemise', label: 'Chemise', typeVetement: 'chemise_homme', categorie: 'homme', defaultModel: 'Chemise col officier' },
  { key: 'retouche', label: 'Retouche', typeVetement: 'autre', categorie: 'homme', defaultModel: 'Retouche & ajustement' },
];

const MEASURE_FIELDS: { key: string; label: string; placeholder: string }[] = [
  { key: 'epaule', label: 'Épaule', placeholder: '46' },
  { key: 'poitrine', label: 'Poitrine', placeholder: '104' },
  { key: 'taille', label: 'Taille', placeholder: '92' },
  { key: 'hanches', label: 'Hanches', placeholder: '108' },
  { key: 'longueur', label: 'Longueur', placeholder: '142' },
  { key: 'manches', label: 'Manche', placeholder: '62' },
  { key: 'tour_bras', label: 'Tour de bras', placeholder: '34' },
  { key: 'encolure', label: 'Encolure', placeholder: '40' },
];

function formatShortDateFr(isoDate?: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export default function NewOrderView({ onBack, onOrderCreated }: NewOrderViewProps) {
  const {
    clients,
    employes,
    tissus,
    ficheMesures,
    commandes,
    settings,
    addClient,
    addFicheMesure,
    addCommande,
  } = useStore();

  const [clientSearch, setClientSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientPrenom, setNewClientPrenom] = useState('');
  const [newClientNom, setNewClientNom] = useState('');
  const [newClientTel, setNewClientTel] = useState('');
  const [newClientAdresse, setNewClientAdresse] = useState('');

  const [selectedClothingKey, setSelectedClothingKey] = useState('boubou');
  const [modeleNom, setModeleNom] = useState('Boubou brodé col rond');
  const [tissuId, setTissuId] = useState('');
  const [metrageRequis, setMetrageRequis] = useState<number>(3.5);
  const [tailleurId, setTailleurId] = useState<string>(employes[0]?.id || '');
  const [prixPrincipal, setPrixPrincipal] = useState<number>(70000);
  const [extraArticles, setExtraArticles] = useState<ArticleCommande[]>([]);

  const [mensurations, setMensurations] = useState<Record<string, number>>({});
  const [measuresEdited, setMeasuresEdited] = useState(false);

  const [modeleImage, setModeleImage] = useState<string>('');
  const [noteAtelier, setNoteAtelier] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dateEssayage, setDateEssayage] = useState<string>(() => addDaysIso(5));
  const [dateLivraison, setDateLivraison] = useState<string>(() => addDaysIso(7));
  const [priorite, setPriorite] = useState<'normale' | 'urgente'>('normale');
  const [notifierWhatsApp, setNotifierWhatsApp] = useState<boolean>(true);

  const [depositPreset, setDepositPreset] = useState<'25' | '50' | '100' | 'custom'>('50');
  const [acompteVerse, setAcompteVerse] = useState<number>(35000);
  const [modePaiement, setModePaiement] = useState<ModePaiement>('especes');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const latestClientMeasure = useMemo<FicheMesure | null>(() => {
    if (!selectedClientId) return null;
    const list = ficheMesures.filter((m) => m.clientId === selectedClientId);
    return list[0] || null;
  }, [ficheMesures, selectedClientId]);

  useEffect(() => {
    if (latestClientMeasure) {
      const m = latestClientMeasure.mensurations || {};
      setMensurations({
        epaule: m.epaule ?? 0,
        poitrine: m.poitrine ?? 0,
        taille: m.taille ?? 0,
        hanches: m.hanches ?? 0,
        longueur: m.longueur ?? m.longueur_robe ?? m.longueur_pantalon ?? 0,
        manches: m.manches ?? 0,
        tour_bras: m.tour_bras ?? 0,
        encolure: m.encolure ?? 0,
      });
    } else {
      setMensurations({});
    }
    setMeasuresEdited(false);
  }, [selectedClientId, latestClientMeasure]);

  const matchingClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    const list = q
      ? clients.filter(
          (c) =>
            c.nom.toLowerCase().includes(q) ||
            c.prenom.toLowerCase().includes(q) ||
            c.telephone.toLowerCase().includes(q)
        )
      : clients;
    return list.slice(0, 6);
  }, [clients, clientSearch]);

  const totalExtra = useMemo(
    () => extraArticles.reduce((sum, item) => sum + (Number(item.prixUnitaire) || 0) * (item.quantite || 1), 0),
    [extraArticles]
  );
  const montantTotal = Math.max(0, (Number(prixPrincipal) || 0) + totalExtra);
  const resteAPayer = Math.max(0, montantTotal - (Number(acompteVerse) || 0));

  useEffect(() => {
    if (depositPreset === '25') setAcompteVerse(Math.round(montantTotal * 0.25));
    else if (depositPreset === '50') setAcompteVerse(Math.round(montantTotal * 0.5));
    else if (depositPreset === '100') setAcompteVerse(montantTotal);
  }, [montantTotal, depositPreset]);

  const nextRefNumber = `CMD-${new Date().getFullYear()}-${String(commandes.length + 1).padStart(3, '0')}`;
  const todayLabel = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const handleCreateQuickClient = () => {
    if (!newClientPrenom.trim() || !newClientNom.trim() || !newClientTel.trim()) {
      setErrorMsg('Veuillez renseigner le prénom, le nom et le téléphone du nouveau client.');
      return;
    }
    const created = addClient({
      prenom: newClientPrenom.trim(),
      nom: newClientNom.trim(),
      telephone: newClientTel.trim(),
      email: '',
      adresse: newClientAdresse.trim() || 'Dakar',
      preferences: {
        stylesFavoris: [],
        tissusPreferes: [],
        remarquesParticulieres: '',
      },
    });
    setSelectedClientId(created.id);
    setShowNewClientForm(false);
    setNewClientPrenom('');
    setNewClientNom('');
    setNewClientTel('');
    setNewClientAdresse('');
    setErrorMsg(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setErrorMsg('La photo ne doit pas dépasser 3 Mo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setModeleImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddExtraArticle = () => {
    setExtraArticles((prev) => [
      ...prev,
      {
        id: `art-${Date.now()}-${prev.length + 1}`,
        nom: 'Broderie & doublure',
        quantite: 1,
        prixUnitaire: 15000,
      },
    ]);
  };

  const handleSubmitOrder = (asDraft: boolean) => {
    setErrorMsg(null);
    if (!selectedClientId) {
      setErrorMsg('Veuillez sélectionner ou créer un client.');
      return;
    }
    if (!modeleNom.trim()) {
      setErrorMsg('Veuillez indiquer le modèle ou la description.');
      return;
    }
    if (!dateLivraison) {
      setErrorMsg('Veuillez choisir une date de livraison.');
      return;
    }

    const clothingCfg = CLOTHING_TYPES.find((c) => c.key === selectedClothingKey) || CLOTHING_TYPES[0];

    let measureId = latestClientMeasure?.id || '';
    const hasMeasureValues = Object.values(mensurations).some((v) => Number(v) > 0);
    if (!measureId || measuresEdited) {
      const cleanedMeasures: Record<string, number> = {};
      Object.entries(mensurations).forEach(([k, v]) => {
        if (Number(v) > 0) cleanedMeasures[k] = Number(v);
      });
      if (hasMeasureValues || !measureId) {
        const createdMeasure = addFicheMesure({
          clientId: selectedClientId,
          typeVetement: clothingCfg.typeVetement,
          mensurations: cleanedMeasures,
          notes: `Mesures pour ${modeleNom.trim()}`,
        });
        measureId = createdMeasure.id;
      }
    }

    const selectedFabric = tissus.find((t) => t.id === tissuId);
    const allArticles: ArticleCommande[] = [
      {
        id: `art-main-${Date.now()}`,
        nom: modeleNom.trim(),
        quantite: 1,
        prixUnitaire: Number(prixPrincipal) || 0,
        tissuNom: selectedFabric?.designation || 'Fourni par la cliente',
        metrage: selectedFabric ? metrageRequis : 0,
      },
      ...extraArticles.filter((a) => a.nom.trim()),
    ];

    const created = addCommande({
      clientId: selectedClientId,
      modeleNom: modeleNom.trim(),
      modeleCategorie: clothingCfg.categorie,
      modeleImage: modeleImage || undefined,
      tissuNom: selectedFabric ? selectedFabric.designation : 'Fourni par la cliente',
      tissuId: selectedFabric?.id,
      metrageRequis: selectedFabric ? Number(metrageRequis) || 0 : 0,
      ficheMesureId: measureId,
      delaiLivraison: dateLivraison,
      dateEssayage: dateEssayage || undefined,
      priorite,
      tailleurId: tailleurId || undefined,
      notifierWhatsApp,
      modePaiementAcompte: modePaiement,
      statut: asDraft ? 'devis' : 'confirmee',
      montantTotal,
      acompteVerse: Number(acompteVerse) || 0,
      imagesModeles: modeleImage ? [modeleImage] : [],
      remarquesProduction: noteAtelier.trim() || undefined,
      articles: allArticles,
    });

    onOrderCreated(created.id);
  };

  const handlePrintReceipt = () => {
    const win = window.open('', '_blank', 'width=480,height=680');
    if (!win) return;
    const clientName = selectedClient ? `${selectedClient.prenom} ${selectedClient.nom}` : 'Client';
    win.document.write(`
      <html><head><title>Reçu ${nextRefNumber}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 28px; color: #191716; }
        h1 { font-size: 20px; margin: 0 0 4px; }
        .muted { color: #78716c; font-size: 12px; }
        .box { background: #fbf8f3; border: 1px solid #e7e2d9; border-radius: 12px; padding: 14px; margin: 16px 0; }
        .row { display: flex; justify-content: space-between; font-size: 13px; margin: 6px 0; }
        .total { font-weight: 800; font-size: 16px; border-top: 1px dashed #d6cfc3; padding-top: 8px; margin-top: 8px; }
      </style></head><body onload="window.print()">
        <h1>${settings.raisonSociale || 'Fox Couture'}</h1>
        <div class="muted">${nextRefNumber} · ${todayLabel}</div>
        <div class="box">
          <div class="row"><span>Client</span><strong>${clientName}</strong></div>
          <div class="row"><span>Modèle</span><strong>${modeleNom || '—'}</strong></div>
          <div class="row"><span>Livraison prévue</span><strong>${formatShortDateFr(dateLivraison)}</strong></div>
        </div>
        <div class="box">
          <div class="row"><span>${modeleNom || 'Article'}</span><span>${(Number(prixPrincipal) || 0).toLocaleString('fr-FR')} F</span></div>
          ${extraArticles.map((a) => `<div class="row"><span>${a.nom}</span><span>${Number(a.prixUnitaire).toLocaleString('fr-FR')} F</span></div>`).join('')}
          <div class="row total"><span>Total</span><span>${montantTotal.toLocaleString('fr-FR')} F</span></div>
          <div class="row"><span>Acompte reçu</span><span>${(Number(acompteVerse) || 0).toLocaleString('fr-FR')} F</span></div>
          <div class="row"><span>Reste à payer</span><strong>${resteAPayer.toLocaleString('fr-FR')} F</strong></div>
        </div>
      </body></html>
    `);
    win.document.close();
  };

  const whatsappHref = useMemo(() => {
    if (!selectedClient?.telephone) return '';
    const msg = WhatsAppTemplates.recuCommande({
      clientNom: `${selectedClient.prenom} ${selectedClient.nom}`,
      reference: nextRefNumber,
      modele: modeleNom || 'Tenue sur-mesure',
      total: montantTotal,
      acompte: Number(acompteVerse) || 0,
      solde: resteAPayer,
      dateLivraison,
      atelierNom: settings.raisonSociale || 'Fox Couture',
    });
    return buildWhatsAppLink(selectedClient.telephone, msg);
  }, [selectedClient, nextRefNumber, modeleNom, montantTotal, acompteVerse, resteAPayer, dateLivraison, settings.raisonSociale]);

  return (
    <div className="space-y-6 pb-12 animate-fox-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F05A22] hover:text-[#D94E1B] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour aux commandes</span>
          </button>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#191716] tracking-tight font-display">
            Nouvelle commande
          </h1>
          <p className="text-xs text-stone-500 font-medium mt-1">
            Commande n° {nextRefNumber} · {todayLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleSubmitOrder(true)}
          className="px-4 py-2.5 rounded-xl bg-white border border-stone-200/80 text-xs font-bold text-[#191716] hover:border-[#F05A22]/40 hover:text-[#F05A22] transition shadow-xs cursor-pointer self-start sm:self-auto"
        >
          Enregistrer le brouillon
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 3 numbered steps */}
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Client */}
          <section className="card-fox p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-[#F05A22] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                1
              </span>
              <h2 className="text-base font-extrabold text-[#191716] font-display">Client</h2>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-stone-500 block">
                Rechercher par nom ou téléphone
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Ex. Aminata, 77 000..."
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl pl-10 pr-4 py-2.5 text-xs font-medium text-[#191716]"
                />
              </div>
            </div>

            {/* Client quick pills */}
            <div className="flex flex-wrap items-center gap-2">
              {matchingClients.map((cl) => {
                const active = cl.id === selectedClientId;
                return (
                  <button
                    type="button"
                    key={cl.id}
                    onClick={() => {
                      setSelectedClientId(cl.id);
                      setShowNewClientForm(false);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#191716] text-white shadow-xs'
                        : 'bg-[#F4EFE6] text-stone-800 hover:bg-[#EAE2D5]'
                    }`}
                  >
                    {cl.prenom} {cl.nom}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowNewClientForm((v) => !v)}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#FAF2E8] text-[#C84B18] border border-[#F05A22]/25 hover:bg-[#FFEDE5] transition cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nouveau client</span>
              </button>
            </div>

            {/* Inline quick client creation */}
            {showNewClientForm && (
              <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#F05A22]/25 space-y-3 animate-fox-pop">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#191716] flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-[#F05A22]" /> Nouveau client rapide
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewClientForm(false)}
                    className="text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Prénom *"
                    value={newClientPrenom}
                    onChange={(e) => setNewClientPrenom(e.target.value)}
                    className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Nom *"
                    value={newClientNom}
                    onChange={(e) => setNewClientNom(e.target.value)}
                    className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="tel"
                    placeholder="Téléphone * (ex: 77 123 45 67)"
                    value={newClientTel}
                    onChange={(e) => setNewClientTel(e.target.value)}
                    className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Quartier / Ville"
                    value={newClientAdresse}
                    onChange={(e) => setNewClientAdresse(e.target.value)}
                    className="bg-white border border-stone-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCreateQuickClient}
                    className="btn-fox-primary !py-2 !px-4 text-xs"
                  >
                    Créer et sélectionner
                  </button>
                </div>
              </div>
            )}

            {/* Selected client banner */}
            {selectedClient && (
              <div className="bg-[#FAF6F0] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-stone-200/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#D9531E] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {`${selectedClient.prenom?.[0] || ''}${selectedClient.nom?.[0] || ''}`.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-extrabold text-[#191716] truncate">
                      {selectedClient.prenom} {selectedClient.nom}
                    </h3>
                    <p className="text-[11px] text-stone-500 truncate mt-0.5">
                      {selectedClient.telephone}
                      {selectedClient.adresse ? ` · ${selectedClient.adresse}` : ''}
                      {selectedClient.dateCreation ? ` · client depuis ${selectedClient.dateCreation.slice(0, 4)}` : ''}
                    </p>
                  </div>
                </div>

                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 self-start sm:self-center ${
                    latestClientMeasure
                      ? 'bg-emerald-100/80 text-emerald-800'
                      : 'bg-amber-100/80 text-amber-900'
                  }`}
                >
                  {latestClientMeasure
                    ? `Mesures à jour · ${formatShortDateFr(latestClientMeasure.datePrise)}`
                    : 'Nouvelle fiche'}
                </span>
              </div>
            )}
          </section>

          {/* Card 2: Article & mesures */}
          <section className="card-fox p-6 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-[#F05A22] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                2
              </span>
              <h2 className="text-base font-extrabold text-[#191716] font-display">Article & mesures</h2>
            </div>

            {/* Type de vêtement */}
            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-stone-500 block">Type de vêtement</label>
              <div className="flex flex-wrap gap-2">
                {CLOTHING_TYPES.map((ct) => {
                  const active = selectedClothingKey === ct.key;
                  return (
                    <button
                      type="button"
                      key={ct.key}
                      onClick={() => {
                        setSelectedClothingKey(ct.key);
                        if (!modeleNom.trim() || CLOTHING_TYPES.some((x) => x.defaultModel === modeleNom)) {
                          setModeleNom(ct.defaultModel);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-[#191716] text-white shadow-xs'
                          : 'bg-[#F4EFE6] text-stone-700 hover:bg-[#EAE2D5]'
                      }`}
                    >
                      {ct.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2-col main details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Modèle / description</label>
                <input
                  type="text"
                  value={modeleNom}
                  onChange={(e) => setModeleNom(e.target.value)}
                  placeholder="Ex. Boubou brodé col rond"
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#191716]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Tissu</label>
                <select
                  value={tissuId}
                  onChange={(e) => setTissuId(e.target.value)}
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#191716]"
                >
                  <option value="">Fourni par la cliente</option>
                  {tissus
                    .filter((t) => !t.categorie || t.categorie === 'tissu')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.designation} ({t.quantiteDisponible} {t.unite})
                      </option>
                    ))}
                </select>
                {tissuId && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[11px] text-stone-500 font-medium">Métrage requis (m) :</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={metrageRequis}
                      onChange={(e) => setMetrageRequis(Number(e.target.value))}
                      className="w-20 bg-[#FBF8F3] border border-stone-200 rounded-lg px-2 py-1 text-xs font-bold tabular"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Tailleur assigné</label>
                <select
                  value={tailleurId}
                  onChange={(e) => setTailleurId(e.target.value)}
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#191716]"
                >
                  {employes.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.prenom} {emp.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Prix (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={prixPrincipal}
                  onChange={(e) => setPrixPrincipal(Number(e.target.value))}
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-extrabold text-[#191716] tabular"
                />
              </div>
            </div>

            {/* Mesures grid */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#191716]">Mesures (cm)</span>
                <span className="text-[11px] text-stone-400 font-medium">
                  Reprises du profil · modifiables pour cette commande
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {MEASURE_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="bg-[#FAF6F0] border border-stone-200/60 rounded-2xl p-3 focus-within:border-[#F05A22] transition"
                  >
                    <label className="text-[11px] font-medium text-stone-500 block">{field.label}</label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={mensurations[field.key] || ''}
                      placeholder={field.placeholder}
                      onChange={(e) => {
                        setMeasuresEdited(true);
                        setMensurations((prev) => ({
                          ...prev,
                          [field.key]: e.target.value === '' ? 0 : Number(e.target.value),
                        }));
                      }}
                      className="w-full bg-transparent border-0 p-0 mt-1 text-lg font-extrabold text-[#191716] tabular focus:!shadow-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Photo & Note */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Photo du modèle</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                {modeleImage ? (
                  <div className="relative h-24 rounded-2xl overflow-hidden border border-stone-200 group">
                    <img src={modeleImage} alt="Modèle" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setModeleImage('')}
                      className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-24 rounded-2xl border-2 border-dashed border-stone-200/90 hover:border-[#F05A22]/60 bg-[#FBF8F3]/60 flex items-center justify-center gap-2 text-xs font-semibold text-stone-500 hover:text-[#F05A22] transition cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Ajouter une photo</span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Note pour l'atelier</label>
                <textarea
                  rows={3}
                  value={noteAtelier}
                  onChange={(e) => setNoteAtelier(e.target.value)}
                  placeholder="Broderie dorée sur le col, manches longues..."
                  className="w-full h-24 bg-[#FBF8F3] border border-stone-200/80 rounded-2xl px-3.5 py-2.5 text-xs text-[#191716] resize-none"
                />
              </div>
            </div>

            {/* Extra articles */}
            {extraArticles.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-stone-100">
                {extraArticles.map((art) => (
                  <div key={art.id} className="flex items-center gap-2 bg-[#FAF6F0] p-2.5 rounded-xl">
                    <input
                      type="text"
                      value={art.nom}
                      onChange={(e) =>
                        setExtraArticles((prev) =>
                          prev.map((x) => (x.id === art.id ? { ...x, nom: e.target.value } : x))
                        )
                      }
                      placeholder="Désignation (ex: Doublure & broderie)"
                      className="flex-1 bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    />
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={art.prixUnitaire}
                      onChange={(e) =>
                        setExtraArticles((prev) =>
                          prev.map((x) =>
                            x.id === art.id ? { ...x, prixUnitaire: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-28 bg-white border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-bold tabular text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setExtraArticles((prev) => prev.filter((x) => x.id !== art.id))}
                      className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={handleAddExtraArticle}
                className="px-4 py-2 rounded-full border border-dashed border-[#D9531E]/50 text-xs font-bold text-[#C84B18] hover:bg-[#FFEDE5] transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un autre article</span>
              </button>
            </div>
          </section>

          {/* Card 3: Essayage & livraison */}
          <section className="card-fox p-6 space-y-5">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-[#F05A22] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                3
              </span>
              <h2 className="text-base font-extrabold text-[#191716] font-display">Essayage & livraison</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Essayage</label>
                <input
                  type="date"
                  value={dateEssayage}
                  onChange={(e) => setDateEssayage(e.target.value)}
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#191716]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Livraison</label>
                <input
                  type="date"
                  value={dateLivraison}
                  onChange={(e) => setDateLivraison(e.target.value)}
                  className="w-full bg-[#FBF8F3] border border-stone-200/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#191716]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-stone-500 block">Priorité</label>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setPriorite('normale')}
                    className={`flex-1 py-2.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      priorite === 'normale'
                        ? 'bg-[#191716] text-white'
                        : 'bg-[#F4EFE6] text-stone-700 hover:bg-[#EAE2D5]'
                    }`}
                  >
                    Normale
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriorite('urgente')}
                    className={`flex-1 py-2.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      priorite === 'urgente'
                        ? 'bg-[#F05A22] text-white shadow-xs'
                        : 'bg-[#F4EFE6] text-stone-700 hover:bg-[#EAE2D5]'
                    }`}
                  >
                    Urgente
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={notifierWhatsApp}
                onClick={() => setNotifierWhatsApp((v) => !v)}
                className={`w-10 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center ${
                  notifierWhatsApp ? 'bg-[#F05A22] justify-end' : 'bg-stone-300 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
              <span className="text-xs font-medium text-stone-700">
                Prévenir la cliente par WhatsApp quand la commande est prête
              </span>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Dark Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-[#191716] text-white rounded-3xl p-6 space-y-5 shadow-[0_24px_60px_-15px_rgba(25,23,22,0.45)] border border-white/10">
            <span className="text-xs font-semibold text-stone-400 block">Récapitulatif</span>

            <div className="space-y-2 text-xs border-b border-white/10 pb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-300 truncate">{modeleNom || 'Article principal'}</span>
                <span className="font-bold text-white tabular shrink-0">
                  {(Number(prixPrincipal) || 0).toLocaleString('fr-FR')} F
                </span>
              </div>
              {extraArticles.map((art) => (
                <div key={art.id} className="flex items-center justify-between gap-2">
                  <span className="text-stone-300 truncate">{art.nom || 'Article'}</span>
                  <span className="font-bold text-white tabular shrink-0">
                    {(Number(art.prixUnitaire) || 0).toLocaleString('fr-FR')} F
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-stone-400">Total</span>
              <span className="text-2xl sm:text-3xl font-extrabold text-[#F2B866] font-display tabular tracking-tight">
                {montantTotal.toLocaleString('fr-FR')} F
              </span>
            </div>

            {/* Acompte reçu */}
            <div className="space-y-2.5 pt-1">
              <span className="text-[11px] font-medium text-stone-400 block">Acompte reçu</span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { key: '25', label: '25 %' },
                  { key: '50', label: '50 %' },
                  { key: '100', label: 'Total' },
                  { key: 'custom', label: 'Autre' },
                ].map((opt) => (
                  <button
                    type="button"
                    key={opt.key}
                    onClick={() => setDepositPreset(opt.key as any)}
                    className={`py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      depositPreset === opt.key
                        ? 'bg-[#F2B866] text-[#191716]'
                        : 'bg-white/10 text-stone-300 hover:bg-white/15'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="bg-white/8 border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-xs text-stone-400 font-medium">Acompte</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={montantTotal}
                    value={acompteVerse}
                    onChange={(e) => {
                      setDepositPreset('custom');
                      setAcompteVerse(Number(e.target.value));
                    }}
                    className="w-28 bg-transparent border-0 text-right text-sm font-extrabold text-white tabular p-0 focus:!shadow-none"
                  />
                  <span className="text-xs font-bold text-stone-400">F</span>
                </div>
              </div>
            </div>

            {/* Mode de paiement */}
            <div className="space-y-2">
              <span className="text-[11px] font-medium text-stone-400 block">Mode de paiement</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: 'especes', label: 'Espèces' },
                  { key: 'wave', label: 'Wave' },
                  { key: 'orange_money', label: 'Orange M.' },
                ].map((pm) => (
                  <button
                    type="button"
                    key={pm.key}
                    onClick={() => setModePaiement(pm.key as ModePaiement)}
                    className={`py-2 px-2 rounded-full text-[11px] font-bold transition cursor-pointer truncate ${
                      modePaiement === pm.key
                        ? 'bg-white text-[#191716]'
                        : 'bg-white/10 text-stone-300 hover:bg-white/15'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reste à payer */}
            <div className="flex items-baseline justify-between pt-2 border-t border-white/10">
              <span className="text-xs text-stone-400 font-medium">Reste à payer</span>
              <span className="text-xl font-extrabold text-white font-display tabular">
                {resteAPayer.toLocaleString('fr-FR')} F
              </span>
            </div>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => handleSubmitOrder(false)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FF7A3D] to-[#F05A22] hover:brightness-105 text-white font-bold text-sm shadow-[0_10px_25px_-5px_rgba(240,90,34,0.5)] transition cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Valider la commande</span>
            </button>

            {/* Secondary actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handlePrintReceipt}
                className="py-2.5 px-3 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-semibold text-stone-200 transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer le reçu</span>
              </button>

              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl border border-white/15 hover:bg-white/10 text-xs font-semibold text-stone-200 transition flex items-center justify-center gap-1.5 text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#25D366]" />
                  <span>WhatsApp</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="py-2.5 px-3 rounded-xl border border-white/10 text-xs font-semibold text-stone-500 flex items-center justify-center gap-1.5 opacity-60"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
