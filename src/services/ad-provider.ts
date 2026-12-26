import type {
  AdConfigResponse,
  AdPlacement,
  ServedAdCreative,
} from './backend';

export interface AdSessionState {
  dismissedPlacements: Record<string, boolean>;
  impressionsThisSession: number;
}

export const DEFAULT_AD_CONFIG: AdConfigResponse = {
  adsEnabled: true,
  subscriptionTier: 'FREE',
  personalizedAdsConsent: false,
  provider: 'SELF_HOSTED',
  frequencyCapPerSession: 6,
  cooldownSeconds: 60,
  allowedPlacements: [
    'DASHBOARD_BANNER',
    'GROUPS_BANNER',
    'ACTIVITY_FEED',
    'REPORTS_BANNER',
    'TRENDS_BANNER',
  ],
  admobUnitIds: {
    androidBannerId: null,
    iosBannerId: null,
  },
};

export function isSafeAdTargetUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || /[\u0000-\u001F\s]/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function shouldShowAdForPlacement(
  config: AdConfigResponse | null,
  session: AdSessionState,
  placement: AdPlacement,
): boolean {
  if (!config || !config.adsEnabled) return false;
  if (config.subscriptionTier === 'PREMIUM') return false;
  if (session.dismissedPlacements[placement]) return false;
  if (!config.allowedPlacements.includes(placement)) return false;
  if (session.impressionsThisSession >= config.frequencyCapPerSession) {
    return false;
  }
  return true;
}

export function resolveAdMobBannerUnitId(
  config: AdConfigResponse | null,
  platform: string,
): string | null {
  if (!config || config.provider !== 'ADMOB') {
    return null;
  }
  if (platform === 'android') {
    return (
      process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID?.trim() ||
      config.admobUnitIds.androidBannerId ||
      null
    );
  }
  if (platform === 'ios') {
    return (
      process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID?.trim() ||
      config.admobUnitIds.iosBannerId ||
      null
    );
  }
  return null;
}

export function localizeAdCreative(
  ad: ServedAdCreative,
  lang: 'en' | 'fr',
): ServedAdCreative {
  return {
    ...ad,
    title: lang === 'fr' ? ad.titleFr || ad.title : ad.titleEn || ad.title,
    body: lang === 'fr' ? ad.bodyFr || ad.body : ad.bodyEn || ad.body,
    ctaLabel:
      lang === 'fr' ? ad.ctaLabelFr || ad.ctaLabel : ad.ctaLabelEn || ad.ctaLabel,
  };
}

