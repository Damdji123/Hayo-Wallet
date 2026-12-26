import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { useAuth } from '@clerk/expo';
import {
  AdConfigResponse,
  AdPlacement,
  ServedAdCreative,
  adsApi,
} from '@/services/backend';
import {
  DEFAULT_AD_CONFIG,
  getOfflineFallbackAd,
  localizeAdCreative,
  shouldShowAdForPlacement,
} from '@/services/ad-provider';
import { isOfflineNetworkError, offlineCache } from '@/services/offline-queue';
import { useLanguage } from './language-context';

interface AdsContextValue {
  config: AdConfigResponse;
  loadingConfig: boolean;
  adsByPlacement: Partial<Record<AdPlacement, ServedAdCreative | null>>;
  dismissedPlacements: Record<string, boolean>;
  canShowPlacement: (placement: AdPlacement) => boolean;
  loadPlacementAd: (placement: AdPlacement) => Promise<ServedAdCreative | null>;
  recordImpression: (placement: AdPlacement, campaignId: string) => void;
  recordClick: (placement: AdPlacement, campaignId: string) => void;
  dismissPlacement: (placement: AdPlacement, campaignId?: string) => void;
  updatePersonalizedConsent: (enabled: boolean) => Promise<boolean>;
  refreshConfig: () => Promise<void>;
}

const AdsContext = createContext<AdsContextValue>({
  config: DEFAULT_AD_CONFIG,
  loadingConfig: false,
  adsByPlacement: {},
  dismissedPlacements: {},
  canShowPlacement: () => false,
  loadPlacementAd: async () => null,
  recordImpression: () => {},
  recordClick: () => {},
  dismissPlacement: () => {},
  updatePersonalizedConsent: async () => false,
  refreshConfig: async () => {},
});

