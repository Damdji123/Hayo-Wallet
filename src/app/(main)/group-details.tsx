import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError } from '@/services/api';
import {
  ApprovalPolicy,
  CategoryRecord,
  GroupDetailsResponse,
  GroupInvitationRecord,
  GroupMemberRecord,
  GroupRole,
  categoriesApi,
  groupsApi,
  invitationsApi,
  membersApi,
  usersApi,
} from '@/services/backend';
import { formatRelativeDate, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function GroupDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;

  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatMinorUnits, fromMinorUnits, toMinorUnits, openCurrencySelector } =
    useCurrency();

  const [activeTab, setActiveTab] = useState<'members' | 'settings' | 'invitations'>('members');
  const [resolvedGroupId, setResolvedGroupId] = useState<string | null>(paramGroupId || null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [groupCategories, setGroupCategories] = useState<CategoryRecord[]>([]);
  const [invitations, setInvitations] = useState<GroupInvitationRecord[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Modal State
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState<GroupMemberRecord | null>(null);
  const [budgetModalVisible, setBudgetModalVisible] = useState(false);
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDescription, setEditGroupDescription] = useState('');
  const [editBudgetInput, setEditBudgetInput] = useState('');
  const [editContribTargetInput, setEditContribTargetInput] = useState('');
  const [editApprovalPolicy, setEditApprovalPolicy] = useState<ApprovalPolicy>('OPEN');
  const [editApprovalThresholdInput, setEditApprovalThresholdInput] = useState('');

  // Toast State
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadGroupDetails = useCallback(async () => {
    try {
      setErrorMsg(null);
      let targetId = paramGroupId || null;

      if (!targetId) {
        const list = await groupsApi.list();
        targetId = list[0]?.id || null;
      }

      if (!targetId) {
        setResolvedGroupId(null);
        setGroupDetails(null);
        setInvitations([]);
        return;
      }

      setResolvedGroupId(targetId);

      const [details, me, catList] = await Promise.all([
        groupsApi.getDetails(targetId),
        usersApi.getMe().catch(() => null),
        categoriesApi
          .list({ groupId: targetId, type: 'EXPENSE' })
          .catch(() => [] as CategoryRecord[]),
      ]);

      setGroupDetails(details);
      setGroupCategories(catList);
      if (me?.id) {
        setCurrentUserId(me.id);
      }

      const groupCur = details.financials?.currency || details.baseCurrency || currency.code;
      const budgetMajor = details.financials?.monthlyBudget
        ? fromMinorUnits(details.financials.monthlyBudget, groupCur)
        : 0;
      const contribMajor = details.monthlyContributionTarget
        ? fromMinorUnits(details.monthlyContributionTarget, groupCur)
        : 0;
      const threshMajor = details.approvalThreshold
        ? fromMinorUnits(details.approvalThreshold, groupCur)
        : 0;

      setEditGroupName(details.name || '');
      setEditGroupDescription(details.description || '');
      setEditBudgetInput(budgetMajor > 0 ? String(Math.round(budgetMajor)) : '');
      setEditContribTargetInput(
        contribMajor > 0 ? String(Math.round(contribMajor)) : '',
      );
      setEditApprovalPolicy(details.approvalPolicy || 'OPEN');
      setEditApprovalThresholdInput(
        threshMajor > 0 ? String(Math.round(threshMajor)) : '',
      );

      if (details.userRole === 'OWNER' || details.userRole === 'ADMIN') {
        try {
          const inviteList = await invitationsApi.list(targetId);
          setInvitations(inviteList);
        } catch {
          setInvitations([]);
        }
      } else {
        setInvitations([]);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger les détails du groupe'
            : 'Unable to load group details';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currency.code, fromMinorUnits, lang, paramGroupId]);

  useFocusEffect(
    useCallback(() => {
      loadGroupDetails();
    }, [loadGroupDetails])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadGroupDetails();
  }, [loadGroupDetails]);

  const members = groupDetails?.members || [];
  const groupCurrency =
    groupDetails?.financials?.currency || groupDetails?.baseCurrency || currency.code;
  const targetBudgetMinor = groupDetails?.financials?.monthlyBudget ?? 0;
  const spentAmountMinor = groupDetails?.financials?.totalSpent ?? 0;
  const currentBalanceMinor = groupDetails?.financials?.currentBalance ?? 0;
  const remainingBufferMinor = Math.max(0, targetBudgetMinor - spentAmountMinor);
  const spentPercent =
    groupDetails?.financials?.budgetUsedPercentage != null
      ? Math.min(100, Math.max(0, Math.round(groupDetails.financials.budgetUsedPercentage)))
      : targetBudgetMinor > 0
        ? Math.min(100, Math.round((spentAmountMinor / targetBudgetMinor) * 100))
        : 0;

  const canManageGroup =
    groupDetails?.userRole === 'OWNER' || groupDetails?.userRole === 'ADMIN';
  const isOwner = groupDetails?.userRole === 'OWNER';
  const myMember = members.find(
    (m) =>
      (currentUserId && m.userId === currentUserId) ||
      (user?.primaryEmailAddress?.emailAddress &&
        m.user.email?.toLowerCase() === user.primaryEmailAddress.emailAddress.toLowerCase())
  );

  const pendingInvites = invitations.filter((inv) => inv.status === 'PENDING');
  const latestPendingInvite = pendingInvites[0] || null;

  const getCategoryLabel = (type?: string | null) => {
    const key = (type || '').toLowerCase();
    if (key.includes('family') || key.includes('famille')) return t.createGroupScreen.catFamily;
    if (key.includes('room')) return t.createGroupScreen.catRoommates;
    if (key.includes('trip') || key.includes('travel') || key.includes('voyage')) {
      return t.createGroupScreen.catTrip;
    }
    if (key.includes('project')) return t.createGroupScreen.catProject;
    if (key.includes('couple')) return t.createGroupScreen.catCouple;
    return t.createGroupScreen.catOther;
  };

  const getMemberDisplayName = (member: GroupMemberRecord) =>
    [member.user.firstName, member.user.lastName].filter(Boolean).join(' ').trim() ||
    member.user.email ||
    'Member';

  const handleShareInvite = async (tokenToShare?: string) => {
    const token = tokenToShare || latestPendingInvite?.token;
    if (!token) {
      showToast(
        lang === 'fr'
          ? 'Envoyez d’abord une invitation par e-mail pour générer un jeton.'
          : 'Send an email invite first to generate a live token.'
      );
      return;
    }
    try {
      const groupName = groupDetails?.name || 'SharedWallet';
      const shareMsg =
        lang === 'fr'
          ? `Rejoignez notre portefeuille "${groupName}" sur SharedWallet avec le jeton : ${token}`
          : `Join our shared wallet "${groupName}" on SharedWallet with invite token: ${token}`;
      await Share.share({ message: shareMsg, title: t.groupDetailsScreen.inviteCodeTitle });
      showToast(t.createGroupScreen.toastInviteShared);
    } catch {
      showToast(t.createGroupScreen.toastInviteShared);
    }
  };

  const handleCopyCode = async (tokenToCopy?: string) => {
    const token = tokenToCopy || latestPendingInvite?.token;
    if (!token) {
      showToast(
        lang === 'fr'
          ? 'Aucun jeton actif. Envoyez une invitation ci-dessous.'
          : 'No active invite token yet. Send an invitation below.'
      );
      return;
    }

    try {
      const nav = (
        globalThis as {
          navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } };
        }
      ).navigator;
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(token);
        showToast(
          lang === 'fr' ? `Code copié : ${token}` : `Copied invite code: ${token}`,
        );
        return;
      }
      await Share.share({
        message: token,
        title: t.groupDetailsScreen.inviteCodeTitle,
      });
    } catch {
      // Clipboard/share fallback
    }
    showToast(`${t.groupDetailsScreen.copyCode}: ${token}`);
  };

  const handleSendInvitation = async () => {
    if (!resolvedGroupId || submittingAction) return;
    const trimmed = inviteEmailInput.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      showToast(t.createGroupScreen.toastEmailInvalid);
      return;
    }

    setSubmittingAction(true);
    try {
      const created = await invitationsApi.create(resolvedGroupId, {
        email: trimmed,
        role: 'MEMBER',
      });
      setInviteEmailInput('');
      setInvitations((prev) => [created, ...prev]);
      showToast(
        lang === 'fr'
          ? 'Invitation envoyée avec succès'
          : 'Invitation sent successfully'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’envoyer l’invitation'
            : 'Unable to send invitation'
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleOpenRoleModal = (member: GroupMemberRecord) => {
    if (!canManageGroup || member.role === 'OWNER' || member.userId === currentUserId) return;
    setSelectedMember(member);
    setRoleModalVisible(true);
  };

  const handleUpdateRole = async (newRole: 'ADMIN' | 'MEMBER' | 'VIEWER') => {
    if (!selectedMember || !resolvedGroupId || submittingAction) return;
    const rateCheck = RateLimiter.check('update_member_role');
    if (!rateCheck.allowed) {
      showToast(
        t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }
    RateLimiter.record('update_member_role', true);
    setSubmittingAction(true);

    try {
      await membersApi.updateRole(resolvedGroupId, selectedMember.id, newRole);
      setRoleModalVisible(false);
      await loadGroupDetails();
      showToast(t.groupDetailsScreen.toastRoleUpdated);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de modifier le rôle'
            : 'Unable to update member role'
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRemoveMember = (member: GroupMemberRecord) => {
    if (!canManageGroup || member.role === 'OWNER' || !resolvedGroupId) return;
    const rateCheck = RateLimiter.check('remove_group_member');
    if (!rateCheck.allowed) {
      showToast(
        t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }

    Alert.alert(
      lang === 'fr' ? 'Retirer le membre' : 'Remove Member',
      lang === 'fr'
        ? `Retirer ${getMemberDisplayName(member)} de ce groupe ?`
        : `Remove ${getMemberDisplayName(member)} from this group?`,
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Retirer' : 'Remove',
          style: 'destructive',
          onPress: async () => {
            RateLimiter.record('remove_group_member', true);
            setSubmittingAction(true);
            try {
              await membersApi.remove(resolvedGroupId, member.id);
              await loadGroupDetails();
              showToast(t.groupDetailsScreen.toastMemberRemoved);
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Impossible de retirer ce membre'
                    : 'Unable to remove member'
              );
            } finally {
              setSubmittingAction(false);
            }
          },
        },
      ]
    );
  };

  const handleSaveBudget = async () => {
    if (!resolvedGroupId || submittingAction) return;
    const trimmedName = editGroupName.trim();
    if (trimmedName.length < 2) {
      showToast(t.createGroupScreen.toastNameRequired);
      return;
    }

    const budgetNum = parseFloat(editBudgetInput.replace(/[^0-9.]/g, '')) || 0;
    const contribNum =
      parseFloat(editContribTargetInput.replace(/[^0-9.]/g, '')) || 0;
    const thresholdNum =
      parseFloat(editApprovalThresholdInput.replace(/[^0-9.]/g, '')) || 0;

    if (editApprovalPolicy === 'THRESHOLD' && thresholdNum <= 0) {
      showToast(
        lang === 'fr'
          ? 'Veuillez saisir un seuil d’approbation valide (> 0).'
          : 'Please enter a valid approval threshold (> 0).',
      );
      return;
    }

    const rateCheck = RateLimiter.check('update_group_budget');
    if (!rateCheck.allowed) {
      showToast(
        t.groupDetailsScreen.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
      );
      return;
    }
    RateLimiter.record('update_group_budget', true);
    setSubmittingAction(true);

    try {
      const monthlyBudgetMinor =
        budgetNum > 0 ? toMinorUnits(budgetNum, groupCurrency) : 0;
      const monthlyContributionMinor =
        contribNum > 0 ? toMinorUnits(contribNum, groupCurrency) : 0;

      await groupsApi.update(resolvedGroupId, {
        name: trimmedName,
        description: editGroupDescription.trim() || undefined,
        monthlyBudget: monthlyBudgetMinor,
        monthlyContributionTarget: monthlyContributionMinor,
        approvalPolicy: editApprovalPolicy,
        ...(editApprovalPolicy === 'THRESHOLD'
          ? { approvalThreshold: toMinorUnits(thresholdNum, groupCurrency) }
          : {}),
      });
      setBudgetModalVisible(false);
      await loadGroupDetails();
      showToast(t.groupDetailsScreen.toastBudgetUpdated);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de mettre à jour les paramètres.'
            : 'Unable to update group settings.'
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const customCategories = groupCategories.filter(
    (c) => !c.isDefault && c.groupId === resolvedGroupId,
  );

  const handleCreateCategory = async () => {
    if (!resolvedGroupId || submittingAction || !canManageGroup) return;
    const trimmed = newCategoryInput.trim();
    if (trimmed.length < 2) {
      showToast(
        lang === 'fr'
          ? 'Nom de catégorie trop court (min. 2 caractères).'
          : 'Category name must be at least 2 characters.',
      );
      return;
    }

    setSubmittingAction(true);
    try {
      await categoriesApi.createForGroup(resolvedGroupId, {
        name: trimmed,
        nameEn: trimmed,
        nameFr: trimmed,
        type: 'EXPENSE',
      });
      setNewCategoryInput('');
      await loadGroupDetails();
      showToast(
        lang === 'fr' ? 'Catégorie ajoutée.' : 'Custom category created.',
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de créer la catégorie.'
            : 'Unable to create custom category.',
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleDeleteCategory = (cat: CategoryRecord) => {
    if (!resolvedGroupId || submittingAction || !canManageGroup) return;
    Alert.alert(
      lang === 'fr' ? 'Supprimer la catégorie ?' : 'Delete Category?',
      lang === 'fr'
        ? `Supprimer « ${cat.nameFr || cat.name} » de ce groupe ?`
        : `Remove "${cat.nameEn || cat.name}" from this group?`,
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            setSubmittingAction(true);
            try {
              await categoriesApi.removeFromGroup(resolvedGroupId, cat.id);
              await loadGroupDetails();
              showToast(
                lang === 'fr' ? 'Catégorie supprimée.' : 'Custom category deleted.',
              );
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Impossible de supprimer la catégorie.'
                    : 'Unable to delete category.',
              );
            } finally {
              setSubmittingAction(false);
            }
          },
        },
      ],
    );
  };

  const handleLeaveOrDeleteGroup = () => {
    if (!resolvedGroupId || submittingAction) return;
    if (!isOwner && !myMember) {
      showToast(
        lang === 'fr'
          ? 'Impossible d’identifier votre adhésion'
          : 'Unable to resolve your membership record'
      );
      return;
    }

    Alert.alert(
      isOwner
        ? lang === 'fr'
          ? 'Supprimer le groupe'
          : 'Delete Group'
        : t.groupDetailsScreen.leaveGroup,
      isOwner
        ? lang === 'fr'
          ? 'Supprimer définitivement ce groupe partagé ? Cette action est irréversible.'
          : 'Permanently delete this shared wallet group? This action cannot be undone.'
        : lang === 'fr'
          ? 'Quitter ce groupe partagé ?'
          : 'Leave this shared wallet group?',
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: isOwner
            ? lang === 'fr'
              ? 'Supprimer'
              : 'Delete'
            : lang === 'fr'
              ? 'Quitter'
              : 'Leave',
          style: 'destructive',
          onPress: async () => {
            setSubmittingAction(true);
            try {
              if (isOwner) {
                await groupsApi.remove(resolvedGroupId);
              } else if (myMember) {
                await membersApi.remove(resolvedGroupId, myMember.id);
              }
              showToast(
                isOwner
                  ? lang === 'fr'
                    ? 'Groupe supprimé'
                    : 'Group deleted'
                  : lang === 'fr'
                    ? 'Vous avez quitté le groupe'
                    : 'You left the group'
              );
              setTimeout(() => {
                router.replace('/(main)/groups' as any);
              }, 500);
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Action impossible pour le moment'
                    : 'Unable to complete action right now'
              );
            } finally {
              setSubmittingAction(false);
            }
          },
        },
      ]
    );
  };

  const getRoleBadge = (role: GroupRole) => {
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

  const createdDateFormatted = groupDetails?.createdAt
    ? new Date(groupDetails.createdAt).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
        month: 'short',
        year: 'numeric',
      })
    : '—';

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
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.headerTitle}>{t.groupDetailsScreen.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={getGroupImage(groupDetails?.type)}
                style={{ width: 14, height: 14, borderRadius: 2, marginRight: 4 }}
                resizeMode="contain"
              />
              <Text style={styles.headerSub} numberOfLines={1}>
                {groupDetails?.name || t.groupDetailsScreen.title}
              </Text>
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
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {loading && !groupDetails ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
            <Text style={styles.cardSub}>
              {lang === 'fr' ? 'Chargement du groupe...' : 'Loading group wallet...'}
            </Text>
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadGroupDetails}>
              <Text style={styles.retryBtnText}>
                {lang === 'fr' ? 'Réessayer' : 'Retry'}
              </Text>
            </Pressable>
          </View>
        ) : !groupDetails ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Image
              source={require('@/assets/images/group.jpeg')}
              style={{ width: 52, height: 52, borderRadius: Radius.lg }}
              resizeMode="cover"
            />
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucun groupe trouvé' : 'No Group Found'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Créez un portefeuille partagé ou rejoignez un groupe existant.'
                : 'Create a shared wallet or join an existing group to view its details.'}
            </Text>
            <Pressable
              style={[styles.actionBtnOutline, { paddingHorizontal: Spacing.lg }]}
              onPress={() => router.push('/(main)/create-group' as any)}
            >
              <Text style={styles.actionBtnOutlineText}>{t.createGroupScreen.createBtn}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* ── Group Banner & Financial Buffer Meter ── */}
            <View style={[styles.heroCard, Shadows.sm]}>
              <View style={styles.heroHeaderRow}>
                <View style={styles.badgeWrap}>
                  <Text style={styles.badgeText}>{t.groupDetailsScreen.badge}</Text>
                </View>
                <Text style={styles.createdDateText}>
                  {t.groupDetailsScreen.createdOn.replace('{date}', createdDateFormatted)}
                </Text>
              </View>

              <Text style={styles.groupHeroName}>{groupDetails.name}</Text>
              <Text style={styles.groupHeroCategory}>
                {getCategoryLabel(groupDetails.type)} • {members.length} {t.groupDetailsScreen.tabMembers} • {groupCurrency}
              </Text>

              <View style={styles.budgetGaugeBox}>
                <View style={styles.gaugeHeader}>
                  <Text style={styles.gaugeLabel}>{t.groupDetailsScreen.monthlyBudget}</Text>
                  <Text style={styles.gaugeAmount}>
                    {targetBudgetMinor > 0
                      ? formatMinorUnits(targetBudgetMinor, groupCurrency)
                      : lang === 'fr'
                        ? 'Non défini'
                        : 'Not set'}
                  </Text>
                </View>

                <View style={styles.gaugeProgressBg}>
                  <View style={[styles.gaugeProgressFill, { width: `${spentPercent}%` }]} />
                </View>

                <View style={styles.gaugeFooter}>
                  <Text style={styles.gaugeMeta}>
                    {t.groupDetailsScreen.poolSpent}: {formatMinorUnits(spentAmountMinor, groupCurrency)} ({spentPercent}%)
                  </Text>
                  <Text style={styles.gaugeBuffer}>
                    {targetBudgetMinor > 0
                      ? `${t.groupDetailsScreen.poolRemaining}: ${formatMinorUnits(remainingBufferMinor, groupCurrency)}`
                      : `${lang === 'fr' ? 'Solde' : 'Pool'}: ${formatMinorUnits(currentBalanceMinor, groupCurrency)}`}
                  </Text>
                </View>
              </View>

              {/* Quick Shortcuts to Financial Sub-Flows */}
              <View style={styles.quickShortcutsRow}>
                <Pressable
                  style={styles.shortcutBtn}
                  onPress={() =>
                    router.push(`/(main)/contributions?groupId=${resolvedGroupId}` as any)
                  }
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
                  onPress={() =>
                    router.push(`/(main)/add-expense?groupId=${resolvedGroupId}` as any)
                  }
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
                  onPress={() =>
                    router.push(`/(main)/balances?groupId=${resolvedGroupId}` as any)
                  }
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

            {/* ── Segment Tabs: Members vs Invitations vs Settings ── */}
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
                <Text
                  style={[
                    styles.tabBtnText,
                    activeTab === 'invitations' && styles.tabBtnTextActive,
                  ]}
                >
                  {t.groupDetailsScreen.tabInvitations}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.tabBtn, activeTab === 'settings' && styles.tabBtnActive]}
                onPress={() => setActiveTab('settings')}
              >
                <Text
                  style={[styles.tabBtnText, activeTab === 'settings' && styles.tabBtnTextActive]}
                >
                  {t.groupDetailsScreen.tabSettings}
                </Text>
              </Pressable>
            </View>

            {/* ── TAB 1: MEMBERS ROSTER (Section 4 & 5) ── */}
            {activeTab === 'members' && (
              <View style={styles.tabContent}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>{t.groupDetailsScreen.memberRoster}</Text>
                  {canManageGroup && (
                    <Pressable
                      style={styles.addMemberBtn}
                      onPress={() => setActiveTab('invitations')}
                    >
                      <Text style={styles.addMemberBtnText}>+ {t.groupDetailsScreen.addMemberBtn}</Text>
                    </Pressable>
                  )}
                </View>

                <View style={styles.membersList}>
                  {members.map((member) => {
                    const badge = getRoleBadge(member.role);
                    const fullName = getMemberDisplayName(member);
                    const initials = getInitials(
                      member.user.firstName,
                      member.user.lastName,
                      fullName.slice(0, 2).toUpperCase() || 'SW'
                    );
                    const canActOnMember =
                      canManageGroup &&
                      member.role !== 'OWNER' &&
                      member.userId !== currentUserId;

                    return (
                      <View key={member.id} style={[styles.memberCard, Shadows.sm]}>
                        <View style={styles.memberAvatar}>
                          <Text style={styles.avatarInitials}>{initials}</Text>
                        </View>

                        <View style={{ flex: 1 }}>
                          <View style={styles.memberNameRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {fullName}
                            </Text>
                            <View style={[styles.roleBadge, { backgroundColor: badge.bg }]}>
                              <Text style={[styles.roleBadgeText, { color: badge.text }]}>
                                {badge.label}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.memberEmail} numberOfLines={1}>
                            {member.user.email || '—'}
                          </Text>
                          <Text style={styles.memberJoined}>
                            {lang === 'fr' ? 'Rejoint' : 'Joined'}{' '}
                            {formatRelativeDate(member.joinedAt, lang)}
                          </Text>
                        </View>

                        {canActOnMember && (
                          <View style={styles.memberActions}>
                            <Pressable
                              style={styles.actionChip}
                              onPress={() => handleOpenRoleModal(member)}
                              disabled={submittingAction}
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
                              disabled={submittingAction}
                            >
                              <Text
                                style={[
                                  styles.actionChipText,
                                  { color: '#C62828', fontWeight: '700' },
                                ]}
                              >
                                -
                              </Text>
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
                    <Text
                      style={[
                        styles.codeText,
                        !latestPendingInvite && { fontSize: 13, letterSpacing: 0 },
                      ]}
                      numberOfLines={1}
                      selectable
                    >
                      {latestPendingInvite
                        ? latestPendingInvite.token
                        : lang === 'fr'
                          ? 'Aucun jeton actif pour le moment'
                          : 'No active invite token yet'}
                    </Text>
                    <View style={styles.codeBtnsRow}>
                      <Pressable
                        style={styles.codeBtn}
                        onPress={() => handleCopyCode(latestPendingInvite?.token)}
                      >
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
                        onPress={() => handleShareInvite(latestPendingInvite?.token)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Image
                            source={require('@/assets/images/invite.jpeg')}
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: Radius.xs,
                              marginRight: 4,
                            }}
                            resizeMode="contain"
                          />
                          <Text style={[styles.codeBtnText, { color: Colors.ON_PRIMARY }]}>
                            {t.groupDetailsScreen.shareLink}
                          </Text>
                        </View>
                      </Pressable>
                    </View>
                  </View>

                  {canManageGroup && (
                    <View style={styles.addEmailRow}>
                      <TextInput
                        style={styles.emailInput}
                        value={inviteEmailInput}
                        onChangeText={setInviteEmailInput}
                        placeholder={t.createGroupScreen.addEmailPlaceholder}
                        placeholderTextColor={Colors.OUTLINE}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                      <Pressable
                        style={[styles.addEmailBtn, submittingAction && { opacity: 0.65 }]}
                        onPress={handleSendInvitation}
                        disabled={submittingAction}
                      >
                        <Text style={styles.addEmailBtnText}>
                          + {t.createGroupScreen.addEmailBtn}
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  <View style={styles.qrRepresentation}>
                    <Image
                      source={require('@/assets/images/key.jpeg')}
                      style={{ width: 32, height: 32, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.qrTitle}>{t.createGroupScreen.qrScanTitle}</Text>
                      <Text style={styles.qrSub}>
                        {latestPendingInvite
                          ? `sharedwallet://join?code=${latestPendingInvite.token}`
                          : lang === 'fr'
                            ? 'Invitez un membre par e-mail pour générer un code de groupe.'
                            : 'Invite a member by email to generate a live shareable token.'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={[styles.card, Shadows.sm]}>
                  <Text style={styles.cardTitle}>{t.groupDetailsScreen.activeInvites}</Text>
                  {!canManageGroup ? (
                    <Text style={styles.cardSub}>
                      {lang === 'fr'
                        ? 'Seuls les propriétaires et administrateurs peuvent consulter les invitations.'
                        : 'Only group owners and admins can send or view group invitations.'}
                    </Text>
                  ) : invitations.length === 0 ? (
                    <Text style={styles.cardSub}>
                      {lang === 'fr'
                        ? 'Aucune invitation envoyée pour ce groupe.'
                        : 'No invitations sent for this group yet.'}
                    </Text>
                  ) : (
                    invitations.map((invite) => {
                      const daysLeft = Math.max(
                        0,
                        Math.ceil(
                          (new Date(invite.expiresAt).getTime() - Date.now()) / 86400000
                        )
                      );
                      return (
                        <View key={invite.id} style={styles.inviteItem}>
                          <View style={{ flex: 1, marginRight: Spacing.sm }}>
                            <Text style={styles.inviteEmail}>{invite.email}</Text>
                            <Text style={styles.inviteExp}>
                              {invite.status === 'PENDING'
                                ? `${t.groupDetailsScreen.expiresIn.replace('{days}', String(daysLeft))} • ${invite.role}`
                                : `${invite.status} • ${invite.role}`}
                            </Text>
                          </View>
                          {invite.status === 'PENDING' && (
                            <Pressable
                              style={styles.inviteShareChip}
                              onPress={() => handleShareInvite(invite.token)}
                            >
                              <Text style={styles.inviteShareChipText}>
                                {t.groupDetailsScreen.shareLink}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>
              </View>
            )}

            {/* ── TAB 3: SETTINGS & CONTROLS (Section 17 & 20) ── */}
            {activeTab === 'settings' && (
              <View style={styles.tabContent}>
                <View style={[styles.card, Shadows.sm]}>
                  <Text style={styles.cardTitle}>
                    {lang === 'fr' ? 'Paramètres & Budget' : 'Group Settings & Budget'}
                  </Text>
                  <Text style={styles.cardSub}>
                    {targetBudgetMinor > 0
                      ? lang === 'fr'
                        ? `Budget mensuel : ${formatMinorUnits(targetBudgetMinor, groupCurrency)} • Politique : ${groupDetails?.approvalPolicy || 'OPEN'}`
                        : `Monthly budget: ${formatMinorUnits(targetBudgetMinor, groupCurrency)} • Policy: ${groupDetails?.approvalPolicy || 'OPEN'}`
                      : lang === 'fr'
                        ? `Aucun budget mensuel défini • Politique : ${groupDetails?.approvalPolicy || 'OPEN'}`
                        : `No monthly budget configured • Policy: ${groupDetails?.approvalPolicy || 'OPEN'}`}
                  </Text>
                  {canManageGroup && (
                    <Pressable
                      style={styles.actionBtnOutline}
                      onPress={() => setBudgetModalVisible(true)}
                    >
                      <Text style={styles.actionBtnOutlineText}>
                        {t.groupDetailsScreen.editBudgetBtn}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* ── Custom Group Categories ── */}
                <View style={[styles.card, Shadows.sm]}>
                  <Text style={styles.cardTitle}>
                    {lang === 'fr' ? 'Catégories personnalisées' : 'Custom Categories'}
                  </Text>
                  <Text style={styles.cardSub}>
                    {lang === 'fr'
                      ? 'Ajoutez des catégories spécifiques aux dépenses de ce groupe.'
                      : 'Manage custom expense categories specific to this group wallet.'}
                  </Text>

                  {customCategories.length === 0 ? (
                    <Text style={styles.cardSub}>
                      {lang === 'fr'
                        ? 'Aucune catégorie personnalisée pour ce groupe.'
                        : 'No custom categories added for this group yet.'}
                    </Text>
                  ) : (
                    <View style={styles.customCatList}>
                      {customCategories.map((cat) => (
                        <View key={cat.id} style={styles.customCatRow}>
                          <Text style={styles.customCatName}>
                            {(lang === 'fr' ? cat.nameFr : cat.nameEn) || cat.name}
                          </Text>
                          {canManageGroup && (
                            <Pressable
                              style={styles.customCatDelBtn}
                              onPress={() => handleDeleteCategory(cat)}
                              disabled={submittingAction}
                            >
                              <Text style={styles.customCatDelText}>
                                {lang === 'fr' ? 'Supprimer' : 'Delete'}
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      ))}
                    </View>
                  )}

                  {canManageGroup && (
                    <View style={styles.addEmailRow}>
                      <TextInput
                        style={styles.emailInput}
                        value={newCategoryInput}
                        onChangeText={setNewCategoryInput}
                        placeholder={
                          lang === 'fr'
                            ? 'Nouvelle catégorie (ex: Jardinage)'
                            : 'New category (e.g. Cleaning)'
                        }
                        placeholderTextColor={Colors.OUTLINE}
                      />
                      <Pressable
                        style={[styles.addEmailBtn, submittingAction && { opacity: 0.65 }]}
                        onPress={handleCreateCategory}
                        disabled={submittingAction}
                      >
                        <Text style={styles.addEmailBtnText}>
                          + {lang === 'fr' ? 'Ajouter' : 'Add'}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                <View style={[styles.card, Shadows.sm]}>
                  <Text style={styles.cardTitle}>
                    {isOwner
                      ? lang === 'fr'
                        ? 'Supprimer le groupe'
                        : 'Delete Group'
                      : t.groupDetailsScreen.leaveGroup}
                  </Text>
                  <Text style={styles.cardSub}>
                    {isOwner
                      ? lang === 'fr'
                        ? 'En tant que propriétaire, vous pouvez supprimer ce groupe une fois les soldes réglés.'
                        : 'As owner, you can permanently delete this group wallet when ready.'
                      : lang === 'fr'
                        ? 'Réglez les dettes en attente avant de quitter ce portefeuille.'
                        : 'Settle all pending dues before departing from this group wallet.'}
                  </Text>
                  <Pressable
                    style={[styles.actionBtnOutline, { borderColor: '#E53935' }]}
                    onPress={handleLeaveOrDeleteGroup}
                    disabled={submittingAction}
                  >
                    <Text style={[styles.actionBtnOutlineText, { color: '#E53935' }]}>
                      {isOwner
                        ? lang === 'fr'
                          ? 'Supprimer le groupe'
                          : 'Delete Group'
                        : t.groupDetailsScreen.leaveGroup}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Role Changer Modal ── */}
      <Modal visible={roleModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg]}>
            <Text style={styles.modalTitle}>{t.groupDetailsScreen.changeRole}</Text>
            <Text style={styles.modalSub}>
              {selectedMember ? getMemberDisplayName(selectedMember) : ''}
            </Text>

            <View style={styles.roleChoicesRow}>
              {(['ADMIN', 'MEMBER', 'VIEWER'] as const).map((r) => (
                <Pressable
                  key={r}
                  style={styles.roleChoiceBtn}
                  onPress={() => handleUpdateRole(r)}
                  disabled={submittingAction}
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

      {/* ── Group Settings & Budget Edit Modal ── */}
      <Modal visible={budgetModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, Shadows.lg, { maxHeight: '85%' }]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: Spacing.sm }}
            >
              <Text style={styles.modalTitle}>
                {lang === 'fr' ? 'Paramètres du groupe' : 'Edit Group Settings'}
              </Text>

              <Text style={styles.settingsFieldLabel}>
                {lang === 'fr' ? 'Nom du groupe' : 'Group Name'}
              </Text>
              <TextInput
                style={styles.settingsTextInput}
                value={editGroupName}
                onChangeText={setEditGroupName}
                placeholder={t.createGroupScreen.namePlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.settingsFieldLabel}>
                {lang === 'fr' ? 'Description' : 'Description'}
              </Text>
              <TextInput
                style={styles.settingsTextInput}
                value={editGroupDescription}
                onChangeText={setEditGroupDescription}
                placeholder={t.createGroupScreen.descPlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.settingsFieldLabel}>
                {t.groupDetailsScreen.monthlyBudget} ({groupCurrency})
              </Text>
              <TextInput
                style={styles.modalInput}
                value={editBudgetInput}
                onChangeText={setEditBudgetInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.settingsFieldLabel}>
                {lang === 'fr'
                  ? `Objectif cotisation mensuelle (${groupCurrency})`
                  : `Monthly Contribution Target (${groupCurrency})`}
              </Text>
              <TextInput
                style={styles.modalInput}
                value={editContribTargetInput}
                onChangeText={setEditContribTargetInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.settingsFieldLabel}>
                {lang === 'fr' ? 'Politique d’approbation' : 'Approval Policy'}
              </Text>
              <View style={styles.policyRow}>
                {(['OPEN', 'THRESHOLD', 'STRICT'] as const).map((policy) => {
                  const active = editApprovalPolicy === policy;
                  return (
                    <Pressable
                      key={policy}
                      style={[
                        styles.policyChip,
                        active && styles.policyChipActive,
                      ]}
                      onPress={() => setEditApprovalPolicy(policy)}
                    >
                      <Text
                        style={[
                          styles.policyChipText,
                          active && styles.policyChipTextActive,
                        ]}
                      >
                        {policy}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {editApprovalPolicy === 'THRESHOLD' && (
                <>
                  <Text style={styles.settingsFieldLabel}>
                    {lang === 'fr'
                      ? `Seuil d’approbation (${groupCurrency})`
                      : `Approval Threshold (${groupCurrency})`}
                  </Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editApprovalThresholdInput}
                    onChangeText={setEditApprovalThresholdInput}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.OUTLINE}
                  />
                </>
              )}
            </ScrollView>

            <View style={styles.modalBtnsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setBudgetModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>{t.contributionsScreen.cancelBtn}</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, submittingAction && { opacity: 0.65 }]}
                onPress={handleSaveBudget}
                disabled={submittingAction}
              >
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
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorBanner: {
    backgroundColor: '#FFEBEE',
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  errorText: {
    ...Typography.bodySm,
    color: '#C62828',
    textAlign: 'center',
    fontWeight: '600',
  },
  retryBtn: {
    backgroundColor: Colors.PRIMARY,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  retryBtnText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.ON_SURFACE,
    textAlign: 'center',
  },
  emptySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
  },
  addEmailRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  emailInput: {
    flex: 1,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    ...Typography.bodySm,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  addEmailBtn: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addEmailBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  inviteShareChip: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  inviteShareChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.PRIMARY,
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
  customCatList: {
    gap: Spacing.xs,
    marginVertical: Spacing.xs,
  },
  customCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.SURFACE_LOW,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  customCatName: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    flex: 1,
  },
  customCatDelBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.ERROR_CONTAINER,
  },
  customCatDelText: {
    ...Typography.labelSm,
    color: Colors.ON_ERROR_CONTAINER,
    fontWeight: '700',
  },
  settingsFieldLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
    marginTop: 4,
  },
  settingsTextInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  policyRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: 2,
  },
  policyChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  policyChipActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderColor: Colors.PRIMARY,
  },
  policyChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  policyChipTextActive: {
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
});
