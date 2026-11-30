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

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

interface MemberLedgerItem {
  id: string;
  name: string;
  handle: string;
  initials: string;
  groupName: string;
  reason: string;
  relation: 'you_owe' | 'owes_you' | 'settled';
  amountUgx: number;
  dateInfo: string;
  avatarBg: string;
  avatarColor: string;
}

const MEMBERS_LEDGER: MemberLedgerItem[] = [
  {
    id: 'mem-1',
    name: 'Mike Doe',
    handle: '@mikedoe',
    initials: 'MD',
    groupName: 'Family',
    reason: 'Groceries settlement',
    relation: 'you_owe',
    amountUgx: 50000,
    dateInfo: 'Since May 20, 2025',
    avatarBg: Colors.ERROR_CONTAINER,
    avatarColor: Colors.ON_ERROR_CONTAINER,
  },
  {
    id: 'mem-2',
    name: 'Sara Doe',
    handle: '@saradoe',
    initials: 'SD',
    groupName: 'Family',
    reason: 'Utilities & Wifi',
    relation: 'owes_you',
    amountUgx: 70000,
    dateInfo: 'Due May 24, 2025',
    avatarBg: Colors.SECONDARY_CONTAINER,
    avatarColor: Colors.ON_SECONDARY_CONTAINER,
  },
  {
    id: 'mem-3',
    name: 'Alex Kintu',
    handle: '@akintu',
    initials: 'AK',
    groupName: 'Vacation Trip',
    reason: 'Resort Airbnb booking',
    relation: 'owes_you',
    amountUgx: 100000,
    dateInfo: 'Safari split',
    avatarBg: Colors.TERTIARY_FIXED,
    avatarColor: Colors.ON_TERTIARY_FIXED,
  },
  {
    id: 'mem-4',
    name: 'Jane Doe',
    handle: '@janedoe',
    initials: 'JD',
    groupName: 'Family',
    reason: 'All accounts clear',
    relation: 'settled',
    amountUgx: 0,
    dateInfo: 'Last paid May 18 via MTN MoMo',
    avatarBg: Colors.SURFACE_CONTAINER_HIGH,
    avatarColor: Colors.ON_SURFACE_VARIANT,
  },
];

