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
import Svg, { Circle, G } from 'react-native-svg';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

interface MemberStat {
  id: string;
  name: string;
  role?: string;
  avatarText: string;
  avatarBg: string;
  contributedUGX: number;
  spentUGX: number;
  netUGX: number;
  isYou?: boolean;
}

const MEMBERS: MemberStat[] = [
  {
    id: 'm1',
    name: 'John Doe (You)',
    role: 'Leader',
    avatarText: 'JD',
    avatarBg: Colors.PRIMARY_FIXED,
    contributedUGX: 600000,
    spentUGX: 320000,
    netUGX: 280000,
    isYou: true,
  },
  {
    id: 'm2',
    name: 'Jane Doe',
    role: 'Admin',
    avatarText: 'JD',
    avatarBg: Colors.SECONDARY_FIXED,
    contributedUGX: 500000,
    spentUGX: 410000,
    netUGX: 90000,
  },
  {
    id: 'm3',
    name: 'Mike Doe',
    avatarText: 'MD',
    avatarBg: Colors.TERTIARY_FIXED,
    contributedUGX: 400000,
    spentUGX: 280000,
    netUGX: 120000,
  },
  {
    id: 'm4',
    name: 'Sara Doe',
    avatarText: 'SD',
    avatarBg: Colors.SURFACE_CONTAINER_HIGH,
    contributedUGX: 300000,
    spentUGX: 240000,
    netUGX: 60000,
  },
];

