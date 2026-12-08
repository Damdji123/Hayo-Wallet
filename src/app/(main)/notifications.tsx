import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useRealtime } from '@/context/realtime-context';
import { ApiError } from '@/services/api';
import {
  NotificationPreferences,
  NotificationRecord,
  approvalsApi,
  invitationsApi,
  notificationsApi,
  usersApi,
} from '@/services/backend';
import { formatRelativeDate } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type NotificationCategory = 'all' | 'approvals' | 'budgets' | 'settlements';

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, openCurrencySelector } = useCurrency();
  const { realtimeVersion } = useRealtime();
  const lastRealtimeVersionRef = useRef(realtimeVersion);

  const [activeTab, setActiveTab] = useState<NotificationCategory>('all');
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // Quick Preferences Switches (synced with backend)
  const [prefApprovals, setPrefApprovals] = useState(true);
  const [prefBudgets, setPrefBudgets] = useState(true);
  const [prefSettlements, setPrefSettlements] = useState(true);

  // Feedback Toast
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadNotifications = useCallback(
    async (explicitCat?: NotificationCategory) => {
      try {
        setErrorMsg(null);
        const cat = explicitCat ?? activeTab;
        const [listRes, prefsRes] = await Promise.all([
          notificationsApi.list({ category: cat, page: 1, limit: 50 }),
          usersApi.getPreferences().catch(() => null),
        ]);

        setNotifications(listRes.data);
        setUnreadCount(listRes.unreadCount);

        if (prefsRes) {
          setPrefApprovals(prefsRes.expenseApproval);
          setPrefBudgets(prefsRes.budgetAlerts);
          setPrefSettlements(prefsRes.settlements);
        }
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger les notifications.'
              : 'Unable to load notifications.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, lang]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications])
  );

  useEffect(() => {
    if (
      realtimeVersion > 0 &&
      realtimeVersion !== lastRealtimeVersionRef.current
    ) {
      lastRealtimeVersionRef.current = realtimeVersion;
      void loadNotifications();
    }
  }, [realtimeVersion, loadNotifications]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotifications();
  }, [loadNotifications]);

  const handleSelectTab = (nextCat: NotificationCategory) => {
    setActiveTab(nextCat);
    setLoading(true);
    loadNotifications(nextCat);
  };

  const handleMarkAllRead = async () => {
    const rateCheck = RateLimiter.check('mark_notifications_read');
    if (!rateCheck.allowed) {
      const lockedMsg = t.notificationsScreen.rateLimitLocked.replace(
        '{seconds}',
        String(rateCheck.waitSeconds)
      );
      showToast(lockedMsg);
      return;
    }
    RateLimiter.record('mark_notifications_read', true);

    try {
      await notificationsApi.markAllAsRead();
      await loadNotifications();
      showToast(t.notificationsScreen.toastMarkedAll);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Échec du marquage.'
            : 'Unable to mark notifications read.'
      );
    }
  };

  const handleDismiss = async (id: string) => {
    if (submittingId) return;
    setSubmittingId(id);
    try {
      await notificationsApi.dismiss(id);
      await loadNotifications();
      showToast(t.notificationsScreen.toastDismissed);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de supprimer.'
            : 'Unable to dismiss notification.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleAction = async (item: NotificationRecord) => {
    if (item.status === 'UNREAD') {
      notificationsApi.markAsRead(item.id).catch(() => null);
    }

    const data = (item.data || {}) as Record<string, unknown>;
    const expenseId = typeof data.expenseId === 'string' ? data.expenseId : null;
    const groupId = typeof data.groupId === 'string' ? data.groupId : null;
    const inviteToken = typeof data.token === 'string' ? data.token : null;

    if (item.type === 'GROUP_INVITATION') {
      if (inviteToken) {
        setSubmittingId(item.id);
        try {
          await invitationsApi.accept(inviteToken);
          await loadNotifications();
          showToast(lang === 'fr' ? 'Invitation acceptée !' : 'Invitation accepted!');
          router.push('/(main)/groups' as any);
          return;
        } catch (err) {
          showToast(
            err instanceof ApiError
              ? err.message
              : lang === 'fr'
                ? 'Impossible d’accepter l’invitation.'
                : 'Unable to accept invitation.'
          );
        } finally {
          setSubmittingId(null);
        }
      }
      router.push('/(main)/groups' as any);
      return;
    }

    if (
      item.type === 'EXPENSE_PENDING_APPROVAL' ||
      item.type === 'EXPENSE_APPROVED' ||
      item.type === 'EXPENSE_REJECTED'
    ) {
      router.push(
        (expenseId
          ? `/(main)/expense-details?expenseId=${expenseId}`
          : '/(main)/approvals') as any
      );
      return;
    }

    if (item.type === 'BUDGET_WARNING') {
      router.push((groupId ? `/(main)/trends?groupId=${groupId}` : '/(main)/trends') as any);
      return;
    }

    if (item.type.startsWith('CONTRIBUTION_')) {
      router.push(
        (groupId ? `/(main)/contributions?groupId=${groupId}` : '/(main)/contributions') as any
      );
      return;
    }

    if (item.type === 'SETTLEMENT_REQUEST') {
      router.push(
        (groupId ? `/(main)/balances?groupId=${groupId}` : '/(main)/balances') as any
      );
      return;
    }

    await loadNotifications();
  };

  const handleQuickApprove = async (item: NotificationRecord) => {
    const data = (item.data || {}) as Record<string, unknown>;
    const expenseId = typeof data.expenseId === 'string' ? data.expenseId : null;
    if (!expenseId || submittingId) return;

    setSubmittingId(item.id);
    try {
      await approvalsApi.decide(expenseId, { decision: 'APPROVED' });
      await notificationsApi.markAsRead(item.id).catch(() => null);
      await loadNotifications();
      showToast(t.notificationsScreen.toastApproved);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’approuver cette dépense.'
            : 'Unable to approve expense.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleTogglePref = async (
    field: keyof Pick<
      NotificationPreferences,
      'expenseApproval' | 'budgetAlerts' | 'settlements'
    >,
    value: boolean
  ) => {
    const prevApprovals = prefApprovals;
    const prevBudgets = prefBudgets;
    const prevSettlements = prefSettlements;

    if (field === 'expenseApproval') setPrefApprovals(value);
    if (field === 'budgetAlerts') setPrefBudgets(value);
    if (field === 'settlements') setPrefSettlements(value);

    try {
      await usersApi.updatePreferences({ [field]: value });
    } catch (err) {
      setPrefApprovals(prevApprovals);
      setPrefBudgets(prevBudgets);
      setPrefSettlements(prevSettlements);
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Échec de mise à jour des préférences.'
            : 'Unable to update notification preferences.'
      );
    }
  };

  const getVisualForType = (type: string) => {
    if (type.includes('EXPENSE')) {
      return { bg: '#EDE7F6', source: require('@/assets/images/Reglement.jpeg') };
    }
    if (type === 'BUDGET_WARNING') {
      return { bg: '#FFF3E0', source: require('@/assets/images/depense.png') };
    }
    if (type === 'GROUP_INVITATION') {
      return { bg: '#E3F2FD', source: require('@/assets/images/invite.jpeg') };
    }
    return { bg: '#E8F5E9', source: require('@/assets/images/salaire.jpeg') };
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.notificationsScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.notificationsScreen.title}</Text>
            <Text style={styles.unreadCounter}>
              {t.notificationsScreen.unreadCount.replace('{count}', String(unreadCount))}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Currency Pill */}
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencySelector}
            accessibilityLabel="Select Currency"
          >
            <Text style={styles.currencyFlag}>{currency.flag}</Text>
            <Text style={styles.currencyCode}>{currency.code}</Text>
          </Pressable>

          {/* Language Toggle */}
          <View style={styles.langToggle}>
            <Pressable
              style={[styles.langTab, lang === 'en' && styles.langTabActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langTabText, lang === 'en' && styles.langTabTextActive]}>EN</Text>
            </Pressable>
            <Pressable
              style={[styles.langTab, lang === 'fr' && styles.langTabActive]}
              onPress={() => setLang('fr')}
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* ── Subheader Actions & Segment Tabs ── */}
      <View style={styles.subHeader}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          <Pressable
            style={[styles.segmentTab, activeTab === 'all' && styles.segmentTabActive]}
            onPress={() => handleSelectTab('all')}
          >
            <Text style={[styles.segmentLabel, activeTab === 'all' && styles.segmentLabelActive]}>
              {t.notificationsScreen.tabAll}
            </Text>
            {unreadCount > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'approvals' && styles.segmentTabActive]}
            onPress={() => handleSelectTab('approvals')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'approvals' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabApprovals}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'budgets' && styles.segmentTabActive]}
            onPress={() => handleSelectTab('budgets')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'budgets' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabBudgets}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeTab === 'settlements' && styles.segmentTabActive]}
            onPress={() => handleSelectTab('settlements')}
          >
            <Text
              style={[
                styles.segmentLabel,
                activeTab === 'settlements' && styles.segmentLabelActive,
              ]}
            >
              {t.notificationsScreen.tabSettlements}
            </Text>
          </Pressable>
        </ScrollView>

        {unreadCount > 0 && (
          <Pressable style={styles.markReadBtn} onPress={handleMarkAllRead}>
            <Text style={styles.markReadText}>{t.notificationsScreen.markAllRead}</Text>
          </Pressable>
        )}
      </View>

      {/* ── Notifications Scroll ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {loading && notifications.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadNotifications()}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image
              source={require('@/assets/images/Shared-Logo.jpeg')}
              style={{ width: 44, height: 44, borderRadius: Radius.full, marginBottom: 8 }}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>{t.notificationsScreen.emptyTitle}</Text>
            <Text style={styles.emptySub}>{t.notificationsScreen.emptySub}</Text>
          </View>
        ) : (
          notifications.map((item) => {
            const isUnread = item.status === 'UNREAD';
            const title =
              (lang === 'fr' ? item.titleFr || item.title : item.titleEn || item.title) ||
              item.title;
            const message =
              (lang === 'fr' ? item.messageFr || item.message : item.messageEn || item.message) ||
              item.message;
            const visual = getVisualForType(item.type);
            const data = (item.data || {}) as Record<string, unknown>;
            const hasExpenseId = typeof data.expenseId === 'string';

            return (
              <View
                key={item.id}
                style={[
                  styles.notificationCard,
                  isUnread && styles.notificationCardUnread,
                  Shadows.sm,
                ]}
              >
                {isUnread && <View style={styles.unreadBar} />}

                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.iconWrap, { backgroundColor: visual.bg }]}>
                      <Image
                        source={visual.source}
                        style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, isUnread && styles.cardTitleBold]}>
                        {title}
                      </Text>
                      <Text style={styles.cardTime}>
                        {formatRelativeDate(item.createdAt, lang)}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    style={styles.dismissBtn}
                    onPress={() => handleDismiss(item.id)}
                    disabled={submittingId === item.id}
                    hitSlop={8}
                    accessibilityLabel={t.notificationsScreen.dismiss}
                  >
                    <Text style={styles.dismissText}>
                      {lang === 'fr' ? 'Suppr.' : 'Dismiss'}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.cardMessage}>{message}</Text>

                {/* Action CTAs */}
                <View style={styles.actionsRow}>
                  {item.type === 'EXPENSE_PENDING_APPROVAL' && (
                    <>
                      <Pressable
                        style={styles.primaryActionBtn}
                        onPress={() => handleAction(item)}
                      >
                        <Text style={styles.primaryActionText}>
                          {t.notificationsScreen.reviewExpense}
                        </Text>
                      </Pressable>
                      {hasExpenseId && (
                        <Pressable
                          style={styles.secondaryActionBtn}
                          onPress={() => handleQuickApprove(item)}
                          disabled={submittingId === item.id}
                        >
                          <Text style={styles.secondaryActionText}>
                            {t.notificationsScreen.quickApprove}
                          </Text>
                        </Pressable>
                      )}
                    </>
                  )}

                  {(item.type === 'EXPENSE_APPROVED' || item.type === 'EXPENSE_REJECTED') && (
                    <Pressable
                      style={styles.primaryActionBtn}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.activityFeed.viewDetails}
                      </Text>
                    </Pressable>
                  )}

                  {item.type === 'BUDGET_WARNING' && (
                    <Pressable
                      style={styles.primaryActionBtn}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.viewBudget}
                      </Text>
                    </Pressable>
                  )}

                  {item.type === 'SETTLEMENT_REQUEST' && (
                    <Pressable
                      style={[styles.primaryActionBtn, { backgroundColor: Colors.SECONDARY }]}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.settleNow}
                      </Text>
                    </Pressable>
                  )}

                  {item.type.startsWith('CONTRIBUTION_') && (
                    <Pressable
                      style={[styles.primaryActionBtn, { backgroundColor: Colors.SECONDARY }]}
                      onPress={() => handleAction(item)}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.contributionsScreen.title}
                      </Text>
                    </Pressable>
                  )}

                  {item.type === 'GROUP_INVITATION' && (
                    <Pressable
                      style={styles.primaryActionBtn}
                      onPress={() => handleAction(item)}
                      disabled={submittingId === item.id}
                    >
                      <Text style={styles.primaryActionText}>
                        {t.notificationsScreen.acceptInvite}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })
        )}

        {/* ── Notification Preferences Card (Section 27) ── */}
        <View style={[styles.preferencesCard, Shadows.sm]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs }}>
            <Image
              source={require('@/assets/images/notification.jpg')}
              style={{ width: 18, height: 18, borderRadius: Radius.full, marginRight: 6 }}
              resizeMode="cover"
            />
            <Text style={styles.prefsTitle}>{t.profile.approvals}</Text>
          </View>
          <Text style={styles.prefsSub}>
            {lang === 'fr'
              ? 'Configurez vos alertes push pour les finances partagées'
              : 'Customize instant alerts for shared financial activities'}
          </Text>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.approvals.title}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Validation des dépenses' : 'Expense approval requests'}
              </Text>
            </View>
            <Switch
              value={prefApprovals}
              onValueChange={(val) => handleTogglePref('expenseApproval', val)}
              thumbColor={prefApprovals ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.notificationsScreen.tabBudgets}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Plafonds et alertes 85%' : 'Ceiling warning thresholds'}
              </Text>
            </View>
            <Switch
              value={prefBudgets}
              onValueChange={(val) => handleTogglePref('budgetAlerts', val)}
              thumbColor={prefBudgets ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>{t.balances.title}</Text>
              <Text style={styles.prefDesc}>
                {lang === 'fr' ? 'Règlements et remboursements' : 'Settlement reminders and dues'}
              </Text>
            </View>
            <Switch
              value={prefSettlements}
              onValueChange={(val) => handleTogglePref('settlements', val)}
              thumbColor={prefSettlements ? Colors.PRIMARY : Colors.SURFACE_HIGH}
              trackColor={{ false: Colors.SURFACE_HIGH, true: Colors.PRIMARY_CONTAINER }}
            />
          </View>
        </View>
      </ScrollView>

      {/* ── Toast Feedback ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.SURFACE_LOW,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
  },
  headerTitle: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  unreadCounter: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SURFACE_LOW,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  currencyFlag: {
    fontSize: 14,
  },
  currencyCode: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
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
    ...Typography.labelSm,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  langTabTextActive: {
    color: Colors.ON_PRIMARY,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: 4,
  },
  segmentTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
  },
  segmentTabActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
  },
  segmentLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  segmentLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  tabBadge: {
    backgroundColor: Colors.PRIMARY,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: Colors.ON_PRIMARY,
    fontSize: 10,
    fontWeight: '800',
  },
  markReadBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  markReadText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  emptyCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.lg,
  },
  emptyTitle: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  notificationCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
    position: 'relative',
    overflow: 'hidden',
  },
  notificationCardUnread: {
    backgroundColor: '#F5F4FF',
    borderWidth: 1,
    borderColor: Colors.PRIMARY_CONTAINER,
  },
  unreadBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.PRIMARY,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flex: 1,
    alignItems: 'center',
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  cardTitleBold: {
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  cardTime: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  dismissBtn: {
    padding: 4,
  },
  dismissText: {
    fontSize: 14,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardMessage: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  primaryActionBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  primaryActionText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  secondaryActionText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  preferencesCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  prefsTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  prefsSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  prefLabel: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  prefDesc: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  loadingBox: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  errorText: {
    ...Typography.bodySm,
    color: '#991B1B',
    flex: 1,
  },
  retryBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.md,
  },
  retryBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  toast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: Colors.ON_SURFACE,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    ...Shadows.md,
  },
  toastText: {
    ...Typography.labelMd,
    color: Colors.SURFACE_LOWEST,
  },
});
