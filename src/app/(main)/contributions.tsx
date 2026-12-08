import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import { ApiError, generateIdempotencyKey } from '@/services/api';
import {
  ContributionRecord,
  GroupDetailsResponse,
  GroupRecord,
  contributionsApi,
  groupsApi,
} from '@/services/backend';
import { isOfflineNetworkError, offlineCache } from '@/services/offline-queue';
import { formatRelativeDate, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type FilterTab = 'all' | 'paid' | 'partial' | 'overdue';

export default function ContributionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { lang, setLang, t } = useLanguage();
  const { userId: authUserId } = useAuth();
  const { enqueueOperation, markOffline, markOnline, syncVersion } =
    useOfflineSync();
  const { currency, formatMinorUnits, fromMinorUnits, toMinorUnits, openCurrencySelector } =
    useCurrency();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(paramGroupId || null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Modal State for Manual Payment Recording
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [targetContribution, setTargetContribution] = useState<ContributionRecord | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'bank'>('cash');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Modal State for Creating / Editing Expected Contribution Target (OWNER/ADMIN)
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [editingContribution, setEditingContribution] = useState<ContributionRecord | null>(null);
  const [selectedContributorId, setSelectedContributorId] = useState<string | null>(null);
  const [targetAmountInput, setTargetAmountInput] = useState('');
  const [targetNotes, setTargetNotes] = useState('');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const selectedGroupIdRef = useRef<string | null>(paramGroupId || null);
  const lastParamGroupRef = useRef<string | undefined>(paramGroupId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadGroupPool = useCallback(
    async (explicitGroupId?: string) => {
      try {
        setErrorMsg(null);
        let list: GroupRecord[] = [];
        try {
          list = await groupsApi.list();
          markOnline();
          if (authUserId) {
            void offlineCache.writeCache(
              authUserId,
              'contributions_groups',
              list,
            );
          }
        } catch (groupErr) {
          if (isOfflineNetworkError(groupErr) && authUserId) {
            markOffline();
            const cachedGroups = await offlineCache.readCache<GroupRecord[]>(
              authUserId,
              'contributions_groups',
            );
            if (cachedGroups && cachedGroups.length > 0) {
              list = cachedGroups;
            } else {
              throw groupErr;
            }
          } else {
            throw groupErr;
          }
        }

        setGroups(list);

        if (paramGroupId && lastParamGroupRef.current !== paramGroupId) {
          lastParamGroupRef.current = paramGroupId;
          selectedGroupIdRef.current = paramGroupId;
        }

        let targetId = explicitGroupId || selectedGroupIdRef.current;
        if (!targetId || !list.some((g) => g.id === targetId)) {
          targetId = list[0]?.id || null;
        }

        selectedGroupIdRef.current = targetId;
        setSelectedGroupId(targetId);

        if (!targetId) {
          setGroupDetails(null);
          setContributions([]);
          return;
        }

        try {
          const [details, pool] = await Promise.all([
            groupsApi.getDetails(targetId),
            contributionsApi.listForGroup(targetId),
          ]);

          markOnline();
          if (authUserId) {
            void offlineCache.writeCache(
              authUserId,
              `contributions_pool_${targetId}`,
              { details, pool },
            );
          }

          setGroupDetails(details);
          setContributions(pool);
          setExpandedId((prev) =>
            prev && pool.some((c) => c.id === prev) ? prev : pool[0]?.id || null,
          );
        } catch (poolErr) {
          if (isOfflineNetworkError(poolErr) && authUserId) {
            markOffline();
            const cachedPool = await offlineCache.readCache<{
              details?: GroupDetailsResponse;
              pool?: ContributionRecord[];
            }>(authUserId, `contributions_pool_${targetId}`);
            if (cachedPool?.details && Array.isArray(cachedPool.pool)) {
              setGroupDetails(cachedPool.details);
              setContributions(cachedPool.pool);
              setExpandedId((prev) =>
                prev && cachedPool.pool!.some((c) => c.id === prev)
                  ? prev
                  : cachedPool.pool![0]?.id || null,
              );
              return;
            }
          }
          throw poolErr;
        }
      } catch (err) {
        if (isOfflineNetworkError(err)) {
          markOffline();
        }
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger les cotisations.'
              : 'Unable to load group contributions.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [authUserId, lang, markOffline, markOnline, paramGroupId],
  );

  useFocusEffect(
    useCallback(() => {
      void loadGroupPool();
    }, [loadGroupPool, syncVersion]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadGroupPool();
  }, [loadGroupPool]);

  const handleSelectGroup = (groupId: string) => {
    if (groupId === selectedGroupId) return;
    selectedGroupIdRef.current = groupId;
    setSelectedGroupId(groupId);
    setLoading(true);
    loadGroupPool(groupId);
  };

  const groupCurrency = groupDetails?.baseCurrency || currency.code;
  const canManageGroup =
    groupDetails?.userRole === 'OWNER' || groupDetails?.userRole === 'ADMIN';
  const activeMembers = (groupDetails?.members || []).filter((m) => m.status === 'ACTIVE');

  // Aggregated Financial Metrics (Sections 6 & 8)
  const expectedTotal = contributions.reduce((acc, c) => acc + c.expectedAmount, 0);
  const collectedTotal = contributions.reduce((acc, c) => acc + c.totalPaid, 0);
  const outstandingTotal = contributions.reduce((acc, c) => acc + c.outstanding, 0);
  const collectedPercent =
    expectedTotal > 0 ? Math.min(100, Math.round((collectedTotal / expectedTotal) * 100)) : 0;

  const filteredList = contributions.filter((item) => {
    if (activeTab === 'paid') return item.status === 'PAID';
    if (activeTab === 'partial') return item.status === 'PARTIAL';
    if (activeTab === 'overdue') {
      return item.status === 'OVERDUE' || item.status === 'PENDING';
    }
    return true;
  });

  const getContributorName = (item: ContributionRecord) =>
    [item.contributor?.firstName, item.contributor?.lastName].filter(Boolean).join(' ').trim() ||
    item.contributor?.email ||
    'Member';

  const handleOpenRecordModal = (item: ContributionRecord) => {
    setTargetContribution(item);
    const targetCurr = item.currency || groupCurrency;
    setPaymentAmountInput(
      item.outstanding > 0 ? String(fromMinorUnits(item.outstanding, targetCurr)) : ''
    );
    setPaymentNotes('');
    setRecordModalVisible(true);
  };

  const handleSavePayment = async () => {
    if (!targetContribution || submitting) return;
    const amountNum = parseFloat(paymentAmountInput.replace(/[^0-9.]/g, '')) || 0;
    const targetCurr = targetContribution.currency || groupCurrency;
    const amountMinor = amountNum > 0 ? toMinorUnits(amountNum, targetCurr) : 0;
    if (amountMinor < 1) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    const rateCheck = RateLimiter.check('record_contribution_payment');
    if (!rateCheck.allowed) {
      showToast(
        t.contributionsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }
    RateLimiter.record('record_contribution_payment', true);
    setSubmitting(true);

    const idempotencyKey = generateIdempotencyKey('idem_pay');
    const method = paymentMethod.toUpperCase();
    const notesVal = paymentNotes.trim() || undefined;
    const paidAt = new Date().toISOString();

    try {
      await contributionsApi.recordPayment(targetContribution.id, {
        amount: amountMinor,
        currency: targetCurr,
        paymentMethod: method,
        idempotencyKey,
        notes: notesVal,
      });

      markOnline();
      setRecordModalVisible(false);
      await loadGroupPool(selectedGroupId || undefined);
      showToast(t.contributionsScreen.toastPaymentRecorded);
    } catch (err) {
      if (isOfflineNetworkError(err) && authUserId) {
        await enqueueOperation({
          operationId: `sync_${idempotencyKey}`,
          entityType: 'CONTRIBUTION_PAYMENT',
          label: getContributorName(targetContribution),
          amountMinor,
          currency: targetCurr,
          payload: {
            contributionId: targetContribution.id,
            amount: amountMinor,
            currency: targetCurr,
            paymentMethod: method,
            paidAt,
            ...(notesVal ? { notes: notesVal } : {}),
            idempotencyKey,
          },
        });

        setRecordModalVisible(false);
        showToast(
          lang === 'fr'
            ? 'Hors ligne : paiement enregistré dans la file de synchronisation.'
            : 'Offline: contribution payment saved to sync queue.',
        );
        return;
      }

      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer le paiement.'
            : 'Unable to record contribution payment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingContribution(null);
    setSelectedContributorId(activeMembers[0]?.userId || null);
    setTargetAmountInput('');
    setTargetNotes('');
    setCreateModalVisible(true);
  };

  const handleOpenEditTarget = (item: ContributionRecord) => {
    setEditingContribution(item);
    setSelectedContributorId(item.contributorId);
    const curr = item.currency || groupCurrency;
    const major = fromMinorUnits(item.expectedAmount, curr);
    setTargetAmountInput(major > 0 ? String(major) : '');
    setTargetNotes(item.notes || '');
    setCreateModalVisible(true);
  };

  const handleCreateTarget = async () => {
    if (!selectedGroupId || (!editingContribution && !selectedContributorId) || submitting) {
      return;
    }
    const targetCurr = editingContribution?.currency || groupCurrency;
    const amountNum = parseFloat(targetAmountInput.replace(/[^0-9.]/g, '')) || 0;
    const amountMinor = amountNum > 0 ? toMinorUnits(amountNum, targetCurr) : 0;
    if (amountMinor < 1) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    setSubmitting(true);
    try {
      if (editingContribution) {
        await contributionsApi.update(editingContribution.id, {
          expectedAmount: amountMinor,
          notes: targetNotes.trim(),
        });
      } else {
        await contributionsApi.create({
          groupId: selectedGroupId,
          contributorId: selectedContributorId as string,
          expectedAmount: amountMinor,
          currency: groupCurrency,
          notes: targetNotes.trim() || undefined,
        });
      }
      const wasEdit = Boolean(editingContribution);
      setEditingContribution(null);
      setCreateModalVisible(false);
      await loadGroupPool(selectedGroupId);
      showToast(
        wasEdit
          ? lang === 'fr'
            ? 'Objectif de cotisation mis à jour.'
            : 'Contribution target updated.'
          : lang === 'fr'
            ? 'Objectif de cotisation créé.'
            : 'Contribution target created.'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer la cotisation.'
            : 'Unable to save contribution target.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteContribution = (item: ContributionRecord) => {
    if (!canManageGroup || submitting || item.totalPaid > 0) return;
    Alert.alert(
      lang === 'fr' ? 'Supprimer la cotisation ?' : 'Delete Contribution Target?',
      lang === 'fr'
        ? `Supprimer l’objectif de ${getContributorName(item)} ?`
        : `Remove expected contribution target for ${getContributorName(item)}?`,
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              await contributionsApi.remove(item.id);
              await loadGroupPool(selectedGroupId || undefined);
              showToast(
                lang === 'fr'
                  ? 'Objectif de cotisation supprimé.'
                  : 'Contribution target deleted.',
              );
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Impossible de supprimer la cotisation.'
                    : 'Unable to delete contribution target.',
              );
            } finally {
              setSubmitting(false);
            }
          },
        },
      ],
    );
  };

  const handleSendReminder = async (item: ContributionRecord) => {
    const rateCheck = RateLimiter.check('send_contribution_reminder');
    if (!rateCheck.allowed) {
      showToast(
        t.contributionsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }
    RateLimiter.record('send_contribution_reminder', true);

    const memberName = getContributorName(item);
    const formattedOutstanding = formatMinorUnits(
      item.outstanding,
      item.currency || groupCurrency
    );
    const grpName = groupDetails?.name || 'SharedWallet';

    try {
      await Share.share({
        message:
          lang === 'fr'
            ? `Bonjour ${memberName}, rappel amical pour votre cotisation restante de ${formattedOutstanding} dans « ${grpName} » sur SharedWallet.`
            : `Hi ${memberName}, friendly reminder for your outstanding ${formattedOutstanding} contribution in "${grpName}" on SharedWallet.`,
        title: t.contributionsScreen.title,
      });
    } catch {
      // User dismissed share sheet
    }
    showToast(`${t.contributionsScreen.toastReminderSent} (${memberName})`);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return { label: t.contributionsScreen.statusPaid, bg: '#E8F5E9', text: '#2E7D32' };
      case 'PARTIAL':
        return { label: t.contributionsScreen.statusPartial, bg: '#FFF3E0', text: '#E65100' };
      case 'OVERDUE':
        return { label: t.contributionsScreen.statusOverdue, bg: '#FFEBEE', text: '#C62828' };
      case 'CANCELLED':
        return {
          label: lang === 'fr' ? 'Annulée' : 'Cancelled',
          bg: '#ECEFF1',
          text: '#546E7A',
        };
      case 'PENDING':
      default:
        return { label: t.contributionsScreen.statusNotPaid, bg: '#ECEFF1', text: '#546E7A' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.contributionsScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.headerTitle}>{t.contributionsScreen.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={getGroupImage(groupDetails?.type)}
                style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={styles.headerSub} numberOfLines={1}>
                {groupDetails?.name || t.groups.tabMyGroups}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencySelector}
            accessibilityLabel="Select Base Currency"
          >
            <Text style={styles.currencyFlag}>{currency.flag}</Text>
            <Text style={styles.currencyCode}>{currency.code}</Text>
          </Pressable>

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

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {/* ── Group Switcher Pills (if multiple groups) ── */}
        {groups.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.groupStrip}
          >
            {groups.map((g) => {
              const isSelected = g.id === selectedGroupId;
              return (
                <Pressable
                  key={g.id}
                  style={[styles.groupChip, isSelected && styles.groupChipActive]}
                  onPress={() => handleSelectGroup(g.id)}
                >
                  <Text style={[styles.groupChipText, isSelected && styles.groupChipTextActive]}>
                    {g.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {loading && !groupDetails ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadGroupPool()}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : !groupDetails ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Image
              source={require('@/assets/images/group.jpeg')}
              style={{ width: 48, height: 48, borderRadius: Radius.lg }}
              resizeMode="cover"
            />
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucun groupe trouvé' : 'No Group Found'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Créez ou rejoignez un groupe pour suivre les cotisations.'
                : 'Create or join a group wallet to track member contributions.'}
            </Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => router.push('/(main)/create-group' as any)}
            >
              <Text style={styles.retryBtnText}>{t.createGroupScreen.createBtn}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* ── Financial Pool Metrics Card (Sections 6 & 8) ── */}
            <View style={[styles.metricsCard, Shadows.sm]}>
              <Text style={styles.metricsSubtitle}>{t.contributionsScreen.subtitle}</Text>

              <View style={styles.metricsGrid}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>{t.contributionsScreen.expectedPool}</Text>
                  <Text style={styles.metricVal}>
                    {formatMinorUnits(expectedTotal, groupCurrency)}
                  </Text>
                </View>

                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>{t.contributionsScreen.collectedPool}</Text>
                  <Text style={[styles.metricVal, { color: '#006E2D' }]}>
                    {formatMinorUnits(collectedTotal, groupCurrency)}
                  </Text>
                </View>

                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>{t.contributionsScreen.outstandingPool}</Text>
                  <Text style={[styles.metricVal, { color: '#B91C1C' }]}>
                    {formatMinorUnits(outstandingTotal, groupCurrency)}
                  </Text>
                </View>
              </View>

              {/* Collection Progress Bar */}
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: `${collectedPercent}%` }]} />
              </View>
              <Text style={styles.progressPercentText}>
                {collectedPercent}% {lang === 'fr' ? 'collecté' : 'collected so far'}
              </Text>

              {/* Core Principle Alert Note from Section 6 */}
              <View style={styles.bufferNoteBox}>
                <Image
                  source={require('@/assets/images/salaire.jpeg')}
                  style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.bufferNoteText}>{t.contributionsScreen.cashBufferNote}</Text>
              </View>
            </View>

            {/* ── Owner/Admin Action: Create Contribution Target ── */}
            {canManageGroup && (
              <Pressable style={styles.newTargetBtn} onPress={handleOpenCreateModal}>
                <Text style={styles.newTargetBtnText}>
                  + {lang === 'fr' ? 'Nouvel Objectif de Cotisation' : 'New Contribution Target'}
                </Text>
              </Pressable>
            )}

            {/* ── Filter Segment Tabs ── */}
            <View style={styles.filterTabsRow}>
              {(['all', 'paid', 'partial', 'overdue'] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <Pressable
                    key={tab}
                    style={[styles.filterTab, isActive && styles.filterTabActive]}
                    onPress={() => setActiveTab(tab)}
                  >
                    <Text style={[styles.filterTabText, isActive && styles.filterTabTextActive]}>
                      {tab === 'all' && t.contributionsScreen.tabAll}
                      {tab === 'paid' && t.contributionsScreen.tabPaid}
                      {tab === 'partial' && t.contributionsScreen.tabPartial}
                      {tab === 'overdue' && t.contributionsScreen.tabOverdue}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* ── Member Contribution Cards ── */}
            {filteredList.length === 0 ? (
              <View style={[styles.emptyCard, Shadows.sm]}>
                <Text style={styles.emptyTitle}>
                  {lang === 'fr' ? 'Aucune cotisation' : 'No Contributions Yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {canManageGroup
                    ? lang === 'fr'
                      ? 'Ajoutez un objectif de cotisation pour commencer la collecte.'
                      : 'Create a contribution target for group members to start collecting.'
                    : lang === 'fr'
                      ? 'Aucune cotisation enregistrée dans cette vue.'
                      : 'No contribution records match this filter yet.'}
                </Text>
              </View>
            ) : (
              <View style={styles.cardsList}>
                {filteredList.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const badge = getStatusBadge(item.status);
                  const remaining = item.outstanding;
                  const progress =
                    item.expectedAmount > 0
                      ? Math.min(100, Math.round((item.totalPaid / item.expectedAmount) * 100))
                      : 0;
                  const itemCurrency = item.currency || groupCurrency;
                  const memberName = getContributorName(item);
                  const initials = getInitials(
                    item.contributor?.firstName,
                    item.contributor?.lastName,
                    memberName.slice(0, 2).toUpperCase() || 'SW'
                  );

                  return (
                    <View key={item.id} style={[styles.memberCard, Shadows.sm]}>
                      <Pressable
                        style={styles.cardHeaderPressable}
                        onPress={() => setExpandedId(isExpanded ? null : item.id)}
                      >
                        <View style={styles.avatarCircle}>
                          <Text style={styles.avatarInitials}>{initials}</Text>
                        </View>

                        <View style={{ flex: 1 }}>
                          <View style={styles.nameBadgeRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {memberName}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                                {badge.label}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.amountProgressRow}>
                            <Text style={styles.paidText}>
                              {formatMinorUnits(item.totalPaid, itemCurrency)}{' '}
                              <Text style={styles.expectedText}>
                                / {formatMinorUnits(item.expectedAmount, itemCurrency)}
                              </Text>
                            </Text>
                            {remaining > 0 && (
                              <Text style={styles.remainingText}>
                                {lang === 'fr' ? 'Reste :' : 'Arrears:'}{' '}
                                {formatMinorUnits(remaining, itemCurrency)}
                              </Text>
                            )}
                          </View>

                          {/* Progress Bar */}
                          <View style={styles.itemProgressBg}>
                            <View
                              style={[
                                styles.itemProgressFill,
                                {
                                  width: `${progress}%`,
                                  backgroundColor:
                                    item.status === 'PAID' ? '#006E2D' : '#E65100',
                                },
                              ]}
                            />
                          </View>
                        </View>

                        <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
                      </Pressable>

                      {/* Card Actions (Record Payment / Remind) */}
                      <View style={styles.cardActionsRow}>
                        {remaining > 0 ? (
                          <>
                            <Pressable
                              style={styles.recordPaymentBtn}
                              onPress={() => handleOpenRecordModal(item)}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Image
                                  source={require('@/assets/images/Reglement.jpeg')}
                                  style={{
                                    width: 14,
                                    height: 14,
                                    borderRadius: Radius.xs,
                                    marginRight: 4,
                                  }}
                                  resizeMode="contain"
                                />
                                <Text style={styles.recordPaymentBtnText}>
                                  {t.contributionsScreen.recordPaymentBtn}
                                </Text>
                              </View>
                            </Pressable>

                            <Pressable
                              style={styles.remindBtn}
                              onPress={() => handleSendReminder(item)}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <Image
                                  source={require('@/assets/images/notification.jpg')}
                                  style={{
                                    width: 14,
                                    height: 14,
                                    borderRadius: Radius.full,
                                    marginRight: 4,
                                  }}
                                  resizeMode="cover"
                                />
                                <Text style={styles.remindBtnText}>
                                  {t.contributionsScreen.remindBtn}
                                </Text>
                              </View>
                            </Pressable>
                          </>
                        ) : (
                          <View style={styles.settledRow}>
                            <Text style={styles.settledText}>
                              {lang === 'fr' ? 'Quote-part réglée' : 'Quota fully satisfied'}
                            </Text>
                          </View>
                        )}
                      </View>

                      {canManageGroup && (
                        <View style={styles.adminTargetRow}>
                          <Pressable
                            style={styles.adminTargetEditBtn}
                            onPress={() => handleOpenEditTarget(item)}
                            disabled={submitting}
                          >
                            <Text style={styles.adminTargetEditText}>
                              {lang === 'fr' ? 'Modifier objectif' : 'Edit Target'}
                            </Text>
                          </Pressable>
                          {item.totalPaid === 0 && (
                            <Pressable
                              style={styles.adminTargetDelBtn}
                              onPress={() => handleDeleteContribution(item)}
                              disabled={submitting}
                            >
                              <Text style={styles.adminTargetDelText}>
                                {lang === 'fr' ? 'Supprimer' : 'Delete'}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      )}

                      {/* Expandable Installment Payment History */}
                      {isExpanded && (
                        <View style={styles.installmentsBox}>
                          <Text style={styles.installmentsTitle}>
                            {t.contributionsScreen.installmentsTitle} ({item.payments.length})
                          </Text>

                          {item.payments.length === 0 ? (
                            <Text style={styles.noInstallmentsText}>
                              {lang === 'fr'
                                ? 'Aucun paiement enregistré à ce jour.'
                                : 'No payments logged yet.'}
                            </Text>
                          ) : (
                            item.payments.map((inst) => {
                              const recordedByName =
                                [inst.recordedBy?.firstName, inst.recordedBy?.lastName]
                                  .filter(Boolean)
                                  .join(' ')
                                  .trim() || 'Member';
                              return (
                                <View key={inst.id} style={styles.installmentRow}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.installmentDate}>
                                      {formatRelativeDate(inst.paidAt, lang)}
                                    </Text>
                                    <Text style={styles.installmentMethod}>
                                      {inst.paymentMethod} • {lang === 'fr' ? 'par' : 'by'}{' '}
                                      {recordedByName}
                                    </Text>
                                    <Text style={styles.installmentIdem}>
                                      {inst.idempotencyKey || inst.id}
                                    </Text>
                                  </View>
                                  <Text style={styles.installmentAmount}>
                                    +{formatMinorUnits(inst.amount, inst.currency || itemCurrency)}
                                  </Text>
                                </View>
                              );
                            })
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Record Payment Modal ── */}
      <Modal visible={recordModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.contributionsScreen.modalRecordTitle}</Text>
            <Text style={styles.modalSub}>
              {targetContribution ? getContributorName(targetContribution) : ''}
            </Text>

            {/* Amount Input */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.amountPaidLabel}</Text>
            <View style={styles.modalInputRow}>
              <View style={styles.modalCurrencyBox}>
                <Text style={styles.modalCurrencyText}>
                  {targetContribution?.currency || groupCurrency}
                </Text>
              </View>
              <TextInput
                style={styles.modalInput}
                value={paymentAmountInput}
                onChangeText={setPaymentAmountInput}
                keyboardType="numeric"
                placeholder={t.contributionsScreen.amountPaidPlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>

            {/* Payment Method Selector */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.methodLabel}</Text>
            <View style={styles.methodChoicesRow}>
              {(['cash', 'momo', 'bank'] as const).map((m) => {
                const isSelected = paymentMethod === m;
                return (
                  <Pressable
                    key={m}
                    style={[styles.methodChoiceBtn, isSelected && styles.methodChoiceBtnActive]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text
                      style={[
                        styles.methodChoiceText,
                        isSelected && styles.methodChoiceTextActive,
                      ]}
                    >
                      {m === 'cash' && t.contributionsScreen.methodCash}
                      {m === 'momo' && t.contributionsScreen.methodMomo}
                      {m === 'bank' && t.contributionsScreen.methodBank}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Notes */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.notesLabel}</Text>
            <TextInput
              style={styles.modalNotesInput}
              value={paymentNotes}
              onChangeText={setPaymentNotes}
              placeholder={t.contributionsScreen.notesPlaceholder}
              placeholderTextColor={Colors.OUTLINE}
            />

            {/* Modal Actions */}
            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setRecordModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, submitting && { opacity: 0.65 }]}
                onPress={handleSavePayment}
                disabled={submitting}
              >
                <Text style={styles.modalSaveText}>{t.contributionsScreen.savePaymentBtn}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Create Target Modal (OWNER/ADMIN) ── */}
      <Modal visible={createModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>
              {editingContribution
                ? lang === 'fr'
                  ? 'Modifier l’objectif'
                  : 'Edit Contribution Target'
                : lang === 'fr'
                  ? 'Nouvel Objectif'
                  : 'New Contribution Target'}
            </Text>
            <Text style={styles.modalSub}>
              {editingContribution
                ? getContributorName(editingContribution)
                : groupDetails?.name}
            </Text>

            {!editingContribution && (
              <>
                <Text style={styles.modalFieldLabel}>
                  {lang === 'fr' ? 'Membre' : 'Member'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, marginVertical: 4 }}
                >
                  {activeMembers.map((m) => {
                    const name =
                      [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() ||
                      m.user.email ||
                      'Member';
                    const selected = m.userId === selectedContributorId;
                    return (
                      <Pressable
                        key={m.id}
                        style={[styles.memberPickerChip, selected && styles.memberPickerChipActive]}
                        onPress={() => setSelectedContributorId(m.userId)}
                      >
                        <Text
                          style={[
                            styles.methodChoiceText,
                            selected && styles.methodChoiceTextActive,
                          ]}
                        >
                          {name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.expectedPool}</Text>
            <View style={styles.modalInputRow}>
              <View style={styles.modalCurrencyBox}>
                <Text style={styles.modalCurrencyText}>
                  {editingContribution?.currency || groupCurrency}
                </Text>
              </View>
              <TextInput
                style={styles.modalInput}
                value={targetAmountInput}
                onChangeText={setTargetAmountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>

            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.notesLabel}</Text>
            <TextInput
              style={styles.modalNotesInput}
              value={targetNotes}
              onChangeText={setTargetNotes}
              placeholder={t.contributionsScreen.notesPlaceholder}
              placeholderTextColor={Colors.OUTLINE}
            />

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setCreateModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, submitting && { opacity: 0.65 }]}
                onPress={handleCreateTarget}
                disabled={submitting}
              >
                <Text style={styles.modalSaveText}>{t.personalWalletScreen.saveBtn}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Toast ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="groups" />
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
  headerSub: {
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  metricsCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  metricsSubtitle: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  metricCol: {
    flex: 1,
  },
  metricLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  metricVal: {
    ...Typography.labelLg,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 4,
    marginTop: Spacing.sm,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.PRIMARY,
    borderRadius: 4,
  },
  progressPercentText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    textAlign: 'right',
  },
  bufferNoteBox: {
    backgroundColor: '#FFF8E1',
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
  },
  bufferNoteText: {
    fontSize: 11,
    color: '#8D6E63',
    lineHeight: 16,
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: 3,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  filterTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  filterTabText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
    fontSize: 11,
  },
  filterTabTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '800',
  },
  cardsList: {
    gap: Spacing.sm,
  },
  memberCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  cardHeaderPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '800',
  },
  nameBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  memberName: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  amountProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
  },
  paidText: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  expectedText: {
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '400',
  },
  remainingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  itemProgressBg: {
    height: 6,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 3,
    marginTop: 4,
    overflow: 'hidden',
  },
  itemProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  chevron: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  recordPaymentBtn: {
    flex: 1,
    backgroundColor: Colors.PRIMARY,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  recordPaymentBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  remindBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  remindBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
  },
  settledRow: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  settledText: {
    ...Typography.labelSm,
    color: '#006E2D',
    fontWeight: '700',
  },
  installmentsBox: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
    gap: Spacing.xs,
  },
  installmentsTitle: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  noInstallmentsText: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    fontStyle: 'italic',
  },
  installmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  installmentDate: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  installmentMethod: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  installmentIdem: {
    fontSize: 9,
    color: Colors.OUTLINE,
    fontFamily: 'monospace',
  },
  installmentAmount: {
    ...Typography.labelMd,
    color: '#006E2D',
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  modalTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
  },
  modalSub: {
    ...Typography.bodySm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  modalFieldLabel: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginTop: 4,
  },
  modalInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    overflow: 'hidden',
  },
  modalCurrencyBox: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  modalCurrencyText: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  modalInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  methodChoicesRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  methodChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  methodChoiceBtnActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  methodChoiceText: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  adminTargetRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.xs,
    marginTop: 6,
  },
  adminTargetEditBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  adminTargetEditText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  adminTargetDelBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.ERROR_CONTAINER,
  },
  adminTargetDelText: {
    ...Typography.labelSm,
    color: Colors.ON_ERROR_CONTAINER,
    fontWeight: '700',
  },
  methodChoiceTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  modalNotesInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  modalCancelText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
  },
  modalSaveText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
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
  emptyCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    textAlign: 'center',
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  groupStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  groupChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  groupChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  groupChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  groupChipTextActive: {
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  newTargetBtn: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderRadius: Radius.lg,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  newTargetBtnText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  memberPickerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  memberPickerChipActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderColor: Colors.PRIMARY,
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