export default function BalancesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [privacyHidden, setPrivacyHidden] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [sortByDebt, setSortByDebt] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const handleRemind = (name: string) => {
    const rateCheck = RateLimiter.check('send_reminder');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('send_reminder', true);
    showToast(
      lang === 'fr'
        ? `Rappel de règlement envoyé à ${name}.`
        : `Payment reminder sent to ${name}.`
    );
  };

  const handleExportPdf = () => {
    const rateCheck = RateLimiter.check('export_balances');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('export_balances', true);
    showToast(
      lang === 'fr'
        ? 'Rapport de soldes exporté en PDF.'
        : 'Balances summary exported to PDF.'
    );
  };

  const handleShareSummary = () => {
    showToast(
      lang === 'fr'
        ? 'Lien de partage du résumé copié !'
        : 'Summary link copied to clipboard!'
    );
  };

  // Filter & sort
  let items = MEMBERS_LEDGER.filter((item) => {
    if (selectedGroup === 'all') return true;
    return item.groupName.toLowerCase().includes(selectedGroup.toLowerCase());
  });

  if (sortByDebt) {
    items = [...items].sort((a, b) => b.amountUgx - a.amountUgx);
  }

  // Aggregate metrics
  const totalToReceive = MEMBERS_LEDGER.filter((i) => i.relation === 'owes_you').reduce(
    (acc, i) => acc + i.amountUgx,
    0
  );
  const totalYouOwe = MEMBERS_LEDGER.filter((i) => i.relation === 'you_owe').reduce(
    (acc, i) => acc + i.amountUgx,
    0
  );
  const netBalance = totalToReceive - totalYouOwe;

  const displayMoney = (amt: number, prefix: string = '') => {
    if (privacyHidden) return '••••••••';
    return `${prefix}${formatAmount(amt)}`;
  };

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
          <View>
            <Text style={styles.brandTitle}>Balances Overview</Text>
            <View style={styles.currencySubRow}>
              <View style={styles.activeDot} />
              <Text style={styles.currencySubText}>{currency.code}</Text>
            </View>
          </View>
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
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section Title & Privacy Eye Toggle ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleLeft}>
            <View style={styles.sectionIconCircle}>
              <Image
                source={require('@/assets/images/Reglement.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={styles.sectionTitle}>{t.balances.title}</Text>
              <Text style={styles.sectionSub}>{t.balances.subtitle}</Text>
            </View>
          </View>

          <Pressable
            style={styles.privacyEyeBtn}
            onPress={() => setPrivacyHidden((v) => !v)}
            accessibilityLabel="Toggle balance visibility"
          >
            <Image
              source={privacyHidden ? require('@/assets/images/ClosedEye.png') : require('@/assets/images/OpenEye.png')}
              style={{ width: 20, height: 20 }}
              resizeMode="contain"
            />
          </Pressable>
        </View>

        {/* ── Filter Pills Carousel ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterCarousel}
        >
          <Pressable
            style={[styles.groupChip, selectedGroup === 'all' && styles.groupChipActive]}
            onPress={() => setSelectedGroup('all')}
          >
            <Text style={[styles.groupChipText, selectedGroup === 'all' && styles.groupChipTextActive]}>
              All Groups · Tous (3)
            </Text>
          </Pressable>

          <Pressable
            style={[styles.groupChip, selectedGroup === 'Family' && styles.groupChipActive]}
            onPress={() => setSelectedGroup('Family')}
          >
            <View style={[styles.groupDot, { backgroundColor: Colors.PRIMARY }]} />
            <Text style={[styles.groupChipText, selectedGroup === 'Family' && styles.groupChipTextActive]}>
              Family (Famille)
            </Text>
          </Pressable>

          <Pressable
            style={[styles.groupChip, selectedGroup === 'Vacation' && styles.groupChipActive]}
            onPress={() => setSelectedGroup('Vacation')}
          >
            <View style={[styles.groupDot, { backgroundColor: Colors.TERTIARY }]} />
            <Text style={[styles.groupChipText, selectedGroup === 'Vacation' && styles.groupChipTextActive]}>
              Vacation Trip
            </Text>
          </Pressable>

          <Pressable
            style={[styles.groupChip, selectedGroup === 'Friends' && styles.groupChipActive]}
            onPress={() => setSelectedGroup('Friends')}
          >
            <View style={[styles.groupDot, { backgroundColor: Colors.OUTLINE_VARIANT }]} />
            <Text style={[styles.groupChipText, selectedGroup === 'Friends' && styles.groupChipTextActive]}>
              Friends Circle
            </Text>
          </Pressable>
        </ScrollView>

        {/* ── Main Hero Balance Card ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTopLabel}>{t.balances.overallNet}</Text>
            <View style={styles.activeBalancesBadge}>
              <View style={styles.pulsingDot} />
              <Text style={styles.activeBalancesText}>3 Active Balances</Text>
            </View>
          </View>

          <View style={styles.heroAmountWrap}>
            <Text style={styles.heroAmountLabel}>{t.balances.youAreOwed}</Text>
            <Text style={styles.heroMainAmount}>
              {displayMoney(netBalance, netBalance >= 0 ? '+' : '')}
            </Text>
            <Text style={styles.heroSubNotice}>
              Auto-calculated across 2 groups based on manual logs
            </Text>
          </View>

          {/* Breakdown Grid Tiles */}
          <View style={styles.breakdownGrid}>
            <View style={styles.breakdownTile}>
              <View style={styles.breakdownTileHeader}>
                <Image
                  source={require('@/assets/images/add revenu.jpeg')}
                  style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.toReceiveLabel}>{t.balances.toReceive}</Text>
              </View>
              <Text style={styles.breakdownTileVal}>
                {displayMoney(totalToReceive)}
              </Text>
              <Text style={styles.breakdownTileSub}>2 members owe you</Text>
            </View>

            <View style={[styles.breakdownTile, styles.oweTile]}>
              <View style={styles.breakdownTileHeader}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.youOweLabel}>{t.balances.youOwe}</Text>
              </View>
              <Text style={[styles.breakdownTileVal, { color: Colors.ERROR }]}>
                {displayMoney(totalYouOwe)}
              </Text>
              <Text style={styles.breakdownTileSub}>1 member pending</Text>
            </View>
          </View>

          <View style={styles.heroFooter}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 7, marginRight: 4 }}
                resizeMode="cover"
              />
              <Text style={styles.reconcileText}>Reconciled offline in UTC</Text>
            </View>
            <Text style={styles.updatedTimeText}>Updated 5m ago</Text>
          </View>
        </View>

        {/* ── Offline Manual Settlement Notice Banner ── */}
        <View style={styles.noticeBanner}>
          <Image
            source={require('@/assets/images/cloud.jpeg')}
            style={{ width: 22, height: 22, borderRadius: Radius.xs, marginRight: Spacing.sm }}
            resizeMode="contain"
          />
          <View style={styles.noticeCol}>
            <Text style={styles.noticeTitle}>{t.balances.offlineNoticeTitle}</Text>
            <Text style={styles.noticeDesc}>{t.balances.offlineNoticeDesc}</Text>
          </View>
        </View>

        {/* ── Member Ledger List ── */}
        <View style={styles.ledgerHeaderRow}>
          <View style={styles.ledgerHeaderTitleGroup}>
            <Text style={styles.ledgerHeaderTitle}>{t.balances.memberLedger}</Text>
            <View style={styles.peopleCountPill}>
              <Text style={styles.peopleCountText}>{items.length} people</Text>
            </View>
          </View>

          <Pressable
            style={styles.sortByDebtBtn}
            onPress={() => setSortByDebt((v) => !v)}
          >
            <Text style={styles.sortByDebtText}>{t.balances.sortByDebt}</Text>
            <Text style={styles.sortByDebtIcon}>⇅</Text>
          </Pressable>
        </View>

        <View style={styles.memberList}>
          {items.map((item) => {
            const isOwed = item.relation === 'owes_you';
            const isYouOwe = item.relation === 'you_owe';
            const isSettled = item.relation === 'settled';

            return (
              <View key={item.id} style={[styles.memberCard, Shadows.sm]}>
                <View style={styles.memberCardTop}>
                  <View style={styles.memberInfoRow}>
                    <View style={[styles.avatarCircle, { backgroundColor: item.avatarBg }]}>
                      <Text style={[styles.avatarInitials, { color: item.avatarColor }]}>
                        {item.initials}
                      </Text>
                    </View>
                    <View style={styles.memberNamesCol}>
                      <View style={styles.nameBadgeRow}>
                        <Text style={styles.memberName}>{item.name}</Text>
                        <View style={styles.groupPill}>
                          <Text style={styles.groupPillText}>{item.groupName}</Text>
                        </View>
                      </View>
                      <Text style={styles.memberReason} numberOfLines={1}>
                        {item.handle} • {item.reason}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.amountStatusCol}>
                    <Text
                      style={[
                        styles.relationLabel,
                        isYouOwe && { color: Colors.ERROR },
                        isOwed && { color: Colors.SECONDARY },
                        isSettled && { color: Colors.ON_SURFACE_VARIANT },
                      ]}
                    >
                      {isYouOwe
                        ? t.balances.youOwe
                        : isOwed
                        ? t.balances.youAreOwed
                        : t.balances.settledUp}
                    </Text>
                    <Text
                      style={[
                        styles.memberAmountVal,
                        isYouOwe && { color: Colors.ERROR },
                        isOwed && { color: Colors.SECONDARY },
                        isSettled && { color: Colors.ON_SURFACE_VARIANT },
                      ]}
                    >
                      {displayMoney(item.amountUgx, isOwed ? '+' : '')}
                    </Text>
                  </View>
                </View>

                {/* Card Action Row */}
                <View style={styles.memberActionRow}>
                  <Text style={styles.dateInfoText}>{item.dateInfo}</Text>

                  <View style={styles.actionBtnsGroup}>
                    {isYouOwe && (
                      <Pressable
                        style={[styles.settleBtn, Shadows.sm]}
                        onPress={() => router.push('/(main)/settle-up' as any)}
                      >
                        <Text style={styles.settleBtnText}>{t.balances.settleUpBtn}</Text>
                      </Pressable>
                    )}

                    {isOwed && (
                      <>
                        <Pressable
                          style={styles.remindBtn}
                          onPress={() => handleRemind(item.name)}
                        >
                          <Text style={styles.remindBtnText}>{t.balances.remindBtn}</Text>
                        </Pressable>
                        <Pressable
                          style={styles.recordBtn}
                          onPress={() => router.push('/(main)/settle-up' as any)}
                        >
                          <Text style={styles.recordBtnText}>{t.balances.recordBtn}</Text>
                        </Pressable>
                      </>
                    )}

                    {isSettled && (
                      <Pressable
                        style={styles.historyBtn}
                        onPress={() => router.push('/(main)/activity' as any)}
                      >
                        <Text style={styles.historyBtnText}>{t.balances.viewHistory}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* ── Primary Floating Action & Export Controls ── */}
        <View style={styles.bottomActionsWrap}>
          <Pressable
            style={[styles.recordSettlementBigBtn, Shadows.md]}
            onPress={() => router.push('/(main)/settle-up' as any)}
          >
            <Image
              source={require('@/assets/images/Reglement.jpeg')}
              style={{ width: 20, height: 20, borderRadius: Radius.xs, marginRight: 8 }}
              resizeMode="contain"
            />
            <Text style={styles.recordSettlementBigBtnText}>
              {t.balances.recordSettlementAction}
            </Text>
          </Pressable>

          <View style={styles.exportGridRow}>
            <Pressable
              style={[styles.exportToolBtn, Shadows.sm]}
              onPress={handleExportPdf}
            >
              <Image
                source={require('@/assets/images/salaire.jpeg')}
                style={{ width: 16, height: 16, borderRadius: 8, marginRight: 4 }}
                resizeMode="cover"
              />
              <Text style={styles.exportToolBtnText}>{t.balances.exportPdf}</Text>
            </Pressable>

            <Pressable
              style={[styles.exportToolBtn, Shadows.sm, { backgroundColor: Colors.PRIMARY_FIXED }]}
              onPress={() => router.push('/(main)/contributions' as any)}
            >
              <Image
                source={require('@/assets/images/salaire.jpeg')}
                style={{ width: 16, height: 16, borderRadius: Radius.xs, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={[styles.exportToolBtnText, { color: Colors.PRIMARY }]}>
                {t.contributionsScreen.title}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.exportToolBtn, Shadows.sm]}
              onPress={handleShareSummary}
            >
              <Image
                source={require('@/assets/images/invite.jpeg')}
                style={{ width: 16, height: 16, borderRadius: Radius.xs, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={styles.exportToolBtnText}>{t.balances.shareSummary}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>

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
  currencySubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  currencySubText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sectionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.lg,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  sectionSub: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  privacyEyeBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCarousel: {
    gap: 8,
    paddingBottom: 4,
  },
  groupChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  groupChipActive: {
    backgroundColor: Colors.PRIMARY,
  },
  groupChipText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  groupChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  groupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  heroCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTopLabel: {
    fontSize: Typography.labelMd.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '500',
  },
  activeBalancesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  activeBalancesText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_SECONDARY_CONTAINER,
  },
  heroAmountWrap: {
    gap: 2,
  },
  heroAmountLabel: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.SECONDARY,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroMainAmount: {
    fontSize: Typography.displayLg.fontSize,
    fontWeight: '800',
    color: Colors.SECONDARY,
  },
  heroSubNotice: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  breakdownGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  breakdownTile: {
    flex: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.sm + 2,
    gap: 2,
  },
  oweTile: {
    backgroundColor: Colors.ERROR_CONTAINER + '40',
  },
  breakdownTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toReceiveLabel: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.SECONDARY,
  },
  youOweLabel: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  breakdownTileVal: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  breakdownTileSub: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  reconcileText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  updatedTimeText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  noticeCol: {
    flex: 1,
    gap: 2,
  },
  noticeTitle: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  noticeDesc: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  ledgerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 4,
  },
  ledgerHeaderTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ledgerHeaderTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  peopleCountPill: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  peopleCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  sortByDebtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortByDebtText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.PRIMARY,
  },
  sortByDebtIcon: {
    fontSize: 14,
    color: Colors.PRIMARY,
  },
  memberList: {
    gap: Spacing.sm + 2,
  },
  memberCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  memberCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  memberInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
  },
  memberNamesCol: {
    flex: 1,
    gap: 2,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  groupPill: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  groupPillText: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  memberReason: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  amountStatusCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  relationLabel: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
  },
  memberAmountVal: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: '800',
  },
  memberActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_CONTAINER_LOW,
  },
  dateInfoText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  actionBtnsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  settleBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.lg,
  },
  settleBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  remindBtn: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.lg,
  },
  remindBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  recordBtn: {
    backgroundColor: Colors.SECONDARY,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.lg,
  },
  recordBtnText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  historyBtn: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
  },
  historyBtnText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  bottomActionsWrap: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  recordSettlementBigBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  recordSettlementBigBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  exportGridRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  exportToolBtn: {
    flex: 1,
    height: 40,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  exportToolBtnText: {
    fontSize: Typography.labelMd.fontSize,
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
});
