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
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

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
  TrendsReportResponse,
  contributionsApi,
  expensesApi,
  groupsApi,
  reportsApi,
  usersApi,
} from '@/services/backend';
import { getCategoryImage, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type PeriodMode = 'week' | 'month' | 'year';

const PEER_COLORS = [
  Colors.PRIMARY,
  Colors.SECONDARY,
  Colors.TERTIARY,
  Colors.OUTLINE,
];

export default function TrendsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { user } = useUser();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatMinorUnits, openCurrencySelector } = useCurrency();

  const [period, setPeriod] = useState<PeriodMode>('month');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(0);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(paramGroupId || null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [trendsReport, setTrendsReport] = useState<TrendsReportResponse | null>(null);
  const [summaryReport, setSummaryReport] = useState<GroupSummaryReportResponse | null>(null);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [contributions, setContributions] = useState<ContributionRecord[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [compareExpanded, setCompareExpanded] = useState<boolean>(false);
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

  const loadTrends = useCallback(
    async (explicitGroupId?: string, explicitPeriod?: PeriodMode) => {
      try {
        setErrorMsg(null);
        const activePeriod = explicitPeriod || period;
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
          setTrendsReport(null);
          setSummaryReport(null);
          setExpenses([]);
          setContributions([]);
          return;
        }

        const [details, trends, summary, expList, contribList] = await Promise.all([
          groupsApi.getDetails(targetId),
          reportsApi.getTrends(targetId, activePeriod),
          reportsApi.getSummary(targetId).catch(() => null),
          expensesApi.listForGroup(targetId).catch(() => [] as ExpenseRecord[]),
          contributionsApi.listForGroup(targetId).catch(() => [] as ContributionRecord[]),
        ]);

        setGroupDetails(details);
        setTrendsReport(trends);
        setSummaryReport(summary);
        setExpenses(expList);
        setContributions(contribList);
        setSelectedPointIdx(Math.max(0, (trends?.points?.length || 1) - 1));
      } catch (err) {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger les tendances.'
              : 'Unable to load spending trends.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lang, paramGroupId, period]
  );

  useFocusEffect(
    useCallback(() => {
      loadTrends();
    }, [loadTrends])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadTrends();
  }, [loadTrends]);

  const handleSelectGroup = (groupId: string) => {
    if (groupId === selectedGroupId) return;
    selectedGroupIdRef.current = groupId;
    setSelectedGroupId(groupId);
    setLoading(true);
    loadTrends(groupId, period);
  };

  const handleSelectPeriod = (nextPeriod: PeriodMode) => {
    if (nextPeriod === period) return;
    setPeriod(nextPeriod);
    setLoading(true);
    loadTrends(selectedGroupId || undefined, nextPeriod);
  };

  const groupCurrency =
    trendsReport?.baseCurrency ||
    groupDetails?.financials?.currency ||
    groupDetails?.baseCurrency ||
    currency.code;

  const rawPoints = useMemo(() => trendsReport?.points || [], [trendsReport]);

  const chartPoints = useMemo(() => {
    if (rawPoints.length === 0) return [];
    const peak = Math.max(1, ...rawPoints.map((p) => p.cumulativeAmount));
    return rawPoints.map((p, idx) => {
      const x = rawPoints.length === 1 ? 160 : 20 + (idx / (rawPoints.length - 1)) * 280;
      const y = 120 - (p.cumulativeAmount / peak) * 95;
      return {
        ...p,
        idx,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
      };
    });
  }, [rawPoints]);

  const linePath = useMemo(() => {
    if (chartPoints.length === 0) return 'M 20 120 L 300 120';
    if (chartPoints.length === 1) return `M 20 ${chartPoints[0].y} L 300 ${chartPoints[0].y}`;
    return chartPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }, [chartPoints]);

  const areaPath = useMemo(() => {
    if (chartPoints.length === 0) return 'M 20 120 L 300 120 L 300 135 L 20 135 Z';
    if (chartPoints.length === 1) {
      return `M 20 ${chartPoints[0].y} L 300 ${chartPoints[0].y} L 300 135 L 20 135 Z`;
    }
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `${linePath} L ${last.x} 135 L ${first.x} 135 Z`;
  }, [chartPoints, linePath]);

  const spentMinor = useMemo(() => {
    if (typeof trendsReport?.totalSpent === 'number') {
      return trendsReport.totalSpent;
    }
    if (rawPoints.length > 0) {
      return rawPoints[rawPoints.length - 1].cumulativeAmount;
    }
    return summaryReport?.summary.totalSpent ?? 0;
  }, [rawPoints, summaryReport?.summary.totalSpent, trendsReport?.totalSpent]);

  const budgetCapMinor =
    trendsReport?.budgetCap ??
    ((groupDetails?.financials?.monthlyBudget ?? 0) > 0
      ? groupDetails!.financials!.monthlyBudget!
      : summaryReport?.summary.totalCollected || 0);

  const periodDays = period === 'week' ? 7 : period === 'year' ? 365 : 30;
  const dailyBurnMinor = trendsReport?.dailyBurnRate ?? Math.round(spentMinor / periodDays);
  const burnPercentage =
    trendsReport?.burnPercentage != null
      ? Math.min(100, Math.round(trendsReport.burnPercentage * 10) / 10)
      : budgetCapMinor > 0
        ? Math.min(100, Math.round((spentMinor / budgetCapMinor) * 1000) / 10)
        : 0;

  const periodDeltaInfo = useMemo(() => {
    if (typeof trendsReport?.deltaPercentage === 'number') {
      const pct = Math.round(trendsReport.deltaPercentage);
      return {
        label: `${pct >= 0 ? '+' : ''}${pct}%`,
        pctChange: pct,
        firstHalfMinor: trendsReport.previousPeriodTotal ?? 0,
        secondHalfMinor: spentMinor,
      };
    }
    if (rawPoints.length < 2) {
      return {
        label: lang === 'fr' ? 'Stable' : 'On track',
        pctChange: 0,
        firstHalfMinor: trendsReport?.previousPeriodTotal ?? 0,
        secondHalfMinor: spentMinor,
      };
    }
    const mid = Math.floor(rawPoints.length / 2);
    const firstHalf = rawPoints.slice(0, mid).reduce((acc, p) => acc + p.amount, 0);
    const secondHalf = rawPoints.slice(mid).reduce((acc, p) => acc + p.amount, 0);
    if (firstHalf === 0) {
      return {
        label: secondHalf > 0 ? '+100%' : '0%',
        pctChange: secondHalf > 0 ? 100 : 0,
        firstHalfMinor: firstHalf,
        secondHalfMinor: secondHalf,
      };
    }
    const pct = Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
    return {
      label: `${pct >= 0 ? '+' : ''}${pct}%`,
      pctChange: pct,
      firstHalfMinor: firstHalf,
      secondHalfMinor: secondHalf,
    };
  }, [lang, rawPoints, spentMinor, trendsReport?.deltaPercentage, trendsReport?.previousPeriodTotal]);

  const periodExpenses = useMemo(() => {
    const now = Date.now();
    const cutoff = now - periodDays * 24 * 60 * 60 * 1000;
    const valid = expenses.filter((e) => e.status !== 'REJECTED');
    const within = valid.filter((e) => {
      const ts = new Date(e.expenseDate || e.createdAt).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
    return within.length > 0 ? within : valid;
  }, [expenses, periodDays]);

  const topCategoryInsight = useMemo(() => {
    const bucket = new Map<string, { name: string; icon?: string; total: number }>();
    for (const exp of periodExpenses) {
      const name =
        (lang === 'fr' ? exp.category?.nameFr : exp.category?.nameEn) ||
        exp.category?.name ||
        t.addExpense.other;
      const prev = bucket.get(name) || {
        name,
        icon: exp.category?.icon || undefined,
        total: 0,
      };
      prev.total += exp.amount;
      bucket.set(name, prev);
    }
    const top = Array.from(bucket.values()).sort((a, b) => b.total - a.total)[0] || null;
    return top;
  }, [lang, periodExpenses, t.addExpense.other]);

  const largestExpense = useMemo(() => {
    if (periodExpenses.length === 0) return null;
    return periodExpenses.reduce((best, cur) => (cur.amount > best.amount ? cur : best), periodExpenses[0]);
  }, [periodExpenses]);

  const peerShares = useMemo(() => {
    const activeMembers = (groupDetails?.members || []).filter((m) => m.status === 'ACTIVE');
    const byUser = activeMembers.map((m, idx) => {
      const fullName =
        [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() ||
        m.user.email ||
        'Member';
      const isYou = Boolean(currentUserId && m.userId === currentUserId);
      const contributed = contributions
        .filter((c) => c.contributorId === m.userId)
        .reduce((acc, c) => acc + c.totalPaid, 0);
      const paidExp = periodExpenses
        .filter((e) => e.paidById === m.userId)
        .reduce((acc, e) => acc + e.amount, 0);
      return {
        userId: m.userId,
        name: isYou ? `${fullName} (${lang === 'fr' ? 'Vous' : 'You'})` : fullName,
        amountMinor: contributed > 0 ? contributed : paidExp,
        color: PEER_COLORS[idx % PEER_COLORS.length],
      };
    });

    const grandTotal = byUser.reduce((acc, p) => acc + p.amountMinor, 0);
    return byUser.map((p) => ({
      ...p,
      pct: grandTotal > 0 ? Math.round((p.amountMinor / grandTotal) * 100) : 0,
    }));
  }, [contributions, currentUserId, groupDetails?.members, lang, periodExpenses]);

  const handleExport = async () => {
    const check = RateLimiter.check('export_trends');
    if (!check.allowed) {
      showToast(t.trends.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_trends', true);

    const groupTitle = groupDetails?.name || 'SharedWallet';
    const pointLines = rawPoints
      .map((p) => `${p.label},${groupCurrency},${p.amount},${p.cumulativeAmount}`)
      .join('\n');
    const csv = [
      `# SharedWallet Trends (${groupTitle} - ${period})`,
      'Period,Currency,PeriodSpent,CumulativeSpent',
      pointLines,
    ].join('\n');

    try {
      await Share.share({
        message: csv,
        title: `SharedWallet Trends (${groupTitle})`,
      });
      showToast(t.trends.toastExport);
    } catch {
      showToast(t.trends.toastExport);
    }
  };

  const handleCompare = () => {
    const check = RateLimiter.check('compare_trends');
    if (!check.allowed) {
      showToast(t.trends.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('compare_trends', true);
    setCompareExpanded((prev) => !prev);
    showToast(t.trends.toastCompare);
  };

  const activePoint = rawPoints[selectedPointIdx] || rawPoints[rawPoints.length - 1] || null;
  const periodTitleLabel =
    period === 'week'
      ? t.trends.week
      : period === 'year'
        ? t.trends.year
        : t.trends.currentMonth;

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
            accessibilityLabel={t.trends.currencySelectorAria}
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
        {/* ── Segment Navigation Switcher (Summary vs Trends) ── */}
        <View style={styles.segmentContainer}>
          <Pressable
            style={styles.segmentTab}
            onPress={() =>
              router.push(
                selectedGroupId
                  ? (`/(main)/reports?groupId=${selectedGroupId}` as any)
                  : ('/(main)/reports' as any)
              )
            }
          >
            <Text style={styles.segmentTabText}>{t.trends.segmentSummary}</Text>
          </Pressable>
          <Pressable style={[styles.segmentTab, styles.segmentTabActive]}>
            <Text style={[styles.segmentTabText, styles.segmentTabTextActive]}>
              {t.trends.segmentTrends}
            </Text>
          </Pressable>
        </View>

        {/* ── Group Selector Strip ── */}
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

        {/* ── Time Period Filter Pills & Navigator ── */}
        <View style={styles.periodRow}>
          <View style={styles.periodPills}>
            <Pressable
              style={[styles.periodPill, period === 'week' && styles.periodPillActive]}
              onPress={() => handleSelectPeriod('week')}
            >
              <Text
                style={[
                  styles.periodPillText,
                  period === 'week' && styles.periodPillTextActive,
                ]}
              >
                {t.trends.week}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.periodPill, period === 'month' && styles.periodPillActive]}
              onPress={() => handleSelectPeriod('month')}
            >
              <Text
                style={[
                  styles.periodPillText,
                  period === 'month' && styles.periodPillTextActive,
                ]}
              >
                {t.trends.month}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.periodPill, period === 'year' && styles.periodPillActive]}
              onPress={() => handleSelectPeriod('year')}
            >
              <Text
                style={[
                  styles.periodPillText,
                  period === 'year' && styles.periodPillTextActive,
                ]}
              >
                {t.trends.year}
              </Text>
            </Pressable>
          </View>

          <View style={styles.monthNavigator}>
            <Text style={styles.monthNavArrow}>‹</Text>
            <Text style={styles.monthNavText}>{periodTitleLabel}</Text>
            <Text style={styles.monthNavArrow}>›</Text>
          </View>
        </View>

        {errorMsg && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={() => loadTrends()}>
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
                ? 'Créez ou rejoignez un groupe pour analyser les tendances.'
                : 'Create or join a shared group to analyze spending trajectories.'}
            </Text>
          </View>
        ) : (
          <>
            {/* ── Card 1: Cash Flow Trajectory Chart ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.cardEyebrow}>
                    {(groupDetails?.name || t.trends.title).toUpperCase()}
                  </Text>
                  <Text style={styles.chartMainAmount}>
                    {formatMinorUnits(
                      activePoint ? activePoint.cumulativeAmount : spentMinor,
                      groupCurrency
                    )}
                  </Text>
                </View>
                <View style={styles.trajectoryBadge}>
                  <Text style={styles.trajectoryBadgeText}>{periodDeltaInfo.label}</Text>
                </View>
              </View>

              {/* Dynamic SVG Curve Rendering */}
              <View style={styles.svgContainer}>
                <Svg height="140" width="100%" viewBox="0 0 320 140">
                  <Defs>
                    <LinearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor={Colors.PRIMARY} stopOpacity="0.28" />
                      <Stop offset="100%" stopColor={Colors.PRIMARY} stopOpacity="0.0" />
                    </LinearGradient>
                  </Defs>

                  <Path d={areaPath} fill="url(#curveGradient)" />
                  <Path
                    d={linePath}
                    fill="none"
                    stroke={Colors.PRIMARY}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />

                  {chartPoints.map((pt) => {
                    const isSelected = pt.idx === selectedPointIdx;
                    return (
                      <Circle
                        key={`${pt.label}-${pt.idx}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={isSelected ? '7' : '4.5'}
                        fill={Colors.PRIMARY}
                        stroke={isSelected ? '#FFF' : undefined}
                        strokeWidth={isSelected ? '2.5' : undefined}
                      />
                    );
                  })}
                </Svg>
              </View>

              {/* Scrollable Interactive Node Selector */}
              {rawPoints.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.weeklyNodesRow}
                >
                  {rawPoints.map((item, idx) => {
                    const isSelected = selectedPointIdx === idx;
                    return (
                      <Pressable
                        key={`${item.label}-${idx}`}
                        style={[styles.weekNodeBtn, isSelected && styles.weekNodeBtnActive]}
                        onPress={() => setSelectedPointIdx(idx)}
                      >
                        <Text
                          style={[styles.weekNodeLabel, isSelected && styles.weekNodeLabelActive]}
                        >
                          {item.label}
                        </Text>
                        <Text
                          style={[styles.weekNodeVal, isSelected && styles.weekNodeValActive]}
                        >
                          {formatMinorUnits(item.cumulativeAmount, groupCurrency)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* ── Card 2: Spending Burn Rate & Budget Alerts ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>{t.trends.burnRateTitle}</Text>
                  <Text style={styles.cardSubtitle}>{t.trends.burnRateSub}</Text>
                </View>
                <View style={styles.burnPercentChip}>
                  <Text style={styles.burnPercentText}>{burnPercentage}%</Text>
                </View>
              </View>

              <View style={styles.burnProgressBarTrack}>
                <View
                  style={[
                    styles.burnProgressBarFill,
                    {
                      width: `${burnPercentage}%`,
                      backgroundColor:
                        burnPercentage > 85
                          ? Colors.ERROR
                          : burnPercentage > 65
                            ? Colors.TERTIARY
                            : Colors.SECONDARY,
                    },
                  ]}
                />
              </View>

              <View style={styles.burnMetaRow}>
                <Text style={styles.burnMetaSpent}>
                  {t.trends.spentOf
                    .replace('{spent}', formatMinorUnits(spentMinor, groupCurrency))
                    .replace('{cap}', formatMinorUnits(budgetCapMinor, groupCurrency))}
                </Text>
                <Text style={styles.burnMetaVelocity}>
                  {t.trends.dailyVelocity.replace(
                    '{rate}',
                    formatMinorUnits(dailyBurnMinor, groupCurrency)
                  )}
                </Text>
              </View>

              <View style={styles.alertNoticeBox}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.alertNoticeText}>
                  {burnPercentage > 85
                    ? lang === 'fr'
                      ? 'Attention : le rythme de dépenses dépasse 85 % du plafond.'
                      : 'Alert: Spending pace has crossed 85% of your pool limit.'
                    : t.trends.safeBufferAlert}
                </Text>
              </View>
            </View>

            {/* ── Card 3: Live Monthly Insights ── */}
            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.trends.monthlyInsights}</Text>

              <View style={styles.insightsCol}>
                {/* Insight 1: Top Category */}
                <View style={styles.insightItem}>
                  <View style={[styles.insightIconBox, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                    <Image
                      source={getCategoryImage(topCategoryInsight?.icon || topCategoryInsight?.name)}
                      style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.insightInfo}>
                    <Text style={styles.insightTitle}>{t.trends.insightFood}</Text>
                    <Text style={styles.insightDesc} numberOfLines={1}>
                      {topCategoryInsight?.name || t.trends.insightFoodDesc}
                    </Text>
                  </View>
                  <Text style={styles.insightValue}>
                    {formatMinorUnits(topCategoryInsight?.total || 0, groupCurrency)}
                  </Text>
                </View>

                {/* Insight 2: Largest Expense */}
                <View style={styles.insightItem}>
                  <View style={[styles.insightIconBox, { backgroundColor: Colors.TERTIARY_FIXED }]}>
                    <Image
                      source={getCategoryImage(
                        largestExpense?.category?.icon || largestExpense?.description || undefined
                      )}
                      style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.insightInfo}>
                    <Text style={styles.insightTitle}>{t.trends.insightSingle}</Text>
                    <Text style={styles.insightDesc} numberOfLines={1}>
                      {largestExpense?.description ||
                        largestExpense?.category?.name ||
                        t.trends.insightSingleDesc}
                    </Text>
                  </View>
                  <Text style={styles.insightValue}>
                    {formatMinorUnits(largestExpense?.amount || 0, groupCurrency)}
                  </Text>
                </View>

                {/* Insight 3: Velocity Change */}
                <View style={styles.insightItem}>
                  <View style={[styles.insightIconBox, { backgroundColor: Colors.SECONDARY_FIXED }]}>
                    <Image
                      source={require('@/assets/images/depense.png')}
                      style={{ width: 22, height: 22 }}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.insightInfo}>
                    <Text style={styles.insightTitle}>{t.trends.insightChange}</Text>
                    <Text style={styles.insightDesc}>{t.trends.insightChangeDesc}</Text>
                  </View>
                  <Text
                    style={[
                      styles.insightValue,
                      {
                        color:
                          periodDeltaInfo.pctChange <= 0 ? Colors.SECONDARY : Colors.ERROR,
                      },
                    ]}
                  >
                    {periodDeltaInfo.label}
                  </Text>
                </View>
              </View>
            </View>

            {/* ── Card 4: Peer Contribution Share ── */}
            <View style={[styles.card, Shadows.sm]}>
              <View style={styles.cardHeaderRow}>
                <View>
                  <Text style={styles.cardTitle}>{t.trends.peerShareTitle}</Text>
                  <Text style={styles.cardSubtitle}>{t.trends.peerShareSub}</Text>
                </View>
                <Text style={styles.peerTotalCount}>
                  {peerShares.length} {lang === 'fr' ? 'Membres' : 'Members'}
                </Text>
              </View>

              {/* Segmented multi-colored stacked bar */}
              {peerShares.some((p) => p.pct > 0) && (
                <View style={styles.stackedBarTrack}>
                  {peerShares
                    .filter((p) => p.pct > 0)
                    .map((p) => (
                      <View
                        key={p.userId}
                        style={[
                          styles.stackedSegment,
                          { width: `${Math.max(4, p.pct)}%`, backgroundColor: p.color },
                        ]}
                      />
                    ))}
                </View>
              )}

              {/* Members Breakdown Row */}
              <View style={styles.peerList}>
                {peerShares.map((peer) => (
                  <View key={peer.userId} style={styles.peerRow}>
                    <View style={styles.peerLeft}>
                      <View style={[styles.peerColorDot, { backgroundColor: peer.color }]} />
                      <Text style={styles.peerName} numberOfLines={1}>
                        {peer.name}
                      </Text>
                    </View>
                    <Text style={styles.peerPercent}>
                      {peer.pct}% • {formatMinorUnits(peer.amountMinor, groupCurrency)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {compareExpanded && (
              <View style={[styles.compareBox, Shadows.sm]}>
                <Text style={styles.compareBoxText}>
                  {lang === 'fr'
                    ? `1re moitié : ${formatMinorUnits(periodDeltaInfo.firstHalfMinor, groupCurrency)} vs 2e moitié : ${formatMinorUnits(periodDeltaInfo.secondHalfMinor, groupCurrency)} (${periodDeltaInfo.label})`
                    : `Earlier half: ${formatMinorUnits(periodDeltaInfo.firstHalfMinor, groupCurrency)} vs Recent half: ${formatMinorUnits(periodDeltaInfo.secondHalfMinor, groupCurrency)} (${periodDeltaInfo.label})`}
                </Text>
              </View>
            )}

            {/* ── Actions & Exports ── */}
            <View style={styles.actionsGroup}>
              <Pressable
                style={styles.compareBtn}
                onPress={handleCompare}
                accessibilityLabel={t.trends.compareBtn}
              >
                <Text style={styles.compareBtnText}>{t.trends.compareBtn}</Text>
              </Pressable>

              <Pressable
                style={styles.exportBtn}
                onPress={handleExport}
                accessibilityLabel={t.trends.exportBtn}
              >
                <Text style={styles.exportBtnText}>{t.trends.exportBtn}</Text>
              </Pressable>
            </View>
          </>
        )}

        {/* Live Sync Banner */}
        <View style={styles.idempotentRow}>
          <View style={styles.idempotentDot} />
          <Text style={styles.idempotentText}>
            {lang === 'fr'
              ? 'Synchronisé en temps réel • Idempotence active'
              : 'Synced with group ledger • Idempotent protection active'}
          </Text>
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
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodPills: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.full,
    padding: 2,
    gap: 2,
  },
  periodPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  periodPillActive: {
    backgroundColor: Colors.PRIMARY,
  },
  periodPillText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  periodPillTextActive: {
    color: Colors.ON_PRIMARY,
  },
  monthNavigator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  monthNavArrow: {
    fontSize: 18,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  monthNavText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  card: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 12,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardEyebrow: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  chartMainAmount: {
    fontSize: 26,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  trajectoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  trajectoryBadgeText: {
    fontSize: 11,
    color: Colors.ON_SECONDARY_CONTAINER,
    fontWeight: '700',
  },
  svgContainer: {
    marginVertical: 4,
    alignItems: 'center',
  },
  weeklyNodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  weekNodeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  weekNodeBtnActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  weekNodeLabel: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  weekNodeLabelActive: {
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  weekNodeVal: {
    fontSize: 10,
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  weekNodeValActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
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
  burnPercentChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  burnPercentText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  burnProgressBarTrack: {
    height: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    overflow: 'hidden',
  },
  burnProgressBarFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  burnMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  burnMetaSpent: {
    fontSize: 12,
    color: Colors.ON_SURFACE_VARIANT,
  },
  burnMetaVelocity: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  alertNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SECONDARY_CONTAINER,
  },
  alertNoticeIcon: {
    fontSize: 16,
  },
  alertNoticeText: {
    flex: 1,
    fontSize: 12,
    color: Colors.ON_SECONDARY_CONTAINER,
    fontWeight: '600',
  },
  insightsCol: {
    gap: 10,
    marginTop: 4,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  insightIconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightInfo: {
    flex: 1,
  },
  insightTitle: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  insightDesc: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  insightValue: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  peerTotalCount: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  stackedBarTrack: {
    height: 8,
    flexDirection: 'row',
    borderRadius: Radius.full,
    overflow: 'hidden',
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  stackedSegment: {
    height: '100%',
  },
  peerList: {
    gap: 8,
    marginTop: 4,
  },
  peerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  peerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  peerColorDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  peerName: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
  },
  peerPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  actionsGroup: {
    gap: 10,
  },
  compareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  compareBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: Radius.xl,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  exportBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  idempotentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  idempotentDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY,
  },
  idempotentText: {
    fontSize: 11,
    color: Colors.OUTLINE,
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
  compareBox: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  compareBoxText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
    textAlign: 'center',
  },
});
