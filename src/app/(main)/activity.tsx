import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError } from '@/services/api';
import {
  ActivityFeedItem,
  GroupRecord,
  dashboardApi,
  groupsApi,
  usersApi,
} from '@/services/backend';
import { formatRelativeDate, getActivityImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type ActivityFilter = 'all' | 'expense' | 'settlement' | 'contribution' | 'member';

export default function ActivityFeedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatMinorUnits, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<ActivityFilter>('all');
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(paramGroupId || 'all');
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [totalEvents, setTotalEvents] = useState(0);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const selectedGroupIdRef = useRef<string>(paramGroupId || 'all');
  const lastParamGroupRef = useRef<string | undefined>(paramGroupId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const loadActivity = useCallback(
    async (explicitGroupId?: string, explicitTab?: ActivityFilter) => {
      try {
        setErrorMsg(null);
        const [allGroups, dashRes, meRes] = await Promise.all([
          groupsApi.list(),
          dashboardApi.getDashboard().catch(() => null),
          usersApi.getMe().catch(() => null),
        ]);

        setGroups(allGroups);
        if (dashRes) {
          setPendingApprovalsCount(dashRes.pendingApprovalsCount);
        }
        if (meRes?.id) {
          setCurrentUserId(meRes.id);
        }

        if (paramGroupId && lastParamGroupRef.current !== paramGroupId) {
          lastParamGroupRef.current = paramGroupId;
          selectedGroupIdRef.current = allGroups.some((g) => g.id === paramGroupId)
            ? paramGroupId
            : 'all';
        }

        let effectiveGroupId = explicitGroupId ?? selectedGroupIdRef.current;
        if (
          effectiveGroupId !== 'all' &&
          !allGroups.some((g) => g.id === effectiveGroupId)
        ) {
          effectiveGroupId = 'all';
        }

        selectedGroupIdRef.current = effectiveGroupId;
        setSelectedGroupId(effectiveGroupId);

        const tabToFetch = explicitTab ?? activeTab;
        const activityRes = await dashboardApi.getActivity({
          groupId: effectiveGroupId !== 'all' ? effectiveGroupId : undefined,
          type: tabToFetch,
          page: 1,
          limit: 50,
        });

        setActivities(activityRes.data);
        setTotalEvents(activityRes.meta.total);
        setLastSyncedAt(new Date());
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger le flux d’activité.'
              : 'Unable to load activity feed.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, lang, paramGroupId]
  );

  useFocusEffect(
    useCallback(() => {
      loadActivity();
    }, [loadActivity])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadActivity();
  }, [loadActivity]);

  const handleSelectTab = (nextTab: ActivityFilter) => {
    setActiveTab(nextTab);
    setLoading(true);
    loadActivity(selectedGroupIdRef.current, nextTab);
  };

  const handleCycleGroup = () => {
    if (groups.length === 0) return;
    let nextId = 'all';
    if (selectedGroupId === 'all') {
      nextId = groups[0].id;
    } else {
      const idx = groups.findIndex((g) => g.id === selectedGroupId);
      nextId = idx >= 0 && idx + 1 < groups.length ? groups[idx + 1].id : 'all';
    }
    selectedGroupIdRef.current = nextId;
    setSelectedGroupId(nextId);
    setLoading(true);
    loadActivity(nextId, activeTab);
  };

  const filteredItems = activities.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const actorName = [item.actor?.firstName, item.actor?.lastName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const hay = `${item.description} ${item.category} ${item.groupName} ${actorName} ${item.referenceId}`.toLowerCase();
    return hay.includes(q);
  });

  const handleExport = async (type: 'csv' | 'pdf') => {
    const rateCheck = RateLimiter.check('export_activity');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('export_activity', true);

    const lines = filteredItems.slice(0, 30).map((item) => {
      const actorName =
        [item.actor?.firstName, item.actor?.lastName].filter(Boolean).join(' ').trim() ||
        'Member';
      const amt =
        item.amount !== null ? formatMinorUnits(item.amount, item.currency) : '-';
      if (type === 'csv') {
        return `"${item.createdAt}","${item.type}","${item.groupName}","${actorName}","${amt}","${item.status}","${item.description.replace(/"/g, '""')}"`;
      }
      return `${formatRelativeDate(item.createdAt, lang)} | ${item.groupName} | ${actorName} | ${item.category} | ${amt} (${item.status})`;
    });

    const header =
      type === 'csv'
        ? 'date,type,group,actor,amount,status,description\n'
        : `SharedWallet Activity Summary (${filteredItems.length})\n\n`;

    try {
      await Share.share({
        message: header + lines.join('\n'),
        title: t.activityFeed.title,
      });
      showToast(
        lang === 'fr'
          ? `Rapport ${type.toUpperCase()} prêt au partage !`
          : `${type.toUpperCase()} report ready to share!`
      );
    } catch {
      showToast(
        lang === 'fr'
          ? `Export ${type.toUpperCase()} prêt.`
          : `${type.toUpperCase()} export ready.`
      );
    }
  };

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const yesterdayDate = new Date(startOfYesterday);

  const todayItems = filteredItems.filter(
    (i) => new Date(i.createdAt).getTime() >= startOfToday
  );
  const yesterdayItems = filteredItems.filter((i) => {
    const ms = new Date(i.createdAt).getTime();
    return ms >= startOfYesterday && ms < startOfToday;
  });
  const earlierItems = filteredItems.filter(
    (i) => new Date(i.createdAt).getTime() < startOfYesterday
  );

  const formatDayLabel = (d: Date) =>
    d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case 'PENDING_APPROVAL':
      case 'PENDING':
        return {
          bg: Colors.TERTIARY_FIXED,
          color: Colors.ON_TERTIARY_FIXED,
          label: lang === 'fr' ? 'En attente' : 'Pending',
        };
      case 'REJECTED':
      case 'CANCELLED':
        return {
          bg: '#FFEBEE',
          color: '#C62828',
          label: lang === 'fr' ? 'Rejetée' : 'Rejected',
        };
      case 'APPROVED':
      case 'COMPLETED':
      case 'PAID':
        return {
          bg: Colors.SECONDARY_CONTAINER,
          color: Colors.ON_SECONDARY_CONTAINER,
          label: status,
        };
      case 'PARTIAL':
        return {
          bg: Colors.PRIMARY_FIXED,
          color: Colors.ON_PRIMARY_FIXED,
          label: status,
        };
      default:
        return {
          bg: Colors.SURFACE_CONTAINER,
          color: Colors.ON_SURFACE_VARIANT,
          label: status,
        };
    }
  };

  const getActivityTitle = (item: ActivityFeedItem, actorName: string) => {
    switch (item.type) {
      case 'expense':
        return lang === 'fr'
          ? `${actorName} a ajouté une dépense`
          : `${actorName} added an expense`;
      case 'settlement':
        return lang === 'fr'
          ? `${actorName} a réglé un solde`
          : `${actorName} settled up`;
      case 'contribution':
        return lang === 'fr'
          ? `${actorName} a cotisé`
          : `${actorName} contributed`;
      case 'member':
        return lang === 'fr'
          ? `${actorName} a rejoint le groupe`
          : `${actorName} joined the group`;
    }
  };

  const selectedGroupObj = groups.find((g) => g.id === selectedGroupId) || null;
  const lastSyncLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  const renderActivityCard = (item: ActivityFeedItem) => {
    const actorName =
      [item.actor?.firstName, item.actor?.lastName].filter(Boolean).join(' ').trim() ||
      'Member';
    const isYou = Boolean(currentUserId && item.actor?.id === currentUserId);
    const initials = getInitials(
      item.actor?.firstName,
      item.actor?.lastName,
      actorName.slice(0, 2).toUpperCase() || 'SW'
    );
    const badge = getStatusBadgeStyle(item.status);
    const formattedAmount =
      item.amount !== null
        ? `${item.type === 'contribution' ? '+' : ''}${formatMinorUnits(item.amount, item.currency)}`
        : null;
    const amountColor =
      item.type === 'contribution'
        ? Colors.PRIMARY
        : item.type === 'settlement'
          ? Colors.SECONDARY
          : Colors.ON_SURFACE;

    return (
      <View key={item.id} style={[styles.activityCard, Shadows.sm]}>
        {/* Top: Avatar, Title & Time */}
        <View style={styles.cardHeader}>
          <View style={styles.actorRow}>
            <View
              style={[
                styles.actorAvatarCircle,
                isYou
                  ? { backgroundColor: Colors.PRIMARY_FIXED }
                  : { backgroundColor: Colors.SURFACE_CONTAINER_HIGH },
              ]}
            >
              <Text
                style={[
                  styles.actorInitials,
                  isYou ? { color: Colors.ON_PRIMARY_FIXED } : { color: Colors.PRIMARY },
                ]}
              >
                {initials}
              </Text>
            </View>

            <View style={styles.actorInfo}>
              <View style={styles.actorTitleRow}>
                <Text style={styles.actorTitleText} numberOfLines={1}>
                  {getActivityTitle(item, actorName)}
                </Text>
                {isYou && (
                  <View style={styles.youBadge}>
                    <Text style={styles.youBadgeText}>
                      {lang === 'fr' ? 'Vous' : 'You'}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.actorSubText} numberOfLines={1}>
                {item.groupName}
              </Text>
            </View>
          </View>

          <Text style={styles.timeText}>{formatRelativeDate(item.createdAt, lang)}</Text>
        </View>

        {/* Inner Card Details Box */}
        <View style={styles.cardDetailBox}>
          <View style={styles.detailTopRow}>
            <View style={styles.categoryTitleGroup}>
              <Image
                source={getActivityImage(item.type, item.category)}
                style={{ width: 18, height: 18, borderRadius: Radius.xs, marginRight: Spacing.xs }}
                resizeMode="contain"
              />
              <Text style={styles.categoryTitleText}>{item.category}</Text>
            </View>
            {formattedAmount && (
              <Text style={[styles.cardAmount, { color: amountColor }]}>
                {formattedAmount}
              </Text>
            )}
          </View>

          <Text style={styles.descriptionText}>{item.description}</Text>

          <View style={styles.detailBottomRow}>
            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.badgeLabel, { color: badge.color }]}>{badge.label}</Text>
            </View>
            <Text style={styles.groupMetaText}>{item.groupName}</Text>
          </View>
        </View>

        {/* Footer Link if Expense */}
        {item.type === 'expense' && (
          <View style={styles.cardFooter}>
            <Text style={styles.idText}>ID: {item.referenceId.slice(0, 8)}</Text>
            <Pressable
              style={styles.viewDetailsBtn}
              onPress={() =>
                router.push(`/(main)/expense-details?expenseId=${item.referenceId}` as any)
              }
            >
              <Text style={styles.viewDetailsText}>{t.activityFeed.viewDetails}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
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
            onPress={openCurrencySelector}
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

          {/* User Profile Avatar */}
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
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {/* ── Screen Header & Live Sync Status ── */}
        <View style={styles.screenHeader}>
          <View style={styles.syncStatusRow}>
            <View style={styles.syncIndicator}>
              <View style={styles.pulsingSyncDot} />
              <Text style={styles.syncStatusText}>{t.activityFeed.syncActive}</Text>
            </View>
            <View style={styles.syncTimeRow}>
              <Image
                source={require('@/assets/images/cloud.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 7, marginRight: 4 }}
                resizeMode="cover"
              />
              <Text style={styles.syncTimeText}>{lastSyncLabel}</Text>
            </View>
          </View>

          <View style={styles.titleSection}>
            <Text style={styles.screenTitle}>{t.activityFeed.title}</Text>
            <Text style={styles.screenTitleSub}>
              {lang === 'en' ? 'Flux d’Activité' : 'Activity Feed'}
            </Text>
            <Text style={styles.subtitleText}>{t.activityFeed.subtitle}</Text>
          </View>
        </View>

        {/* ── Quick Pending Approvals Callout Banner ── */}
        {pendingApprovalsCount > 0 && (
          <Pressable
            style={[styles.approvalsCallout, Shadows.sm]}
            onPress={() => router.push('/(main)/approvals' as any)}
          >
            <View style={styles.approvalsCalloutLeft}>
              <View style={styles.approvalsIconWrap}>
                <Image
                  source={require('@/assets/images/notification.jpg')}
                  style={{ width: 22, height: 22, borderRadius: Radius.full }}
                  resizeMode="cover"
                />
              </View>
              <View>
                <Text style={styles.approvalsCalloutTitle}>
                  {t.activityFeed.pendingApprovalsBanner} ({pendingApprovalsCount})
                </Text>
                <Text style={styles.approvalsCalloutSub}>
                  {lang === 'en'
                    ? 'Review & settle shared expenses'
                    : 'Examinez et validez les dépenses'}
                </Text>
              </View>
            </View>
            <View style={styles.approvalsCalloutBtn}>
              <Text style={styles.approvalsCalloutBtnText}>{t.activityFeed.reviewBtn}</Text>
            </View>
          </Pressable>
        )}

        {/* ── Filter & Segmentation Pills ── */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryPillsRow}
          >
            <Pressable
              style={[styles.catPill, activeTab === 'all' && styles.catPillActive]}
              onPress={() => handleSelectTab('all')}
            >
              <Text style={[styles.catPillText, activeTab === 'all' && styles.catPillTextActive]}>
                {t.activityFeed.tabAll}
              </Text>
              <View style={[styles.catPillCount, activeTab === 'all' && styles.catPillCountActive]}>
                <Text
                  style={[
                    styles.catPillCountText,
                    activeTab === 'all' && styles.catPillCountTextActive,
                  ]}
                >
                  {totalEvents}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'expense' && styles.catPillActive]}
              onPress={() => handleSelectTab('expense')}
            >
              <Text
                style={[styles.catPillText, activeTab === 'expense' && styles.catPillTextActive]}
              >
                {t.activityFeed.tabExpenses}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'contribution' && styles.catPillActive]}
              onPress={() => handleSelectTab('contribution')}
            >
              <Text
                style={[
                  styles.catPillText,
                  activeTab === 'contribution' && styles.catPillTextActive,
                ]}
              >
                {t.contributionsScreen.title}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'settlement' && styles.catPillActive]}
              onPress={() => handleSelectTab('settlement')}
            >
              <Text
                style={[
                  styles.catPillText,
                  activeTab === 'settlement' && styles.catPillTextActive,
                ]}
              >
                {t.activityFeed.tabSettlements}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'member' && styles.catPillActive]}
              onPress={() => handleSelectTab('member')}
            >
              <Text
                style={[styles.catPillText, activeTab === 'member' && styles.catPillTextActive]}
              >
                {t.activityFeed.tabMembers}
              </Text>
            </Pressable>
          </ScrollView>

          {/* Secondary Group Selector & Search Bar */}
          <View style={[styles.groupSelectorBar, Shadows.sm]}>
            <Pressable style={styles.groupSelectorBtn} onPress={handleCycleGroup}>
              <Image
                source={require('@/assets/images/group.jpeg')}
                style={{ width: 18, height: 18, borderRadius: Radius.xs, marginRight: Spacing.xs }}
                resizeMode="contain"
              />
              <Text style={styles.groupSelectorText} numberOfLines={1}>
                {lang === 'fr' ? 'Filtre : ' : 'Filter: '}
                <Text style={{ fontWeight: '700' }}>
                  {selectedGroupObj
                    ? selectedGroupObj.name
                    : `${lang === 'fr' ? 'Tous' : 'All Groups'} (${groups.length})`}
                </Text>
              </Text>
              <Text style={styles.groupSelectorDropdown}>▼</Text>
            </Pressable>

            <View style={styles.groupToolBtns}>
              <Pressable
                style={styles.toolIconBtn}
                onPress={() => setShowSearch((v) => !v)}
                accessibilityLabel="Search activities"
              >
                <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                  {lang === 'fr' ? 'Rech.' : 'Search'}
                </Text>
              </Pressable>
              <Pressable
                style={styles.toolIconBtn}
                onPress={() =>
                  router.push(
                    (selectedGroupId !== 'all'
                      ? `/(main)/balances?groupId=${selectedGroupId}`
                      : '/(main)/balances') as any
                  )
                }
                accessibilityLabel="View Balances"
              >
                <Image
                  source={require('@/assets/images/Reglement.jpeg')}
                  style={{ width: 18, height: 18, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </Pressable>
            </View>
          </View>

          {/* Search Input Bar */}
          {showSearch && (
            <View style={styles.searchBarWrap}>
              <TextInput
                style={styles.searchInput}
                placeholder={
                  lang === 'fr' ? 'Rechercher des activités...' : 'Search activities...'
                }
                placeholderTextColor={Colors.OUTLINE}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery('')}>
                  <Text style={{ fontSize: 13, color: Colors.OUTLINE, fontWeight: '700' }}>
                    {lang === 'fr' ? 'Effacer' : 'Clear'}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {loading && activities.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadActivity()}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Image
              source={require('@/assets/images/Shared-Logo.jpeg')}
              style={{ width: 44, height: 44, borderRadius: Radius.full }}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucune activité' : 'No Activity Yet'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Les dépenses, cotisations et règlements de vos groupes apparaîtront ici.'
                : 'Expenses, contributions, settlements, and member joins will appear here.'}
            </Text>
          </View>
        ) : (
          /* ── Timeline Section ── */
          <View style={styles.timelineSection}>
            {todayItems.length > 0 && (
              <View style={styles.dateGroupWrap}>
                <View style={styles.dateGroupHeader}>
                  <View style={styles.dateGroupDotTitle}>
                    <View style={[styles.dateDot, { backgroundColor: Colors.PRIMARY }]} />
                    <Text style={styles.dateGroupTitle}>{t.activityFeed.today}</Text>
                  </View>
                  <Text style={styles.datePill}>{formatDayLabel(now)}</Text>
                </View>

                <View style={styles.cardsCol}>{todayItems.map(renderActivityCard)}</View>
              </View>
            )}

            {yesterdayItems.length > 0 && (
              <View style={styles.dateGroupWrap}>
                <View style={styles.dateGroupHeader}>
                  <View style={styles.dateGroupDotTitle}>
                    <View style={[styles.dateDot, { backgroundColor: Colors.OUTLINE_VARIANT }]} />
                    <Text style={styles.dateGroupTitle}>{t.activityFeed.yesterday}</Text>
                  </View>
                  <Text style={styles.datePill}>{formatDayLabel(yesterdayDate)}</Text>
                </View>

                <View style={styles.cardsCol}>{yesterdayItems.map(renderActivityCard)}</View>
              </View>
            )}

            {earlierItems.length > 0 && (
              <View style={styles.dateGroupWrap}>
                <View style={styles.dateGroupHeader}>
                  <View style={styles.dateGroupDotTitle}>
                    <View style={[styles.dateDot, { backgroundColor: Colors.OUTLINE_VARIANT }]} />
                    <Text style={styles.dateGroupTitle}>{t.activityFeed.earlier}</Text>
                  </View>
                  <Text style={styles.datePill}>
                    {lang === 'fr' ? 'Historique' : 'History'}
                  </Text>
                </View>

                <View style={styles.cardsCol}>{earlierItems.map(renderActivityCard)}</View>
              </View>
            )}
          </View>
        )}

        {/* ── Tamper-Proof Audit Trail Card ── */}
        <View style={[styles.auditCard, Shadows.sm]}>
          <View style={styles.auditCardHeader}>
            <View style={styles.auditTitleLeft}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 20, height: 20, borderRadius: 10, marginRight: Spacing.xs }}
                resizeMode="cover"
              />
              <Text style={styles.auditCardTitle}>{t.activityFeed.auditTitle}</Text>
            </View>
            <Text style={styles.auditEventCount}>
              {totalEvents} {lang === 'fr' ? 'événements' : 'events'}
            </Text>
          </View>

          <Text style={styles.auditCardDesc}>{t.activityFeed.auditDesc}</Text>

          <View style={styles.auditActionBtnsRow}>
            <Pressable
              style={styles.exportBtn}
              onPress={() => handleExport('csv')}
              accessibilityLabel={t.activityFeed.exportCsv}
            >
              <Text style={styles.exportBtnText}>{t.activityFeed.exportCsv}</Text>
            </Pressable>

            <Pressable
              style={styles.exportBtn}
              onPress={() => handleExport('pdf')}
              accessibilityLabel={t.activityFeed.auditPdf}
            >
              <Text style={styles.exportBtnText}>{t.activityFeed.auditPdf}</Text>
            </Pressable>

            <Pressable
              style={[styles.exportBtn, { backgroundColor: Colors.PRIMARY_FIXED }]}
              onPress={() =>
                router.push(
                  (selectedGroupId !== 'all'
                    ? `/(main)/audit-log?groupId=${selectedGroupId}`
                    : '/(main)/audit-log') as any
                )
              }
              accessibilityLabel="Full Audit Log"
            >
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 7, marginRight: 4 }}
                resizeMode="cover"
              />
              <Text style={[styles.exportBtnText, { color: Colors.PRIMARY }]}>Audit Trail</Text>
            </Pressable>
          </View>

          <View style={styles.idempotentRow}>
            <View style={styles.idempotentDot} />
            <Text style={styles.idempotentText}>{t.activityFeed.offlineSyncText}</Text>
          </View>
        </View>
      </ScrollView>

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="activity" />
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
    backgroundColor: Colors.INVERSE_SURFACE,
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
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  screenHeader: {
    gap: 6,
  },
  syncStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulsingSyncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.SECONDARY,
  },
  syncStatusText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  syncTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  syncTimeText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  titleSection: {
    gap: 2,
    marginTop: 4,
  },
  screenTitle: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: Typography.headlineLg.fontWeight,
    color: Colors.ON_SURFACE,
    letterSpacing: -0.4,
  },
  screenTitleSub: {
    fontSize: Typography.headlineSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  subtitleText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  approvalsCallout: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  approvalsCalloutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  approvalsIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvalsCalloutTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  approvalsCalloutSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.PRIMARY,
    marginTop: 1,
  },
  approvalsCalloutBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  approvalsCalloutBtnText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  filterSection: {
    gap: Spacing.sm,
  },
  categoryPillsRow: {
    gap: 8,
    paddingBottom: 4,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  catPillActive: {
    backgroundColor: Colors.PRIMARY,
  },
  catPillText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  catPillTextActive: {
    color: Colors.ON_PRIMARY,
  },
  catPillCount: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catPillCountActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  catPillCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  catPillCountTextActive: {
    color: Colors.ON_PRIMARY,
  },
  groupSelectorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    padding: 6,
    borderRadius: Radius.xl,
  },
  groupSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.lg,
    flex: 1,
  },
  groupSelectorText: {
    fontSize: Typography.labelMd.fontSize,
    color: Colors.ON_SURFACE,
    flex: 1,
  },
  groupSelectorDropdown: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  groupToolBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 6,
  },
  toolIconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    height: 42,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.bodyMd.fontSize,
    color: Colors.ON_SURFACE,
  },
  timelineSection: {
    gap: Spacing.lg,
  },
  dateGroupWrap: {
    gap: Spacing.sm,
  },
  dateGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateGroupDotTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dateGroupTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  dateGroupSub: {
    fontSize: Typography.bodyMd.fontSize,
    fontWeight: '400',
    color: Colors.ON_SURFACE_VARIANT,
  },
  datePill: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  cardsCol: {
    gap: Spacing.sm,
  },
  activityCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  actorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  actorAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actorInitials: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
  },
  actorInfo: {
    flex: 1,
  },
  actorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actorTitleText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    flexShrink: 1,
  },
  youBadge: {
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  youBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  actorSubText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 1,
  },
  timeText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardDetailBox: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.sm + 2,
    gap: 6,
  },
  detailTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryTitleText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  cardAmount: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
  },
  descriptionText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    fontStyle: 'italic',
  },
  detailBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  badgeIcon: {
    fontSize: 11,
    fontWeight: '700',
  },
  badgeLabel: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
  },
  groupMetaText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  idText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.OUTLINE,
  },
  viewDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailsText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  viewDetailsArrow: {
    fontSize: 14,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  auditCard: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  auditCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  auditTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  auditCardTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  auditEventCount: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  auditCardDesc: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  auditActionBtnsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  exportBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  idempotentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
  },
  idempotentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  idempotentText: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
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
});