export function AdsProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { lang } = useLanguage();

  const [config, setConfig] = useState<AdConfigResponse>(DEFAULT_AD_CONFIG);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [adsByPlacement, setAdsByPlacement] = useState<
    Partial<Record<AdPlacement, ServedAdCreative | null>>
  >({});
  const [dismissedPlacements, setDismissedPlacements] = useState<
    Record<string, boolean>
  >({});
  const [impressionsThisSession, setImpressionsThisSession] = useState(0);

  const recordedImpressionsRef = useRef<Set<string>>(new Set());
  const inflightPlacementsRef = useRef<Set<AdPlacement>>(new Set());

  const refreshConfig = useCallback(async () => {
    if (!isLoaded || !isSignedIn || !userId) return;
    setLoadingConfig(true);
    try {
      const liveConfig = await adsApi.getConfig();
      setConfig(liveConfig);
      await offlineCache.writeCache(userId, 'ads_config', liveConfig);
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        const cached = await offlineCache.readCache<AdConfigResponse>(
          userId,
          'ads_config',
        );
        if (cached) {
          setConfig(cached);
        }
      }
    } finally {
      setLoadingConfig(false);
    }
  }, [isLoaded, isSignedIn, userId]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !userId) {
      setConfig(DEFAULT_AD_CONFIG);
      setAdsByPlacement({});
      setDismissedPlacements({});
      setImpressionsThisSession(0);
      recordedImpressionsRef.current.clear();
      return;
    }
    void refreshConfig();
  }, [isLoaded, isSignedIn, userId, refreshConfig]);

  const canShowPlacement = useCallback(
    (placement: AdPlacement) => {
      if (!isSignedIn) return false;
      return shouldShowAdForPlacement(
        config,
        { dismissedPlacements, impressionsThisSession },
        placement,
      );
    },
    [config, dismissedPlacements, impressionsThisSession, isSignedIn],
  );

  const loadPlacementAd = useCallback(
    async (placement: AdPlacement): Promise<ServedAdCreative | null> => {
      if (!isSignedIn || !userId) return null;
      if (!canShowPlacement(placement)) return null;
      if (inflightPlacementsRef.current.has(placement)) {
        return adsByPlacement[placement] ?? null;
      }

      inflightPlacementsRef.current.add(placement);
      const apiLang = lang === 'fr' ? 'FR' : 'EN';
      const cacheKey = `ads_creative_${placement}`;

      try {
        const res = await adsApi.serve(placement, apiLang);
        if (!res.eligible || !res.ad) {
          setAdsByPlacement((prev) => ({ ...prev, [placement]: null }));
          return null;
        }
        const localized = localizeAdCreative(res.ad, lang);
        setAdsByPlacement((prev) => ({ ...prev, [placement]: localized }));
        await offlineCache.writeCache(userId, cacheKey, localized);
        return localized;
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          const cached = await offlineCache.readCache<ServedAdCreative>(
            userId,
            cacheKey,
          );
          const resolved = cached
            ? localizeAdCreative(cached, lang)
            : getOfflineFallbackAd(placement, lang);
          setAdsByPlacement((prev) => ({ ...prev, [placement]: resolved }));
          return resolved;
        }
        const fallback = getOfflineFallbackAd(placement, lang);
        setAdsByPlacement((prev) => ({ ...prev, [placement]: fallback }));
        return fallback;
      } finally {
        inflightPlacementsRef.current.delete(placement);
      }
    },
    [adsByPlacement, canShowPlacement, isSignedIn, lang, userId],
  );

  const recordImpression = useCallback(
    (placement: AdPlacement, campaignId: string) => {
      if (!isSignedIn || !campaignId) return;
      const dedupeKey = `${placement}:${campaignId}`;
      if (recordedImpressionsRef.current.has(dedupeKey)) return;
      recordedImpressionsRef.current.add(dedupeKey);
      setImpressionsThisSession((prev) => prev + 1);

      void adsApi
        .recordEvent({
          campaignId,
          placement,
          eventType: 'IMPRESSION',
          platform: Platform.OS,
          language: lang === 'fr' ? 'FR' : 'EN',
        })
        .catch(() => {
          // Non-blocking analytics
        });
    },
    [isSignedIn, lang],
  );

  const recordClick = useCallback(
    (placement: AdPlacement, campaignId: string) => {
      if (!isSignedIn || !campaignId) return;
      void adsApi
        .recordEvent({
          campaignId,
          placement,
          eventType: 'CLICK',
          platform: Platform.OS,
          language: lang === 'fr' ? 'FR' : 'EN',
        })
        .catch(() => {
          // Non-blocking analytics
        });
    },
    [isSignedIn, lang],
  );

  const dismissPlacement = useCallback(
    (placement: AdPlacement, campaignId?: string) => {
      setDismissedPlacements((prev) => ({ ...prev, [placement]: true }));
      if (isSignedIn && campaignId) {
        void adsApi
          .recordEvent({
            campaignId,
            placement,
            eventType: 'DISMISS',
            platform: Platform.OS,
            language: lang === 'fr' ? 'FR' : 'EN',
          })
          .catch(() => {
            // Non-blocking analytics
          });
      }
    },
    [isSignedIn, lang],
  );

  const updatePersonalizedConsent = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      const previous = config.personalizedAdsConsent;
      setConfig((prev) => ({ ...prev, personalizedAdsConsent: enabled }));
      try {
        const updated = await adsApi.updatePreferences(enabled);
        setConfig((prev) => ({
          ...prev,
          subscriptionTier: updated.subscriptionTier,
          personalizedAdsConsent: updated.personalizedAdsConsent,
        }));
        if (userId) {
          await offlineCache.writeCache(userId, 'ads_config', {
            ...config,
            subscriptionTier: updated.subscriptionTier,
            personalizedAdsConsent: updated.personalizedAdsConsent,
          });
        }
        return true;
      } catch {
        setConfig((prev) => ({ ...prev, personalizedAdsConsent: previous }));
        return false;
      }
    },
    [config, userId],
  );

  const localizedAdsMap = useMemo(() => {
    const out: Partial<Record<AdPlacement, ServedAdCreative | null>> = {};
    for (const key of Object.keys(adsByPlacement) as AdPlacement[]) {
      const item = adsByPlacement[key];
      out[key] = item ? localizeAdCreative(item, lang) : item;
    }
    return out;
  }, [adsByPlacement, lang]);

  const value = useMemo<AdsContextValue>(
    () => ({
      config,
      loadingConfig,
      adsByPlacement: localizedAdsMap,
      dismissedPlacements,
      canShowPlacement,
      loadPlacementAd,
      recordImpression,
      recordClick,
      dismissPlacement,
      updatePersonalizedConsent,
      refreshConfig,
    }),
    [
      config,
      loadingConfig,
      localizedAdsMap,
      dismissedPlacements,
      canShowPlacement,
      loadPlacementAd,
      recordImpression,
      recordClick,
      dismissPlacement,
      updatePersonalizedConsent,
      refreshConfig,
    ],
  );

  return <AdsContext.Provider value={value}>{children}</AdsContext.Provider>;
}

export function useAds() {
  return useContext(AdsContext);
}
