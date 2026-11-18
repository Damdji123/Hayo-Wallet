import React, { useState } from 'react';
import {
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
import { useRouter } from 'expo-router';
import { useUser } from '@clerk/expo';
import * as ImagePicker from 'expo-image-picker';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

interface CategoryItem {
  id: string;
  nameKey: 'foodGroc' | 'transport' | 'utilities' | 'housing' | 'leisure' | 'other';
  image: any;
}

const CATEGORIES: CategoryItem[] = [
  { id: 'groceries', nameKey: 'foodGroc', image: require('@/assets/images/cart.jpeg') },
  { id: 'transport', nameKey: 'transport', image: require('@/assets/images/transport.jpeg') },
  { id: 'utilities', nameKey: 'utilities', image: require('@/assets/images/depense.png') },
  { id: 'housing', nameKey: 'housing', image: require('@/assets/images/house.jpeg') },
  { id: 'leisure', nameKey: 'leisure', image: require('@/assets/images/trip.jpeg') },
  { id: 'other', nameKey: 'other', image: require('@/assets/images/padlock.jpeg') },
];

const GROUPS = [
  { id: '1', name: 'Family (Famille)', members: 4 },
  { id: '2', name: 'Vacation Trip', members: 6 },
  { id: '3', name: 'Friends Circle', members: 8 },
];

export default function AddExpenseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const [rawAmount, setRawAmount] = useState('80000');
  const [selectedGroup, setSelectedGroup] = useState(GROUPS[0]);
  const [showGroupPicker, setShowGroupPicker] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryItem>(CATEGORIES[0]);
  const [splitType, setSplitType] = useState<'equal' | 'custom'>('equal');
  const [note, setNote] = useState('Supermarket shopping - weekly staples');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState('Receipt_0520.jpg');
  const [receiptSizeKb, setReceiptSizeKb] = useState(150);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const numericAmount = parseFloat(rawAmount.replace(/[^0-9.]/g, '')) || 0;
  const perPersonSplit = selectedGroup.members > 0 ? numericAmount / selectedGroup.members : 0;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const handleQuickAdd = (value: number) => {
    setRawAmount(String(numericAmount + value));
  };

  const pickReceiptImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(lang === 'fr' ? 'Permission requise pour la galerie.' : 'Permission required to access photos.');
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
        setReceiptUri(asset.uri);
        setReceiptFileName(asset.fileName || 'Receipt_attached.jpg');
        setReceiptSizeKb(Math.round((asset.fileSize || 150000) / 1024));
        showToast(lang === 'fr' ? 'Reçu joint avec succès !' : 'Receipt attached successfully!');
      }
    } catch {
      showToast(lang === 'fr' ? 'Erreur lors du choix du reçu.' : 'Could not attach receipt.');
    }
  };

  const handleSaveExpense = () => {
    if (isSubmitting) return;

    if (numericAmount <= 0) {
      showToast(t.addExpense.toastAmountError);
      return;
    }

    // Rate Limiting check
    const rateCheck = RateLimiter.check('add_expense');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.addExpense.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.signIn.rateLimitWarning);
      }
      return;
    }

    setIsSubmitting(true);
    RateLimiter.record('add_expense', true);

    setTimeout(() => {
      setIsSubmitting(false);
      showToast(t.addExpense.toastSuccess);
      router.replace('/(main)/expense-details' as any);
    }, 600);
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
                {t.addExpense.title} <Text style={{ color: Colors.ON_SURFACE_VARIANT, fontSize: 16 }}>/ Dépense</Text>
              </Text>
            </View>
            <Pressable style={styles.closeIconBtn} onPress={() => router.back()}>
              <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>

          {/* ── Amount Input Card with Interactive Currency Selector ── */}
          <View style={[styles.amountCard, Shadows.sm]}>
            <View style={styles.amountHeaderRow}>
              <Text style={styles.amountLabel}>{t.addExpense.amountLabel}</Text>

              {/* Currency Badge: User can tap to change currency anytime */}
              <Pressable
                style={styles.currencyBadgeBtn}
                onPress={openCurrencySelector}
                accessibilityLabel="Change currency"
              >
                <View style={styles.currencyGreenDot} />
                <Text style={styles.currencyBadgeText}>
                  {currency.flag} {currency.code} ({currency.name})
                </Text>
                <Text style={{ fontSize: 10, color: Colors.PRIMARY }}>▼</Text>
              </Pressable>
            </View>

            <View style={styles.amountDisplayRow}>
              <Text style={styles.amountCurrencyPrefix}>{currency.code}</Text>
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
                  <Text style={{ fontSize: 13, color: Colors.OUTLINE, fontWeight: '700' }}>Clear</Text>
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
                    source={require('@/assets/images/group.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.xs }}
                    resizeMode="contain"
                  />
                </View>
                <View>
                  <Text style={styles.groupNameText}>{selectedGroup.name}</Text>
                  <Text style={styles.groupMetaText}>{selectedGroup.members} members active</Text>
                </View>
              </View>
              <Text style={{ fontSize: 14, color: Colors.ON_SURFACE_VARIANT }}>▼</Text>
            </Pressable>

            {/* Group Picker Dropdown */}
            {showGroupPicker && (
              <View style={[styles.dropdownList, Shadows.md]}>
                {GROUPS.map((g) => (
                  <Pressable
                    key={g.id}
                    style={[styles.dropdownItem, selectedGroup.id === g.id && styles.dropdownItemActive]}
                    onPress={() => {
                      setSelectedGroup(g);
                      setShowGroupPicker(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{g.name}</Text>
                    {selectedGroup.id === g.id && (
                      <Text style={{ color: Colors.PRIMARY, fontWeight: '700' }}>●</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* ── Expense Category 6-Grid ── */}
          <View style={styles.fieldBlock}>
            <View style={styles.categoryHeaderRow}>
              <Text style={styles.fieldLabel}>{t.addExpense.category}</Text>
              <Text style={styles.selectedCategoryMeta}>
                {t.addExpense.selected}: {t.addExpense[selectedCategory.nameKey]}
              </Text>
            </View>

            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory.id === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[styles.categoryTile, isSelected && styles.categoryTileActive, Shadows.sm]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Image
                      source={cat.image}
                      style={{ width: 28, height: 28, borderRadius: Radius.xs, marginBottom: Spacing.xs }}
                      resizeMode="contain"
                    />
                    <Text style={[styles.categoryLabel, isSelected && styles.categoryLabelActive]}>
                      {t.addExpense[cat.nameKey]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* ── Date & Paid By Row ── */}
          <View style={styles.twoColRow}>
            {/* Date */}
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
                <Text style={styles.twoColValueText}>May 20, 2025</Text>
              </View>
            </View>

            {/* Paid By */}
            <View style={[styles.twoColItem, Shadows.sm]}>
              <View style={styles.twoColHeader}>
                <Text style={styles.twoColLabel}>{t.addExpense.paidBy}</Text>
              </View>
              <View style={styles.twoColValueRow}>
                <View style={styles.miniAvatar}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 18, height: 18, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.twoColValueText}>John (You)</Text>
              </View>
            </View>
          </View>

          {/* ── Split Allocation Card ── */}
          <View style={[styles.splitCard, Shadows.sm]}>
            <View style={styles.splitHeaderRow}>
              <Text style={styles.fieldLabel}>{t.addExpense.splitAllocation}</Text>
              <View style={styles.splitBadge}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.SECONDARY, marginRight: 4 }} />
                <Text style={styles.splitBadgeText}>{t.addExpense.fourWayEqual}</Text>
              </View>
            </View>

            {/* Segment Toggle */}
            <View style={styles.splitSegmentWrap}>
              <Pressable
                style={[styles.splitSegmentBtn, splitType === 'equal' && styles.splitSegmentActive]}
                onPress={() => setSplitType('equal')}
              >
                <Text style={[styles.splitSegmentText, splitType === 'equal' && styles.splitSegmentTextActive]}>
                  {t.addExpense.equalSplit}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.splitSegmentBtn, splitType === 'custom' && styles.splitSegmentActive]}
                onPress={() => setSplitType('custom')}
              >
                <Text style={[styles.splitSegmentText, splitType === 'custom' && styles.splitSegmentTextActive]}>
                  {t.addExpense.customSplit}
                </Text>
              </Pressable>
            </View>

            {/* Member Stack & Per-person Amount */}
            <View style={styles.splitCalculatedRow}>
              <View style={styles.memberAvatarStack}>
                <View style={[styles.stackCircle, { zIndex: 4 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackCircle, { left: 18, zIndex: 3 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackCircle, { left: 36, zIndex: 2 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
                <View style={[styles.stackCircle, { left: 54, zIndex: 1 }]}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.full }}
                    resizeMode="cover"
                  />
                </View>
              </View>

              <View style={styles.splitCalculatedTextCol}>
                <Text style={styles.splitAmountText}>{formatAmount(perPersonSplit)}</Text>
                <Text style={styles.splitEachText}>{t.addExpense.each} (chacun)</Text>
              </View>
            </View>
          </View>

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
              <View style={styles.fileReadyPill}>
                <Image
                  source={require('@/assets/images/cloud.jpeg')}
                  style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                  resizeMode="contain"
                />
                <Text style={styles.fileReadyText}>{t.addExpense.fileReady}</Text>
              </View>
            </View>

            <View style={[styles.receiptCard, Shadows.sm]}>
              <Pressable style={styles.receiptLeft} onPress={pickReceiptImage}>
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
                    {receiptFileName}
                  </Text>
                  <Text style={styles.receiptFileSize}>{receiptSizeKb} KB • Image JPEG</Text>
                </View>
              </Pressable>

              <View style={styles.receiptActions}>
                <Pressable style={styles.receiptActionBtn} onPress={pickReceiptImage}>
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
                      setReceiptFileName('Receipt_0520.jpg');
                      setReceiptSizeKb(150);
                    }}
                  >
                    <Text style={{ color: Colors.ERROR, fontSize: 12, fontWeight: '700' }}>Reset</Text>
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
              {isSubmitting ? t.addExpense.saving : `${t.addExpense.saveBtn} / Enregistrer la dépense`}
            </Text>
          </Pressable>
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
