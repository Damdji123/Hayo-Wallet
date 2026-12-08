import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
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
import { ApiError } from '@/services/api';
import { groupsApi, invitationsApi } from '@/services/backend';
import { RateLimiter } from '@/utils/rate-limiter';

interface GroupCategory {
  id: string;
  key: 'catRoommates' | 'catFamily' | 'catTrip' | 'catProject' | 'catCouple' | 'catOther';
  image: any;
}

const CATEGORIES: GroupCategory[] = [
  { id: 'family', key: 'catFamily', image: require('@/assets/images/house.jpeg') },
  { id: 'roommates', key: 'catRoommates', image: require('@/assets/images/group.jpeg') },
  { id: 'trip', key: 'catTrip', image: require('@/assets/images/trip.jpeg') },
  { id: 'project', key: 'catProject', image: require('@/assets/images/salaire.jpeg') },
  { id: 'couple', key: 'catCouple', image: require('@/assets/images/friends circle.jpeg') },
  { id: 'other', key: 'catOther', image: require('@/assets/images/padlock.jpeg') },
];

export default function CreateGroupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, toMinorUnits, openCurrencySelector } = useCurrency();

  // Form State
  const [groupName, setGroupName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GroupCategory>(CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [rawBudget, setRawBudget] = useState('1200000');
  const [splitModel, setSplitModel] = useState<'equal' | 'custom'>('equal');
  const [approvalPolicy, setApprovalPolicy] = useState<'admin' | 'auto'>('admin');

  // Invitations State
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [invitedEmails, setInvitedEmails] = useState<string[]>([]);

  // UI / Feedback State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const handleAddEmail = () => {
    const trimmed = memberEmailInput.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      showToast(t.createGroupScreen.toastEmailInvalid);
      return;
    }
    if (invitedEmails.includes(trimmed)) {
      setMemberEmailInput('');
      return;
    }
    setInvitedEmails((prev) => [...prev, trimmed]);
    setMemberEmailInput('');
  };

  const handleRemoveEmail = (emailToRemove: string) => {
    setInvitedEmails((prev) => prev.filter((e) => e !== emailToRemove));
  };

  const handleShareInvite = async () => {
    const label = groupName.trim() || t.createGroupScreen.title;
    try {
      const shareMsg =
        lang === 'fr'
          ? `Rejoignez mon portefeuille "${label}" sur SharedWallet. Les invitations sont générées dès la création du groupe.`
          : `Join my wallet "${label}" on SharedWallet. Live invite tokens are generated once the group is created.`;
      await Share.share({
        message: shareMsg,
        title: t.createGroupScreen.title,
      });
      showToast(t.createGroupScreen.toastInviteShared);
    } catch {
      showToast(t.createGroupScreen.toastInviteShared);
    }
  };

  const handleCopyCode = () => {
    showToast(
      lang === 'fr'
        ? 'Le code d’invitation sera généré après la création du groupe'
        : 'Live invite code will be generated after creating the group'
    );
  };

  const handleCreateGroup = async () => {
    const trimmedName = groupName.trim();
    if (trimmedName.length < 2) {
      showToast(t.createGroupScreen.toastNameRequired);
      return;
    }

    // Rate Limiter Check for group creation
    const rateCheck = RateLimiter.check('create_group');
    if (!rateCheck.allowed) {
      const lockedMsg = t.createGroupScreen.rateLimitLocked.replace(
        '{seconds}',
        String(rateCheck.waitSeconds)
      );
      showToast(lockedMsg);
      return;
    }

    setIsSubmitting(true);
    RateLimiter.record('create_group', true);

    try {
      const monthlyBudgetMinor =
        numericBudget > 0 ? toMinorUnits(numericBudget, currency.code) : undefined;
      const created = await groupsApi.create({
        name: trimmedName,
        type: selectedCategory.id,
        description: description.trim() || undefined,
        baseCurrency: currency.code,
        monthlyBudget: monthlyBudgetMinor,
        approvalPolicy: approvalPolicy === 'admin' ? 'STRICT' : 'OPEN',
      });

      let failedInvites = 0;
      if (invitedEmails.length > 0) {
        const results = await Promise.allSettled(
          invitedEmails.map((email) =>
            invitationsApi.create(created.id, { email, role: 'MEMBER' })
          )
        );
        failedInvites = results.filter((r) => r.status === 'rejected').length;
      }

      if (failedInvites > 0) {
        showToast(
          lang === 'fr'
            ? `${t.createGroupScreen.toastCreated} (${failedInvites} invitation(s) non envoyée(s))`
            : `${t.createGroupScreen.toastCreated} (${failedInvites} invite(s) failed)`
        );
      } else {
        showToast(t.createGroupScreen.toastCreated);
      }

      setTimeout(() => {
        router.replace(`/(main)/group-details?groupId=${created.id}` as any);
      }, 700);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : lang === 'fr'
            ? 'Impossible de créer le groupe'
            : 'Unable to create group';
      showToast(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const numericBudget = parseFloat(rawBudget.replace(/[^0-9.]/g, '')) || 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* ── Top Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t.createGroupScreen.backAria}
          >
            <Text style={styles.backBtnText}>{t.common.back}</Text>
          </Pressable>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <View>
            <Text style={styles.headerBrand}>{t.createGroupScreen.title}</Text>
            <Text style={styles.headerSubtitle}>{t.completeProfile.brand}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Free Global Currency Selector Chip */}
          <Pressable
            style={styles.currencyChip}
            onPress={openCurrencySelector}
            accessibilityLabel="Select Base Currency"
          >
            <Text style={styles.currencyFlag}>{currency.flag}</Text>
            <Text style={styles.currencyCode}>{currency.code}</Text>
          </Pressable>

          {/* Language Toggle (EN / FR) */}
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

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Screen Hero Banner ── */}
          <View style={styles.heroCard}>
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{t.createGroupScreen.badge}</Text>
              </View>
              <View style={styles.activeSecBadge}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                  resizeMode="cover"
                />
                <Text style={styles.activeSecText}>AES-256</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{t.createGroupScreen.title}</Text>
            <Text style={styles.heroSubtitle}>{t.createGroupScreen.subtitle}</Text>
          </View>

          {/* ── Group Name Input ── */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.sectionLabel}>{t.createGroupScreen.nameLabel} *</Text>
            <TextInput
              style={styles.textInput}
              value={groupName}
              onChangeText={setGroupName}
              placeholder={t.createGroupScreen.namePlaceholder}
              placeholderTextColor={Colors.OUTLINE}
              autoCapitalize="words"
            />

            {/* Category Chips */}
            <Text style={[styles.sectionLabel, { marginTop: Spacing.md }]}>
              {t.createGroupScreen.categoryLabel}
            </Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategory.id === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                    onPress={() => setSelectedCategory(cat)}
                  >
                    <Image
                      source={cat.image}
                      style={{ width: 24, height: 24, borderRadius: Radius.xs, marginBottom: 4 }}
                      resizeMode="contain"
                    />
                    <Text
                      style={[
                        styles.categoryText,
                        isSelected && styles.categoryTextActive,
                      ]}
                    >
                      {t.createGroupScreen[cat.key]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Description */}
            <Text style={[styles.sectionLabel, { marginTop: Spacing.md }]}>
              {t.createGroupScreen.descLabel}
            </Text>
            <TextInput
              style={[styles.textInput, styles.multilineInput]}
              value={description}
              onChangeText={setDescription}
              placeholder={t.createGroupScreen.descPlaceholder}
              placeholderTextColor={Colors.OUTLINE}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* ── Base Currency & Monthly Budget ── */}
          <View style={[styles.card, Shadows.sm]}>
            <View style={styles.currencyHeaderRow}>
              <View>
                <Text style={styles.sectionLabel}>{t.createGroupScreen.currencyLabel}</Text>
                <Text style={styles.currencySub}>{t.createGroupScreen.currencySub}</Text>
              </View>
              <Pressable
                style={styles.changeCurrencyBtn}
                onPress={openCurrencySelector}
                accessibilityLabel={t.createGroupScreen.changeCurrencyBtn}
              >
                <Text style={styles.changeCurrencyText}>
                  {currency.flag} {currency.code} ({currency.symbol}) ▾
                </Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            {/* Target Budget */}
            <Text style={styles.sectionLabel}>{t.createGroupScreen.budgetLabel}</Text>
            <View style={styles.budgetInputRow}>
              <View style={styles.currencyPrefixBox}>
                <Text style={styles.currencyPrefixText}>{currency.symbol}</Text>
              </View>
              <TextInput
                style={styles.budgetInput}
                value={rawBudget}
                onChangeText={setRawBudget}
                keyboardType="numeric"
                placeholder={t.createGroupScreen.budgetPlaceholder}
                placeholderTextColor={Colors.OUTLINE}
              />
            </View>
            <Text style={styles.budgetNote}>
              {t.createGroupScreen.budgetNote} ({formatAmount(numericBudget)})
            </Text>
          </View>

          {/* ── Financial Split Model (Section 4) ── */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.sectionLabel}>{t.createGroupScreen.splitModelLabel}</Text>

            {/* Equal Split */}
            <Pressable
              style={[styles.policyOption, splitModel === 'equal' && styles.policyOptionActive]}
              onPress={() => setSplitModel('equal')}
            >
              <View style={styles.radioCircle}>
                {splitModel === 'equal' && <View style={styles.radioInner} />}
              </View>
              <View style={styles.policyTextCol}>
                <Text style={styles.policyTitle}>{t.createGroupScreen.splitModelEqual}</Text>
                <Text style={styles.policyDesc}>{t.createGroupScreen.splitModelEqualDesc}</Text>
              </View>
            </Pressable>

            {/* Custom Split */}
            <Pressable
              style={[styles.policyOption, splitModel === 'custom' && styles.policyOptionActive]}
              onPress={() => setSplitModel('custom')}
            >
              <View style={styles.radioCircle}>
                {splitModel === 'custom' && <View style={styles.radioInner} />}
              </View>
              <View style={styles.policyTextCol}>
                <Text style={styles.policyTitle}>{t.createGroupScreen.splitModelCustom}</Text>
                <Text style={styles.policyDesc}>{t.createGroupScreen.splitModelCustomDesc}</Text>
              </View>
            </Pressable>
          </View>

          {/* ── Approval Policy (Section 10) ── */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.sectionLabel}>{t.createGroupScreen.approvalPolicyLabel}</Text>

            {/* Admin Approval */}
            <Pressable
              style={[styles.policyOption, approvalPolicy === 'admin' && styles.policyOptionActive]}
              onPress={() => setApprovalPolicy('admin')}
            >
              <View style={styles.radioCircle}>
                {approvalPolicy === 'admin' && <View style={styles.radioInner} />}
              </View>
              <View style={styles.policyTextCol}>
                <Text style={styles.policyTitle}>{t.createGroupScreen.approvalAdminOnly}</Text>
                <Text style={styles.policyDesc}>{t.createGroupScreen.approvalAdminDesc}</Text>
              </View>
            </Pressable>

            {/* Auto Threshold */}
            <Pressable
              style={[styles.policyOption, approvalPolicy === 'auto' && styles.policyOptionActive]}
              onPress={() => setApprovalPolicy('auto')}
            >
              <View style={styles.radioCircle}>
                {approvalPolicy === 'auto' && <View style={styles.radioInner} />}
              </View>
              <View style={styles.policyTextCol}>
                <Text style={styles.policyTitle}>{t.createGroupScreen.approvalAutoThreshold}</Text>
                <Text style={styles.policyDesc}>{t.createGroupScreen.approvalAutoDesc}</Text>
              </View>
            </Pressable>
          </View>

          {/* ── Member Invitations (Section 5) ── */}
          <View style={[styles.card, Shadows.sm]}>
            <Text style={styles.sectionLabel}>{t.createGroupScreen.membersSection}</Text>
            <Text style={styles.currencySub}>{t.createGroupScreen.membersSub}</Text>

            {/* Code & Quick Share Banner */}
            <View style={styles.inviteCodeCard}>
              <View style={{ flex: 1, marginRight: Spacing.sm }}>
                <Text style={styles.inviteCodeLabel}>{t.createGroupScreen.inviteCodeLabel}</Text>
                <Text style={[styles.inviteCodeValue, { fontSize: 13 }]}>
                  {lang === 'fr' ? 'Généré à la création' : 'Generated on create'}
                </Text>
              </View>

              <View style={styles.inviteActionBtns}>
                <Pressable style={styles.inviteActionChip} onPress={handleCopyCode}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Image
                      source={require('@/assets/images/key.jpeg')}
                      style={{ width: 12, height: 12, borderRadius: 6, marginRight: 4 }}
                      resizeMode="cover"
                    />
                    <Text style={styles.inviteActionChipText}>{t.createGroupScreen.copyCode}</Text>
                  </View>
                </Pressable>
                <Pressable
                  style={[styles.inviteActionChip, { backgroundColor: Colors.PRIMARY }]}
                  onPress={handleShareInvite}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Image
                      source={require('@/assets/images/invite.jpeg')}
                      style={{ width: 14, height: 14, borderRadius: Radius.xs, marginRight: 4 }}
                      resizeMode="contain"
                    />
                    <Text style={[styles.inviteActionChipText, { color: Colors.ON_PRIMARY }]}>
                      {t.createGroupScreen.shareLink}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>

            {/* QR Preview Representation */}
            <View style={styles.qrRepresentationRow}>
              <View style={styles.qrMockIcon}>
                <Image
                  source={require('@/assets/images/key.jpeg')}
                  style={{ width: 28, height: 28, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.qrTitle}>{t.createGroupScreen.qrScanTitle}</Text>
                <Text style={styles.qrSub}>
                  {lang === 'fr'
                    ? 'Chaque e-mail ci-dessous recevra un jeton d’invitation unique dès la création.'
                    : 'Each invited email below receives a unique live token when created.'}
                </Text>
              </View>
            </View>

            {/* Email Invitations Input */}
            <View style={styles.addEmailRow}>
              <TextInput
                style={styles.emailInput}
                value={memberEmailInput}
                onChangeText={setMemberEmailInput}
                placeholder={t.createGroupScreen.addEmailPlaceholder}
                placeholderTextColor={Colors.OUTLINE}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Pressable style={styles.addEmailBtn} onPress={handleAddEmail}>
                <Text style={styles.addEmailBtnText}>+ {t.createGroupScreen.addEmailBtn}</Text>
              </Pressable>
            </View>

            {/* Invited Emails Chips */}
            <View style={styles.emailTagsList}>
              {invitedEmails.map((email) => (
                <View key={email} style={styles.emailTag}>
                  <Image
                    source={require('@/assets/images/profile.jpeg')}
                    style={{ width: 14, height: 14, borderRadius: Radius.full, marginRight: 4 }}
                    resizeMode="cover"
                  />
                  <Text style={styles.emailTagText}>{email}</Text>
                  <Pressable
                    onPress={() => handleRemoveEmail(email)}
                    hitSlop={8}
                    accessibilityLabel={t.createGroupScreen.removeMember}
                  >
                    <Text style={styles.emailTagRemove}>-</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          {/* ── Submit CTA Button ── */}
          <Pressable
            style={[styles.createBtn, isSubmitting && { opacity: 0.7 }, Shadows.md]}
            onPress={handleCreateGroup}
            disabled={isSubmitting}
            accessibilityLabel={t.createGroupScreen.createBtn}
          >
            <Text style={styles.createBtnText}>
              {isSubmitting ? t.createGroupScreen.creating : t.createGroupScreen.createBtn}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Toast Notification ── */}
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
  headerBrand: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  headerSubtitle: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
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
    ...Shadows.sm,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  heroBadgeText: {
    ...Typography.labelSm,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  activeSecBadge: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  activeSecText: {
    ...Typography.labelSm,
    color: '#D1FFDF',
    fontWeight: '700',
    fontSize: 10,
  },
  heroTitle: {
    ...Typography.headlineMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
  },
  heroSubtitle: {
    ...Typography.bodyMd,
    color: 'rgba(255,255,255,0.85)',
  },
  card: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  sectionLabel: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  multilineInput: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 4,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOW,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  categoryChipActive: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    borderColor: Colors.PRIMARY,
  },
  categoryIcon: {
    fontSize: 16,
  },
  categoryText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  categoryTextActive: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  currencyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  currencySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  changeCurrencyBtn: {
    backgroundColor: Colors.PRIMARY_CONTAINER,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.PRIMARY,
  },
  changeCurrencyText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.SURFACE_HIGH,
    marginVertical: Spacing.sm,
  },
  budgetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    overflow: 'hidden',
  },
  currencyPrefixBox: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    justifyContent: 'center',
  },
  currencyPrefixText: {
    ...Typography.headlineMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  budgetInput: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  budgetNote: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 4,
  },
  policyOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    marginTop: Spacing.xs,
  },
  policyOptionActive: {
    borderColor: Colors.PRIMARY,
    backgroundColor: Colors.PRIMARY_CONTAINER + '30',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.PRIMARY,
  },
  policyTextCol: {
    flex: 1,
  },
  policyTitle: {
    ...Typography.labelLg,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  policyDesc: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    marginTop: 2,
  },
  inviteCodeCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginTop: Spacing.xs,
  },
  inviteCodeLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  inviteCodeValue: {
    ...Typography.headlineSm,
    fontWeight: '800',
    color: Colors.PRIMARY,
    letterSpacing: 1.5,
  },
  inviteActionBtns: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  inviteActionChip: {
    backgroundColor: Colors.SURFACE_HIGH,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  inviteActionChipText: {
    ...Typography.labelSm,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  qrRepresentationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_LOW,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    marginTop: Spacing.xs,
  },
  qrMockIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.SURFACE_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrTitle: {
    ...Typography.labelMd,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  qrSub: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 10,
  },
  addEmailRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  emailInput: {
    flex: 1,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
  },
  addEmailBtn: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addEmailBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  emailTagsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  emailTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.PRIMARY_CONTAINER,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  emailTagText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  emailTagRemove: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
    marginLeft: 2,
  },
  createBtn: {
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.lg,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  createBtnText: {
    ...Typography.headlineMd,
    color: Colors.ON_PRIMARY,
    fontWeight: '800',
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
