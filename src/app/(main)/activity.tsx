import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

interface ActivityItem {
  id: string;
  type: 'expense' | 'settlement' | 'contribution' | 'member';
  titleEn: string;
  titleFr: string;
  actorName: string;
  actorInitials: string;
  actorAvatar?: string;
  time: string;
  dateGroup: 'today' | 'yesterday' | 'earlier';
  category?: string;
  categoryIcon?: string;
  description: string;
  amountUgx?: number;
  amountPrefix?: string;
  amountColor?: string;
  groupName: string;
  badgeLabelEn: string;
  badgeLabelFr: string;
  badgeBg: string;
  badgeColor: string;
  badgeIcon?: string;
  expenseId?: string;
  isYou?: boolean;
}

const ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    type: 'expense',
    titleEn: 'Jane Doe added an expense',
    titleFr: 'Jane Doe a ajouté une dépense',
    actorName: 'Jane Doe',
    actorInitials: 'JD',
    time: '11:30 AM',
    dateGroup: 'today',
    category: 'Food & Groceries',
    categoryIcon: '🛒',
    description: 'Weekly supermarket shopping at Carrefour',
    amountUgx: 80000,
    amountPrefix: '',
    groupName: 'Family',
    badgeLabelEn: 'Pending Approval',
    badgeLabelFr: 'En attente',
    badgeBg: Colors.TERTIARY_FIXED,
    badgeColor: Colors.ON_TERTIARY_FIXED,
    badgeIcon: '⏳',
    expenseId: 'EXP-8891-UG',
  },
  {
    id: 'act-2',
    type: 'settlement',
    titleEn: 'Mike Doe settled up',
    titleFr: 'Mike Doe a réglé sa part',
    actorName: 'Mike Doe',
    actorInitials: 'MD',
    time: '08:45 AM',
    dateGroup: 'today',
    category: 'MTN MoMo Instant',
    categoryIcon: '📱',
    description: 'Groceries refund to Jane',
    amountUgx: 50000,
    amountPrefix: '',
    amountColor: Colors.SECONDARY,
    groupName: 'Family (Famille)',
    badgeLabelEn: 'Settled',
    badgeLabelFr: 'Réglé',
    badgeBg: Colors.SECONDARY_CONTAINER,
    badgeColor: Colors.ON_SECONDARY_CONTAINER,
    badgeIcon: '✓',
  },
  {
    id: 'act-3',
    type: 'contribution',
    titleEn: 'John Doe (You) contributed',
    titleFr: 'John Doe a cotisé',
    actorName: 'John Doe',
    actorInitials: 'You',
    time: '10:30 AM',
    dateGroup: 'yesterday',
    category: 'Pool Top-up • Family Pot',
    categoryIcon: '🏦',
    description: 'Automatic scheduled deposit',
    amountUgx: 100000,
    amountPrefix: '+',
    amountColor: Colors.PRIMARY,
    groupName: 'Family Pot',
    badgeLabelEn: 'Pool Funded',
    badgeLabelFr: 'Cagnotte Alimentée',
    badgeBg: Colors.PRIMARY_FIXED,
    badgeColor: Colors.ON_PRIMARY_FIXED,
    badgeIcon: '🏛️',
    isYou: true,
  },
  {
    id: 'act-4',
    type: 'expense',
    titleEn: 'Sara Doe approved an expense',
    titleFr: 'Sara Doe a validé une dépense',
    actorName: 'Sara Doe',
    actorInitials: 'SD',
    time: '04:15 PM',
    dateGroup: 'yesterday',
    category: 'Transport & Fuel',
    categoryIcon: '🚗',
    description: 'Vacation Trip highway fuel',
    amountUgx: 60000,
    amountPrefix: '',
    groupName: 'Vacation Trip',
    badgeLabelEn: 'Approved ✓',
    badgeLabelFr: 'Validé ✓',
    badgeBg: Colors.SECONDARY_CONTAINER,
    badgeColor: Colors.ON_SECONDARY_CONTAINER,
    badgeIcon: '✓',
  },
  {
    id: 'act-5',
    type: 'member',
    titleEn: 'Sara Doe joined the group',
    titleFr: 'Sara Doe a rejoint le groupe',
    actorName: 'Sara Doe',
    actorInitials: 'SD',
    time: '06:20 PM',
    dateGroup: 'earlier',
    category: 'Joined "Family (Famille)"',
    categoryIcon: '👤',
    description: 'Via invite link: ABCD-1234',
    groupName: 'Family',
    badgeLabelEn: 'Member',
    badgeLabelFr: 'Membre',
    badgeBg: Colors.SURFACE_CONTAINER,
    badgeColor: Colors.ON_SURFACE_VARIANT,
  },
];

