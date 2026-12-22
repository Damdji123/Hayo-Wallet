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
  PersonalWalletSummary,
  budgetsApi,
  categoriesApi,
  personalWalletApi,
} from '@/services/backend';
import { formatRelativeDate, getCategoryIconName } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { AppIcon } from '@/components/app-icon';
import { BottomNav } from '@/components/bottom-nav';

export default function PersonalWalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const {
    currency,
    formatMinorUnits,
    fromMinorUnits,
    toMinorUnits,
    openCurrencySelector,
  } = useCurrency();

  const [summary, setSummary] = useState<PersonalWalletSummary | null>(null);
  const [incomeCategories, setIncomeCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Income Modal State
  const [incomeModalVisible, setIncomeModalVisible] = useState(false);
  const [editingIncomeId, setEditingIncomeId] = useState<string | null>(null);
  const [incomeTitle, setIncomeTitle] = useState('');
  const [incomeAmountInput, setIncomeAmountInput] = useState('');
  const [selectedIncomeCategoryId, setSelectedIncomeCategoryId] = useState<string | null>(null);

  // Personal Budget Cap Modal State
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [budgetCapInput, setBudgetCapInput] = useState('');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadWallet = useCallback(async () => {
    try {
      setErrorMsg(null);
      const [summaryRes, cats] = await Promise.all([
        personalWalletApi.getSummary(),
        categoriesApi.list({ type: 'INCOME' }).catch(() => [] as CategoryRecord[]),
      ]);
      setSummary(summaryRes);
      setIncomeCategories(cats);
      setSelectedIncomeCategoryId((prev) =>
        prev && cats.some((c) => c.id === prev) ? prev : cats[0]?.id || null
      );
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger votre portefeuille personnel.'
            : 'Unable to load your personal wallet.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang]);

  useFocusEffect(
    useCallback(() => {
      loadWallet();
    }, [loadWallet])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadWallet();
  }, [loadWallet]);

  const walletCurrency = summary?.currency || currency.code;
  const transactions = useMemo(() => summary?.transactions || [], [summary]);
  const totalIncomeMinor = summary?.totalIncome ?? 0;
  const totalExpenseMinor = summary?.totalExpenses ?? 0;
  const netAvailableMinor = summary?.netBalance ?? totalIncomeMinor - totalExpenseMinor;
  const personalBudgetMinor = summary?.monthlyBudget ?? 0;
  const budgetPercent =
    personalBudgetMinor > 0
      ? Math.min(100, Math.round((totalExpenseMinor / personalBudgetMinor) * 100))
      : 0;

  const categoryBreakdown = useMemo(() => {
    const palette = ['#5B4DFF', '#006E2D', '#FF8F00', Colors.TERTIARY];
    const bucket = new Map<string, { label: string; icon?: string | null; amountMinor: number }>();

    for (const tx of transactions) {
      if (tx.type !== 'EXPENSE') continue;
      const catLabel =
        (lang === 'fr' ? tx.categoryObj?.nameFr : tx.categoryObj?.nameEn) ||
        tx.categoryObj?.name ||
        tx.category ||
        t.addExpense.other;
      const prev = bucket.get(catLabel) || {
        label: catLabel,
        icon: tx.categoryObj?.icon || catLabel,
        amountMinor: 0,
      };
      prev.amountMinor += tx.amount;
      bucket.set(catLabel, prev);
    }

    const sorted = Array.from(bucket.values()).sort((a, b) => b.amountMinor - a.amountMinor);
    const maxMinor = Math.max(1, sorted[0]?.amountMinor || 1);
    return sorted.slice(0, 5).map((item, idx) => ({
      ...item,
      widthPct: Math.max(6, Math.round((item.amountMinor / maxMinor) * 100)),
      color: palette[idx % palette.length],
    }));
  }, [lang, t.addExpense.other, transactions]);

  const handleOpenAddIncome = () => {
    setEditingIncomeId(null);
    setIncomeTitle('');
    setIncomeAmountInput('');
    setSelectedIncomeCategoryId(incomeCategories[0]?.id || null);
    setIncomeModalVisible(true);
  };

  const handleOpenEditIncome = (tx: PersonalWalletSummary['transactions'][number]) => {
    setEditingIncomeId(tx.id);
    setIncomeTitle(tx.title || '');
    const major = fromMinorUnits(tx.amount, tx.currency || walletCurrency);
    setIncomeAmountInput(major > 0 ? String(major) : '');
    setSelectedIncomeCategoryId(tx.categoryObj?.id || incomeCategories[0]?.id || null);
    setIncomeModalVisible(true);
  };

  const handleSaveIncome = async () => {
    if (submitting) return;
    const amountNum = parseFloat(incomeAmountInput.replace(/[^0-9.]/g, '')) || 0;
    const amountMinor = amountNum > 0 ? toMinorUnits(amountNum, walletCurrency) : 0;
    if (!incomeTitle.trim() || amountMinor < 1) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    if (!editingIncomeId) {
      const rateCheck = RateLimiter.check('add_personal_income');
      if (!rateCheck.allowed) {
        showToast(
          t.personalWalletScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
        );
        return;
      }
      RateLimiter.record('add_personal_income', true);
    }
    setSubmitting(true);

    try {
      if (editingIncomeId) {
        await personalWalletApi.updateIncome(editingIncomeId, {
          title: incomeTitle.trim(),
          amount: amountMinor,
          currency: walletCurrency,
          categoryId: selectedIncomeCategoryId || null,
        });
      } else {
        await personalWalletApi.createIncome({
          title: incomeTitle.trim(),
          amount: amountMinor,
          currency: walletCurrency,
          categoryId: selectedIncomeCategoryId || undefined,
          idempotencyKey: generateIdempotencyKey('idem_inc'),
        });
      }
      setEditingIncomeId(null);
      setIncomeTitle('');
      setIncomeAmountInput('');
      setIncomeModalVisible(false);
      await loadWallet();
      showToast(
        editingIncomeId
          ? lang === 'fr'
            ? 'Revenu mis à jour.'
            : 'Income entry updated.'
          : t.personalWalletScreen.toastIncomeSaved
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer le revenu.'
            : 'Unable to record personal income.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBudgetModal = () => {
    const major =
      personalBudgetMinor > 0 ? fromMinorUnits(personalBudgetMinor, walletCurrency) : 0;
    setBudgetCapInput(major > 0 ? String(Math.round(major)) : '');
    setBudgetModalVisible(true);
  };

  const handleSavePersonalBudget = async () => {
    if (submitting) return;
    const amountNum = parseFloat(budgetCapInput.replace(/[^0-9.]/g, '')) || 0;
    const capMinor = amountNum > 0 ? toMinorUnits(amountNum, walletCurrency) : 0;
    if (capMinor < 1) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    setSubmitting(true);
    const now = new Date();
    const startDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1)).toISOString();
    const endDate = new Date(
      Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    ).toISOString();

    try {
      if (summary?.monthlyBudgetId) {
        await budgetsApi.update(summary.monthlyBudgetId, {
          amount: capMinor,
        });
      } else {
        await budgetsApi.create({
          name: lang === 'fr' ? 'Plafond mensuel personnel' : 'Monthly Personal Cap',
          amount: capMinor,
          currency: walletCurrency,
          period: 'MONTHLY',
          startDate,
          endDate,
        });
      }
      setBudgetModalVisible(false);
      await loadWallet();
      showToast(lang === 'fr' ? 'Plafond personnel mis à jour.' : 'Personal budget cap updated.');
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer le plafond.'
            : 'Unable to save personal budget cap.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteIncome = (txId: string, title: string) => {
    Alert.alert(
      lang === 'fr' ? 'Supprimer ce revenu ?' : 'Delete Income Entry?',
      lang === 'fr'
        ? `Voulez-vous supprimer « ${title} » ?`
        : `Remove "${title}" from your personal wallet?`,
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await personalWalletApi.deleteIncome(txId);
              await loadWallet();
              showToast(lang === 'fr' ? 'Revenu supprimé.' : 'Income entry removed.');
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Échec de la suppression.'
                    : 'Unable to delete income entry.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.personalWalletScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.personalWalletScreen.title}</Text>
            <Text style={styles.headerSub}>{t.personalWalletScreen.modeBadge}</Text>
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
        {/* ── Privacy Guarantee Banner (Section 20) ── */}
        <View style={styles.privacyBanner}>
          <AppIcon name="lock" size={16} color={Colors.PRIMARY} style={{ marginRight: 6 }} />
          <Text style={styles.privacyBannerText}>{t.personalWalletScreen.privacyNotice}</Text>
        </View>

        {errorMsg && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadWallet}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        )}

        {loading && !summary ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : (
          <>
            {/* ── Net Balance & Monthly Inflow/Outflow ── */}
            <View style={[styles.balanceCard, Shadows.sm]}>
              <Text style={styles.balanceLabel}>{t.personalWalletScreen.netBalance}</Text>
              <Text style={styles.balanceAmount}>
                {formatMinorUnits(netAvailableMinor, walletCurrency)}
              </Text>

              <View style={styles.inflowOutflowRow}>
                <View style={styles.flowCol}>
                  <Text style={styles.flowLabel}>▲ {t.personalWalletScreen.monthlyIncome}</Text>
                  <Text style={[styles.flowVal, { color: '#006E2D' }]}>
                    +{formatMinorUnits(totalIncomeMinor, walletCurrency)}
                  </Text>
                </View>

                <View style={styles.flowDivider} />

                <View style={styles.flowCol}>
                  <Text style={styles.flowLabel}>▼ {t.personalWalletScreen.monthlyExpenses}</Text>
                  <Text style={[styles.flowVal, { color: '#B91C1C' }]}>
                    -{formatMinorUnits(totalExpenseMinor, walletCurrency)}
                  </Text>
                </View>
              </View>

              {/* Personal Budget Utilization Meter */}
              <View style={styles.budgetBox}>
                <View style={styles.budgetHeader}>
                  <Text style={styles.budgetLabel}>{t.personalWalletScreen.budgetUtilization}</Text>
                  <View style={styles.budgetHeaderRight}>
                    <Text style={styles.budgetMeta}>
                      {personalBudgetMinor > 0
                        ? `${formatMinorUnits(totalExpenseMinor, walletCurrency)} ${t.personalWalletScreen.spentOf} ${formatMinorUnits(personalBudgetMinor, walletCurrency)} (${budgetPercent}%)`
                        : lang === 'fr'
                          ? 'Aucun plafond défini'
                          : 'No monthly cap set'}
                    </Text>
                    <Pressable style={styles.setCapBtn} onPress={handleOpenBudgetModal}>
                      <Text style={styles.setCapBtnText}>
                        {lang === 'fr' ? 'Plafond' : 'Set Cap'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
                <View style={styles.budgetProgressBg}>
                  <View
                    style={[
                      styles.budgetProgressFill,
                      {
                        width: `${budgetPercent}%`,
                        backgroundColor: budgetPercent > 85 ? '#B91C1C' : Colors.PRIMARY,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            {/* ── Action Buttons (+ Income, - Expense, Recurring) ── */}
            <View style={styles.actionsRow}>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: '#006E2D' }]}
                onPress={handleOpenAddIncome}
              >
                <Text style={styles.actionBtnText}>{t.personalWalletScreen.addIncomeBtn}</Text>
              </Pressable>

              <Pressable
                style={[styles.actionBtn, { backgroundColor: Colors.PRIMARY }]}
                onPress={() => router.push('/(main)/add-expense?mode=personal' as any)}
              >
                <Text style={styles.actionBtnText}>{t.personalWalletScreen.addExpenseBtn}</Text>
              </Pressable>

              <Pressable
                style={[styles.actionBtn, { backgroundColor: Colors.SURFACE_HIGH }]}
                onPress={() => router.push('/(main)/recurring-expenses' as any)}
              >
                <Text style={[styles.actionBtnText, { color: Colors.ON_SURFACE }]}>
                  {t.recurringExpensesScreen.title}
                </Text>
              </Pressable>
            </View>

            {/* ── Personal Spending by Category ── */}
            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.personalWalletScreen.categoriesTitle}</Text>

              {categoryBreakdown.length === 0 ? (
                <Text style={styles.emptySubText}>
                  {lang === 'fr'
                    ? 'Aucune dépense personnelle ce mois-ci.'
                    : 'No personal expenses logged yet.'}
                </Text>
              ) : (
                categoryBreakdown.map((cat) => (
                  <View key={cat.label} style={styles.categoryBarRow}>
                    <View style={styles.catInfo}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <AppIcon
                          name={getCategoryIconName(cat.icon || cat.label)}
                          size={14}
                          color={cat.color}
                          style={{ marginRight: 6 }}
                        />
                        <Text style={styles.catName}>{cat.label}</Text>
                      </View>
                      <Text style={styles.catAmount}>
                        {formatMinorUnits(cat.amountMinor, walletCurrency)}
                      </Text>
                    </View>
                    <View style={styles.catBarBg}>
                      <View
                        style={[
                          styles.catBarFill,
                          { width: `${cat.widthPct}%`, backgroundColor: cat.color },
                        ]}
                      />
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* ── Private Transactions Feed ── */}
            <View style={styles.txSection}>
              <Text style={styles.sectionTitle}>{t.personalWalletScreen.recentTransactions}</Text>

              {transactions.length === 0 ? (
                <View style={[styles.emptyCard, Shadows.sm]}>
                  <Text style={styles.emptyTitle}>
                    {lang === 'fr' ? 'Aucune transaction privée' : 'No Personal Transactions'}
                  </Text>
                  <Text style={styles.emptySubText}>
                    {lang === 'fr'
                      ? 'Ajoutez un revenu ou une dépense personnelle pour commencer.'
                      : 'Record a personal income or expense to track your private cash flow.'}
                  </Text>
                </View>
              ) : (
                <View style={styles.txList}>
                  {transactions.map((tx) => {
                    const catDisplay =
                      (lang === 'fr' ? tx.categoryObj?.nameFr : tx.categoryObj?.nameEn) ||
                      tx.categoryObj?.name ||
                      tx.category;
                    return (
                      <Pressable
                        key={tx.id}
                        style={[styles.txCard, Shadows.sm]}
                        onPress={
                          tx.type === 'EXPENSE'
                            ? () =>
                                router.push(`/(main)/expense-details?expenseId=${tx.id}` as any)
                            : undefined
                        }
                      >
                        <View style={styles.txIconWrap}>
                          <AppIcon
                            name={
                              tx.type === 'INCOME'
                                ? 'wallet-plus'
                                : getCategoryIconName(tx.categoryObj?.icon || catDisplay)
                            }
                            size={20}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <View style={styles.txTitleRow}>
                            <Text style={styles.txTitle} numberOfLines={1}>
                              {tx.title}
                            </Text>
                            <View style={styles.privatePill}>
                              <Text style={styles.privatePillText}>
                                {t.personalWalletScreen.privateBadge}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.txMeta}>
                            {catDisplay} • {formatRelativeDate(tx.date, lang)}
                          </Text>
                        </View>

                        <View style={styles.txRightCol}>
                          <Text
                            style={[
                              styles.txAmount,
                              { color: tx.type === 'INCOME' ? '#006E2D' : Colors.ON_SURFACE },
                            ]}
                          >
                            {tx.type === 'INCOME' ? '+' : '-'}
                            {formatMinorUnits(tx.amount, tx.currency || walletCurrency)}
                          </Text>
                          {tx.type === 'INCOME' && (
                            <View style={styles.incomeMiniActions}>
                              <Pressable
                                style={styles.editMiniBtn}
                                onPress={() => handleOpenEditIncome(tx)}
                              >
                                <Text style={styles.editMiniText}>
                                  {lang === 'fr' ? 'Modif.' : 'Edit'}
                                </Text>
                              </Pressable>
                              <Pressable
                                style={styles.deleteMiniBtn}
                                onPress={() => handleDeleteIncome(tx.id, tx.title)}
                              >
                                <Text style={styles.deleteMiniText}>
                                  {lang === 'fr' ? 'Supprimer' : 'Delete'}
                                </Text>
                              </Pressable>
                            </View>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* ── Add Income Modal ── */}
      <Modal visible={incomeModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>
              {editingIncomeId
                ? lang === 'fr'
                  ? 'Modifier le revenu'
                  : 'Edit Income Entry'
                : t.personalWalletScreen.modalIncomeTitle}
            </Text>

            <Text style={styles.fieldLabel}>{t.personalWalletScreen.incomeSourceLabel}</Text>
            <TextInput
              style={styles.modalInput}
              value={incomeTitle}
              onChangeText={setIncomeTitle}
              placeholder="e.g. Freelance Consulting, Salary"
              placeholderTextColor={Colors.OUTLINE}
            />

            {incomeCategories.length > 0 && (
              <>
                <Text style={styles.fieldLabel}>
                  {lang === 'fr' ? 'Catégorie' : 'Category'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.catChipRow}
                >
                  {incomeCategories.map((cat) => {
                    const active = selectedIncomeCategoryId === cat.id;
                    const label =
                      (lang === 'fr' ? cat.nameFr : cat.nameEn) || cat.name;
                    return (
                      <Pressable
                        key={cat.id}
                        style={[styles.catChip, active && styles.catChipActive]}
                        onPress={() => setSelectedIncomeCategoryId(cat.id)}
                      >
                        <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <Text style={styles.fieldLabel}>{t.personalWalletScreen.incomeAmountLabel}</Text>
            <View style={styles.currencyInputRow}>
              <View style={styles.currencyPrefix}>
                <Text style={styles.prefixText}>{currency.symbol}</Text>
              </View>
              <TextInput
                style={styles.flexInput}
                value={incomeAmountInput}
                onChangeText={setIncomeAmountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>

            <View style={styles.modalBtnsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setIncomeModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, submitting && { opacity: 0.6 }]}
                onPress={handleSaveIncome}
                disabled={submitting}
              >
                <Text style={styles.modalSaveText}>
                  {submitting ? '...' : t.personalWalletScreen.saveBtn}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Personal Monthly Cap Modal ── */}
      <Modal visible={budgetModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>
              {lang === 'fr' ? 'Plafond mensuel personnel' : 'Monthly Personal Budget Cap'}
            </Text>

            <Text style={styles.fieldLabel}>
              {lang === 'fr' ? `Montant (${walletCurrency})` : `Cap Amount (${walletCurrency})`}
            </Text>
            <View style={styles.currencyInputRow}>
              <View style={styles.currencyPrefix}>
                <Text style={styles.prefixText}>{walletCurrency}</Text>
              </View>
              <TextInput
                style={styles.flexInput}
                value={budgetCapInput}
                onChangeText={setBudgetCapInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>

            <View style={styles.modalBtnsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setBudgetModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, submitting && { opacity: 0.6 }]}
                onPress={handleSavePersonalBudget}
                disabled={submitting}
              >
                <Text style={styles.modalSaveText}>
                  {submitting ? '...' : t.personalWalletScreen.saveBtn}
                </Text>
              </Pressable>
            </View>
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
    color: '#006E2D',
    fontWeight: '800',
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
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#E8F5E9',
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  privacyBannerText: {
    ...Typography.labelSm,
    color: '#1B5E20',
    flex: 1,
    lineHeight: 16,
  },
  balanceCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  balanceLabel: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  balanceAmount: {
    ...Typography.headlineLg,
    color: Colors.ON_SURFACE,
    fontWeight: '800',
  },
  inflowOutflowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
  },
  flowCol: {
    flex: 1,
  },
  flowLabel: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  flowVal: {
    ...Typography.labelLg,
    fontWeight: '800',
    marginTop: 2,
  },
  flowDivider: {
    width: 1,
    height: 32,
    backgroundColor: Colors.SURFACE_HIGH,
    marginHorizontal: Spacing.sm,
  },
  budgetBox: {
    marginTop: Spacing.sm,
    gap: 4,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  budgetLabel: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  budgetMeta: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  budgetProgressBg: {
    height: 6,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 3,
    overflow: 'hidden',
  },
  budgetProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
    fontSize: 11,
  },
  card: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  cardTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  categoryBarRow: {
    gap: 4,
  },
  catInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  catName: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
  },
  catAmount: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  catBarBg: {
    height: 6,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 3,
    overflow: 'hidden',
  },
  catBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  txSection: {
    gap: Spacing.xs,
  },
  sectionTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  txList: {
    gap: Spacing.xs,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  txIconWrap: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  txTitle: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  privatePill: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  privatePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2E7D32',
  },
  txMeta: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  txAmount: {
    ...Typography.labelLg,
    fontWeight: '800',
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
    backgroundColor: '#006E2D',
    alignItems: 'center',
  },
  modalSaveText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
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
  budgetHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setCapBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  setCapBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    fontSize: 11,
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
  txRightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  incomeMiniActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  editMiniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  editMiniText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontSize: 10,
    fontWeight: '700',
  },
  deleteMiniBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    backgroundColor: '#FEE2E2',
  },
  deleteMiniText: {
    ...Typography.labelSm,
    color: '#991B1B',
    fontSize: 10,
    fontWeight: '700',
  },
  catChipRow: {
    gap: 8,
    paddingVertical: 6,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderWidth: 1,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  catChipActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  catChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  catChipTextActive: {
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
