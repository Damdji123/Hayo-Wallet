import { useCallback, useEffect, useRef, useState } from 'react';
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

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import { useRealtime } from '@/context/realtime-context';
import { resolveMediaUrl } from '@/services/api';
import { dashboardApi, DashboardResponse } from '@/services/backend';
import { isOfflineNetworkError, offlineCache } from '@/services/offline-queue';
import { formatRelativeDate, getActivityImage, getGroupImage } from '@/utils/asset-helpers';
import { BottomNav } from '@/components/bottom-nav';
import { OfflineQueueModal } from '@/components/offline-queue-modal';

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { userId: authUserId } = useAuth();
  const { user } = useUser();
  const { currency, formatMinorUnits, openCurrencyModal } = useCurrency();
  const {
    unreadNotificationsCount: liveUnreadNotifications,
    pendingApprovalsCount: livePendingApprovals,
    realtimeVersion,
  } = useRealtime();
  const {
    pendingCount,
    failedCount,
    totalQueuedCount,
    isSyncing,
    isOnline,
    syncVersion,
    syncNow,
    markOffline,
    markOnline,
  } = useOfflineSync();

  const [balanceVisible, setBalanceVisible] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [queueModalVisible, setQueueModalVisible] = useState(false);

  const lastSyncVersionRef = useRef(syncVersion);
  const lastRealtimeVersionRef = useRef(realtimeVersion);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      }
      try {
        const data = await dashboardApi.getDashboard();
        markOnline();
        setDashboard(data);
        setLoadError(null);
        if (authUserId) {
          void offlineCache.writeCache(authUserId, 'dashboard_snapshot', data);
        }
      } catch (err: unknown) {
        if (isOfflineNetworkError(err)) {
          markOffline();
          if (authUserId) {
            const cached = await offlineCache.readCache<DashboardResponse>(
              authUserId,
              'dashboard_snapshot',
            );
            if (cached) {
              setDashboard(cached);
              setLoadError(null);
              return;
            }
          }
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to sync dashboard with server.';
        setLoadError(msg);
      } finally {
        setLoading(false);
        if (isRefresh) {
          setRefreshing(false);
        }
      }
    },
    [authUserId, markOffline, markOnline],
  );

  useFocusEffect(
    useCallback(() => {
      void loadDashboard(false);
    }, [loadDashboard]),
  );

  useEffect(() => {
    if (syncVersion > 0 && syncVersion !== lastSyncVersionRef.current) {
      lastSyncVersionRef.current = syncVersion;
      void loadDashboard(true);
    }
  }, [syncVersion, loadDashboard]);

  useEffect(() => {
    if (
      realtimeVersion > 0 &&
      realtimeVersion !== lastRealtimeVersionRef.current
    ) {
      lastRealtimeVersionRef.current = realtimeVersion;
      void loadDashboard(false);
    }
  }, [realtimeVersion, loadDashboard]);

  const handlePullToRefresh = useCallback(async () => {
    if (pendingCount > 0) {
      await syncNow();
    }
    await loadDashboard(true);
  }, [loadDashboard, pendingCount, syncNow]);

  const userName = dashboard?.user?.firstName || user?.firstName || 'User';
  const avatarUrl = resolveMediaUrl(dashboard?.user?.avatarUrl) || user?.imageUrl;
  const unreadNotifications =
    liveUnreadNotifications ?? dashboard?.unreadNotificationsCount ?? 0;
  const pendingApprovalsCount =
    livePendingApprovals ?? dashboard?.pendingApprovalsCount ?? 0;
  const groupsSummary = dashboard?.groupsSummary ?? [];
  const recentActivity = dashboard?.recentActivity ?? [];

  const displayCurrency = dashboard?.personalSummary.currency || currency.code;
  const personalNetMinor = dashboard?.personalSummary.netBalance ?? 0;
  const groupsTotalMinor = groupsSummary.reduce((sum, g) => sum + g.currentBalance, 0);
  const combinedMinor = personalNetMinor + groupsTotalMinor;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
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
              accessibilityLabel="Passer au français"
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>

          {/* Notifications Button */}
          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push('/(main)/notifications' as any)}
            accessibilityLabel="Notifications"
            accessibilityRole="button"
          >
            <Image
              source={require('@/assets/images/notification.jpg')}
              style={{ width: 20, height: 20, borderRadius: Radius.full }}
              resizeMode="contain"
            />
            {unreadNotifications > 0 && <View style={styles.notificationDot} />}
          </Pressable>

          {/* User Profile Avatar */}
          <Pressable
            style={styles.avatarBtn}
            onPress={() => router.push('/(main)/profile' as any)}
            accessibilityLabel="Profile settings"
            accessibilityRole="button"
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <Image
                source={require('@/assets/images/profile.jpeg')}
                style={styles.avatarImg}
                resizeMode="cover"
              />
            )}
          </Pressable>
        </View>
      </View>

      {/* ── Main Scroll View ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handlePullToRefresh()}
            tintColor={Colors.PRIMARY}
          />
        }
      >
        {loadError && !loading && (
          <Pressable
            style={[styles.offlineReconcileBanner, { backgroundColor: Colors.ERROR_CONTAINER }]}
            onPress={() => loadDashboard(true)}
          >
            <Text style={[styles.offlineReconcileText, { color: Colors.ON_ERROR_CONTAINER }]}>
              {loadError}
            </Text>
            <Text style={[styles.activeTag, { color: Colors.ON_ERROR_CONTAINER }]}>
              {lang === 'fr' ? 'Réessayer' : 'Retry'}
            </Text>
          </Pressable>
        )}

        {/* ── Greeting Bar ── */}
        <View style={styles.greetingBar}>
          <View>
            <View style={styles.greetingTitleRow}>
              <Text style={styles.greetingText}>
                {t.dashboard.greeting}, {userName}
              </Text>
            </View>
            <Pressable
              style={styles.syncRow}
              onPress={() => setQueueModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Open offline sync queue"
            >
              <View
                style={[
                  styles.syncDot,
                  failedCount > 0
                    ? { backgroundColor: Colors.ERROR }
                    : !isOnline || pendingCount > 0
                      ? { backgroundColor: Colors.WARNING }
                      : null,
                ]}
              />
              <Text style={styles.syncText}>
                {isSyncing
                  ? lang === 'fr'
                    ? 'Synchronisation en cours...'
                    : 'Syncing offline queue...'
                  : failedCount > 0
                    ? lang === 'fr'
                      ? `${failedCount} échec(s) de synchro`
                      : `${failedCount} sync failed`
                    : pendingCount > 0
                      ? lang === 'fr'
                        ? `${pendingCount} en attente hors ligne`
                        : `${pendingCount} pending offline`
                      : !isOnline
                        ? lang === 'fr'
                          ? 'Mode hors ligne actif'
                          : 'Offline mode active'
                        : t.dashboard.synced}
              </Text>
            </Pressable>
          </View>

          {/* Currency Micro-Chip */}
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencyModal}
            accessibilityLabel="Switch active currency"
          >
            <Text style={styles.currencyChipCode}>{currency.code}</Text>
            <Text style={styles.currencyChipDivider}>|</Text>
            <Text style={styles.currencyChipSub}>{currency.symbol}</Text>
          </Pressable>
        </View>

        {/* ── Offline Sync Queue Banner ── */}
        {(totalQueuedCount > 0 || !isOnline) && (
          <Pressable
            style={[
              styles.offlineSyncBanner,
              failedCount > 0 && { backgroundColor: Colors.ERROR_CONTAINER },
              Shadows.sm,
            ]}
            onPress={() => setQueueModalVisible(true)}
          >
            <View style={styles.offlineSyncLeft}>
              <Image
                source={require('@/assets/images/cloud.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.offlineSyncTitle,
                    failedCount > 0 && { color: Colors.ON_ERROR_CONTAINER },
                  ]}
                >
                  {isSyncing
                    ? lang === 'fr'
                      ? 'Synchronisation de la file...'
                      : 'Syncing queued items...'
                    : failedCount > 0
                      ? lang === 'fr'
                        ? `${failedCount} opération(s) en échec • Touchez pour gérer`
                        : `${failedCount} sync error(s) • Tap to review`
                      : pendingCount > 0
                        ? lang === 'fr'
                          ? `${pendingCount} opération(s) en attente hors ligne`
                          : `${pendingCount} operation(s) queued offline`
                        : lang === 'fr'
                          ? 'Connexion serveur indisponible'
                          : 'Server unreachable • Offline ready'}
                </Text>
                <Text
                  style={[
                    styles.offlineSyncSub,
                    failedCount > 0 && { color: Colors.ON_ERROR_CONTAINER },
                  ]}
                >
                  {totalQueuedCount > 0
                    ? lang === 'fr'
                      ? 'Relecture automatique dès reconnexion'
                      : 'Auto-replays idempotently when back online'
                    : lang === 'fr'
                      ? 'Vos nouvelles saisies seront mises en file locale'
                      : 'New entries will queue locally until online'}
                </Text>
              </View>
            </View>

            {totalQueuedCount > 0 && (
              <Pressable
                style={styles.syncNowChipBtn}
                onPress={(e) => {
                  e.stopPropagation?.();
                  void syncNow({ includeFailed: true });
                }}
                disabled={isSyncing}
              >
                {isSyncing ? (
                  <ActivityIndicator size="small" color={Colors.ON_PRIMARY} />
                ) : (
                  <Text style={styles.syncNowChipText}>
                    {lang === 'fr' ? 'Synchro' : 'Sync Now'}
                  </Text>
                )}
              </Pressable>
            )}
          </Pressable>
        )}

        {/* ── Main Hero Balance Card ── */}
        <View style={[styles.balanceCard, Shadows.lg]}>
          {/* Ambient Glow Orbs */}
          <View style={styles.glowOrbTop} />
          <View style={styles.glowOrbBottom} />

          <View style={styles.balanceCardContent}>
            {/* Top Row: Label & Privacy Eye Action */}
            <View style={styles.balanceTopRow}>
              <View style={styles.balanceLabelGroup}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 18, height: 18, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
                <Text style={styles.balanceLabel}>{t.dashboard.totalBalance}</Text>
              </View>

              <Pressable
                style={styles.eyeBtn}
                onPress={() => setBalanceVisible((v) => !v)}
                accessibilityLabel="Toggle balance visibility"
              >
                <Image
                  source={balanceVisible ? require('@/assets/images/OpenEye.png') : require('@/assets/images/ClosedEye.png')}
                  style={{ width: 20, height: 20, borderRadius: Radius.full }}
                  resizeMode="contain"
                />
              </Pressable>
            </View>

            {/* Main Balance Display */}
            <View style={styles.amountWrap}>
              <Text style={styles.balanceAmount}>
                {balanceVisible ? formatMinorUnits(combinedMinor, displayCurrency) : '••••••••••••'}
              </Text>
              <View style={styles.verifiedRow}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 12, height: 12, borderRadius: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.verifiedText}>{t.dashboard.manualSync}</Text>
              </View>
            </View>

            {/* Sub-metrics Divider Container */}
            <View style={styles.subMetricsGrid}>
              <View style={styles.metricCol}>
                <Text style={styles.metricLabel}>{t.dashboard.availablePersonal}</Text>
                <Text style={styles.metricValue}>
                  {balanceVisible ? formatMinorUnits(personalNetMinor, displayCurrency) : '••••••••'}
                </Text>
              </View>

              <View style={[styles.metricCol, styles.metricColBorder]}>
                <Text style={styles.metricLabel}>{t.dashboard.committedGroups}</Text>
                <Text style={[styles.metricValue, { color: Colors.SECONDARY_CONTAINER }]}>
                  {balanceVisible ? formatMinorUnits(groupsTotalMinor, displayCurrency) : '••••••••'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Pending Approvals Banner (Section 28 & Diagram rule) ── */}
        {pendingApprovalsCount > 0 && (
          <View style={[styles.pendingBanner, Shadows.sm]}>
            <View style={styles.pendingLeft}>
              <View style={styles.pendingIconWrap}>
                <Image
                  source={require('@/assets/images/notification.jpg')}
                  style={{ width: 20, height: 20, borderRadius: Radius.full }}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.pendingTextCol}>
                <Text style={styles.pendingTitle}>
                  {pendingApprovalsCount} • {t.dashboard.pendingBanner}
                </Text>
                <Text style={styles.pendingSub}>{t.dashboard.pendingSub}</Text>
              </View>
            </View>

            <Pressable
              style={styles.reviewBtn}
              onPress={() => router.push('/(main)/approvals' as any)}
              accessibilityLabel={t.dashboard.review}
              accessibilityRole="button"
            >
              <Text style={styles.reviewBtnText}>{t.dashboard.review}</Text>
            </Pressable>
          </View>
        )}

        {/* ── Quick Action Buttons Grid ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.dashboard.quickActions}</Text>
            <Text style={styles.sectionMeta}>{t.dashboard.offlineReady}</Text>
          </View>

          <View style={styles.quickGrid}>
            {/* Add Income (Personal Wallet) */}
            <Pressable
              style={[styles.actionTile, Shadows.sm]}
              onPress={() => router.push('/(main)/personal-wallet' as any)}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.SECONDARY_CONTAINER + '60' }]}>
                <Image
                  source={require('@/assets/images/add revenu.jpeg')}
                  style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.actionTileText}>{t.dashboard.addIncome}</Text>
            </Pressable>

            {/* Add Expense */}
            <Pressable
              style={[styles.actionTile, Shadows.sm]}
              onPress={() => router.push('/(main)/add-expense' as any)}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: '#FFDAD6' }]}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.actionTileText}>{t.dashboard.addExpense}</Text>
            </Pressable>

            {/* Create Group */}
            <Pressable
              style={[styles.actionTile, Shadows.sm]}
              onPress={() => router.push('/(main)/create-group' as any)}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                <Image
                  source={require('@/assets/images/group.jpeg')}
                  style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.actionTileText}>{t.dashboard.createGroup}</Text>
            </Pressable>

            {/* Invite */}
            <Pressable
              style={[styles.actionTile, Shadows.sm]}
              onPress={() => router.push('/(main)/groups' as any)}
            >
              <View style={[styles.actionIconCircle, { backgroundColor: Colors.SURFACE_CONTAINER_HIGH }]}>
                <Image
                  source={require('@/assets/images/invite.jpeg')}
                  style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.actionTileText}>{t.dashboard.invite}</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Active Shared Groups Carousel ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>{t.dashboard.activeGroups}</Text>
            <Pressable onPress={() => router.push('/(main)/groups' as any)}>
              <Text style={styles.viewAllLink}>{t.dashboard.viewAll}</Text>
            </Pressable>
          </View>

          {loading && !dashboard ? (
            <View style={{ paddingVertical: Spacing.lg, alignItems: 'center' }}>
              <ActivityIndicator color={Colors.PRIMARY} />
            </View>
          ) : groupsSummary.length === 0 ? (
            <Pressable
              style={[styles.groupCard, Shadows.sm, { width: '100%' }]}
              onPress={() => router.push('/(main)/create-group' as any)}
            >
              <View style={styles.groupCardTop}>
                <View style={[styles.groupIconCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Image
                    source={require('@/assets/images/group.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.viewAllLink}>{t.dashboard.createGroup}</Text>
              </View>
              <View style={styles.groupCardBottom}>
                <Text style={styles.groupCardTitle}>
                  {lang === 'fr' ? 'Aucun groupe actif' : 'No shared groups yet'}
                </Text>
                <Text style={styles.groupCardSub}>
                  {lang === 'fr'
                    ? 'Créez un groupe ou rejoignez-en un avec un code.'
                    : 'Create your first shared wallet or join with an invite code.'}
                </Text>
              </View>
            </Pressable>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.groupsScrollContent}
            >
              {groupsSummary.map((group) => (
                <Pressable
                  key={group.id}
                  style={[styles.groupCard, Shadows.sm]}
                  onPress={() =>
                    router.push(`/(main)/group-details?groupId=${group.id}` as any)
                  }
                >
                  <View style={styles.groupCardTop}>
                    <View style={[styles.groupIconCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                      <Image
                        source={getGroupImage(group.type)}
                        style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>{group.userRole}</Text>
                    </View>
                  </View>
                  <View style={styles.groupCardBottom}>
                    <Text style={styles.groupCardTitle} numberOfLines={1}>
                      {group.name}
                    </Text>
                    <Text style={styles.groupCardSub}>
                      {group.memberCount} {lang === 'fr' ? 'membres' : 'members'}
                    </Text>
                    <Text style={styles.groupCardAmount}>
                      {formatMinorUnits(group.currentBalance, group.baseCurrency)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        {/* ── Recent Activity List ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.activityTitleRow}>
              <Text style={styles.sectionTitle}>{t.dashboard.recentActivity}</Text>
              <View style={styles.activityGreenDot} />
            </View>
            <Pressable onPress={() => router.push('/(main)/activity' as any)}>
              <Text style={styles.viewAllLink}>{t.dashboard.seeAll}</Text>
            </Pressable>
          </View>

          <View style={[styles.activityDeck, Shadows.sm]}>
            {recentActivity.length === 0 ? (
              <View style={styles.activityItem}>
                <Text style={styles.activitySub}>
                  {lang === 'fr'
                    ? 'Aucune activité récente dans vos groupes.'
                    : 'No recent group activity yet.'}
                </Text>
              </View>
            ) : (
              recentActivity.map((item, idx) => {
                const isContribution = item.type === 'contribution';
                const isExpense = item.type === 'expense';
                const amountPrefix = isContribution ? '+ ' : isExpense ? '- ' : '';
                const amountColor = isContribution
                  ? Colors.SECONDARY
                  : item.type === 'settlement'
                    ? Colors.PRIMARY
                    : Colors.ON_SURFACE;

                return (
                  <View key={item.id}>
                    {idx > 0 && <View style={styles.activityDivider} />}
                    <Pressable
                      style={styles.activityItem}
                      onPress={() => {
                        if (isExpense) {
                          router.push(
                            `/(main)/expense-details?expenseId=${item.referenceId}` as any,
                          );
                        } else if (item.groupId) {
                          router.push(
                            `/(main)/group-details?groupId=${item.groupId}` as any,
                          );
                        }
                      }}
                    >
                      <View style={styles.activityLeft}>
                        <View style={[styles.activityIconCircle, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                          <Image
                            source={getActivityImage(item.type, item.category)}
                            style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                            resizeMode="contain"
                          />
                        </View>
                        <View style={styles.activityInfo}>
                          <Text style={styles.activityTitle} numberOfLines={1}>
                            {item.description}
                          </Text>
                          <Text style={styles.activitySub} numberOfLines={1}>
                            {formatRelativeDate(item.createdAt, lang)} • {item.groupName}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.activityRight}>
                        {item.amount !== null && (
                          <Text style={[styles.activityAmount, { color: amountColor }]}>
                            {amountPrefix}
                            {formatMinorUnits(item.amount, item.currency)}
                          </Text>
                        )}
                        <View style={styles.clearedBadge}>
                          <Text style={styles.clearedBadgeText}>{item.status}</Text>
                        </View>
                      </View>
                    </Pressable>
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* ── Offline Reconcile Trust Banner ── */}
        <Pressable
          style={styles.offlineReconcileBanner}
          onPress={() => setQueueModalVisible(true)}
          accessibilityRole="button"
        >
          <View style={styles.offlineReconcileLeft}>
            <Image
              source={require('@/assets/images/cloud.jpeg')}
              style={{ width: 20, height: 20, borderRadius: Radius.xs }}
              resizeMode="contain"
            />
            <Text style={styles.offlineReconcileText}>{t.dashboard.offlineReconcile}</Text>
          </View>
          <Text
            style={[
              styles.activeTag,
              failedCount > 0
                ? { color: Colors.ERROR }
                : pendingCount > 0 || !isOnline
                  ? { color: Colors.TERTIARY }
                  : null,
            ]}
          >
            {failedCount > 0
              ? lang === 'fr'
                ? `${failedCount} échec`
                : `${failedCount} failed`
              : pendingCount > 0
                ? lang === 'fr'
                  ? `${pendingCount} en attente`
                  : `${pendingCount} pending`
                : !isOnline
                  ? lang === 'fr'
                    ? 'Hors ligne'
                    : 'Offline'
                  : t.dashboard.active}
          </Text>
        </Pressable>
      </ScrollView>

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="home" />

      <OfflineQueueModal
        visible={queueModalVisible}
        onClose={() => setQueueModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerLogo: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
  },
  brandTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    minHeight: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  langTabText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  langTabTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.ERROR,
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Scroll Content ──
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  greetingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  greetingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  greetingText: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  syncText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  currencyChipCode: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  currencyChipDivider: {
    color: Colors.OUTLINE,
    opacity: 0.5,
  },
  currencyChipSub: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  // ── Balance Card ──
  balanceCard: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    position: 'relative',
    overflow: 'hidden',
  },
  glowOrbTop: {
    position: 'absolute',
    right: -24,
    top: -24,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.PRIMARY_FIXED,
    opacity: 0.15,
  },
  glowOrbBottom: {
    position: 'absolute',
    left: -20,
    bottom: -20,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    opacity: 0.15,
  },
  balanceCardContent: {
    gap: Spacing.md,
    zIndex: 1,
  },
  balanceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  balanceLabel: {
    ...Typography.labelMd,
    color: '#E3DFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  eyeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountWrap: {
    gap: 4,
  },
  balanceAmount: {
    ...Typography.displayLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedText: {
    ...Typography.labelSm,
    color: '#C4C0FF',
  },
  subMetricsGrid: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  metricCol: {
    flex: 1,
    gap: 2,
  },
  metricColBorder: {
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.15)',
    paddingLeft: Spacing.md,
  },
  metricLabel: {
    ...Typography.labelSm,
    color: '#E3DFFF',
    fontSize: 11,
  },
  metricValue: {
    ...Typography.headlineSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '600',
  },
  // ── Pending Approvals Banner ──
  pendingBanner: {
    backgroundColor: '#FFDAD6',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pendingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  pendingIconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(186, 26, 26, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTextCol: {
    flex: 1,
  },
  pendingTitle: {
    ...Typography.labelMd,
    color: '#93000A',
    fontWeight: '600',
  },
  pendingSub: {
    ...Typography.bodySm,
    color: '#93000A',
    opacity: 0.8,
    fontSize: 12,
  },
  reviewBtn: {
    backgroundColor: Colors.ERROR,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  reviewBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  // ── Section ──
  sectionWrap: {
    gap: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionMeta: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  viewAllLink: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Quick Grid ──
  quickGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionTile: {
    flex: 1,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.sm,
    alignItems: 'center',
    gap: 4,
  },
  actionIconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTileText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    textAlign: 'center',
    fontSize: 11,
  },
  // ── Groups Carousel ──
  groupsScrollContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  groupCard: {
    width: 170,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  groupCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupIconCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  roleBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  groupCardBottom: {
    gap: 2,
  },
  groupCardTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  groupCardSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  groupCardAmount: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
    marginTop: 2,
  },
  // ── Activity Deck ──
  activityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activityGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  activityDeck: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
  },
  activityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  activityIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityInfo: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    ...Typography.labelLg,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  activitySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  activityRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  activityAmount: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  clearedBadge: {
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  clearedBadgeText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 10,
    fontWeight: '600',
  },
  splitSub: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  settledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  settledBadgeText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 11,
    fontWeight: '600',
  },
  activityDivider: {
    height: 1,
    backgroundColor: Colors.SURFACE_LOW,
    marginHorizontal: Spacing.md,
  },
  // ── Offline Reconcile Banner ──
  offlineReconcileBanner: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  offlineReconcileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  offlineSyncBanner: {
    backgroundColor: Colors.TERTIARY_FIXED,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  offlineSyncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  offlineSyncTitle: {
    ...Typography.labelMd,
    color: Colors.TERTIARY,
    fontWeight: '700',
  },
  offlineSyncSub: {
    ...Typography.bodySm,
    color: Colors.TERTIARY,
    opacity: 0.85,
  },
  syncNowChipBtn: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    minWidth: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncNowChipText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  offlineReconcileText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  activeTag: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Bottom Nav ──
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: Colors.SURFACE_LOWEST,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    gap: 2,
  },
  tabLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  tabLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  fabWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
  },
  fabBtn: {
    position: 'absolute',
    top: -24,
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabIcon: {
    fontSize: 26,
    color: Colors.ON_PRIMARY,
    fontWeight: '300',
    marginTop: -2,
  },
});