export default function ActivityFeedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<'all' | 'expense' | 'settlement' | 'member'>('all');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const handleExport = (type: 'csv' | 'pdf') => {
    const rateCheck = RateLimiter.check('export_activity');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('export_activity', true);
    showToast(
      lang === 'fr'
        ? `Rapport ${type.toUpperCase()} généré avec succès !`
        : `${type.toUpperCase()} report generated successfully!`
    );
  };

  const filteredItems = ACTIVITIES.filter((item) => {
    if (activeTab !== 'all' && item.type !== activeTab) return false;
    if (selectedGroup !== 'all' && !item.groupName.toLowerCase().includes(selectedGroup.toLowerCase())) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchText = `${item.titleEn} ${item.titleFr} ${item.description} ${item.category || ''}`.toLowerCase();
      if (!matchText.includes(q)) return false;
    }
    return true;
  });

  const todayItems = filteredItems.filter((i) => i.dateGroup === 'today');
  const yesterdayItems = filteredItems.filter((i) => i.dateGroup === 'yesterday');
  const earlierItems = filteredItems.filter((i) => i.dateGroup === 'earlier');

  const renderActivityCard = (item: ActivityItem) => {
    const title = lang === 'fr' ? item.titleFr : item.titleEn;
    const badgeLabel = lang === 'fr' ? item.badgeLabelFr : item.badgeLabelEn;
    const formattedAmount = item.amountUgx ? `${item.amountPrefix || ''}${formatAmount(item.amountUgx)}` : null;

    return (
      <View key={item.id} style={[styles.activityCard, Shadows.sm]}>
        {/* Top: Avatar, Title & Time */}
        <View style={styles.cardHeader}>
          <View style={styles.actorRow}>
            <View
              style={[
                styles.actorAvatarCircle,
                item.isYou ? { backgroundColor: Colors.PRIMARY_FIXED } : { backgroundColor: Colors.SURFACE_CONTAINER_HIGH },
              ]}
            >
              <Text
                style={[
                  styles.actorInitials,
                  item.isYou ? { color: Colors.ON_PRIMARY_FIXED } : { color: Colors.PRIMARY },
                ]}
              >
                {item.actorInitials}
              </Text>
            </View>

            <View style={styles.actorInfo}>
              <View style={styles.actorTitleRow}>
                <Text style={styles.actorTitleText} numberOfLines={1}>
                  {title}
                </Text>
                {item.isYou && (
                  <View style={styles.youBadge}>
                    <Text style={styles.youBadgeText}>You</Text>
                  </View>
                )}
              </View>
              <Text style={styles.actorSubText} numberOfLines={1}>
                {item.groupName}
              </Text>
            </View>
          </View>

          <Text style={styles.timeText}>{item.time}</Text>
        </View>

        {/* Inner Card Details Box */}
        <View style={styles.cardDetailBox}>
          <View style={styles.detailTopRow}>
            <View style={styles.categoryTitleGroup}>
              {item.categoryIcon && (
                <Text style={{ fontSize: 16 }}>{item.categoryIcon}</Text>
              )}
              <Text style={styles.categoryTitleText}>{item.category}</Text>
            </View>
            {formattedAmount && (
              <Text
                style={[
                  styles.cardAmount,
                  item.amountColor ? { color: item.amountColor } : { color: Colors.ON_SURFACE },
                ]}
              >
                {formattedAmount}
              </Text>
            )}
          </View>

          <Text style={styles.descriptionText}>"{item.description}"</Text>

          <View style={styles.detailBottomRow}>
            <View style={[styles.statusBadge, { backgroundColor: item.badgeBg }]}>
              {item.badgeIcon && (
                <Text style={[styles.badgeIcon, { color: item.badgeColor }]}>
                  {item.badgeIcon}
                </Text>
              )}
              <Text style={[styles.badgeLabel, { color: item.badgeColor }]}>
                {badgeLabel}
              </Text>
            </View>
            <Text style={styles.groupMetaText}>Group: {item.groupName}</Text>
          </View>
        </View>

        {/* Footer Link if Expense */}
        {item.type === 'expense' && (
          <View style={styles.cardFooter}>
            <Text style={styles.idText}>ID: {item.expenseId || 'EXP-9482-UG'}</Text>
            <Pressable
              style={styles.viewDetailsBtn}
              onPress={() => router.push('/(main)/expense-details' as any)}
            >
              <Text style={styles.viewDetailsText}>{t.activityFeed.viewDetails}</Text>
              <Text style={styles.viewDetailsArrow}>↗</Text>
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
          <Text style={styles.toastIcon}>✓</Text>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Screen Header & Live Sync Status ── */}
        <View style={styles.screenHeader}>
          <View style={styles.syncStatusRow}>
            <View style={styles.syncIndicator}>
              <View style={styles.pulsingSyncDot} />
              <Text style={styles.syncStatusText}>{t.activityFeed.syncActive}</Text>
            </View>
            <View style={styles.syncTimeRow}>
              <Text style={{ fontSize: 13 }}>🕒</Text>
              <Text style={styles.syncTimeText}>2m ago</Text>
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
        <Pressable
          style={[styles.approvalsCallout, Shadows.sm]}
          onPress={() => router.push('/(main)/approvals' as any)}
        >
          <View style={styles.approvalsCalloutLeft}>
            <View style={styles.approvalsIconWrap}>
              <Text style={{ fontSize: 18 }}>🔔</Text>
            </View>
            <View>
              <Text style={styles.approvalsCalloutTitle}>
                {t.activityFeed.pendingApprovalsBanner} (3)
              </Text>
              <Text style={styles.approvalsCalloutSub}>
                {lang === 'en' ? 'Review & settle shared expenses' : 'Examinez et validez les dépenses'}
              </Text>
            </View>
          </View>
          <View style={styles.approvalsCalloutBtn}>
            <Text style={styles.approvalsCalloutBtnText}>{t.activityFeed.reviewBtn} →</Text>
          </View>
        </Pressable>

        {/* ── Filter & Segmentation Pills ── */}
        <View style={styles.filterSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryPillsRow}
          >
            <Pressable
              style={[styles.catPill, activeTab === 'all' && styles.catPillActive]}
              onPress={() => setActiveTab('all')}
            >
              <Text style={[styles.catPillText, activeTab === 'all' && styles.catPillTextActive]}>
                {t.activityFeed.tabAll}
              </Text>
              <View style={[styles.catPillCount, activeTab === 'all' && styles.catPillCountActive]}>
                <Text style={[styles.catPillCountText, activeTab === 'all' && styles.catPillCountTextActive]}>
                  {ACTIVITIES.length}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'expense' && styles.catPillActive]}
              onPress={() => setActiveTab('expense')}
            >
              <Text style={[styles.catPillText, activeTab === 'expense' && styles.catPillTextActive]}>
                {t.activityFeed.tabExpenses}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'settlement' && styles.catPillActive]}
              onPress={() => setActiveTab('settlement')}
            >
              <Text style={[styles.catPillText, activeTab === 'settlement' && styles.catPillTextActive]}>
                {t.activityFeed.tabSettlements}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.catPill, activeTab === 'member' && styles.catPillActive]}
              onPress={() => setActiveTab('member')}
            >
              <Text style={[styles.catPillText, activeTab === 'member' && styles.catPillTextActive]}>
                {t.activityFeed.tabMembers}
              </Text>
            </Pressable>
          </ScrollView>

          {/* Secondary Group Selector & Search Bar */}
          <View style={[styles.groupSelectorBar, Shadows.sm]}>
            <Pressable
              style={styles.groupSelectorBtn}
              onPress={() =>
                setSelectedGroup((prev) =>
                  prev === 'all' ? 'Family' : prev === 'Family' ? 'Vacation' : 'all'
                )
              }
            >
              <Text style={{ fontSize: 16 }}>👥</Text>
              <Text style={styles.groupSelectorText} numberOfLines={1}>
                Filter:{' '}
                <Text style={{ fontWeight: '700' }}>
                  {selectedGroup === 'all'
                    ? 'All Groups (3)'
                    : selectedGroup === 'Family'
                    ? 'Family'
                    : 'Vacation Trip'}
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
                <Text style={{ fontSize: 16 }}>🔍</Text>
              </Pressable>
              <Pressable
                style={styles.toolIconBtn}
                onPress={() => router.push('/(main)/balances' as any)}
                accessibilityLabel="View Balances"
              >
                <Text style={{ fontSize: 16 }}>⚖️</Text>
              </Pressable>
            </View>
          </View>

          {/* Search Input Bar (Expandable) */}
          {showSearch && (
            <View style={styles.searchBarWrap}>
              <TextInput
                style={styles.searchInput}
                placeholder={lang === 'fr' ? 'Rechercher des activités...' : 'Search activities...'}
                placeholderTextColor={Colors.OUTLINE}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery('')}>
                  <Text style={{ fontSize: 16, color: Colors.OUTLINE }}>✕</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {/* ── Timeline Section ── */}
        <View style={styles.timelineSection}>
          {/* Today Group */}
          {todayItems.length > 0 && (
            <View style={styles.dateGroupWrap}>
              <View style={styles.dateGroupHeader}>
                <View style={styles.dateGroupDotTitle}>
                  <View style={[styles.dateDot, { backgroundColor: Colors.PRIMARY }]} />
                  <Text style={styles.dateGroupTitle}>
                    {t.activityFeed.today} •{' '}
                    <Text style={styles.dateGroupSub}>
                      {lang === 'en' ? "Aujourd'hui" : 'Today'}
                    </Text>
                  </Text>
                </View>
                <Text style={styles.datePill}>May 20, 2025</Text>
              </View>

              <View style={styles.cardsCol}>
                {todayItems.map(renderActivityCard)}
              </View>
            </View>
          )}

          {/* Yesterday Group */}
          {yesterdayItems.length > 0 && (
            <View style={styles.dateGroupWrap}>
              <View style={styles.dateGroupHeader}>
                <View style={styles.dateGroupDotTitle}>
                  <View style={[styles.dateDot, { backgroundColor: Colors.OUTLINE_VARIANT }]} />
                  <Text style={styles.dateGroupTitle}>
                    {t.activityFeed.yesterday} •{' '}
                    <Text style={styles.dateGroupSub}>
                      {lang === 'en' ? 'Hier' : 'Yesterday'}
                    </Text>
                  </Text>
                </View>
                <Text style={styles.datePill}>May 19, 2025</Text>
              </View>

              <View style={styles.cardsCol}>
                {yesterdayItems.map(renderActivityCard)}
              </View>
            </View>
          )}

          {/* Earlier Group */}
          {earlierItems.length > 0 && (
            <View style={styles.dateGroupWrap}>
              <View style={styles.dateGroupHeader}>
                <View style={styles.dateGroupDotTitle}>
                  <View style={[styles.dateDot, { backgroundColor: Colors.OUTLINE_VARIANT }]} />
                  <Text style={styles.dateGroupTitle}>
                    {t.activityFeed.earlier} •{' '}
                    <Text style={styles.dateGroupSub}>
                      {lang === 'en' ? 'Plus tôt' : 'Earlier'}
                    </Text>
                  </Text>
                </View>
                <Text style={styles.datePill}>May 18, 2025</Text>
              </View>

              <View style={styles.cardsCol}>
                {earlierItems.map(renderActivityCard)}
              </View>
            </View>
          )}
        </View>

        {/* ── Tamper-Proof Audit Trail Card ── */}
        <View style={[styles.auditCard, Shadows.sm]}>
          <View style={styles.auditCardHeader}>
            <View style={styles.auditTitleLeft}>
              <Text style={{ fontSize: 18 }}>🛡️</Text>
              <Text style={styles.auditCardTitle}>{t.activityFeed.auditTitle}</Text>
            </View>
            <Text style={styles.auditEventCount}>24 events</Text>
          </View>

          <Text style={styles.auditCardDesc}>{t.activityFeed.auditDesc}</Text>

          <View style={styles.auditActionBtnsRow}>
            <Pressable
              style={styles.exportBtn}
              onPress={() => handleExport('csv')}
              accessibilityLabel={t.activityFeed.exportCsv}
            >
              <Text style={{ fontSize: 15 }}>📥</Text>
              <Text style={styles.exportBtnText}>{t.activityFeed.exportCsv}</Text>
            </Pressable>

            <Pressable
              style={styles.exportBtn}
              onPress={() => handleExport('pdf')}
              accessibilityLabel={t.activityFeed.auditPdf}
            >
              <Text style={{ fontSize: 15 }}>📄</Text>
              <Text style={styles.exportBtnText}>{t.activityFeed.auditPdf}</Text>
            </Pressable>

            <Pressable
              style={[styles.exportBtn, { backgroundColor: Colors.PRIMARY_FIXED }]}
              onPress={() => router.push('/(main)/audit-log' as any)}
              accessibilityLabel="Full Audit Log"
            >
              <Text style={{ fontSize: 15 }}>🛡️</Text>
              <Text style={[styles.exportBtnText, { color: Colors.PRIMARY }]}>Audit Trail</Text>
            </Pressable>
          </View>

          {/* Idempotent sync badge */}
          <View style={styles.idempotentRow}>
            <View style={styles.idempotentDot} />
            <Text style={styles.idempotentText}>{t.activityFeed.offlineSyncText}</Text>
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

        {/* Tab 4: Activity (Active) */}
        <Pressable style={styles.tabBtn}>
          <Text style={{ fontSize: 20 }}>🔄</Text>
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>
            {t.dashboard.tabActivity}
          </Text>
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
});
