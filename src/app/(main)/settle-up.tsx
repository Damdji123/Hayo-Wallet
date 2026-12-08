import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import { ApiError, generateIdempotencyKey } from '@/services/api';
import {
  BalancesResponse,
  GroupDetailsResponse,
  GroupRecord,
  groupsApi,
  settlementsApi,
  usersApi,
} from '@/services/backend';
import { isOfflineNetworkError, offlineCache } from '@/services/offline-queue';
import { getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';

const firstParam = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export default function SettleUpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    groupId?: string | string[];
    toUserId?: string | string[];
    amount?: string | string[];
    currency?: string | string[];
    recipientName?: string | string[];
    groupName?: string | string[];
  }>();

  const paramGroupId = firstParam(params.groupId);
  const paramToUserId = firstParam(params.toUserId);
  const paramAmountStr = firstParam(params.amount);
  const paramCurrency = firstParam(params.currency);
  const paramRecipientName = firstParam(params.recipientName);
  const paramGroupName = firstParam(params.groupName);

  const { lang, setLang, t } = useLanguage();
  const { userId: authUserId } = useAuth();
  const { enqueueOperation, markOffline, markOnline, syncVersion } =
    useOfflineSync();
  const { currency, formatMinorUnits, fromMinorUnits, toMinorUnits, openCurrencySelector } =
    useCurrency();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(paramGroupId || null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [groupBalances, setGroupBalances] = useState<BalancesResponse | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedToUserId, setSelectedToUserId] = useState<string | null>(paramToUserId || null);

  const [rawAmount, setRawAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptSizeKb, setReceiptSizeKb] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const lastParamKeyRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const applyGroupInit = (list: GroupRecord[], meId: string | null) => {
          setGroups(list);
          if (meId) {
            setCurrentUserId(meId);
          }

          const paramKey = `${paramGroupId || ''}:${paramToUserId || ''}:${paramAmountStr || ''}`;
          if (lastParamKeyRef.current !== paramKey) {
            lastParamKeyRef.current = paramKey;
            if (paramGroupId && list.some((g) => g.id === paramGroupId)) {
              setSelectedGroupId(paramGroupId);
            } else {
              setSelectedGroupId(list[0]?.id ?? null);
            }
          } else {
            setSelectedGroupId((prev) =>
              prev && list.some((g) => g.id === prev) ? prev : list[0]?.id ?? null,
            );
          }
        };

        try {
          setErrorMsg(null);
          const [list, me] = await Promise.all([
            groupsApi.list(),
            usersApi.getMe().catch(() => null),
          ]);
          if (!active) return;

          markOnline();
          if (authUserId) {
            void offlineCache.writeCache(authUserId, 'settle_init', {
              list,
              meId: me?.id ?? null,
            });
          }
          applyGroupInit(list, me?.id ?? null);
        } catch (err) {
          if (!active) return;
          if (isOfflineNetworkError(err)) {
            markOffline();
            if (authUserId) {
              const cached = await offlineCache.readCache<{
                list?: GroupRecord[];
                meId?: string | null;
              }>(authUserId, 'settle_init');
              if (!active) return;
              if (cached?.list && cached.list.length > 0) {
                applyGroupInit(cached.list, cached.meId ?? null);
                return;
              }
            }
          }
          setErrorMsg(
            err instanceof ApiError
              ? err.message
              : lang === 'fr'
                ? 'Impossible de charger vos groupes.'
                : 'Unable to load groups for settlement.',
          );
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [
      authUserId,
      lang,
      markOffline,
      markOnline,
      paramAmountStr,
      paramGroupId,
      paramToUserId,
    ]),
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!selectedGroupId) {
        setGroupDetails(null);
        setGroupBalances(null);
        setSelectedToUserId(null);
        setRawAmount('');
        return;
      }

      const applyGroupBalances = (
        details: GroupDetailsResponse,
        balances: BalancesResponse,
      ) => {
        setGroupDetails(details);
        setGroupBalances(balances);

        const eligible = details.members.filter(
          (m) => m.status === 'ACTIVE' && m.userId !== currentUserId,
        );

        let nextRecipient =
          paramGroupId === selectedGroupId &&
          paramToUserId &&
          eligible.some((m) => m.userId === paramToUserId)
            ? paramToUserId
            : null;

        if (!nextRecipient) {
          const suggested = balances.suggestedSettlements.find(
            (s) => currentUserId && s.fromUser.id === currentUserId,
          );
          if (suggested && eligible.some((m) => m.userId === suggested.toUser.id)) {
            nextRecipient = suggested.toUser.id;
          }
        }

        if (!nextRecipient) {
          nextRecipient = eligible[0]?.userId || null;
        }

        setSelectedToUserId(nextRecipient);

        const grpCurr = details.baseCurrency || paramCurrency || currency.code;
        const matchedDebt = balances.suggestedSettlements.find(
          (s) =>
            currentUserId &&
            s.fromUser.id === currentUserId &&
            nextRecipient &&
            s.toUser.id === nextRecipient,
        )?.amount;

        const parsedParamAmt = paramAmountStr ? parseInt(paramAmountStr, 10) : 0;
        const initialMinor =
          matchedDebt ??
          (paramGroupId === selectedGroupId &&
          paramToUserId === nextRecipient &&
          Number.isFinite(parsedParamAmt) &&
          parsedParamAmt > 0
            ? parsedParamAmt
            : 0);

        setRawAmount(
          initialMinor > 0 ? String(fromMinorUnits(initialMinor, grpCurr)) : '',
        );
      };

      try {
        setErrorMsg(null);
        const [details, balances] = await Promise.all([
          groupsApi.getDetails(selectedGroupId),
          settlementsApi.getGroupBalances(selectedGroupId),
        ]);
        if (!active) return;

        markOnline();
        if (authUserId) {
          void offlineCache.writeCache(
            authUserId,
            `settle_group_${selectedGroupId}`,
            { details, balances },
          );
        }
        applyGroupBalances(details, balances);
      } catch (err) {
        if (!active) return;
        if (isOfflineNetworkError(err)) {
          markOffline();
          if (authUserId) {
            const cached = await offlineCache.readCache<{
              details?: GroupDetailsResponse;
              balances?: BalancesResponse;
            }>(authUserId, `settle_group_${selectedGroupId}`);
            if (!active) return;
            if (cached?.details && cached?.balances) {
              applyGroupBalances(cached.details, cached.balances);
              return;
            }
          }
        }
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : lang === 'fr'
              ? 'Impossible de charger les soldes du groupe.'
              : 'Unable to load group balances.',
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [
    authUserId,
    currency.code,
    currentUserId,
    fromMinorUnits,
    lang,
    markOffline,
    markOnline,
    paramAmountStr,
    paramCurrency,
    paramGroupId,
    paramToUserId,
    selectedGroupId,
    syncVersion,
  ]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const activeCurrency =
    groupDetails?.baseCurrency || selectedGroup?.baseCurrency || paramCurrency || currency.code;

  const otherMembers = (groupDetails?.members || []).filter(
    (m) => m.status === 'ACTIVE' && m.userId !== currentUserId
  );
  const recipientMember = otherMembers.find((m) => m.userId === selectedToUserId) || null;
  const recipientName = recipientMember
    ? [recipientMember.user.firstName, recipientMember.user.lastName]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      recipientMember.user.email ||
      'Member'
    : paramRecipientName || 'Member';
  const recipientFirstName =
    recipientMember?.user.firstName || recipientName.split(' ')[0] || 'Member';
  const recipientInitials = recipientMember
    ? getInitials(recipientMember.user.firstName, recipientMember.user.lastName, 'SW')
    : recipientName.slice(0, 2).toUpperCase() || 'SW';

  const matchedDebtMinor =
    groupBalances?.suggestedSettlements.find(
      (s) =>
        currentUserId &&
        s.fromUser.id === currentUserId &&
        selectedToUserId &&
        s.toUser.id === selectedToUserId
    )?.amount ?? 0;
  const parsedParamAmt = paramAmountStr ? parseInt(paramAmountStr, 10) : 0;
  const suggestedDebtMinor =
    matchedDebtMinor > 0
      ? matchedDebtMinor
      : paramGroupId === selectedGroupId &&
          paramToUserId === selectedToUserId &&
          Number.isFinite(parsedParamAmt) &&
          parsedParamAmt > 0
        ? parsedParamAmt
        : 0;

  const handleSelectRecipient = (userId: string) => {
    setSelectedToUserId(userId);
    const debt =
      groupBalances?.suggestedSettlements.find(
        (s) => currentUserId && s.fromUser.id === currentUserId && s.toUser.id === userId
      )?.amount ?? 0;
    setRawAmount(debt > 0 ? String(fromMinorUnits(debt, activeCurrency)) : '');
  };

  const currentAmountNum = parseFloat(rawAmount.replace(/,/g, '').replace(/[^0-9.]/g, '')) || 0;
  const enteredMinor = currentAmountNum > 0 ? toMinorUnits(currentAmountNum, activeCurrency) : 0;
  const remainingMinor = Math.max(0, suggestedDebtMinor - enteredMinor);

  const nowFormatted = new Date().toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handlePickReceipt = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileSize = asset.fileSize || 200 * 1024;
        const MAX_SIZE = 5 * 1024 * 1024; // 5MB

        if (fileSize > MAX_SIZE) {
          showToast(
            lang === 'fr'
              ? 'Taille de fichier max dépassée (5 Mo).'
              : 'File size exceeds 5MB limit.'
          );
          return;
        }

        setReceiptUri(asset.uri);
        setReceiptFileName(asset.fileName || 'Receipt_Proof.jpg');
        setReceiptSizeKb(Math.round(fileSize / 1024));
        showToast(
          lang === 'fr' ? 'Reçu joint avec succès !' : 'Receipt attached successfully!'
        );
      }
    } catch {
      showToast(
        lang === 'fr'
          ? 'Impossible de charger l’image.'
          : 'Could not access image library.'
      );
    }
  };

  const handlePreset = (type: 'full' | 'half') => {
    if (suggestedDebtMinor <= 0) return;
    if (type === 'full') {
      setRawAmount(String(fromMinorUnits(suggestedDebtMinor, activeCurrency)));
    } else {
      setRawAmount(String(fromMinorUnits(Math.round(suggestedDebtMinor / 2), activeCurrency)));
    }
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!selectedGroupId || !selectedToUserId) {
      showToast(
        lang === 'fr'
          ? 'Sélectionnez un groupe et un bénéficiaire.'
          : 'Please select a group and recipient.'
      );
      return;
    }

    if (enteredMinor < 1) {
      showToast(t.settleUp.toastAmountError);
      return;
    }

    const rateCheck = RateLimiter.check('record_settlement');
    if (!rateCheck.allowed) {
      showToast(t.settleUp.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }

    setIsSubmitting(true);
    RateLimiter.record('record_settlement', true);

    const idempotencyKey = generateIdempotencyKey('idem_set');
    const methodTag = paymentMethod.toUpperCase();
    const description = note.trim()
      ? `[${methodTag}] ${note.trim()}`
      : `[${methodTag}] Settlement`;

    try {
      await settlementsApi.create({
        groupId: selectedGroupId,
        toUserId: selectedToUserId,
        amount: enteredMinor,
        currency: activeCurrency,
        description,
        idempotencyKey,
      });

      markOnline();
      showToast(t.settleUp.toastSuccess);
      setTimeout(() => {
        router.replace(`/(main)/balances?groupId=${selectedGroupId}` as any);
      }, 600);
    } catch (err) {
      if (isOfflineNetworkError(err) && authUserId) {
        await enqueueOperation({
          operationId: `sync_${idempotencyKey}`,
          entityType: 'SETTLEMENT',
          label: recipientName,
          amountMinor: enteredMinor,
          currency: activeCurrency,
          payload: {
            groupId: selectedGroupId,
            toUserId: selectedToUserId,
            amount: enteredMinor,
            currency: activeCurrency,
            description,
            idempotencyKey,
          },
        });

        showToast(
          lang === 'fr'
            ? 'Hors ligne : règlement enregistré dans la file de synchronisation.'
            : 'Offline: settlement saved to sync queue.',
        );
        setTimeout(() => {
          router.replace('/(main)/dashboard' as any);
        }, 700);
        return;
      }

      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer le règlement.'
            : 'Unable to record settlement.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemindInstead = async () => {
    const grpLabel = groupDetails?.name || paramGroupName || 'SharedWallet';
    const amtText = formatMinorUnits(
      enteredMinor > 0 ? enteredMinor : suggestedDebtMinor,
      activeCurrency
    );
    try {
      await Share.share({
        message:
          lang === 'fr'
            ? `Bonjour ${recipientName}, point de suivi concernant le règlement de ${amtText} dans « ${grpLabel} » sur SharedWallet.`
            : `Hi ${recipientName}, following up on the ${amtText} balance in "${grpLabel}" on SharedWallet.`,
        title: t.settleUp.title,
      });
    } catch {
      // Share cancelled
    }
    showToast(
      lang === 'fr'
        ? `Rappel prêt pour ${recipientName}.`
        : `Reminder sent to ${recipientName}.`
    );
  };

  const fullMinor = suggestedDebtMinor;
  const halfMinor = suggestedDebtMinor > 0 ? Math.round(suggestedDebtMinor / 2) : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Top Header Bar ── */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backBtn}
              onPress={() => router.back()}
              accessibilityLabel={t.settleUp.backAria}
            >
              <Text style={styles.backBtnText}>{t.common.back}</Text>
            </Pressable>

            <View style={styles.headerTitleCol}>
              <Text style={styles.headerTitle}>{t.settleUp.title}</Text>
              <Text style={styles.headerSub} numberOfLines={1}>
                {groupDetails?.name || paramGroupName || t.settleUp.groupSubtitle}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            {/* Currency Switcher Chip */}
            <Pressable
              style={styles.currencyChip}
              onPress={openCurrencySelector}
              accessibilityLabel="Switch active currency"
            >
              <Text style={styles.currencyChipCode}>{activeCurrency}</Text>
            </Pressable>

            {/* Language Toggle */}
            <View style={styles.langToggle}>
              <Pressable
                style={[styles.langTab, lang === 'en' && styles.langTabActive]}
                onPress={() => setLang('en')}
              >
                <Text style={[styles.langTabText, lang === 'en' && styles.langTabTextActive]}>
                  EN
                </Text>
              </Pressable>
              <Pressable
                style={[styles.langTab, lang === 'fr' && styles.langTabActive]}
                onPress={() => setLang('fr')}
              >
                <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>
                  FR
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* ── Feedback Toast ── */}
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
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Group Switcher (if multiple groups) ── */}
          {groups.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.selectorRow}
            >
              {groups.map((g) => {
                const active = g.id === selectedGroupId;
                return (
                  <Pressable
                    key={g.id}
                    style={[styles.selectorChip, active && styles.selectorChipActive]}
                    onPress={() => setSelectedGroupId(g.id)}
                  >
                    <Text style={[styles.selectorChipText, active && styles.selectorChipTextActive]}>
                      {g.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={Colors.PRIMARY} />
            </View>
          ) : errorMsg ? (
            <View style={[styles.errorBanner, Shadows.sm]}>
              <Text style={styles.errorText}>{errorMsg}</Text>
              <Pressable style={styles.retryBtn} onPress={() => router.replace('/(main)/balances' as any)}>
                <Text style={styles.retryBtnText}>{t.common.back}</Text>
              </Pressable>
            </View>
          ) : !selectedGroupId || otherMembers.length === 0 ? (
            <View style={[styles.emptyCard, Shadows.sm]}>
              <Image
                source={require('@/assets/images/group.jpeg')}
                style={{ width: 48, height: 48, borderRadius: Radius.lg }}
                resizeMode="cover"
              />
              <Text style={styles.emptyTitle}>
                {lang === 'fr' ? 'Aucun destinataire disponible' : 'No Recipients Available'}
              </Text>
              <Text style={styles.emptySub}>
                {lang === 'fr'
                  ? 'Ajoutez d’autres membres dans un groupe pour enregistrer un règlement.'
                  : 'Invite at least one other member to a group wallet to record a settlement.'}
              </Text>
              <Pressable
                style={styles.retryBtn}
                onPress={() => router.replace('/(main)/groups' as any)}
              >
                <Text style={styles.retryBtnText}>{t.groups.tabMyGroups}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* ── Recipient Switcher (if multiple members in group) ── */}
              {otherMembers.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.selectorRow}
                >
                  {otherMembers.map((m) => {
                    const mName =
                      [m.user.firstName, m.user.lastName].filter(Boolean).join(' ').trim() ||
                      m.user.email ||
                      'Member';
                    const active = m.userId === selectedToUserId;
                    return (
                      <Pressable
                        key={m.id}
                        style={[styles.selectorChip, active && styles.selectorChipActive]}
                        onPress={() => handleSelectRecipient(m.userId)}
                      >
                        <Text
                          style={[
                            styles.selectorChipText,
                            active && styles.selectorChipTextActive,
                          ]}
                        >
                          {mName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}

              {/* ── Recipient Profile Card ── */}
              <View style={[styles.recipientCard, Shadows.sm]}>
                <View style={styles.recipientLeft}>
                  <View style={styles.recipientAvatarWrap}>
                    <View style={styles.recipientAvatarCircle}>
                      <Text style={styles.recipientInitials}>{recipientInitials}</Text>
                    </View>
                    <View style={styles.onlineDot} />
                  </View>

                  <View style={styles.recipientMetaCol}>
                    <View style={styles.recipientNameRow}>
                      <Text style={styles.recipientName} numberOfLines={1}>
                        {recipientName}
                      </Text>
                      {recipientMember && (
                        <View style={styles.adminPill}>
                          <Text style={styles.adminPillText}>{recipientMember.role}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.recipientHandle} numberOfLines={1}>
                      {recipientMember?.user.email || groupDetails?.name || ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.statusCol}>
                  <Text style={styles.statusLabel}>STATUS</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillDot}>●</Text>
                    <Text style={styles.statusPillText}>
                      {suggestedDebtMinor > 0
                        ? lang === 'fr'
                          ? 'En attente'
                          : 'Pending'
                        : lang === 'fr'
                          ? 'Manuel'
                          : 'Manual'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* ── Debt Notification Banner ── */}
              <View style={styles.debtBanner}>
                <View style={styles.debtBannerTop}>
                  <View style={styles.debtTitleGroup}>
                    <View style={styles.debtIconCircle}>
                      <Image
                        source={require('@/assets/images/Reglement.jpeg')}
                        style={{ width: 18, height: 18, borderRadius: 9 }}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={styles.debtTitle}>
                      {suggestedDebtMinor > 0
                        ? t.settleUp.youOweUser.replace('{name}', recipientFirstName)
                        : lang === 'fr'
                          ? `Régler avec ${recipientFirstName}`
                          : `Settle with ${recipientFirstName}`}
                    </Text>
                  </View>
                  <Text style={styles.debtAmount}>
                    {formatMinorUnits(suggestedDebtMinor, activeCurrency)}
                  </Text>
                </View>

                <View style={styles.debtBannerBottom}>
                  <View style={styles.debtMetaRow}>
                    <Image
                      source={require('@/assets/images/depense.png')}
                      style={{ width: 14, height: 14, marginRight: 6 }}
                      resizeMode="contain"
                    />
                    <Text style={styles.debtMetaText}>
                      {groupDetails?.name || paramGroupName || 'SharedWallet'} • {activeCurrency}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      router.push(`/(main)/balances?groupId=${selectedGroupId}` as any)
                    }
                  >
                    <Text style={styles.viewSplitLink}>{t.balances.title}</Text>
                  </Pressable>
                </View>
              </View>

              {/* ── Settlement Form Card ── */}
              <View style={[styles.formCard, Shadows.sm]}>
                {/* Amount to Settle */}
                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.inputLabel}>{t.settleUp.amountToSettle}</Text>
                    {suggestedDebtMinor > 0 && (
                      <Text style={styles.inputHint}>
                        {t.settleUp.maxAmount.replace(
                          '{amount}',
                          formatMinorUnits(suggestedDebtMinor, activeCurrency)
                        )}
                      </Text>
                    )}
                  </View>

                  <View style={styles.amountInputWrap}>
                    <View style={styles.currencyBadge}>
                      <Text style={styles.currencyBadgeText}>{activeCurrency}</Text>
                    </View>
                    <TextInput
                      style={styles.amountInput}
                      value={rawAmount}
                      onChangeText={setRawAmount}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={Colors.OUTLINE}
                    />
                    {rawAmount.length > 0 && (
                      <Pressable style={styles.clearBtn} onPress={() => setRawAmount('')}>
                        <Text style={{ fontSize: 13, color: Colors.OUTLINE, fontWeight: '700' }}>
                          {lang === 'fr' ? 'Effacer' : 'Clear'}
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  {/* Quick Presets (when suggested debt exists) */}
                  {suggestedDebtMinor > 0 && (
                    <View style={styles.presetChipsRow}>
                      <Pressable
                        style={[
                          styles.presetChip,
                          enteredMinor === fullMinor && styles.presetChipActive,
                        ]}
                        onPress={() => handlePreset('full')}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            enteredMinor === fullMinor && styles.presetChipTextActive,
                          ]}
                        >
                          {t.settleUp.fullPreset} ({formatMinorUnits(fullMinor, activeCurrency)})
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[
                          styles.presetChip,
                          enteredMinor === halfMinor && styles.presetChipActive,
                        ]}
                        onPress={() => handlePreset('half')}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            enteredMinor === halfMinor && styles.presetChipTextActive,
                          ]}
                        >
                          {t.settleUp.halfPreset} ({formatMinorUnits(halfMinor, activeCurrency)})
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[
                          styles.presetChip,
                          enteredMinor !== fullMinor &&
                            enteredMinor !== halfMinor &&
                            styles.presetChipActive,
                        ]}
                        onPress={() => {}}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            enteredMinor !== fullMinor &&
                              enteredMinor !== halfMinor &&
                              styles.presetChipTextActive,
                          ]}
                        >
                          {t.settleUp.customPreset}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                {/* Recording Method (Manual Log) */}
                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.inputLabel}>{t.settleUp.recordingMethod}</Text>
                    <Text style={styles.methodMeta}>{t.settleUp.manualLog}</Text>
                  </View>

                  <View style={styles.methodGrid}>
                    <Pressable
                      style={[
                        styles.methodTile,
                        paymentMethod === 'cash' && styles.methodTileActive,
                      ]}
                      onPress={() => setPaymentMethod('cash')}
                    >
                      <Image
                        source={require('@/assets/images/salaire.jpeg')}
                        style={{ width: 22, height: 22, borderRadius: Radius.xs, marginBottom: 4 }}
                        resizeMode="contain"
                      />
                      <Text
                        style={[
                          styles.methodTileText,
                          paymentMethod === 'cash' && styles.methodTileTextActive,
                        ]}
                      >
                        {t.settleUp.cash}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[
                        styles.methodTile,
                        paymentMethod === 'momo' && styles.methodTileActive,
                      ]}
                      onPress={() => setPaymentMethod('momo')}
                    >
                      <Image
                        source={require('@/assets/images/Reglement.jpeg')}
                        style={{ width: 22, height: 22, borderRadius: Radius.xs, marginBottom: 4 }}
                        resizeMode="contain"
                      />
                      <Text
                        style={[
                          styles.methodTileText,
                          paymentMethod === 'momo' && styles.methodTileTextActive,
                        ]}
                      >
                        {t.settleUp.momo}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[
                        styles.methodTile,
                        paymentMethod === 'bank' && styles.methodTileActive,
                      ]}
                      onPress={() => setPaymentMethod('bank')}
                    >
                      <Image
                        source={require('@/assets/images/house.jpeg')}
                        style={{ width: 22, height: 22, borderRadius: 2, marginBottom: 4 }}
                        resizeMode="contain"
                      />
                      <Text
                        style={[
                          styles.methodTileText,
                          paymentMethod === 'bank' && styles.methodTileTextActive,
                        ]}
                      >
                        {t.settleUp.bank}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* Date & Time */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{t.settleUp.dateTime}</Text>
                  <View style={styles.datePickerFake}>
                    <Image
                      source={require('@/assets/images/Reglement.jpeg')}
                      style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                      resizeMode="cover"
                    />
                    <Text style={styles.datePickerFakeText}>{nowFormatted}</Text>
                  </View>
                </View>

                {/* Note & Context */}
                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={styles.inputLabel}>{t.settleUp.noteLabel}</Text>
                    <Text style={styles.inputHint}>{note.length}/120</Text>
                  </View>
                  <TextInput
                    style={styles.noteInput}
                    value={note}
                    onChangeText={setNote}
                    placeholder={t.settleUp.notePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                    maxLength={120}
                  />
                </View>

                {/* Proof of Payment / Receipt (Optional local reference) */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>{t.settleUp.proofLabel}</Text>
                  <Pressable style={styles.receiptBox} onPress={handlePickReceipt}>
                    <View style={styles.receiptThumb}>
                      {receiptUri ? (
                        <Image
                          source={{ uri: receiptUri }}
                          style={{ width: 38, height: 38, borderRadius: Radius.sm }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Image
                          source={require('@/assets/images/depense.png')}
                          style={{ width: 24, height: 24 }}
                          resizeMode="contain"
                        />
                      )}
                    </View>
                    <View style={styles.receiptMetaCol}>
                      <Text style={styles.receiptFileName} numberOfLines={1}>
                        {receiptUri
                          ? receiptFileName
                          : lang === 'fr'
                            ? 'Joindre un justificatif (optionnel)'
                            : 'Attach proof of payment (optional)'}
                      </Text>
                      <Text style={styles.receiptFileSize}>
                        {receiptUri
                          ? `${receiptSizeKb} KB • Image`
                          : lang === 'fr'
                            ? 'Optionnel • Max 5 Mo'
                            : 'Optional • Max 5 MB'}
                      </Text>
                    </View>
                    <View style={styles.receiptActionBtn}>
                      <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                        {receiptUri
                          ? lang === 'fr'
                            ? 'Changer'
                            : 'Change'
                          : lang === 'fr'
                            ? '+ Joindre'
                            : '+ Upload'}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              </View>

              {/* ── Realtime Balance Impact Preview ── */}
              <View style={[styles.previewCard, Shadows.sm]}>
                <View style={styles.previewLeft}>
                  <View style={styles.previewCheckCircle}>
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: Colors.ON_PRIMARY,
                      }}
                    />
                  </View>
                  <View style={{ flexShrink: 1 }}>
                    <Text style={styles.previewTitle}>{t.settleUp.afterSettlement}</Text>
                    <Text style={styles.previewSub}>
                      {remainingMinor === 0
                        ? t.settleUp.balanceFullySettled.replace('{name}', recipientFirstName)
                        : `${lang === 'fr' ? 'Solde restant :' : 'Remaining balance:'} ${formatMinorUnits(remainingMinor, activeCurrency)}`}
                    </Text>
                  </View>
                </View>

                <Text style={styles.previewAmount}>
                  {formatMinorUnits(remainingMinor, activeCurrency)}
                </Text>
              </View>

              {/* ── Notice Disclaimer ── */}
              <View style={styles.disclaimerBox}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 18, height: 18, marginRight: 8 }}
                  resizeMode="contain"
                />
                <Text style={styles.disclaimerText}>{t.settleUp.disclaimer}</Text>
              </View>

              {/* ── Action Buttons ── */}
              <View style={styles.actionButtonsWrap}>
                <Pressable
                  style={[styles.markAsPaidBtn, Shadows.md, isSubmitting && { opacity: 0.65 }]}
                  onPress={handleSubmit}
                  disabled={isSubmitting}
                >
                  <Text style={styles.markAsPaidBtnText}>
                    {isSubmitting
                      ? t.settleUp.markingAsPaid
                      : `${t.settleUp.markAsPaid} (${formatMinorUnits(enteredMinor, activeCurrency)})`}
                  </Text>
                </Pressable>

                <Pressable style={styles.remindInsteadBtn} onPress={handleRemindInstead}>
                  <Text style={styles.remindInsteadBtnText}>
                    {t.settleUp.remindInstead.replace('{name}', recipientFirstName)}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    flex: 1,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  headerSub: {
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
  recipientCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recipientLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  recipientAvatarWrap: {
    position: 'relative',
  },
  recipientAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientInitials: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.SECONDARY,
    borderWidth: 2,
    borderColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  recipientMetaCol: {
    flex: 1,
    gap: 2,
  },
  recipientNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recipientName: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  adminPill: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  adminPillText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  recipientHandle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  statusCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_SURFACE_VARIANT,
    letterSpacing: 0.6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.ERROR_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  statusPillDot: {
    fontSize: 8,
    color: Colors.ERROR,
  },
  statusPillText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  debtBanner: {
    backgroundColor: Colors.ERROR_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  debtBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  debtTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  debtIconCircle: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.ERROR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  debtTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  debtAmount: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: '800',
    color: Colors.ON_ERROR_CONTAINER,
  },
  debtBannerBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(186, 26, 26, 0.15)',
  },
  debtMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debtMetaText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_ERROR_CONTAINER,
  },
  viewSplitLink: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    textDecorationLine: 'underline',
  },
  formCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  inputHint: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.sm,
    height: 48,
  },
  currencyBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    marginRight: Spacing.sm,
  },
  currencyBadgeText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  amountInput: {
    flex: 1,
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  clearBtn: {
    padding: 6,
  },
  presetChipsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  presetChip: {
    flex: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: Colors.PRIMARY,
  },
  presetChipText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  presetChipTextActive: {
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  methodMeta: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  methodGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  methodTile: {
    flex: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  methodTileActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  methodTileText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  methodTileTextActive: {
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  datePickerFake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: Radius.lg,
  },
  datePickerFakeText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
    fontWeight: '500',
  },
  noteInput: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    height: 44,
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
  },
  receiptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    padding: Spacing.sm + 2,
    borderRadius: Radius.lg,
  },
  receiptThumb: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptMetaCol: {
    flex: 1,
  },
  receiptFileName: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptFileSize: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  receiptActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  previewCard: {
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  previewCheckCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '800',
    color: Colors.ON_SECONDARY_CONTAINER,
    textTransform: 'uppercase',
  },
  previewSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SECONDARY_CONTAINER,
    opacity: 0.9,
  },
  previewAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: '800',
    color: Colors.SECONDARY,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    padding: Spacing.md,
    borderRadius: Radius.lg,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  actionButtonsWrap: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  markAsPaidBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  markAsPaidBtnText: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  remindInsteadBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remindInsteadBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '600',
    color: Colors.PRIMARY,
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
  selectorRow: {
    gap: 8,
    paddingVertical: 2,
  },
  selectorChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  selectorChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  selectorChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  selectorChipTextActive: {
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
});
