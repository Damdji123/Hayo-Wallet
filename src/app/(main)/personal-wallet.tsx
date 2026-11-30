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

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

interface PersonalTx {
  id: string;
  title: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  date: string;
  image?: any;
  icon?: string;
}

const INITIAL_TRANSACTIONS: PersonalTx[] = [
  {
    id: 'pt-1',
    title: 'Monthly Salary',
    type: 'INCOME',
    category: 'Salary',
    amount: 3500000,
    date: 'Nov 01, 2026',
    image: require('@/assets/images/salaire.jpeg'),
  },
  {
    id: 'pt-2',
    title: 'Studio Apartment Rent',
    type: 'EXPENSE',
    category: 'Housing',
    amount: 850000,
    date: 'Nov 02, 2026',
    image: require('@/assets/images/house.jpeg'),
  },
  {
    id: 'pt-3',
    title: 'Personal Groceries & Market',
    type: 'EXPENSE',
    category: 'Food',
    amount: 180000,
    date: 'Nov 08, 2026',
    image: require('@/assets/images/cart.jpeg'),
  },
  {
    id: 'pt-4',
    title: 'Freelance Design Retainer',
    type: 'INCOME',
    category: 'Freelance',
    amount: 600000,
    date: 'Nov 10, 2026',
    image: require('@/assets/images/add revenu.jpeg'),
  },
  {
    id: 'pt-5',
    title: 'Pharmacy & Wellness',
    type: 'EXPENSE',
    category: 'Health',
    amount: 45000,
    date: 'Nov 12, 2026',
    image: require('@/assets/images/depense.png'),
  },
];

