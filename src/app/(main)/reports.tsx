import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';
import Svg, { Circle, G } from 'react-native-svg';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError } from '@/services/api';
import {
  ContributionRecord,
  ExpenseRecord,
  GroupDetailsResponse,
  GroupRecord,
  GroupSummaryReportResponse,
  contributionsApi,
  expensesApi,
  groupsApi,
  reportsApi,
  usersApi,
} from '@/services/backend';
import { getCategoryImage, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

interface LiveMemberStat {
  id: string;
  userId: string;
  name: string;
  role?: string;
  avatarText: string;
  avatarBg: string;
  contributedMinor: number;
  spentMinor: number;
  netMinor: number;
  isYou: boolean;
}

interface LiveCategoryRow {
  key: string;
  name: string;
  image: any;
  pct: number;
  amountMinor: number;
  color: string;
}

const AVATAR_PALETTE = [
  Colors.PRIMARY_FIXED,
  Colors.SECONDARY_FIXED,
  Colors.TERTIARY_FIXED,
  Colors.SURFACE_CONTAINER_HIGH,
];

const CATEGORY_COLORS = [
  Colors.PRIMARY,
  Colors.SECONDARY,
  Colors.TERTIARY,
  Colors.OUTLINE,
];

export default function ReportsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { user } = useUser();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatMinorUnits, openCurrencySelector } = useCurrency();

  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(paramGroupId || null);
  const [periodScope, setPeriodScope] = useState<'all' | 'month'>('all');
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [summaryReport, setSummaryReport] = useState<GroupSummaryReportResponse | null>(null);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState<boolean>(false);

  const selectedGroupIdRef = useRef<string | null>(paramGroupId || null);
  const lastParamGroupRef = useRef<string | undefined>(paramGroupId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
      setToastMsg(null);
    }, 3200);
  };

  const loadReports = useCallback(
    async (explicitGroupId?: string) => {
      try {
        setErrorMsg(null);
        const [allGroups, me] = await Promise.all([
          groupsApi.list(),
          usersApi.getMe().catch(() => null),
        ]);
        setGroups(allGroups);
        if (me?.id) {
          setCurrentUserId(me.id);
        }

        if (paramGroupId && lastParamGroupRef.current !== paramGroupId) {
          lastParamGroupRef.current = paramGroupId;
          selectedGroupIdRef.current = paramGroupId;
        }

        let targetId = explicitGroupId || selectedGroupIdRef.current;
        if (!targetId || !allGroups.some((g) => g.id === targetId)) {
          targetId = allGroups[0]?.id || null;
        }

        selectedGroupIdRef.current = targetId;
        setSelectedGroupId(targetId);

        if (!targetId) {
          setGroupDetails(null);
          setSummaryReport(null);
          setContributions([]);
          setExpenses([]);
          return;
        }

        const [details, summary, contribList, expenseList] = await Promise.all([
          groupsApi.getDetails(targetId),
          reportsApi.getSummary(targetId),
          contributionsApi.listForGroup(targetId).catch(() => [] as ContributionRecord[]),
          expensesApi.listForGroup(targetId).catch(() => [] as ExpenseRecord[]),
        ]);

        setGroupDetails(details);
        setSummaryReport(summary);
        setContributions(contribList);
        setExpenses(expenseList);
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger les rapports financiers.'
              : 'Unable to load financial reports.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lang, paramGroupId]
  );

  useFocusEffect(
    useCallback(() => {
      loadReports();
    }, [loadReports])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadReports();
  }, [loadReports]);

  const handleSelectGroup = (groupId: string) => {
    if (groupId === selectedGroupId) return;
    selectedGroupIdRef.current = groupId;
    setSelectedGroupId(groupId);
    setLoading(true);
    loadReports(groupId);
  };

  const handleCycleGroup = () => {
    if (groups.length <= 1 || !selectedGroupId) return;
    const idx = groups.findIndex((g) => g.id === selectedGroupId);
    const next = groups[(idx + 1) % groups.length];
    if (next) handleSelectGroup(next.id);
  };

  const groupCurrency =
    summaryReport?.baseCurrency ||
    groupDetails?.financials?.currency ||
    groupDetails?.baseCurrency ||
    currency.code;

  const isSameCurrentMonth = (iso?: string | null) => {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  };

  const scopedContributions = useMemo(
    () =>
      periodScope === 'month'
        ? contributions.filter((c) => c.payments?.some((p) => isSameCurrentMonth(p.paidAt)))
        : contributions,
    [contributions, periodScope]
  );

  const scopedExpenses = useMemo(
    () =>
      expenses.filter(
        (e) =>
          e.status !== 'REJECTED' &&
          (periodScope === 'month' ? isSameCurrentMonth(e.expenseDate || e.createdAt) : true)
      ),
    [expenses, periodScope]
  );

  const totalContributedMinor =
    periodScope === 'all' && summaryReport
      ? summaryReport.summary.totalCollected
      : scopedContributions.reduce((acc, c) => acc + c.totalPaid, 0);

  const totalSpentMinor =
    periodScope === 'all' && summaryReport
      ? summaryReport.summary.totalSpent
      : scopedExpenses.reduce((acc, e) => acc + e.amount, 0);

  const netBalanceMinor = totalContributedMinor - totalSpentMinor;

  const pooledCapMinor =
    (groupDetails?.financials?.monthlyBudget ?? 0) > 0
      ? groupDetails!.financials!.monthlyBudget!
      : totalContributedMinor;

  const utilizationPct =
    pooledCapMinor > 0
      ? Math.round((totalSpentMinor / pooledCapMinor) * 1000) / 10
      : 0;
  const remainingBufferMinor = Math.max(0, pooledCapMinor - totalSpentMinor);

  const categories: LiveCategoryRow[] = useMemo(() => {
    if (periodScope === 'all' && summaryReport?.categoryBreakdown?.length) {
      const totalAmt = Math.max(
        1,
        summaryReport.categoryBreakdown.reduce((acc, item) => acc + item.amount, 0)
      );
      return summaryReport.categoryBreakdown.map((item, idx) => {
        const label = item.name || t.addExpense.other;
        const pct =
          typeof item.percentage === 'number'
            ? Math.round(item.percentage)
            : Math.round((item.amount / totalAmt) * 100);
        return {
          key: `${label}-${idx}`,
          name: label,
          image: getCategoryImage(label),
          pct: Math.max(0, pct),
          amountMinor: item.amount,
          color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
        };
      });
    }

    const bucket = new Map<string, { name: string; icon?: string; amountMinor: number }>();
    for (const exp of scopedExpenses) {
      const catName =
        (lang === 'fr' ? exp.category?.nameFr : exp.category?.nameEn) ||
        exp.category?.name ||
        t.addExpense.other;
      const key = exp.categoryId || catName;
      const prev = bucket.get(key) || {
        name: catName,
        icon: exp.category?.icon || undefined,
        amountMinor: 0,
      };
      prev.amountMinor += exp.amount;
      bucket.set(key, prev);
    }

    const sorted = Array.from(bucket.entries()).sort((a, b) => b[1].amountMinor - a[1].amountMinor);
    const totalAmt = Math.max(
      1,
      sorted.reduce((acc, [, v]) => acc + v.amountMinor, 0)
    );
    return sorted.map(([key, v], idx) => ({
      key,
      name: v.name,
      image: getCategoryImage(v.icon || v.name),
      pct: Math.round((v.amountMinor / totalAmt) * 100),
      amountMinor: v.amountMinor,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [lang, periodScope, scopedExpenses, summaryReport, t.addExpense.other]);

  const memberStats: LiveMemberStat[] = useMemo(() => {
    const activeMembers = (groupDetails?.members || []).filter((m) => m.status === 'ACTIVE');
    return activeMembers.map((m, idx) => {
      const fullName =
        [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() ||
        m.user.email ||
        'Member';
      const isYou =
        Boolean(currentUserId && m.userId === currentUserId) ||
        Boolean(
          user?.primaryEmailAddress?.emailAddress &&
            m.user.email?.toLowerCase() === user.primaryEmailAddress.emailAddress.toLowerCase()
        );
      const contributedMinor = scopedContributions
        .filter((c) => c.contributorId === m.userId)
        .reduce((acc, c) => acc + c.totalPaid, 0);
      const spentMinor = scopedExpenses
        .filter((e) => e.paidById === m.userId)
        .reduce((acc, e) => acc + e.amount, 0);

      return {
        id: m.id,
        userId: m.userId,
        name: isYou ? `${fullName} (${lang === 'fr' ? 'Vous' : 'You'})` : fullName,
        role: m.role,
        avatarText: getInitials(m.user.firstName, m.user.lastName, fullName.slice(0, 2).toUpperCase()),
        avatarBg: AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
        contributedMinor,
        spentMinor,
        netMinor: contributedMinor - spentMinor,
        isYou,
      };
    });
  }, [
    currentUserId,
    groupDetails?.members,
    lang,
    scopedContributions,
    scopedExpenses,
    user?.primaryEmailAddress?.emailAddress,
  ]);

  const handleExportPdf = async () => {
    const check = RateLimiter.check('export_reports');
    if (!check.allowed) {
      showToast(t.reports.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_reports', true);

    const groupTitle = groupDetails?.name || 'SharedWallet';
    const catLines = categories
      .map((c) => `- ${c.name}: ${formatMinorUnits(c.amountMinor, groupCurrency)} (${c.pct}%)`)
      .join('\n');
    const memberLines = memberStats
      .map(
        (m) =>
          `- ${m.name}: ${t.reports.contributed} ${formatMinorUnits(m.contributedMinor, groupCurrency)} | ${t.reports.spent} ${formatMinorUnits(m.spentMinor, groupCurrency)} | Net ${formatMinorUnits(m.netMinor, groupCurrency)}`
      )
      .join('\n');

    const reportText = [
      `SharedWallet Financial Report — ${groupTitle}`,
      `${t.reports.totalContributed}: ${formatMinorUnits(totalContributedMinor, groupCurrency)}`,
      `${t.reports.totalSpent}: ${formatMinorUnits(totalSpentMinor, groupCurrency)}`,
      `${t.reports.netBalanceCard}: ${formatMinorUnits(netBalanceMinor, groupCurrency)}`,
      `Utilization: ${utilizationPct}%`,
      '',
      `${t.reports.categoryBreakdown}:`,
      catLines || '-',
      '',
      `${t.reports.memberParticipation}:`,
      memberLines || '-',
    ].join('\n');

    try {
      await Share.share({
        message: reportText,
        title: `SharedWallet Report (${groupTitle})`,
      });
      showToast(t.reports.toastExportPdf);
    } catch {
      showToast(t.reports.toastExportPdf);
    }
  };

  const handleExportCsv = async () => {
    const check = RateLimiter.check('export_reports');
    if (!check.allowed) {
      showToast(t.reports.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_reports', true);

    const groupTitle = groupDetails?.name || 'SharedWallet';
    const header = 'Section,Label,Currency,Amount,SharePct';
    const summaryRows = [
      `Summary,Contributed,${groupCurrency},${totalContributedMinor},100`,
      `Summary,Spent,${groupCurrency},${totalSpentMinor},${utilizationPct}`,
      `Summary,Net,${groupCurrency},${netBalanceMinor},`,
    ];
    const catRows = categories.map(
      (c) => `Category,"${c.name.replace(/"/g, '""')}",${groupCurrency},${c.amountMinor},${c.pct}`
    );
    const csv = [header, ...summaryRows, ...catRows].join('\n');

    try {
      await Share.share({
        message: csv,
        title: `SharedWallet CSV (${groupTitle})`,
      });
      showToast(t.reports.toastExportCsv);
    } catch {
      showToast(t.reports.toastExportCsv);
    }
  };

  // SVG Gauge calculations
  const radius = 54;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;
  const clampedUtilization = Math.min(100, Math.max(0, utilizationPct));
  const strokeDashoffset = circumference - (circumference * clampedUtilization) / 100;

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
              {getInitials(user?.firstName, user?.lastName, 'A')}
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
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.PRIMARY}
            colors={[Colors.PRIMARY]}
          />
        }
      >
        {/* ── Segment Switcher (Summary vs Trends) ── */}
        <View style={styles.segmentContainer}>
          <Pressable style={[styles.segmentTab, styles.segmentTabActive]}>
            <Text style={[styles.segmentTabText, styles.segmentTabTextActive]}>
              {t.reports.segmentSummary}
            </Text>
          </Pressable>
          <Pressable
            style={styles.segmentTab}
            onPress={() =>
              router.push(
                selectedGroupId
                  ? (`/(main)/trends?groupId=${selectedGroupId}` as any)
                  : ('/(main)/trends' as any)
              )
            }
          >
            <Text style={styles.segmentTabText}>{t.reports.segmentTrends}</Text>
          </Pressable>
        </View>

        {/* ── Group Strip (Direct Selection) ── */}
        {groups.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.groupSwitchStrip}
          >
            {groups.map((grp) => {
              const active = grp.id === selectedGroupId;
              return (
                <Pressable
                  key={grp.id}
                  style={[styles.groupSwitchChip, active && styles.groupSwitchChipActive]}
                  onPress={() => handleSelectGroup(grp.id)}
                >
                  <Image
                    source={getGroupImage(grp.type)}
                    style={{ width: 14, height: 14, borderRadius: 3 }}
                    resizeMode="contain"
                  />
                  <Text
                    style={[styles.groupSwitchChipText, active && styles.groupSwitchChipTextActive]}
                    numberOfLines={1}
                  >
                    {grp.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* ── Dual Selector Bar (Group & Period) ── */}
        <View style={styles.dualFilterRow}>
          <Pressable style={styles.filterChip} onPress={handleCycleGroup}>
            <Image
              source={getGroupImage(groupDetails?.type)}
              style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
              resizeMode="contain"
            />
            <Text style={styles.filterChipText} numberOfLines={1}>
              {groupDetails?.name || t.reports.allGroups}
            </Text>
            <Text style={styles.filterChipArrow}>▾</Text>
          </Pressable>

          <Pressable
            style={styles.filterChip}
            onPress={() => setPeriodScope((prev) => (prev === 'all' ? 'month' : 'all'))}
          >
            <Image
              source={require('@/assets/images/salaire.jpeg')}
              style={{ width: 14, height: 14, borderRadius: 7, marginRight: 4 }}
              resizeMode="cover"
            />
            <Text style={styles.filterChipText}>
              {periodScope === 'month'
                ? t.reports.thisMonth
                : lang === 'fr'
                  ? 'Tout l’historique'
                  : 'All Time'}
            </Text>
            <Text style={styles.filterChipArrow}>▾</Text>
          </Pressable>
        </View>

        {errorMsg && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadReports()}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        )}

        {loading && !refreshing && groups.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : groups.length === 0 ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucun groupe disponible' : 'No Group Wallets Yet'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Créez ou rejoignez un portefeuille partagé pour générer des rapports.'
                : 'Create or join a shared wallet group to view live reports.'}
            </Text>
          </View>
        ) : (
          <>
            {/* ── Gradient KPI Card: Net Balance ── */}
            <View style={[styles.kpiCard, Shadows.md]}>
              <View style={styles.kpiTopRow}>
                <Text style={styles.kpiEyebrow}>{t.reports.netBalanceCard}</Text>
                <View style={styles.kpiTag}>
                  <Text style={styles.kpiTagText}>
                    {netBalanceMinor >= 0
                      ? t.reports.netYouAreOwed
                      : lang === 'fr'
                        ? 'Déficit du pot'
                        : 'Pool Deficit'}
                  </Text>
                </View>
              </View>

              <Text style={styles.kpiMainAmount}>
                {netBalanceMinor >= 0 ? '+' : ''}
                {formatMinorUnits(netBalanceMinor, groupCurrency)}
              </Text>

              <View style={styles.kpiDivider} />

              <View style={styles.kpiStatsRow}>
                <View style={styles.kpiStatItem}>
                  <Text style={styles.kpiStatLabel}>{t.reports.totalContributed}</Text>
                  <Text style={styles.kpiStatValue}>
                    {formatMinorUnits(totalContributedMinor, groupCurrency)}
                  </Text>
                </View>
                <View style={styles.kpiStatDivider} />
                <View style={styles.kpiStatItem}>
                  <Text style={styles.kpiStatLabel}>{t.reports.totalSpent}</Text>
                  <Text style={styles.kpiStatValue}>
                    {formatMinorUnits(totalSpentMinor, groupCurrency)}
                  </Text>
                </View>
              </View>
            </View>

            {/* ── Pooled Utilization Gauge Card ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>{t.reports.pooledGaugeTitle}</Text>
                  <Text style={styles.cardSubtitle}>
                    {t.reports.pooledGaugeSub.replace(
                      '{cap}',
                      formatMinorUnits(pooledCapMinor, groupCurrency)
                    )}
                  </Text>
                </View>
                <View style={styles.gaugePercentChip}>
                  <Text style={styles.gaugePercentText}>{utilizationPct}%</Text>
                </View>
              </View>

              {/* Circular SVG Gauge */}
              <View style={styles.gaugeWrap}>
                <Svg width="140" height="140" viewBox="0 0 140 140">
                  <G rotation="-90" origin="70, 70">
                    {/* Background Ring */}
                    <Circle
                      cx="70"
                      cy="70"
                      r={radius}
                      stroke={Colors.SURFACE_CONTAINER_HIGH}
                      strokeWidth={strokeWidth}
                      fill="none"
                    />
                    {/* Active Progress Ring */}
                    <Circle
                      cx="70"
                      cy="70"
                      r={radius}
                      stroke={clampedUtilization > 85 ? Colors.ERROR : Colors.SECONDARY}
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${circumference} ${circumference}`}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </G>
                </Svg>
                <View style={styles.gaugeCenterLabel}>
                  <Text style={styles.gaugeCenterPercent}>{utilizationPct}%</Text>
                  <Text style={styles.gaugeCenterSub}>
                    {lang === 'fr' ? 'Actif' : 'Active'}
                  </Text>
                </View>
              </View>

              <View style={styles.gaugeBufferRow}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 16, height: 16, borderRadius: 8, marginRight: 4 }}
                  resizeMode="cover"
                />
                <Text style={styles.gaugeBufferText}>
                  {t.reports.remainingBuffer.replace(
                    '{amount}',
                    formatMinorUnits(remainingBufferMinor, groupCurrency)
                  )}
                </Text>
              </View>
            </View>

            {/* ── Category Breakdown Card ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>{t.reports.categoryBreakdown}</Text>
                <Text style={styles.categoryCountTag}>
                  {categories.length} {lang === 'fr' ? 'Catégories' : 'Categories'}
                </Text>
              </View>

              {categories.length === 0 ? (
                <Text style={styles.emptySub}>
                  {lang === 'fr'
                    ? 'Aucune dépense enregistrée pour cette période.'
                    : 'No categorized expenses recorded for this period yet.'}
                </Text>
              ) : (
                <>
                  {/* Segmented multi-colored bar */}
                  <View style={styles.categoryBarTrack}>
                    {categories.map((c) => (
                      <View
                        key={c.key}
                        style={[
                          styles.categoryBarSegment,
                          { width: `${Math.max(4, c.pct)}%`, backgroundColor: c.color },
                        ]}
                      />
                    ))}
                  </View>

                  {/* Category List */}
                  <View style={styles.categoryList}>
                    {categories.map((cat) => (
                      <View key={cat.key} style={styles.categoryRow}>
                        <View style={styles.categoryLeft}>
                          <View
                            style={[
                              styles.catIconWrap,
                              { backgroundColor: Colors.SURFACE_CONTAINER_LOW },
                            ]}
                          >
                            <Image
                              source={cat.image}
                              style={{ width: 18, height: 18, borderRadius: Radius.xs }}
                              resizeMode="contain"
                            />
                          </View>
                          <View>
                            <Text style={styles.catName}>{cat.name}</Text>
                            <Text style={styles.catPct}>
                              {cat.pct}% {lang === 'fr' ? 'du total' : 'of pool'}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.catAmount}>
                          {formatMinorUnits(cat.amountMinor, groupCurrency)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </View>

            {/* ── Member Participation & Balances ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>{t.reports.memberParticipation}</Text>
                  <Text style={styles.cardSubtitle}>
                    {t.reports.activeCount.replace('{count}', String(memberStats.length))}
                  </Text>
                </View>
              </View>

              <View style={styles.membersList}>
                {memberStats.map((member) => (
                  <View key={member.id} style={styles.memberCard}>
                    <View style={styles.memberTopRow}>
                      <View style={styles.memberIdentity}>
                        <View style={[styles.memberAvatar, { backgroundColor: member.avatarBg }]}>
                          <Text style={styles.memberAvatarText}>{member.avatarText}</Text>
                        </View>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {member.name}
                        </Text>
                        {member.role && (
                          <View style={styles.roleTag}>
                            <Text style={styles.roleTagText}>{member.role}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.memberNet}>
                        {member.netMinor >= 0 ? '+' : ''}
                        {formatMinorUnits(member.netMinor, groupCurrency)} net
                      </Text>
                    </View>

                    <View style={styles.memberNumbersRow}>
                      <Text style={styles.memberMeta}>
                        {t.reports.contributed}:{' '}
                        <Text style={styles.memberMetaVal}>
                          {formatMinorUnits(member.contributedMinor, groupCurrency)}
                        </Text>
                      </Text>
                      <Text style={styles.memberMeta}>
                        {t.reports.spent}:{' '}
                        <Text style={styles.memberMetaVal}>
                          {formatMinorUnits(member.spentMinor, groupCurrency)}
                        </Text>
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* ── Idempotent Offline Sync Notice ── */}
            <View style={styles.syncNoticeBox}>
              <Image
                source={require('@/assets/images/cloud.jpeg')}
                style={{ width: 16, height: 16, borderRadius: Radius.xs, marginRight: 6 }}
                resizeMode="contain"
              />
              <Text style={styles.syncNoticeText}>{t.reports.offlineSyncNotice}</Text>
              <View style={styles.syncActiveDot} />
            </View>

            {/* ── Export & Audit Actions ── */}
            <View style={styles.exportSection}>
              <Pressable
                style={styles.detailedAuditBtn}
                onPress={() =>
                  router.push(
                    selectedGroupId
                      ? (`/(main)/audit-log?groupId=${selectedGroupId}` as any)
                      : ('/(main)/audit-log' as any)
                  )
                }
                accessibilityLabel={t.reports.viewDetailedAudit}
              >
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 18, height: 18, borderRadius: 9, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.detailedAuditBtnText}>{t.reports.viewDetailedAudit}</Text>
              </Pressable>

              <View style={styles.dualExportRow}>
                <Pressable
                  style={styles.exportFileBtn}
                  onPress={handleExportPdf}
                  accessibilityLabel={t.reports.exportPdf}
                >
                  <Text style={styles.exportFileBtnText}>{t.reports.exportPdf}</Text>
                </Pressable>

                <Pressable
                  style={styles.exportFileBtn}
                  onPress={handleExportCsv}
                  accessibilityLabel={t.reports.exportCsv}
                >
                  <Text style={styles.exportFileBtnText}>{t.reports.exportCsv}</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}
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
    gap: 8,
  },
  currencyChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  currencyChipCode: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  currencyChipSub: {
    fontSize: 10,
    color: Colors.PRIMARY,
    fontWeight: '600',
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
  profileAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.PRIMARY,
  },
  profileAvatarText: {
    fontSize: Typography.labelMd.fontSize,
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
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
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.full,
    padding: 3,
  },
  segmentTab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
  },
  segmentTabActive: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  segmentTabText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  segmentTabTextActive: {
    color: Colors.PRIMARY,
  },
  dualFilterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  filterChipText: {
    flex: 1,
    marginHorizontal: 6,
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  filterChipArrow: {
    fontSize: 12,
    color: Colors.ON_SURFACE_VARIANT,
  },
  kpiCard: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    padding: 18,
    gap: 12,
  },
  kpiTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
    opacity: 0.85,
    letterSpacing: 0.5,
  },
  kpiTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_FIXED,
  },
  kpiTagText: {
    fontSize: 11,
    color: Colors.SECONDARY,
    fontWeight: '700',
  },
  kpiMainAmount: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  kpiDivider: {
    height: 1,
    backgroundColor: Colors.ON_PRIMARY,
    opacity: 0.2,
  },
  kpiStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  kpiStatItem: {
    flex: 1,
  },
  kpiStatLabel: {
    fontSize: 11,
    color: Colors.ON_PRIMARY,
    opacity: 0.8,
  },
  kpiStatValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
    marginTop: 2,
  },
  kpiStatDivider: {
    width: 1,
    backgroundColor: Colors.ON_PRIMARY,
    opacity: 0.2,
    marginHorizontal: 12,
  },
  card: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  cardSubtitle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  gaugePercentChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  gaugePercentText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.ON_SECONDARY_CONTAINER,
  },
  gaugeWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 140,
    marginVertical: 4,
  },
  gaugeCenterLabel: {
    position: 'absolute',
    alignItems: 'center',
  },
  gaugeCenterPercent: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  gaugeCenterSub: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  gaugeBufferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  gaugeBufferIcon: {
    fontSize: 16,
  },
  gaugeBufferText: {
    flex: 1,
    fontSize: 12,
    color: Colors.ON_SECONDARY_CONTAINER,
    fontWeight: '600',
  },
  categoryCountTag: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  categoryBarTrack: {
    height: 8,
    flexDirection: 'row',
    borderRadius: Radius.full,
    overflow: 'hidden',
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  categoryBarSegment: {
    height: '100%',
  },
  categoryList: {
    gap: 10,
    marginTop: 4,
  },
  categoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catIconWrap: {
    width: 32,
    height: 32,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  catPct: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  catAmount: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  membersList: {
    gap: 10,
    marginTop: 4,
  },
  memberCard: {
    padding: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    gap: 8,
  },
  memberTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  memberIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  memberAvatar: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  memberName: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  roleTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  roleTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  memberNet: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.SECONDARY,
  },
  memberNumbersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_CONTAINER,
  },
  memberMeta: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  memberMetaVal: {
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  syncNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  syncNoticeText: {
    flex: 1,
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 16,
  },
  syncActiveDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY,
  },
  exportSection: {
    gap: 10,
  },
  detailedAuditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY,
  },
  detailedAuditBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  dualExportRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exportFileBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  exportFileBtnText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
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
  groupSwitchStrip: {
    gap: 8,
    paddingVertical: 2,
  },
  groupSwitchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  groupSwitchChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  groupSwitchChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
    maxWidth: 130,
  },
  groupSwitchChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  loadingBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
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
  emptyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
});
