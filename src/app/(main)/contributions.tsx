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

type FilterTab = 'all' | 'paid' | 'partial' | 'overdue';

interface Installment {
  id: string;
  date: string;
  amount: number;
  method: string;
  recordedBy: string;
  idempotencyKey: string;
}

interface MemberContribution {
  id: string;
  memberId: string;
  memberName: string;
  avatarInitials: string;
  expectedAmount: number;
  paidAmount: number;
  status: 'PAID' | 'PARTIAL' | 'NOT_PAID' | 'OVERDUE';
  installments: Installment[];
}

const INITIAL_CONTRIBUTIONS: MemberContribution[] = [
  {
    id: 'c1',
    memberId: 'm1',
    memberName: 'Sarah Nakato',
    avatarInitials: 'SN',
    expectedAmount: 200000,
    paidAmount: 200000,
    status: 'PAID',
    installments: [
      {
        id: 'i1',
        date: 'Nov 01, 2026',
        amount: 200000,
        method: 'MoMo Instant',
        recordedBy: 'Self',
        idempotencyKey: 'idem_pay_8a92b11',
      },
    ],
  },
  {
    id: 'c2',
    memberId: 'm2',
    memberName: 'Ahmed Mukasa',
    avatarInitials: 'AM',
    expectedAmount: 200000,
    paidAmount: 200000,
    status: 'PAID',
    installments: [
      {
        id: 'i2',
        date: 'Nov 03, 2026',
        amount: 200000,
        method: 'Bank Wire',
        recordedBy: 'Ahmed',
        idempotencyKey: 'idem_pay_441f99c',
      },
    ],
  },
  {
    id: 'c3',
    memberId: 'm3',
    memberName: 'Jane Doe',
    avatarInitials: 'JD',
    expectedAmount: 200000,
    paidAmount: 120000,
    status: 'PARTIAL',
    installments: [
      {
        id: 'i3-1',
        date: 'Nov 05, 2026',
        amount: 80000,
        method: 'Cash Hand-to-Hand',
        recordedBy: 'Sarah',
        idempotencyKey: 'idem_pay_31a08ef',
      },
      {
        id: 'i3-2',
        date: 'Nov 10, 2026',
        amount: 40000,
        method: 'MoMo',
        recordedBy: 'Sarah',
        idempotencyKey: 'idem_pay_7721db5',
      },
    ],
  },
  {
    id: 'c4',
    memberId: 'm4',
    memberName: 'Mike Okello',
    avatarInitials: 'MO',
    expectedAmount: 200000,
    paidAmount: 0,
    status: 'OVERDUE',
    installments: [],
  },
];

