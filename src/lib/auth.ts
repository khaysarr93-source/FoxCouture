import { supabase, isSupabaseConfigured, supabaseUrl, supabaseAnonKey } from './supabase';

export const COUNTRY_CODES = [
  { code: '+221', label: 'SN +221', flag: '🇸🇳' },
  { code: '+225', label: 'CI +225', flag: '🇨🇮' },
  { code: '+223', label: 'ML +223', flag: '🇲🇱' },
  { code: '+224', label: 'GN +224', flag: '🇬🇳' },
  { code: '+237', label: 'CM +237', flag: '🇨🇲' },
  { code: '+33', label: 'FR +33', flag: '🇫🇷' },
  { code: '+1', label: 'US +1', flag: '🇺🇸' },
];

export function normalizePhone(countryCode: string, raw: string): string {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.startsWith('00')) return '+' + cleaned.slice(2);
  const localDigits = cleaned.replace(/^0+/, '');
  return `${countryCode}${localDigits}`;
}

export function phonesMatch(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const digitsA = a.replace(/\D/g, '');
  const digitsB = b.replace(/\D/g, '');
  if (!digitsA || !digitsB) return false;
  if (digitsA === digitsB) return true;
  if (digitsA.length >= 9 && digitsB.length >= 9) {
    return digitsA.slice(-9) === digitsB.slice(-9);
  }
  return false;
}

export function hasOAuthCallbackInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const searchParams = new URLSearchParams(window.location.search);
  return (
    searchParams.has('code') ||
    window.location.hash.includes('access_token=')
  );
}

export function cleanOAuthParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const oauthQueryKeys = ['code', 'state', 'error', 'error_description', 'error_code'];
  let modified = false;

  for (const key of oauthQueryKeys) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      modified = true;
    }
  }

  const hash = url.hash || '';
  const oauthHashKeys = [
    'access_token=',
    'refresh_token=',
    'provider_token=',
    'expires_in=',
    'token_type=',
    'error=',
    'error_description=',
  ];
  const hasOAuthHash = oauthHashKeys.some((k) => hash.includes(k));

  if (modified || hasOAuthHash) {
    const cleanSearch = url.searchParams.toString();
    const cleanUrl = url.pathname + (cleanSearch ? `?${cleanSearch}` : '');
    window.history.replaceState({}, document.title, cleanUrl || '/');
  }
}

export function consumeOAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;

  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const error = searchParams.get('error') || hashParams.get('error');
  const errorDesc =
    searchParams.get('error_description') || hashParams.get('error_description');

  if (!error && !errorDesc) return null;

  cleanOAuthParamsFromUrl();

  const rawDesc = errorDesc
    ? decodeURIComponent(errorDesc.replace(/\+/g, ' '))
    : '';
  const combined = `${error || ''} ${rawDesc}`.toLowerCase();

  if (error === 'access_denied' || combined.includes('access_denied')) {
    return 'Connexion Google annulée.';
  }
  if (combined.includes('redirect') || combined.includes('url')) {
    return "URL de redirection non autorisée : ajoutez l'URL de votre site hébergé dans Supabase → Authentication → URL Configuration.";
  }

  return rawDesc || error || 'Erreur lors de la connexion Google.';
}

export async function signInWithGoogleSupabase(): Promise<{
  ok: boolean;
  needsProviderSetup?: boolean;
  message?: string;
}> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      message:
        "Variables Supabase absentes sur l'hébergement. Ajoutez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans les paramètres de votre hébergeur (Vercel / Netlify) puis redéployez.",
    };
  }

  try {
    // Pré-vérification des fournisseurs activés sur Supabase pour éviter une redirection vers une page JSON 400
    try {
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseAnonKey },
      });
      if (settingsRes.ok) {
        const settingsJson = await settingsRes.json();
        if (settingsJson?.external?.google === false) {
          return {
            ok: false,
            needsProviderSetup: true,
            message:
              "Le bouton Google n'est pas encore activé dans votre projet Supabase. Activez-le dans Authentication → Providers → Google (URL de callback : https://ttctagiehgusgoksctxv.supabase.co/auth/v1/callback), ou créez votre compte immédiatement par Téléphone / Email ci-dessous.",
          };
        }
      }
    } catch {
      // Si la pré-vérification réseau échoue, on tente signInWithOAuth normalement
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      const msg = error.message || '';
      if (msg.toLowerCase().includes('not enabled') || msg.toLowerCase().includes('unsupported provider')) {
        return {
          ok: false,
          needsProviderSetup: true,
          message:
            'Activez le fournisseur Google dans votre tableau de bord Supabase (Authentication → Providers → Google).',
        };
      }
      return { ok: false, message: msg };
    }

    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Erreur lors de la connexion Google.',
    };
  }
}

export async function sendPhoneOtpSupabase(phone: string): Promise<{
  ok: boolean;
  needsSmsSetup?: boolean;
  message: string;
}> {
  if (!isSupabaseConfigured) {
    return {
      ok: false,
      needsSmsSetup: true,
      message:
        'Supabase non configuré. Utilisez « Téléphone + Mot de passe » pour vous connecter immédiatement.',
    };
  }

  try {
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (
        msg.includes('sms') ||
        msg.includes('twilio') ||
        msg.includes('not enabled') ||
        msg.includes('provider') ||
        msg.includes('phone')
      ) {
        return {
          ok: false,
          needsSmsSetup: true,
          message:
            "L'envoi de SMS OTP nécessite un fournisseur SMS dans Supabase. Utilisez « Téléphone + Mot de passe » ci-dessous pour créer votre compte immédiatement.",
        };
      }
      return { ok: false, message: error.message };
    }
    return { ok: true, message: `Code SMS envoyé au ${phone}.` };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || "Impossible d'envoyer le SMS.",
    };
  }
}

export async function verifyPhoneOtpSupabase(
  phone: string,
  token: string
): Promise<{
  ok: boolean;
  user?: any;
  message?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Supabase non configuré.' };
  }

  try {
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token: token.trim(),
      type: 'sms',
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return { ok: true, user: data.user };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Code OTP invalide ou expiré.',
    };
  }
}

export async function signUpSupabaseBestEffort(params: {
  email?: string;
  phone?: string;
  password: string;
  fullName: string;
  atelierName: string;
}): Promise<void> {
  if (!isSupabaseConfigured || !params.email) return;
  try {
    await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: {
          full_name: params.fullName,
          atelier_name: params.atelierName,
          phone: params.phone || undefined,
        },
      },
    });
  } catch {
    // Non-blocking best-effort cloud registration
  }
}

export async function signInWithEmailSupabase(
  email: string,
  password: string
): Promise<{
  ok: boolean;
  user?: any;
  message?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, message: 'Supabase non configuré.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return { ok: true, user: data.user };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Erreur lors de la connexion email.',
    };
  }
}
