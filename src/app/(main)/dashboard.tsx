import { useState } from 'react';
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

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { BottomNav } from '@/components/bottom-nav';

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencyModal } = useCurrency();

  const [balanceVisible, setBalanceVisible] = useState(true);

  const userName = user?.firstName || 'John';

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
            <View style={styles.notificationDot} />
          </Pressable>

          {/* User Profile Avatar */}
          <Pressable
            style={styles.avatarBtn}
            onPress={() => router.push('/(main)/profile' as any)}
            accessibilityLabel="Profile settings"
            accessibilityRole="button"
          >
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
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
      >
        {/* ── Greeting Bar ── */}
        <View style={styles.greetingBar}>
          <View>
            <View style={styles.greetingTitleRow}>
              <Text style={styles.greetingText}>
                {t.dashboard.greeting}, {userName}
              </Text>
            </View>
            <View style={styles.syncRow}>
              <View style={styles.syncDot} />
              <Text style={styles.syncText}>{t.dashboard.synced}</Text>
            </View>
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
                {balanceVisible ? formatAmount(1250000) : '••••••••••••'}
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
                  {balanceVisible ? formatAmount(950000) : '••••••••'}
                </Text>
              </View>

              <View style={[styles.metricCol, styles.metricColBorder]}>
                <Text style={styles.metricLabel}>{t.dashboard.committedGroups}</Text>
                <Text style={[styles.metricValue, { color: Colors.SECONDARY_CONTAINER }]}>
                  {balanceVisible ? formatAmount(300000) : '••••••••'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Pending Approvals Banner (Section 28 & Diagram rule) ── */}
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
              <Text style={styles.pendingTitle}>{t.dashboard.pendingBanner}</Text>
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

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.groupsScrollContent}
          >
            {/* Group 1: Family */}
            <Pressable
              style={[styles.groupCard, Shadows.sm]}
              onPress={() => router.push('/(main)/groups' as any)}
            >
              <View style={styles.groupCardTop}>
                <View style={[styles.groupIconCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Image
                    source={require('@/assets/images/house.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>Owner</Text>
                </View>
              </View>
              <View style={styles.groupCardBottom}>
                <Text style={styles.groupCardTitle}>Family</Text>
                <Text style={styles.groupCardSub}>4 members</Text>
                <Text style={styles.groupCardAmount}>{formatAmount(750000)}</Text>
              </View>
            </Pressable>

            {/* Group 2: Vacation Trip */}
            <Pressable
              style={[styles.groupCard, Shadows.sm]}
              onPress={() => router.push('/(main)/groups' as any)}
            >
              <View style={styles.groupCardTop}>
                <View style={[styles.groupIconCircle, { backgroundColor: '#FFDDB8' }]}>
                  <Image
                    source={require('@/assets/images/trip.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>Member</Text>
                </View>
              </View>
              <View style={styles.groupCardBottom}>
                <Text style={styles.groupCardTitle}>Vacation Trip</Text>
                <Text style={styles.groupCardSub}>6 members</Text>
                <Text style={styles.groupCardAmount}>{formatAmount(230000)}</Text>
              </View>
            </Pressable>

            {/* Group 3: Friends Circle */}
            <Pressable
              style={[styles.groupCard, Shadows.sm]}
              onPress={() => router.push('/(main)/groups' as any)}
            >
              <View style={styles.groupCardTop}>
                <View style={[styles.groupIconCircle, { backgroundColor: Colors.SECONDARY_CONTAINER }]}>
                  <Image
                    source={require('@/assets/images/friends circle.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>Member</Text>
                </View>
              </View>
              <View style={styles.groupCardBottom}>
                <Text style={styles.groupCardTitle}>Friends Circle</Text>
                <Text style={styles.groupCardSub}>8 members</Text>
                <Text style={styles.groupCardAmount}>{formatAmount(120000)}</Text>
              </View>
            </Pressable>
          </ScrollView>
        </View>

        {/* ── Recent Activity List ── */}
        <View style={styles.sectionWrap}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.activityTitleRow}>
              <Text style={styles.sectionTitle}>{t.dashboard.recentActivity}</Text>
              <View style={styles.activityGreenDot} />
            </View>
            <Pressable onPress={() => router.push('/(main)/approvals' as any)}>
              <Text style={styles.viewAllLink}>{t.dashboard.seeAll}</Text>
            </Pressable>
          </View>

          <View style={[styles.activityDeck, Shadows.sm]}>
            {/* Item 1: Salary */}
            <View style={styles.activityItem}>
              <View style={styles.activityLeft}>
                <View style={[styles.activityIconCircle, { backgroundColor: Colors.SECONDARY_CONTAINER + '60' }]}>
                  <Image
                    source={require('@/assets/images/salaire.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{t.dashboard.salary}</Text>
                  <Text style={styles.activitySub}>Today, 09:30 • Primary Income</Text>
                </View>
              </View>
              <View style={styles.activityRight}>
                <Text style={[styles.activityAmount, { color: Colors.SECONDARY }]}>+ {formatAmount(800000)}</Text>
                <View style={styles.clearedBadge}>
                  <Text style={styles.clearedBadgeText}>{t.dashboard.cleared}</Text>
                </View>
              </View>
            </View>

            <View style={styles.activityDivider} />

            {/* Item 2: Groceries (Tap navigates to Expense Details) */}
            <Pressable
              style={styles.activityItem}
              onPress={() => router.push('/(main)/expense-details' as any)}
            >
              <View style={styles.activityLeft}>
                <View style={[styles.activityIconCircle, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Image
                    source={require('@/assets/images/cart.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{t.dashboard.groceries}</Text>
                  <Text style={styles.activitySub}>Yesterday • Family</Text>
                </View>
              </View>
              <View style={styles.activityRight}>
                <Text style={styles.activityAmount}>- {formatAmount(45000)}</Text>
                <Text style={styles.splitSub}>Split (4)</Text>
              </View>
            </Pressable>

            <View style={styles.activityDivider} />

            {/* Item 3: Transport (Tap navigates to Expense Details) */}
            <Pressable
              style={styles.activityItem}
              onPress={() => router.push('/(main)/expense-details' as any)}
            >
              <View style={styles.activityLeft}>
                <View style={[styles.activityIconCircle, { backgroundColor: Colors.SURFACE_CONTAINER }]}>
                  <Image
                    source={require('@/assets/images/transport.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{t.dashboard.transport}</Text>
                  <Text style={styles.activitySub}>Yesterday • Vacation Trip</Text>
                </View>
              </View>
              <View style={styles.activityRight}>
                <Text style={styles.activityAmount}>- {formatAmount(5000)}</Text>
                <Text style={styles.splitSub}>Split (6)</Text>
              </View>
            </Pressable>

            <View style={styles.activityDivider} />

            {/* Item 4: Settlement */}
            <View style={styles.activityItem}>
              <View style={styles.activityLeft}>
                <View style={[styles.activityIconCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Image
                    source={require('@/assets/images/Reglement.jpeg')}
                    style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{t.dashboard.settlementMike}</Text>
                  <Text style={styles.activitySub}>May 20, 2025 • Family</Text>
                </View>
              </View>
              <View style={styles.activityRight}>
                <Text style={[styles.activityAmount, { color: Colors.PRIMARY }]}>{formatAmount(50000)}</Text>
                <View style={styles.settledBadge}>
                  <Text style={styles.settledBadgeText}>{t.dashboard.settled}</Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ── Offline Reconcile Trust Banner ── */}
        <View style={styles.offlineReconcileBanner}>
          <View style={styles.offlineReconcileLeft}>
            <Image
              source={require('@/assets/images/cloud.jpeg')}
              style={{ width: 20, height: 20, borderRadius: Radius.xs }}
              resizeMode="contain"
            />
            <Text style={styles.offlineReconcileText}>{t.dashboard.offlineReconcile}</Text>
          </View>
          <Text style={styles.activeTag}>{t.dashboard.active}</Text>
        </View>
      </ScrollView>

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
