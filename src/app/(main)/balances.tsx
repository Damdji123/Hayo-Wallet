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
  BalancesResponse,
  GroupRecord,
  groupsApi,
  settlementsApi,
  usersApi,
} from '@/services/backend';
import { getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

interface LiveLedgerItem {
  id: string;
  groupId: string;
  groupName: string;
  currency: string;
  counterpartyId: string;
  name: string;
  initials: string;
  relation: 'you_owe' | 'owes_you' | 'settled';
  amountMinor: number;
  reason: string;
}

const DOT_COLORS = [
  Colors.PRIMARY,
  Colors.TERTIARY,
  Colors.SECONDARY,
  Colors.OUTLINE_VARIANT,
];

export default function BalancesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatMinorUnits, openCurrencySelector } = useCurrency();

  const [privacyHidden, setPrivacyHidden] = useState(false);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(paramGroupId || 'all');
  const [ledgerItems, setLedgerItems] = useState<LiveLedgerItem[]>([]);
  const [sortByDebt, setSortByDebt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const lastParamGroupRef = useRef<string | undefined>(paramGroupId);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const loadBalances = useCallback(async () => {
    try {
      setErrorMsg(null);
      const [allGroups, me] = await Promise.all([
        groupsApi.list(),
        usersApi.getMe().catch(() => null),
      ]);
      setGroups(allGroups);

      if (paramGroupId && lastParamGroupRef.current !== paramGroupId) {
        lastParamGroupRef.current = paramGroupId;
        if (allGroups.some((g) => g.id === paramGroupId)) {
          setSelectedGroupId(paramGroupId);
        }
      } else {
        setSelectedGroupId((prev) =>
          prev !== 'all' && !allGroups.some((g) => g.id === prev) ? 'all' : prev
        );
      }

      if (allGroups.length === 0) {
        setLedgerItems([]);
        setLastUpdatedAt(new Date());
        return;
      }

      const myId = me?.id || null;
      const results = await Promise.allSettled(
        allGroups.map(async (g) => {
          const data: BalancesResponse = await settlementsApi.getGroupBalances(g.id);
          return { group: g, data };
        })
      );

      const nextItems: LiveLedgerItem[] = [];

      for (const res of results) {
        if (res.status !== 'fulfilled') continue;
        const { group, data } = res.value;
        const bilateralCounterparties = new Set<string>();

        for (const s of data.suggestedSettlements) {
          if (myId && s.fromUser.id === myId) {
            bilateralCounterparties.add(s.toUser.id);
            const name =
              [s.toUser.firstName, s.toUser.lastName].filter(Boolean).join(' ').trim() ||
              s.toUser.email ||
              'Member';
            nextItems.push({
              id: `${group.id}_owe_${s.toUser.id}`,
              groupId: group.id,
              groupName: group.name,
              currency: group.baseCurrency,
              counterpartyId: s.toUser.id,
              name,
              initials: getInitials(s.toUser.firstName, s.toUser.lastName, 'SW'),
              relation: 'you_owe',
              amountMinor: s.amount,
              reason: lang === 'fr' ? 'Règlement simplifié' : 'Suggested settlement',
            });
          } else if (myId && s.toUser.id === myId) {
            bilateralCounterparties.add(s.fromUser.id);
            const name =
              [s.fromUser.firstName, s.fromUser.lastName].filter(Boolean).join(' ').trim() ||
              s.fromUser.email ||
              'Member';
            nextItems.push({
              id: `${group.id}_recv_${s.fromUser.id}`,
              groupId: group.id,
              groupName: group.name,
              currency: group.baseCurrency,
              counterpartyId: s.fromUser.id,
              name,
              initials: getInitials(s.fromUser.firstName, s.fromUser.lastName, 'SW'),
              relation: 'owes_you',
              amountMinor: s.amount,
              reason: lang === 'fr' ? 'Solde à recevoir' : 'Suggested receivable',
            });
          }
        }

        for (const mb of data.membersBalances) {
          if (myId && mb.user.id === myId) continue;
          if (bilateralCounterparties.has(mb.user.id)) continue;

          const name =
            [mb.user.firstName, mb.user.lastName].filter(Boolean).join(' ').trim() ||
            mb.user.email ||
            'Member';
          nextItems.push({
            id: `${group.id}_settled_${mb.user.id}`,
            groupId: group.id,
            groupName: group.name,
            currency: group.baseCurrency,
            counterpartyId: mb.user.id,
            name,
            initials: getInitials(mb.user.firstName, mb.user.lastName, 'SW'),
            relation: 'settled',
            amountMinor: 0,
            reason:
              lang === 'fr'
                ? `${mb.role} • Comptes équilibrés`
                : `${mb.role} • All accounts clear`,
          });
        }
      }

      setLedgerItems(nextItems);
      setLastUpdatedAt(new Date());
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger les soldes.'
            : 'Unable to load balances.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang, paramGroupId]);

  useFocusEffect(
    useCallback(() => {
      loadBalances();
    }, [loadBalances])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadBalances();
  }, [loadBalances]);

  // Filter & sort
  let items = ledgerItems.filter((item) => {
    if (selectedGroupId === 'all') return true;
    return item.groupId === selectedGroupId;
  });

  if (sortByDebt) {
    items = [...items].sort((a, b) => b.amountMinor - a.amountMinor);
  }

  const selectedGroupObj = groups.find((g) => g.id === selectedGroupId) || null;
  const heroCurrency =
    selectedGroupObj?.baseCurrency || groups[0]?.baseCurrency || currency.code;
  const uniqueActiveCurrencies = Array.from(
    new Set(items.filter((i) => i.amountMinor > 0).map((i) => i.currency))
  );
  const hasMixedCurrencies = uniqueActiveCurrencies.length > 1;

  const totalToReceiveMinor = items
    .filter((i) => i.relation === 'owes_you' && i.currency === heroCurrency)
    .reduce((acc, i) => acc + i.amountMinor, 0);
  const totalYouOweMinor = items
    .filter((i) => i.relation === 'you_owe' && i.currency === heroCurrency)
    .reduce((acc, i) => acc + i.amountMinor, 0);
  const netBalanceMinor = totalToReceiveMinor - totalYouOweMinor;

  const oweYouCount = items.filter((i) => i.relation === 'owes_you').length;
  const youOweCount = items.filter((i) => i.relation === 'you_owe').length;
  const activeBalancesCount = oweYouCount + youOweCount;

  const displayMoney = (amtMinor: number, currCode: string, prefix: string = '') => {
    if (privacyHidden) return '••••••••';
    return `${prefix}${formatMinorUnits(amtMinor, currCode)}`;
  };

  const handleRemind = async (item: LiveLedgerItem) => {
    const rateCheck = RateLimiter.check('send_reminder');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('send_reminder', true);

    const formatted = formatMinorUnits(item.amountMinor, item.currency);
    try {
      await Share.share({
        message:
          lang === 'fr'
            ? `Bonjour ${item.name}, rappel amical pour le solde de ${formatted} dans « ${item.groupName} » sur SharedWallet.`
            : `Hi ${item.name}, friendly settlement reminder for ${formatted} in "${item.groupName}" on SharedWallet.`,
        title: t.balances.title,
      });
    } catch {
      // Share cancelled
    }
    showToast(
      lang === 'fr'
        ? `Rappel de règlement prêt pour ${item.name}.`
        : `Payment reminder sent to ${item.name}.`
    );
  };

  const handleExportPdf = () => {
    const rateCheck = RateLimiter.check('export_balances');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('export_balances', true);
    const navGroupId = selectedGroupId !== 'all' ? selectedGroupId : groups[0]?.id;
    router.push(
      (navGroupId ? `/(main)/reports?groupId=${navGroupId}` : '/(main)/reports') as any
    );
  };

  const handleShareSummary = async () => {
    const netFormatted = `${netBalanceMinor >= 0 ? '+' : '-'}${formatMinorUnits(
      Math.abs(netBalanceMinor),
      heroCurrency
    )}`;
    const scopeLabel = selectedGroupObj?.name || (lang === 'fr' ? 'Tous les groupes' : 'All Groups');
    const summaryText =
      lang === 'fr'
        ? `Résumé SharedWallet (${scopeLabel}) — Solde net : ${netFormatted} • À recevoir : ${formatMinorUnits(
            totalToReceiveMinor,
            heroCurrency
          )} • Vous devez : ${formatMinorUnits(totalYouOweMinor, heroCurrency)}`
        : `SharedWallet Summary (${scopeLabel}) — Net: ${netFormatted} • To receive: ${formatMinorUnits(
            totalToReceiveMinor,
            heroCurrency
          )} • You owe: ${formatMinorUnits(totalYouOweMinor, heroCurrency)}`;

    try {
      await Share.share({ message: summaryText, title: t.balances.title });
      showToast(
        lang === 'fr' ? 'Résumé partagé avec succès !' : 'Balances summary shared!'
      );
    } catch {
      showToast(
        lang === 'fr' ? 'Résumé prêt au partage.' : 'Summary ready to share.'
      );
    }
  };

  const navGroupId = selectedGroupId !== 'all' ? selectedGroupId : groups[0]?.id;
  const lastUpdatedLabel = lastUpdatedAt
    ? lastUpdatedAt.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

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
            <Text style={styles.brandTitle}>{t.balances.title}</Text>
            <View style={styles.currencySubRow}>
              <View style={styles.activeDot} />
              <Text style={styles.currencySubText}>{heroCurrency}</Text>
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
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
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
              source={
                privacyHidden
                  ? require('@/assets/images/ClosedEye.png')
                  : require('@/assets/images/OpenEye.png')
              }
              style={{ width: 20, height: 20 }}
              resizeMode="contain"
            />
          </Pressable>
        </View>

        {loading && groups.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadBalances}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : groups.length === 0 ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Image
              source={require('@/assets/images/group.jpeg')}
              style={{ width: 48, height: 48, borderRadius: Radius.lg }}
              resizeMode="cover"
            />
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucun groupe actif' : 'No Active Groups'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Créez ou rejoignez un portefeuille partagé pour suivre les dettes et règlements.'
                : 'Create or join a shared wallet to view bilateral debts and settlements.'}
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
            {/* ── Filter Pills Carousel ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterCarousel}
            >
              <Pressable
                style={[styles.groupChip, selectedGroupId === 'all' && styles.groupChipActive]}
                onPress={() => setSelectedGroupId('all')}
              >
                <Text
                  style={[
                    styles.groupChipText,
                    selectedGroupId === 'all' && styles.groupChipTextActive,
                  ]}
                >
                  {lang === 'fr' ? 'Tous' : 'All Groups'} ({groups.length})
                </Text>
              </Pressable>

              {groups.map((g, idx) => {
                const isSelected = selectedGroupId === g.id;
                return (
                  <Pressable
                    key={g.id}
                    style={[styles.groupChip, isSelected && styles.groupChipActive]}
                    onPress={() => setSelectedGroupId(g.id)}
                  >
                    <View
                      style={[
                        styles.groupDot,
                        { backgroundColor: DOT_COLORS[idx % DOT_COLORS.length] },
                      ]}
                    />
                    <Text
                      style={[
                        styles.groupChipText,
                        isSelected && styles.groupChipTextActive,
                      ]}
                    >
                      {g.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* ── Main Hero Balance Card ── */}
            <View style={[styles.heroCard, Shadows.sm]}>
              <View style={styles.heroTopRow}>
                <Text style={styles.heroTopLabel}>
                  {t.balances.overallNet}
                  {hasMixedCurrencies ? ` (${heroCurrency})` : ''}
                </Text>
                <View style={styles.activeBalancesBadge}>
                  <View style={styles.pulsingDot} />
                  <Text style={styles.activeBalancesText}>
                    {activeBalancesCount}{' '}
                    {lang === 'fr' ? 'Soldes Actifs' : 'Active Balances'}
                  </Text>
                </View>
              </View>

              <View style={styles.heroAmountWrap}>
                <Text style={styles.heroAmountLabel}>
                  {netBalanceMinor >= 0 ? t.balances.youAreOwed : t.balances.youOwe}
                </Text>
                <Text
                  style={[
                    styles.heroMainAmount,
                    netBalanceMinor < 0 && { color: Colors.ERROR },
                  ]}
                >
                  {displayMoney(
                    Math.abs(netBalanceMinor),
                    heroCurrency,
                    netBalanceMinor >= 0 ? '+' : '-'
                  )}
                </Text>
                <Text style={styles.heroSubNotice}>
                  {selectedGroupObj
                    ? `${selectedGroupObj.name} • ${selectedGroupObj.baseCurrency}`
                    : lang === 'fr'
                      ? `Calculé sur ${groups.length} groupe(s)`
                      : `Auto-calculated across ${groups.length} group(s)`}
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
                    {displayMoney(totalToReceiveMinor, heroCurrency)}
                  </Text>
                  <Text style={styles.breakdownTileSub}>
                    {oweYouCount} {lang === 'fr' ? 'membre(s)' : 'member(s) owe you'}
                  </Text>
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
                    {displayMoney(totalYouOweMinor, heroCurrency)}
                  </Text>
                  <Text style={styles.breakdownTileSub}>
                    {youOweCount} {lang === 'fr' ? 'en attente' : 'member(s) pending'}
                  </Text>
                </View>
              </View>

              <View style={styles.heroFooter}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Image
                    source={require('@/assets/images/padlock.jpeg')}
                    style={{ width: 14, height: 14, borderRadius: 7, marginRight: 4 }}
                    resizeMode="cover"
                  />
                  <Text style={styles.reconcileText}>
                    {lang === 'fr' ? 'Synchronisé avec le serveur' : 'Synced with ledger'}
                  </Text>
                </View>
                <Text style={styles.updatedTimeText}>{lastUpdatedLabel}</Text>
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
                  <Text style={styles.peopleCountText}>
                    {items.length} {lang === 'fr' ? 'membres' : 'people'}
                  </Text>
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
                        <View
                          style={[
                            styles.avatarCircle,
                            {
                              backgroundColor: isYouOwe
                                ? Colors.ERROR_CONTAINER
                                : isOwed
                                  ? Colors.SECONDARY_CONTAINER
                                  : Colors.SURFACE_CONTAINER_HIGH,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.avatarInitials,
                              {
                                color: isYouOwe
                                  ? Colors.ON_ERROR_CONTAINER
                                  : isOwed
                                    ? Colors.ON_SECONDARY_CONTAINER
                                    : Colors.ON_SURFACE_VARIANT,
                              },
                            ]}
                          >
                            {item.initials}
                          </Text>
                        </View>
                        <View style={styles.memberNamesCol}>
                          <View style={styles.nameBadgeRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <View style={styles.groupPill}>
                              <Text style={styles.groupPillText}>{item.groupName}</Text>
                            </View>
                          </View>
                          <Text style={styles.memberReason} numberOfLines={1}>
                            {item.reason}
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
                          {displayMoney(
                            item.amountMinor,
                            item.currency,
                            isOwed ? '+' : ''
                          )}
                        </Text>
                      </View>
                    </View>

                    {/* Card Action Row */}
                    <View style={styles.memberActionRow}>
                      <Text style={styles.dateInfoText}>{item.currency}</Text>

                      <View style={styles.actionBtnsGroup}>
                        {isYouOwe && (
                          <Pressable
                            style={[styles.settleBtn, Shadows.sm]}
                            onPress={() =>
                              router.push(
                                `/(main)/settle-up?groupId=${item.groupId}&toUserId=${item.counterpartyId}&amount=${item.amountMinor}&currency=${item.currency}&recipientName=${encodeURIComponent(item.name)}&groupName=${encodeURIComponent(item.groupName)}` as any
                              )
                            }
                          >
                            <Text style={styles.settleBtnText}>{t.balances.settleUpBtn}</Text>
                          </Pressable>
                        )}

                        {isOwed && (
                          <>
                            <Pressable
                              style={styles.remindBtn}
                              onPress={() => handleRemind(item)}
                            >
                              <Text style={styles.remindBtnText}>{t.balances.remindBtn}</Text>
                            </Pressable>
                            <Pressable
                              style={styles.recordBtn}
                              onPress={() =>
                                router.push(`/(main)/activity?groupId=${item.groupId}` as any)
                              }
                            >
                              <Text style={styles.recordBtnText}>{t.balances.viewHistory}</Text>
                            </Pressable>
                          </>
                        )}

                        {isSettled && (
                          <Pressable
                            style={styles.historyBtn}
                            onPress={() =>
                              router.push(`/(main)/activity?groupId=${item.groupId}` as any)
                            }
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
                onPress={() =>
                  router.push(
                    (navGroupId
                      ? `/(main)/settle-up?groupId=${navGroupId}`
                      : '/(main)/settle-up') as any
                  )
                }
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
                  style={[
                    styles.exportToolBtn,
                    Shadows.sm,
                    { backgroundColor: Colors.PRIMARY_FIXED },
                  ]}
                  onPress={() =>
                    router.push(
                      (navGroupId
                        ? `/(main)/contributions?groupId=${navGroupId}`
                        : '/(main)/contributions') as any
                    )
                  }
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
          </>
        )}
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
    ...Typography.labelMd,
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
