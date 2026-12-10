import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { useSignIn } from '@clerk/expo';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { SupportedLanguage, useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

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
        { opacity: anim, transform: [{ translateY }], pointerEvents: 'none' },
      ]}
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

// ─── Password Strength Evaluator ──────────────────────────────────────────────
function getPasswordStrength(password: string): { score: number; labelKey: 'passwordWeak' | 'passwordMedium' | 'passwordStrong'; color: string } {
  if (!password) return { score: 0, labelKey: 'passwordWeak', color: Colors.ERROR };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score >= 3) return { score: 3, labelKey: 'passwordStrong', color: Colors.SECONDARY };
  if (score >= 2) return { score: 2, labelKey: 'passwordMedium', color: Colors.TERTIARY };
  return { score: 1, labelKey: 'passwordWeak', color: Colors.ERROR };
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();

  const { signIn, fetchStatus } = useSignIn();

  // Phase state: 'request' = enter email; 'reset' = enter code + new password
  const [phase, setPhase] = useState<'request' | 'reset'>('request');

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secureText, setSecureText] = useState(true);

  const [emailFocused, setEmailFocused] = useState(false);
  const [codeFocused, setCodeFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Button animations
  const actionScale = useRef(new Animated.Value(1)).current;
  const loadingAnim = useRef(new Animated.Value(0)).current;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  // Loading animation
  useEffect(() => {
    if (isSubmitting) {
      Animated.loop(
        Animated.timing(loadingAnim, { toValue: 1, duration: 800, useNativeDriver: true })
      ).start();
    } else {
      loadingAnim.setValue(0);
    }
  }, [isSubmitting, loadingAnim]);

  const spinInterpolate = loadingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const passwordStrength = getPasswordStrength(newPassword);

  // Phase 1: Request Password Reset Code
  const handleRequestCode = async () => {
    if (isSubmitting) return;

    if (!email.trim() || !email.includes('@')) {
      showToast(t.signUp.toastError);
      return;
    }

    // Rate Limiting check
    const rateCheck = RateLimiter.check('forgot_password_request');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.forgotPassword.rateLimitWarning);
      }
      return;
    }

    const hourlyEmailCheck = RateLimiter.checkHourlyEmail(
      'forgot_password_request',
      email.trim(),
      3,
    );
    if (!hourlyEmailCheck.allowed) {
      showToast(
        t.forgotPassword.rateLimitLocked.replace(
          '{seconds}',
          String(hourlyEmailCheck.waitSeconds),
        ),
      );
      return;
    }

    if (!signIn) {
      showToast(t.common.loading);
      return;
    }

    setIsSubmitting(true);

    try {
      await signIn.create({
        identifier: email.trim(),
      });

      const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
      if (sendError) {
        RateLimiter.record('forgot_password_request', false);
        const remaining = RateLimiter.getRemainingLockout('forgot_password_request');
        if (remaining > 0) {
          showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(remaining)));
        } else {
          const msg = (sendError as any).errors?.[0]?.message || sendError.message || t.forgotPassword.toastError;
          showToast(msg);
        }
        setIsSubmitting(false);
        return;
      }

      RateLimiter.recordHourlyEmail('forgot_password_request', email.trim());
      RateLimiter.record('forgot_password_request', true);
      showToast(t.forgotPassword.toastLinkSent);
      setPhase('reset');
    } catch (err: any) {
      RateLimiter.record('forgot_password_request', false);
      const remaining = RateLimiter.getRemainingLockout('forgot_password_request');
      if (remaining > 0) {
        showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(remaining)));
      } else {
        const msg = err?.errors?.[0]?.message || err?.message || t.forgotPassword.toastError;
        showToast(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Phase 2: Submit Reset Code & New Password
  const handleResetPassword = async () => {
    if (isSubmitting) return;

    if (!code.trim() || code.trim().length < 6) {
      showToast(t.verifyEmail.toastInvalidCode);
      return;
    }

    if (!newPassword || newPassword.length < 8) {
      showToast(t.signUp.passwordWeak);
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast(t.signUp.passwordMismatch);
      return;
    }

    // Anti-brute-force rate check for password reset code
    const rateCheck = RateLimiter.check('forgot_password_submit');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.forgotPassword.rateLimitWarning);
      }
      return;
    }

    if (!signIn) {
      showToast(t.common.loading);
      return;
    }

    setIsSubmitting(true);

    try {
      const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({
        code: code.trim(),
      });

      if (verifyError) {
        RateLimiter.record('forgot_password_submit', false);
        const remaining = RateLimiter.getRemainingLockout('forgot_password_submit');
        if (remaining > 0) {
          showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(remaining)));
        } else {
          const msg = (verifyError as any).errors?.[0]?.message || verifyError.message || t.verifyEmail.toastInvalidCode;
          showToast(msg);
        }
        setIsSubmitting(false);
        return;
      }

      const { error: submitError } = await signIn.resetPasswordEmailCode.submitPassword({
        password: newPassword,
      });

      if (submitError) {
        RateLimiter.record('forgot_password_submit', false);
        const msg = (submitError as any).errors?.[0]?.message || submitError.message || t.forgotPassword.toastError;
        showToast(msg);
        setIsSubmitting(false);
        return;
      }

      RateLimiter.record('forgot_password_submit', true);

      if (signIn.status === 'complete') {
        showToast(t.forgotPassword.toastSuccess);
        await signIn.finalize({
          navigate: () => {
            router.replace('/(main)/dashboard' as any);
          },
        });
      }
    } catch (err: any) {
      RateLimiter.record('forgot_password_submit', false);
      const remaining = RateLimiter.getRemainingLockout('forgot_password_submit');
      if (remaining > 0) {
        showToast(t.forgotPassword.rateLimitLocked.replace('{seconds}', String(remaining)));
      } else {
        const msg = err?.errors?.[0]?.message || err?.message || t.forgotPassword.toastError;
        showToast(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ── Fixed Header Bar with Language Switcher (Always Visible) ── */}
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => (phase === 'reset' ? setPhase('request') : router.back())}
          accessibilityLabel={t.common.back}
          accessibilityRole="button"
        >
          <Text style={styles.backBtnText}>{t.common.back}</Text>
        </Pressable>

        <View style={styles.headerBrandRow}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <Text style={styles.logoText}>{t.forgotPassword.brand}</Text>
        </View>

        <View style={styles.langToggle}>
          {(['en', 'fr'] as SupportedLanguage[]).map((lng) => {
            const isActive = lang === lng;
            return (
              <Pressable
                key={lng}
                style={[styles.langTab, isActive && styles.langTabActive]}
                onPress={() => setLang(lng)}
                accessibilityLabel={`Switch to ${lng.toUpperCase()}`}
              >
                <Text style={[styles.langTabText, isActive && styles.langTabTextActive]}>
                  {lng.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { flexGrow: 1, paddingBottom: insets.bottom + 80 }]}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
        >

          {/* ── Hero Section ── */}
          <View style={styles.heroCard}>
            <View style={styles.heroIconContainer}>
              <View style={styles.heroIconInner}>
                <Image
                  source={require('@/assets/images/key.jpeg')}
                  style={{ width: 44, height: 44, borderRadius: Radius.md }}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.badgeIndicator}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={{ width: 12, height: 12, borderRadius: Radius.xs }}
                  resizeMode="contain"
                />
              </View>
            </View>

            <Text style={styles.heroTitle}>
              {phase === 'request' ? t.forgotPassword.title : t.forgotPassword.enterCodeTitle}
            </Text>
            <Text style={styles.heroSubtitle}>
              {phase === 'request'
                ? t.forgotPassword.subtitle
                : `${t.forgotPassword.enterCodeSubtitle} ${email}`}
            </Text>
          </View>

          {/* ── Form Card ── */}
          <View style={[styles.formCard, Shadows.sm]}>
            {phase === 'request' ? (
              // ── Phase 1: Email Form ──
              <>
                <View style={styles.fieldBlock}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>{t.forgotPassword.emailLabel}</Text>
                    <Text style={styles.fieldStatusHint}>{t.signIn.required}</Text>
                  </View>
                  <View style={[styles.inputContainer, emailFocused && styles.inputFocused]}>
                    <Image
                      source={require('@/assets/images/padlock.jpeg')}
                      style={{ width: 16, height: 16, marginRight: 8, borderRadius: 8 }}
                      resizeMode="cover"
                    />
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setEmailFocused(true)}
                      onBlur={() => setEmailFocused(false)}
                      placeholder={t.forgotPassword.emailPlaceholder}
                      placeholderTextColor={Colors.OUTLINE}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      accessibilityLabel={t.forgotPassword.emailLabel}
                    />
                  </View>
                </View>

                {/* Remember Password Hint */}
                <View style={styles.rememberHintRow}>
                  <Image
                    source={require('@/assets/images/padlock.jpeg')}
                    style={{ width: 14, height: 14, marginRight: 6, borderRadius: 7 }}
                    resizeMode="cover"
                  />
                  <Text style={styles.rememberHintText}>
                    {t.signUp.haveAccount}{' '}
                    <Text
                      style={styles.signInLinkText}
                      onPress={() => router.push('/(auth)/sign-in' as any)}
                    >
                      {t.signIn.signInBtn}
                    </Text>
                  </Text>
                </View>

                {/* Send Reset Code CTA */}
                <Pressable
                  onPressIn={() => Animated.spring(actionScale, { toValue: 0.99, useNativeDriver: true }).start()}
                  onPressOut={() => Animated.spring(actionScale, { toValue: 1.0, useNativeDriver: true }).start()}
                  onPress={handleRequestCode}
                  disabled={isSubmitting || !email.trim()}
                  accessibilityLabel={t.forgotPassword.sendResetBtn}
                >
                  <Animated.View
                    style={[
                      styles.actionBtn,
                      !email.trim() && styles.actionBtnDisabled,
                      { transform: [{ scale: actionScale }] },
                    ]}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color={Colors.ON_PRIMARY} />
                    ) : (
                      <Text style={styles.actionBtnText}>{t.forgotPassword.sendResetBtn}</Text>
                    )}
                  </Animated.View>
                </Pressable>

                {/* Back to Sign In button */}
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => router.push('/(auth)/sign-in' as any)}
                  accessibilityLabel={t.forgotPassword.backToSignIn}
                >
                  <Text style={styles.secondaryBtnText}>{t.forgotPassword.backToSignIn}</Text>
                </Pressable>
              </>
            ) : (
              // ── Phase 2: Code & New Password Form ──
              <>
                {/* 6-Digit Code */}
                <View style={styles.fieldBlock}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>{t.forgotPassword.codeLabel}</Text>
                    <Text style={styles.fieldStatusHint}>{t.signIn.required}</Text>
                  </View>
                  <View style={[styles.inputContainer, codeFocused && styles.inputFocused]}>
                    <Image
                      source={require('@/assets/images/key.jpeg')}
                      style={{ width: 16, height: 16, marginRight: 8, borderRadius: 8 }}
                      resizeMode="cover"
                    />
                    <TextInput
                      style={styles.input}
                      value={code}
                      onChangeText={(val) => setCode(val.replace(/[^0-9]/g, '').slice(0, 6))}
                      onFocus={() => setCodeFocused(true)}
                      onBlur={() => setCodeFocused(false)}
                      placeholder={t.forgotPassword.codePlaceholder}
                      placeholderTextColor={Colors.OUTLINE}
                      keyboardType="number-pad"
                      maxLength={6}
                      accessibilityLabel={t.forgotPassword.codeLabel}
                    />
                  </View>
                </View>

                {/* New Password */}
                <View style={styles.fieldBlock}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>{t.forgotPassword.newPasswordLabel}</Text>
                    {newPassword.length > 0 && (
                      <View style={[styles.strengthBadge, { backgroundColor: passwordStrength.color + '20' }]}>
                        <Text style={[styles.strengthBadgeText, { color: passwordStrength.color }]}>
                          {t.signUp[passwordStrength.labelKey]}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={[styles.inputContainer, passwordFocused && styles.inputFocused]}>
                    <Image
                      source={require('@/assets/images/padlock.jpeg')}
                      style={{ width: 16, height: 16, marginRight: 8, borderRadius: 8 }}
                      resizeMode="cover"
                    />
                    <TextInput
                      style={styles.input}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      placeholder={t.forgotPassword.newPasswordPlaceholder}
                      placeholderTextColor={Colors.OUTLINE}
                      secureTextEntry={secureText}
                      autoCapitalize="none"
                      accessibilityLabel={t.forgotPassword.newPasswordLabel}
                    />
                    <Pressable
                      style={styles.eyeBtn}
                      onPress={() => setSecureText((v) => !v)}
                      accessibilityLabel={secureText ? t.signIn.showPassword : t.signIn.hidePassword}
                    >
                      <Image
                        source={secureText ? require('@/assets/images/ClosedEye.png') : require('@/assets/images/OpenEye.png')}
                        style={{ width: 20, height: 20, borderRadius: Radius.full }}
                        resizeMode="contain"
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Confirm New Password */}
                <View style={styles.fieldBlock}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={styles.fieldLabel}>{t.signUp.confirmPasswordLabel}</Text>
                    {confirmPassword.length > 0 && newPassword === confirmPassword && (
                      <Text style={styles.matchedText}>● {t.signUp.passwordStrong}</Text>
                    )}
                  </View>
                  <View style={[styles.inputContainer, confirmPasswordFocused && styles.inputFocused]}>
                    <Image
                      source={require('@/assets/images/padlock.jpeg')}
                      style={{ width: 16, height: 16, marginRight: 8, borderRadius: Radius.xs }}
                      resizeMode="contain"
                    />
                    <TextInput
                      style={styles.input}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setConfirmPasswordFocused(true)}
                      onBlur={() => setConfirmPasswordFocused(false)}
                      placeholder={t.signUp.confirmPasswordPlaceholder}
                      placeholderTextColor={Colors.OUTLINE}
                      secureTextEntry={secureText}
                      autoCapitalize="none"
                      accessibilityLabel={t.signUp.confirmPasswordLabel}
                    />
                    <Pressable
                      style={styles.eyeBtn}
                      onPress={() => setSecureText((v) => !v)}
                      accessibilityLabel={secureText ? t.signIn.showPassword : t.signIn.hidePassword}
                    >
                      <Image
                        source={secureText ? require('@/assets/images/ClosedEye.png') : require('@/assets/images/OpenEye.png')}
                        style={{ width: 20, height: 20, borderRadius: Radius.full }}
                        resizeMode="contain"
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Reset Password CTA */}
                <Pressable
                  onPressIn={() => Animated.spring(actionScale, { toValue: 0.99, useNativeDriver: true }).start()}
                  onPressOut={() => Animated.spring(actionScale, { toValue: 1.0, useNativeDriver: true }).start()}
                  onPress={handleResetPassword}
                  disabled={isSubmitting || code.length < 6 || !newPassword}
                  accessibilityLabel={t.forgotPassword.resetPasswordBtn}
                >
                  <Animated.View
                    style={[
                      styles.actionBtn,
                      (code.length < 6 || !newPassword) && styles.actionBtnDisabled,
                      { transform: [{ scale: actionScale }] },
                    ]}
                  >
                    {isSubmitting ? (
                      <ActivityIndicator size="small" color={Colors.ON_PRIMARY} />
                    ) : (
                      <Text style={styles.actionBtnText}>{t.forgotPassword.resetPasswordBtn}</Text>
                    )}
                  </Animated.View>
                </Pressable>

                {/* Resend code or change email address */}
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setPhase('request')}
                  accessibilityLabel="Resend email or change address"
                >
                  <Text style={styles.secondaryBtnText}>Resend or change email address</Text>
                </Pressable>
              </>
            )}
          </View>

          {/* ── Trust Footer (Anonymous) ── */}
          <View style={styles.trustFooter}>
            <View style={styles.trustBadge}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 14, height: 14, marginRight: 6, borderRadius: 7 }}
                resizeMode="cover"
              />
              <Text style={styles.trustBadgeText}>
                {t.common.securedBy} <Text style={{ fontWeight: '700' }}>256-bit SSL / TLS</Text>
              </Text>
            </View>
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
  // ── Hero Section ──────────────────────────────────────────────────────────
  heroCard: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  heroIconContainer: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY_FIXED,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
    position: 'relative',
  },
  heroIconInner: {
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOWEST,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    backgroundColor: Colors.PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.SURFACE_LOWEST,
  },
  heroTitle: {
    ...Typography.headlineLg,
    color: Colors.ON_SURFACE,
    textAlign: 'center',
  },
  heroSubtitle: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE_VARIANT,
    textAlign: 'center',
    maxWidth: 300,
  },
  // ── Form Card ─────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  fieldBlock: {
    gap: Spacing.xs,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  fieldStatusHint: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: Spacing.md,
    height: 48,
  },
  inputFocused: {
    borderColor: Colors.PRIMARY,
    backgroundColor: Colors.SURFACE_LOWEST,
  },
  inputPrefix: {
    fontSize: 16,
    marginRight: Spacing.xs,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingVertical: 0,
    fontSize: Typography.bodyMd.fontSize,
    fontWeight: Typography.bodyMd.fontWeight,
    color: Colors.ON_SURFACE,
  },
  eyeBtn: {
    padding: Spacing.xs,
  },
  rememberHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: 2,
  },
  hintIcon: {
    fontSize: 14,
  },
  rememberHintText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  signInLinkText: {
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  strengthBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  strengthBadgeText: {
    ...Typography.labelSm,
    fontWeight: '700',
  },
  matchedText: {
    ...Typography.labelSm,
    color: Colors.SECONDARY,
    fontWeight: '700',
  },
  actionBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    ...Shadows.md,
  },
  actionBtnDisabled: {
    opacity: 0.6,
  },
  actionBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
  },
  secondaryBtn: {
    height: 44,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
    fontWeight: '600',
  },
  // ── Trust Footer ──────────────────────────────────────────────────────────
  trustFooter: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.SURFACE_HIGH + '60',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
  },
  trustBadgeText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  // ── Toast ─────────────────────────────────────────────────────────────────
  toast: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    ...Shadows.md,
    borderWidth: 1,
    borderColor: Colors.SECONDARY,
  },
  toastText: {
    ...Typography.labelMd,
    color: Colors.ON_SECONDARY_CONTAINER,
    flex: 1,
  },
});