export default function ReportsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState<boolean>(false);

  // Financial KPI totals (UGX base)
  const totalContributedUGX = 3000000;
  const totalSpentUGX = 2450000;
  const netBalanceUGX = totalContributedUGX - totalSpentUGX; // +550,000
  const pooledCapUGX = 8000000;
  const utilizationPct = Math.round((totalSpentUGX / pooledCapUGX) * 100 * 10) / 10; // 30.6%
  const remainingBufferUGX = pooledCapUGX - totalSpentUGX; // 5,550,000

  // Category shares
  const categories = [
    { key: 'food', name: t.reports.categoryFood, icon: '🛒', pct: 38, amount: 931000, color: Colors.PRIMARY },
    { key: 'housing', name: t.reports.categoryHousing, icon: '🏠', pct: 28, amount: 686000, color: Colors.SECONDARY },
    { key: 'transport', name: t.reports.categoryTransport, icon: '🚗', pct: 18, amount: 441000, color: Colors.TERTIARY },
    { key: 'leisure', name: t.reports.categoryLeisure, icon: '🍽️', pct: 16, amount: 392000, color: Colors.OUTLINE },
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => {
      setToastVisible(false);
      setToastMsg(null);
    }, 3200);
  };

  const handleExportPdf = () => {
    const check = RateLimiter.check('export_reports');
    if (!check.allowed) {
      showToast(t.reports.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_reports', true);
    showToast(t.reports.toastExportPdf);
  };

  const handleExportCsv = () => {
    const check = RateLimiter.check('export_reports');
    if (!check.allowed) {
      showToast(t.reports.rateLimitLocked.replace('{seconds}', String(check.waitSeconds)));
      return;
    }
    RateLimiter.record('export_reports', true);
    showToast(t.reports.toastExportCsv);
  };

  // SVG Gauge calculations
  const radius = 54;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (circumference * utilizationPct) / 100;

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
          <Text style={styles.toastIcon}>✓</Text>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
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
            onPress={() => router.push('/(main)/trends' as any)}
          >
            <Text style={styles.segmentTabText}>{t.reports.segmentTrends}</Text>
          </Pressable>
        </View>

        {/* ── Dual Selector Bar (Group & Period) ── */}
        <View style={styles.dualFilterRow}>
          <Pressable
            style={styles.filterChip}
            onPress={() =>
              setSelectedGroup((prev) =>
                prev === 'all' ? 'Family' : prev === 'Family' ? 'Kampala Trip' : 'all'
              )
            }
          >
            <Text style={{ fontSize: 14 }}>👥</Text>
            <Text style={styles.filterChipText}>
              {selectedGroup === 'all'
                ? t.reports.allGroups
                : selectedGroup === 'Family'
                ? 'Family Pot'
                : 'Kampala Trip'}
            </Text>
            <Text style={styles.filterChipArrow}>▾</Text>
          </Pressable>

          <View style={styles.filterChip}>
            <Text style={{ fontSize: 14 }}>📅</Text>
            <Text style={styles.filterChipText}>{t.reports.thisMonth}</Text>
            <Text style={styles.filterChipArrow}>▾</Text>
          </View>
        </View>

        {/* ── Gradient KPI Card: Net Balance ── */}
        <View style={[styles.kpiCard, Shadows.md]}>
          <View style={styles.kpiTopRow}>
            <Text style={styles.kpiEyebrow}>{t.reports.netBalanceCard}</Text>
            <View style={styles.kpiTag}>
              <Text style={styles.kpiTagText}>{t.reports.netYouAreOwed}</Text>
            </View>
          </View>

          <Text style={styles.kpiMainAmount}>+{formatAmount(netBalanceUGX)}</Text>

          <View style={styles.kpiDivider} />

          <View style={styles.kpiStatsRow}>
            <View style={styles.kpiStatItem}>
              <Text style={styles.kpiStatLabel}>{t.reports.totalContributed}</Text>
              <Text style={styles.kpiStatValue}>{formatAmount(totalContributedUGX)}</Text>
            </View>
            <View style={styles.kpiStatDivider} />
            <View style={styles.kpiStatItem}>
              <Text style={styles.kpiStatLabel}>{t.reports.totalSpent}</Text>
              <Text style={styles.kpiStatValue}>{formatAmount(totalSpentUGX)}</Text>
            </View>
          </View>
        </View>

        {/* ── Pooled Utilization Gauge Card ── */}
        <View style={[styles.card, Shadows.sm]}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={styles.cardTitle}>{t.reports.pooledGaugeTitle}</Text>
              <Text style={styles.cardSubtitle}>
                {t.reports.pooledGaugeSub.replace('{cap}', formatAmount(pooledCapUGX))}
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
                  stroke={Colors.SECONDARY}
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
              <Text style={styles.gaugeCenterSub}>Active</Text>
            </View>
          </View>

          <View style={styles.gaugeBufferRow}>
            <Text style={styles.gaugeBufferIcon}>🛡️</Text>
            <Text style={styles.gaugeBufferText}>
              {t.reports.remainingBuffer.replace('{amount}', formatAmount(remainingBufferUGX))}
            </Text>
          </View>
        </View>

        {/* ── Category Breakdown Card ── */}
        <View style={[styles.card, Shadows.sm]}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>{t.reports.categoryBreakdown}</Text>
            <Text style={styles.categoryCountTag}>4 Categories</Text>
          </View>

          {/* Segmented multi-colored bar */}
          <View style={styles.categoryBarTrack}>
            {categories.map((c) => (
              <View
                key={c.key}
                style={[
                  styles.categoryBarSegment,
                  { width: `${c.pct}%`, backgroundColor: c.color },
                ]}
              />
            ))}
          </View>

          {/* Category List */}
          <View style={styles.categoryList}>
            {categories.map((cat) => (
              <View key={cat.key} style={styles.categoryRow}>
                <View style={styles.categoryLeft}>
                  <View style={[styles.catIconWrap, { backgroundColor: Colors.SURFACE_CONTAINER_LOW }]}>
                    <Text style={{ fontSize: 16 }}>{cat.icon}</Text>
                  </View>
                  <View>
                    <Text style={styles.catName}>{cat.name}</Text>
                    <Text style={styles.catPct}>{cat.pct}% of pool</Text>
                  </View>
                </View>
                <Text style={styles.catAmount}>{formatAmount(cat.amount)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Member Participation & Balances ── */}
        <View style={[styles.card, Shadows.sm]}>
          <View style={styles.cardHeaderRow}>
            <View>
              <Text style={styles.cardTitle}>{t.reports.memberParticipation}</Text>
              <Text style={styles.cardSubtitle}>
                {t.reports.activeCount.replace('{count}', String(MEMBERS.length))}
              </Text>
            </View>
          </View>

          <View style={styles.membersList}>
            {MEMBERS.map((member) => (
              <View key={member.id} style={styles.memberCard}>
                <View style={styles.memberTopRow}>
                  <View style={styles.memberIdentity}>
                    <View style={[styles.memberAvatar, { backgroundColor: member.avatarBg }]}>
                      <Text style={styles.memberAvatarText}>{member.avatarText}</Text>
                    </View>
                    <Text style={styles.memberName}>{member.name}</Text>
                    {member.role && (
                      <View style={styles.roleTag}>
                        <Text style={styles.roleTagText}>{member.role}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.memberNet}>+{formatAmount(member.netUGX)} net</Text>
                </View>

                <View style={styles.memberNumbersRow}>
                  <Text style={styles.memberMeta}>
                    {t.reports.contributed}:{' '}
                    <Text style={styles.memberMetaVal}>{formatAmount(member.contributedUGX)}</Text>
                  </Text>
                  <Text style={styles.memberMeta}>
                    {t.reports.spent}:{' '}
                    <Text style={styles.memberMetaVal}>{formatAmount(member.spentUGX)}</Text>
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* ── Idempotent Offline Sync Notice ── */}
        <View style={styles.syncNoticeBox}>
          <Text style={{ fontSize: 16 }}>☁️</Text>
          <Text style={styles.syncNoticeText}>{t.reports.offlineSyncNotice}</Text>
          <View style={styles.syncActiveDot} />
        </View>

        {/* ── Export & Audit Actions ── */}
        <View style={styles.exportSection}>
          <Pressable
            style={styles.detailedAuditBtn}
            onPress={() => router.push('/(main)/audit-log' as any)}
            accessibilityLabel={t.reports.viewDetailedAudit}
          >
            <Text style={{ fontSize: 18 }}>📋</Text>
            <Text style={styles.detailedAuditBtnText}>{t.reports.viewDetailedAudit}</Text>
          </Pressable>

          <View style={styles.dualExportRow}>
            <Pressable
              style={styles.exportFileBtn}
              onPress={handleExportPdf}
              accessibilityLabel={t.reports.exportPdf}
            >
              <Text style={{ fontSize: 16 }}>📄</Text>
              <Text style={styles.exportFileBtnText}>{t.reports.exportPdf}</Text>
            </Pressable>

            <Pressable
              style={styles.exportFileBtn}
              onPress={handleExportCsv}
              accessibilityLabel={t.reports.exportCsv}
            >
              <Text style={{ fontSize: 16 }}>📊</Text>
              <Text style={styles.exportFileBtnText}>{t.reports.exportCsv}</Text>
            </Pressable>
          </View>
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
});
