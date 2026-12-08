import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError, generateIdempotencyKey } from '@/services/api';
import {
  CategoryRecord,
  GroupRecord,
  RecurringExpenseRecord,
  RecurringFrequency,
  categoriesApi,
  groupsApi,
  recurringApi,
  usersApi,
} from '@/services/backend';
import { getCategoryImage } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

type FilterTab = 'all' | 'dueSoon' | 'active' | 'paused';

export default function RecurringExpensesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatMinorUnits, fromMinorUnits, toMinorUnits, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [scopeFilter, setScopeFilter] = useState<string>('all'); // 'all' | 'personal' | groupId
  const [bills, setBills] = useState<RecurringExpenseRecord[]>([]);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<CategoryRecord[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // New / Edit Recurring Bill Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBill, setEditingBill] = useState<RecurringExpenseRecord | null>(null);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newFrequency, setNewFrequency] = useState<RecurringFrequency>('MONTHLY');
  const [dueDayInput, setDueDayInput] = useState('1');
  const [newNotes, setNewNotes] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadRecurring = useCallback(async () => {
    try {
      setErrorMsg(null);
      const [recList, groupList, catList, me] = await Promise.all([
        recurringApi.list(),
        groupsApi.list().catch(() => [] as GroupRecord[]),
        categoriesApi.list({ type: 'EXPENSE' }).catch(() => [] as CategoryRecord[]),
        usersApi.getMe().catch(() => null),
      ]);
      setBills(recList.items || []);
      setGroups(groupList);
      setExpenseCategories(catList);
      if (me?.id) {
        setCurrentUserId(me.id);
      }
      setSelectedCategoryId((prev) =>
        prev && catList.some((c) => c.id === prev) ? prev : catList[0]?.id || null
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger les dépenses récurrentes.'
            : 'Unable to load recurring expenses.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang]);

  useFocusEffect(
    useCallback(() => {
      loadRecurring();
    }, [loadRecurring])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadRecurring();
  }, [loadRecurring]);

  const computeDaysUntilDue = (item: RecurringExpenseRecord): number => {
    if (typeof item.daysUntilDue === 'number') {
      return Math.max(0, item.daysUntilDue);
    }
    if (item.nextDueDate) {
      const target = new Date(item.nextDueDate).getTime();
      if (!Number.isNaN(target)) {
        return Math.max(0, Math.ceil((target - Date.now()) / (24 * 60 * 60 * 1000)));
      }
    }
    if (typeof item.dueDay === 'number') {
      const now = new Date();
      const candidate = new Date(now.getFullYear(), now.getMonth(), item.dueDay);
      if (candidate.getTime() < now.setHours(0, 0, 0, 0)) {
        candidate.setMonth(candidate.getMonth() + 1);
      }
      return Math.max(0, Math.ceil((candidate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
    }
    return 0;
  };

  const scopedBills = useMemo(() => {
    if (scopeFilter === 'all') return bills;
    if (scopeFilter === 'personal') return bills.filter((b) => !b.groupId);
    return bills.filter((b) => b.groupId === scopeFilter);
  }, [bills, scopeFilter]);

  const activeBills = useMemo(() => scopedBills.filter((b) => b.isActive), [scopedBills]);

  const summaryCurrency = useMemo(() => {
    if (scopeFilter !== 'all' && scopeFilter !== 'personal') {
      const grp = groups.find((g) => g.id === scopeFilter);
      if (grp?.baseCurrency) return grp.baseCurrency;
    }
    return activeBills[0]?.currency || currency.code;
  }, [activeBills, currency.code, groups, scopeFilter]);

  const totalMonthlyCommitmentMinor = useMemo(
    () =>
      activeBills.reduce((acc, b) => {
        if (b.frequency === 'WEEKLY') return acc + b.amount * 4;
        if (b.frequency === 'YEARLY') return acc + Math.round(b.amount / 12);
        return acc + b.amount;
      }, 0),
    [activeBills]
  );

  const filteredBills = useMemo(
    () =>
      scopedBills.filter((item) => {
        const dueDays = computeDaysUntilDue(item);
        if (activeTab === 'dueSoon') return item.isActive && dueDays <= 3;
        if (activeTab === 'active') return item.isActive;
        if (activeTab === 'paused') return !item.isActive;
        return true;
      }),
    [activeTab, scopedBills]
  );

  const handleToggleActive = async (bill: RecurringExpenseRecord) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const nextActive = !bill.isActive;
      await recurringApi.update(bill.id, { isActive: nextActive });
      await loadRecurring();
      showToast(
        nextActive
          ? t.recurringExpensesScreen.toastResumed
          : t.recurringExpensesScreen.toastPaused
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de mettre à jour la récurrence.'
            : 'Unable to update schedule.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogExpenseNow = async (bill: RecurringExpenseRecord) => {
    if (submitting) return;
    const rateCheck = RateLimiter.check('log_recurring_expense');
    if (!rateCheck.allowed) {
      showToast(
        t.recurringExpensesScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }
    RateLimiter.record('log_recurring_expense', true);
    setSubmitting(true);

    try {
      await recurringApi.logNow(bill.id, {
        idempotencyKey: generateIdempotencyKey('idem_rec_log'),
      });
      await loadRecurring();
      showToast(`${t.recurringExpensesScreen.toastLogged} (${bill.name})`);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer cette occurrence.'
            : 'Unable to log recurring expense.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBill = (bill: RecurringExpenseRecord) => {
    Alert.alert(
      lang === 'fr' ? 'Supprimer cette récurrence ?' : 'Remove Recurring Schedule?',
      lang === 'fr'
        ? `Supprimer « ${bill.name} » ?`
        : `Delete recurring bill "${bill.name}"?`,
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await recurringApi.remove(bill.id);
              await loadRecurring();
              showToast(lang === 'fr' ? 'Récurrence supprimée.' : 'Recurring schedule deleted.');
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Échec de la suppression.'
                    : 'Unable to delete recurring schedule.'
              );
            }
          },
        },
      ]
    );
  };

  const targetCreateCurrency = useMemo(() => {
    if (editingBill?.currency) {
      return editingBill.currency;
    }
    if (selectedGroupId) {
      const grp = groups.find((g) => g.id === selectedGroupId);
      if (grp?.baseCurrency) return grp.baseCurrency;
    }
    return currency.code;
  }, [currency.code, editingBill?.currency, groups, selectedGroupId]);

  const handleOpenAddRecurring = () => {
    setEditingBill(null);
    setNewName('');
    setNewAmount('');
    setNewFrequency('MONTHLY');
    setDueDayInput('1');
    setNewNotes('');
    setModalVisible(true);
  };

  const handleOpenEditRecurring = (bill: RecurringExpenseRecord) => {
    setEditingBill(bill);
    setNewName(bill.name || '');
    const curr = bill.currency || currency.code;
    const major = fromMinorUnits(bill.amount, curr);
    setNewAmount(major > 0 ? String(major) : '');
    setNewFrequency(bill.frequency || 'MONTHLY');
    setDueDayInput(String(bill.dueDay || 1));
    setNewNotes(bill.notes || '');
    setSelectedGroupId(bill.groupId || null);
    setSelectedCategoryId(bill.categoryId || null);
    setModalVisible(true);
  };

  const handleCreateRecurring = async () => {
    if (submitting) return;
    const amountNum = parseFloat(newAmount.replace(/[^0-9.]/g, '')) || 0;
    const amountMinor = amountNum > 0 ? toMinorUnits(amountNum, targetCreateCurrency) : 0;

    if (!newName.trim() || amountMinor < 1) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    if (!editingBill && !selectedCategoryId) {
      showToast(
        lang === 'fr'
          ? 'Veuillez sélectionner une catégorie.'
          : 'Please select an expense category.'
      );
      return;
    }

    if (!editingBill) {
      const rateCheck = RateLimiter.check('create_recurring_expense');
      if (!rateCheck.allowed) {
        showToast(
          t.recurringExpensesScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
        );
        return;
      }
      RateLimiter.record('create_recurring_expense', true);
    }
    setSubmitting(true);

    const parsedDue = parseInt(dueDayInput.replace(/[^0-9]/g, ''), 10);
    const maxDay = newFrequency === 'WEEKLY' ? 7 : 28;
    const safeDueDay =
      !Number.isNaN(parsedDue) && parsedDue >= 1 ? Math.min(maxDay, parsedDue) : 1;

    try {
      if (editingBill) {
        await recurringApi.update(editingBill.id, {
          name: newName.trim(),
          amount: amountMinor,
          frequency: newFrequency,
          dueDay: safeDueDay,
          notes: newNotes.trim() || undefined,
        });
      } else {
        await recurringApi.create({
          name: newName.trim(),
          amount: amountMinor,
          currency: targetCreateCurrency,
          categoryId: selectedCategoryId as string,
          frequency: newFrequency,
          dueDay: safeDueDay,
          groupId: selectedGroupId || undefined,
          responsibleUserId: currentUserId || undefined,
          notes: newNotes.trim() || undefined,
        });
      }

      const wasEdit = Boolean(editingBill);
      setEditingBill(null);
      setNewName('');
      setNewAmount('');
      setDueDayInput('1');
      setNewNotes('');
      setModalVisible(false);
      await loadRecurring();
      showToast(
        wasEdit
          ? lang === 'fr'
            ? 'Récurrence mise à jour.'
            : 'Recurring schedule updated.'
          : t.recurringExpensesScreen.toastCreated
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer la dépense récurrente.'
            : 'Unable to save recurring expense.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.recurringExpensesScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.recurringExpensesScreen.title}</Text>
            <Text style={styles.headerSub}>
              {t.recurringExpensesScreen.activeCount.replace('{count}', String(activeBills.length))}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencySelector}
            accessibilityLabel="Select Base Currency"
          >
            <Text style={styles.currencyFlag}>{currency.flag}</Text>
            <Text style={styles.currencyCode}>{currency.code}</Text>
          </Pressable>

          <View style={styles.langToggle}>
            <Pressable
              style={[styles.langTab, lang === 'en' && styles.langTabActive]}
              onPress={() => setLang('en')}
            >
              <Text style={[styles.langTabText, lang === 'en' && styles.langTabTextActive]}>EN</Text>
            </Pressable>
            <Pressable
              style={[styles.langTab, lang === 'fr' && styles.langTabActive]}
              onPress={() => setLang('fr')}
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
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
        {/* ── Total Commitments Card ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          <Text style={styles.heroSub}>{t.recurringExpensesScreen.subtitle}</Text>
          <Text style={styles.heroLabel}>{t.recurringExpensesScreen.totalMonthly}</Text>
          <Text style={styles.heroAmount}>
            {formatMinorUnits(totalMonthlyCommitmentMinor, summaryCurrency)}
          </Text>

          <Pressable style={styles.heroAddBtn} onPress={handleOpenAddRecurring}>
            <Text style={styles.heroAddBtnText}>{t.recurringExpensesScreen.addRecurringBtn}</Text>
          </Pressable>
        </View>

        {/* ── Wallet Scope Filter Strip ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scopeStrip}
        >
          <Pressable
            style={[styles.scopeChip, scopeFilter === 'all' && styles.scopeChipActive]}
            onPress={() => setScopeFilter('all')}
          >
            <Text style={[styles.scopeChipText, scopeFilter === 'all' && styles.scopeChipTextActive]}>
              {t.recurringExpensesScreen.tabAll}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.scopeChip, scopeFilter === 'personal' && styles.scopeChipActive]}
            onPress={() => setScopeFilter('personal')}
          >
            <Text
              style={[
                styles.scopeChipText,
                scopeFilter === 'personal' && styles.scopeChipTextActive,
              ]}
            >
              {t.personalWalletScreen.title}
            </Text>
          </Pressable>
          {groups.map((grp) => {
            const active = scopeFilter === grp.id;
            return (
              <Pressable
                key={grp.id}
                style={[styles.scopeChip, active && styles.scopeChipActive]}
                onPress={() => setScopeFilter(grp.id)}
              >
                <Text
                  style={[styles.scopeChipText, active && styles.scopeChipTextActive]}
                  numberOfLines={1}
                >
                  {grp.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ── Segment Tabs ── */}
        <View style={styles.filterTabsRow}>
          {(['all', 'dueSoon', 'active', 'paused'] as const).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.filterTabText, isActive && styles.filterTabTextActive]}>
                  {tab === 'all' && t.recurringExpensesScreen.tabAll}
                  {tab === 'dueSoon' && t.recurringExpensesScreen.tabDueSoon}
                  {tab === 'active' && t.recurringExpensesScreen.tabActive}
                  {tab === 'paused' && t.recurringExpensesScreen.tabPaused}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {errorMsg && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadRecurring}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        )}

        {/* ── Recurring Bills List ── */}
        {loading && bills.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : filteredBills.length === 0 ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucune dépense récurrente' : 'No Recurring Bills Here'}
            </Text>
            <Text style={styles.emptySubText}>
              {lang === 'fr'
                ? 'Créez un abonnement ou une facture périodique pour automatiser le suivi.'
                : 'Add a subscription, rent, or utility bill to automate recurring tracking.'}
            </Text>
          </View>
        ) : (
          <View style={styles.billsList}>
            {filteredBills.map((item) => {
              const dueDays = computeDaysUntilDue(item);
              const isDueToday = dueDays === 0;
              const catLabel =
                (lang === 'fr' ? item.category?.nameFr : item.category?.nameEn) ||
                item.category?.name ||
                t.addExpense.other;
              const walletLabel =
                item.group?.name ||
                groups.find((g) => g.id === item.groupId)?.name ||
                t.personalWalletScreen.title;
              const responsibleName =
                [item.responsibleUser?.firstName, item.responsibleUser?.lastName]
                  .filter(Boolean)
                  .join(' ')
                  .trim() ||
                item.responsibleUser?.email ||
                (lang === 'fr' ? 'Vous' : 'You');

              return (
                <View
                  key={item.id}
                  style={[
                    styles.billCard,
                    isDueToday && styles.billCardDueToday,
                    !item.isActive && styles.billCardPaused,
                    Shadows.sm,
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.categoryIconCircle}>
                      <Image
                        source={getCategoryImage(item.category?.icon || catLabel)}
                        style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.titleFreqRow}>
                        <Text style={styles.billTitle} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <View style={styles.freqBadge}>
                          <Text style={styles.freqBadgeText}>
                            {item.frequency === 'MONTHLY' && t.recurringExpensesScreen.freqMonthly}
                            {item.frequency === 'WEEKLY' && t.recurringExpensesScreen.freqWeekly}
                            {item.frequency === 'YEARLY' && t.recurringExpensesScreen.freqYearly}
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Image
                          source={require('@/assets/images/house.jpeg')}
                          style={{ width: 12, height: 12, borderRadius: 2, marginRight: 4 }}
                          resizeMode="contain"
                        />
                        <Text style={styles.billWallet} numberOfLines={1}>
                          {walletLabel} • {catLabel} • {responsibleName}
                        </Text>
                      </View>

                      <View style={styles.dueRow}>
                        <Text
                          style={[
                            styles.dueText,
                            isDueToday && { color: '#B91C1C', fontWeight: '800' },
                          ]}
                        >
                          {isDueToday
                            ? t.recurringExpensesScreen.dueToday
                            : t.recurringExpensesScreen.dueInDays.replace(
                                '{days}',
                                String(dueDays)
                              )}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.billAmount}>
                      {formatMinorUnits(item.amount, item.currency || currency.code)}
                    </Text>
                  </View>

                  {/* Action Buttons */}
                  <View style={styles.actionsRow}>
                    <Pressable
                      style={styles.logNowBtn}
                      onPress={() => handleLogExpenseNow(item)}
                      disabled={submitting}
                    >
                      <Text style={styles.logNowBtnText}>
                        {t.recurringExpensesScreen.logExpenseNow}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.pauseBtn}
                      onPress={() => handleToggleActive(item)}
                      disabled={submitting}
                    >
                      <Text style={styles.pauseBtnText}>
                        {item.isActive
                          ? t.recurringExpensesScreen.pauseSchedule
                          : t.recurringExpensesScreen.resumeSchedule}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.editScheduleBtn}
                      onPress={() => handleOpenEditRecurring(item)}
                      disabled={submitting}
                    >
                      <Text style={styles.editScheduleBtnText}>
                        {lang === 'fr' ? 'Modif.' : 'Edit'}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.removeBtn}
                      onPress={() => handleDeleteBill(item)}
                      disabled={submitting}
                    >
                      <Text style={styles.removeBtnText}>
                        {lang === 'fr' ? 'Suppr.' : 'Delete'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── Add / Edit Recurring Bill Modal ── */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg, { maxHeight: '85%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>
                {editingBill
                  ? lang === 'fr'
                    ? 'Modifier la récurrence'
                    : 'Edit Recurring Schedule'
                  : t.recurringExpensesScreen.modalAddTitle}
              </Text>

              <Text style={styles.fieldLabel}>{t.recurringExpensesScreen.nameLabel}</Text>
              <TextInput
                style={styles.modalInput}
                value={newName}
                onChangeText={setNewName}
                placeholder={t.recurringExpensesScreen.namePlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />

              {!editingBill && (
                <>
                  <Text style={styles.fieldLabel}>
                    {lang === 'fr' ? 'Portefeuille' : 'Wallet Scope'}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pickerRow}
                  >
                    <Pressable
                      style={[
                        styles.pickerChip,
                        selectedGroupId === null && styles.pickerChipActive,
                      ]}
                      onPress={() => setSelectedGroupId(null)}
                    >
                      <Text
                        style={[
                          styles.pickerChipText,
                          selectedGroupId === null && styles.pickerChipTextActive,
                        ]}
                      >
                        {t.personalWalletScreen.title}
                      </Text>
                    </Pressable>
                    {groups.map((grp) => {
                      const active = selectedGroupId === grp.id;
                      return (
                        <Pressable
                          key={grp.id}
                          style={[styles.pickerChip, active && styles.pickerChipActive]}
                          onPress={() => setSelectedGroupId(grp.id)}
                        >
                          <Text
                            style={[styles.pickerChipText, active && styles.pickerChipTextActive]}
                            numberOfLines={1}
                          >
                            {grp.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.fieldLabel}>
                    {lang === 'fr' ? 'Catégorie (requise)' : 'Category (required)'}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.pickerRow}
                  >
                    {expenseCategories.map((cat) => {
                      const active = selectedCategoryId === cat.id;
                      const label = (lang === 'fr' ? cat.nameFr : cat.nameEn) || cat.name;
                      return (
                        <Pressable
                          key={cat.id}
                          style={[styles.pickerChip, active && styles.pickerChipActive]}
                          onPress={() => setSelectedCategoryId(cat.id)}
                        >
                          <Text
                            style={[styles.pickerChipText, active && styles.pickerChipTextActive]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.fieldLabel}>{t.recurringExpensesScreen.amountLabel}</Text>
              <View style={styles.currencyInputRow}>
                <View style={styles.currencyPrefix}>
                  <Text style={styles.prefixText}>{targetCreateCurrency}</Text>
                </View>
                <TextInput
                  style={styles.flexInput}
                  value={newAmount}
                  onChangeText={setNewAmount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.OUTLINE}
                />
              </View>

              <Text style={styles.fieldLabel}>{t.recurringExpensesScreen.frequencyLabel}</Text>
              <View style={styles.freqChoicesRow}>
                {(['WEEKLY', 'MONTHLY', 'YEARLY'] as const).map((f) => {
                  const isSelected = newFrequency === f;
                  return (
                    <Pressable
                      key={f}
                      style={[styles.freqChoiceBtn, isSelected && styles.freqChoiceBtnActive]}
                      onPress={() => setNewFrequency(f)}
                    >
                      <Text
                        style={[
                          styles.freqChoiceText,
                          isSelected && styles.freqChoiceTextActive,
                        ]}
                      >
                        {f}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>
                {newFrequency === 'WEEKLY'
                  ? lang === 'fr'
                    ? 'Jour de la semaine (1–7)'
                    : 'Day of Week (1–7)'
                  : lang === 'fr'
                    ? 'Jour d’échéance (1–28)'
                    : 'Due Day (1–28)'}
              </Text>
              <TextInput
                style={styles.modalInput}
                value={dueDayInput}
                onChangeText={setDueDayInput}
                keyboardType="numeric"
                placeholder="1"
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.fieldLabel}>
                {lang === 'fr' ? 'Notes (facultatif)' : 'Notes (optional)'}
              </Text>
              <TextInput
                style={styles.modalInput}
                value={newNotes}
                onChangeText={setNewNotes}
                placeholder={lang === 'fr' ? 'Détails ou référence' : 'Schedule note or reference'}
                placeholderTextColor={Colors.OUTLINE}
              />

              <View style={styles.modalBtnsRow}>
                <Pressable
                  style={styles.modalCancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
                </Pressable>
                <Pressable
                  style={[styles.modalSaveBtn, submitting && { opacity: 0.6 }]}
                  onPress={handleCreateRecurring}
                  disabled={submitting}
                >
                  <Text style={styles.modalSaveText}>
                    {submitting ? '...' : t.personalWalletScreen.saveBtn}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Toast ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      {/* ── Standard 5-Tab Bottom Navigation Bar ── */}
      <BottomNav activeTab="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.SURFACE_LOW,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerLogo: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
  },
  headerTitle: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  headerSub: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SURFACE_LOW,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  currencyFlag: {
    fontSize: 14,
  },
  currencyCode: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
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
    ...Typography.labelSm,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  langTabTextActive: {
    color: Colors.ON_PRIMARY,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  heroCard: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  heroSub: {
    ...Typography.bodySm,
    color: 'rgba(255,255,255,0.85)',
  },
  heroLabel: {
    ...Typography.labelSm,
    color: 'rgba(255,255,255,0.85)',
    marginTop: Spacing.xs,
  },
  heroAmount: {
    ...Typography.headlineLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
  },
  heroAddBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  heroAddBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
  },
  filterTabsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: 3,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  filterTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  filterTabText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
    fontSize: 11,
  },
  filterTabTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '800',
  },
  billsList: {
    gap: Spacing.sm,
  },
  billCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  billCardDueToday: {
    borderLeftWidth: 4,
    borderLeftColor: '#B91C1C',
    backgroundColor: '#FFF8F8',
  },
  billCardPaused: {
    opacity: 0.6,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  categoryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleFreqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  billTitle: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    flex: 1,
  },
  freqBadge: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  freqBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  billWallet: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  dueRow: {
    marginTop: 2,
  },
  dueText: {
    fontSize: 11,
    color: '#E65100',
    fontWeight: '600',
  },
  billAmount: {
    ...Typography.labelLg,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  logNowBtn: {
    flex: 1,
    backgroundColor: Colors.PRIMARY,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  logNowBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  pauseBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  pauseBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  modalTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    marginBottom: Spacing.xs,
  },
  fieldLabel: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginTop: 4,
  },
  modalInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  currencyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    overflow: 'hidden',
  },
  currencyPrefix: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  prefixText: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  flexInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  freqChoicesRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  freqChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  freqChoiceBtnActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  freqChoiceText: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  freqChoiceTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  modalBtnsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  modalCancelText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  modalSaveBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
  },
  modalSaveText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  scopeStrip: {
    gap: 8,
    paddingVertical: 4,
  },
  scopeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  scopeChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  scopeChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
    maxWidth: 130,
  },
  scopeChipTextActive: {
    color: Colors.ON_PRIMARY,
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
  loadingBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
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
  emptySubText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  removeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editScheduleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editScheduleBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  removeBtnText: {
    ...Typography.labelSm,
    color: '#991B1B',
    fontWeight: '700',
  },
  pickerRow: {
    gap: 8,
    paddingVertical: 6,
  },
  pickerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  pickerChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  pickerChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
    maxWidth: 140,
  },
  pickerChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  toast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: Colors.ON_SURFACE,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    ...Shadows.md,
  },
  toastText: {
    ...Typography.labelMd,
    color: Colors.SURFACE_LOWEST,
  },
});
