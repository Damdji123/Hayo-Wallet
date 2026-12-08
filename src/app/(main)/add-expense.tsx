import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth, useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { useOfflineSync } from '@/context/offline-sync-context';
import { ApiError, generateIdempotencyKey } from '@/services/api';
import {
  CategoryRecord,
  GroupDetailsResponse,
  GroupMemberRecord,
  GroupRecord,
  categoriesApi,
  expensesApi,
  groupsApi,
  uploadsApi,
  usersApi,
} from '@/services/backend';
import { isOfflineNetworkError, offlineCache } from '@/services/offline-queue';
import { getCategoryImage, getGroupImage, getInitials } from '@/utils/asset-helpers';
import { RateLimiter } from '@/utils/rate-limiter';

export default function AddExpenseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ groupId?: string | string[]; mode?: string | string[] }>();
  const paramGroupId = Array.isArray(params.groupId) ? params.groupId[0] : params.groupId;
  const paramMode = Array.isArray(params.mode) ? params.mode[0] : params.mode;

  const { lang, setLang, t } = useLanguage();
  const { userId: authUserId } = useAuth();
  const { user } = useUser();
  const { enqueueOperation, markOffline, markOnline } = useOfflineSync();
  const { currency, formatMinorUnits, fromMinorUnits, toMinorUnits, openCurrencySelector } =
    useCurrency();

  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupDetails, setGroupDetails] = useState<GroupDetailsResponse | null>(null);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>(user?.fullName || 'You');
  const [selectedPayerId, setSelectedPayerId] = useState<string | null>(null);
  const [selectedBeneficiaryIds, setSelectedBeneficiaryIds] = useState<string[]>([]);
  const [customSplitInputs, setCustomSplitInputs] = useState<Record<string, string>>({});

  const [rawAmount, setRawAmount] = useState('');
  const [showGroupPicker, setShowGroupPicker] = useState(false);
  const [showPayerPicker, setShowPayerPicker] = useState(false);
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal');
  const [note, setNote] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptMimeType, setReceiptMimeType] = useState('image/jpeg');
  const [receiptSizeKb, setReceiptSizeKb] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const lastParamKeyRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [groupsSettled, meSettled, catsSettled] = await Promise.allSettled([
            groupsApi.list(),
            usersApi.getMe(),
            categoriesApi.list({ type: 'EXPENSE' }),
          ]);
          if (!active) return;

          const anyOnlineSuccess =
            groupsSettled.status === 'fulfilled' ||
            meSettled.status === 'fulfilled' ||
            catsSettled.status === 'fulfilled';

          const anyNetworkFailure =
            (groupsSettled.status === 'rejected' &&
              isOfflineNetworkError(groupsSettled.reason)) ||
            (meSettled.status === 'rejected' &&
              isOfflineNetworkError(meSettled.reason)) ||
            (catsSettled.status === 'rejected' &&
              isOfflineNetworkError(catsSettled.reason));

          let groupsRes =
            groupsSettled.status === 'fulfilled' ? groupsSettled.value : null;
          let meRes: {
            id: string;
            firstName: string | null;
            lastName: string | null;
            email?: string;
          } | null = meSettled.status === 'fulfilled' ? meSettled.value : null;
          let catsRes =
            catsSettled.status === 'fulfilled' ? catsSettled.value : null;

          if (anyOnlineSuccess && !anyNetworkFailure) {
            markOnline();
            if (authUserId) {
              void offlineCache.writeCache(authUserId, 'add_expense_init', {
                groups: groupsRes ?? [],
                me: meRes
                  ? {
                      id: meRes.id,
                      firstName: meRes.firstName,
                      lastName: meRes.lastName,
                      email: meRes.email,
                    }
                  : null,
                categories: catsRes ?? [],
              });
            }
          } else if (anyNetworkFailure) {
            markOffline();
            if (authUserId) {
              const cachedInit = await offlineCache.readCache<{
                groups?: GroupRecord[];
                me?: {
                  id: string;
                  firstName: string | null;
                  lastName: string | null;
                  email?: string;
                } | null;
                categories?: CategoryRecord[];
              }>(authUserId, 'add_expense_init');
              if (!active) return;
              if (cachedInit) {
                if (!groupsRes && Array.isArray(cachedInit.groups)) {
                  groupsRes = cachedInit.groups;
                }
                if (!meRes && cachedInit.me) {
                  meRes = cachedInit.me;
                }
                if (!catsRes && Array.isArray(cachedInit.categories)) {
                  catsRes = cachedInit.categories;
                }
              }
            }
          }

          const resolvedGroups = groupsRes ?? [];
          const resolvedCats = catsRes ?? [];

          setGroups(resolvedGroups);
          if (meRes) {
            setCurrentUserId(meRes.id);
            const resolvedName =
              [meRes.firstName, meRes.lastName].filter(Boolean).join(' ').trim() ||
              meRes.email ||
              user?.fullName ||
              'You';
            setCurrentUserName(resolvedName);
            setSelectedPayerId((prev) => prev || meRes.id);
          }

          setCategories((prev) => (resolvedCats.length > 0 ? resolvedCats : prev));
          setSelectedCategoryId((prev) => prev || resolvedCats[0]?.id || null);

          const paramKey = `${paramMode || ''}:${paramGroupId || ''}`;
          if (lastParamKeyRef.current !== paramKey) {
            lastParamKeyRef.current = paramKey;
            if (paramMode === 'personal') {
              setSelectedGroupId(null);
            } else if (
              paramGroupId &&
              resolvedGroups.some((g) => g.id === paramGroupId)
            ) {
              setSelectedGroupId(paramGroupId);
            } else {
              setSelectedGroupId(resolvedGroups[0]?.id ?? null);
            }
          }
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [authUserId, markOffline, markOnline, paramGroupId, paramMode, user?.fullName])
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const applyGroupDetails = (
        details: GroupDetailsResponse,
        groupCats: CategoryRecord[],
      ) => {
        setGroupDetails(details);
        const activeMembersList = details.members.filter(
          (m) => m.status === 'ACTIVE',
        );
        const meInGroup = activeMembersList.find(
          (m) => m.userId === currentUserId,
        );
        setSelectedPayerId(
          meInGroup?.userId || activeMembersList[0]?.userId || currentUserId,
        );
        setSelectedBeneficiaryIds(activeMembersList.map((m) => m.userId));
        setCustomSplitInputs({});
        setCategories(groupCats);
        setSelectedCategoryId((prev) =>
          prev && groupCats.some((c) => c.id === prev)
            ? prev
            : groupCats[0]?.id || null,
        );
      };

      if (selectedGroupId) {
        try {
          const [details, groupCats] = await Promise.all([
            groupsApi.getDetails(selectedGroupId),
            categoriesApi.list({ groupId: selectedGroupId, type: 'EXPENSE' }),
          ]);
          if (!active) return;

          markOnline();
          if (authUserId) {
            void offlineCache.writeCache(
              authUserId,
              `group_detail_${selectedGroupId}`,
              { details, groupCats },
            );
          }
          applyGroupDetails(details, groupCats);
        } catch (err) {
          if (!active) return;
          if (isOfflineNetworkError(err)) {
            markOffline();
            if (authUserId) {
              const cachedGroup = await offlineCache.readCache<{
                details?: GroupDetailsResponse;
                groupCats?: CategoryRecord[];
              }>(authUserId, `group_detail_${selectedGroupId}`);
              if (!active) return;
              if (cachedGroup?.details) {
                applyGroupDetails(
                  cachedGroup.details,
                  cachedGroup.groupCats || [],
                );
                return;
              }
            }
          }
          setGroupDetails(null);
        }
      } else {
        setGroupDetails(null);
        setSelectedBeneficiaryIds([]);
        setCustomSplitInputs({});
        setSelectedPayerId(currentUserId);
        try {
          const personalCats = await categoriesApi.list({ type: 'EXPENSE' });
          if (!active) return;
          markOnline();
          setCategories(personalCats);
          setSelectedCategoryId((prev) =>
            prev && personalCats.some((c) => c.id === prev)
              ? prev
              : personalCats[0]?.id || null,
          );
        } catch (err) {
          if (isOfflineNetworkError(err)) {
            markOffline();
          }
          // Keep existing category fallback list if already loaded
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [authUserId, currentUserId, markOffline, markOnline, selectedGroupId]);

  const selectedGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const activeCurrency = selectedGroup?.baseCurrency || currency.code;
  const activeMembers = (groupDetails?.members || []).filter((m) => m.status === 'ACTIVE');
  const selectedCategory = categories.find((c) => c.id === selectedCategoryId) || categories[0] || null;

  const getCategoryLabel = (cat: CategoryRecord | null) => {
    if (!cat) return t.addExpense.other;
    return lang === 'fr' ? cat.nameFr || cat.name : cat.nameEn || cat.name;
  };

  const getMemberLabel = (member: GroupMemberRecord) => {
    const base =
      [member.user.firstName, member.user.lastName].filter(Boolean).join(' ').trim() ||
      member.user.email ||
      'Member';
    if (currentUserId && member.userId === currentUserId) {
      return `${base} (${lang === 'fr' ? 'Vous' : 'You'})`;
    }
    return base;
  };

  const selectedPayerMember = activeMembers.find((m) => m.userId === selectedPayerId) || null;
  const payerDisplayName = selectedGroupId
    ? selectedPayerMember
      ? getMemberLabel(selectedPayerMember)
      : currentUserName
    : `${currentUserName} (${lang === 'fr' ? 'Vous' : 'You'})`;

  const selectedMembers = activeMembers.filter((m) =>
    selectedBeneficiaryIds.includes(m.userId)
  );
  const splitCount = selectedMembers.length;

  const numericAmount = parseFloat(rawAmount.replace(/[^0-9.]/g, '')) || 0;
  const amountMinor = numericAmount > 0 ? toMinorUnits(numericAmount, activeCurrency) : 0;
  const perPersonMinor = splitCount > 0 ? Math.round(amountMinor / splitCount) : 0;

  const customAllocatedMinor = selectedMembers.reduce((sum, m) => {
    const val = parseFloat((customSplitInputs[m.userId] || '').replace(/[^0-9.]/g, '')) || 0;
    return sum + (val > 0 ? toMinorUnits(val, activeCurrency) : 0);
  }, 0);
  const customDiffMinor = amountMinor - customAllocatedMinor;

  const todayFormatted = new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleQuickAdd = (value: number) => {
    setRawAmount(String(numericAmount + value));
  };

  const toggleBeneficiary = (userId: string) => {
    setSelectedBeneficiaryIds((prev) => {
      if (prev.includes(userId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== userId);
      }
      return [...prev, userId];
    });
  };

  const handleSwitchSplitType = (nextType: 'equal' | 'custom') => {
    setSplitType(nextType);
    if (nextType === 'custom' && selectedMembers.length > 0) {
      const nextMap: Record<string, string> = {};
      if (amountMinor > 0) {
        const count = selectedMembers.length;
        const baseShare = Math.floor(amountMinor / count);
        selectedMembers.forEach((m, idx) => {
          const shareMinor =
            idx === count - 1 ? amountMinor - baseShare * (count - 1) : baseShare;
          nextMap[m.userId] = String(fromMinorUnits(shareMinor, activeCurrency));
        });
      } else {
        selectedMembers.forEach((m) => {
          nextMap[m.userId] = customSplitInputs[m.userId] || '';
        });
      }
      setCustomSplitInputs(nextMap);
    }
  };

  const applyPickedAsset = (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
      showToast(t.completeProfile.toastImageError);
      return;
    }
    setReceiptUri(asset.uri);
    setReceiptFileName(asset.fileName || 'Receipt_attached.jpg');
    setReceiptMimeType(asset.mimeType || 'image/jpeg');
    setReceiptSizeKb(Math.round((asset.fileSize || 150000) / 1024));
    showToast(lang === 'fr' ? 'Reçu joint avec succès !' : 'Receipt attached successfully!');
  };

  const pickReceiptImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(
          lang === 'fr'
            ? 'Permission requise pour la galerie.'
            : 'Permission required to access photos.'
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        applyPickedAsset(res.assets[0]);
      }
    } catch {
      showToast(lang === 'fr' ? 'Erreur lors du choix du reçu.' : 'Could not attach receipt.');
    }
  };

  const takeReceiptPhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showToast(
          lang === 'fr'
            ? 'Permission requise pour la caméra.'
            : 'Permission required to access camera.'
        );
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        applyPickedAsset(res.assets[0]);
      }
    } catch {
      showToast(
        lang === 'fr'
          ? 'Impossible de prendre une photo.'
          : 'Could not capture receipt photo.'
      );
    }
  };

  const handleAttachReceiptPress = () => {
    if (Platform.OS === 'web') {
      void pickReceiptImage();
      return;
    }
    Alert.alert(
      t.addExpense.receiptLabel,
      lang === 'fr'
        ? 'Choisissez comment joindre votre reçu'
        : 'Choose how to attach your receipt',
      [
        {
          text: lang === 'fr' ? 'Prendre une photo' : 'Take Photo',
          onPress: () => void takeReceiptPhoto(),
        },
        {
          text: lang === 'fr' ? 'Photothèque' : 'Photo Library',
          onPress: () => void pickReceiptImage(),
        },
        {
          text: t.contributionsScreen.cancelBtn,
          style: 'cancel',
        },
      ]
    );
  };

  const handleSaveExpense = async () => {
    if (isSubmitting) return;

    if (amountMinor < 1) {
      showToast(t.addExpense.toastAmountError);
      return;
    }

    if (!selectedCategory) {
      showToast(
        lang === 'fr'
          ? 'Veuillez sélectionner une catégorie.'
          : 'Please select an expense category.'
      );
      return;
    }

    let beneficiariesPayload: Array<{ userId: string; shareAmount?: number }> | undefined;
    if (selectedGroupId) {
      if (selectedMembers.length === 0) {
        showToast(
          lang === 'fr'
            ? 'Sélectionnez au moins un participant.'
            : 'Select at least one participant.'
        );
        return;
      }

      if (splitType === 'equal') {
        beneficiariesPayload = selectedMembers.map((m) => ({ userId: m.userId }));
      } else {
        const mapped = selectedMembers.map((m) => {
          const val = parseFloat((customSplitInputs[m.userId] || '').replace(/[^0-9.]/g, '')) || 0;
          return {
            userId: m.userId,
            shareAmount: val > 0 ? toMinorUnits(val, activeCurrency) : 0,
          };
        });
        if (mapped.some((b) => b.shareAmount < 1)) {
          showToast(
            lang === 'fr'
              ? 'Chaque part personnalisée doit être supérieure à 0.'
              : 'Every custom share must be greater than 0.'
          );
          return;
        }
        const sumShares = mapped.reduce((acc, b) => acc + b.shareAmount, 0);
        if (sumShares !== amountMinor) {
          showToast(
            lang === 'fr'
              ? `Le total des parts doit être égal à ${formatMinorUnits(amountMinor, activeCurrency)}.`
              : `Custom split shares must equal ${formatMinorUnits(amountMinor, activeCurrency)}.`
          );
          return;
        }
        beneficiariesPayload = mapped;
      }
    }

    // Rate Limiting check
    const rateCheck = RateLimiter.check('add_expense');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(
          t.addExpense.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds))
        );
      } else {
        showToast(t.signIn.rateLimitWarning);
      }
      return;
    }

    setIsSubmitting(true);
    RateLimiter.record('add_expense', true);

    const idempotencyKey = generateIdempotencyKey('idem_exp');
    const expenseDate = new Date().toISOString();
    const catLabel = getCategoryLabel(selectedCategory);
    const description = note.trim() || catLabel;
    const notesVal = note.trim() || undefined;
    const paidById =
      selectedGroupId && selectedPayerId ? selectedPayerId : undefined;
    let uploadedReceiptUrl: string | undefined =
      receiptUri && /^(https?:\/\/|\/uploads\/)/i.test(receiptUri)
        ? receiptUri
        : undefined;

    try {
      if (receiptUri && !uploadedReceiptUrl) {
        const uploaded = await uploadsApi.uploadReceipt({
          uri: receiptUri,
          name: receiptFileName || undefined,
          mimeType: receiptMimeType || undefined,
        });
        uploadedReceiptUrl = uploaded.url;
      }

      const created = await expensesApi.create({
        groupId: selectedGroupId || undefined,
        categoryId: selectedCategory.id,
        amount: amountMinor,
        currency: activeCurrency,
        description,
        expenseDate,
        receiptUrl: uploadedReceiptUrl,
        paidById,
        notes: notesVal,
        idempotencyKey,
        beneficiaries: beneficiariesPayload,
      });

      markOnline();
      showToast(t.addExpense.toastSuccess);
      setTimeout(() => {
        router.replace(`/(main)/expense-details?expenseId=${created.id}` as any);
      }, 500);
    } catch (err) {
      if (isOfflineNetworkError(err) && authUserId) {
        await enqueueOperation({
          operationId: `sync_${idempotencyKey}`,
          entityType: 'EXPENSE',
          label: description,
          amountMinor,
          currency: activeCurrency,
          payload: {
            ...(selectedGroupId ? { groupId: selectedGroupId } : {}),
            categoryId: selectedCategory.id,
            amount: amountMinor,
            currency: activeCurrency,
            description,
            expenseDate,
            ...(uploadedReceiptUrl ? { receiptUrl: uploadedReceiptUrl } : {}),
            ...(paidById ? { paidById } : {}),
            ...(notesVal ? { notes: notesVal } : {}),
            idempotencyKey,
            ...(beneficiariesPayload
              ? { beneficiaries: beneficiariesPayload }
              : {}),
          },
          ...(receiptUri && !uploadedReceiptUrl
            ? {
                pendingReceiptFile: {
                  uri: receiptUri,
                  name: receiptFileName || undefined,
                  mimeType: receiptMimeType || undefined,
                },
              }
            : {}),
        });

        showToast(
          lang === 'fr'
            ? 'Hors ligne : dépense enregistrée dans la file de synchronisation.'
            : 'Offline: expense saved to sync queue.',
        );
        setTimeout(() => {
          router.replace('/(main)/dashboard' as any);
        }, 700);
        return;
      }

      showToast(
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible d’enregistrer la dépense.'
            : 'Unable to record expense.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityLabel={t.addExpense.backAria}
        >
          <Text style={styles.backBtnText}>{t.common.back}</Text>
        </Pressable>

        <View style={styles.headerTitleRow}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.headerTitle}>{t.addExpense.title}</Text>
        </View>

        <View style={styles.headerRight}>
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
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Title Banner ── */}
          <View style={styles.titleBanner}>
            <View>
              <View style={styles.badgePill}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 12, height: 12, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.badgePillText}>{t.addExpense.badge}</Text>
              </View>
              <Text style={styles.bannerHeading}>
                {t.addExpense.title}{' '}
                <Text style={{ color: Colors.ON_SURFACE_VARIANT, fontSize: 16 }}>
                  {lang === 'en' ? '/ Dépense' : '/ Expense'}
                </Text>
              </Text>
            </View>
            <Pressable style={styles.closeIconBtn} onPress={() => router.back()}>
              <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                {lang === 'fr' ? 'Fermer' : 'Close'}
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={Colors.PRIMARY} />
            </View>
          ) : (
            <>
              {/* ── Amount Input Card ── */}
              <View style={[styles.amountCard, Shadows.sm]}>
                <View style={styles.amountHeaderRow}>
                  <Text style={styles.amountLabel}>{t.addExpense.amountLabel}</Text>

                  <Pressable
                    style={styles.currencyBadgeBtn}
                    onPress={selectedGroup ? undefined : openCurrencySelector}
                    accessibilityLabel="Active currency"
                  >
                    <View style={styles.currencyGreenDot} />
                    <Text style={styles.currencyBadgeText}>
                      {activeCurrency}
                      {selectedGroup
                        ? lang === 'fr'
                          ? ' (Devise du groupe)'
                          : ' (Group base)'
                        : ` (${currency.name})`}
                    </Text>
                    {!selectedGroup && (
                      <Text style={{ fontSize: 10, color: Colors.PRIMARY }}>▼</Text>
                    )}
                  </Pressable>
                </View>

                <View style={styles.amountDisplayRow}>
                  <Text style={styles.amountCurrencyPrefix}>{activeCurrency}</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={rawAmount}
                    onChangeText={setRawAmount}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={Colors.OUTLINE}
                  />
                  {rawAmount.length > 0 && (
                    <Pressable onPress={() => setRawAmount('')} style={styles.clearBtn}>
                      <Text style={{ fontSize: 13, color: Colors.OUTLINE, fontWeight: '700' }}>
                        {lang === 'fr' ? 'Effacer' : 'Clear'}
                      </Text>
                    </Pressable>
                  )}
                </View>

                {/* Quick Add Chips */}
                <View style={styles.quickAddRow}>
                  <Text style={styles.quickAddLabel}>{t.addExpense.quickAdd}</Text>
                  <Pressable style={styles.quickAddChip} onPress={() => handleQuickAdd(10000)}>
                    <Text style={styles.quickAddChipText}>+10k</Text>
                  </Pressable>
                  <Pressable style={styles.quickAddChip} onPress={() => handleQuickAdd(50000)}>
                    <Text style={styles.quickAddChipText}>+50k</Text>
                  </Pressable>
                  <Pressable style={styles.quickAddChip} onPress={() => handleQuickAdd(100000)}>
                    <Text style={styles.quickAddChipText}>+100k</Text>
                  </Pressable>
                </View>
              </View>

              {/* ── Wallet Group Selector ── */}
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>{t.addExpense.walletGroup}</Text>
                <Pressable
                  style={[styles.groupSelectorCard, Shadows.sm]}
                  onPress={() => setShowGroupPicker((v) => !v)}
                >
                  <View style={styles.groupCardLeft}>
                    <View style={styles.groupIconCircle}>
                      <Image
                        source={
                          selectedGroup
                            ? getGroupImage(selectedGroup.type)
                            : require('@/assets/images/salaire.jpeg')
                        }
                        style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                        resizeMode="contain"
                      />
                    </View>
                    <View>
                      <Text style={styles.groupNameText}>
                        {selectedGroup
                          ? selectedGroup.name
                          : lang === 'fr'
                            ? 'Portefeuille personnel'
                            : 'Personal Wallet'}
                      </Text>
                      <Text style={styles.groupMetaText}>
                        {selectedGroup
                          ? `${activeMembers.length || selectedGroup.memberCount || 1} ${lang === 'fr' ? 'membres actifs' : 'members active'} • ${selectedGroup.baseCurrency}`
                          : lang === 'fr'
                            ? 'Grand livre personnel'
                            : 'Personal standalone ledger'}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 14, color: Colors.ON_SURFACE_VARIANT }}>▼</Text>
                </Pressable>

                {showGroupPicker && (
                  <View style={[styles.dropdownList, Shadows.md]}>
                    <Pressable
                      style={[
                        styles.dropdownItem,
                        selectedGroupId === null && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedGroupId(null);
                        setShowGroupPicker(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>
                        {lang === 'fr'
                          ? 'Portefeuille personnel / Personal Wallet'
                          : 'Personal Wallet / Portefeuille personnel'}
                      </Text>
                      {selectedGroupId === null && (
                        <Text style={{ color: Colors.PRIMARY, fontWeight: '700' }}>●</Text>
                      )}
                    </Pressable>

                    {groups.map((g) => (
                      <Pressable
                        key={g.id}
                        style={[
                          styles.dropdownItem,
                          selectedGroupId === g.id && styles.dropdownItemActive,
                        ]}
                        onPress={() => {
                          setSelectedGroupId(g.id);
                          setShowGroupPicker(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>
                          {g.name} ({g.baseCurrency})
                        </Text>
                        {selectedGroupId === g.id && (
                          <Text style={{ color: Colors.PRIMARY, fontWeight: '700' }}>●</Text>
                        )}
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>

              {/* ── Expense Category Grid ── */}
              <View style={styles.fieldBlock}>
                <View style={styles.categoryHeaderRow}>
                  <Text style={styles.fieldLabel}>{t.addExpense.category}</Text>
                  <Text style={styles.selectedCategoryMeta}>
                    {t.addExpense.selected}: {getCategoryLabel(selectedCategory)}
                  </Text>
                </View>

                <View style={styles.categoryGrid}>
                  {categories.map((cat) => {
                    const isSelected = selectedCategory?.id === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        style={[
                          styles.categoryTile,
                          isSelected && styles.categoryTileActive,
                          Shadows.sm,
                        ]}
                        onPress={() => setSelectedCategoryId(cat.id)}
                      >
                        <Image
                          source={getCategoryImage(cat.icon || cat.name)}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: Radius.xs,
                            marginBottom: Spacing.xs,
                          }}
                          resizeMode="contain"
                        />
                        <Text
                          style={[
                            styles.categoryLabel,
                            isSelected && styles.categoryLabelActive,
                          ]}
                          numberOfLines={2}
                        >
                          {getCategoryLabel(cat)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* ── Date & Paid By Row ── */}
              <View style={styles.twoColRow}>
                <View style={[styles.twoColItem, Shadows.sm]}>
                  <View style={styles.twoColHeader}>
                    <Text style={styles.twoColLabel}>{t.addExpense.dateLabel}</Text>
                    <Text style={styles.todayPill}>{t.addExpense.today}</Text>
                  </View>
                  <View style={styles.twoColValueRow}>
                    <Image
                      source={require('@/assets/images/depense.png')}
                      style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
                      resizeMode="cover"
                    />
                    <Text style={styles.twoColValueText}>{todayFormatted}</Text>
                  </View>
                </View>

                <Pressable
                  style={[styles.twoColItem, Shadows.sm]}
                  onPress={() => {
                    if (selectedGroupId && activeMembers.length > 1) {
                      setShowPayerPicker((v) => !v);
                    }
                  }}
                >
                  <View style={styles.twoColHeader}>
                    <Text style={styles.twoColLabel}>{t.addExpense.paidBy}</Text>
                    {selectedGroupId && activeMembers.length > 1 && (
                      <Text style={{ fontSize: 10, color: Colors.PRIMARY }}>▼</Text>
                    )}
                  </View>
                  <View style={styles.twoColValueRow}>
                    <View style={styles.miniAvatar}>
                      <Image
                        source={require('@/assets/images/profile.jpeg')}
                        style={{ width: 18, height: 18, borderRadius: Radius.full }}
                        resizeMode="cover"
                      />
                    </View>
                    <Text style={styles.twoColValueText} numberOfLines={1}>
                      {payerDisplayName}
                    </Text>
                  </View>
                </Pressable>
              </View>

              {showPayerPicker && selectedGroupId && activeMembers.length > 1 && (
                <View style={[styles.dropdownList, Shadows.md]}>
                  {activeMembers.map((m) => (
                    <Pressable
                      key={m.id}
                      style={[
                        styles.dropdownItem,
                        selectedPayerId === m.userId && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedPayerId(m.userId);
                        setShowPayerPicker(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{getMemberLabel(m)}</Text>
                      {selectedPayerId === m.userId && (
                        <Text style={{ color: Colors.PRIMARY, fontWeight: '700' }}>●</Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}

              {/* ── Split Allocation Card (Group Expenses) ── */}
              {selectedGroupId !== null && (
                <View style={[styles.splitCard, Shadows.sm]}>
                  <View style={styles.splitHeaderRow}>
                    <Text style={styles.fieldLabel}>{t.addExpense.splitAllocation}</Text>
                    <View style={styles.splitBadge}>
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: Colors.SECONDARY,
                          marginRight: 4,
                        }}
                      />
                      <Text style={styles.splitBadgeText}>
                        {splitCount} {lang === 'fr' ? 'participants' : 'members'}
                      </Text>
                    </View>
                  </View>

                  {/* Participant Selector Chips */}
                  {activeMembers.length > 0 && (
                    <View style={styles.memberChipsWrap}>
                      {activeMembers.map((m) => {
                        const included = selectedBeneficiaryIds.includes(m.userId);
                        return (
                          <Pressable
                            key={m.id}
                            style={[styles.memberChip, included && styles.memberChipActive]}
                            onPress={() => toggleBeneficiary(m.userId)}
                          >
                            <Text
                              style={[
                                styles.memberChipText,
                                included && styles.memberChipTextActive,
                              ]}
                            >
                              {getMemberLabel(m)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  {/* Segment Toggle */}
                  <View style={styles.splitSegmentWrap}>
                    <Pressable
                      style={[
                        styles.splitSegmentBtn,
                        splitType === 'equal' && styles.splitSegmentActive,
                      ]}
                      onPress={() => handleSwitchSplitType('equal')}
                    >
                      <Text
                        style={[
                          styles.splitSegmentText,
                          splitType === 'equal' && styles.splitSegmentTextActive,
                        ]}
                      >
                        {t.addExpense.equalSplit}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[
                        styles.splitSegmentBtn,
                        splitType === 'custom' && styles.splitSegmentActive,
                      ]}
                      onPress={() => handleSwitchSplitType('custom')}
                    >
                      <Text
                        style={[
                          styles.splitSegmentText,
                          splitType === 'custom' && styles.splitSegmentTextActive,
                        ]}
                      >
                        {t.addExpense.customSplit}
                      </Text>
                    </Pressable>
                  </View>

                  {splitType === 'equal' ? (
                    <View style={styles.splitCalculatedRow}>
                      <View style={styles.memberAvatarStack}>
                        {selectedMembers.slice(0, 4).map((m, idx) => (
                          <View
                            key={m.id}
                            style={[
                              styles.stackCircle,
                              { left: idx * 18, zIndex: 4 - idx, backgroundColor: Colors.PRIMARY_FIXED },
                            ]}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '700', color: Colors.PRIMARY_DARK }}>
                              {getInitials(m.user.firstName, m.user.lastName, 'SW')}
                            </Text>
                          </View>
                        ))}
                      </View>

                      <View style={styles.splitCalculatedTextCol}>
                        <Text style={styles.splitAmountText}>
                          {formatMinorUnits(perPersonMinor, activeCurrency)}
                        </Text>
                        <Text style={styles.splitEachText}>
                          {t.addExpense.each} ({splitCount})
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.customSplitList}>
                      {selectedMembers.map((m) => (
                        <View key={m.id} style={styles.customSplitRow}>
                          <Text style={styles.customSplitName} numberOfLines={1}>
                            {getMemberLabel(m)}
                          </Text>
                          <TextInput
                            style={styles.customSplitInput}
                            value={customSplitInputs[m.userId] || ''}
                            onChangeText={(txt) =>
                              setCustomSplitInputs((prev) => ({ ...prev, [m.userId]: txt }))
                            }
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={Colors.OUTLINE}
                          />
                        </View>
                      ))}
                      <Text
                        style={[
                          styles.customDiffText,
                          customDiffMinor !== 0 && { color: Colors.ERROR },
                        ]}
                      >
                        {customDiffMinor === 0
                          ? lang === 'fr'
                            ? 'Répartition équilibrée'
                            : 'Shares balanced'
                          : lang === 'fr'
                            ? `Écart restant : ${formatMinorUnits(customDiffMinor, activeCurrency)}`
                            : `Remaining difference: ${formatMinorUnits(customDiffMinor, activeCurrency)}`}
                      </Text>
                    </View>
                  )}
                </View>
              )}

              {/* ── Note / Merchant ── */}
              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>{t.addExpense.noteLabel}</Text>
                <View style={[styles.noteInputWrap, Shadows.sm]}>
                  <Image
                    source={require('@/assets/images/depense.png')}
                    style={{ width: 14, height: 14, borderRadius: 7, marginRight: 8 }}
                    resizeMode="cover"
                  />
                  <TextInput
                    style={styles.noteInput}
                    value={note}
                    onChangeText={setNote}
                    placeholder={t.addExpense.notePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                  />
                </View>
              </View>

              {/* ── Receipt Proof Attachment ── */}
              <View style={styles.fieldBlock}>
                <View style={styles.receiptHeaderRow}>
                  <Text style={styles.fieldLabel}>{t.addExpense.receiptLabel}</Text>
                  {receiptUri && (
                    <View style={styles.fileReadyPill}>
                      <Image
                        source={require('@/assets/images/cloud.jpeg')}
                        style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                        resizeMode="contain"
                      />
                      <Text style={styles.fileReadyText}>{t.addExpense.fileReady}</Text>
                    </View>
                  )}
                </View>

                <View style={[styles.receiptCard, Shadows.sm]}>
                  <Pressable style={styles.receiptLeft} onPress={handleAttachReceiptPress}>
                    {receiptUri ? (
                      <Image source={{ uri: receiptUri }} style={styles.receiptThumb} />
                    ) : (
                      <View style={styles.receiptThumbFallback}>
                        <Image
                          source={require('@/assets/images/depense.png')}
                          style={{ width: 24, height: 24 }}
                          resizeMode="contain"
                        />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.receiptFileName} numberOfLines={1}>
                        {receiptUri
                          ? receiptFileName
                          : lang === 'fr'
                            ? 'Joindre une photo du reçu'
                            : 'Tap to attach a receipt photo'}
                      </Text>
                      <Text style={styles.receiptFileSize}>
                        {receiptUri
                          ? `${receiptSizeKb} KB • Image`
                          : lang === 'fr'
                            ? 'Optionnel • Max 5 Mo'
                            : 'Optional • Max 5 MB'}
                      </Text>
                    </View>
                  </Pressable>

                  <View style={styles.receiptActions}>
                    <Pressable style={styles.receiptActionBtn} onPress={handleAttachReceiptPress}>
                      <Image
                        source={require('@/assets/images/depense.png')}
                        style={{ width: 18, height: 18, borderRadius: 9 }}
                        resizeMode="cover"
                      />
                    </Pressable>
                    {receiptUri && (
                      <Pressable
                        style={styles.receiptActionBtn}
                        onPress={() => {
                          setReceiptUri(null);
                          setReceiptFileName('');
                          setReceiptMimeType('image/jpeg');
                          setReceiptSizeKb(0);
                        }}
                      >
                        <Text style={{ color: Colors.ERROR, fontSize: 12, fontWeight: '700' }}>
                          {lang === 'fr' ? 'Retirer' : 'Reset'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>

              {/* ── Offline Reconcile Trust Footer ── */}
              <View style={styles.trustFooterRow}>
                <View style={styles.offlineDot} />
                <Text style={styles.trustFooterText}>{t.addExpense.offlineSync}</Text>
                <Text style={styles.versionTag}>v1.2 MVP</Text>
              </View>

              {/* ── Primary Action Button ── */}
              <Pressable
                style={[styles.saveExpenseBtn, isSubmitting && styles.saveBtnDisabled, Shadows.md]}
                onPress={handleSaveExpense}
                disabled={isSubmitting}
                accessibilityLabel={t.addExpense.saveBtn}
                accessibilityRole="button"
              >
                <Text style={styles.saveExpenseBtnText}>
                  {isSubmitting ? t.addExpense.saving : t.addExpense.saveBtn}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Toast ── */}
      {toastVisible && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMsg}</Text>
        </View>
      )}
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
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langTabActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  langTabText: {
    ...Typography.labelSm,
    fontSize: 11,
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
  titleBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  badgePillText: {
    ...Typography.labelSm,
    fontSize: 10,
    fontWeight: '700',
    color: Colors.PRIMARY_DARK,
    letterSpacing: 0.5,
  },
  bannerHeading: {
    ...Typography.headlineLg,
    color: Colors.ON_SURFACE,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Amount Card ──
  amountCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  amountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amountLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  currencyBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.PRIMARY_FIXED + '40',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  currencyGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  currencyBadgeText: {
    ...Typography.labelSm,
    fontSize: 11,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  amountDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  amountCurrencyPrefix: {
    ...Typography.displayLg,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  amountInput: {
    ...Typography.displayLg,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
    flex: 1,
  },
  clearBtn: {
    padding: Spacing.xs,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_LOW,
  },
  quickAddLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  quickAddChip: {
    backgroundColor: Colors.PRIMARY_FIXED + '50',
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  quickAddChipText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Field Block ──
  fieldBlock: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  groupSelectorCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  groupIconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupNameText: {
    ...Typography.labelLg,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  groupMetaText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  dropdownList: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.md,
    padding: Spacing.xs,
    gap: 2,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    marginTop: 4,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: Radius.DEFAULT,
  },
  dropdownItemActive: {
    backgroundColor: Colors.PRIMARY_FIXED + '40',
  },
  dropdownItemText: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  // ── Category Grid ──
  categoryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedCategoryMeta: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  categoryTile: {
    width: '31%',
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  categoryTileActive: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  categoryIcon: {
    fontSize: 22,
  },
  categoryLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  categoryLabelActive: {
    color: Colors.ON_PRIMARY,
  },
  // ── Two Col Row ──
  twoColRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  twoColItem: {
    flex: 1,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  twoColHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  twoColLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  todayPill: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '700',
    fontSize: 10,
  },
  twoColValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    marginTop: 2,
  },
  twoColValueText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  miniAvatar: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: '#FFDDB8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Split Card ──
  splitCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  splitHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  splitBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  splitBadgeText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 10,
    fontWeight: '700',
  },
  splitSegmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: 3,
  },
  splitSegmentBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radius.md,
  },
  splitSegmentActive: {
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  splitSegmentText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  splitSegmentTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  splitCalculatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  memberAvatarStack: {
    position: 'relative',
    height: 30,
    width: 90,
  },
  stackCircle: {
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
  splitCalculatedTextCol: {
    alignItems: 'flex-end',
  },
  splitAmountText: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  splitEachText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  // ── Note Input ──
  noteInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 48,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  noteInput: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  // ── Receipt Card ──
  receiptHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fileReadyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SECONDARY_CONTAINER + '60',
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  fileReadyText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontSize: 10,
    fontWeight: '700',
  },
  receiptCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  receiptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  receiptThumb: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
  },
  receiptThumbFallback: {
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
  receiptFileSize: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 11,
  },
  receiptActions: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  receiptActionBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Trust Footer ──
  trustFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.xs,
  },
  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.SECONDARY,
  },
  trustFooterText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
  },
  versionTag: {
    ...Typography.labelSm,
    color: Colors.OUTLINE,
    fontSize: 10,
  },
  // ── Save Button ──
  saveExpenseBtn: {
    height: 52,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveExpenseBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  memberChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  memberChipActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
    borderColor: Colors.PRIMARY,
  },
  memberChipText: {
    ...Typography.labelSm,
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
    fontWeight: '600',
  },
  memberChipTextActive: {
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  customSplitList: {
    gap: Spacing.xs,
  },
  customSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
  customSplitName: {
    flex: 1,
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  customSplitInput: {
    width: 110,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    textAlign: 'right',
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  customDiffText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontWeight: '700',
    textAlign: 'right',
    marginTop: 2,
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
});
