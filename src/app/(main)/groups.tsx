import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import {
  dashboardApi,
  GroupSummaryItem,
  invitationsApi,
  NotificationRecord,
  notificationsApi,
} from '@/services/backend';
import { formatRelativeDate, getGroupImage } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function GroupsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { formatMinorUnits } = useCurrency();

  const [activeSegment, setActiveSegment] = useState<'groups' | 'invitations'>('groups');
  const [groups, setGroups] = useState<GroupSummaryItem[]>([]);
  const [invitations, setInvitations] = useState<NotificationRecord[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [inviteModalVisible, setInviteModalVisible] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadGroupsData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [dash, notifRes] = await Promise.all([
        dashboardApi.getDashboard(),
        notificationsApi
          .list({ category: 'settlements', limit: 20 })
          .catch(() => ({ data: [], unreadCount: 0 })),
      ]);

      setGroups(dash.groupsSummary || []);
      setUnreadNotificationsCount(dash.unreadNotificationsCount ?? 0);

      const inviteAlerts = (notifRes.data || []).filter(
        (n) =>
          n.type === 'GROUP_INVITATION' &&
          n.status === 'UNREAD' &&
          typeof n.data?.token === 'string',
      );
      setInvitations(inviteAlerts);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to load groups.';
      showToast(msg);
    } finally {
      setLoading(false);
      if (isRefresh) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadGroupsData(false);
    }, [loadGroupsData]),
  );

  const handleJoinByCode = async () => {
    const cleanCode = inviteCode.trim().toUpperCase();
    if (!cleanCode) {
      showToast(t.groups.toastInvalidInvite);
      return;
    }

    const rateCheck = RateLimiter.check('join_group_code');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }

    setIsJoining(true);
    try {
      await invitationsApi.accept(cleanCode);
      RateLimiter.record('join_group_code', true);
      setInviteModalVisible(false);
      setInviteCode('');
      showToast(t.groups.toastJoined);
      await loadGroupsData(false);
    } catch (err: unknown) {
      RateLimiter.record('join_group_code', false);
      const msg = err instanceof Error ? err.message : t.groups.toastInvalidInvite;
      showToast(msg);
    } finally {
      setIsJoining(false);
    }
  };

  const handleRespondInvitation = async (
    notif: NotificationRecord,
    action: 'accept' | 'decline',
  ) => {
    const token = typeof notif.data?.token === 'string' ? notif.data.token : '';
    if (!token) return;

    try {
      if (action === 'accept') {
        await invitationsApi.accept(token);
        showToast(t.groups.toastJoined);
      } else {
        await invitationsApi.decline(token);
        showToast(lang === 'fr' ? 'Invitation refusée.' : 'Invitation declined.');
      }
      await notificationsApi.markAsRead(notif.id).catch(() => {});
      await loadGroupsData(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.groups.toastInvalidInvite;
      showToast(msg);
    }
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
            {unreadNotificationsCount > 0 && <View style={styles.notificationDot} />}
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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadGroupsData(true)}
            tintColor={Colors.PRIMARY}
          />
        }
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
              <Text style={styles.countBadgeTextPrimary}>{groups.length}</Text>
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
              <Text style={styles.countBadgeTextError}>{invitations.length}</Text>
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

        {/* ── Groups / Invitations Listing ── */}
        {loading && groups.length === 0 ? (
          <View style={{ paddingVertical: Spacing.xl, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : activeSegment === 'groups' ? (
          <View style={styles.groupsList}>
            {groups.length === 0 ? (
              <View style={[styles.groupCard, Shadows.sm, { alignItems: 'center', paddingVertical: Spacing.xl }]}>
                <Image
                  source={require('@/assets/images/group.jpeg')}
                  style={{ width: 40, height: 40, borderRadius: Radius.md, marginBottom: Spacing.sm }}
                  resizeMode="contain"
                />
                <Text style={styles.groupName}>
                  {lang === 'fr' ? 'Aucun groupe pour le moment' : 'No groups yet'}
                </Text>
                <Text style={[styles.memberCount, { textAlign: 'center', marginTop: 4 }]}>
                  {lang === 'fr'
                    ? 'Créez un portefeuille partagé ou entrez un code d’invitation ci-dessus.'
                    : 'Create your first shared wallet or enter an invite code above.'}
                </Text>
              </View>
            ) : (
              groups.map((group) => {
                const isOwner = group.userRole === 'OWNER';
                const isAdmin = group.userRole === 'ADMIN';
                const hasBudget = group.monthlyBudget !== null && group.monthlyBudget > 0;
                const budgetPct = group.budgetUsedPercentage ?? 0;
                const budgetLeft = hasBudget
                  ? Math.max(0, (group.monthlyBudget || 0) - group.totalSpent)
                  : 0;

                return (
                  <Pressable
                    key={group.id}
                    style={[styles.groupCard, Shadows.sm]}
                    onPress={() =>
                      router.push(`/(main)/group-details?groupId=${group.id}` as any)
                    }
                  >
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardHeaderLeft}>
                        <View style={[styles.cardIconBox, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                          <Image
                            source={getGroupImage(group.type)}
                            style={{ width: 28, height: 28, borderRadius: Radius.xs }}
                            resizeMode="contain"
                          />
                        </View>
                        <View>
                          <View style={styles.titleWithBadge}>
                            <Text style={styles.groupName}>{group.name}</Text>
                            <View
                              style={
                                isOwner
                                  ? styles.ownerBadge
                                  : isAdmin
                                    ? styles.adminBadge
                                    : styles.memberBadge
                              }
                            >
                              <Text
                                style={
                                  isOwner
                                    ? styles.ownerBadgeText
                                    : isAdmin
                                      ? styles.adminBadgeText
                                      : styles.memberBadgeText
                                }
                              >
                                {group.userRole}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.memberCount}>
                            {group.memberCount} {t.groups.membersActive}
                            {group.type ? ` • ${group.type}` : ''}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {hasBudget ? (
                      <View style={styles.metricsBox}>
                        <View style={styles.metricsHeader}>
                          <Text style={styles.metricsLabel}>{t.groups.monthlyPoolSpent}</Text>
                          <View style={styles.metricsAmountRow}>
                            <Text style={styles.spentAmount}>
                              {formatMinorUnits(group.totalSpent, group.baseCurrency)}
                            </Text>
                            <Text style={styles.budgetTotal}>
                              / {formatMinorUnits(group.monthlyBudget || 0, group.baseCurrency)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.progressBarBg}>
                          <View
                            style={[
                              styles.progressBarFill,
                              { width: `${Math.min(100, budgetPct)}%` },
                            ]}
                          />
                        </View>

                        <View style={styles.budgetFooter}>
                          <Text style={styles.budgetMeta}>
                            {budgetPct}% {t.groups.ofTargetBudget}
                          </Text>
                          <Text style={styles.budgetLeft}>
                            {formatMinorUnits(budgetLeft, group.baseCurrency)} {t.groups.left}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.tripMetricsBox}>
                        <View>
                          <Text style={styles.metricsLabel}>{t.groups.poolTotal}</Text>
                          <Text style={styles.spentAmount}>
                            {formatMinorUnits(group.currentBalance, group.baseCurrency)}
                          </Text>
                        </View>

                        <View style={styles.settledBadge}>
                          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.SECONDARY }} />
                          <Text style={styles.settledText}>
                            {group.totalOutstanding === 0 ? t.groups.allSettledUp : group.baseCurrency}
                          </Text>
                        </View>
                      </View>
                    )}

                    <View style={styles.cardFooterRow}>
                      {group.pendingApprovalsCount > 0 ? (
                        <View style={styles.pendingBadge}>
                          <View style={styles.pendingDot} />
                          <Text style={styles.pendingBadgeText}>
                            {group.pendingApprovalsCount} {t.groups.pendingApprovals}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.settledBadge}>
                          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.SECONDARY }} />
                          <Text style={styles.settledText}>
                            {formatMinorUnits(group.currentBalance, group.baseCurrency)}
                          </Text>
                        </View>
                      )}

                      <Pressable
                        style={styles.viewLedgerBtn}
                        onPress={() =>
                          router.push(`/(main)/group-details?groupId=${group.id}` as any)
                        }
                      >
                        <Text style={styles.viewLedgerText}>{t.groups.manage}</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        ) : (
          <View style={styles.groupsList}>
            {invitations.length === 0 ? (
              <View style={[styles.groupCard, Shadows.sm, { alignItems: 'center', paddingVertical: Spacing.xl }]}>
                <Image
                  source={require('@/assets/images/invite.jpeg')}
                  style={{ width: 36, height: 36, borderRadius: Radius.md, marginBottom: Spacing.sm }}
                  resizeMode="contain"
                />
                <Text style={styles.groupName}>
                  {lang === 'fr' ? 'Aucune invitation en attente' : 'No pending invitations'}
                </Text>
                <Text style={[styles.memberCount, { textAlign: 'center', marginTop: 4 }]}>
                  {lang === 'fr'
                    ? 'Utilisez le bouton ci-dessus pour rejoindre avec un code.'
                    : 'Tap the invite code banner above if you have a code.'}
                </Text>
              </View>
            ) : (
              invitations.map((inv) => {
                const token = typeof inv.data?.token === 'string' ? inv.data.token : '';
                return (
                  <View key={inv.id} style={[styles.groupCard, Shadows.sm]}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.cardHeaderLeft}>
                        <View style={[styles.cardIconBox, { backgroundColor: Colors.PRIMARY_FIXED }]}>
                          <Image
                            source={require('@/assets/images/invite.jpeg')}
                            style={{ width: 24, height: 24, borderRadius: Radius.xs }}
                            resizeMode="contain"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.groupName}>{inv.title}</Text>
                          <Text style={styles.memberCount}>
                            {formatRelativeDate(inv.createdAt, lang)}
                            {token ? ` • Code: ${token}` : ''}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <Text style={styles.memberCount}>{inv.message}</Text>

                    <View style={styles.modalActions}>
                      <Pressable
                        style={styles.cancelBtn}
                        onPress={() => handleRespondInvitation(inv, 'decline')}
                      >
                        <Text style={styles.cancelBtnText}>
                          {lang === 'fr' ? 'Refuser' : 'Decline'}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.joinBtn}
                        onPress={() => handleRespondInvitation(inv, 'accept')}
                      >
                        <Text style={styles.joinBtnText}>
                          {lang === 'fr' ? 'Accepter' : 'Accept'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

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
                disabled={isJoining}
              >
                <Text style={styles.cancelBtnText}>{t.groups.cancelBtn}</Text>
              </Pressable>

              <Pressable
                style={[styles.joinBtn, isJoining && { opacity: 0.7 }]}
                onPress={handleJoinByCode}
                disabled={isJoining}
              >
                <Text style={styles.joinBtnText}>
                  {isJoining ? t.common.loading : t.groups.joinBtn}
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
