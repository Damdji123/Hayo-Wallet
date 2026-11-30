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

type FilterTab = 'all' | 'dueSoon' | 'active' | 'paused';
type Frequency = 'weekly' | 'monthly' | 'yearly';

interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  frequency: Frequency;
  dueDay: number;
  daysUntilDue: number;
  walletName: string;
  category: string;
  categoryImage?: any;
  categoryIcon?: string;
  isActive: boolean;
  responsibleMember: string;
}

const INITIAL_RECURRING: RecurringBill[] = [
  {
    id: 'rec-1',
    name: 'Apartment WiFi Fiber 50Mbps',
    amount: 150000,
    frequency: 'monthly',
    dueDay: 16,
    daysUntilDue: 3,
    walletName: 'Kampala Apartment',
    category: 'Utilities',
    categoryImage: require('@/assets/images/cloud.jpeg'),
    isActive: true,
    responsibleMember: 'Sarah Nakato',
  },
  {
    id: 'rec-2',
    name: 'National Water & Sewerage',
    amount: 45000,
    frequency: 'monthly',
    dueDay: 13,
    daysUntilDue: 0,
    walletName: 'Kampala Apartment',
    category: 'Utilities',
    categoryImage: require('@/assets/images/house.jpeg'),
    isActive: true,
    responsibleMember: 'Ahmed Mukasa',
  },
  {
    id: 'rec-3',
    name: 'Shared Entertainment / Streaming',
    amount: 40000,
    frequency: 'monthly',
    dueDay: 28,
    daysUntilDue: 15,
    walletName: 'Friends Circle',
    category: 'Leisure',
    categoryImage: require('@/assets/images/friends circle.jpeg'),
    isActive: true,
    responsibleMember: 'Mike Okello',
  },
  {
    id: 'rec-4',
    name: 'Weekly Apartment Cleaning Service',
    amount: 25000,
    frequency: 'weekly',
    dueDay: 7,
    daysUntilDue: 2,
    walletName: 'Kampala Apartment',
    category: 'Services',
    categoryImage: require('@/assets/images/depense.png'),
    isActive: false,
    responsibleMember: 'Jane Doe',
  },
];

