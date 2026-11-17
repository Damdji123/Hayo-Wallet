import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { useSignUp } from '@clerk/expo';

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
        { opacity: anim, transform: [{ translateY }] },
      ]}
      pointerEvents="none"
    >
      <Text style={{ fontSize: 16, color: Colors.ON_SECONDARY_CONTAINER }}>✓</Text>
      <Text style={styles.toastText}>{message}</Text>
    </Animated.View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function VerifyEmailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ email?: string }>();
  const { lang, setLang, t } = useLanguage();

  const { signUp, fetchStatus } = useSignUp();

  const targetEmail = params.email || signUp?.emailAddress || 'your email';

  // 6-digit code state
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [isResending, setIsResending] = useState(false);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Hidden text input ref
  const inputRef = useRef<any>(null);

  // Button animations
  const verifyScale = useRef(new Animated.Value(1)).current;
  const loadingAnim = useRef(new Animated.Value(0)).current;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  // 60-second countdown timer for resend button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Loading spinner animation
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

  // Verify action with RateLimiting & Clerk
  const handleVerify = async () => {
    if (isSubmitting) return;

    if (code.trim().length < 6) {
      showToast(t.verifyEmail.toastInvalidCode);
      return;
    }

    // Security & Anti-Brute-Force check
    const rateCheck = RateLimiter.check('verify_email');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.verifyEmail.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.signIn.rateLimitWarning);
      }
      return;
    }

    if (!signUp) {
      showToast(t.common.loading);
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await signUp.verifications.verifyEmailCode({
        code: code.trim(),
      });

      if (error) {
        RateLimiter.record('verify_email', false);
        const remaining = RateLimiter.getRemainingLockout('verify_email');
        if (remaining > 0) {
          showToast(t.verifyEmail.rateLimitLocked.replace('{seconds}', String(remaining)));
        } else {
          const msg = (error as any).errors?.[0]?.message || error.message || t.verifyEmail.toastInvalidCode;
          showToast(msg);
        }
        setIsSubmitting(false);
        return;
      }

      RateLimiter.record('verify_email', true);

      if (signUp.status === 'complete') {
        showToast(t.verifyEmail.toastSuccess);
        await signUp.finalize({
          navigate: () => {
            router.replace('/(auth)/complete-profile' as any);
          },
        });
      }
    } catch (err: any) {
      RateLimiter.record('verify_email', false);
      const remaining = RateLimiter.getRemainingLockout('verify_email');
      if (remaining > 0) {
        showToast(t.verifyEmail.rateLimitLocked.replace('{seconds}', String(remaining)));
      } else {
        const msg = err?.errors?.[0]?.message || err?.message || t.verifyEmail.toastInvalidCode;
        showToast(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resend code action with RateLimiting
  const handleResend = async () => {
    if (resendCooldown > 0 || isResending) return;

    const rateCheck = RateLimiter.check('resend_verification_email');
    if (!rateCheck.allowed) {
      showToast(t.signIn.rateLimitWarning);
      return;
    }

    if (!signUp) {
      showToast(t.common.loading);
      return;
    }

    setIsResending(true);

    try {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) {
        RateLimiter.record('resend_verification_email', false);
        const msg = (error as any).errors?.[0]?.message || error.message || t.signUp.toastError;
        showToast(msg);
      } else {
        RateLimiter.record('resend_verification_email', true);
        setResendCooldown(60);
        showToast(t.verifyEmail.toastResent);
      }
    } catch (err: any) {
      RateLimiter.record('resend_verification_email', false);
      const msg = err?.errors?.[0]?.message || err?.message || t.signUp.toastError;
      showToast(msg);
    } finally {
      setIsResending(false);
    }
  };

  // Focus input on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ── Fixed Header Bar with Language Switcher (Always Visible) ── */}
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityLabel={t.common.back}
          accessibilityRole="button"
        >
          <Image
            source={require('@/assets/images/icons/arrow-left.png')}
            style={{ width: 18, height: 18 }}
            resizeMode="contain"
          />
        </Pressable>

        <View style={styles.headerBrandRow}>
          <Image
            source={require('@/assets/images/Shared-Logo.jpeg')}
            style={styles.headerLogo}
            resizeMode="cover"
          />
          <Text style={styles.logoText}>{t.verifyEmail.brand}</Text>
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
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + Spacing.xl }]}
          keyboardShouldPersistTaps="handled"
        >

          {/* ── Hero section ── */}
          <View style={styles.heroCard}>
            <View style={styles.heroIconContainer}>
              <View style={styles.heroIconInner}>
                <Image
                  source={require('@/assets/images/icons/mail.png')}
                  style={{ width: 44, height: 44 }}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.badgeIndicator}>
                <Image
                  source={require('@/assets/images/icons/check.png')}
                  style={{ width: 10, height: 10 }}
                  resizeMode="contain"
                />
              </View>
            </View>

            <Text style={styles.heroTitle}>{t.verifyEmail.title}</Text>
            <Text style={styles.heroSubtitle}>{t.verifyEmail.subtitle}</Text>

            {/* Target Email Chip */}
            <View style={styles.emailChipRow}>
              <Text style={styles.emailChipText} numberOfLines={1}>
                {targetEmail}
              </Text>
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Edit email address"
                style={styles.editEmailBtn}
              >
                <Text style={styles.editEmailBtnText}>✏️</Text>
              </Pressable>
            </View>
          </View>

          {/* ── 6-Digit OTP Form Card ── */}
          <View style={[styles.formCard, Shadows.sm]}>
            <View style={styles.codeHeaderRow}>
              <Text style={styles.codeLabel}>{t.verifyEmail.codeLabel}</Text>
              <Text style={styles.codeSubLabel}>6-digit code</Text>
            </View>

            {/* Hidden TextInput overlaid to capture keyboard events & paste */}
            <TextInput
              ref={inputRef}
              value={code}
              onChangeText={(text) => {
                const cleaned = text.replace(/[^0-9]/g, '').slice(0, 6);
                setCode(cleaned);
              }}
              keyboardType="number-pad"
              maxLength={6}
              style={styles.hiddenInput}
              autoFocus
              textContentType="oneTimeCode"
            />

            {/* 6 Discrete Visual Input Cells */}
            <Pressable
              style={styles.otpGrid}
              onPress={() => inputRef.current?.focus()}
              accessibilityLabel="6-digit verification code input"
            >
              {[0, 1, 2, 3, 4, 5].map((index) => {
                const digit = code[index] || '';
                const isCurrent = code.length === index;
                const isFilled = digit.length > 0;

                return (
                  <View
                    key={index}
                    style={[
                      styles.otpCell,
                      isCurrent && styles.otpCellActive,
                      isFilled && styles.otpCellFilled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.otpCellText,
                        isCurrent && styles.otpCellTextActive,
                      ]}
                    >
                      {digit}
                    </Text>
                  </View>
                );
              })}
            </Pressable>

            {/* Helper Security Hint */}
            <View style={styles.hintRow}>
              <Image
                source={require('@/assets/images/icons/shield-check.png')}
                style={{ width: 14, height: 14, marginRight: 6 }}
                resizeMode="contain"
              />
              <Text style={styles.hintText}>{t.verifyEmail.securityHint}</Text>
            </View>

            {/* Verify & Continue CTA */}
            <Pressable
              onPressIn={() => Animated.spring(verifyScale, { toValue: 0.99, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(verifyScale, { toValue: 1.0, useNativeDriver: true }).start()}
              onPress={handleVerify}
              disabled={isSubmitting || code.length < 6}
              accessibilityLabel={t.verifyEmail.verifyBtn}
            >
              <Animated.View
                style={[
                  styles.verifyBtn,
                  code.length < 6 && styles.verifyBtnDisabled,
                  { transform: [{ scale: verifyScale }] },
                ]}
              >
                {isSubmitting ? (
                  <Animated.Text style={[styles.verifyBtnText, { transform: [{ rotate: spinInterpolate }] }]}>
                    ⏳
                  </Animated.Text>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.verifyBtnText}>{t.verifyEmail.verifyBtn}</Text>
                    <Image
                      source={require('@/assets/images/icons/arrow-right.png')}
                      style={{ width: 16, height: 16, marginLeft: 8 }}
                      resizeMode="contain"
                    />
                  </View>
                )}
              </Animated.View>
            </Pressable>

            {/* Resend Code Row with Cooldown */}
            <View style={styles.resendContainer}>
              <View style={styles.resendRow}>
                <Text style={styles.resendPrompt}>{t.verifyEmail.resendPrompt}</Text>
                {resendCooldown > 0 ? (
                  <View style={styles.cooldownBadge}>
                    <Text style={styles.cooldownText}>
                      {t.verifyEmail.resendCountdown} {resendCooldown}s
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={handleResend}
                    disabled={isResending}
                    accessibilityLabel={t.verifyEmail.resendBtn}
                  >
                    <Text style={styles.resendBtnText}>
                      {isResending ? t.common.loading : t.verifyEmail.resendBtn}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {/* ── Security Trust Footer (Anonymous) ── */}
          <View style={styles.trustFooter}>
            <View style={styles.trustBadge}>
              <Image
                source={require('@/assets/images/icons/shield-check.png')}
                style={{ width: 14, height: 14, marginRight: 6 }}
                resizeMode="contain"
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
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_CONTAINER + '80',
    alignItems: 'center',
    justifyContent: 'center',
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
  },
  emailChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.SURFACE_LOWEST,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    marginTop: Spacing.xs,
    maxWidth: '90%',
  },
  emailChipText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY_DARK,
    fontWeight: '700',
  },
  editEmailBtn: {
    padding: 2,
  },
  editEmailBtnText: {
    fontSize: 12,
  },
  // ── Form card ─────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  codeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  codeLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  codeSubLabel: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
  otpGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: Spacing.xs,
  },
  otpCell: {
    flex: 1,
    height: 54,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  otpCellActive: {
    borderColor: Colors.PRIMARY,
    backgroundColor: Colors.SURFACE_LOWEST,
    ...Shadows.sm,
  },
  otpCellFilled: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderColor: Colors.OUTLINE_VARIANT,
  },
  otpCellText: {
    ...Typography.headlineMd,
    color: Colors.ON_SURFACE,
    fontWeight: '700',
  },
  otpCellTextActive: {
    color: Colors.PRIMARY,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: 2,
  },
  hintIcon: {
    fontSize: 14,
  },
  hintText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    flex: 1,
  },
  verifyBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    ...Shadows.md,
  },
  verifyBtnDisabled: {
    opacity: 0.6,
  },
  verifyBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
  },
  resendContainer: {
    borderTopWidth: 1,
    borderTopColor: Colors.SURFACE_HIGH,
    paddingTop: Spacing.md,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  resendPrompt: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  cooldownBadge: {
    backgroundColor: Colors.SURFACE_LOW,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  cooldownText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  resendBtnText: {
    ...Typography.labelMd,
    color: Colors.PRIMARY,
    fontWeight: '700',
  },
  // ── Trust footer ──────────────────────────────────────────────────────────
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