export default function PersonalWalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [transactions, setTransactions] = useState<PersonalTx[]>(INITIAL_TRANSACTIONS);
  const [personalBudget, setPersonalBudget] = useState(2000000);

  // Income Modal State
  const [incomeModalVisible, setIncomeModalVisible] = useState(false);
  const [incomeTitle, setIncomeTitle] = useState('');
  const [incomeAmountInput, setIncomeAmountInput] = useState('');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  // Aggregated Metrics
  const totalIncome = transactions
    .filter((tx) => tx.type === 'INCOME')
    .reduce((acc, tx) => acc + tx.amount, 0);

  const totalExpense = transactions
    .filter((tx) => tx.type === 'EXPENSE')
    .reduce((acc, tx) => acc + tx.amount, 0);

  const netAvailable = totalIncome - totalExpense;
  const budgetPercent = Math.min(100, Math.round((totalExpense / personalBudget) * 100));

  const handleSaveIncome = () => {
    const amountNum = parseFloat(incomeAmountInput.replace(/[^0-9.]/g, '')) || 0;
    if (!incomeTitle.trim() || amountNum <= 0) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    const rateCheck = RateLimiter.check('add_personal_income');
    if (!rateCheck.allowed) {
      showToast(t.personalWalletScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('add_personal_income', true);

    const newTx: PersonalTx = {
      id: `pt-${Date.now()}`,
      title: incomeTitle.trim(),
      type: 'INCOME',
      category: 'Inflow',
      amount: amountNum,
      date: 'Today',
      image: require('@/assets/images/add revenu.jpeg'),
    };

    setTransactions((prev) => [newTx, ...prev]);
    setIncomeTitle('');
    setIncomeAmountInput('');
    setIncomeModalVisible(false);
    showToast(t.personalWalletScreen.toastIncomeSaved);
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
      >
        {/* ── Privacy Guarantee Banner (Section 20) ── */}
        <View style={styles.privacyBanner}>
          <Image
            source={require('@/assets/images/padlock.jpeg')}
            style={{ width: 16, height: 16, marginRight: 6 }}
            resizeMode="contain"
          />
          <Text style={styles.privacyBannerText}>
            {t.personalWalletScreen.privacyNotice}
          </Text>
        </View>

        {/* ── Net Balance & Monthly Inflow/Outflow ── */}
        <View style={[styles.balanceCard, Shadows.sm]}>
          <Text style={styles.balanceLabel}>{t.personalWalletScreen.netBalance}</Text>
          <Text style={styles.balanceAmount}>{formatAmount(netAvailable)}</Text>

          <View style={styles.inflowOutflowRow}>
            <View style={styles.flowCol}>
              <Text style={styles.flowLabel}>▲ {t.personalWalletScreen.monthlyIncome}</Text>
              <Text style={[styles.flowVal, { color: '#006E2D' }]}>
                +{formatAmount(totalIncome)}
              </Text>
            </View>

            <View style={styles.flowDivider} />

            <View style={styles.flowCol}>
              <Text style={styles.flowLabel}>▼ {t.personalWalletScreen.monthlyExpenses}</Text>
              <Text style={[styles.flowVal, { color: '#B91C1C' }]}>
                -{formatAmount(totalExpense)}
              </Text>
            </View>
          </View>

          {/* Personal Budget Utilization Meter */}
          <View style={styles.budgetBox}>
            <View style={styles.budgetHeader}>
              <Text style={styles.budgetLabel}>{t.personalWalletScreen.budgetUtilization}</Text>
              <Text style={styles.budgetMeta}>
                {formatAmount(totalExpense)} {t.personalWalletScreen.spentOf} {formatAmount(personalBudget)} ({budgetPercent}%)
              </Text>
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
            onPress={() => setIncomeModalVisible(true)}
          >
            <Text style={styles.actionBtnText}>{t.personalWalletScreen.addIncomeBtn}</Text>
          </Pressable>

          <Pressable
            style={[styles.actionBtn, { backgroundColor: Colors.PRIMARY }]}
            onPress={() => router.push('/(main)/add-expense' as any)}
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

          <View style={styles.categoryBarRow}>
            <View style={styles.catInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Image
                  source={require('@/assets/images/house.jpeg')}
                  style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.catName}>Housing & Rent</Text>
              </View>
              <Text style={styles.catAmount}>{formatAmount(850000)}</Text>
            </View>
            <View style={styles.catBarBg}>
              <View style={[styles.catBarFill, { width: '80%', backgroundColor: '#5B4DFF' }]} />
            </View>
          </View>

          <View style={styles.categoryBarRow}>
            <View style={styles.catInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Image
                  source={require('@/assets/images/cart.jpeg')}
                  style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.catName}>Food & Groceries</Text>
              </View>
              <Text style={styles.catAmount}>{formatAmount(180000)}</Text>
            </View>
            <View style={styles.catBarBg}>
              <View style={[styles.catBarFill, { width: '20%', backgroundColor: '#006E2D' }]} />
            </View>
          </View>

          <View style={styles.categoryBarRow}>
            <View style={styles.catInfo}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 14, height: 14, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.catName}>Health & Pharmacy</Text>
              </View>
              <Text style={styles.catAmount}>{formatAmount(45000)}</Text>
            </View>
            <View style={styles.catBarBg}>
              <View style={[styles.catBarFill, { width: '8%', backgroundColor: '#FF8F00' }]} />
            </View>
          </View>
        </View>

        {/* ── Private Transactions Feed ── */}
        <View style={styles.txSection}>
          <Text style={styles.sectionTitle}>{t.personalWalletScreen.recentTransactions}</Text>

          <View style={styles.txList}>
            {transactions.map((tx) => (
              <View key={tx.id} style={[styles.txCard, Shadows.sm]}>
                <View style={styles.txIconWrap}>
                  {tx.image ? (
                    <Image
                      source={tx.image}
                      style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                  ) : (
                    <Text style={{ fontSize: 18 }}>{tx.icon}</Text>
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.txTitleRow}>
                    <Text style={styles.txTitle}>{tx.title}</Text>
                    <View style={styles.privatePill}>
                      <Text style={styles.privatePillText}>{t.personalWalletScreen.privateBadge}</Text>
                    </View>
                  </View>
                  <Text style={styles.txMeta}>
                    {tx.category} • {tx.date}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.txAmount,
                    { color: tx.type === 'INCOME' ? '#006E2D' : Colors.ON_SURFACE },
                  ]}
                >
                  {tx.type === 'INCOME' ? '+' : '-'}
                  {formatAmount(tx.amount)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* ── Add Income Modal ── */}
      <Modal visible={incomeModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.personalWalletScreen.modalIncomeTitle}</Text>

            <Text style={styles.fieldLabel}>{t.personalWalletScreen.incomeSourceLabel}</Text>
            <TextInput
              style={styles.modalInput}
              value={incomeTitle}
              onChangeText={setIncomeTitle}
              placeholder="e.g. Freelance Consulting, Salary"
              placeholderTextColor={Colors.OUTLINE}
            />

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
              <Pressable style={styles.modalSaveBtn} onPress={handleSaveIncome}>
                <Text style={styles.modalSaveText}>{t.personalWalletScreen.saveBtn}</Text>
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
