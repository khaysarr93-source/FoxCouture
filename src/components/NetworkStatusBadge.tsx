import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { useStore } from '../store';

export const NetworkStatusBadge: React.FC = () => {
  const { syncState, lastSyncAt, lastSyncError, syncNowToSupabase } = useStore();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [manualSpin, setManualSpin] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (isSupabaseConfigured) {
        syncNowToSupabase();
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNowToSupabase]);

  const handleSyncClick = async () => {
    if (!isSupabaseConfigured) return;
    setManualSpin(true);
    await syncNowToSupabase();
    setTimeout(() => setManualSpin(false), 500);
  };

  if (!isOnline) {
    return (
      <div
        title="Pas de connexion internet. Vos modifications restent enregistrées en local."
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300"
      >
        <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
        <span className="hidden sm:inline">Hors-Ligne</span>
      </div>
    );
  }

  const isSyncing = manualSpin || syncState === 'syncing';
  const isNeedsSql = isSupabaseConfigured && syncState === 'needs_sql';
  const isError = isSupabaseConfigured && syncState === 'error';

  const pillClasses = !isSupabaseConfigured
    ? 'bg-stone-100 dark:bg-white/10 border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-white/15'
    : isNeedsSql
      ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/30 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20'
      : isError
        ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20'
        : 'bg-emerald-50/85 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-500/20';

  const titleText = !isSupabaseConfigured
    ? 'Mode Local / Démo'
    : isNeedsSql
      ? 'Tables SQL fox_* manquantes : allez dans Paramètres → Données & Backups pour copier et exécuter le script SQL.'
      : isError
        ? `Erreur de synchronisation : ${lastSyncError || 'inconnue'}`
        : `Supabase Synchronisé${lastSyncAt ? ` (${lastSyncAt})` : ''}. Cliquez pour forcer une synchronisation.`;

  const labelText = isSyncing
    ? 'Sync...'
    : !isSupabaseConfigured
      ? 'Mode Local'
      : isNeedsSql
        ? 'SQL à initialiser'
        : isError
          ? 'Erreur Sync'
          : 'Supabase Synchronisé';

  return (
    <button
      type="button"
      onClick={handleSyncClick}
      title={titleText}
      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition cursor-pointer ${pillClasses}`}
    >
      {isSyncing ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-600" />
      ) : !isSupabaseConfigured ? (
        <Wifi className="h-3.5 w-3.5 text-stone-500" />
      ) : isNeedsSql ? (
        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
      ) : isError ? (
        <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
      ) : (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
      )}
      <span className="hidden sm:inline">{labelText}</span>
    </button>
  );
};

export default NetworkStatusBadge;
