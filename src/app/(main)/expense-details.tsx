import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function ExpenseDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount } = useCurrency();

  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [isRejected, setIsRejected] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const handleApprove = () => {
    const rateCheck = RateLimiter.check('approve_expense_share');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('approve_expense_share', true);
    setIsApproved(true);
    setIsRejected(false);
    showToast(t.expenseDetails.toastApproved);
  };

  const handleReject = () => {
    const rateCheck = RateLimiter.check('reject_expense_share');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record('reject_expense_share', true);
    setIsRejected(true);
    setIsApproved(false);
    showToast(t.expenseDetails.toastRejected);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityLabel={t.expenseDetails.backAria}
        >
          <Text style={styles.backBtnText}>{t.common.back}</Text>
        </Pressable>

        <View style={styles.headerTitleRow}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.headerTitle}>{t.expenseDetails.title}</Text>
        </View>

        <View style={styles.headerRight}>
          {/* Language Toggle */}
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

          <Pressable
            style={styles.avatarBtn}
            onPress={() => router.push('/(main)/profile' as any)}
          >
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Image
                  source={require('@/assets/images/profile.jpeg')}
                  style={{ width: 32, height: 32, borderRadius: Radius.full }}
                  resizeMode="cover"
                />
              </View>
            )}
          </Pressable>
        </View>
      </View>

      {/* ── Main Scroll ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Action Required Status Banner ── */}
        <View style={[styles.statusBanner, Shadows.sm]}>
          <View style={styles.statusBannerHeader}>
            <View style={styles.statusIconWrap}>
              <Image
                source={require('@/assets/images/notification.jpg')}
                style={{ width: 18, height: 18, borderRadius: Radius.full }}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.statusBannerTitle}>{t.expenseDetails.actionRequired}</Text>
            <View style={styles.pendingBadge}>
              <Text style={styles.pendingBadgeText}>
                {isApproved ? t.expenseDetails.approved : isRejected ? 'Rejected' : t.expenseDetails.pendingReview}
              </Text>
            </View>
          </View>
          <Text style={styles.statusBannerDesc}>{t.expenseDetails.actionDesc}</Text>
        </View>

        {/* ── Expense Hero Card ── */}
        <View style={[styles.expenseHeroCard, Shadows.sm]}>
          <View style={styles.groupPill}>
            <Image
              source={require('@/assets/images/group.jpeg')}
              style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
              resizeMode="contain"
            />
            <Text style={styles.groupPillText}>Family • Famille</Text>
          </View>

          <Text style={styles.totalPaidLabel}>{t.expenseDetails.totalPaid}</Text>
          <Text style={styles.totalPaidAmount}>{formatAmount(80000)}</Text>

          {/* Payer Row */}
          <View style={styles.payerRow}>
            <View style={styles.payerAvatar}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.PRIMARY_DARK }}>JD</Text>
            </View>
            <Text style={styles.payerName}>Jane Doe</Text>
            <Text style={styles.dotSeparator}>•</Text>
            <Text style={styles.payerRole}>{t.expenseDetails.member}</Text>
          </View>

          <View style={styles.dateRow}>
            <Image
              source={require('@/assets/images/depense.png')}
              style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
              resizeMode="cover"
            />
            <Text style={styles.dateText}>Wednesday, May 20, 2025 • 11:30 AM (UTC+3)</Text>
          </View>
        </View>

        {/* ── Category Card ── */}
        <View style={[styles.categoryCard, Shadows.sm]}>
          <View style={styles.categoryLeft}>
            <View style={styles.categoryIconCircle}>
              <Image
                source={require('@/assets/images/cart.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={styles.cardSectionLabel}>CATEGORY / CATÉGORIE</Text>
              <Text style={styles.categoryTitle}>{t.addExpense.foodGroc}</Text>
            </View>
          </View>
          <View style={styles.essentialPill}>
            <Text style={styles.essentialPillText}>{t.expenseDetails.essential}</Text>
          </View>
        </View>

        {/* ── Merchant & Notes Card ── */}
        <View style={[styles.notesCard, Shadows.sm]}>
          <View style={styles.notesHeader}>
            <Image
              source={require('@/assets/images/depense.png')}
              style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
              resizeMode="cover"
            />
            <Text style={styles.cardSectionLabel}>{t.expenseDetails.merchantNote}</Text>
          </View>
          <Text style={styles.notesText}>
            Weekly supermarket shopping at Carrefour Metro — includes fresh produce, dairy, pantry staples, and cleaning essentials for the household.
          </Text>
        </View>

        {/* ── Split Breakdown Card ── */}
        <View style={[styles.splitCard, Shadows.sm]}>
          <View style={styles.splitHeader}>
            <View>
              <Text style={styles.splitTitle}>{t.expenseDetails.splitBreakdown}</Text>
              <Text style={styles.splitSub}>
                {t.expenseDetails.splitSub} / {formatAmount(20000)}
              </Text>
            </View>
            <Image
              source={require('@/assets/images/Reglement.jpeg')}
              style={{ width: 22, height: 22, borderRadius: Radius.xs }}
              resizeMode="contain"
            />
          </View>

          {/* Member 1: Jane Doe (Payer) */}
          <View style={styles.splitMemberItem}>
            <View style={styles.splitMemberLeft}>
              <View style={[styles.memberInitialsCircle, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                <Text style={styles.memberInitials}>JD</Text>
              </View>
              <View>
                <View style={styles.nameBadgeRow}>
                  <Text style={styles.memberName}>Jane Doe</Text>
                  <View style={styles.payerBadge}>
                    <Text style={styles.payerBadgeText}>{t.expenseDetails.payer}</Text>
                  </View>
                </View>
                <Text style={styles.memberSubGreen}>{t.expenseDetails.toReceive} +{formatAmount(60000)}</Text>
              </View>
            </View>
            <View style={styles.splitMemberRight}>
              <Text style={styles.memberAmount}>{formatAmount(80000)}</Text>
              <Text style={styles.paidCheckText}>{t.expenseDetails.paid}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Member 2: John (You) */}
          <View style={[styles.splitMemberItem, styles.splitMemberActive]}>
            <View style={styles.splitMemberLeft}>
              <View style={[styles.memberInitialsCircle, { backgroundColor: '#FFDDB8' }]}>
                <Text style={styles.memberInitials}>ME</Text>
              </View>
              <View>
                <View style={styles.nameBadgeRow}>
                  <Text style={styles.memberName}>John (You)</Text>
                  <View style={styles.yourShareBadge}>
                    <Text style={styles.yourShareBadgeText}>{t.expenseDetails.yourShare}</Text>
                  </View>
                </View>
                <Text style={styles.memberSubAwaiting}>{t.expenseDetails.awaiting}</Text>
              </View>
            </View>
            <View style={styles.splitMemberRight}>
              <Text style={[styles.memberAmount, { color: Colors.PRIMARY }]}>{formatAmount(20000)}</Text>
              <Text style={styles.needsReviewText}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : t.expenseDetails.needsReview}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Member 3: Mike Doe */}
          <View style={styles.splitMemberItem}>
            <View style={styles.splitMemberLeft}>
              <View style={[styles.memberInitialsCircle, { backgroundColor: Colors.SURFACE_CONTAINER_HIGH }]}>
                <Text style={styles.memberInitials}>MD</Text>
              </View>
              <View>
                <Text style={styles.memberName}>Mike Doe</Text>
                <Text style={styles.memberSub}>{t.expenseDetails.owes} {formatAmount(20000)}</Text>
              </View>
            </View>
            <View style={styles.splitMemberRight}>
              <Text style={styles.memberAmount}>{formatAmount(20000)}</Text>
              <Text style={styles.approvedCheckText}>{t.expenseDetails.approved}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Member 4: Sara Doe */}
          <View style={styles.splitMemberItem}>
            <View style={styles.splitMemberLeft}>
              <View style={[styles.memberInitialsCircle, { backgroundColor: Colors.SURFACE_CONTAINER_HIGH }]}>
                <Text style={styles.memberInitials}>SD</Text>
              </View>
              <View>
                <Text style={styles.memberName}>Sara Doe</Text>
                <Text style={styles.memberSub}>{t.expenseDetails.owes} {formatAmount(20000)}</Text>
              </View>
            </View>
            <View style={styles.splitMemberRight}>
              <Text style={styles.memberAmount}>{formatAmount(20000)}</Text>
              <Text style={styles.pendingText}>{t.expenseDetails.pending}</Text>
            </View>
          </View>
        </View>

        {/* ── Receipt & Proof ── */}
        <View style={[styles.receiptProofCard, Shadows.sm]}>
          <View style={styles.receiptProofHeader}>
            <View>
              <Text style={styles.splitTitle}>{t.expenseDetails.receiptProof}</Text>
              <Text style={styles.splitSub}>Justificatif de dépense</Text>
            </View>
            <View style={styles.verifiedPhotoPill}>
              <Text style={styles.verifiedPhotoText}>{t.expenseDetails.verifiedPhoto}</Text>
            </View>
          </View>

          <View style={styles.receiptProofBody}>
            <View style={styles.receiptThumbSmall}>
              <Image
                source={require('@/assets/images/depense.png')}
                style={{ width: 24, height: 24 }}
                resizeMode="contain"
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.receiptFileName}>Receipt_0520.jpg</Text>
              <Text style={styles.receiptMeta}>150 KB • 1200×1600px • JPG</Text>
              <Text style={styles.uploadSource}>Uploaded via Mobile Cam</Text>
            </View>

            <Pressable
              style={styles.viewProofBtn}
              onPress={() => setReceiptModalVisible(true)}
              accessibilityLabel={t.expenseDetails.viewBtn}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Image
                  source={require('@/assets/images/OpenEye.png')}
                  style={{ width: 14, height: 14, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.viewProofBtnText}>{t.expenseDetails.viewBtn}</Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* ── Audit Trail & Idempotency ── */}
        <View style={styles.auditCard}>
          <View style={styles.auditHeader}>
            <Image
              source={require('@/assets/images/cloud.jpeg')}
              style={{ width: 16, height: 16, borderRadius: Radius.xs, marginRight: 6 }}
              resizeMode="contain"
            />
            <Text style={styles.auditTitle}>{t.expenseDetails.auditTrail}</Text>
          </View>

          <View style={styles.auditRow}>
            <Text style={styles.auditKey}>{t.expenseDetails.loggedOffline}</Text>
            <Text style={styles.auditVal}>May 20, 2025 at 11:30:14 UTC+3</Text>
          </View>
          <View style={styles.auditRow}>
            <Text style={styles.auditKey}>{t.expenseDetails.syncedCloud}</Text>
            <Text style={styles.auditVal}>May 20, 2025 at 11:32:02 UTC+3</Text>
          </View>
          <View style={styles.auditRow}>
            <Text style={styles.auditKey}>{t.expenseDetails.idempotencyHash}</Text>
            <View style={styles.hashPill}>
              <Text style={styles.hashText}>TX-94821-{currency.code}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ── Fixed Bottom Actions ── */}
      <View style={[styles.bottomActionBar, Shadows.lg, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={[styles.rejectBtn, isRejected && styles.rejectBtnActive]}
          onPress={handleReject}
          accessibilityLabel={t.expenseDetails.rejectBtn}
        >
          <Text style={styles.rejectBtnText}>{t.expenseDetails.rejectBtn}</Text>
        </Pressable>

        <Pressable
          style={[styles.approveBtn, isApproved && styles.approveBtnActive, Shadows.md]}
          onPress={handleApprove}
          accessibilityLabel={t.expenseDetails.approveBtn}
        >
          <Text style={styles.approveBtnText}>
            {t.expenseDetails.approveBtn} {formatAmount(20000)}
          </Text>
        </Pressable>
      </View>

      {/* ── Receipt View Modal ── */}
      <Modal
        visible={receiptModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.receiptModalCard, Shadows.lg]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Receipt_0520.jpg</Text>
              <Pressable onPress={() => setReceiptModalVisible(false)}>
                <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.receiptMockView}>
              <Image
                source={require('@/assets/images/depense.png')}
                style={{ width: 48, height: 48, marginBottom: 8 }}
                resizeMode="contain"
              />
              <Text style={styles.mockReceiptTitle}>CARREFOUR METRO</Text>
              <Text style={styles.mockReceiptTotal}>TOTAL: {formatAmount(80000)}</Text>
              <Text style={styles.mockReceiptDate}>20/05/2025 • 11:30</Text>
              <Text style={styles.mockReceiptHash}>HASH: TX-94821-{currency.code}</Text>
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
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  headerLogo: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
  },
  headerTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    minHeight: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  langTabText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  langTabTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
  },
  avatarFallback: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  // ── Status Banner ──
  statusBanner: {
    backgroundColor: '#FFDAD6',
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  statusBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  statusIconWrap: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(186, 26, 26, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBannerTitle: {
    ...Typography.headlineSm,
    color: '#93000A',
    fontWeight: '700',
    flex: 1,
  },
  pendingBadge: {
    backgroundColor: '#975F00',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pendingBadgeText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontSize: 10,
    fontWeight: '700',
  },
  statusBannerDesc: {
    ...Typography.bodySm,
    color: '#93000A',
    lineHeight: 18,
  },
  // ── Expense Hero Card ──
  expenseHeroCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  groupPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED + '50',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: Spacing.xs,
  },
  groupPillText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  totalPaidLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  totalPaidAmount: {
    ...Typography.displayLg,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  payerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  payerAvatar: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payerName: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  dotSeparator: {
    color: Colors.OUTLINE,
  },
  payerRole: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  dateText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  // ── Category Card ──
  categoryCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  categoryIconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardSectionLabel: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    letterSpacing: 0.5,
  },
  categoryTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  essentialPill: {
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  essentialPillText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontWeight: '700',
    fontSize: 11,
  },
  // ── Notes Card ──
  notesCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  notesText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    lineHeight: 20,
    marginTop: 2,
  },
  // ── Split Card ──
  splitCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  splitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  splitTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  splitSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  splitMemberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  splitMemberActive: {
    backgroundColor: '#FFDDB8' + '25',
    padding: Spacing.xs,
    borderRadius: Radius.md,
  },
  splitMemberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  memberInitialsCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberInitials: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  memberName: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  payerBadge: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  payerBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  yourShareBadge: {
    backgroundColor: '#764900',
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  yourShareBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  memberSubGreen: {
    ...Typography.bodySm,
    color: Colors.SECONDARY,
    fontSize: 11,
    fontWeight: '600',
  },
  memberSubAwaiting: {
    ...Typography.bodySm,
    color: '#975F00',
    fontSize: 11,
  },
  memberSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  splitMemberRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  memberAmount: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  paidCheckText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 11,
    fontWeight: '600',
  },
  needsReviewText: {
    ...Typography.labelSm,
    color: '#975F00',
    fontSize: 11,
    fontWeight: '600',
  },
  approvedCheckText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 11,
    fontWeight: '600',
  },
  pendingText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.SURFACE_LOW,
  },
  // ── Receipt Proof ──
  receiptProofCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  receiptProofHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  verifiedPhotoPill: {
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  verifiedPhotoText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 11,
    fontWeight: '700',
  },
  receiptProofBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  receiptThumbSmall: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptFileName: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  receiptMeta: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  uploadSource: {
    ...Typography.bodySm,
    color: Colors.PRIMARY,
    fontSize: 10,
    fontWeight: '500',
  },
  viewProofBtn: {
    backgroundColor: Colors.PRIMARY_FIXED + '70',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  viewProofBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  // ── Audit Card ──
  auditCard: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  auditHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: 4,
  },
  auditTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  auditRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  auditKey: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  auditVal: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    fontSize: 12,
    fontWeight: '500',
  },
  hashPill: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  hashText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Bottom Action Bar ──
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.SURFACE_LOWEST,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  rejectBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: '#FFDAD6',
    backgroundColor: '#FFDAD6' + '40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnActive: {
    backgroundColor: Colors.ERROR,
    borderColor: Colors.ERROR,
  },
  rejectBtnText: {
    ...Typography.labelMd,
    color: Colors.ERROR,
    fontWeight: '700',
  },
  approveBtn: {
    flex: 2,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveBtnActive: {
    backgroundColor: Colors.SECONDARY,
  },
  approveBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  // ── Modal ──
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  receiptModalCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  receiptMockView: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  mockReceiptTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  mockReceiptTotal: {
    ...Typography.headlineMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  mockReceiptDate: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  mockReceiptHash: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.OUTLINE,
    marginTop: Spacing.sm,
  },
  // ── Toast ──
  toast: {
    position: 'absolute',
    bottom: 90,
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
