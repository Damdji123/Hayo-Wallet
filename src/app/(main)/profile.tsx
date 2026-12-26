import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth, useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import { useAds } from '@/context/ads-context';
import { ApiError, resolveMediaUrl } from '@/services/api';
import {
  dashboardApi,
  DashboardResponse,
  NotificationPreferences,
  uploadsApi,
  usersApi,
} from '@/services/backend';
import { getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { AppIcon } from '@/components/app-icon';
import { BottomNav } from '@/components/bottom-nav';
import { OfflineQueueModal } from '@/components/offline-queue-modal';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { signOut } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();
  const { pendingCount, failedCount, isSyncing, isOnline } = useOfflineSync();
  const { config: adConfig, updatePersonalizedConsent } = useAds();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [queueModalVisible, setQueueModalVisible] = useState(false);
  const [prefsModalVisible, setPrefsModalVisible] = useState(false);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [helpModalVisible, setHelpModalVisible] = useState(false);
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);
  const [adsModalVisible, setAdsModalVisible] = useState(false);
  const [adsConsentSaving, setAdsConsentSaving] = useState(false);
  const [aboutModalVisible, setAboutModalVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const loadProfileData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [data, prefRes] = await Promise.all([
        dashboardApi.getDashboard(),
        usersApi.getPreferences().catch(() => null),
      ]);
      setDashboard(data);
      if (prefRes) {
        setPrefs(prefRes);
      }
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

  const handleOpenPreferences = async () => {
    setPrefsModalVisible(true);
    if (!prefs) {
      setPrefsLoading(true);
      try {
        const fetched = await usersApi.getPreferences();
        setPrefs(fetched);
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger vos préférences.'
              : 'Unable to load notification preferences.',
        );
      } finally {
        setPrefsLoading(false);
      }
    }
  };

  type PrefToggleKey =
    | 'expenseApproval'
    | 'contributions'
    | 'budgetAlerts'
    | 'groupInvitations'
    | 'settlements';

  const handleTogglePref = async (key: PrefToggleKey) => {
    if (!prefs || prefsSaving) return;
    const prevValue = prefs[key];
    const nextValue = !prevValue;
    setPrefs({ ...prefs, [key]: nextValue });
    setPrefsSaving(true);
    try {
      const updated = await usersApi.updatePreferences({ [key]: nextValue });
      setPrefs(updated);
    } catch (err) {
      setPrefs({ ...prefs, [key]: prevValue });
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Échec de mise à jour des notifications.'
            : 'Unable to update notification setting.',
      );
    } finally {
      setPrefsSaving(false);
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
            <AppIcon name="bell" size={20} color={Colors.ON_SURFACE} />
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
          <AppIcon name="lock" size={14} color={Colors.SECONDARY_FIXED} />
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
                <AppIcon name="user" size={15} color={Colors.PRIMARY} />
              )}
            </Pressable>
          </View>

          {/* Identity & Verification */}
          <View style={styles.identityRow}>
            <Text style={styles.heroName}>{userName}</Text>
            <View style={styles.verifiedBadge}>
              <AppIcon name="shield" size={12} color={Colors.SECONDARY} />
            </View>
          </View>

          {/* Handle & Email */}
          <Text style={styles.heroHandle}>
            @{userHandle}{userEmail ? ` • ${userEmail}` : ''}{userPhone ? ` • ${userPhone}` : ''}
          </Text>

          {/* Group Role Pill */}
          <View style={styles.rolePill}>
            <AppIcon name="users" size={12} color={Colors.PRIMARY} style={{ marginRight: 4 }} />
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
                  <AppIcon name="user" size={20} color={Colors.PRIMARY} />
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
                  <AppIcon name="globe" size={20} color={Colors.PRIMARY} />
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
                  <AppIcon name="banknote" size={20} color={Colors.SECONDARY} />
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
                  <AppIcon name="wallet-plus" size={20} color={Colors.PRIMARY} />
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
                  <AppIcon name="receipt" size={20} color={Colors.ON_TERTIARY_FIXED} />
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
                  <AppIcon name="settlement" size={20} color={Colors.PRIMARY} />
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.approvals}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.approvalsSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Notification Preferences */}
            <Pressable
              style={styles.menuItem}
              onPress={() => void handleOpenPreferences()}
              accessibilityLabel="Notification Preferences"
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.TERTIARY_FIXED }]}>
                  <AppIcon name="bell" size={20} color={Colors.ON_TERTIARY_FIXED} />
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>
                    {lang === 'fr' ? 'Préférences de notifications' : 'Notification Preferences'}
                  </Text>
                  <Text style={styles.menuItemDesc}>
                    {lang === 'fr'
                      ? 'Alertes budget, approbations, cotisations et règlements'
                      : 'Expense approvals, budget alerts, contributions and settlements'}
                  </Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Offline Mode & Ledger Sync */}
            <Pressable
              style={styles.menuItem}
              onPress={() => setQueueModalVisible(true)}
              accessibilityLabel="Open offline sync queue"
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SECONDARY_CONTAINER }]}>
                  <AppIcon name="cloud" size={20} color={Colors.SECONDARY} />
                </View>
                <View style={styles.menuItemInfo}>
                  <View style={styles.langItemTitleRow}>
                    <Text style={styles.menuItemTitle}>{t.profile.offlineMode}</Text>
                    <View style={styles.idempotentBadge}>
                      <Text style={styles.idempotentBadgeText}>Idempotent</Text>
                    </View>
                  </View>
                  <Text style={styles.menuItemDesc}>
                    {isSyncing
                      ? lang === 'fr'
                        ? 'Synchronisation des opérations hors ligne...'
                        : 'Syncing offline operations...'
                      : failedCount > 0
                        ? lang === 'fr'
                          ? `${failedCount} échec(s) • ${pendingCount} en attente`
                          : `${failedCount} failed • ${pendingCount} pending`
                        : pendingCount > 0
                          ? lang === 'fr'
                            ? `${pendingCount} opération(s) en attente de synchro`
                            : `${pendingCount} operation(s) queued for sync`
                          : !isOnline
                            ? lang === 'fr'
                              ? 'Mode hors ligne • File prête'
                              : 'Offline mode • Queue ready'
                            : t.profile.offlineModeSub}
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {isSyncing ? (
                  <ActivityIndicator size="small" color={Colors.PRIMARY} />
                ) : failedCount > 0 || pendingCount > 0 ? (
                  <View
                    style={[
                      styles.langPill,
                      {
                        backgroundColor:
                          failedCount > 0 ? Colors.ERROR : Colors.TERTIARY,
                      },
                    ]}
                  >
                    <Text style={styles.langPillText}>
                      {failedCount + pendingCount}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: isOnline ? Colors.SECONDARY : Colors.WARNING,
                    }}
                  />
                )}
                <Text style={styles.chevron}>›</Text>
              </View>
            </Pressable>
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
              onPress={() => setHelpModalVisible(true)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <AppIcon name="shield" size={20} color={Colors.PRIMARY} />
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
              onPress={() => setPrivacyModalVisible(true)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <AppIcon name="lock" size={20} color={Colors.PRIMARY} />
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.profile.privacyData}</Text>
                  <Text style={styles.menuItemDesc}>{t.profile.privacyDataSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* Ads & Privacy Controls */}
            <Pressable
              style={styles.menuItem}
              onPress={() => setAdsModalVisible(true)}
              accessibilityLabel={t.ads.settingsTitle}
              accessibilityRole="button"
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <AppIcon name="megaphone" size={20} color={Colors.PRIMARY} />
                </View>
                <View style={styles.menuItemInfo}>
                  <Text style={styles.menuItemTitle}>{t.ads.settingsTitle}</Text>
                  <Text style={styles.menuItemDesc}>{t.ads.settingsSub}</Text>
                </View>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            {/* About App */}
            <Pressable
              style={styles.menuItem}
              onPress={() => setAboutModalVisible(true)}
            >
              <View style={styles.menuItemLeft}>
                <View style={[styles.menuIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <AppIcon name="wallet" size={20} color={Colors.PRIMARY} />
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

      <OfflineQueueModal
        visible={queueModalVisible}
        onClose={() => setQueueModalVisible(false)}
      />

      {/* ── Notification Preferences Modal ── */}
      <Modal
        visible={prefsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPrefsModalVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={[styles.infoModalCard, Shadows.lg]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>
                {lang === 'fr' ? 'Notifications' : 'Notification Preferences'}
              </Text>
              <Pressable onPress={() => setPrefsModalVisible(false)}>
                <Text style={styles.infoModalClose}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>

            {prefsLoading || !prefs ? (
              <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                <ActivityIndicator color={Colors.PRIMARY} />
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                {(
                  [
                    {
                      key: 'expenseApproval',
                      en: 'Expense Approvals',
                      fr: 'Approbations de dépenses',
                    },
                    {
                      key: 'contributions',
                      en: 'Group Contributions',
                      fr: 'Cotisations de groupe',
                    },
                    {
                      key: 'budgetAlerts',
                      en: 'Budget Alerts',
                      fr: 'Alertes de budget',
                    },
                    {
                      key: 'groupInvitations',
                      en: 'Group Invitations',
                      fr: 'Invitations de groupe',
                    },
                    {
                      key: 'settlements',
                      en: 'Debt Settlements',
                      fr: 'Règlements de dettes',
                    },
                  ] as const
                ).map((item) => (
                  <View key={item.key} style={styles.prefRow}>
                    <Text style={styles.prefLabel}>
                      {lang === 'fr' ? item.fr : item.en}
                    </Text>
                    <Switch
                      value={Boolean(prefs[item.key])}
                      onValueChange={() => void handleTogglePref(item.key)}
                      trackColor={{
                        false: Colors.OUTLINE_VARIANT,
                        true: Colors.PRIMARY,
                      }}
                    />
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Help & Support FAQ Modal ── */}
      <Modal
        visible={helpModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setHelpModalVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={[styles.infoModalCard, Shadows.lg]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>{t.profile.helpSupport}</Text>
              <Pressable onPress={() => setHelpModalVisible(false)}>
                <Text style={styles.infoModalClose}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 340 }}>
              <View style={{ gap: 12 }}>
                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? '1. File de synchronisation hors ligne'
                      : '1. Offline Sync Queue'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'Les dépenses, cotisations et règlements créés sans réseau sont sauvegardés localement avec leur clé d’idempotence et relus automatiquement dès que le serveur redevient joignable.'
                      : 'Expenses, contributions, and settlements created without connectivity are saved locally with idempotency keys and automatically replayed when the server becomes reachable.'}
                  </Text>
                </View>

                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? '2. Rôles et politiques d’approbation'
                      : '2. Group Roles & Approval Policies'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'Chaque groupe peut utiliser OPEN (validation immédiate), THRESHOLD (validation admin au-dessus du seuil) ou STRICT (toute dépense soumise à approbation).'
                      : 'Each group supports OPEN (auto-approved), THRESHOLD (admin review above limit), or STRICT (all expenses require OWNER/ADMIN approval).'}
                  </Text>
                </View>

                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? '3. Précision multi-devises'
                      : '3. Multi-Currency Minor Units'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'Tous les montants sont stockés en entiers d’unités mineures (centimes / francs) pour éliminer les erreurs d’arrondi.'
                      : 'All monetary amounts are persisted as exact integer minor units so balances and splits never drift from floating-point rounding.'}
                  </Text>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Privacy & Ledger Security Modal ── */}
      <Modal
        visible={privacyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPrivacyModalVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={[styles.infoModalCard, Shadows.lg]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>{t.profile.privacyData}</Text>
              <Pressable onPress={() => setPrivacyModalVisible(false)}>
                <Text style={styles.infoModalClose}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 340 }}>
              <View style={{ gap: 12 }}>
                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? 'Isolation stricte du portefeuille personnel'
                      : 'Strict Personal Ledger Isolation'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'Vos revenus personnels, dépenses privées et plafonds individuels ne sont jamais visibles par les membres de vos groupes partagés.'
                      : 'Your personal incomes, private expenses, and individual caps remain strictly isolated from group members and group audit logs.'}
                  </Text>
                </View>

                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? 'Traçabilité et clés d’idempotence'
                      : 'Idempotent Writes & Audit Trail'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'Chaque écriture financière porte une clé d’idempotence unique et génère une trace d’audit horodatée côté serveur.'
                      : 'Every financial write carries a unique idempotency key and creates an immutable server-side audit record.'}
                  </Text>
                </View>

                <View style={styles.faqBlock}>
                  <Text style={styles.faqQ}>
                    {lang === 'fr'
                      ? 'Stockage local cloisonné par compte'
                      : 'User-Scoped Local Offline Cache'}
                  </Text>
                  <Text style={styles.faqA}>
                    {lang === 'fr'
                      ? 'La file hors ligne et le cache de lecture sont isolés par identifiant de session afin d’éviter toute fuite entre comptes.'
                      : 'Offline mutation queues and read caches are isolated per authenticated account ID so switching users never exposes cached data.'}
                  </Text>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Ads & Privacy Controls Modal ── */}
      <Modal
        visible={adsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAdsModalVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={[styles.infoModalCard, Shadows.lg]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>{t.ads.modalTitle}</Text>
              <Pressable onPress={() => setAdsModalVisible(false)}>
                <Text style={styles.infoModalClose}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>

            <View style={{ gap: 14 }}>
              <View style={styles.aboutMetaRow}>
                <Text style={styles.aboutMetaKey}>{t.ads.planLabel}</Text>
                <Text style={styles.aboutMetaVal}>
                  {adConfig.subscriptionTier === 'PREMIUM'
                    ? t.ads.planPremium
                    : t.ads.planFree}
                </Text>
              </View>

              <View style={styles.prefRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.prefLabel}>{t.ads.personalizedLabel}</Text>
                  <Text style={styles.faqA}>{t.ads.personalizedDesc}</Text>
                </View>
                <Switch
                  value={Boolean(adConfig.personalizedAdsConsent)}
                  disabled={adsConsentSaving}
                  onValueChange={async (nextVal) => {
                    setAdsConsentSaving(true);
                    const ok = await updatePersonalizedConsent(nextVal);
                    setAdsConsentSaving(false);
                    showToast(ok ? t.ads.toastConsentSaved : t.ads.toastConsentError);
                  }}
                  trackColor={{
                    false: Colors.OUTLINE_VARIANT,
                    true: Colors.PRIMARY,
                  }}
                />
              </View>

              <View style={styles.faqBlock}>
                <Text style={styles.faqQ}>{t.ads.privacyGuaranteeTitle}</Text>
                <Text style={styles.faqA}>{t.ads.privacyGuaranteeBody}</Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── About App Modal ── */}
      <Modal
        visible={aboutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAboutModalVisible(false)}
      >
        <View style={styles.infoModalOverlay}>
          <View style={[styles.infoModalCard, Shadows.lg]}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>{t.profile.aboutApp}</Text>
              <Pressable onPress={() => setAboutModalVisible(false)}>
                <Text style={styles.infoModalClose}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>
            <View style={{ gap: 10 }}>
              <Text style={styles.faqQ}>Hayo-Wallet • SharedWallet</Text>
              <Text style={styles.faqA}>
                {lang === 'fr'
                  ? 'Application de gestion financière collaborative et personnelle avec synchronisation hors ligne et support multi-devises.'
                  : 'Collaborative group & personal finance ledger with idempotent offline-first sync and multi-currency precision.'}
              </Text>
              <View style={styles.aboutMetaRow}>
                <Text style={styles.aboutMetaKey}>
                  {lang === 'fr' ? 'Version :' : 'Version:'}
                </Text>
                <Text style={styles.aboutMetaVal}>
                  {Constants.expoConfig?.version || '1.0.0'}
                </Text>
              </View>
              <View style={styles.aboutMetaRow}>
                <Text style={styles.aboutMetaKey}>
                  {lang === 'fr' ? 'Plateforme :' : 'Platform:'}
                </Text>
                <Text style={styles.aboutMetaVal}>{Platform.OS}</Text>
              </View>
              <View style={styles.aboutMetaRow}>
                <Text style={styles.aboutMetaKey}>
                  {lang === 'fr' ? 'Langue / Devise :' : 'Language / Currency:'}
                </Text>
                <Text style={styles.aboutMetaVal}>
                  {lang.toUpperCase()} • {currency.code}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>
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
  infoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 28, 48, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  infoModalCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  infoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoModalTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  infoModalClose: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  prefLabel: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    flex: 1,
  },
  faqBlock: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 4,
  },
  faqQ: {
    ...Typography.labelLg,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  faqA: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  aboutMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_CONTAINER,
  },
  aboutMetaKey: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  aboutMetaVal: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
});
