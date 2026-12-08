import { useEffect, useRef, useState } from 'react';
import {
  Animated,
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
import { resolveMediaUrl } from '@/services/api';
import { uploadsApi, usersApi } from '@/services/backend';
import { RateLimiter } from '@/utils/rate-limiter';
import { getClerkErrorMessage } from '@/utils/clerk-errors';

// ─── Supported Ledger Currencies ──────────────────────────────────────────────
interface CurrencyOption {
  code: string;
  nameEn: string;
  nameFr: string;
  symbol: string;
  badge: string;
}

const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'UGX', nameEn: 'Ugandan Shilling', nameFr: 'Shilling ougandais', symbol: 'USh', badge: 'UGX' },
  { code: 'XOF', nameEn: 'West African CFA Franc', nameFr: 'Franc CFA (UEMOA)', symbol: 'CFA', badge: 'XOF' },
  { code: 'EUR', nameEn: 'Euro', nameFr: 'Euro', symbol: '€', badge: 'EUR' },
  { code: 'USD', nameEn: 'US Dollar', nameFr: 'Dollar américain', symbol: '$', badge: 'USD' },
  { code: 'GBP', nameEn: 'British Pound', nameFr: 'Livre sterling', symbol: '£', badge: 'GBP' },
  { code: 'KES', nameEn: 'Kenyan Shilling', nameFr: 'Shilling kényan', symbol: 'KSh', badge: 'KES' },
  { code: 'TZS', nameEn: 'Tanzanian Shilling', nameFr: 'Shilling tanzanien', symbol: 'TSh', badge: 'TZS' },
];

const COUNTRY_CODES = [
  { flag: '🇺🇬', code: '+256', name: 'Uganda' },
  { flag: '🇸🇳', code: '+221', name: 'Senegal' },
  { flag: '🇨🇮', code: '+225', name: "Côte d'Ivoire" },
  { flag: '🇫🇷', code: '+33', name: 'France' },
  { flag: '🇺🇸', code: '+1', name: 'USA' },
  { flag: '🇰🇪', code: '+254', name: 'Kenya' },
  { flag: '🇷🇼', code: '+250', name: 'Rwanda' },
];

// ─── Toast Component ──────────────────────────────────────────────────────────
function Toast({ message, visible }: { message: string; visible: boolean }) {
  const anim = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(anim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 20, duration: 250, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, anim, translateY]);

  return (
    <Animated.View
      style={[
        styles.toast,
        { opacity: anim, transform: [{ translateY }] },
      ]}
      pointerEvents="none"
    >
      <Image
        source={require('@/assets/images/padlock.jpeg')}
        style={{ width: 16, height: 16, borderRadius: 8 }}
        resizeMode="cover"
      />
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  );
}

