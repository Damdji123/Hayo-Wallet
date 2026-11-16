import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth, useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { signOut } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();

  const [biometricsEnabled, setBiometricsEnabled] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
      setToastMsg(null);
    }, 3200);
  };

  const toggleBiometrics = (val: boolean) => {
    setBiometricsEnabled(val);
    showToast(
      val
        ? t.profile.toastBiometricsEnabled
        : t.profile.toastBiometricsDisabled
    );
  };

  const handleEditPhoto = () => {
    showToast(t.profile.toastPhotoUpdated);
  };

  const handleSignOut = async () => {
    const check = RateLimiter.check('signout_session');
    if (!check.allowed) {
      showToast(t.profile.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('signout_session', true);

    try {
      setLoggingOut(true);
      await signOut?.();
      showToast(t.profile.toastLoggedOut);
      setTimeout(() => {
        router.replace('/(auth)/sign-in' as any);
      }, 500);
    } catch {
      router.replace('/(auth)/sign-in' as any);
    } finally {
      setLoggingOut(false);
    }
  };

  const userName =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    'John Doe';
  const userHandle = user?.username || 'johndoe';
  const userEmail =
    user?.primaryEmailAddress?.emailAddress || 'john.doe@email.com';
  const avatarInitials =
    (user?.firstName?.charAt(0) || 'J') + (user?.lastName?.charAt(0) || 'D');

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top App Bar ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>SharedWallet</Text>
        </View>

        <View style={styles.headerRight}>
          {/* Language Toggle */}
          <View style={styles.langToggle}>
            <Pressable
              style={[styles.langTab, lang === 'en' && styles.langTabActive]}
              onPress={() => setLang('en')}
              accessibilityLabel="Switch to English"
            >
              <Text style={[styles.langTabText, lang === 'en' && styles.langTabTextActive]}>EN</Text>
            </Pressable>
            <Pressable
              style={[styles.langTab, lang === 'fr' && styles.langTabActive]}
              onPress={() => setLang('fr')}
              accessibilityLabel="Passer au Français"
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>

          {/* Notifications Bell */}
          <Pressable
            style={styles.notifBtn}
            onPress={() => router.push('/(main)/approvals' as any)}
            accessibilityLabel="Notifications"
          >
            <Text style={{ fontSize: 18 }}>🔔</Text>
            <View style={styles.notifBadge} />
          </Pressable>

          {/* User Profile Avatar */}
          <View style={styles.profileAvatarSmall}>
            <Text style={styles.profileAvatarSmallText}>{avatarInitials.charAt(0)}</Text>
          </View>
        </View>
      </View>

      {/* ── Toast Notification Banner ── */}
      {toastVisible && (
        <View style={[styles.toastBanner, Shadows.lg]}>
          <Text style={styles.toastIcon}>✓</Text>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile Header Hero Card ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          {/* Ambient Glow Bubbles */}
          <View style={styles.ambientGlowTopRight} />
          <View style={styles.ambientGlowBottomLeft} />

          {/* Avatar with Camera Badge */}
          <View style={styles.avatarWrap}>
            <View style={styles.avatarCircle}>
              {user?.imageUrl ? (
                <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitials}>{avatarInitials}</Text>
                </View>
              )}
            </View>

            <Pressable
              style={[styles.cameraBadge, Shadows.md]}
              onPress={handleEditPhoto}
              accessibilityLabel="Edit profile picture"
            >
              <Text style={styles.cameraIcon}>📷</Text>
            </Pressable>
          </View>

          {/* Identity & Verification */}
          <View style={styles.identityRow}>
            <Text style={styles.heroName}>{userName}</Text>
            <View style={styles.verifiedBadge}>
              <Text style={styles.verifiedIcon}>✓</Text>
            </View>
          </View>

          {/* Handle & Email */}
          <Text style={styles.heroHandle}>
            @{userHandle} • {userEmail}
          </Text>

          {/* Group Role Pill */}
          <View style={styles.rolePill}>
            <Text style={{ fontSize: 12 }}>👥</Text>
            <Text style={styles.rolePillText}>{t.profile.activeInGroups}</Text>
          </View>

          {/* Quick Stat Chips */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>3</Text>
              <Text style={styles.statLabel}>{t.profile.statGroups}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: Colors.SECONDARY }]}>100%</Text>
              <Text style={styles.statLabel}>{t.profile.statSettledRate}</Text>
            </View>

            <Pressable
              style={styles.statBox}
              onPress={openCurrencySelector}
              accessibilityLabel="Change default currency"
            >
              <Text style={[styles.statNum, { color: Colors.PRIMARY }]}>
                {currency.code}
              </Text>
              <Text style={styles.statLabel}>{t.profile.statDefaultDevise}</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Section 1: Account & Personal Info ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t.profile.sectionAccount}</Text>
            <Text style={styles.sectionSub}>{t.profile.sectionAccountSub}</Text>
          </View>

          <View style={[styles.menuCard, Shadows.sm]}>
            {/* Personal Info */}
            <Pressable
              style={styles.menuItem}
              onPress={() => router.push('/(auth)/complete-profile' as any)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Text style={{ fontSize: 16 }}>🪪</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.personalInfo}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.personalInfoSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Language Selector */}
            <Pressable
              style={styles.menuItem}
              onPress={() => setLang(lang === 'en' ? 'fr' : 'en')}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>🌐</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <View style={styles.langItemTitleRow}>
                    <Text style={styles.menuItemTitle}>{t.profile.language}</Text>
                    <View style={styles.langPill}>
                      <Text style={styles.langPillText}>
                        {lang === 'en' ? 'EN' : 'FR'}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.menuItemDesc}>{t.profile.languageSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Default Currency */}
            <Pressable
              style={styles.menuItem}
              onPress={openCurrencySelector}
              accessibilityLabel="Select base currency"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SECONDARY_FIXED }]}>
                  <Text style={{ fontSize: 16 }}>💰</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.defaultCurrency}</Text>
                  <Text style={styles.menuItemDesc}>
                    {t.profile.defaultCurrencySub
                      .replace('{code}', currency.code)
                      .replace('{name}', currency.name)}
                  </Text>
                </View>
              </View>
              <View style={styles.currencyBadgeRight}>
                <Text style={styles.currencyBadgeText}>{currency.code}</Text>
                <Text style={styles.chevron}>▾</Text>
              </View>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Personal Finance Mode */}
            <Pressable
              style={styles.menuItem}
              onPress={() => router.push('/(main)/personal-wallet' as any)}
              accessibilityLabel="Open personal finance wallet"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Text style={{ fontSize: 16 }}>💼</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.personalWallet}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.personalWalletSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Recurring Bills & Subscriptions */}
            <Pressable
              style={styles.menuItem}
              onPress={() => router.push('/(main)/recurring-expenses' as any)}
              accessibilityLabel="Open recurring bills and subscriptions"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.TERTIARY_FIXED }]}>
                  <Text style={{ fontSize: 16 }}>🔁</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.recurringBills}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.recurringBillsSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Section 2: Shared Ledgers & Security ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t.profile.sectionSecurity}</Text>
            <Text style={styles.sectionSub}>{t.profile.sectionSecuritySub}</Text>
          </View>

          <View style={[styles.menuCard, Shadows.sm]}>
            {/* Biometrics Toggle */}
            <View style={styles.menuItem}>
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>👆</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.biometrics}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.biometricsSub}</Text>
                </View>
              </View>
              <Switch
                value={biometricsEnabled}
                onValueChange={toggleBiometrics}
                trackColor={{ false: Colors.SURFACE_CONTAINER_HIGH, true: Colors.SECONDARY }}
                thumbColor={Colors.ON_PRIMARY}
              />
            </View>

            <View style={styles.menuDivider} />

            {/* Approval Preferences */}
            <Pressable
              style={styles.menuItem}
              onPress={() => router.push('/(main)/approvals' as any)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Text style={{ fontSize: 16 }}>✅</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.approvals}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.approvalsSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Offline Mode & Ledger Sync */}
            <View style={styles.menuItem}>
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SECONDARY_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>🔄</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <View style={styles.langItemTitleRow}>
                    <Text style={styles.menuItemTitle}>{t.profile.offlineMode}</Text>
                    <View style={styles.idempotentBadge}>
                      <Text style={styles.idempotentBadgeText}>Idempotent</Text>
                    </View>
                  </View>
                  <Text style={styles.menuItemDesc}>{t.profile.offlineModeSub}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 16, color: Colors.SECONDARY }}>✓</Text>
            </View>
          </View>
        </View>

        {/* ── Section 3: Support & Legal ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t.profile.sectionSupport}</Text>
            <Text style={styles.sectionSub}>{t.profile.sectionSupportSub}</Text>
          </View>

          <View style={[styles.menuCard, Shadows.sm]}>
            {/* Help & Support */}
            <Pressable
              style={styles.menuItem}
              onPress={() => showToast(t.profile.helpSupport + ' FAQ')}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>❓</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.helpSupport}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.helpSupportSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Privacy & Ledger Data */}
            <Pressable
              style={styles.menuItem}
              onPress={() => showToast(t.profile.privacyData + ' • Section 20')}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>🛡️</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.privacyData}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.privacyDataSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* About App */}
            <Pressable
              style={styles.menuItem}
              onPress={() => showToast(t.profile.aboutApp)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Text style={{ fontSize: 16 }}>ℹ️</Text>
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.aboutApp}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.aboutAppSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Danger Zone / Sign Out ── */}
        <View style={styles.dangerSection}>
          <Pressable
            style={styles.logoutBtn}
            onPress={handleSignOut}
            disabled={loggingOut}
            accessibilityLabel={t.profile.logout}
          >
            {loggingOut ? (
              <ActivityIndicator color={Colors.ON_ERROR_CONTAINER} size="small" />
            ) : (
              <>
                <Text style={{ fontSize: 16 }}>🚪</Text>
                <Text style={styles.logoutBtnText}>{t.profile.logout}</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.footerNote}>{t.profile.footer}</Text>
        </View>
      </ScrollView>

      {/* ── 5-Tab Bottom Navigation Bar ── */}
      <View style={[styles.bottomBar, Shadows.lg, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {/* Tab 1: Home */}
        <Pressable
          style={styles.tabBtn}
          onPress={() => router.push('/(main)/dashboard' as any)}
        >
          <Text style={{ fontSize: 20 }}>👛</Text>
          <Text style={styles.tabLabel}>{t.dashboard.tabHome}</Text>
        </Pressable>

        {/* Tab 2: Groups */}
        <Pressable
          style={styles.tabBtn}
          onPress={() => router.push('/(main)/groups' as any)}
        >
          <Text style={{ fontSize: 20 }}>👥</Text>
          <Text style={styles.tabLabel}>{t.dashboard.tabGroups}</Text>
        </Pressable>

        {/* Tab 3: FAB (+) */}
        <View style={styles.fabWrap}>
          <Pressable
            style={[styles.fabBtn, Shadows.md]}
            accessibilityLabel="Add expense or record"
            onPress={() => router.push('/(main)/add-expense' as any)}
          >
            <Text style={styles.fabIcon}>+</Text>
          </Pressable>
        </View>

        {/* Tab 4: Activity */}
        <Pressable
          style={styles.tabBtn}
          onPress={() => router.push('/(main)/activity' as any)}
        >
          <Text style={{ fontSize: 20 }}>🔄</Text>
          <Text style={styles.tabLabel}>{t.dashboard.tabActivity}</Text>
        </Pressable>

        {/* Tab 5: Profile (Active) */}
        <Pressable style={styles.tabBtn}>
          <Text style={{ fontSize: 20 }}>👤</Text>
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>
            {t.dashboard.tabProfile}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.margin,
    backgroundColor: Colors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLogo: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
  },
  brandTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  langToggle: {
    flexDirection: 'row',
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  langTabActive: {
    backgroundColor: Colors.PRIMARY,
  },
  langTabText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  langTabTextActive: {
    color: Colors.ON_PRIMARY,
  },
  notifBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.ERROR,
  },
  profileAvatarSmall: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.PRIMARY,
  },
  profileAvatarSmallText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  toastBanner: {
    position: 'absolute',
    top: 68,
    left: Spacing.margin,
    right: Spacing.margin,
    zIndex: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderLeftWidth: 4,
    borderLeftColor: Colors.SECONDARY,
  },
  toastIcon: {
    fontSize: 16,
    color: Colors.SECONDARY,
    fontWeight: '700',
  },
  toastText: {
    flex: 1,
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
    fontWeight: '500',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 16,
    paddingBottom: 90,
    gap: 16,
  },
  heroCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: 20,
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  ambientGlowTopRight: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    opacity: 0.35,
  },
  ambientGlowBottomLeft: {
    position: 'absolute',
    bottom: -30,
    left: -30,
    width: 120,
    height: 120,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_FIXED,
    opacity: 0.25,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 10,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: Radius.full,
    padding: 3,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.full,
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraIcon: {
    fontSize: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroName: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: Typography.headlineLg.fontWeight,
    color: Colors.ON_SURFACE,
  },
  verifiedBadge: {
    width: 18,
    height: 18,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedIcon: {
    fontSize: 11,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  heroHandle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    marginTop: 8,
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  statsGrid: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  statNum: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  statLabel: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  sectionWrap: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.ON_SURFACE_VARIANT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionSub: {
    fontSize: 11,
    color: Colors.OUTLINE,
  },
  menuCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemInfo: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  menuItemDesc: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 1,
  },
  chevron: {
    fontSize: 18,
    color: Colors.OUTLINE,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    marginHorizontal: 14,
  },
  langItemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
  },
  langPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  currencyBadgeRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  currencyBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  idempotentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  idempotentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_SECONDARY_CONTAINER,
  },
  dangerSection: {
    gap: 10,
    marginTop: 4,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: Radius.xl,
    backgroundColor: Colors.ERROR_CONTAINER,
  },
  logoutBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    color: Colors.OUTLINE,
    paddingVertical: 4,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  tabLabel: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  tabLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  fabWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabBtn: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
  },
  fabIcon: {
    fontSize: 24,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
    lineHeight: 26,
  },
});
