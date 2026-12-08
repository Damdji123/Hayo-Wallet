import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useRealtime } from '@/context/realtime-context';
import { ApiError, resolveMediaUrl } from '@/services/api';
import {
  ExpenseRecord,
  GroupRecord,
  approvalsApi,
  expensesApi,
  groupsApi,
  usersApi,
} from '@/services/backend';
import { formatRelativeDate, getCategoryImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

interface ApprovalFeedItem {
  expense: ExpenseRecord;
  groupId: string;
  groupName: string;
  groupType?: string | null;
  groupCurrency: string;
}

export default function ApprovalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatMinorUnits, openCurrencyModal } = useCurrency();
  const { realtimeVersion } = useRealtime();
  const lastRealtimeVersionRef = useRef(realtimeVersion);

  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [adminGroups, setAdminGroups] = useState<GroupRecord[]>([]);
  const [pendingItems, setPendingItems] = useState<ApprovalFeedItem[]>([]);
  const [historyItems, setHistoryItems] = useState<ApprovalFeedItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [batchSubmitting, setBatchSubmitting] = useState(false);

  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [selectedReceiptItem, setSelectedReceiptItem] = useState<ApprovalFeedItem | null>(null);

  // Toast feedback state
  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const loadApprovals = useCallback(async () => {
    try {
      setErrorMsg(null);
      const [allGroups, me] = await Promise.all([
        groupsApi.list(),
        usersApi.getMe().catch(() => null),
      ]);

      if (me?.id) {
        setCurrentUserId(me.id);
      }

      const eligibleAdminGroups = allGroups.filter(
        (g) => g.userRole === 'OWNER' || g.userRole === 'ADMIN'
      );
      setAdminGroups(eligibleAdminGroups);

      setSelectedFilter((prev) =>
        prev !== 'all' && !eligibleAdminGroups.some((g) => g.id === prev) ? 'all' : prev
      );

      const [pendingResults, historyResults] = await Promise.all([
        Promise.allSettled(
          eligibleAdminGroups.map(async (g) => {
            const list = await approvalsApi.listPending(g.id);
            return list.map<ApprovalFeedItem>((expense) => ({
              expense,
              groupId: g.id,
              groupName: g.name,
              groupType: g.type,
              groupCurrency: expense.currency || g.baseCurrency,
            }));
          })
        ),
        Promise.allSettled(
          allGroups.map(async (g) => {
            const list = await expensesApi.listForGroup(g.id);
            return list
              .filter((e) => e.status === 'APPROVED' || e.status === 'REJECTED')
              .map<ApprovalFeedItem>((expense) => ({
                expense,
                groupId: g.id,
                groupName: g.name,
                groupType: g.type,
                groupCurrency: expense.currency || g.baseCurrency,
              }));
          })
        ),
      ]);

      const nextPending = pendingResults
        .filter((r): r is PromiseFulfilledResult<ApprovalFeedItem[]> => r.status === 'fulfilled')
        .flatMap((r) => r.value)
        .sort(
          (a, b) =>
            new Date(b.expense.createdAt).getTime() - new Date(a.expense.createdAt).getTime()
        );

      const nextHistory = historyResults
        .filter((r): r is PromiseFulfilledResult<ApprovalFeedItem[]> => r.status === 'fulfilled')
        .flatMap((r) => r.value)
        .sort(
          (a, b) =>
            new Date(b.expense.createdAt).getTime() - new Date(a.expense.createdAt).getTime()
        );

      setPendingItems(nextPending);
      setHistoryItems(nextHistory);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger les approbations.'
            : 'Unable to load approvals.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang]);

  useFocusEffect(
    useCallback(() => {
      loadApprovals();
    }, [loadApprovals])
  );

  useEffect(() => {
    if (
      realtimeVersion > 0 &&
      realtimeVersion !== lastRealtimeVersionRef.current
    ) {
      lastRealtimeVersionRef.current = realtimeVersion;
      void loadApprovals();
    }
  }, [realtimeVersion, loadApprovals]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadApprovals();
  }, [loadApprovals]);

  const filteredPending = pendingItems.filter((item) => {
    if (selectedFilter === 'all') return true;
    return item.groupId === selectedFilter;
  });

  const uniqueCurrencies = Array.from(new Set(filteredPending.map((i) => i.groupCurrency)));
  const tallyCurrency = uniqueCurrencies[0] || currency.code;
  const isMixedCurrency = uniqueCurrencies.length > 1;

  const totalPendingMinor = filteredPending.reduce(
    (acc, item) => acc + (item.groupCurrency === tallyCurrency ? item.expense.amount : 0),
    0
  );
  const totalUserShareMinor = filteredPending.reduce((acc, item) => {
    if (item.groupCurrency !== tallyCurrency) return acc;
    const share =
      item.expense.beneficiaries?.find((b) => b.userId === currentUserId)?.shareAmount ?? 0;
    return acc + share;
  }, 0);

  const getActorName = (expense: ExpenseRecord) => {
    const actor = expense.paidBy || expense.createdBy;
    return (
      [actor?.firstName, actor?.lastName].filter(Boolean).join(' ').trim() || 'Member'
    );
  };

  const getCategoryTitle = (expense: ExpenseRecord) => {
    if (!expense.category) return t.addExpense.other;
    return lang === 'fr'
      ? expense.category.nameFr || expense.category.name
      : expense.category.nameEn || expense.category.name;
  };

  const handleDecision = async (
    item: ApprovalFeedItem,
    decision: 'APPROVED' | 'REJECTED',
    formattedAmt: string
  ) => {
    if (submittingId || batchSubmitting) return;
    const bucket = decision === 'APPROVED' ? 'approve_expense_share' : 'reject_expense_share';
    const rateCheck = RateLimiter.check(bucket);
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning, 'error');
      return;
    }
    RateLimiter.record(bucket, true);

    const actorName = getActorName(item.expense);
    setSubmittingId(item.expense.id);
    try {
      await approvalsApi.decide(item.expense.id, { decision });
      await loadApprovals();
      showToast(
        decision === 'APPROVED'
          ? lang === 'fr'
            ? `Dépense validée : ${actorName} • ${formattedAmt}`
            : `Expense Approved: ${actorName} • ${formattedAmt}`
          : lang === 'fr'
            ? `Dépense rejetée : ${actorName} • ${formattedAmt}`
            : `Expense Declined: ${actorName} • ${formattedAmt}`,
        decision === 'APPROVED' ? 'success' : 'error'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Action impossible.'
            : 'Unable to submit decision.',
        'error'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleBatchApproveAll = async () => {
    if (filteredPending.length === 0 || batchSubmitting || submittingId) return;
    const rateCheck = RateLimiter.check('approve_all_expenses');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning, 'error');
      return;
    }
    RateLimiter.record('approve_all_expenses', true);

    setBatchSubmitting(true);
    try {
      const results = await Promise.allSettled(
        filteredPending.map((item) =>
          approvalsApi.decide(item.expense.id, { decision: 'APPROVED' })
        )
      );
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      await loadApprovals();

      if (failedCount > 0) {
        showToast(
          lang === 'fr'
            ? `${filteredPending.length - failedCount} validée(s), ${failedCount} échec(s).`
            : `${filteredPending.length - failedCount} approved, ${failedCount} failed.`,
          'error'
        );
      } else {
        showToast(t.approvals.toastApprovedAll, 'success');
      }
    } finally {
      setBatchSubmitting(false);
    }
  };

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
          {/* Currency Switcher Chip */}
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencyModal}
            accessibilityLabel="Switch active currency"
          >
            <Text style={styles.currencyChipCode}>{currency.code}</Text>
            <Text style={styles.currencyChipSub}>{currency.symbol}</Text>
          </Pressable>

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

          {/* Profile Circle Avatar */}
          <Pressable
            style={styles.profileAvatar}
            onPress={() => router.push('/(main)/profile' as any)}
            accessibilityLabel="View profile"
          >
            <Text style={styles.profileAvatarText}>
              {user?.firstName?.charAt(0) || 'A'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* ── Feedback Toast Notification ── */}
      {toastVisible && (
        <View
          style={[
            styles.toastBanner,
            toastType === 'error' ? styles.toastError : styles.toastSuccess,
            Shadows.lg,
          ]}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: toastType === 'error' ? Colors.ERROR : Colors.SECONDARY,
              marginRight: 6,
            }}
          />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {/* ── Screen Title Header ── */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <View style={styles.titleGroup}>
              <Text style={styles.screenTitle}>{t.approvals.title}</Text>
              <Text style={styles.screenTitleSub}>
                {lang === 'en' ? '/ Approbations' : '/ Approvals'}
              </Text>
            </View>

            {pendingItems.length > 0 && (
              <View style={styles.actionNeededBadge}>
                <View style={styles.pulsingDot} />
                <Text style={styles.actionNeededText}>{t.approvals.actionNeeded}</Text>
              </View>
            )}
          </View>

          <Text style={styles.subtitleText}>
            {t.approvals.subtitle}
            <Text style={styles.subtitleSub}>
              {lang === 'en'
                ? ' • Examinez et validez les dépenses partagées'
                : ' • Review and approve shared group expenses'}
            </Text>
          </Text>
        </View>

        {/* ── Segmented Control Pill ── */}
        <View style={styles.segmentedControl}>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'pending' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('pending')}
          >
            <Text style={[styles.segmentBtnText, activeTab === 'pending' && styles.segmentBtnTextActive]}>
              {t.approvals.tabPending}
            </Text>
            <View
              style={[
                styles.segmentBadge,
                activeTab === 'pending' ? styles.segmentBadgeActive : styles.segmentBadgeInactive,
              ]}
            >
              <Text
                style={[
                  styles.segmentBadgeText,
                  activeTab === 'pending'
                    ? styles.segmentBadgeTextActive
                    : styles.segmentBadgeTextInactive,
                ]}
              >
                {pendingItems.length}
              </Text>
            </View>
          </Pressable>

          <Pressable
            style={[styles.segmentBtn, activeTab === 'history' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('history')}
          >
            <Text style={[styles.segmentBtnText, activeTab === 'history' && styles.segmentBtnTextActive]}>
              {t.approvals.tabHistory}
            </Text>
            <View style={[styles.segmentBadge, styles.segmentBadgeInactive]}>
              <Text style={styles.segmentBadgeTextInactive}>{historyItems.length}</Text>
            </View>
          </Pressable>
        </View>

        {loading && pendingItems.length === 0 && historyItems.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadApprovals}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : activeTab === 'pending' ? (
          <>
            {/* ── Dynamic Group Filter Chips ── */}
            {adminGroups.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                <Pressable
                  style={[styles.filterChip, selectedFilter === 'all' && styles.filterChipActive]}
                  onPress={() => setSelectedFilter('all')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedFilter === 'all' && styles.filterChipTextActive,
                    ]}
                  >
                    {t.approvals.allGroups}
                  </Text>
                  <View
                    style={[
                      styles.filterChipCountBadge,
                      selectedFilter === 'all' && styles.filterChipCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipCountText,
                        selectedFilter === 'all' && styles.filterChipCountTextActive,
                      ]}
                    >
                      {pendingItems.length}
                    </Text>
                  </View>
                </Pressable>

                {adminGroups.map((g, idx) => {
                  const groupCount = pendingItems.filter((i) => i.groupId === g.id).length;
                  const isActive = selectedFilter === g.id;
                  return (
                    <Pressable
                      key={g.id}
                      style={[styles.filterChip, isActive && styles.filterChipActive]}
                      onPress={() => setSelectedFilter(g.id)}
                    >
                      <View
                        style={[
                          styles.filterDot,
                          {
                            backgroundColor:
                              idx % 2 === 0 ? Colors.PRIMARY_CONTAINER : '#62DF7D',
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.filterChipText,
                          isActive && styles.filterChipTextActive,
                        ]}
                      >
                        {g.name}
                      </Text>
                      <Text style={styles.filterChipParenCount}>({groupCount})</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* ── Summary Tally Card ── */}
            {filteredPending.length > 0 && (
              <View style={[styles.tallyCard, Shadows.sm]}>
                <View style={styles.tallyLeft}>
                  <View style={styles.tallyIconCircle}>
                    <Image
                      source={require('@/assets/images/Reglement.jpeg')}
                      style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                  </View>
                  <View>
                    <Text style={styles.tallyLabel}>
                      {t.approvals.totalPending}
                      {isMixedCurrency ? ` (${tallyCurrency})` : ''}
                    </Text>
                    <Text style={styles.tallyMainAmount}>
                      {formatMinorUnits(totalPendingMinor, tallyCurrency)}
                    </Text>
                  </View>
                </View>

                <View style={styles.tallyRight}>
                  <Text style={styles.tallyShareLabel}>{t.approvals.yourShare}</Text>
                  <Text style={styles.tallyShareAmount}>
                    {formatMinorUnits(totalUserShareMinor, tallyCurrency)}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Approval Cards List ── */}
            {adminGroups.length === 0 ? (
              <View style={[styles.emptyStateCard, Shadows.sm]}>
                <View style={styles.emptyIconCircle}>
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 36, height: 36, borderRadius: Radius.full }}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {lang === 'fr' ? 'Rôle administrateur requis' : 'Admin Review Queue'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {lang === 'fr'
                    ? 'Seuls les propriétaires et administrateurs de groupe peuvent approuver les dépenses.'
                    : 'Only group owners and admins review pending group expenses.'}
                </Text>
              </View>
            ) : filteredPending.length > 0 ? (
              <View style={styles.cardsList}>
                {filteredPending.map((item) => {
                  const exp = item.expense;
                  const actorName = getActorName(exp);
                  const initials = getInitials(
                    (exp.paidBy || exp.createdBy)?.firstName,
                    (exp.paidBy || exp.createdBy)?.lastName,
                    actorName.slice(0, 2).toUpperCase() || 'SW'
                  );
                  const formattedTotal = formatMinorUnits(exp.amount, item.groupCurrency);
                  const userShareMinor =
                    exp.beneficiaries?.find((b) => b.userId === currentUserId)?.shareAmount ?? 0;
                  const formattedUserShare = formatMinorUnits(userShareMinor, item.groupCurrency);
                  const splitCount = exp.beneficiaries?.length || 1;
                  const isBusy = submittingId === exp.id || batchSubmitting;

                  return (
                    <View key={exp.id} style={[styles.approvalCard, Shadows.sm]}>
                      {/* Card Header */}
                      <View style={styles.cardHeader}>
                        <View style={styles.userRow}>
                          <View
                            style={[
                              styles.userAvatar,
                              { backgroundColor: Colors.PRIMARY_FIXED },
                            ]}
                          >
                            <Text
                              style={[
                                styles.userAvatarText,
                                { color: Colors.ON_PRIMARY_FIXED },
                              ]}
                            >
                              {initials}
                            </Text>
                          </View>
                          <View>
                            <View style={styles.userNameRow}>
                              <Text style={styles.userName}>{actorName}</Text>
                            </View>
                            <View style={styles.timeRow}>
                              <Image
                                source={require('@/assets/images/depense.png')}
                                style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                                resizeMode="cover"
                              />
                              <Text style={styles.timeText}>
                                {formatRelativeDate(exp.createdAt, lang)}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.groupBadgeCol}>
                          <View style={styles.groupBadge}>
                            <Image
                              source={require('@/assets/images/group.jpeg')}
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: Radius.xs,
                                marginRight: 4,
                              }}
                              resizeMode="contain"
                            />
                            <Text style={styles.groupBadgeText}>{item.groupName}</Text>
                          </View>
                          <Text style={styles.pendingReviewTag}>
                            {t.approvals.pendingReview}
                          </Text>
                        </View>
                      </View>

                      {/* Card Body */}
                      <View style={styles.cardBody}>
                        <View style={styles.categoryLeft}>
                          <View style={styles.categoryIconCircle}>
                            <Image
                              source={getCategoryImage(exp.category?.icon || exp.category?.name)}
                              style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                              resizeMode="contain"
                            />
                          </View>
                          <View style={styles.categoryTextCol}>
                            <Text style={styles.categoryTitle}>{getCategoryTitle(exp)}</Text>
                            <Text style={styles.categoryNote} numberOfLines={2}>
                              {exp.description || exp.notes || '—'}
                            </Text>
                            <View style={styles.splitMetaRow}>
                              <Text style={styles.splitMetaText}>
                                {splitCount} {lang === 'fr' ? 'part(s)' : 'way split'}
                              </Text>
                              {userShareMinor > 0 && (
                                <>
                                  <Text style={styles.splitDot}>•</Text>
                                  <Text style={styles.yourShareHighlight}>
                                    {t.approvals.yourShare}: {formattedUserShare}
                                  </Text>
                                </>
                              )}
                            </View>
                          </View>
                        </View>

                        <View style={styles.cardAmountCol}>
                          <Text style={styles.cardTotalAmount}>{formattedTotal}</Text>
                          <Text style={styles.cardTotalLabel}>Total</Text>
                        </View>
                      </View>

                      {/* Attachment Preview Widget (when receipt exists) */}
                      {Boolean(exp.receiptUrl) && (
                        <View style={styles.receiptWidget}>
                          <View style={styles.receiptLeft}>
                            <Image
                              source={require('@/assets/images/depense.png')}
                              style={{ width: 16, height: 16, marginRight: 6 }}
                              resizeMode="contain"
                            />
                            <Text style={styles.receiptFileName} numberOfLines={1}>
                              {exp.receiptUrl?.split('/').pop() || 'Receipt'}
                            </Text>
                          </View>

                          <Pressable
                            style={styles.viewReceiptBtn}
                            onPress={() => {
                              setSelectedReceiptItem(item);
                              setReceiptModalVisible(true);
                            }}
                          >
                            <Text style={styles.viewReceiptText}>{t.approvals.viewReceipt}</Text>
                          </Pressable>
                        </View>
                      )}

                      {/* Detail Link on every pending approval */}
                      <Pressable
                        style={styles.viewDetailLink}
                        onPress={() =>
                          router.push(`/(main)/expense-details?expenseId=${exp.id}` as any)
                        }
                      >
                        <Image
                          source={require('@/assets/images/Reglement.jpeg')}
                          style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
                          resizeMode="cover"
                        />
                        <Text style={styles.viewDetailLinkText}>
                          {lang === 'en' ? 'View Details / Détails' : 'Détails de la Dépense'}
                        </Text>
                      </Pressable>

                      {/* Action Buttons Row */}
                      <View style={styles.actionRow}>
                        <Pressable
                          style={[styles.rejectBtn, isBusy && { opacity: 0.6 }]}
                          onPress={() => handleDecision(item, 'REJECTED', formattedTotal)}
                          disabled={isBusy}
                          accessibilityLabel={`${t.approvals.reject} expense`}
                        >
                          <Text style={styles.rejectBtnText}>{t.approvals.reject}</Text>
                          <Text style={styles.bilingualSub}>
                            {lang === 'en' ? '/ Rejeter' : '/ Reject'}
                          </Text>
                        </Pressable>

                        <Pressable
                          style={[styles.approveBtn, Shadows.sm, isBusy && { opacity: 0.6 }]}
                          onPress={() => handleDecision(item, 'APPROVED', formattedTotal)}
                          disabled={isBusy}
                          accessibilityLabel={`${t.approvals.approve} expense`}
                        >
                          <Text style={styles.approveBtnText}>{t.approvals.approve}</Text>
                          <Text style={styles.bilingualSubLight}>
                            {lang === 'en' ? '/ Valider' : '/ Approve'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              /* ── Dynamic Empty State ── */
              <View style={[styles.emptyStateCard, Shadows.sm]}>
                <View style={styles.emptyIconCircle}>
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 36, height: 36, borderRadius: Radius.full }}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {lang === 'en' ? 'All caught up!' : 'Tout est à jour !'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {lang === 'en'
                    ? 'No pending expense approvals remaining for your groups.'
                    : 'Aucune approbation en attente pour le moment.'}
                </Text>
                <Pressable style={styles.resetBtn} onPress={loadApprovals}>
                  <Text style={styles.resetBtnText}>
                    {lang === 'en' ? 'Refresh' : 'Actualiser'}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* ── Sticky Batch Action Dock ── */}
            {filteredPending.length > 0 && (
              <View style={[styles.batchDock, Shadows.sm]}>
                <View style={styles.batchDockLeft}>
                  <View style={styles.batchDockIconCircle}>
                    <Image
                      source={require('@/assets/images/Reglement.jpeg')}
                      style={{ width: 22, height: 22, borderRadius: 11 }}
                      resizeMode="cover"
                    />
                  </View>
                  <View>
                    <Text style={styles.batchDockTitle}>
                      {t.approvals.approveAllEligible} ({filteredPending.length})
                    </Text>
                    <Text style={styles.batchDockSub}>
                      {lang === 'en' ? 'Tout approuver d’un coup' : 'Approve all at once'}
                    </Text>
                  </View>
                </View>

                <Pressable
                  style={[styles.batchApproveBtn, Shadows.sm, batchSubmitting && { opacity: 0.65 }]}
                  onPress={handleBatchApproveAll}
                  disabled={batchSubmitting}
                  accessibilityLabel="Approve all eligible expenses"
                >
                  <Text style={styles.batchApproveBtnText}>{t.approvals.approveAll}</Text>
                </Pressable>
              </View>
            )}
          </>
        ) : (
          /* ── History Tab List ── */
          <View style={styles.historyList}>
            {historyItems.length === 0 ? (
              <View style={[styles.emptyStateCard, Shadows.sm]}>
                <Text style={styles.emptyTitle}>
                  {lang === 'fr' ? 'Aucun historique' : 'No Approval History'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {lang === 'fr'
                    ? 'Les dépenses approuvées ou rejetées apparaîtront ici.'
                    : 'Approved and rejected group expenses will appear here.'}
                </Text>
              </View>
            ) : (
              historyItems.map((item) => {
                const exp = item.expense;
                const isRejectedItem = exp.status === 'REJECTED';
                return (
                  <Pressable
                    key={exp.id}
                    style={[styles.historyCard, Shadows.sm]}
                    onPress={() =>
                      router.push(`/(main)/expense-details?expenseId=${exp.id}` as any)
                    }
                  >
                    <View style={styles.historyLeft}>
                      <View style={styles.historyIconCircle}>
                        <Image
                          source={getCategoryImage(exp.category?.icon || exp.category?.name)}
                          style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                          resizeMode="contain"
                        />
                      </View>
                      <View style={{ flexShrink: 1 }}>
                        <Text style={styles.historyCategory} numberOfLines={1}>
                          {exp.description || getCategoryTitle(exp)}
                        </Text>
                        <Text style={styles.historySub} numberOfLines={1}>
                          {getActorName(exp)} • {item.groupName} •{' '}
                          {formatRelativeDate(exp.createdAt, lang)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.historyRight}>
                      <Text style={styles.historyAmount}>
                        {formatMinorUnits(exp.amount, item.groupCurrency)}
                      </Text>
                      <View style={isRejectedItem ? styles.rejectedPill : styles.settledPill}>
                        <Text
                          style={
                            isRejectedItem ? styles.rejectedPillText : styles.settledPillText
                          }
                        >
                          {isRejectedItem
                            ? lang === 'fr'
                              ? 'Rejetée'
                              : 'Rejected'
                            : t.expenseDetails.approved}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Receipt Viewer Modal ── */}
      <Modal
        visible={receiptModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setReceiptModalVisible(false)}
        >
          <View style={[styles.receiptModalCard, Shadows.lg]}>
            <View style={styles.receiptModalHeader}>
              <View style={{ flex: 1, marginRight: Spacing.sm }}>
                <Text style={styles.receiptModalTitle} numberOfLines={1}>
                  {selectedReceiptItem?.expense.receiptUrl?.split('/').pop() ||
                    t.approvals.viewReceipt}
                </Text>
                <Text style={styles.receiptModalMeta}>
                  {selectedReceiptItem
                    ? `${selectedReceiptItem.groupName} • ${getCategoryTitle(selectedReceiptItem.expense)}`
                    : ''}
                </Text>
              </View>
              <Pressable
                style={styles.receiptCloseBtn}
                onPress={() => setReceiptModalVisible(false)}
              >
                <Text style={styles.receiptCloseText}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.receiptBody}>
              {resolveMediaUrl(selectedReceiptItem?.expense.receiptUrl) ? (
                <Image
                  source={{ uri: resolveMediaUrl(selectedReceiptItem?.expense.receiptUrl)! }}
                  style={{ width: '100%', height: 220, borderRadius: Radius.md, marginBottom: Spacing.sm }}
                  resizeMode="contain"
                />
              ) : null}
              <Text style={styles.receiptStoreName}>
                {selectedReceiptItem?.expense.description ||
                  (selectedReceiptItem ? getCategoryTitle(selectedReceiptItem.expense) : '')}
              </Text>
              <Text style={styles.receiptStoreSub}>
                {selectedReceiptItem?.expense.idempotencyKey || ''}
              </Text>
              <View style={styles.receiptDividerSolid} />
              <View style={styles.receiptTotalRow}>
                <Text style={styles.receiptTotalLabel}>TOTAL</Text>
                <Text style={styles.receiptTotalValue}>
                  {selectedReceiptItem
                    ? formatMinorUnits(
                        selectedReceiptItem.expense.amount,
                        selectedReceiptItem.groupCurrency
                      )
                    : ''}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Modal>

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
    borderBottomColor: Colors.OUTLINE_VARIANT + '30',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
    gap: Spacing.xs + 2,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  currencyChipCode: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  currencyChipSub: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.ON_PRIMARY_FIXED,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.full,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  langTabActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  langTabText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  langTabTextActive: {
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  profileAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    borderWidth: 2,
    borderColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  toastBanner: {
    position: 'absolute',
    top: 70,
    left: Spacing.margin,
    right: Spacing.margin,
    zIndex: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.xl,
  },
  toastSuccess: {
    backgroundColor: Colors.INVERSE_SURFACE,
  },
  toastError: {
    backgroundColor: Colors.ERROR,
  },
  toastIcon: {
    fontSize: 16,
    color: Colors.SECONDARY_FIXED,
    fontWeight: '700',
  },
  toastText: {
    flex: 1,
    fontSize: Typography.labelLg.fontSize,
    color: Colors.INVERSE_ON_SURFACE,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.margin,
  },
  titleSection: {
    marginBottom: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  screenTitle: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: Typography.headlineLg.fontWeight,
    color: Colors.ON_SURFACE,
  },
  screenTitleSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '500',
  },
  actionNeededBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.ERROR_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.ERROR,
  },
  actionNeededText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    letterSpacing: 0.6,
  },
  subtitleText: {
    fontSize: Typography.bodyMd.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  subtitleSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.OUTLINE,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.xl,
    padding: 4,
    marginBottom: Spacing.md,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  segmentBtnActive: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  segmentBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  segmentBtnTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  segmentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  segmentBadgeActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  segmentBadgeInactive: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  segmentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  segmentBadgeTextActive: {
    color: Colors.ON_PRIMARY_FIXED,
  },
  segmentBadgeTextInactive: {
    color: Colors.ON_SURFACE_VARIANT,
  },
  filterChipsRow: {
    gap: Spacing.xs + 4,
    marginBottom: Spacing.md,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  filterChipActive: {
    backgroundColor: Colors.PRIMARY,
  },
  filterChipText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  filterChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  filterChipCountBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  filterChipCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  filterChipCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  filterChipCountTextActive: {
    color: Colors.ON_PRIMARY,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterChipParenCount: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  tallyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  tallyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tallyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tallyLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tallyMainAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  tallyRight: {
    alignItems: 'flex-end',
  },
  tallyShareLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.SECONDARY,
    textTransform: 'uppercase',
  },
  tallyShareAmount: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
    marginTop: 2,
  },
  cardsList: {
    gap: Spacing.md,
  },
  approvalCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 20,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  userHandle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  timeIcon: {
    fontSize: 11,
  },
  timeText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  groupBadgeCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  groupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  groupBadgeIcon: {
    fontSize: 11,
  },
  groupBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_PRIMARY_FIXED,
  },
  pendingReviewTag: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.TERTIARY,
  },
  cardBody: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    flex: 1,
    marginRight: Spacing.sm,
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  categoryTextCol: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  categoryNote: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  splitMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  splitMetaText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  splitDot: {
    fontSize: 10,
    color: Colors.OUTLINE,
  },
  yourShareHighlight: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  cardAmountCol: {
    alignItems: 'flex-end',
  },
  cardTotalAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
  },
  cardTotalLabel: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  receiptWidget: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  receiptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receiptFileName: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptFileSize: {
    fontSize: 11,
    color: Colors.OUTLINE,
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewReceiptText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  viewReceiptIcon: {
    fontSize: 14,
    color: Colors.PRIMARY,
  },
  viewDetailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  viewDetailLinkText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  rejectBtn: {
    flex: 1,
    height: 46,
    borderRadius: Radius.xl,
    backgroundColor: Colors.SURFACE_CONTAINER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnIcon: {
    fontSize: 16,
    color: Colors.ERROR,
    fontWeight: '700',
  },
  rejectBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  approveBtn: {
    flex: 1,
    height: 46,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtnIcon: {
    fontSize: 16,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  approveBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  bilingualSub: {
    fontSize: 11,
    color: Colors.ERROR,
    opacity: 0.8,
  },
  bilingualSubLight: {
    fontSize: 11,
    color: Colors.ON_PRIMARY,
    opacity: 0.85,
  },
  emptyStateCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.md,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
  },
  emptyDesc: {
    fontSize: Typography.bodyMd.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radius.full,
  },
  resetBtnIcon: {
    fontSize: 16,
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  resetBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  batchDock: {
    marginTop: Spacing.md,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: 20,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batchDockLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  batchDockIconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchDockIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.ON_PRIMARY,
  },
  batchDockTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  batchDockSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  batchApproveBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  batchApproveBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  batchApproveBtnArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  historyList: {
    gap: Spacing.sm,
  },
  historyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  historyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyCategory: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  historySub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  historyAmount: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  settledPill: {
    backgroundColor: Colors.SECONDARY_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
    marginTop: 4,
  },
  settledPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.SECONDARY,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Spacing.margin,
  },
  receiptModalCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 24,
    padding: Spacing.lg,
  },
  receiptModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  receiptModalTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  receiptModalMeta: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  receiptCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  receiptBody: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  receiptStoreName: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    textAlign: 'center',
  },
  receiptStoreSub: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
    marginTop: 2,
  },
  receiptDividerDashed: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.OUTLINE_VARIANT,
    borderStyle: 'dashed',
    marginVertical: Spacing.sm,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptItem: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
  },
  receiptItemPrice: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptDividerSolid: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.OUTLINE_VARIANT,
    marginVertical: Spacing.sm,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptTotalLabel: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  receiptTotalValue: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  receiptMethod: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  receiptMethodVal: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderTopWidth: 1,
    borderTopColor: Colors.OUTLINE_VARIANT + '40',
    paddingTop: 8,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  tabLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  fabWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
  },
  fabBtn: {
    position: 'relative',
    top: -14,
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.PRIMARY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  fabIcon: {
    fontSize: 28,
    color: Colors.ON_PRIMARY,
    fontWeight: '400',
    lineHeight: 30,
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    backgroundColor: '#FFEBEE',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  errorText: {
    ...Typography.bodySm,
    color: '#C62828',
    textAlign: 'center',
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  retryBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  rejectedPill: {
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  rejectedPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#C62828',
  },
});
