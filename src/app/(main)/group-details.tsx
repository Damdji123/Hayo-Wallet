import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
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

interface MemberItem {
  id: string;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
  avatarInitials: string;
  joinedDate: string;
}

const INITIAL_MEMBERS: MemberItem[] = [
  {
    id: 'm1',
    name: 'Sarah Nakato',
    email: 'sarah.nakato@example.com',
    role: 'OWNER',
    avatarInitials: 'SN',
    joinedDate: 'Oct 15, 2026',
  },
  {
    id: 'm2',
    name: 'Ahmed Mukasa',
    email: 'ahmed.m@example.com',
    role: 'ADMIN',
    avatarInitials: 'AM',
    joinedDate: 'Oct 18, 2026',
  },
  {
    id: 'm3',
    name: 'Jane Doe',
    email: 'jane.doe@example.com',
    role: 'MEMBER',
    avatarInitials: 'JD',
    joinedDate: 'Oct 22, 2026',
  },
  {
    id: 'm4',
    name: 'Mike Okello',
    email: 'mike.okello@example.com',
    role: 'VIEWER',
    avatarInitials: 'MO',
    joinedDate: 'Nov 02, 2026',
  },
];

export default function GroupDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [activeTab, setActiveTab] = useState<'members' | 'settings' | 'invitations'>('members');
  const [members, setMembers] = useState<MemberItem[]>(INITIAL_MEMBERS);
  const [targetBudget, setTargetBudget] = useState(1200000);
  const [spentAmount] = useState(744000); // 62%
  const [inviteCode] = useState('SHW-4921');

  // Modal State
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState<MemberItem | null>(null);
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [editBudgetInput, setEditBudgetInput] = useState('1200000');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const remainingBuffer = Math.max(0, targetBudget - spentAmount);
  const spentPercent = Math.min(100, Math.round((spentAmount / targetBudget) * 100));

  const handleShareInvite = async () => {
    try {
      const shareMsg = `Join our shared wallet "Kampala Apartment" on SharedWallet with code: ${inviteCode}`;
      await Share.share({ message: shareMsg, title: 'SharedWallet Invitation' });
      showToast(t.createGroupScreen.toastInviteShared);
    } catch {
      showToast(t.createGroupScreen.toastInviteShared);
    }
  };

  const handleCopyCode = () => {
    showToast(`${t.groupDetailsScreen.copyCode}: ${inviteCode}`);
  };

  const handleOpenRoleModal = (member: MemberItem) => {
    if (member.role === 'OWNER') return; // Cannot edit owner role
    setSelectedMember(member);
    setRoleModalVisible(true);
  };

  const handleUpdateRole = (newRole: 'ADMIN' | 'MEMBER' | 'VIEWER') => {
    if (!selectedMember) return;
    const rateCheck = RateLimiter.check('update_member_role');
    if (!rateCheck.allowed) {
      showToast(t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('update_member_role', true);
    setMembers((prev) =>
      prev.map((m) => (m.id === selectedMember.id ? { ...m, role: newRole } : m))
    );
    setRoleModalVisible(false);
    showToast(t.groupDetailsScreen.toastRoleUpdated);
  };

  const handleRemoveMember = (member: MemberItem) => {
    if (member.role === 'OWNER') return;
    const rateCheck = RateLimiter.check('remove_group_member');
    if (!rateCheck.allowed) {
      showToast(t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('remove_group_member', true);
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    showToast(t.groupDetailsScreen.toastMemberRemoved);
  };

  const handleSaveBudget = () => {
    const num = parseFloat(editBudgetInput.replace(/[^0-9.]/g, '')) || 0;
    if (num <= 0) return;
    const rateCheck = RateLimiter.check('update_group_budget');
    if (!rateCheck.allowed) {
      showToast(t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }
    RateLimiter.record('update_group_budget', true);
    setTargetBudget(num);
    setBudgetModalVisible(false);
    showToast(t.groupDetailsScreen.toastBudgetUpdated);
  };

  const getRoleBadge = (role: MemberItem['role']) => {
    switch (role) {
      case 'OWNER':
        return { label: t.groupDetailsScreen.roleOwner, bg: '#EDE7F6', text: '#5E35B1' };
      case 'ADMIN':
        return { label: t.groupDetailsScreen.roleAdmin, bg: '#E3F2FD', text: '#1565C0' };
      case 'MEMBER':
        return { label: t.groupDetailsScreen.roleMember, bg: '#E8F5E9', text: '#2E7D32' };
      case 'VIEWER':
        return { label: t.groupDetailsScreen.roleViewer, bg: '#FFF3E0', text: '#E65100' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.groupDetailsScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerTitle}>{t.groupDetailsScreen.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={require('@/assets/images/house.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={styles.headerSub}>Kampala Apartment</Text>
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
        {/* ── Group Banner & Financial Buffer Meter ── */}
        <View style={[styles.heroCard, Shadows.sm]}>
          <View style={styles.heroHeaderRow}>
            <View style={styles.badgeWrap}>
              <Text style={styles.badgeText}>{t.groupDetailsScreen.badge}</Text>
            </View>
            <Text style={styles.createdDateText}>
              {t.groupDetailsScreen.createdOn.replace('{date}', 'Oct 2026')}
            </Text>
          </View>

          <Text style={styles.groupHeroName}>Kampala Apartment</Text>
          <Text style={styles.groupHeroCategory}>
            {t.createGroupScreen.catRoommates} • 4 {t.groupDetailsScreen.tabMembers}
          </Text>

          <View style={styles.budgetGaugeBox}>
            <View style={styles.gaugeHeader}>
              <Text style={styles.gaugeLabel}>{t.groupDetailsScreen.monthlyBudget}</Text>
              <Text style={styles.gaugeAmount}>{formatAmount(targetBudget)}</Text>
            </View>

            <View style={styles.gaugeProgressBg}>
              <View style={[styles.gaugeProgressFill, { width: `${spentPercent}%` }]} />
            </View>

            <View style={styles.gaugeFooter}>
              <Text style={styles.gaugeMeta}>
                {t.groupDetailsScreen.poolSpent}: {formatAmount(spentAmount)} ({spentPercent}%)
              </Text>
              <Text style={styles.gaugeBuffer}>
                {t.groupDetailsScreen.poolRemaining}: {formatAmount(remainingBuffer)}
              </Text>
            </View>
          </View>

          {/* Quick Shortcuts to Financial Sub-Flows */}
          <View style={styles.quickShortcutsRow}>
            <Pressable
              style={styles.shortcutBtn}
              onPress={() => router.push('/(main)/contributions' as any)}
            >
              <Image
                source={require('@/assets/images/salaire.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
              <Text style={styles.shortcutText}>{t.contributionsScreen.title}</Text>
            </Pressable>

            <Pressable
              style={styles.shortcutBtn}
              onPress={() => router.push('/(main)/add-expense' as any)}
            >
              <Image
                source={require('@/assets/images/cart.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
              <Text style={styles.shortcutText}>{t.addExpense.title}</Text>
            </Pressable>

            <Pressable
              style={styles.shortcutBtn}
              onPress={() => router.push('/(main)/balances' as any)}
            >
              <Image
                source={require('@/assets/images/Reglement.jpeg')}
                style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                resizeMode="contain"
              />
              <Text style={styles.shortcutText}>{t.balances.title}</Text>
            </Pressable>
          </View>
        </View>

        {/* ── Segment Tabs: Members vs Settings vs Invitations ── */}
        <View style={styles.segmentTabs}>
          <Pressable
            style={[styles.tabBtn, activeTab === 'members' && styles.tabBtnActive]}
            onPress={() => setActiveTab('members')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'members' && styles.tabBtnTextActive]}>
              {t.groupDetailsScreen.tabMembers} ({members.length})
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabBtn, activeTab === 'invitations' && styles.tabBtnActive]}
            onPress={() => setActiveTab('invitations')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'invitations' && styles.tabBtnTextActive]}>
              {t.groupDetailsScreen.tabInvitations}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabBtn, activeTab === 'settings' && styles.tabBtnActive]}
            onPress={() => setActiveTab('settings')}
          >
            <Text style={[styles.tabBtnText, activeTab === 'settings' && styles.tabBtnTextActive]}>
              {t.groupDetailsScreen.tabSettings}
            </Text>
          </Pressable>
        </View>

        {/* ── TAB 1: MEMBERS ROSTER (Section 4 & 5) ── */}
        {activeTab === 'members' && (
          <View style={styles.tabContent}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>{t.groupDetailsScreen.memberRoster}</Text>
              <Pressable
                style={styles.addMemberBtn}
                onPress={() => setActiveTab('invitations')}
              >
                <Text style={styles.addMemberBtnText}>+ {t.groupDetailsScreen.addMemberBtn}</Text>
              </Pressable>
            </View>

            <View style={styles.membersList}>
              {members.map((member) => {
                const badge = getRoleBadge(member.role);
                return (
                  <View key={member.id} style={[styles.memberCard, Shadows.sm]}>
                    <View style={styles.memberAvatar}>
                      <Text style={styles.avatarInitials}>{member.avatarInitials}</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={styles.memberNameRow}>
                        <Text style={styles.memberName}>{member.name}</Text>
                        <View style={[styles.roleBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.roleBadgeText, { color: badge.text }]}>
                            {badge.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.memberEmail}>{member.email}</Text>
                      <Text style={styles.memberJoined}>Joined {member.joinedDate}</Text>
                    </View>

                    {member.role !== 'OWNER' && (
                      <View style={styles.memberActions}>
                        <Pressable
                          style={styles.actionChip}
                          onPress={() => handleOpenRoleModal(member)}
                        >
                          <Image
                            source={require('@/assets/images/group.jpeg')}
                            style={{ width: 14, height: 14, borderRadius: 7 }}
                            resizeMode="cover"
                          />
                        </Pressable>
                        <Pressable
                          style={[styles.actionChip, { backgroundColor: '#FFEBEE' }]}
                          onPress={() => handleRemoveMember(member)}
                        >
                          <Text style={[styles.actionChipText, { color: '#C62828', fontWeight: '700' }]}>-</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ── TAB 2: INVITATIONS (Section 5) ── */}
        {activeTab === 'invitations' && (
          <View style={styles.tabContent}>
            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.groupDetailsScreen.inviteCodeTitle}</Text>
              <Text style={styles.cardSub}>{t.groupDetailsScreen.inviteCodeSub}</Text>

              <View style={styles.codeBanner}>
                <Text style={styles.codeText}>{inviteCode}</Text>
                <View style={styles.codeBtnsRow}>
                  <Pressable style={styles.codeBtn} onPress={handleCopyCode}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Image
                        source={require('@/assets/images/key.jpeg')}
                        style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                        resizeMode="cover"
                      />
                      <Text style={styles.codeBtnText}>{t.groupDetailsScreen.copyCode}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    style={[styles.codeBtn, { backgroundColor: Colors.PRIMARY }]}
                    onPress={handleShareInvite}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Image
                        source={require('@/assets/images/invite.jpeg')}
                        style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                        resizeMode="contain"
                      />
                      <Text style={[styles.codeBtnText, { color: Colors.ON_PRIMARY }]}>
                        {t.groupDetailsScreen.shareLink}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              </View>

              <View style={styles.qrRepresentation}>
                <Image
                  source={require('@/assets/images/key.jpeg')}
                  style={{ width: 32, height: 32, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.qrTitle}>{t.createGroupScreen.qrScanTitle}</Text>
                  <Text style={styles.qrSub}>
                    Deep Link: sharedwallet://join?code={inviteCode}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.groupDetailsScreen.activeInvites}</Text>
              <View style={styles.inviteItem}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inviteEmail}>david.k@example.com</Text>
                  <Text style={styles.inviteExp}>
                    {t.groupDetailsScreen.expiresIn.replace('{days}', '5')}
                  </Text>
                </View>
                <Pressable
                  style={styles.revokeBtn}
                  onPress={() => showToast(t.groupDetailsScreen.toastInviteRevoked)}
                >
                  <Text style={styles.revokeBtnText}>{t.groupDetailsScreen.revokeInvite}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        {/* ── TAB 3: SETTINGS & CONTROLS (Section 17 & 20) ── */}
        {activeTab === 'settings' && (
          <View style={styles.tabContent}>
            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.groupDetailsScreen.monthlyBudget}</Text>
              <Text style={styles.cardSub}>
                Currently set at {formatAmount(targetBudget)} per month.
              </Text>
              <Pressable
                style={styles.actionBtnOutline}
                onPress={() => setBudgetModalVisible(true)}
              >
                <Text style={styles.actionBtnOutlineText}>
                  {t.groupDetailsScreen.editBudgetBtn}
                </Text>
              </Pressable>
            </View>

            <View style={[styles.card, Shadows.sm]}>
              <Text style={styles.cardTitle}>{t.groupDetailsScreen.leaveGroup}</Text>
              <Text style={styles.cardSub}>
                Settle all pending dues before departing from this group wallet.
              </Text>
              <Pressable
                style={[styles.actionBtnOutline, { borderColor: '#E53935' }]}
                onPress={() => showToast(lang === 'fr' ? 'Règlement requis avant de quitter' : 'Settle balance before departure')}
              >
                <Text style={[styles.actionBtnOutlineText, { color: '#E53935' }]}>
                  {t.groupDetailsScreen.leaveGroup}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Role Changer Modal ── */}
      <Modal visible={roleModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.groupDetailsScreen.changeRole}</Text>
            <Text style={styles.modalSub}>{selectedMember?.name}</Text>

            <View style={styles.roleChoicesRow}>
              {(['ADMIN', 'MEMBER', 'VIEWER'] as const).map((r) => (
                <Pressable
                  key={r}
                  style={styles.roleChoiceBtn}
                  onPress={() => handleUpdateRole(r)}
                >
                  <Text style={styles.roleChoiceText}>{r}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable style={styles.modalCloseBtn} onPress={() => setRoleModalVisible(false)}>
              <Text style={styles.modalCloseText}>{t.contributionsScreen.cancelBtn}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── Budget Edit Modal ── */}
      <Modal visible={budgetModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.groupDetailsScreen.editBudgetBtn}</Text>
            <Text style={styles.modalSub}>{currency.code} ({currency.symbol})</Text>

            <TextInput
              style={styles.modalInput}
              value={editBudgetInput}
              onChangeText={setEditBudgetInput}
              keyboardType="numeric"
            />

            <View style={styles.modalBtnsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setBudgetModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable style={styles.modalSaveBtn} onPress={handleSaveBudget}>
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
  heroCard: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeWrap: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  badgeText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
    fontSize: 10,
  },
  createdDateText: {
    ...Typography.labelSm,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
  },
  groupHeroName: {
    ...Typography.headlineLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
    marginTop: 4,
  },
  groupHeroCategory: {
    ...Typography.bodySm,
    color: 'rgba(255,255,255,0.85)',
  },
  budgetGaugeBox: {
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderRadius: Radius.md,
    padding: Spacing.sm,
    marginTop: Spacing.xs,
    gap: 4,
  },
  gaugeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gaugeLabel: {
    ...Typography.labelSm,
    color: 'rgba(255,255,255,0.85)',
  },
  gaugeAmount: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
  },
  gaugeProgressBg: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  gaugeProgressFill: {
    height: '100%',
    backgroundColor: '#69F0AE',
    borderRadius: 4,
  },
  gaugeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gaugeMeta: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
  },
  gaugeBuffer: {
    fontSize: 10,
    color: '#69F0AE',
    fontWeight: '700',
  },
  quickShortcutsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  shortcutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  shortcutIcon: {
    fontSize: 14,
  },
  shortcutText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
    fontSize: 10,
  },
  segmentTabs: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radius.md,
  },
  tabBtnActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  tabBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  tabBtnTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '800',
  },
  tabContent: {
    gap: Spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  addMemberBtn: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  addMemberBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  membersList: {
    gap: Spacing.xs,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  memberAvatar: {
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
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  memberName: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  roleBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  memberEmail: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  memberJoined: {
    fontSize: 10,
    color: Colors.OUTLINE,
  },
  memberActions: {
    flexDirection: 'row',
    gap: 6,
  },
  actionChip: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionChipText: {
    fontSize: 13,
  },
  card: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  cardTitle: {
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  cardSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  codeBanner: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginTop: Spacing.xs,
    gap: Spacing.sm,
  },
  codeText: {
    ...Typography.headlineLg,
    fontWeight: '800',
    color: Colors.PRIMARY,
    letterSpacing: 2,
    textAlign: 'center',
  },
  codeBtnsRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  codeBtn: {
    flex: 1,
    backgroundColor: Colors.SURFACE_HIGH,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  codeBtnText: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  qrRepresentation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOW,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    marginTop: Spacing.xs,
  },
  qrTitle: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  qrSub: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  inviteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
  },
  inviteEmail: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  inviteExp: {
    fontSize: 10,
    color: Colors.ON_SURFACE_VARIANT,
  },
  revokeBtn: {
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  revokeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C62828',
  },
  actionBtnOutline: {
    borderWidth: 1.5,
    borderColor: Colors.PRIMARY,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  actionBtnOutlineText: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.PRIMARY,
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
    gap: Spacing.sm,
  },
  modalTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
  },
  modalSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  roleChoicesRow: {
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  roleChoiceBtn: {
    backgroundColor: Colors.SURFACE_LOW,
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  roleChoiceText: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  modalCloseBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  modalCloseText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  modalInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.headlineSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  modalBtnsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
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
