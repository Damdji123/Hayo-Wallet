import React, { useState } from 'react';
import {
  Image,
  Modal,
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

interface ApprovalItem {
  id: string;
  creatorName: string;
  handle: string;
  initials: string;
  avatarBg: string;
  avatarColor: string;
  time: string;
  groupName: string;
  groupType: 'Family' | 'Vacation Trip' | 'Friends';
  category: string;
  categoryImage?: any;
  categoryIcon?: string;
  note: string;
  splitInfo: string;
  totalAmountUgx: number;
  userShareUgx: number;
  hasReceipt?: boolean;
  receiptFileName?: string;
  receiptFileSize?: string;
  status: 'pending' | 'approved' | 'rejected';
}

const INITIAL_APPROVALS: ApprovalItem[] = [
  {
    id: 'approval-1',
    creatorName: 'Jane Doe',
    handle: '@janedoe',
    initials: 'JD',
    avatarBg: Colors.PRIMARY_FIXED,
    avatarColor: Colors.ON_PRIMARY_FIXED,
    time: 'Today, 11:30 AM',
    groupName: 'Family',
    groupType: 'Family',
    category: 'Food & Groceries',
    categoryImage: require('@/assets/images/cart.jpeg'),
    note: 'Supermarket shopping - weekly staples',
    splitInfo: '4-way split',
    totalAmountUgx: 80000,
    userShareUgx: 20000,
    hasReceipt: true,
    receiptFileName: 'Receipt_0520.jpg',
    receiptFileSize: '150 KB',
    status: 'pending',
  },
  {
    id: 'approval-2',
    creatorName: 'Mike Doe',
    handle: '@mikedoe',
    initials: 'MD',
    avatarBg: Colors.SECONDARY_CONTAINER,
    avatarColor: Colors.ON_SECONDARY_CONTAINER,
    time: 'Yesterday, 4:15 PM',
    groupName: 'Vacation Trip',
    groupType: 'Vacation Trip',
    category: 'Transport & Fuel',
    categoryImage: require('@/assets/images/transport.jpeg'),
    note: 'Fuel for Mombasa highway road trip',
    splitInfo: '6-way split',
    totalAmountUgx: 60000,
    userShareUgx: 10000,
    hasReceipt: false,
    status: 'pending',
  },
  {
    id: 'approval-3',
    creatorName: 'Sara Doe',
    handle: '@saradoe',
    initials: 'SD',
    avatarBg: Colors.TERTIARY_FIXED,
    avatarColor: Colors.ON_TERTIARY_FIXED,
    time: 'May 18, 2025',
    groupName: 'Family',
    groupType: 'Family',
    category: 'Utilities / Électricité',
    categoryImage: require('@/assets/images/depense.png'),
    note: 'Prepaid electricity token refill',
    splitInfo: '4-way split',
    totalAmountUgx: 45000,
    userShareUgx: 11250,
    hasReceipt: false,
    status: 'pending',
  },
];

const HISTORY_ITEMS = [
  {
    id: 'hist-1',
    creatorName: 'Ahmed Kharoun',
    time: 'May 16, 2025',
    groupName: 'Family',
    category: 'Internet / Wi-Fi',
    categoryImage: require('@/assets/images/cloud.jpeg'),
    totalAmountUgx: 55000,
    userShareUgx: 13750,
    status: 'approved',
  },
  {
    id: 'hist-2',
    creatorName: 'Mike Doe',
    time: 'May 14, 2025',
    groupName: 'Vacation Trip',
    category: 'Beach Resort Hotel',
    categoryImage: require('@/assets/images/trip.jpeg'),
    totalAmountUgx: 320000,
    userShareUgx: 53333,
    status: 'approved',
  },
  {
    id: 'hist-3',
    creatorName: 'Sara Doe',
    time: 'May 10, 2025',
    groupName: 'Family',
    category: 'Water Utility Bill',
    categoryImage: require('@/assets/images/house.jpeg'),
    totalAmountUgx: 30000,
    userShareUgx: 7500,
    status: 'approved',
  },
];

export default function ApprovalsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencyModal } = useCurrency();

  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'Family' | 'Vacation Trip'>('all');
  const [items, setItems] = useState<ApprovalItem[]>(INITIAL_APPROVALS);
  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);

  // Toast feedback state
  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMsg(msg);
    setToastType(type);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const pendingItems = items.filter((item) => item.status === 'pending');
  const filteredPending = pendingItems.filter((item) => {
    if (selectedFilter === 'all') return true;
    return item.groupType === selectedFilter;
  });

  const totalPendingUgx = pendingItems.reduce((acc, item) => acc + item.totalAmountUgx, 0);
  const totalUserShareUgx = pendingItems.reduce((acc, item) => acc + item.userShareUgx, 0);

  const handleApprove = (id: string, name: string, formattedAmt: string) => {
    const rateCheck = RateLimiter.check('approve_expense_share');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning, 'error');
      return;
    }
    RateLimiter.record('approve_expense_share', true);

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'approved' } : item))
    );
    showToast(
      lang === 'fr'
        ? `Dépense validée : ${name} • ${formattedAmt}`
        : `Expense Approved: ${name} • ${formattedAmt}`,
      'success'
    );
  };

  const handleReject = (id: string, name: string, formattedAmt: string) => {
    const rateCheck = RateLimiter.check('reject_expense_share');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning, 'error');
      return;
    }
    RateLimiter.record('reject_expense_share', true);

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'rejected' } : item))
    );
    showToast(
      lang === 'fr'
        ? `Dépense rejetée : ${name} • ${formattedAmt}`
        : `Expense Declined: ${name} • ${formattedAmt}`,
      'error'
    );
  };

  const handleBatchApproveAll = () => {
    const rateCheck = RateLimiter.check('approve_all_expenses');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning, 'error');
      return;
    }
    RateLimiter.record('approve_all_expenses', true);

    setItems((prev) => prev.map((item) => ({ ...item, status: 'approved' })));
    showToast(t.approvals.toastApprovedAll, 'success');
  };

  const handleReset = () => {
    setItems(INITIAL_APPROVALS);
    showToast(lang === 'fr' ? 'Vue réinitialisée' : 'View reset', 'success');
  };

  const familyCount = pendingItems.filter((i) => i.groupType === 'Family').length;
  const vacationCount = pendingItems.filter((i) => i.groupType === 'Vacation Trip').length;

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
            onPress={openCurrencyModal}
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

          {/* Profile Circle Avatar */}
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

      {/* ── Feedback Toast Notification ── */}
      {toastVisible && (
        <View
          style={[
            styles.toastBanner,
            toastType === 'error' ? styles.toastError : styles.toastSuccess,
            Shadows.lg,
          ]}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: toastType === 'error' ? Colors.ERROR : Colors.SECONDARY, marginRight: 6 }} />
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Screen Title Header ── */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <View style={styles.titleGroup}>
              <Text style={styles.screenTitle}>{t.approvals.title}</Text>
              <Text style={styles.screenTitleSub}>
                {lang === 'en' ? '/ Approbations' : '/ Approvals'}
              </Text>
            </View>

            {pendingItems.length > 0 && (
              <View style={styles.actionNeededBadge}>
                <View style={styles.pulsingDot} />
                <Text style={styles.actionNeededText}>{t.approvals.actionNeeded}</Text>
              </View>
            )}
          </View>

          <Text style={styles.subtitleText}>
            {t.approvals.subtitle}
            <Text style={styles.subtitleSub}>
              {lang === 'en'
                ? ' • Examinez et validez les dépenses partagées'
                : ' • Review and approve shared group expenses'}
            </Text>
          </Text>
        </View>

        {/* ── Segmented Control Pill ── */}
        <View style={styles.segmentedControl}>
          <Pressable
            style={[styles.segmentBtn, activeTab === 'pending' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('pending')}
          >
            <Text style={[styles.segmentBtnText, activeTab === 'pending' && styles.segmentBtnTextActive]}>
              {t.approvals.tabPending}
            </Text>
            <View
              style={[
                styles.segmentBadge,
                activeTab === 'pending' ? styles.segmentBadgeActive : styles.segmentBadgeInactive,
              ]}
            >
              <Text
                style={[
                  styles.segmentBadgeText,
                  activeTab === 'pending'
                    ? styles.segmentBadgeTextActive
                    : styles.segmentBadgeTextInactive,
                ]}
              >
                {pendingItems.length}
              </Text>
            </View>
          </Pressable>

          <Pressable
            style={[styles.segmentBtn, activeTab === 'history' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('history')}
          >
            <Text style={[styles.segmentBtnText, activeTab === 'history' && styles.segmentBtnTextActive]}>
              {t.approvals.tabHistory}
            </Text>
            <View style={[styles.segmentBadge, styles.segmentBadgeInactive]}>
              <Text style={styles.segmentBadgeTextInactive}>18</Text>
            </View>
          </Pressable>
        </View>

        {activeTab === 'pending' ? (
          <>
            {/* ── Group Filter Chips ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              <Pressable
                style={[styles.filterChip, selectedFilter === 'all' && styles.filterChipActive]}
                onPress={() => setSelectedFilter('all')}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    selectedFilter === 'all' && styles.filterChipTextActive,
                  ]}
                >
                  {t.approvals.allGroups}
                </Text>
                <View
                  style={[
                    styles.filterChipCountBadge,
                    selectedFilter === 'all' && styles.filterChipCountBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipCountText,
                      selectedFilter === 'all' && styles.filterChipCountTextActive,
                    ]}
                  >
                    {pendingItems.length}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                style={[styles.filterChip, selectedFilter === 'Family' && styles.filterChipActive]}
                onPress={() => setSelectedFilter('Family')}
              >
                <View style={[styles.filterDot, { backgroundColor: Colors.PRIMARY_CONTAINER }]} />
                <Text
                  style={[
                    styles.filterChipText,
                    selectedFilter === 'Family' && styles.filterChipTextActive,
                  ]}
                >
                  Family
                </Text>
                <Text style={styles.filterChipParenCount}>({familyCount})</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.filterChip,
                  selectedFilter === 'Vacation Trip' && styles.filterChipActive,
                ]}
                onPress={() => setSelectedFilter('Vacation Trip')}
              >
                <View style={[styles.filterDot, { backgroundColor: '#62DF7D' }]} />
                <Text
                  style={[
                    styles.filterChipText,
                    selectedFilter === 'Vacation Trip' && styles.filterChipTextActive,
                  ]}
                >
                  Vacation Trip
                </Text>
                <Text style={styles.filterChipParenCount}>({vacationCount})</Text>
              </Pressable>
            </ScrollView>

            {/* ── Summary Tally Card ── */}
            {pendingItems.length > 0 && (
              <View style={[styles.tallyCard, Shadows.sm]}>
                <View style={styles.tallyLeft}>
                  <View style={styles.tallyIconCircle}>
                    <Image
                      source={require('@/assets/images/Reglement.jpeg')}
                      style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                  </View>
                  <View>
                    <Text style={styles.tallyLabel}>
                      {t.approvals.totalPending} • Total en attente
                    </Text>
                    <Text style={styles.tallyMainAmount}>
                      {formatAmount(totalPendingUgx)}
                    </Text>
                  </View>
                </View>

                <View style={styles.tallyRight}>
                  <Text style={styles.tallyShareLabel}>
                    {t.approvals.yourShare} / Votre part
                  </Text>
                  <Text style={styles.tallyShareAmount}>
                    {formatAmount(totalUserShareUgx)}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Approval Cards List ── */}
            {filteredPending.length > 0 ? (
              <View style={styles.cardsList}>
                {filteredPending.map((item) => {
                  const formattedTotal = formatAmount(item.totalAmountUgx);
                  const formattedUserShare = formatAmount(item.userShareUgx);

                  return (
                    <View key={item.id} style={[styles.approvalCard, Shadows.sm]}>
                      {/* Card Header: User Avatar & Group Badge */}
                      <View style={styles.cardHeader}>
                        <View style={styles.userRow}>
                          <View
                            style={[
                              styles.userAvatar,
                              { backgroundColor: item.avatarBg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.userAvatarText,
                                { color: item.avatarColor },
                              ]}
                            >
                              {item.initials}
                            </Text>
                          </View>
                          <View>
                            <View style={styles.userNameRow}>
                              <Text style={styles.userName}>{item.creatorName}</Text>
                              <Text style={styles.userHandle}>{item.handle}</Text>
                            </View>
                            <View style={styles.timeRow}>
                              <Image
                                source={require('@/assets/images/depense.png')}
                                style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                                resizeMode="cover"
                              />
                              <Text style={styles.timeText}>{item.time}</Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.groupBadgeCol}>
                          <View style={styles.groupBadge}>
                            <Image
                              source={require('@/assets/images/group.jpeg')}
                              style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                              resizeMode="contain"
                            />
                            <Text style={styles.groupBadgeText}>{item.groupName}</Text>
                          </View>
                          <Text style={styles.pendingReviewTag}>
                            {t.approvals.pendingReview}
                          </Text>
                        </View>
                      </View>

                      {/* Card Body: Category, Note, and Amounts */}
                      <View style={styles.cardBody}>
                        <View style={styles.categoryLeft}>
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
                          <View style={styles.categoryTextCol}>
                            <Text style={styles.categoryTitle}>{item.category}</Text>
                            <Text style={styles.categoryNote}>{item.note}</Text>
                            <View style={styles.splitMetaRow}>
                              <Text style={{ fontSize: 13 }}>⑂</Text>
                              <Text style={styles.splitMetaText}>{item.splitInfo}</Text>
                              <Text style={styles.splitDot}>•</Text>
                              <Text style={styles.yourShareHighlight}>
                                {t.approvals.yourShare}: {formattedUserShare}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={styles.cardAmountCol}>
                          <Text style={styles.cardTotalAmount}>{formattedTotal}</Text>
                          <Text style={styles.cardTotalLabel}>Total</Text>
                        </View>
                      </View>

                      {/* Attachment Preview Widget (if exists) */}
                      {item.hasReceipt && (
                        <View style={styles.receiptWidget}>
                          <View style={styles.receiptLeft}>
                            <Image
                              source={require('@/assets/images/depense.png')}
                              style={{ width: 16, height: 16, marginRight: 6 }}
                              resizeMode="contain"
                            />
                            <Text style={styles.receiptFileName}>
                              {item.receiptFileName}
                            </Text>
                            <Text style={styles.receiptFileSize}>
                              ({item.receiptFileSize})
                            </Text>
                          </View>

                          <Pressable
                            style={styles.viewReceiptBtn}
                            onPress={() => {
                              setSelectedReceipt(item.receiptFileName || null);
                              setReceiptModalVisible(true);
                            }}
                          >
                            <Text style={styles.viewReceiptText}>
                              {t.approvals.viewReceipt}
                            </Text>
                          </Pressable>
                        </View>
                      )}

                      {/* Detail Link for Item 2 */}
                      {item.id === 'approval-2' && (
                        <Pressable
                          style={styles.viewDetailLink}
                          onPress={() => router.push('/(main)/expense-details' as any)}
                        >
                          <Image
                            source={require('@/assets/images/Reglement.jpeg')}
                            style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
                            resizeMode="cover"
                          />
                          <Text style={styles.viewDetailLinkText}>
                            {lang === 'en' ? 'View Details / Détails' : 'Détails de la Dépense'}
                          </Text>
                        </Pressable>
                      )}

                      {/* Action Buttons Row: Reject / Approve */}
                      <View style={styles.actionRow}>
                        <Pressable
                          style={styles.rejectBtn}
                          onPress={() => handleReject(item.id, item.creatorName, formattedTotal)}
                          accessibilityLabel={`${t.approvals.reject} expense`}
                        >
                          <Text style={styles.rejectBtnText}>{t.approvals.reject}</Text>
                          <Text style={styles.bilingualSub}>
                            {lang === 'en' ? '/ Rejeter' : '/ Reject'}
                          </Text>
                        </Pressable>

                        <Pressable
                          style={[styles.approveBtn, Shadows.sm]}
                          onPress={() => handleApprove(item.id, item.creatorName, formattedTotal)}
                          accessibilityLabel={`${t.approvals.approve} expense`}
                        >
                          <Text style={styles.approveBtnText}>{t.approvals.approve}</Text>
                          <Text style={styles.bilingualSubLight}>
                            {lang === 'en' ? '/ Valider' : '/ Approve'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              /* ── Dynamic Empty State ── */
              <View style={[styles.emptyStateCard, Shadows.sm]}>
                <View style={styles.emptyIconCircle}>
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 36, height: 36, borderRadius: Radius.full }}
                    resizeMode="contain"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {lang === 'en' ? 'All caught up!' : 'Tout est à jour !'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {lang === 'en'
                    ? 'No pending expense approvals remaining for your groups.'
                    : 'Aucune approbation en attente pour le moment.'}
                </Text>
                <Pressable style={styles.resetBtn} onPress={handleReset}>
                  <Text style={styles.resetBtnIcon}>↻</Text>
                  <Text style={styles.resetBtnText}>
                    {lang === 'en' ? 'Reset view' : 'Réinitialiser la vue'}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* ── Sticky Batch Action Dock ── */}
            {pendingItems.length > 0 && (
              <View style={[styles.batchDock, Shadows.sm]}>
                <View style={styles.batchDockLeft}>
                  <View style={styles.batchDockIconCircle}>
                    <Image
                      source={require('@/assets/images/Reglement.jpeg')}
                      style={{ width: 22, height: 22, borderRadius: 11 }}
                      resizeMode="cover"
                    />
                  </View>
                  <View>
                    <Text style={styles.batchDockTitle}>
                      {t.approvals.approveAllEligible} ({pendingItems.length})
                    </Text>
                    <Text style={styles.batchDockSub}>
                      {lang === 'en' ? 'Tout approuver d’un coup' : 'Approve all at once'}
                    </Text>
                  </View>
                </View>

                <Pressable
                  style={[styles.batchApproveBtn, Shadows.sm]}
                  onPress={handleBatchApproveAll}
                  accessibilityLabel="Approve all eligible expenses"
                >
                  <Text style={styles.batchApproveBtnText}>{t.approvals.approveAll}</Text>
                </Pressable>
              </View>
            )}
          </>
        ) : (
          /* ── History Tab List ── */
          <View style={styles.historyList}>
            {HISTORY_ITEMS.map((item) => (
              <View key={item.id} style={[styles.historyCard, Shadows.sm]}>
                <View style={styles.historyLeft}>
                  <View style={styles.historyIconCircle}>
                    {item.categoryImage && (
                      <Image
                        source={item.categoryImage}
                        style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    )}
                  </View>
                  <View>
                    <Text style={styles.historyCategory}>{item.category}</Text>
                    <Text style={styles.historySub}>
                      {item.creatorName} • {item.groupName} • {item.time}
                    </Text>
                  </View>
                </View>

                <View style={styles.historyRight}>
                  <Text style={styles.historyAmount}>
                    {formatAmount(item.totalAmountUgx)}
                  </Text>
                  <View style={styles.settledPill}>
                    <Text style={styles.settledPillText}>Settled</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ── Receipt Viewer Modal ── */}
      <Modal
        visible={receiptModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setReceiptModalVisible(false)}
        >
          <View style={[styles.receiptModalCard, Shadows.lg]}>
            <View style={styles.receiptModalHeader}>
              <View>
                <Text style={styles.receiptModalTitle}>
                  {selectedReceipt || 'Receipt Preview'}
                </Text>
                <Text style={styles.receiptModalMeta}>
                  Verified Proof • Supermarket Groceries
                </Text>
              </View>
              <Pressable
                style={styles.receiptCloseBtn}
                onPress={() => setReceiptModalVisible(false)}
              >
                <Text style={styles.receiptCloseText}>Close</Text>
              </Pressable>
            </View>

            {/* Receipt Digital Replica */}
            <View style={styles.receiptBody}>
              <Text style={styles.receiptStoreName}>CARREFOUR SUPERMARKET</Text>
              <Text style={styles.receiptStoreSub}>KAMPALA BOULEVARD BRANCH</Text>
              <View style={styles.receiptDividerDashed} />

              <View style={styles.receiptRow}>
                <Text style={styles.receiptItem}>Fresh Milk (2L)</Text>
                <Text style={styles.receiptItemPrice}>12,000</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptItem}>Whole Wheat Bread</Text>
                <Text style={styles.receiptItemPrice}>8,500</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptItem}>Fresh Vegetables & Fruits</Text>
                <Text style={styles.receiptItemPrice}>34,500</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptItem}>Cooking Oil & Staples</Text>
                <Text style={styles.receiptItemPrice}>25,000</Text>
              </View>

              <View style={styles.receiptDividerSolid} />
              <View style={styles.receiptTotalRow}>
                <Text style={styles.receiptTotalLabel}>TOTAL PAID</Text>
                <Text style={styles.receiptTotalValue}>{formatAmount(80000)}</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptMethod}>Payment Method</Text>
                <Text style={styles.receiptMethodVal}>MTN Mobile Money</Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Modal>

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
  },
  toastSuccess: {
    backgroundColor: Colors.INVERSE_SURFACE,
  },
  toastError: {
    backgroundColor: Colors.ERROR,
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
    paddingTop: Spacing.margin,
  },
  titleSection: {
    marginBottom: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  screenTitle: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: Typography.headlineLg.fontWeight,
    color: Colors.ON_SURFACE,
  },
  screenTitleSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '500',
  },
  actionNeededBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.ERROR_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.ERROR,
  },
  actionNeededText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    letterSpacing: 0.6,
  },
  subtitleText: {
    fontSize: Typography.bodyMd.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  subtitleSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.OUTLINE,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.xl,
    padding: 4,
    marginBottom: Spacing.md,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: Radius.lg,
  },
  segmentBtnActive: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  segmentBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  segmentBtnTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  segmentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  segmentBadgeActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  segmentBadgeInactive: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
  },
  segmentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  segmentBadgeTextActive: {
    color: Colors.ON_PRIMARY_FIXED,
  },
  segmentBadgeTextInactive: {
    color: Colors.ON_SURFACE_VARIANT,
  },
  filterChipsRow: {
    gap: Spacing.xs + 4,
    marginBottom: Spacing.md,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
  },
  filterChipActive: {
    backgroundColor: Colors.PRIMARY,
  },
  filterChipText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  filterChipTextActive: {
    color: Colors.ON_PRIMARY,
  },
  filterChipCountBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  filterChipCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  filterChipCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  filterChipCountTextActive: {
    color: Colors.ON_PRIMARY,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterChipParenCount: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  tallyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  tallyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tallyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tallyLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tallyMainAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
    marginTop: 2,
  },
  tallyRight: {
    alignItems: 'flex-end',
  },
  tallyShareLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.SECONDARY,
    textTransform: 'uppercase',
  },
  tallyShareAmount: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
    marginTop: 2,
  },
  cardsList: {
    gap: Spacing.md,
  },
  approvalCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 20,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarText: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userName: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  userHandle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  timeIcon: {
    fontSize: 11,
  },
  timeText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  groupBadgeCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  groupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  groupBadgeIcon: {
    fontSize: 11,
  },
  groupBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.ON_PRIMARY_FIXED,
  },
  pendingReviewTag: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.TERTIARY,
  },
  cardBody: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    flex: 1,
    marginRight: Spacing.sm,
  },
  categoryIconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  categoryTextCol: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  categoryNote: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  splitMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  splitMetaText: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  splitDot: {
    fontSize: 10,
    color: Colors.OUTLINE,
  },
  yourShareHighlight: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  cardAmountCol: {
    alignItems: 'flex-end',
  },
  cardTotalAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
  },
  cardTotalLabel: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  receiptWidget: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  receiptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  receiptFileName: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptFileSize: {
    fontSize: 11,
    color: Colors.OUTLINE,
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewReceiptText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  viewReceiptIcon: {
    fontSize: 14,
    color: Colors.PRIMARY,
  },
  viewDetailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  viewDetailLinkText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  rejectBtn: {
    flex: 1,
    height: 46,
    borderRadius: Radius.xl,
    backgroundColor: Colors.SURFACE_CONTAINER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rejectBtnIcon: {
    fontSize: 16,
    color: Colors.ERROR,
    fontWeight: '700',
  },
  rejectBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  approveBtn: {
    flex: 1,
    height: 46,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  approveBtnIcon: {
    fontSize: 16,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  approveBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  bilingualSub: {
    fontSize: 11,
    color: Colors.ERROR,
    opacity: 0.8,
  },
  bilingualSubLight: {
    fontSize: 11,
    color: Colors.ON_PRIMARY,
    opacity: 0.85,
  },
  emptyStateCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 20,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.md,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  emptyTitle: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: Typography.headlineMd.fontWeight,
    color: Colors.ON_SURFACE,
  },
  emptyDesc: {
    fontSize: Typography.bodyMd.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.PRIMARY_FIXED,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: Radius.full,
  },
  resetBtnIcon: {
    fontSize: 16,
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  resetBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY_FIXED,
  },
  batchDock: {
    marginTop: Spacing.md,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: 20,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batchDockLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  batchDockIconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchDockIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.ON_PRIMARY,
  },
  batchDockTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  batchDockSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  batchApproveBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.xl,
    backgroundColor: Colors.PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  batchApproveBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  batchApproveBtnArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  historyList: {
    gap: Spacing.sm,
  },
  historyCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  historyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SURFACE_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyCategory: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  historySub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  historyRight: {
    alignItems: 'flex-end',
  },
  historyAmount: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  settledPill: {
    backgroundColor: Colors.SECONDARY_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
    marginTop: 4,
  },
  settledPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.SECONDARY,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: Spacing.margin,
  },
  receiptModalCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: 24,
    padding: Spacing.lg,
  },
  receiptModalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  receiptModalTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  receiptModalMeta: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  receiptCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  receiptBody: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  receiptStoreName: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    textAlign: 'center',
  },
  receiptStoreSub: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
    marginTop: 2,
  },
  receiptDividerDashed: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.OUTLINE_VARIANT,
    borderStyle: 'dashed',
    marginVertical: Spacing.sm,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptItem: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
  },
  receiptItemPrice: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptDividerSolid: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.OUTLINE_VARIANT,
    marginVertical: Spacing.sm,
  },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  receiptTotalLabel: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  receiptTotalValue: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '800',
    color: Colors.PRIMARY,
  },
  receiptMethod: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  receiptMethodVal: {
    fontSize: 11,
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
