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

export default function SettleUpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { user } = useUser();
  const { currency, formatAmount, openCurrencySelector } = useCurrency();

  const totalDebtUgx = 50000;
  const [rawAmount, setRawAmount] = useState('50000');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'bank'>('cash');
  const [note, setNote] = useState('Lunch settlement at Carrefour & groceries');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptFileName, setReceiptFileName] = useState('Receipt_May20.jpg');
  const [receiptSizeKb, setReceiptSizeKb] = useState(245);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  };

  const currentAmountNum = parseFloat(rawAmount.replace(/,/g, '')) || 0;
  const remainingBalance = Math.max(0, totalDebtUgx - currentAmountNum);

  const handlePickReceipt = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const fileSize = asset.fileSize || 200 * 1024;
        const MAX_SIZE = 5 * 1024 * 1024; // 5MB

        if (fileSize > MAX_SIZE) {
          showToast(
            lang === 'fr'
              ? 'Taille de fichier max dépassée (5 Mo).'
              : 'File size exceeds 5MB limit.'
          );
          return;
        }

        setReceiptUri(asset.uri);
        setReceiptFileName(asset.fileName || 'Receipt_Proof.jpg');
        setReceiptSizeKb(Math.round(fileSize / 1024));
        showToast(
          lang === 'fr' ? 'Reçu joint avec succès !' : 'Receipt attached successfully!'
        );
      }
    } catch {
      showToast(
        lang === 'fr'
          ? 'Impossible de charger l’image.'
          : 'Could not access image library.'
      );
    }
  };

  const handlePreset = (type: 'full' | 'half') => {
    if (type === 'full') {
      setRawAmount(totalDebtUgx.toString());
    } else {
      setRawAmount((totalDebtUgx / 2).toString());
    }
  };

  const handleSubmit = () => {
    if (currentAmountNum <= 0) {
      showToast(t.settleUp.toastAmountError);
      return;
    }

    const rateCheck = RateLimiter.check('record_settlement');
    if (!rateCheck.allowed) {
      showToast(t.settleUp.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      return;
    }

    setIsSubmitting(true);
    RateLimiter.record('record_settlement', true);

    setTimeout(() => {
      setIsSubmitting(false);
      showToast(t.settleUp.toastSuccess);
      setTimeout(() => {
        router.push('/(main)/balances' as any);
      }, 1000);
    }, 800);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Top Header Bar ── */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backBtn}
              onPress={() => router.back()}
              accessibilityLabel={t.settleUp.backAria}
            >
              <Text style={styles.backBtnText}>{t.common.back}</Text>
            </Pressable>

            <View style={styles.headerTitleCol}>
              <Text style={styles.headerTitle}>{t.settleUp.title}</Text>
              <Text style={styles.headerSub}>{t.settleUp.groupSubtitle}</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            {/* Currency Switcher Chip */}
            <Pressable
              style={styles.currencyChip}
              onPress={openCurrencySelector}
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

        {/* ── Feedback Toast ── */}
        {toastVisible && (
          <View style={[styles.toastBanner, Shadows.lg]}>
            <Image
              source={require('@/assets/images/padlock.jpeg')}
              style={{ width: 14, height: 14, borderRadius: 7 }}
              resizeMode="cover"
            />
            <Text style={styles.toastText}>{toastMsg}</Text>
          </View>
        )}

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Recipient Profile Card ── */}
          <View style={[styles.recipientCard, Shadows.sm]}>
            <View style={styles.recipientLeft}>
              <View style={styles.recipientAvatarWrap}>
                <View style={styles.recipientAvatarCircle}>
                  <Text style={styles.recipientInitials}>MD</Text>
                </View>
                <View style={styles.onlineDot} />
              </View>

              <View style={styles.recipientMetaCol}>
                <View style={styles.recipientNameRow}>
                  <Text style={styles.recipientName}>Mike Doe</Text>
                  <View style={styles.adminPill}>
                    <Text style={styles.adminPillText}>Admin</Text>
                  </View>
                </View>
                <Text style={styles.recipientHandle}>@mikedoe • Kampala Trip</Text>
              </View>
            </View>

            <View style={styles.statusCol}>
              <Text style={styles.statusLabel}>STATUS</Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusPillDot}>●</Text>
                <Text style={styles.statusPillText}>Pending</Text>
              </View>
            </View>
          </View>

          {/* ── Debt Notification Banner ── */}
          <View style={styles.debtBanner}>
            <View style={styles.debtBannerTop}>
              <View style={styles.debtTitleGroup}>
                <View style={styles.debtIconCircle}>
                  <Image
                    source={require('@/assets/images/Reglement.jpeg')}
                    style={{ width: 18, height: 18, borderRadius: 9 }}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.debtTitle}>
                  {t.settleUp.youOweUser.replace('{name}', 'Mike')}
                </Text>
              </View>
              <Text style={styles.debtAmount}>{formatAmount(totalDebtUgx)}</Text>
            </View>

            <View style={styles.debtBannerBottom}>
              <View style={styles.debtMetaRow}>
                <Image
                  source={require('@/assets/images/depense.png')}
                  style={{ width: 14, height: 14, marginRight: 6 }}
                  resizeMode="contain"
                />
                <Text style={styles.debtMetaText}>Food & Groceries • May 20, 2025</Text>
              </View>
              <Pressable onPress={() => router.push('/(main)/expense-details' as any)}>
                <Text style={styles.viewSplitLink}>View Split</Text>
              </Pressable>
            </View>
          </View>

          {/* ── Settlement Form Card ── */}
          <View style={[styles.formCard, Shadows.sm]}>
            {/* Amount to Settle */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>{t.settleUp.amountToSettle}</Text>
                <Text style={styles.inputHint}>
                  {t.settleUp.maxAmount.replace('{amount}', formatAmount(totalDebtUgx))}
                </Text>
              </View>

              <View style={styles.amountInputWrap}>
                <View style={styles.currencyBadge}>
                  <Text style={styles.currencyBadgeText}>{currency.code}</Text>
                </View>
                <TextInput
                  style={styles.amountInput}
                  value={rawAmount}
                  onChangeText={setRawAmount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.OUTLINE}
                />
                {rawAmount.length > 0 && (
                  <Pressable
                    style={styles.clearBtn}
                    onPress={() => setRawAmount('')}
                  >
                    <Text style={{ fontSize: 13, color: Colors.OUTLINE, fontWeight: '700' }}>Clear</Text>
                  </Pressable>
                )}
              </View>

              {/* Quick Presets */}
              <View style={styles.presetChipsRow}>
                <Pressable
                  style={[
                    styles.presetChip,
                    currentAmountNum === totalDebtUgx && styles.presetChipActive,
                  ]}
                  onPress={() => handlePreset('full')}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      currentAmountNum === totalDebtUgx && styles.presetChipTextActive,
                    ]}
                  >
                    {t.settleUp.fullPreset} ({formatAmount(totalDebtUgx)})
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.presetChip,
                    currentAmountNum === totalDebtUgx / 2 && styles.presetChipActive,
                  ]}
                  onPress={() => handlePreset('half')}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      currentAmountNum === totalDebtUgx / 2 && styles.presetChipTextActive,
                    ]}
                  >
                    {t.settleUp.halfPreset} ({formatAmount(totalDebtUgx / 2)})
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.presetChip,
                    currentAmountNum !== totalDebtUgx &&
                      currentAmountNum !== totalDebtUgx / 2 &&
                      styles.presetChipActive,
                  ]}
                  onPress={() => {}}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      currentAmountNum !== totalDebtUgx &&
                        currentAmountNum !== totalDebtUgx / 2 &&
                        styles.presetChipTextActive,
                    ]}
                  >
                    {t.settleUp.customPreset}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Recording Method (Manual Log) */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>{t.settleUp.recordingMethod}</Text>
                <Text style={styles.methodMeta}>{t.settleUp.manualLog}</Text>
              </View>

              <View style={styles.methodGrid}>
                <Pressable
                  style={[
                    styles.methodTile,
                    paymentMethod === 'cash' && styles.methodTileActive,
                  ]}
                  onPress={() => setPaymentMethod('cash')}
                >
                  <Image
                    source={require('@/assets/images/salaire.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.xs, marginBottom: 4 }}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.methodTileText,
                      paymentMethod === 'cash' && styles.methodTileTextActive,
                    ]}
                  >
                    {t.settleUp.cash}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.methodTile,
                    paymentMethod === 'momo' && styles.methodTileActive,
                  ]}
                  onPress={() => setPaymentMethod('momo')}
                >
                  <Image
                    source={require('@/assets/images/Reglement.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: Radius.xs, marginBottom: 4 }}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.methodTileText,
                      paymentMethod === 'momo' && styles.methodTileTextActive,
                    ]}
                  >
                    {t.settleUp.momo}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.methodTile,
                    paymentMethod === 'bank' && styles.methodTileActive,
                  ]}
                  onPress={() => setPaymentMethod('bank')}
                >
                  <Image
                    source={require('@/assets/images/house.jpeg')}
                    style={{ width: 22, height: 22, borderRadius: 2, marginBottom: 4 }}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.methodTileText,
                      paymentMethod === 'bank' && styles.methodTileTextActive,
                    ]}
                  >
                    {t.settleUp.bank}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Date & Time */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>{t.settleUp.dateTime}</Text>
              <View style={styles.datePickerFake}>
                <Image
                  source={require('@/assets/images/Reglement.jpeg')}
                  style={{ width: 16, height: 16, borderRadius: 8, marginRight: 6 }}
                  resizeMode="cover"
                />
                <Text style={styles.datePickerFakeText}>
                  May 20, 2025 • Today, 11:45 AM
                </Text>
              </View>
            </View>

            {/* Note & Context */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.inputLabel}>{t.settleUp.noteLabel}</Text>
                <Text style={styles.inputHint}>{note.length}/120</Text>
              </View>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder={t.settleUp.notePlaceholder}
                placeholderTextColor={Colors.OUTLINE}
                maxLength={120}
              />
            </View>

            {/* Proof of Payment / Receipt (Optional) */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>{t.settleUp.proofLabel}</Text>
              <Pressable
                style={styles.receiptBox}
                onPress={handlePickReceipt}
              >
                <View style={styles.receiptThumb}>
                  <Image
                    source={require('@/assets/images/depense.png')}
                    style={{ width: 24, height: 24 }}
                    resizeMode="contain"
                  />
                </View>
                <View style={styles.receiptMetaCol}>
                  <Text style={styles.receiptFileName} numberOfLines={1}>
                    {receiptFileName}
                  </Text>
                  <Text style={styles.receiptFileSize}>
                    {receiptSizeKb} KB • Image Attached
                  </Text>
                </View>
                <View style={styles.receiptActionBtn}>
                  <Text style={{ fontSize: 13, color: Colors.PRIMARY, fontWeight: '700' }}>
                    {receiptUri ? 'Change' : '+ Upload'}
                  </Text>
                </View>
              </Pressable>
            </View>
          </View>

          {/* ── Realtime Balance Impact Preview ── */}
          <View style={[styles.previewCard, Shadows.sm]}>
            <View style={styles.previewLeft}>
              <View style={styles.previewCheckCircle}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ON_PRIMARY }} />
              </View>
              <View>
                <Text style={styles.previewTitle}>{t.settleUp.afterSettlement}</Text>
                <Text style={styles.previewSub}>
                  {remainingBalance === 0
                    ? t.settleUp.balanceFullySettled.replace('{name}', 'Mike')
                    : `Remaining balance: ${formatAmount(remainingBalance)}`}
                </Text>
              </View>
            </View>

            <Text style={styles.previewAmount}>
              {formatAmount(remainingBalance)}
            </Text>
          </View>

          {/* ── Notice Disclaimer ── */}
          <View style={styles.disclaimerBox}>
            <Image
              source={require('@/assets/images/padlock.jpeg')}
              style={{ width: 18, height: 18, marginRight: 8 }}
              resizeMode="contain"
            />
            <Text style={styles.disclaimerText}>{t.settleUp.disclaimer}</Text>
          </View>

          {/* ── Action Buttons ── */}
          <View style={styles.actionButtonsWrap}>
            <Pressable
              style={[styles.markAsPaidBtn, Shadows.md]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              <Text style={styles.markAsPaidBtnText}>
                {isSubmitting
                  ? t.settleUp.markingAsPaid
                  : `${t.settleUp.markAsPaid} (${formatAmount(currentAmountNum)})`}
              </Text>
            </Pressable>

            <Pressable
              style={styles.remindInsteadBtn}
              onPress={() => {
                showToast(lang === 'fr' ? 'Rappel envoyé à Mike.' : 'Reminder sent to Mike.');
              }}
            >
              <Text style={styles.remindInsteadBtnText}>
                {t.settleUp.remindInstead.replace('{name}', 'Mike')}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    flex: 1,
  },
  backBtn: {
    paddingHorizontal: 10,
    height: 32,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER,
  },
  backBtnText: {
    fontSize: 12,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: Typography.headlineSm.fontWeight,
    color: Colors.ON_SURFACE,
  },
  headerSub: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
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
    backgroundColor: Colors.INVERSE_SURFACE,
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
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  recipientCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recipientLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  recipientAvatarWrap: {
    position: 'relative',
  },
  recipientAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientInitials: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.SECONDARY,
    borderWidth: 2,
    borderColor: Colors.SURFACE_CONTAINER_LOWEST,
  },
  recipientMetaCol: {
    flex: 1,
    gap: 2,
  },
  recipientNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recipientName: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  adminPill: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.full,
  },
  adminPillText: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  recipientHandle: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  statusCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.ON_SURFACE_VARIANT,
    letterSpacing: 0.6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.ERROR_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  statusPillDot: {
    fontSize: 8,
    color: Colors.ERROR,
  },
  statusPillText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ERROR,
  },
  debtBanner: {
    backgroundColor: Colors.ERROR_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  debtBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  debtTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  debtIconCircle: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.ERROR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  debtTitle: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  debtAmount: {
    fontSize: Typography.headlineLg.fontSize,
    fontWeight: '800',
    color: Colors.ON_ERROR_CONTAINER,
  },
  debtBannerBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(186, 26, 26, 0.15)',
  },
  debtMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  debtMetaText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_ERROR_CONTAINER,
  },
  viewSplitLink: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_ERROR_CONTAINER,
    textDecorationLine: 'underline',
  },
  formCard: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  inputHint: {
    fontSize: Typography.labelSm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
  },
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.sm,
    height: 48,
  },
  currencyBadge: {
    backgroundColor: Colors.SURFACE_CONTAINER,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    marginRight: Spacing.sm,
  },
  currencyBadgeText: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  amountInput: {
    flex: 1,
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: '700',
    color: Colors.ON_SURFACE,
  },
  clearBtn: {
    padding: 6,
  },
  presetChipsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: 4,
  },
  presetChip: {
    flex: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    paddingVertical: 8,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: Colors.PRIMARY,
  },
  presetChipText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  presetChipTextActive: {
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  methodMeta: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '700',
    color: Colors.PRIMARY,
  },
  methodGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  methodTile: {
    flex: 1,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  methodTileActive: {
    backgroundColor: Colors.PRIMARY_FIXED,
  },
  methodTileText: {
    fontSize: Typography.labelSm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE_VARIANT,
  },
  methodTileTextActive: {
    color: Colors.ON_PRIMARY_FIXED,
    fontWeight: '700',
  },
  datePickerFake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: Radius.lg,
  },
  datePickerFakeText: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
    fontWeight: '500',
  },
  noteInput: {
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    height: 44,
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE,
  },
  receiptBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    padding: Spacing.sm + 2,
    borderRadius: Radius.lg,
  },
  receiptThumb: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptMetaCol: {
    flex: 1,
  },
  receiptFileName: {
    fontSize: Typography.bodySm.fontSize,
    fontWeight: '600',
    color: Colors.ON_SURFACE,
  },
  receiptFileSize: {
    fontSize: 11,
    color: Colors.ON_SURFACE_VARIANT,
  },
  receiptActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  previewCard: {
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  previewCheckCircle: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.SECONDARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontSize: Typography.labelMd.fontSize,
    fontWeight: '800',
    color: Colors.ON_SECONDARY_CONTAINER,
    textTransform: 'uppercase',
  },
  previewSub: {
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SECONDARY_CONTAINER,
    opacity: 0.9,
  },
  previewAmount: {
    fontSize: Typography.headlineMd.fontSize,
    fontWeight: '800',
    color: Colors.SECONDARY,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.SURFACE_CONTAINER_LOW,
    padding: Spacing.md,
    borderRadius: Radius.lg,
  },
  disclaimerText: {
    flex: 1,
    fontSize: Typography.bodySm.fontSize,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  actionButtonsWrap: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  markAsPaidBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  markAsPaidBtnText: {
    fontSize: Typography.headlineSm.fontSize,
    fontWeight: '700',
    color: Colors.ON_PRIMARY,
  },
  remindInsteadBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remindInsteadBtnText: {
    fontSize: Typography.labelLg.fontSize,
    fontWeight: '600',
    color: Colors.PRIMARY,
  },
});
