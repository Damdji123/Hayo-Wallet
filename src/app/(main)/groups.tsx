import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function GroupsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();

  const [activeSegment, setActiveSegment] = useState<'groups' | 'invitations'>('groups');
  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const handleJoinByCode = () => {
    if (!inviteCode.trim()) {
      showToast(t.groups.toastInvalidInvite);
      return;
    }

    // Rate limiter on join code attempts
    const rateCheck = RateLimiter.check('join_group_code');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }

    RateLimiter.record('join_group_code', true);
    setInviteModalVisible(false);
    setInviteCode('');
    showToast(t.groups.toastJoined);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>{t.completeProfile.brand}</Text>
        </View>

        <View style={styles.headerRight}>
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
              accessibilityLabel="Passer au français"
            >
              <Text style={[styles.langTabText, lang === 'fr' && styles.langTabTextActive]}>FR</Text>
            </Pressable>
          </View>

          {/* Notifications */}
          <Pressable
            style={styles.iconBtn}
            onPress={() => router.push('/(main)/notifications' as any)}
            accessibilityLabel="Notifications"
            accessibilityRole="button"
          >
            <Image
              source={require('@/assets/images/notification.jpg')}
              style={{ width: 20, height: 20, borderRadius: Radius.full }}
              resizeMode="contain"
            />
            <View style={styles.notificationDot} />
          </Pressable>

          {/* Avatar */}
          <Pressable
            style={styles.avatarBtn}
            onPress={() => router.push('/(main)/profile' as any)}
            accessibilityLabel="Profile settings"
          >
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
            ) : (
              <Image
                source={require('@/assets/images/profile.jpeg')}
                style={styles.avatarImg}
                resizeMode="cover"
              />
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
        {/* ── Segmented Control Tabs (My Groups vs Invitations) ── */}
        <View style={styles.segmentedControl}>
          <Pressable
            style={[styles.segmentTab, activeSegment === 'groups' && styles.segmentTabActive]}
            onPress={() => setActiveSegment('groups')}
          >
            <Text style={[styles.segmentLabel, activeSegment === 'groups' && styles.segmentLabelActive]}>
              {t.groups.tabMyGroups}
            </Text>
            <View style={styles.countBadgePrimary}>
              <Text style={styles.countBadgeTextPrimary}>3</Text>
            </View>
          </Pressable>

          <Pressable
            style={[styles.segmentTab, activeSegment === 'invitations' && styles.segmentTabActive]}
            onPress={() => setActiveSegment('invitations')}
          >
            <Text style={[styles.segmentLabel, activeSegment === 'invitations' && styles.segmentLabelActive]}>
              {t.groups.tabInvitations}
            </Text>
            <View style={styles.countBadgeError}>
              <Text style={styles.countBadgeTextError}>1</Text>
            </View>
          </Pressable>
        </View>

        {/* ── Invite Code Prompt Banner ── */}
        <Pressable
          style={[styles.invitePromptCard, Shadows.sm]}
          onPress={() => setInviteModalVisible(true)}
          accessibilityLabel={t.groups.inviteCodeTitle}
        >
          <View style={styles.invitePromptLeft}>
            <View style={styles.inviteKeyIconWrap}>
              <Image
                source={require('@/assets/images/key.jpeg')}
                style={{ width: 20, height: 20, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
            </View>
            <View style={styles.invitePromptTextCol}>
              <Text style={styles.invitePromptTitle}>{t.groups.inviteCodeTitle}</Text>
              <Text style={styles.invitePromptSub}>{t.groups.inviteCodeSub}</Text>
            </View>
          </View>
        </Pressable>

        {/* ── Groups Listing ── */}
        <View style={styles.groupsList}>
          {/* Group 1: Family */}
          <View style={[styles.groupCard, Shadows.sm]}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.cardIconBox, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                  <Image
                    source={require('@/assets/images/house.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <View style={styles.titleWithBadge}>
                    <Text style={styles.groupName}>{t.groups.family}</Text>
                    <View style={styles.ownerBadge}>
                      <Text style={styles.ownerBadgeText}>{t.groups.owner}</Text>
                    </View>
                  </View>
                  <Text style={styles.memberCount}>4 {t.groups.membersActive}</Text>
                </View>
              </View>
              <Pressable style={styles.moreBtn}>
                <Text style={{ fontSize: 18, color: Colors.ON_SURFACE_VARIANT }}>⋮</Text>
              </Pressable>
            </View>

            {/* Financial Metrics & Budget Meter */}
            <View style={styles.metricsBox}>
              <View style={styles.metricsHeader}>
                <Text style={styles.metricsLabel}>{t.groups.monthlyPoolSpent}</Text>
                <View style={styles.metricsAmountRow}>
                  <Text style={styles.spentAmount}>UGX 750,000</Text>
                  <Text style={styles.budgetTotal}>/ 1.2M</Text>
                </View>
              </View>

              {/* Progress Bar */}
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, { width: '62%' }]} />
              </View>

              <View style={styles.budgetFooter}>
                <Text style={styles.budgetMeta}>62% {t.groups.ofTargetBudget}</Text>
                <Text style={styles.budgetLeft}>UGX 450,000 {t.groups.left}</Text>
              </View>
            </View>

            {/* Avatars & Pending Approvals */}
            <View style={styles.cardFooterRow}>
              <View style={styles.avatarStack}>
                <View style={[styles.stackAvatar, { backgroundColor: '#FFDDB8', zIndex: 3 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackAvatar, { backgroundColor: '#D3E4FE', left: 22, zIndex: 2 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackAvatar, { backgroundColor: '#C7C4D9', left: 44, zIndex: 1 }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700' }}>+2</Text>
                </View>
              </View>

              <View style={styles.pendingBadge}>
                <View style={styles.pendingDot} />
                <Text style={styles.pendingBadgeText}>3 {t.groups.pendingApprovals}</Text>
              </View>
            </View>
          </View>

          {/* Group 2: Vacation Trip */}
          <View style={[styles.groupCard, Shadows.sm]}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.cardIconBox, { backgroundColor: '#7CF994' }]}>
                  <Image
                    source={require('@/assets/images/trip.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <View style={styles.titleWithBadge}>
                    <Text style={styles.groupName}>{t.groups.vacationTrip}</Text>
                    <View style={styles.memberBadge}>
                      <Text style={styles.memberBadgeText}>{t.groups.member}</Text>
                    </View>
                  </View>
                  <Text style={styles.memberCount}>6 {t.groups.membersActive} • Mombasa 2025</Text>
                </View>
              </View>
              <Pressable style={styles.moreBtn}>
                <Text style={{ fontSize: 18, color: Colors.ON_SURFACE_VARIANT }}>⋮</Text>
              </Pressable>
            </View>

            <View style={styles.tripMetricsBox}>
              <View>
                <Text style={styles.metricsLabel}>{t.groups.poolTotal}</Text>
                <Text style={styles.spentAmount}>UGX 230,000</Text>
              </View>

              <View style={styles.settlementBadge}>
                <Text style={styles.settlementText}>{t.groups.settlementIn}</Text>
              </View>
            </View>

            <View style={styles.cardFooterRow}>
              <View style={styles.avatarStack}>
                <View style={[styles.stackAvatar, { backgroundColor: '#EFF4FF', zIndex: 2 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackAvatar, { backgroundColor: '#C7C4D9', left: 22, zIndex: 1 }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700' }}>+4</Text>
                </View>
              </View>

              <Pressable
                style={styles.viewLedgerBtn}
                onPress={() => router.push('/(main)/group-details' as any)}
              >
                <Text style={styles.viewLedgerText}>{t.groups.viewLedger}</Text>
              </Pressable>
            </View>
          </View>

          {/* Group 3: Friends Circle */}
          <View style={[styles.groupCard, Shadows.sm]}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.cardHeaderLeft}>
                <View style={[styles.cardIconBox, { backgroundColor: '#FFDDB8' }]}>
                  <Image
                    source={require('@/assets/images/friends circle.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <View style={styles.titleWithBadge}>
                    <Text style={styles.groupName}>{t.groups.friendsCircle}</Text>
                    <View style={styles.adminBadge}>
                      <Text style={styles.adminBadgeText}>{t.groups.admin}</Text>
                    </View>
                  </View>
                  <Text style={styles.memberCount}>8 {t.groups.membersActive} • Weekend hangouts</Text>
                </View>
              </View>
              <Pressable style={styles.moreBtn}>
                <Text style={{ fontSize: 18, color: Colors.ON_SURFACE_VARIANT }}>⋮</Text>
              </Pressable>
            </View>

            <View style={styles.tripMetricsBox}>
              <View>
                <Text style={styles.metricsLabel}>{t.groups.totalManaged}</Text>
                <Text style={styles.spentAmount}>UGX 120,000</Text>
              </View>

              <View style={styles.settledBadge}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.SECONDARY }} />
                <Text style={styles.settledText}>{t.groups.allSettledUp}</Text>
              </View>
            </View>

            <View style={styles.cardFooterRow}>
              <View style={styles.avatarStack}>
                <View style={[styles.stackAvatar, { backgroundColor: '#E5EEFF', zIndex: 2 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 28, height: 28, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackAvatar, { backgroundColor: '#C7C4D9', left: 22, zIndex: 1 }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700' }}>+5</Text>
                </View>
              </View>

              <Pressable
                style={styles.viewLedgerBtn}
                onPress={() => router.push('/(main)/group-details' as any)}
              >
                <Text style={styles.viewLedgerText}>{t.groups.manage}</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* ── Primary Action CTA Button ── */}
        <Pressable
          style={[styles.createGroupBtn, Shadows.md]}
          onPress={() => router.push('/(main)/create-group' as any)}
          accessibilityLabel={t.groups.createGroupBtn}
        >
          <Image
            source={require('@/assets/images/group.jpeg')}
            style={{ width: 22, height: 22, borderRadius: Radius.xs }}
            resizeMode="contain"
          />
          <Text style={styles.createGroupBtnText}>{t.groups.createGroupBtn}</Text>
        </Pressable>
      </ScrollView>

      {/* ── Invite Code Modal ── */}
      <Modal
        visible={inviteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setInviteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.groups.inviteModalTitle}</Text>
            <Text style={styles.modalSub}>{t.groups.inviteCodeSub}</Text>

            <TextInput
              style={styles.modalInput}
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder={t.groups.inviteModalPlaceholder}
              placeholderTextColor={Colors.OUTLINE}
              autoCapitalize="characters"
            />

            <View style={styles.modalActions}>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => setInviteModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>{t.groups.cancelBtn}</Text>
              </Pressable>

              <Pressable
                style={styles.joinBtn}
                onPress={handleJoinByCode}
              >
                <Text style={styles.joinBtnText}>{t.groups.joinBtn}</Text>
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
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerLogo: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
  },
  brandTitle: {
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
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.ERROR,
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
  // ── Scroll Content ──
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  // ── Segmented Control ──
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: 4,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  segmentTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  segmentLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  segmentLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  countBadgePrimary: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeTextPrimary: {
    ...Typography.labelSm,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.PRIMARY_DARK,
  },
  countBadgeError: {
    backgroundColor: '#FFDAD6',
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeTextError: {
    ...Typography.labelSm,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  // ── Invite Prompt Banner ──
  invitePromptCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  invitePromptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  inviteKeyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.lg,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invitePromptTextCol: {
    flex: 1,
  },
  invitePromptTitle: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  invitePromptSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  // ── Groups List ──
  groupsList: {
    gap: Spacing.md,
  },
  groupCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  cardIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  groupName: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
  },
  ownerBadge: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ownerBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  memberBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  memberBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  adminBadge: {
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  adminBadgeText: {
    ...Typography.labelSm,
    fontSize: 10,
    color: Colors.ON_SECONDARY_CONTAINER,
    fontWeight: '700',
  },
  memberCount: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  moreBtn: {
    padding: 4,
  },
  metricsBox: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs + 2,
  },
  metricsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  metricsLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  metricsAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  spentAmount: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  budgetTotal: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.full,
    overflow: 'hidden',
    marginVertical: 4,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.full,
  },
  budgetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  budgetMeta: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  budgetLeft: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontWeight: '700',
    fontSize: 11,
  },
  tripMetricsBox: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settlementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFDDB8',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  settlementText: {
    ...Typography.labelSm,
    fontSize: 11,
    color: '#653E00',
    fontWeight: '600',
  },
  settledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  settledText: {
    ...Typography.labelSm,
    fontSize: 11,
    color: Colors.SECONDARY,
    fontWeight: '600',
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarStack: {
    position: 'relative',
    height: 28,
    width: 76,
  },
  stackAvatar: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.SURFACE_LOWEST,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFDAD6',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pendingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.ERROR,
  },
  pendingBadgeText: {
    ...Typography.labelSm,
    fontSize: 11,
    color: Colors.ERROR,
    fontWeight: '700',
  },
  viewLedgerBtn: {
    paddingVertical: 2,
  },
  viewLedgerText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Create Group CTA ──
  createGroupBtn: {
    height: 52,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  createGroupBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  // ── Modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalTitle: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
  },
  modalSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  modalInput: {
    height: 48,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1.5,
    borderColor: Colors.PRIMARY,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  joinBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  // ── Toast ──
  toast: {
    position: 'absolute',
    bottom: 80,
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
  // ── Bottom Nav ──
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: Colors.SURFACE_LOWEST,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 56,
    gap: 2,
  },
  tabLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  tabLabelActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  fabWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
  },
  fabBtn: {
    position: 'absolute',
    top: -24,
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabIcon: {
    fontSize: 26,
    color: Colors.ON_PRIMARY,
    fontWeight: '300',
    marginTop: -2,
  },
});
