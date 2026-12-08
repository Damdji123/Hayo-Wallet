import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth, useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError, resolveMediaUrl } from '@/services/api';
import { dashboardApi, DashboardResponse, uploadsApi, usersApi } from '@/services/backend';
import { getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { signOut } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const loadProfileData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await dashboardApi.getDashboard();
      setDashboard(data);
    } catch {
      // Keep cached/fallback profile UI if backend is offline
    } finally {
      if (isRefresh) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProfileData(false);
    }, [loadProfileData]),
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
      setToastMsg(null);
    }, 3200);
  };

  const handleEditPhoto = async () => {
    if (uploadingPhoto) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(
          lang === 'fr'
            ? 'Permission requise pour la galerie.'
            : 'Permission required to access photos.',
        );
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (res.canceled || !res.assets || res.assets.length === 0) {
        return;
      }

      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        showToast(t.completeProfile.toastImageError);
        return;
      }

      setUploadingPhoto(true);
      const uploaded = await uploadsApi.uploadAvatar({
        uri: asset.uri,
        name: asset.fileName || undefined,
        mimeType: asset.mimeType || undefined,
      });

      await usersApi.updateMe({ avatarUrl: uploaded.url });
      await loadProfileData(false);
      showToast(t.profile.toastPhotoUpdated);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Échec du téléchargement de la photo.'
            : 'Could not upload profile photo.',
      );
    } finally {
      setUploadingPhoto(false);
    }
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

  const backendUser = dashboard?.user;
  const userName =
    [backendUser?.firstName, backendUser?.lastName].filter(Boolean).join(' ') ||
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    'User';
  const userHandle =
    user?.username ||
    (backendUser?.email ? backendUser.email.split('@')[0] : '') ||
    'member';
  const userEmail =
    backendUser?.email ||
    user?.primaryEmailAddress?.emailAddress ||
    '';
  const userPhone = backendUser?.phone;
  const avatarInitials = getInitials(
    backendUser?.firstName || user?.firstName,
    backendUser?.lastName || user?.lastName,
    'SW',
  );
  const avatarUrl = resolveMediaUrl(backendUser?.avatarUrl) || user?.imageUrl;
  const groupCount = dashboard?.groupsSummary.length ?? 0;
  const unreadNotificationsCount = dashboard?.unreadNotificationsCount ?? 0;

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
            onPress={() => router.push('/(main)/notifications' as any)}
            accessibilityLabel="Notifications"
          >
            <Image
              source={require('@/assets/images/notification.jpg')}
              style={{ width: 20, height: 20, borderRadius: Radius.full }}
              resizeMode="cover"
            />
            {unreadNotificationsCount > 0 && <View style={styles.notifBadge} />}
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
          <Image
            source={require('@/assets/images/padlock.jpeg')}
            style={{ width: 14, height: 14, borderRadius: 7 }}
            resizeMode="cover"
          />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProfileData(true)}
            tintColor={Colors.PRIMARY}
          />
        }
      >
        {/* ── Profile Header Hero Card ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          {/* Ambient Glow Bubbles */}
          <View style={styles.ambientGlowTopRight} />
          <View style={styles.ambientGlowBottomLeft} />

          {/* Avatar with Camera Badge */}
          <View style={styles.avatarWrap}>
            <View style={styles.avatarCircle}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitials}>{avatarInitials}</Text>
                </View>
              )}
            </View>

            <Pressable
              style={[styles.cameraBadge, Shadows.md]}
              onPress={handleEditPhoto}
              disabled={uploadingPhoto}
              accessibilityLabel="Edit profile picture"
            >
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color={Colors.PRIMARY} />
              ) : (
                <Image
                  source={require('@/assets/images/profile.jpeg')}
                  style={{ width: 16, height: 16, borderRadius: 8 }}
                  resizeMode="cover"
                />
              )}
            </Pressable>
          </View>

          {/* Identity & Verification */}
          <View style={styles.identityRow}>
            <Text style={styles.heroName}>{userName}</Text>
            <View style={styles.verifiedBadge}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 12, height: 12, borderRadius: 6 }}
                resizeMode="cover"
              />
            </View>
          </View>

          {/* Handle & Email */}
          <Text style={styles.heroHandle}>
            @{userHandle}{userEmail ? ` • ${userEmail}` : ''}{userPhone ? ` • ${userPhone}` : ''}
          </Text>

          {/* Group Role Pill */}
          <View style={styles.rolePill}>
            <Image
              source={require('@/assets/images/group.jpeg')}
              style={{ width: 12, height: 12, borderRadius: 2, marginRight: 4 }}
              resizeMode="contain"
            />
            <Text style={styles.rolePillText}>{t.profile.activeInGroups}</Text>
          </View>

          {/* Quick Stat Chips */}
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{groupCount}</Text>
              <Text style={styles.statLabel}>{t.profile.statGroups}</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: Colors.SECONDARY }]}>
                {dashboard ? `${dashboard.groupsSummary.filter((g) => g.currentBalance >= 0).length}/${Math.max(1, groupCount)}` : '100%'}
              </Text>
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
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="cover"
                  />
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
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: 10 }}
                    resizeMode="cover"
                  />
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
                  <Image
                    source={require('@/assets/images/salaire.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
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
                  <Image
                    source={require('@/assets/images/add revenu.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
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
                  <Image
                    source={require('@/assets/images/depense.png')}
                    style={{ width: 20, height: 20 }}
                    resizeMode="contain"
                  />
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
            {/* Approval Preferences */}
            <Pressable
              style={styles.menuItem}
              onPress={() => router.push('/(main)/approvals' as any)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Image
                    source={require('@/assets/images/Reglement.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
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
                  <Image
                    source={require('@/assets/images/cloud.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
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
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.SECONDARY }} />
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
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: 10 }}
                    resizeMode="cover"
                  />
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.helpSupport}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.helpSupportSub}</Text>
                </View>
              </View>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Privacy & Ledger Data */}
            <Pressable
              style={styles.menuItem}
              onPress={() => showToast(t.profile.privacyData + ' • Section 20')}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Image
                    source={require('@/assets/images/padlock.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: 10 }}
                    resizeMode="cover"
                  />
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
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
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
              <Text style={styles.logoutBtnText}>{t.profile.logout}</Text>
            )}
          </Pressable>

          <Text style={styles.footerNote}>{t.profile.footer}</Text>
        </View>
      </ScrollView>

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="profile" />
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