export default function RecurringExpensesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [bills, setBills] = useState<RecurringBill[]>(INITIAL_RECURRING);

  // New Recurring Bill Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newFrequency, setNewFrequency] = useState<Frequency>('monthly');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const activeBills = bills.filter((b) => b.isActive);
  const totalMonthlyCommitment = activeBills.reduce((acc, b) => {
    if (b.frequency === 'weekly') return acc + b.amount * 4;
    if (b.frequency === 'yearly') return acc + Math.round(b.amount / 12);
    return acc + b.amount;
  }, 0);

  const filteredBills = bills.filter((item) => {
    if (activeTab === 'dueSoon') return item.isActive && item.daysUntilDue <= 3;
    if (activeTab === 'active') return item.isActive;
    if (activeTab === 'paused') return !item.isActive;
    return true;
  });

  const handleToggleActive = (id: string) => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.id === id) {
          const toggled = !b.isActive;
          showToast(
            toggled
              ? t.recurringExpensesScreen.toastResumed
              : t.recurringExpensesScreen.toastPaused
          );
          return { ...b, isActive: toggled };
        }
        return b;
      })
    );
  };

  const handleLogExpenseNow = (bill: RecurringBill) => {
    const rateCheck = RateLimiter.check('log_recurring_expense');
    if (!rateCheck.allowed) {
      showToast(t.recurringExpensesScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('log_recurring_expense', true);
    showToast(`${t.recurringExpensesScreen.toastLogged} (${bill.name})`);
  };

  const handleCreateRecurring = () => {
    const amountNum = parseFloat(newAmount.replace(/[^0-9.]/g, '')) || 0;
    if (!newName.trim() || amountNum <= 0) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    const rateCheck = RateLimiter.check('create_recurring_expense');
    if (!rateCheck.allowed) {
      showToast(t.recurringExpensesScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('create_recurring_expense', true);

    const newBill: RecurringBill = {
      id: `rec-${Date.now()}`,
      name: newName.trim(),
      amount: amountNum,
      frequency: newFrequency,
      dueDay: 1,
      daysUntilDue: 14,
      walletName: 'Kampala Apartment',
      category: 'Utilities',
      categoryImage: require('@/assets/images/depense.png'),
      isActive: true,
      responsibleMember: 'You',
    };

    setBills((prev) => [newBill, ...prev]);
    setNewName('');
    setNewAmount('');
    setModalVisible(false);
    showToast(t.recurringExpensesScreen.toastCreated);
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
      >
        {/* ── Total Commitments Card (Section 19) ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          <Text style={styles.heroSub}>{t.recurringExpensesScreen.subtitle}</Text>
          <Text style={styles.heroLabel}>{t.recurringExpensesScreen.totalMonthly}</Text>
          <Text style={styles.heroAmount}>{formatAmount(totalMonthlyCommitment)}</Text>

          <Pressable
            style={styles.heroAddBtn}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.heroAddBtnText}>{t.recurringExpensesScreen.addRecurringBtn}</Text>
          </Pressable>
        </View>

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

        {/* ── Recurring Bills List ── */}
        <View style={styles.billsList}>
          {filteredBills.map((item) => {
            const isDueToday = item.daysUntilDue === 0;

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
                    {item.categoryImage ? (
                      <Image
                        source={item.categoryImage}
                        style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    ) : item.categoryIcon ? (
                      <Text style={{ fontSize: 18 }}>{item.categoryIcon}</Text>
                    ) : null}
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.titleFreqRow}>
                      <Text style={styles.billTitle}>{item.name}</Text>
                      <View style={styles.freqBadge}>
                        <Text style={styles.freqBadgeText}>
                          {item.frequency === 'monthly' && t.recurringExpensesScreen.freqMonthly}
                          {item.frequency === 'weekly' && t.recurringExpensesScreen.freqWeekly}
                          {item.frequency === 'yearly' && t.recurringExpensesScreen.freqYearly}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Image
                        source={require('@/assets/images/house.jpeg')}
                        style={{ width: 12, height: 12, borderRadius: 2, marginRight: 4 }}
                        resizeMode="contain"
                      />
                      <Text style={styles.billWallet}>
                        {item.walletName} • Responsible: {item.responsibleMember}
                      </Text>
                    </View>

                    {/* Due Notice */}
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
                              String(item.daysUntilDue)
                            )}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.billAmount}>{formatAmount(item.amount)}</Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionsRow}>
                  <Pressable
                    style={styles.logNowBtn}
                    onPress={() => handleLogExpenseNow(item)}
                  >
                    <Text style={styles.logNowBtnText}>
                      {t.recurringExpensesScreen.logExpenseNow}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.pauseBtn}
                    onPress={() => handleToggleActive(item.id)}
                  >
                    <Text style={styles.pauseBtnText}>
                      {item.isActive
                        ? t.recurringExpensesScreen.pauseSchedule
                        : t.recurringExpensesScreen.resumeSchedule}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ── Add Recurring Bill Modal ── */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.recurringExpensesScreen.modalAddTitle}</Text>

            <Text style={styles.fieldLabel}>{t.recurringExpensesScreen.nameLabel}</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder={t.recurringExpensesScreen.namePlaceholder}
              placeholderTextColor={Colors.OUTLINE}
            />

            <Text style={styles.fieldLabel}>{t.recurringExpensesScreen.amountLabel}</Text>
            <View style={styles.currencyInputRow}>
              <View style={styles.currencyPrefix}>
                <Text style={styles.prefixText}>{currency.symbol}</Text>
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
              {(['weekly', 'monthly', 'yearly'] as const).map((f) => {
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
                      {f.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalBtnsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable style={styles.modalSaveBtn} onPress={handleCreateRecurring}>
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
