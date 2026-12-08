import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { ApiError, resolveMediaUrl } from '@/services/api';
import {
  CategoryRecord,
  ExpenseRecord,
  GroupDetailsResponse,
  approvalsApi,
  categoriesApi,
  dashboardApi,
  expensesApi,
  groupsApi,
  uploadsApi,
  usersApi,
} from '@/services/backend';
import { getCategoryImage, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';
import { BottomNav } from '@/components/bottom-nav';

export default function ExpenseDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ expenseId?: string | string[] }>();
  const paramExpenseId = Array.isArray(params.expenseId) ? params.expenseId[0] : params.expenseId;

  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { formatMinorUnits, fromMinorUnits, toMinorUnits } = useCurrency();

  const [expense, setExpense] = useState<ExpenseRecord | null>(null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editAmountInput, setEditAmountInput] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editReceiptUri, setEditReceiptUri] = useState<string | null>(null);
  const [editReceiptName, setEditReceiptName] = useState('');
  const [editReceiptMimeType, setEditReceiptMimeType] = useState('image/jpeg');
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const loadExpenseDetails = useCallback(async () => {
    try {
      setErrorMsg(null);
      let targetId = paramExpenseId || null;

      if (!targetId) {
        const feed = await dashboardApi.getActivity({ type: 'expense', limit: 1 }).catch(() => null);
        targetId = feed?.data?.[0]?.referenceId || null;
      }

      if (!targetId) {
        const personal = await expensesApi.listPersonal().catch(() => [] as ExpenseRecord[]);
        targetId = personal[0]?.id || null;
      }

      if (!targetId) {
        setExpense(null);
        setGroupDetails(null);
        return;
      }

      const [details, me] = await Promise.all([
        expensesApi.getDetails(targetId),
        usersApi.getMe().catch(() => null),
      ]);

      setExpense(details);
      if (me?.id) {
        setCurrentUserId(me.id);
      }

      const [grp, catList] = await Promise.all([
        details.groupId ? groupsApi.getDetails(details.groupId).catch(() => null) : Promise.resolve(null),
        categoriesApi
          .list({ groupId: details.groupId || undefined, type: 'EXPENSE' })
          .catch(() => [] as CategoryRecord[]),
      ]);
      setGroupDetails(grp);
      setCategories(catList);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de charger les détails de la dépense.'
            : 'Unable to load expense details.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lang, paramExpenseId]);

  useFocusEffect(
    useCallback(() => {
      loadExpenseDetails();
    }, [loadExpenseDetails])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadExpenseDetails();
  }, [loadExpenseDetails]);

  const canDecide = Boolean(
    expense?.groupId &&
      expense?.status === 'PENDING_APPROVAL' &&
      (groupDetails?.userRole === 'OWNER' || groupDetails?.userRole === 'ADMIN')
  );

  const isTerminalStatus =
    expense?.status === 'CANCELLED' || expense?.status === 'REFUNDED';
  const isGroupAdmin =
    groupDetails?.userRole === 'OWNER' || groupDetails?.userRole === 'ADMIN';
  const isCreator = Boolean(
    expense && currentUserId && expense.createdById === currentUserId,
  );
  const canManageExpense = Boolean(
    expense &&
      currentUserId &&
      !isTerminalStatus &&
      (!expense.groupId
        ? isCreator
        : isGroupAdmin || (isCreator && expense.status !== 'APPROVED')),
  );

  const handleOpenEdit = () => {
    if (!expense || !canManageExpense) return;
    setEditDescription(expense.description || '');
    setEditAmountInput(String(fromMinorUnits(expense.amount, expense.currency)));
    setEditCategoryId(expense.categoryId || '');
    setEditNotes(expense.notes || '');
    setEditReceiptUri(expense.receiptUrl || null);
    setEditReceiptName(
      expense.receiptUrl ? expense.receiptUrl.split('/').pop() || 'Receipt' : '',
    );
    setEditReceiptMimeType('image/jpeg');
    setEditModalVisible(true);
  };

  const handlePickEditReceipt = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(
          lang === 'fr'
            ? 'Permission requise pour la galerie.'
            : 'Permission required to access photos.',
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
          showToast(t.completeProfile.toastImageError);
          return;
        }
        setEditReceiptUri(asset.uri);
        setEditReceiptName(asset.fileName || 'Receipt_updated.jpg');
        setEditReceiptMimeType(asset.mimeType || 'image/jpeg');
      }
    } catch {
      showToast(
        lang === 'fr' ? 'Erreur lors du choix du reçu.' : 'Could not select receipt image.',
      );
    }
  };

  const handleSaveEdit = async () => {
    if (!expense || submitting || !canManageExpense) return;
    const amountNum = parseFloat(editAmountInput.replace(/[^0-9.]/g, '')) || 0;
    const amountMinor = amountNum > 0 ? toMinorUnits(amountNum, expense.currency) : 0;
    if (amountMinor < 1) {
      showToast(t.addExpense.toastAmountError);
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrlPayload: string | undefined;
      if (!editReceiptUri) {
        if (expense.receiptUrl) {
          receiptUrlPayload = '';
        }
      } else if (editReceiptUri !== expense.receiptUrl) {
        if (/^(https?:\/\/|\/uploads\/)/i.test(editReceiptUri)) {
          receiptUrlPayload = editReceiptUri;
        } else {
          const uploaded = await uploadsApi.uploadReceipt({
            uri: editReceiptUri,
            name: editReceiptName || undefined,
            mimeType: editReceiptMimeType || undefined,
          });
          receiptUrlPayload = uploaded.url;
        }
      }

      await expensesApi.update(expense.id, {
        ...(editCategoryId ? { categoryId: editCategoryId } : {}),
        amount: amountMinor,
        description: editDescription.trim() || undefined,
        notes: editNotes.trim(),
        ...(receiptUrlPayload !== undefined ? { receiptUrl: receiptUrlPayload } : {}),
      });

      setEditModalVisible(false);
      await loadExpenseDetails();
      showToast(lang === 'fr' ? 'Dépense mise à jour.' : 'Expense updated.');
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de modifier la dépense.'
            : 'Unable to update expense.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = () => {
    if (!expense || submitting || !canManageExpense) return;
    Alert.alert(
      lang === 'fr' ? 'Supprimer la dépense ?' : 'Delete Expense?',
      lang === 'fr'
        ? 'Cette dépense et ses parts associées seront supprimées définitivement.'
        : 'This expense and its split attribution will be permanently deleted.',
      [
        { text: t.contributionsScreen.cancelBtn, style: 'cancel' },
        {
          text: lang === 'fr' ? 'Supprimer' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            setSubmitting(true);
            try {
              await expensesApi.remove(expense.id);
              showToast(lang === 'fr' ? 'Dépense supprimée.' : 'Expense deleted.');
              setTimeout(() => {
                router.back();
              }, 450);
            } catch (err) {
              showToast(
                err instanceof ApiError
                  ? err.message
                  : lang === 'fr'
                    ? 'Impossible de supprimer la dépense.'
                    : 'Unable to delete expense.',
              );
            } finally {
              setSubmitting(false);
            }
          },
        },
      ],
    );
  };

  const handleDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    if (!expense || submitting || !canDecide) return;
    const bucket = decision === 'APPROVED' ? 'approve_expense_share' : 'reject_expense_share';
    const rateCheck = RateLimiter.check(bucket);
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }
    RateLimiter.record(bucket, true);
    setSubmitting(true);

    try {
      await approvalsApi.decide(expense.id, { decision });
      await loadExpenseDetails();
      showToast(
        decision === 'APPROVED'
          ? t.expenseDetails.toastApproved
          : t.expenseDetails.toastRejected
      );
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de traiter la décision.'
            : 'Unable to record approval decision.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const beneficiaries = expense?.beneficiaries || [];
  const payerName =
    [expense?.paidBy?.firstName, expense?.paidBy?.lastName].filter(Boolean).join(' ').trim() ||
    expense?.paidBy?.email ||
    'Member';
  const payerInitials = getInitials(
    expense?.paidBy?.firstName,
    expense?.paidBy?.lastName,
    payerName.slice(0, 2).toUpperCase() || 'SW'
  );
  const payerMemberRole =
    groupDetails?.members.find((m) => m.userId === expense?.paidById)?.role || null;

  const myShare = beneficiaries.find((b) => b.userId === currentUserId);
  const isApproved = expense?.status === 'APPROVED' || expense?.status === 'SETTLED';
  const isRejected = expense?.status === 'REJECTED';
  const latestApproval = expense?.approvals?.[expense.approvals.length - 1] || null;
  const latestApproverName = latestApproval?.approver
    ? [latestApproval.approver.firstName, latestApproval.approver.lastName]
        .filter(Boolean)
        .join(' ')
        .trim()
    : '';

  const categoryTitle = expense?.category
    ? lang === 'fr'
      ? expense.category.nameFr || expense.category.name
      : expense.category.nameEn || expense.category.name
    : t.addExpense.other;

  const formattedExpenseDate = expense?.expenseDate
    ? new Date(expense.expenseDate).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  const formattedCreatedAt = expense?.createdAt
    ? new Date(expense.createdAt).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')
    : '—';

  const receiptNameFromUrl = expense?.receiptUrl
    ? expense.receiptUrl.split('/').pop() || 'Receipt'
    : '';
  const resolvedReceiptUrl = resolveMediaUrl(expense?.receiptUrl);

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
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: canDecide ? insets.bottom + 150 : insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.PRIMARY]} />
        }
      >
        {loading && !expense ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.PRIMARY} />
          </View>
        ) : errorMsg ? (
          <View style={[styles.errorBanner, Shadows.sm]}>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <Pressable style={styles.retryBtn} onPress={loadExpenseDetails}>
              <Text style={styles.retryBtnText}>{lang === 'fr' ? 'Réessayer' : 'Retry'}</Text>
            </Pressable>
          </View>
        ) : !expense ? (
          <View style={[styles.emptyCard, Shadows.sm]}>
            <Image
              source={require('@/assets/images/depense.png')}
              style={{ width: 48, height: 48 }}
              resizeMode="contain"
            />
            <Text style={styles.emptyTitle}>
              {lang === 'fr' ? 'Aucune dépense trouvée' : 'No Expense Found'}
            </Text>
            <Text style={styles.emptySub}>
              {lang === 'fr'
                ? 'Enregistrez votre première dépense pour consulter sa répartition et son suivi.'
                : 'Record your first expense to inspect its split breakdown and audit trail.'}
            </Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => router.push('/(main)/add-expense' as any)}
            >
              <Text style={styles.retryBtnText}>{t.addExpense.title}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* ── Status Banner ── */}
            <View
              style={[
                styles.statusBanner,
                Shadows.sm,
                isApproved && { backgroundColor: '#E8F5E9' },
              ]}
            >
              <View style={styles.statusBannerHeader}>
                <View
                  style={[
                    styles.statusIconWrap,
                    isApproved && { backgroundColor: 'rgba(46, 125, 50, 0.15)' },
                  ]}
                >
                  <Image
                    source={require('@/assets/images/notification.jpg')}
                    style={{ width: 18, height: 18, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <Text
                  style={[
                    styles.statusBannerTitle,
                    isApproved && { color: '#1B5E20' },
                  ]}
                >
                  {isApproved
                    ? t.expenseDetails.approved
                    : isRejected
                      ? lang === 'fr'
                        ? 'Dépense Rejetée'
                        : 'Expense Rejected'
                      : t.expenseDetails.actionRequired}
                </Text>
                <View
                  style={[
                    styles.pendingBadge,
                    isApproved && { backgroundColor: '#2E7D32' },
                    isRejected && { backgroundColor: '#C62828' },
                  ]}
                >
                  <Text style={styles.pendingBadgeText}>
                    {isApproved
                      ? t.expenseDetails.approved
                      : isRejected
                        ? lang === 'fr'
                          ? 'Rejetée'
                          : 'Rejected'
                        : t.expenseDetails.pendingReview}
                  </Text>
                </View>
              </View>
              <Text
                style={[
                  styles.statusBannerDesc,
                  isApproved && { color: '#2E7D32' },
                ]}
              >
                {isApproved
                  ? latestApproverName
                    ? lang === 'fr'
                      ? `Validée par ${latestApproverName}.`
                      : `Approved by ${latestApproverName}.`
                    : lang === 'fr'
                      ? 'Cette dépense est validée et incluse dans les soldes.'
                      : 'This expense is approved and included in group balances.'
                  : isRejected
                    ? latestApproval?.reason ||
                      (lang === 'fr'
                        ? 'Cette dépense a été rejetée.'
                        : 'This expense was rejected.')
                    : t.expenseDetails.actionDesc}
              </Text>
            </View>

            {/* ── Expense Hero Card ── */}
            <View style={[styles.expenseHeroCard, Shadows.sm]}>
              <View style={styles.groupPill}>
                <Image
                  source={
                    expense.groupId
                      ? getGroupImage(groupDetails?.type)
                      : require('@/assets/images/salaire.jpeg')
                  }
                  style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.groupPillText}>
                  {expense.groupId
                    ? groupDetails?.name || t.groups.tabMyGroups
                    : lang === 'fr'
                      ? 'Dépense personnelle'
                      : 'Personal Expense'}
                </Text>
              </View>

              <Text style={styles.totalPaidLabel}>{t.expenseDetails.totalPaid}</Text>
              <Text style={styles.totalPaidAmount}>
                {formatMinorUnits(expense.amount, expense.currency)}
              </Text>

              {/* Payer Row */}
              <View style={styles.payerRow}>
                <View style={styles.payerAvatar}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.PRIMARY_DARK }}>
                    {payerInitials}
                  </Text>
                </View>
                <Text style={styles.payerName}>{payerName}</Text>
                <Text style={styles.dotSeparator}>•</Text>
                <Text style={styles.payerRole}>
                  {payerMemberRole || t.expenseDetails.member}
                </Text>
              </View>

              <View style={styles.dateRow}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                  resizeMode="cover"
                />
                <Text style={styles.dateText}>{formattedExpenseDate}</Text>
              </View>
            </View>

            {/* ── Category Card ── */}
            <View style={[styles.categoryCard, Shadows.sm]}>
              <View style={styles.categoryLeft}>
                <View style={styles.categoryIconCircle}>
                  <Image
                    source={getCategoryImage(expense.category?.icon || expense.category?.name)}
                    style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <Text style={styles.cardSectionLabel}>
                    {lang === 'fr' ? 'CATÉGORIE' : 'CATEGORY'}
                  </Text>
                  <Text style={styles.categoryTitle}>{categoryTitle}</Text>
                </View>
              </View>
              <View style={styles.essentialPill}>
                <Text style={styles.essentialPillText}>{expense.currency}</Text>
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
                {expense.description || expense.notes || '—'}
              </Text>
              {expense.notes && expense.description && expense.notes !== expense.description && (
                <Text style={[styles.notesText, { color: Colors.ON_SURFACE_VARIANT }]}>
                  {expense.notes}
                </Text>
              )}
            </View>

            {/* ── Split Breakdown Card ── */}
            <View style={[styles.splitCard, Shadows.sm]}>
              <View style={styles.splitHeader}>
                <View>
                  <Text style={styles.splitTitle}>{t.expenseDetails.splitBreakdown}</Text>
                  <Text style={styles.splitSub}>
                    {beneficiaries.length}{' '}
                    {lang === 'fr' ? 'participant(s)' : 'participant(s)'}
                  </Text>
                </View>
                <Image
                  source={require('@/assets/images/Reglement.jpeg')}
                  style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>

              {beneficiaries.map((b, idx) => {
                const memberName =
                  [b.user?.firstName, b.user?.lastName].filter(Boolean).join(' ').trim() ||
                  'Member';
                const initials = getInitials(
                  b.user?.firstName,
                  b.user?.lastName,
                  memberName.slice(0, 2).toUpperCase() || 'SW'
                );
                const isPayer = b.userId === expense.paidById;
                const isCurrentUser = Boolean(currentUserId && b.userId === currentUserId);
                const netReceivable = Math.max(0, expense.amount - b.shareAmount);

                return (
                  <React.Fragment key={b.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <View
                      style={[
                        styles.splitMemberItem,
                        isCurrentUser && styles.splitMemberActive,
                      ]}
                    >
                      <View style={styles.splitMemberLeft}>
                        <View
                          style={[
                            styles.memberInitialsCircle,
                            {
                              backgroundColor: isCurrentUser
                                ? '#FFDDB8'
                                : isPayer
                                  ? Colors.PRIMARY_FIXED
                                  : Colors.SURFACE_CONTAINER_HIGH,
                            },
                          ]}
                        >
                          <Text style={styles.memberInitials}>{initials}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.nameBadgeRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {memberName}
                            </Text>
                            {isPayer && (
                              <View style={styles.payerBadge}>
                                <Text style={styles.payerBadgeText}>{t.expenseDetails.payer}</Text>
                              </View>
                            )}
                            {isCurrentUser && (
                              <View style={styles.yourShareBadge}>
                                <Text style={styles.yourShareBadgeText}>
                                  {t.expenseDetails.yourShare}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={
                              isPayer
                                ? styles.memberSubGreen
                                : isCurrentUser
                                  ? styles.memberSubAwaiting
                                  : styles.memberSub
                            }
                          >
                            {isPayer
                              ? `${t.expenseDetails.toReceive} +${formatMinorUnits(netReceivable, expense.currency)}`
                              : `${t.expenseDetails.owes} ${formatMinorUnits(b.shareAmount, expense.currency)}`}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.splitMemberRight}>
                        <Text
                          style={[
                            styles.memberAmount,
                            isCurrentUser && { color: Colors.PRIMARY },
                          ]}
                        >
                          {formatMinorUnits(b.shareAmount, expense.currency)}
                        </Text>
                        <Text
                          style={
                            isPayer
                              ? styles.paidCheckText
                              : isApproved
                                ? styles.approvedCheckText
                                : styles.pendingText
                          }
                        >
                          {isPayer
                            ? t.expenseDetails.paid
                            : isApproved
                              ? t.expenseDetails.approved
                              : isRejected
                                ? lang === 'fr'
                                  ? 'Rejetée'
                                  : 'Rejected'
                                : t.expenseDetails.pending}
                        </Text>
                      </View>
                    </View>
                  </React.Fragment>
                );
              })}
            </View>

            {/* ── Receipt & Proof ── */}
            <View style={[styles.receiptProofCard, Shadows.sm]}>
              <View style={styles.receiptProofHeader}>
                <View>
                  <Text style={styles.splitTitle}>{t.expenseDetails.receiptProof}</Text>
                  <Text style={styles.splitSub}>
                    {lang === 'fr' ? 'Justificatif de dépense' : 'Expense proof'}
                  </Text>
                </View>
                {resolvedReceiptUrl && (
                  <View style={styles.verifiedPhotoPill}>
                    <Text style={styles.verifiedPhotoText}>{t.expenseDetails.verifiedPhoto}</Text>
                  </View>
                )}
              </View>

              {resolvedReceiptUrl ? (
                <View style={styles.receiptProofBody}>
                  <View style={styles.receiptThumbSmall}>
                    <Image
                      source={{ uri: resolvedReceiptUrl }}
                      style={{ width: 40, height: 40, borderRadius: Radius.sm }}
                      resizeMode="cover"
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.receiptFileName} numberOfLines={1}>
                      {receiptNameFromUrl}
                    </Text>
                    <Text style={styles.receiptMeta}>{expense.idempotencyKey}</Text>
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
              ) : (
                <Text style={styles.notesText}>
                  {lang === 'fr' ? 'Aucun justificatif joint' : 'No receipt attached'}
                </Text>
              )}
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
                <Text style={styles.auditVal}>{formattedExpenseDate}</Text>
              </View>
              <View style={styles.auditRow}>
                <Text style={styles.auditKey}>{t.expenseDetails.syncedCloud}</Text>
                <Text style={styles.auditVal}>{formattedCreatedAt}</Text>
              </View>
              <View style={styles.auditRow}>
                <Text style={styles.auditKey}>{t.expenseDetails.idempotencyHash}</Text>
                <View style={styles.hashPill}>
                  <Text style={styles.hashText}>{expense.idempotencyKey}</Text>
                </View>
              </View>
            </View>

            {/* ── Owner/Creator Manage Actions (Edit & Delete) ── */}
            {canManageExpense && (
              <View style={[styles.manageCard, Shadows.sm]}>
                <Text style={styles.manageTitle}>
                  {lang === 'fr' ? 'Gérer cette dépense' : 'Manage Expense'}
                </Text>
                <View style={styles.manageRow}>
                  <Pressable
                    style={styles.manageEditBtn}
                    onPress={handleOpenEdit}
                    disabled={submitting}
                    accessibilityRole="button"
                  >
                    <Text style={styles.manageEditText}>
                      {lang === 'fr' ? 'Modifier' : 'Edit Expense'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.manageDeleteBtn}
                    onPress={handleDeleteExpense}
                    disabled={submitting}
                    accessibilityRole="button"
                  >
                    <Text style={styles.manageDeleteText}>
                      {lang === 'fr' ? 'Supprimer' : 'Delete'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Fixed Bottom Actions (OWNER/ADMIN & PENDING_APPROVAL only) ── */}
      {canDecide && expense && (
        <View
          style={[
            styles.bottomActionBar,
            Shadows.lg,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          <Pressable
            style={[styles.rejectBtn, isRejected && styles.rejectBtnActive]}
            onPress={() => handleDecision('REJECTED')}
            disabled={submitting}
            accessibilityLabel={t.expenseDetails.rejectBtn}
          >
            <Text style={styles.rejectBtnText}>{t.expenseDetails.rejectBtn}</Text>
          </Pressable>

          <Pressable
            style={[styles.approveBtn, isApproved && styles.approveBtnActive, Shadows.md]}
            onPress={() => handleDecision('APPROVED')}
            disabled={submitting}
            accessibilityLabel={t.expenseDetails.approveBtn}
          >
            <Text style={styles.approveBtnText}>
              {t.expenseDetails.approveBtn} (
              {formatMinorUnits(myShare?.shareAmount ?? expense.amount, expense.currency)})
            </Text>
          </Pressable>
        </View>
      )}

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
              <Text style={styles.modalTitle} numberOfLines={1}>
                {receiptNameFromUrl || t.expenseDetails.receiptProof}
              </Text>
              <Pressable onPress={() => setReceiptModalVisible(false)}>
                <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.receiptMockView}>
              {resolvedReceiptUrl ? (
                <Image
                  source={{ uri: resolvedReceiptUrl }}
                  style={styles.receiptFullImg}
                  resizeMode="contain"
                />
              ) : null}
              <Text style={styles.mockReceiptTitle}>
                {expense?.description || categoryTitle}
              </Text>
              <Text style={styles.mockReceiptTotal}>
                {expense ? formatMinorUnits(expense.amount, expense.currency) : ''}
              </Text>
              <Text style={styles.mockReceiptDate}>{formattedExpenseDate}</Text>
              <Text style={styles.mockReceiptHash}>{expense?.idempotencyKey || ''}</Text>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Edit Expense Modal ── */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.editModalCard, Shadows.lg]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {lang === 'fr' ? 'Modifier la dépense' : 'Edit Expense'}
              </Text>
              <Pressable onPress={() => setEditModalVisible(false)}>
                <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                  {lang === 'fr' ? 'Fermer' : 'Close'}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: Spacing.sm }}
            >
              <Text style={styles.editFieldLabel}>
                {t.addExpense.amountLabel} ({expense?.currency || 'USD'})
              </Text>
              <TextInput
                style={styles.editInput}
                value={editAmountInput}
                onChangeText={setEditAmountInput}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.editFieldLabel}>{t.addExpense.noteLabel}</Text>
              <TextInput
                style={styles.editInput}
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder={t.addExpense.notePlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />

              {categories.length > 0 && (
                <>
                  <Text style={styles.editFieldLabel}>{t.addExpense.category}</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.editCatRow}
                  >
                    {categories.map((cat) => {
                      const active = editCategoryId === cat.id;
                      const label =
                        (lang === 'fr' ? cat.nameFr : cat.nameEn) || cat.name;
                      return (
                        <Pressable
                          key={cat.id}
                          style={[
                            styles.editCatChip,
                            active && styles.editCatChipActive,
                          ]}
                          onPress={() => setEditCategoryId(cat.id)}
                        >
                          <Text
                            style={[
                              styles.editCatChipText,
                              active && styles.editCatChipTextActive,
                            ]}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.editFieldLabel}>
                {lang === 'fr' ? 'Notes supplémentaires' : 'Additional Notes'}
              </Text>
              <TextInput
                style={styles.editInput}
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder={lang === 'fr' ? 'Notes facultatives' : 'Optional notes'}
                placeholderTextColor={Colors.OUTLINE}
              />

              <Text style={styles.editFieldLabel}>{t.addExpense.receiptLabel}</Text>
              <View style={styles.editReceiptRow}>
                <Pressable
                  style={styles.editReceiptBtn}
                  onPress={handlePickEditReceipt}
                >
                  <Text style={styles.editReceiptBtnText}>
                    {editReceiptUri
                      ? lang === 'fr'
                        ? 'Changer la photo'
                        : 'Replace Receipt'
                      : lang === 'fr'
                        ? 'Joindre une photo'
                        : 'Attach Receipt'}
                  </Text>
                </Pressable>
                {editReceiptUri && (
                  <Pressable
                    style={styles.editClearReceiptBtn}
                    onPress={() => {
                      setEditReceiptUri(null);
                      setEditReceiptName('');
                    }}
                  >
                    <Text style={styles.editClearReceiptText}>
                      {lang === 'fr' ? 'Retirer' : 'Remove'}
                    </Text>
                  </Pressable>
                )}
              </View>
              {editReceiptName ? (
                <Text style={styles.editReceiptMeta} numberOfLines={1}>
                  {editReceiptName}
                </Text>
              ) : null}
            </ScrollView>

            <View style={styles.editFooterRow}>
              <Pressable
                style={styles.editCancelBtn}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.editCancelText}>
                  {t.contributionsScreen.cancelBtn}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.editSaveBtn, submitting && { opacity: 0.65 }]}
                onPress={handleSaveEdit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={Colors.ON_PRIMARY} />
                ) : (
                  <Text style={styles.editSaveText}>
                    {t.personalWalletScreen.saveBtn}
                  </Text>
                )}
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
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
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
  receiptFullImg: {
    width: '100%',
    height: 220,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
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
  manageCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  manageTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  manageRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  manageEditBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageEditText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  manageDeleteBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.ERROR_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageDeleteText: {
    ...Typography.labelMd,
    color: Colors.ON_ERROR_CONTAINER,
    fontWeight: '700',
  },
  editModalCard: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  editFieldLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
  },
  editInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  editCatRow: {
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  editCatChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  editCatChipActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderColor: Colors.PRIMARY,
  },
  editCatChipText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  editCatChipTextActive: {
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  editReceiptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  editReceiptBtn: {
    flex: 1,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.PRIMARY_FIXED_DIM,
  },
  editReceiptBtnText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  editClearReceiptBtn: {
    paddingHorizontal: Spacing.md,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.ERROR_CONTAINER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editClearReceiptText: {
    ...Typography.labelSm,
    color: Colors.ON_ERROR_CONTAINER,
    fontWeight: '700',
  },
  editReceiptMeta: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  editFooterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  editCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCancelText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '700',
  },
  editSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editSaveText: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
});
