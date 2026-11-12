import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

type PeriodMode = 'week' | 'month' | 'year';

export default function TrendsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [period, setPeriod] = useState<PeriodMode>('month');
  const [selectedWeek, setSelectedWeek] = useState<number>(4);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [rateLimitLockout, setRateLimitLockout] = useState<number>(0);

  // Monetary base values (in UGX anchor)
  const spentUGX = 1250000;
  const budgetCapUGX = 1800000;
  const dailyBurnUGX = Math.round(spentUGX / 30);
  const burnPercentage = Math.min(100, Math.round((spentUGX / budgetCapUGX) * 100 * 10) / 10);

  // Weekly data points for the trajectory
  const weeklyData = [
    { week: 1, label: 'W1', amountUGX: 240000 },
    { week: 2, label: 'W2', amountUGX: 580000 },
    { week: 3, label: 'W3', amountUGX: 890000 },
    { week: 4, label: 'W4', amountUGX: 1250000 },
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
      setToastMsg(null);
    }, 3200);
  };

  const handleExport = () => {
    const check = RateLimiter.check('export_trends');
    if (!check.allowed) {
      setRateLimitLockout(check.waitSeconds);
      showToast(t.trends.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_trends', true);
    showToast(t.trends.toastExport);
  };

  const handleCompare = () => {
    const check = RateLimiter.check('compare_trends');
    if (!check.allowed) {
      setRateLimitLockout(check.waitSeconds);
      showToast(t.trends.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('compare_trends', true);
    showToast(t.trends.toastCompare);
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
              {user?.firstName?.charAt(0) || 'A'}
            </Text>
          </Pressable>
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
        {/* ── Segment Navigation Switcher (Summary vs Trends) ── */}
        <View style={styles.segmentContainer}>
          <Pressable
            style={styles.segmentTab}
            onPress={() => router.push('/(main)/reports' as any)}
          >
            <Text style={styles.segmentTabText}>{t.trends.segmentSummary}</Text>
          </Pressable>
          <Pressable style={[styles.segmentTab, styles.segmentTabActive]}>
            <Text style={[styles.segmentTabText, styles.segmentTabTextActive]}>
              {t.trends.segmentTrends}
            </Text>
          </Pressable>
        </View>

        {/* ── Time Period Filter Pills & Month Navigator ── */}
        <View style={styles.periodRow}>
          <View style={styles.periodPills}>
            <Pressable
              style={[styles.periodPill, period === 'week' && styles.periodPillActive]}
              onPress={() => setPeriod('week')}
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
              onPress={() => setPeriod('month')}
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
              onPress={() => setPeriod('year')}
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

          {/* Month Navigator Tag */}
          <View style={styles.monthNavigator}>
            <Text style={styles.monthNavArrow}>‹</Text>
            <Text style={styles.monthNavText}>{t.trends.currentMonth}</Text>
            <Text style={styles.monthNavArrow}>›</Text>
          </View>
        </View>

        {/* ── Card 1: Cash Flow Trajectory Chart ── */}
        <View style={[styles.card, Shadows.sm]}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={styles.cardEyebrow}>{t.trends.title.toUpperCase()}</Text>
              <Text style={styles.chartMainAmount}>{formatAmount(spentUGX)}</Text>
            </View>
            <View style={styles.trajectoryBadge}>
              <Text style={styles.trajectoryBadgeText}>+8.4% vs Apr</Text>
            </View>
          </View>

          {/* SVG Visual Curve Rendering */}
          <View style={styles.svgContainer}>
            <Svg height="140" width="100%" viewBox="0 0 320 140">
              <Defs>
                <LinearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={Colors.PRIMARY} stopOpacity="0.28" />
                  <Stop offset="100%" stopColor={Colors.PRIMARY} stopOpacity="0.0" />
                </LinearGradient>
              </Defs>

              {/* Shaded Area under Curve */}
              <Path
                d="M 20 115 Q 90 95, 140 75 T 230 45 T 300 20 L 300 135 L 20 135 Z"
                fill="url(#curveGradient)"
              />

              {/* Smooth Spending Curve */}
              <Path
                d="M 20 115 Q 90 95, 140 75 T 230 45 T 300 20"
                fill="none"
                stroke={Colors.PRIMARY}
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* Data Node Circles */}
              <Circle cx="20" cy="115" r="5" fill={Colors.PRIMARY} />
              <Circle cx="110" cy="90" r="5" fill={Colors.PRIMARY} />
              <Circle cx="200" cy="55" r="5" fill={Colors.PRIMARY} />
              <Circle cx="300" cy="20" r="7" fill={Colors.PRIMARY} stroke="#FFF" strokeWidth="2.5" />
            </Svg>
          </View>

          {/* Interactive Weekly Node Selector */}
          <View style={styles.weeklyNodesRow}>
            {weeklyData.map((item) => {
              const isSelected = selectedWeek === item.week;
              return (
                <Pressable
                  key={item.week}
                  style={[styles.weekNodeBtn, isSelected && styles.weekNodeBtnActive]}
                  onPress={() => setSelectedWeek(item.week)}
                >
                  <Text
                    style={[styles.weekNodeLabel, isSelected && styles.weekNodeLabelActive]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[styles.weekNodeVal, isSelected && styles.weekNodeValActive]}
                  >
                    {formatAmount(item.amountUGX)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ── Card 2: Spending Burn Rate & Budget Alerts (Section 18) ── */}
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

          {/* Progress Bar */}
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
                .replace('{spent}', formatAmount(spentUGX))
                .replace('{cap}', formatAmount(budgetCapUGX))}
            </Text>
            <Text style={styles.burnMetaVelocity}>
              {t.trends.dailyVelocity.replace('{rate}', formatAmount(dailyBurnUGX))}
            </Text>
          </View>

          {/* Section 18 Intelligent Alert Notice */}
          <View style={styles.alertNoticeBox}>
            <Text style={styles.alertNoticeIcon}>🛡️</Text>
            <Text style={styles.alertNoticeText}>{t.trends.safeBufferAlert}</Text>
          </View>
        </View>

        {/* ── Card 3: Monthly Insights ── */}
        <View style={[styles.card, Shadows.sm]}>
          <Text style={styles.cardTitle}>{t.trends.monthlyInsights}</Text>

          <View style={styles.insightsCol}>
            {/* Insight 1 */}
            <View style={styles.insightItem}>
              <View style={[styles.insightIconBox, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                <Text style={{ fontSize: 18 }}>🛒</Text>
              </View>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>{t.trends.insightFood}</Text>
                <Text style={styles.insightDesc}>{t.trends.insightFoodDesc}</Text>
              </View>
              <Text style={styles.insightValue}>{formatAmount(475000)}</Text>
            </View>

            {/* Insight 2 */}
            <View style={styles.insightItem}>
              <View style={[styles.insightIconBox, { backgroundColor: Colors.TERTIARY_FIXED }]}>
                <Text style={{ fontSize: 18 }}>✈️</Text>
              </View>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>{t.trends.insightSingle}</Text>
                <Text style={styles.insightDesc}>{t.trends.insightSingleDesc}</Text>
              </View>
              <Text style={styles.insightValue}>{formatAmount(450000)}</Text>
            </View>

            {/* Insight 3 */}
            <View style={styles.insightItem}>
              <View style={[styles.insightIconBox, { backgroundColor: Colors.SECONDARY_FIXED }]}>
                <Text style={{ fontSize: 18 }}>📉</Text>
              </View>
              <View style={styles.insightInfo}>
                <Text style={styles.insightTitle}>{t.trends.insightChange}</Text>
                <Text style={styles.insightDesc}>{t.trends.insightChangeDesc}</Text>
              </View>
              <Text style={[styles.insightValue, { color: Colors.SECONDARY }]}>-12%</Text>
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
            <Text style={styles.peerTotalCount}>3 Members</Text>
          </View>

          {/* Segmented multi-colored stacked bar */}
          <View style={styles.stackedBarTrack}>
            <View style={[styles.stackedSegment, { width: '45%', backgroundColor: Colors.PRIMARY }]} />
            <View style={[styles.stackedSegment, { width: '30%', backgroundColor: Colors.SECONDARY }]} />
            <View style={[styles.stackedSegment, { width: '25%', backgroundColor: Colors.TERTIARY }]} />
          </View>

          {/* Members Breakdown Row */}
          <View style={styles.peerList}>
            <View style={styles.peerRow}>
              <View style={styles.peerLeft}>
                <View style={[styles.peerColorDot, { backgroundColor: Colors.PRIMARY }]} />
                <Text style={styles.peerName}>John Doe (You)</Text>
              </View>
              <Text style={styles.peerPercent}>45% • {formatAmount(562500)}</Text>
            </View>

            <View style={styles.peerRow}>
              <View style={styles.peerLeft}>
                <View style={[styles.peerColorDot, { backgroundColor: Colors.SECONDARY }]} />
                <Text style={styles.peerName}>Sarah M.</Text>
              </View>
              <Text style={styles.peerPercent}>30% • {formatAmount(375000)}</Text>
            </View>

            <View style={styles.peerRow}>
              <View style={styles.peerLeft}>
                <View style={[styles.peerColorDot, { backgroundColor: Colors.TERTIARY }]} />
                <Text style={styles.peerName}>Alex K.</Text>
              </View>
              <Text style={styles.peerPercent}>25% • {formatAmount(312500)}</Text>
            </View>
          </View>
        </View>

        {/* ── Actions & Exports ── */}
        <View style={styles.actionsGroup}>
          <Pressable
            style={styles.compareBtn}
            onPress={handleCompare}
            accessibilityLabel={t.trends.compareBtn}
          >
            <Text style={{ fontSize: 16 }}>📊</Text>
            <Text style={styles.compareBtnText}>{t.trends.compareBtn}</Text>
          </Pressable>

          <Pressable
            style={styles.exportBtn}
            onPress={handleExport}
            accessibilityLabel={t.trends.exportBtn}
          >
            <Text style={{ fontSize: 16 }}>📥</Text>
            <Text style={styles.exportBtnText}>{t.trends.exportBtn}</Text>
          </Pressable>
        </View>

        {/* Offline Sync Banner */}
        <View style={styles.idempotentRow}>
          <View style={styles.idempotentDot} />
          <Text style={styles.idempotentText}>
            Reconciled locally (UTC+3) • Idempotent offline sync active
          </Text>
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

        {/* Tab 5: Profile */}
        <Pressable
          style={styles.tabBtn}
          onPress={() => router.push('/(main)/profile' as any)}
        >
          <Text style={{ fontSize: 20 }}>👤</Text>
          <Text style={styles.tabLabel}>{t.dashboard.tabProfile}</Text>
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
});
