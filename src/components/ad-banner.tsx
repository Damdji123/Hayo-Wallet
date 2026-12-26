import React, { useEffect } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAds } from '@/context/ads-context';
import { useLanguage } from '@/context/language-context';
import type { AdPlacement } from '@/services/backend';
import {
  getOptionalNativeAdMobModule,
  isSafeAdTargetUrl,
  resolveAdMobBannerUnitId,
} from '@/services/ad-provider';
import { AppIcon, AppIconName } from './app-icon';

const ALLOWED_ICON_NAMES: ReadonlySet<AppIconName> = new Set([
  'lock',
  'shield',
  'key',
  'eye',
  'eye-off',
  'cloud',
  'bell',
  'user',
  'users',
  'user-plus',
  'home',
  'receipt',
  'settlement',
  'banknote',
  'wallet-plus',
  'wallet',
  'cart',
  'car',
  'plane',
  'heart',
  'search',
  'globe',
  'megaphone',
]);

function resolveAdIcon(iconName?: string): AppIconName {
  if (iconName && ALLOWED_ICON_NAMES.has(iconName as AppIconName)) {
    return iconName as AppIconName;
  }
  return 'megaphone';
}

export interface AdBannerProps {
  placement: AdPlacement;
  variant?: 'banner' | 'card';
  style?: StyleProp<ViewStyle>;
}

export function AdBanner({ placement, variant = 'banner', style }: AdBannerProps) {
  const { t } = useLanguage();
  const {
    config,
    adsByPlacement,
    canShowPlacement,
    loadPlacementAd,
    recordImpression,
    recordClick,
    dismissPlacement,
  } = useAds();

  const eligible = canShowPlacement(placement);
  const creative = adsByPlacement[placement] ?? null;

  useEffect(() => {
    if (!eligible) return;
    if (!creative) {
      void loadPlacementAd(placement);
    }
  }, [eligible, creative, loadPlacementAd, placement]);

  useEffect(() => {
    if (!eligible || !creative) return;
    recordImpression(placement, creative.id);
  }, [eligible, creative, placement, recordImpression]);

  if (!eligible) {
    return null;
  }

  // Optional Google AdMob native banner bridge when built with native AdMob SDK
  const admobUnitId = resolveAdMobBannerUnitId(config, Platform.OS);
  if (admobUnitId) {
    const admobModule = getOptionalNativeAdMobModule();
    if (admobModule?.BannerAd && admobModule.BannerAdSize) {
      const NativeBannerAd = admobModule.BannerAd;
      return (
        <View style={[styles.admobWrap, style]}>
          <View style={styles.admobHeaderRow}>
            <View style={styles.sponsoredPill}>
              <Text style={styles.sponsoredPillText}>{t.ads.sponsoredBadge}</Text>
            </View>
            <Pressable
              style={styles.closeBtn}
              onPress={() => dismissPlacement(placement)}
              hitSlop={8}
              accessibilityLabel={t.ads.dismissAria}
            >
              <AppIcon name="x" size={14} color={Colors.ON_SURFACE_VARIANT} />
            </Pressable>
          </View>
          <NativeBannerAd
            unitId={admobUnitId}
            size={admobModule.BannerAdSize.ANCHORED_ADAPTIVE_BANNER || 'BANNER'}
            requestOptions={{
              requestNonPersonalizedAdsOnly: !config.personalizedAdsConsent,
            }}
          />
        </View>
      );
    }
  }

  if (!creative) {
    return null;
  }

  const accent = /^#[0-9A-Fa-f]{6}$/.test(creative.accentColor)
    ? creative.accentColor
    : Colors.PRIMARY;
  const iconName = resolveAdIcon(creative.iconName);

  const handleOpenOffer = async () => {
    recordClick(placement, creative.id);
    if (!isSafeAdTargetUrl(creative.targetUrl)) {
      return;
    }
    try {
      const canOpen = await Linking.canOpenURL(creative.targetUrl);
      if (canOpen) {
        await Linking.openURL(creative.targetUrl);
      }
    } catch {
      // Ignore external link errors gracefully
    }
  };

  return (
    <View
      style={[
        styles.container,
        variant === 'card' && styles.cardVariant,
        Shadows.sm,
        style,
      ]}
    >
      <View style={[styles.accentRail, { backgroundColor: accent }]} />

      <View style={styles.contentWrap}>
        {/* Top Metadata Row */}
        <View style={styles.topRow}>
          <View style={styles.metaLeft}>
            <View style={[styles.sponsoredPill, { backgroundColor: accent + '16' }]}>
              <AppIcon name="megaphone" size={11} color={accent} />
              <Text style={[styles.sponsoredPillText, { color: accent }]}>
                {t.ads.sponsoredBadge}
              </Text>
            </View>
            <Text style={styles.sponsorName} numberOfLines={1}>
              {creative.sponsorName}
            </Text>
          </View>

          <Pressable
            style={styles.closeBtn}
            onPress={() => dismissPlacement(placement, creative.id)}
            hitSlop={8}
            accessibilityLabel={t.ads.dismissAria}
            accessibilityRole="button"
          >
            <AppIcon name="x" size={14} color={Colors.ON_SURFACE_VARIANT} />
          </Pressable>
        </View>

        {/* Body & CTA */}
        <View style={styles.bodyRow}>
          <View style={[styles.iconBox, { backgroundColor: accent + '14' }]}>
            <AppIcon name={iconName} size={20} color={accent} />
          </View>

          <View style={styles.textCol}>
            <Text style={styles.title} numberOfLines={2}>
              {creative.title}
            </Text>
            <Text style={styles.body} numberOfLines={variant === 'card' ? 3 : 2}>
              {creative.body}
            </Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.adTagText}>{t.ads.adLabel}</Text>
          <Pressable
            style={[styles.ctaBtn, { backgroundColor: accent }]}
            onPress={() => void handleOpenOffer()}
            accessibilityLabel={t.ads.openOfferAria}
            accessibilityRole="button"
          >
            <Text style={styles.ctaText}>{creative.ctaLabel}</Text>
            <AppIcon name="external-link" size={12} color={Colors.ON_PRIMARY} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  admobWrap: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT + '50',
    padding: Spacing.sm,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  admobHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT + '45',
    overflow: 'hidden',
  },
  cardVariant: {
    borderRadius: Radius.xl,
  },
  accentRail: {
    width: 4,
  },
  contentWrap: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.xs + 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    flex: 1,
  },
  sponsoredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  sponsoredPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.PRIMARY,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sponsorName: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    flexShrink: 1,
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Typography.bodyMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    lineHeight: 19,
  },
  body: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 17,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  adTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.OUTLINE,
    letterSpacing: 0.3,
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
});