// ─── Complete Profile Screen ──────────────────────────────────────────────────
export default function CompleteProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();
  const { setCurrencyCode } = useCurrency();
  const { user, isLoaded } = useUser();

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState(COUNTRY_CODES[0]);
  const [selectedCurrency, setSelectedCurrency] = useState(CURRENCY_OPTIONS[0]);
  const [avatarUri, setAvatarUri] = useState<string | null>(user?.imageUrl || null);
  const [avatarFileName, setAvatarFileName] = useState<string>('');
  const [avatarMimeType, setAvatarMimeType] = useState<string>('image/jpeg');
  const pickedAvatarRef = useRef(false);

  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const [firstNameFocused, setFirstNameFocused] = useState(false);
  const [lastNameFocused, setLastNameFocused] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);

  // Sync user values if loaded later
  useEffect(() => {
    if (user?.firstName && !firstName) setFirstName(user.firstName);
    if (user?.lastName && !lastName) setLastName(user.lastName);
    if (user?.imageUrl && !avatarUri) setAvatarUri(user.imageUrl);
  }, [user, firstName, lastName, avatarUri]);

  // Hydrate existing backend avatarUrl unless user already picked a new photo
  useEffect(() => {
    let active = true;
    usersApi
      .getMe()
      .then((me) => {
        if (!active || pickedAvatarRef.current) return;
        if (me.avatarUrl) {
          setAvatarUri(me.avatarUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  // Pulse animation for step badge dot
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1.0, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseAnim]);

  // Image Picker handler with 5MB validation
  const pickAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(lang === 'fr' ? 'Permission requise pour la galerie.' : 'Permission required to access photos.');
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!res.canceled && res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        // Enforce 5MB size limit (approx 5 * 1024 * 1024 bytes)
        if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
          showToast(t.completeProfile.toastImageError);
          return;
        }
        pickedAvatarRef.current = true;
        setAvatarUri(asset.uri);
        setAvatarFileName(asset.fileName || '');
        setAvatarMimeType(asset.mimeType || 'image/jpeg');
      }
    } catch {
      showToast(lang === 'fr' ? 'Erreur lors du choix de l’image.' : 'Could not pick image.');
    }
  };

  // Save & Continue action
  const handleSave = async () => {
    if (isSaving) return;

    if (!firstName.trim() || !lastName.trim()) {
      showToast(t.completeProfile.toastError);
      return;
    }

    // Rate limiter check for profile updates
    const rateCheck = RateLimiter.check('profile_save');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.completeProfile.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.signIn.rateLimitWarning);
      }
      return;
    }

    setIsSaving(true);

    try {
      const fullPhone = phone.trim() ? `${countryCode.code}${phone.trim()}` : null;
      let resolvedAvatarToSave: string | null = avatarUri;

      if (avatarUri && !/^(https?:\/\/|\/uploads\/)/i.test(avatarUri)) {
        const uploaded = await uploadsApi.uploadAvatar({
          uri: avatarUri,
          name: avatarFileName || undefined,
          mimeType: avatarMimeType || undefined,
        });
        resolvedAvatarToSave = uploaded.url;
        setAvatarUri(uploaded.url);
      }

      if (user) {
        await user.update({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          unsafeMetadata: {
            phone: fullPhone,
            defaultCurrency: selectedCurrency.code,
            avatarUri: resolvedAvatarToSave || null,
            profileCompleted: true,
          },
        });
      }

      try {
        await usersApi.updateMe({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          ...(fullPhone ? { phone: fullPhone } : {}),
          preferredCurrency: selectedCurrency.code,
          language: lang === 'fr' ? 'FR' : 'EN',
          ...(resolvedAvatarToSave && /^(https?:\/\/|\/uploads\/)/i.test(resolvedAvatarToSave)
            ? { avatarUrl: resolvedAvatarToSave }
            : {}),
        });
      } catch {
        // Keep Clerk update smooth even if backend sync waits until dashboard focus
      }

      setCurrencyCode(selectedCurrency.code);
      RateLimiter.record('profile_save', true);
      showToast(t.completeProfile.toastSuccess);

      // Navigate to dashboard
      router.replace('/(main)/dashboard' as any);
    } catch (err: unknown) {
      RateLimiter.record('profile_save', false);
      const remaining = RateLimiter.getRemainingLockout('profile_save');
      if (remaining > 0) {
        showToast(t.completeProfile.rateLimitLocked.replace('{seconds}', String(remaining)));
      } else {
        showToast(getClerkErrorMessage(err, t.completeProfile.toastError));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = () => {
    router.replace('/(main)/dashboard' as any);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ── Fixed Header Bar with Language Switcher (Always Visible) ── */}
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityLabel={t.completeProfile.backAria}
          accessibilityRole="button"
        >
          <Text style={styles.backBtnText}>{t.common.back}</Text>
        </Pressable>

        {/* Logo and Brand with fully rounded logo */}
        <View style={styles.headerBrandRow}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.logoText}>{t.completeProfile.brand}</Text>
        </View>

        {/* Language Switcher */}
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

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + Spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >

          {/* ── Step Badge & Titles ── */}
          <View style={styles.titleSection}>
            <View style={styles.stepBadge}>
              <Animated.View style={[styles.stepDot, { opacity: pulseAnim }]} />
              <Text style={styles.stepBadgeText}>{t.completeProfile.stepBadge}</Text>
            </View>
            <Text style={styles.pageTitle}>{t.completeProfile.title}</Text>
            <Text style={styles.pageSubtitle}>{t.completeProfile.subtitle}</Text>
          </View>

          {/* ── Avatar Upload Section ── */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarWrap}>
              <Pressable
                style={[styles.avatarCircle, Shadows.sm]}
                onPress={pickAvatar}
                accessibilityLabel={t.completeProfile.avatarTitle}
                accessibilityRole="button"
              >
                {avatarUri ? (
                  <Image
                    source={{ uri: resolveMediaUrl(avatarUri) || avatarUri }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Image
                      source={require('@/assets/images/profile.jpeg')}
                      style={styles.avatarPlaceholderImage}
                      resizeMode="cover"
                    />
                  </View>
                )}
              </Pressable>

              <Pressable
                style={[styles.cameraBtn, Shadows.sm]}
                onPress={pickAvatar}
                accessibilityLabel="Choose camera or photo"
                accessibilityRole="button"
              >
                <Image
                  source={require('@/assets/images/profile.jpeg')}
                  style={{ width: 18, height: 18, borderRadius: 9 }}
                  resizeMode="cover"
                />
              </Pressable>
            </View>

            <Text style={styles.avatarLabel}>{t.completeProfile.avatarTitle}</Text>
            <Text style={styles.avatarHint}>{t.completeProfile.avatarHint}</Text>
          </View>

          {/* ── Form Fields Card ── */}
          <View style={[styles.formCard, Shadows.sm]}>
            {/* First Name & Last Name */}
            <View style={styles.namesRow}>
              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>
                  {t.completeProfile.firstNameLabel} <Text style={{ color: Colors.ERROR }}>*</Text>
                </Text>
                <View style={[styles.inputWrap, firstNameFocused && styles.inputWrapFocused]}>
                  <TextInput
                    style={styles.input}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder={t.completeProfile.firstNamePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                    onFocus={() => setFirstNameFocused(true)}
                    onBlur={() => setFirstNameFocused(false)}
                    accessibilityLabel={t.completeProfile.firstNameLabel}
                  />
                </View>
              </View>

              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>
                  {t.completeProfile.lastNameLabel} <Text style={{ color: Colors.ERROR }}>*</Text>
                </Text>
                <View style={[styles.inputWrap, lastNameFocused && styles.inputWrapFocused]}>
                  <TextInput
                    style={styles.input}
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder={t.completeProfile.lastNamePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                    onFocus={() => setLastNameFocused(true)}
                    onBlur={() => setLastNameFocused(false)}
                    accessibilityLabel={t.completeProfile.lastNameLabel}
                  />
                </View>
              </View>
            </View>

            {/* Phone Number with Country Code Dropdown */}
            <View style={styles.fieldBlock}>
              <View style={styles.fieldHeaderRow}>
                <Text style={styles.fieldLabel}>{t.completeProfile.phoneLabel}</Text>
                <Text style={styles.optionalTag}>{t.completeProfile.phoneOptional}</Text>
              </View>

              <View style={[styles.phoneInputWrap, phoneFocused && styles.inputWrapFocused]}>
                <Pressable
                  style={styles.countryPickerBtn}
                  onPress={() => setShowCountryPicker(v => !v)}
                  accessibilityLabel="Select country code"
                >
                  <Text style={{ fontSize: 16 }}>{countryCode.flag}</Text>
                  <Text style={styles.countryCodeText}>{countryCode.code}</Text>
                  <Text style={{ fontSize: 12, color: Colors.ON_SURFACE_VARIANT }}>▼</Text>
                </Pressable>

                <TextInput
                  style={styles.phoneInput}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder={t.completeProfile.phonePlaceholder}
                  placeholderTextColor={Colors.OUTLINE}
                  keyboardType="phone-pad"
                  onFocus={() => setPhoneFocused(true)}
                  onBlur={() => setPhoneFocused(false)}
                  accessibilityLabel={t.completeProfile.phoneLabel}
                />
              </View>

              {/* Country Code Picker Dropdown */}
              {showCountryPicker && (
                <View style={[styles.dropdownCard, Shadows.md]}>
                  {COUNTRY_CODES.map((item) => (
                    <Pressable
                      key={item.code + item.name}
                      style={[
                        styles.dropdownItem,
                        countryCode.code === item.code && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setCountryCode(item);
                        setShowCountryPicker(false);
                      }}
                    >
                      <Text style={{ fontSize: 18 }}>{item.flag}</Text>
                      <Text style={styles.dropdownItemText}>
                        {item.name} ({item.code})
                      </Text>
                      {countryCode.code === item.code && (
                        <Text style={{ color: Colors.PRIMARY, fontWeight: '700' }}>●</Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Default Ledger Currency Card */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t.completeProfile.currencyLabel}</Text>

              <View style={[styles.currencyCard, Shadows.sm]}>
                <View style={styles.currencyTopRow}>
                  <View style={styles.currencyLeft}>
                    <View style={styles.currencySymbolBadge}>
                      <Text style={styles.currencySymbolText}>{selectedCurrency.symbol}</Text>
                    </View>
                    <View>
                      <Text style={styles.currencyName}>
                        {selectedCurrency.code} • {lang === 'fr' ? selectedCurrency.nameFr : selectedCurrency.nameEn}
                      </Text>
                      <Text style={styles.currencySub}>{t.completeProfile.currencySub}</Text>
                    </View>
                  </View>

                  <View style={styles.currencyCheckBadge}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.PRIMARY }} />
                  </View>
                </View>

                <View style={styles.currencyDivider} />

                <View style={styles.currencyBottomRow}>
                  <Text style={styles.currencyNoteText}>{t.completeProfile.currencyNote}</Text>
                  <Pressable
                    onPress={() => setShowCurrencyPicker(v => !v)}
                    accessibilityLabel={t.completeProfile.changeBtn}
                  >
                    <Text style={styles.changeLink}>{t.completeProfile.changeBtn}</Text>
                  </Pressable>
                </View>
              </View>

              {/* Currency Picker Dropdown */}
              {showCurrencyPicker && (
                <View style={[styles.dropdownCard, Shadows.md]}>
                  {CURRENCY_OPTIONS.map((cur) => (
                    <Pressable
                      key={cur.code}
                      style={[
                        styles.dropdownItem,
                        selectedCurrency.code === cur.code && styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedCurrency(cur);
                        setShowCurrencyPicker(false);
                      }}
                    >
                      <View style={styles.currencyMiniSymbol}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.PRIMARY }}>
                          {cur.symbol}
                        </Text>
                      </View>
                      <Text style={styles.dropdownItemText}>
                        {cur.code} • {lang === 'fr' ? cur.nameFr : cur.nameEn}
                      </Text>
                      {selectedCurrency.code === cur.code && (
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.PRIMARY }} />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Community Trust Score Card */}
            <View style={styles.trustCard}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 22, height: 22, borderRadius: 11, marginRight: Spacing.sm }}
                resizeMode="cover"
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.trustTitle}>{t.completeProfile.trustTitle}</Text>
                <Text style={styles.trustDesc}>{t.completeProfile.trustDesc}</Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionBlock}>
              <Pressable
                style={[styles.saveBtn, isSaving && styles.saveBtnDisabled, Shadows.sm]}
                onPress={handleSave}
                disabled={isSaving}
                accessibilityLabel={t.completeProfile.saveBtn}
                accessibilityRole="button"
              >
                <Text style={styles.saveBtnText}>
                  {isSaving ? t.completeProfile.savingBtn : t.completeProfile.saveBtn}
                </Text>
              </Pressable>

              <Pressable
                style={styles.skipBtn}
                onPress={handleSkip}
                accessibilityLabel={t.completeProfile.skipBtn}
                accessibilityRole="button"
              >
                <Text style={styles.skipBtnText}>{t.completeProfile.skipBtn}</Text>
              </Pressable>
            </View>
          </View>

          {/* ── Offline-ready Trust Footer ── */}
          <View style={styles.trustFooter}>
            <View style={styles.offlineGreenDot} />
            <Text style={styles.trustFooterText}>{t.completeProfile.offlineFooter}</Text>
          </View>
        </ScrollView>

        <Toast message={toastMsg} visible={toastVisible} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
  },
  // ── Header bar ────────────────────────────────────────────────────────────
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.SURFACE,
    borderBottomWidth: 1,
    borderBottomColor: Colors.SURFACE_HIGH,
    zIndex: 10,
  },
  backBtn: {
    paddingHorizontal: 12,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER + '80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    flex: 1,
    justifyContent: 'center',
  },
  headerLogo: {
    width: 26,
    height: 26,
    borderRadius: Radius.full,
  },
  logoText: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  langToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
    padding: 2,
  },
  langTab: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    minHeight: 28,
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
  // ── Title Section ─────────────────────────────────────────────────────────
  titleSection: {
    gap: Spacing.xs,
  },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.PRIMARY_FIXED,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.PRIMARY,
  },
  stepBadgeText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  pageTitle: {
    ...Typography.headlineLg,
    color: Colors.ON_SURFACE,
    marginTop: Spacing.xs,
  },
  pageSubtitle: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 20,
  },
  // ── Avatar ────────────────────────────────────────────────────────────────
  avatarSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    gap: 4,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: Spacing.xs,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER_HIGH,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: Radius.full,
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderImage: {
    width: 96,
    height: 96,
    borderRadius: Radius.full,
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  avatarHint: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  // ── Form card ─────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  namesRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  fieldBlock: {
    gap: Spacing.xs,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  optionalTag: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  inputWrap: {
    height: 48,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inputWrapFocused: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderColor: Colors.PRIMARY,
  },
  input: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    height: '100%',
  },
  phoneInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  countryPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    backgroundColor: Colors.SURFACE_CONTAINER,
    borderRadius: Radius.DEFAULT,
    marginRight: Spacing.sm,
  },
  countryCodeText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  // ── Currency Card ─────────────────────────────────────────────────────────
  currencyCard: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  currencyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  currencyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  currencySymbolBadge: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencySymbolText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  currencyName: {
    ...Typography.headlineSm,
    color: Colors.ON_SURFACE,
  },
  currencySub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  currencyCheckBadge: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyDivider: {
    height: 1,
    backgroundColor: Colors.SURFACE_HIGH,
  },
  currencyBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  currencyNoteText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
    flex: 1,
  },
  changeLink: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
    paddingLeft: Spacing.sm,
  },
  // ── Dropdowns ─────────────────────────────────────────────────────────────
  dropdownCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.md,
    padding: Spacing.xs,
    gap: 2,
    borderWidth: 1,
    borderColor: Colors.SURFACE_HIGH,
    marginTop: Spacing.xs,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.DEFAULT,
  },
  dropdownItemActive: {
    backgroundColor: Colors.PRIMARY_FIXED + '40',
  },
  dropdownItemText: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    flex: 1,
  },
  currencyMiniSymbol: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── Trust Card ────────────────────────────────────────────────────────────
  trustCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  trustTitle: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  trustDesc: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    lineHeight: 18,
  },
  // ── Action Buttons ────────────────────────────────────────────────────────
  actionBlock: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  saveBtn: {
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.PRIMARY,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
    fontWeight: '700',
  },
  skipBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
  },
  skipBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  // ── Trust footer ──────────────────────────────────────────────────────────
  trustFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    paddingVertical: Spacing.sm,
  },
  offlineGreenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.SECONDARY,
  },
  trustFooterText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    fontSize: 12,
    textAlign: 'center',
  },
  // ── Toast ─────────────────────────────────────────────────────────────────
  toast: {
    position: 'absolute',
    bottom: Spacing.xl,
    alignSelf: 'center',
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    ...Shadows.md,
    maxWidth: '90%',
  },
  toastText: {
    ...Typography.labelMd,
    color: Colors.ON_SECONDARY_CONTAINER,
  },
});