export default function ContributionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [contributions, setContributions] = useState<MemberContribution[]>(INITIAL_CONTRIBUTIONS);
  const [expandedId, setExpandedId] = useState<string | null>('c3');

  // Modal State for Manual Payment Recording
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [targetContribution, setTargetContribution] = useState<MemberContribution | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'bank'>('cash');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  // Aggregated Financial Metrics (Section 6 & 8)
  const expectedTotal = contributions.reduce((acc, c) => acc + c.expectedAmount, 0);
  const collectedTotal = contributions.reduce((acc, c) => acc + c.paidAmount, 0);
  const outstandingTotal = Math.max(0, expectedTotal - collectedTotal);
  const collectedPercent = Math.min(100, Math.round((collectedTotal / expectedTotal) * 100));

  const filteredList = contributions.filter((item) => {
    if (activeTab === 'paid') return item.status === 'PAID';
    if (activeTab === 'partial') return item.status === 'PARTIAL';
    if (activeTab === 'overdue') return item.status === 'OVERDUE' || item.status === 'NOT_PAID';
    return true;
  });

  const handleOpenRecordModal = (item: MemberContribution) => {
    setTargetContribution(item);
    const remainingOwed = item.expectedAmount - item.paidAmount;
    setPaymentAmountInput(String(remainingOwed > 0 ? remainingOwed : ''));
    setPaymentNotes('');
    setRecordModalVisible(true);
  };

  const handleSavePayment = () => {
    if (!targetContribution) return;
    const amountNum = parseFloat(paymentAmountInput.replace(/[^0-9.]/g, '')) || 0;
    if (amountNum <= 0) {
      showToast(t.contributionsScreen.toastInvalidAmount);
      return;
    }

    const rateCheck = RateLimiter.check('record_contribution_payment');
    if (!rateCheck.allowed) {
      showToast(t.contributionsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('record_contribution_payment', true);

    const newPaid = targetContribution.paidAmount + amountNum;
    const newStatus: MemberContribution['status'] =
      newPaid >= targetContribution.expectedAmount ? 'PAID' : 'PARTIAL';

    const newInstallment: Installment = {
      id: `i-manual-${Date.now()}`,
      date: 'Today',
      amount: amountNum,
      method: paymentMethod.toUpperCase(),
      recordedBy: 'Admin (You)',
      idempotencyKey: `idem_pay_${Math.random().toString(36).substring(2, 9)}`,
    };

    setContributions((prev) =>
      prev.map((c) =>
        c.id === targetContribution.id
          ? {
              ...c,
              paidAmount: newPaid,
              status: newStatus,
              installments: [...c.installments, newInstallment],
            }
          : c
      )
    );

    setRecordModalVisible(false);
    showToast(t.contributionsScreen.toastPaymentRecorded);
  };

  const handleSendReminder = (item: MemberContribution) => {
    const rateCheck = RateLimiter.check('send_contribution_reminder');
    if (!rateCheck.allowed) {
      showToast(t.contributionsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('send_contribution_reminder', true);
    showToast(`${t.contributionsScreen.toastReminderSent} (${item.memberName})`);
  };

  const getStatusBadge = (status: MemberContribution['status']) => {
    switch (status) {
      case 'PAID':
        return { label: t.contributionsScreen.statusPaid, bg: '#E8F5E9', text: '#2E7D32' };
      case 'PARTIAL':
        return { label: t.contributionsScreen.statusPartial, bg: '#FFF3E0', text: '#E65100' };
      case 'NOT_PAID':
        return { label: t.contributionsScreen.statusNotPaid, bg: '#ECEFF1', text: '#546E7A' };
      case 'OVERDUE':
        return { label: t.contributionsScreen.statusOverdue, bg: '#FFEBEE', text: '#C62828' };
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
            accessibilityLabel={t.contributionsScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.contributionsScreen.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={require('@/assets/images/house.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={styles.headerSub}>Kampala Apartment Pool</Text>
            </View>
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
        {/* ── Financial Pool Metrics Card (Sections 6 & 8) ── */}
        <View style={[styles.metricsCard, Shadows.sm]}>
          <Text style={styles.metricsSubtitle}>{t.contributionsScreen.subtitle}</Text>

          <View style={styles.metricsGrid}>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>{t.contributionsScreen.expectedPool}</Text>
              <Text style={styles.metricVal}>{formatAmount(expectedTotal)}</Text>
            </View>

            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>{t.contributionsScreen.collectedPool}</Text>
              <Text style={[styles.metricVal, { color: '#006E2D' }]}>
                {formatAmount(collectedTotal)}
              </Text>
            </View>

            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>{t.contributionsScreen.outstandingPool}</Text>
              <Text style={[styles.metricVal, { color: '#B91C1C' }]}>
                {formatAmount(outstandingTotal)}
              </Text>
            </View>
          </View>

          {/* Collection Progress Bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${collectedPercent}%` }]} />
          </View>
          <Text style={styles.progressPercentText}>
            {collectedPercent}% {lang === 'fr' ? 'collecté' : 'collected so far'}
          </Text>

          {/* Core Principle Alert Note from Section 6 */}
          <View style={styles.bufferNoteBox}>
            <Image
              source={require('@/assets/images/salaire.jpeg')}
              style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
              resizeMode="cover"
            />
            <Text style={styles.bufferNoteText}>{t.contributionsScreen.cashBufferNote}</Text>
          </View>
        </View>

        {/* ── Filter Segment Tabs ── */}
        <View style={styles.filterTabsRow}>
          {(['all', 'paid', 'partial', 'overdue'] as const).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.filterTab, isActive && styles.filterTabActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.filterTabText, isActive && styles.filterTabTextActive]}>
                  {tab === 'all' && t.contributionsScreen.tabAll}
                  {tab === 'paid' && t.contributionsScreen.tabPaid}
                  {tab === 'partial' && t.contributionsScreen.tabPartial}
                  {tab === 'overdue' && t.contributionsScreen.tabOverdue}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* ── Member Contribution Cards ── */}
        <View style={styles.cardsList}>
          {filteredList.map((item) => {
            const isExpanded = expandedId === item.id;
            const badge = getStatusBadge(item.status);
            const remaining = Math.max(0, item.expectedAmount - item.paidAmount);
            const progress = Math.min(100, Math.round((item.paidAmount / item.expectedAmount) * 100));

            return (
              <View key={item.id} style={[styles.memberCard, Shadows.sm]}>
                <Pressable
                  style={styles.cardHeaderPressable}
                  onPress={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarInitials}>{item.avatarInitials}</Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.nameBadgeRow}>
                      <Text style={styles.memberName}>{item.memberName}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.amountProgressRow}>
                      <Text style={styles.paidText}>
                        {formatAmount(item.paidAmount)}{' '}
                        <Text style={styles.expectedText}>/ {formatAmount(item.expectedAmount)}</Text>
                      </Text>
                      {remaining > 0 && (
                        <Text style={styles.remainingText}>
                          {lang === 'fr' ? 'Reste :' : 'Arrears:'} {formatAmount(remaining)}
                        </Text>
                      )}
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.itemProgressBg}>
                      <View
                        style={[
                          styles.itemProgressFill,
                          {
                            width: `${progress}%`,
                            backgroundColor: item.status === 'PAID' ? '#006E2D' : '#E65100',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
                </Pressable>

                {/* Card Actions (Record Payment / Remind) */}
                <View style={styles.cardActionsRow}>
                  {remaining > 0 ? (
                    <>
                      <Pressable
                        style={styles.recordPaymentBtn}
                        onPress={() => handleOpenRecordModal(item)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Image
                            source={require('@/assets/images/Reglement.jpeg')}
                            style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                            resizeMode="contain"
                          />
                          <Text style={styles.recordPaymentBtnText}>
                            {t.contributionsScreen.recordPaymentBtn}
                          </Text>
                        </View>
                      </Pressable>

                      <Pressable
                        style={styles.remindBtn}
                        onPress={() => handleSendReminder(item)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Image
                            source={require('@/assets/images/notification.jpg')}
                            style={{ width: 14, height: 14, borderRadius: Radius.full, marginRight: 4 }}
                            resizeMode="cover"
                          />
                          <Text style={styles.remindBtnText}>
                            {t.contributionsScreen.remindBtn}
                          </Text>
                        </View>
                      </Pressable>
                    </>
                  ) : (
                    <View style={styles.settledRow}>
                      <Text style={styles.settledText}>
                        {lang === 'fr' ? 'Quote-part réglée' : 'Quota fully satisfied'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Expandable Installment Payment History (Section 7) */}
                {isExpanded && (
                  <View style={styles.installmentsBox}>
                    <Text style={styles.installmentsTitle}>
                      {t.contributionsScreen.installmentsTitle} ({item.installments.length})
                    </Text>

                    {item.installments.length === 0 ? (
                      <Text style={styles.noInstallmentsText}>
                        {lang === 'fr' ? 'Aucun paiement enregistré à ce jour.' : 'No payments logged yet.'}
                      </Text>
                    ) : (
                      item.installments.map((inst) => (
                        <View key={inst.id} style={styles.installmentRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.installmentDate}>{inst.date}</Text>
                            <Text style={styles.installmentMethod}>
                              {inst.method} • by {inst.recordedBy}
                            </Text>
                            <Text style={styles.installmentIdem}>{inst.idempotencyKey}</Text>
                          </View>
                          <Text style={styles.installmentAmount}>+{formatAmount(inst.amount)}</Text>
                        </View>
                      ))
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ── Record Payment Modal ── */}
      <Modal visible={recordModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.contributionsScreen.modalRecordTitle}</Text>
            <Text style={styles.modalSub}>{targetContribution?.memberName}</Text>

            {/* Amount Input */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.amountPaidLabel}</Text>
            <View style={styles.modalInputRow}>
              <View style={styles.modalCurrencyBox}>
                <Text style={styles.modalCurrencyText}>{currency.symbol}</Text>
              </View>
              <TextInput
                style={styles.modalInput}
                value={paymentAmountInput}
                onChangeText={setPaymentAmountInput}
                keyboardType="numeric"
                placeholder={t.contributionsScreen.amountPaidPlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>

            {/* Payment Method Selector */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.methodLabel}</Text>
            <View style={styles.methodChoicesRow}>
              {(['cash', 'momo', 'bank'] as const).map((m) => {
                const isSelected = paymentMethod === m;
                return (
                  <Pressable
                    key={m}
                    style={[styles.methodChoiceBtn, isSelected && styles.methodChoiceBtnActive]}
                    onPress={() => setPaymentMethod(m)}
                  >
                    <Text
                      style={[
                        styles.methodChoiceText,
                        isSelected && styles.methodChoiceTextActive,
                      ]}
                    >
                      {m === 'cash' && t.contributionsScreen.methodCash}
                      {m === 'momo' && t.contributionsScreen.methodMomo}
                      {m === 'bank' && t.contributionsScreen.methodBank}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Notes */}
            <Text style={styles.modalFieldLabel}>{t.contributionsScreen.notesLabel}</Text>
            <TextInput
              style={styles.modalNotesInput}
              value={paymentNotes}
              onChangeText={setPaymentNotes}
              placeholder={t.contributionsScreen.notesPlaceholder}
              placeholderTextColor={Colors.OUTLINE}
            />

            {/* Modal Actions */}
            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setRecordModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable style={styles.modalSaveBtn} onPress={handleSavePayment}>
                <Text style={styles.modalSaveText}>{t.contributionsScreen.savePaymentBtn}</Text>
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
  metricsCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  metricsSubtitle: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  metricCol: {
    flex: 1,
  },
  metricLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  metricVal: {
    ...Typography.labelLg,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 4,
    marginTop: Spacing.sm,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.PRIMARY,
    borderRadius: 4,
  },
  progressPercentText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    textAlign: 'right',
  },
  bufferNoteBox: {
    backgroundColor: '#FFF8E1',
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
  },
  bufferNoteText: {
    fontSize: 11,
    color: '#8D6E63',
    lineHeight: 16,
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
  cardsList: {
    gap: Spacing.sm,
  },
  memberCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  cardHeaderPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '800',
  },
  nameBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  memberName: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  amountProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
  },
  paidText: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  expectedText: {
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '400',
  },
  remainingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B91C1C',
  },
  itemProgressBg: {
    height: 6,
    backgroundColor: Colors.SURFACE_HIGH,
    borderRadius: 3,
    marginTop: 4,
    overflow: 'hidden',
  },
  itemProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  chevron: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  recordPaymentBtn: {
    flex: 1,
    backgroundColor: Colors.PRIMARY,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  recordPaymentBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  remindBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  remindBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
  },
  settledRow: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  settledText: {
    ...Typography.labelSm,
    color: '#006E2D',
    fontWeight: '700',
  },
  installmentsBox: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
    gap: Spacing.xs,
  },
  installmentsTitle: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  noInstallmentsText: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    fontStyle: 'italic',
  },
  installmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  installmentDate: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  installmentMethod: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  installmentIdem: {
    fontSize: 9,
    color: Colors.OUTLINE,
    fontFamily: 'monospace',
  },
  installmentAmount: {
    ...Typography.labelMd,
    color: '#006E2D',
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
    maxWidth: 340,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  modalTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
  },
  modalSub: {
    ...Typography.bodySm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  modalFieldLabel: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginTop: 4,
  },
  modalInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    overflow: 'hidden',
  },
  modalCurrencyBox: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  modalCurrencyText: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  modalInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  methodChoicesRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  methodChoiceBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
  },
  methodChoiceBtnActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  methodChoiceText: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  methodChoiceTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  modalNotesInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  modalActionsRow: {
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