export function getOfflineFallbackAd(
  placement: AdPlacement,
  lang: 'en' | 'fr',
): ServedAdCreative {
  const baseByPlacement: Record<
    AdPlacement,
    Omit<ServedAdCreative, 'title' | 'body' | 'ctaLabel'>
  > = {
    DASHBOARD_BANNER: {
      id: 'fallback_DASHBOARD_BANNER',
      slug: 'fallback-dashboard-savings',
      provider: 'SELF_HOSTED',
      placement: 'DASHBOARD_BANNER',
      format: 'BANNER',
      sponsorName: 'Hayo Partner Network',
      titleEn: 'Grow your group emergency fund faster',
      titleFr: 'Faites fructifier votre fonds d’urgence commun',
      bodyEn: 'Compare zero-fee savings options designed for families and roommates.',
      bodyFr: 'Comparez des solutions d’épargne sans frais pour familles et colocataires.',
      ctaLabelEn: 'Explore',
      ctaLabelFr: 'Découvrir',
      targetUrl: 'https://hayowallet.app/partners/savings',
      accentColor: '#5B4DFF',
      iconName: 'wallet-plus',
      isFallback: true,
    },
    GROUPS_BANNER: {
      id: 'fallback_GROUPS_BANNER',
      slug: 'fallback-groups-housing',
      provider: 'SELF_HOSTED',
      placement: 'GROUPS_BANNER',
      format: 'BANNER',
      sponsorName: 'Hayo Home & Living',
      titleEn: 'Smart utility & rent protection for groups',
      titleFr: 'Protection loyer et factures pour groupes',
      bodyEn: 'Bundle home insurance and split shared utility coverage seamlessly.',
      bodyFr: 'Regroupez votre assurance habitation et partagez vos frais simplement.',
      ctaLabelEn: 'Learn More',
      ctaLabelFr: 'En savoir plus',
      targetUrl: 'https://hayowallet.app/partners/housing',
      accentColor: '#006E2D',
      iconName: 'home',
      isFallback: true,
    },
    ACTIVITY_FEED: {
      id: 'fallback_ACTIVITY_FEED',
      slug: 'fallback-activity-fx',
      provider: 'SELF_HOSTED',
      placement: 'ACTIVITY_FEED',
      format: 'NATIVE_CARD',
      sponsorName: 'Global Multi-Currency Partner',
      titleEn: 'Travel together without hidden FX markups',
      titleFr: 'Voyagez en groupe sans frais de change cachés',
      bodyEn: 'Pay in UGX, XOF, EUR, or USD abroad with transparent real-time rates.',
      bodyFr: 'Payez en UGX, XOF, EUR ou USD à l’étranger avec des taux transparents.',
      ctaLabelEn: 'View Offer',
      ctaLabelFr: 'Voir l’offre',
      targetUrl: 'https://hayowallet.app/partners/travel-fx',
      accentColor: '#6366F1',
      iconName: 'globe',
      isFallback: true,
    },
    REPORTS_BANNER: {
      id: 'fallback_REPORTS_BANNER',
      slug: 'fallback-reports-premium',
      provider: 'SELF_HOSTED',
      placement: 'REPORTS_BANNER',
      format: 'BANNER',
      sponsorName: 'Hayo Premium',
      titleEn: 'Upgrade to Ad-Free Reports & Analytics',
      titleFr: 'Passez aux Rapports & Analyses sans publicité',
      bodyEn: 'Remove ads across your workspace and unlock scheduled PDF digests.',
      bodyFr: 'Supprimez les publicités et débloquez les synthèses PDF automatiques.',
      ctaLabelEn: 'See Plans',
      ctaLabelFr: 'Voir les offres',
      targetUrl: 'https://hayowallet.app/premium',
      accentColor: '#7C3AED',
      iconName: 'shield',
      isFallback: true,
    },
    TRENDS_BANNER: {
      id: 'fallback_TRENDS_BANNER',
      slug: 'fallback-trends-guide',
      provider: 'SELF_HOSTED',
      placement: 'TRENDS_BANNER',
      format: 'BANNER',
      sponsorName: 'FinLiteracy Africa',
      titleEn: 'Master monthly cash-flow forecasting',
      titleFr: 'Maîtrisez vos prévisions de trésorerie mensuelles',
      bodyEn: 'Free 5-minute budgeting playbook for shared households and teams.',
      bodyFr: 'Guide gratuit de 5 minutes pour optimiser les budgets partagés.',
      ctaLabelEn: 'Read Free',
      ctaLabelFr: 'Lire',
      targetUrl: 'https://hayowallet.app/partners/budget-guide',
      accentColor: '#0EA5E9',
      iconName: 'banknote',
      isFallback: true,
    },
  };

  return localizeAdCreative(
    {
      ...baseByPlacement[placement],
      title: baseByPlacement[placement].titleEn,
      body: baseByPlacement[placement].bodyEn,
      ctaLabel: baseByPlacement[placement].ctaLabelEn,
    },
    lang,
  );
}

/**
 * Optional runtime bridge for `react-native-google-mobile-ads`.
 * Returns null in Expo Go or Web so the app never crashes when the native
 * AdMob binary is not linked, and seamlessly renders sponsored banners instead.
 */
export function getOptionalNativeAdMobModule(): {
  BannerAd?: any;
  BannerAdSize?: Record<string, string>;
} | null {
  try {
    const req = (globalThis as unknown as { require?: (name: string) => any }).require;
    if (typeof req !== 'function') return null;
    const modName = 'react-native-google-mobile-ads';
    const mod = req(modName);
    if (mod && mod.BannerAd && mod.BannerAdSize) {
      return mod;
    }
    return null;
  } catch {
    return null;
  }
}
