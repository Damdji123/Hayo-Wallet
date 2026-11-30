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
import { useAuth, useClerk, useSignUp, useUser } from '@clerk/expo';
import { useSocialAuth } from '@/hooks/use-social-auth';
import { getClerkErrorMessage } from '@/utils/clerk-errors';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useLanguage } from '@/context/language-context';
import { RateLimiter } from '@/utils/rate-limiter';

// ─── Toast ────────────────────────────────────────────────────────────────────
function Toast({ message, visible }: { message: string; visible: boolean }) {
  const anim = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(anim, { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(anim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 20, duration: 300, useNativeDriver: true }),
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

// ─── Divider with label ───────────────────────────────────────────────────────
function OrDivider({ label }: { label: string }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>{label}</Text>
      <View style={styles.dividerLine} />
    </View>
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
export default function SignUpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lang, setLang, t } = useLanguage();

  const { signUp, fetchStatus } = useSignUp();
  const { isLoaded: isAuthLoaded, isSignedIn, signOut } = useAuth();
  const { setActive, client } = useClerk();
  const { user } = useUser();
  const { startSocialAuth, activeStrategy, isSocialLoading } = useSocialAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secureText, setSecureText] = useState(true);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [firstNameFocused, setFirstNameFocused] = useState(false);
  const [lastNameFocused, setLastNameFocused] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // If user is already authenticated, route directly to dashboard
  useEffect(() => {
    if (isAuthLoaded && isSignedIn) {
      router.replace('/(main)/dashboard' as any);
    }
  }, [isAuthLoaded, isSignedIn]);

  const signUpScale = useRef(new Animated.Value(1)).current;
  const loadingAnim = useRef(new Animated.Value(0)).current;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  };

  const pwdStrength = getPasswordStrength(password);

  const handleSignUp = async () => {
    if (isLoading || fetchStatus === 'fetching') return;

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      showToast(t.signUp.toastError);
      return;
    }

    if (password !== confirmPassword) {
      showToast(t.signUp.passwordMismatch);
      return;
    }

    if (!agreeTerms) {
      showToast(lang === 'fr' ? 'Veuillez accepter les conditions d’utilisation.' : 'Please accept the Terms of Service.');
      return;
    }

    // Rate Limiter Check for Sign Up
    const rateCheck = RateLimiter.check('signup_email');
    if (!rateCheck.allowed) {
      if (rateCheck.waitSeconds > 1) {
        showToast(t.signUp.rateLimitLocked.replace('{seconds}', String(rateCheck.waitSeconds)));
      } else {
        showToast(t.signUp.rateLimitWarning);
      }
      return;
    }

    if (!signUp) {
      showToast(t.common.loading);
      return;
    }

    setIsLoading(true);

    try {
      const res = await signUp.password({
        emailAddress: email.trim(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });

      const error = res?.error;
      if (error) {
        const errorMsg = (error as any).errors?.[0]?.message || error.message || '';
        const errorCode = (error as any).errors?.[0]?.code || '';
        const lowerMsg = errorMsg.toLowerCase();

        // If session already exists on device
        if (
          errorCode === 'session_exists' ||
          lowerMsg.includes('session already exist') ||
          lowerMsg.includes('already signed in')
        ) {
          const currentEmail = user?.primaryEmailAddress?.emailAddress;
          if (currentEmail && currentEmail.toLowerCase() === email.trim().toLowerCase()) {
            showToast(t.signIn.toastSuccess);
            router.replace('/(main)/dashboard' as any);
            setIsLoading(false);
            return;
          }

          // Clear old session so new user can sign up cleanly
          await signOut();
          const retryRes = await signUp.password({
            emailAddress: email.trim(),
            password,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
          });
          if (retryRes?.error) {
            showToast(getClerkErrorMessage(retryRes.error, t.signUp.toastError));
            setIsLoading(false);
            return;
          }
        } else {
          RateLimiter.record('signup_email', false);
          const remaining = RateLimiter.getRemainingLockout('signup_email');
          if (remaining > 0) {
            showToast(t.signUp.rateLimitLocked.replace('{seconds}', String(remaining)));
          } else {
            showToast(errorMsg || t.signUp.toastError);
          }
          setIsLoading(false);
          return;
        }
      }

      RateLimiter.record('signup_email', true);

      // Send verification code
      const sendRes = await signUp.verifications.sendEmailCode();
      if (sendRes?.error) {
        showToast(getClerkErrorMessage(sendRes.error, t.signUp.toastError));
        setIsLoading(false);
        return;
      }

      showToast(t.signUp.toastSuccess);

      router.push({
        pathname: '/(auth)/verify-email' as any,
        params: { email: email.trim() },
      });
    } catch (err: any) {
      const errorMsg = err?.errors?.[0]?.message || err?.message || '';
      const errorCode = err?.errors?.[0]?.code || '';
      const lowerMsg = errorMsg.toLowerCase();

      if (
        errorCode === 'session_exists' ||
        lowerMsg.includes('session already exist') ||
        lowerMsg.includes('already signed in')
      ) {
        showToast(t.signIn.toastSuccess);
        router.replace('/(main)/dashboard' as any);
        return;
      }

      RateLimiter.record('signup_email', false);
      const remaining = RateLimiter.getRemainingLockout('signup_email');
      if (remaining > 0) {
        showToast(t.signUp.rateLimitLocked.replace('{seconds}', String(remaining)));
      } else {
        showToast(getClerkErrorMessage(err, t.signUp.toastError));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSSO = async (strategy: 'oauth_google' | 'oauth_facebook') => {
    if (isLoading || isSocialLoading) return;
    const result = await startSocialAuth(strategy);

    if (result.status === 'success') {
      showToast(t.signIn.toastSuccess);
      router.replace('/(main)/dashboard' as any);
      return;
    }
    if (result.status === 'incomplete') {
      router.replace('/(auth)/complete-profile' as any);
      return;
    }
    if (result.status === 'cancelled') {
      showToast(t.signIn.toastSSOCancelled);
      return;
    }
    if (result.status === 'timeout') {
      showToast(t.signIn.toastSSOTimeout);
      return;
    }
    if (result.status === 'rate_limited') {
      showToast(t.signUp.rateLimitWarning);
      return;
    }
    if (result.status === 'error') {
      const lower = (result.message || '').toLowerCase();
      if (lower.includes('already signed in') || lower.includes('session already exist')) {
        showToast(t.signIn.toastSuccess);
        router.replace('/(main)/dashboard' as any);
        return;
      }
      showToast(result.message || t.signIn.toastSSOError);
      return;
    }
  };

  // Loading spinner rotation
  useEffect(() => {
    if (isLoading) {
      Animated.loop(
        Animated.timing(loadingAnim, { toValue: 1, duration: 800, useNativeDriver: true })
      ).start();
    } else {
      loadingAnim.setValue(0);
    }
  }, [isLoading, loadingAnim]);

  const spinInterpolate = loadingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const isSubmitting = isLoading || fetchStatus === 'fetching';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ── Fixed Header Bar with Language Switcher (Always Visible) ── */}
      <View style={styles.headerBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t.signUp.backAria}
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
          <Text style={styles.logoText}>{t.signUp.brand}</Text>
        </View>

        {/* Right language toggle */}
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
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 80 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >

          {/* ── Welcome hero card ── */}
          <View style={[styles.heroCard, Shadows.sm]}>
            <View style={styles.heroBlobAmbient} />
            <View style={styles.heroContent}>
              <View style={{ flex: 1, gap: Spacing.sm }}>
                <View style={styles.pillBadge}>
                  <Image
                    source={require('@/assets/images/Shared-Logo.jpeg')}
                    style={{ width: 14, height: 14, borderRadius: 7 }}
                    resizeMode="cover"
                  />
                  <Text style={styles.pillBadgeText}>Quick 2-Minute Setup</Text>
                </View>
                <Text style={styles.heroTitle}>{t.signUp.title}</Text>
                <Text style={styles.heroSub}>{t.signUp.subtitle}</Text>
              </View>
              <View style={[styles.walletTile, Shadows.sm]}>
                <Image
                  source={require('@/assets/images/Shared-Logo.jpeg')}
                  style={styles.heroLogo}
                  resizeMode="contain"
                />
              </View>
            </View>
          </View>

          {/* ── Form Card ── */}
          <View style={[styles.formCard, Shadows.sm]}>
            {/* Names row */}
            <View style={styles.namesRow}>
              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>{t.signUp.firstNameLabel}</Text>
                <View style={[styles.inputWrap, firstNameFocused && styles.inputWrapFocused]}>
                  <TextInput
                    style={styles.input}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder={t.signUp.firstNamePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                    onFocus={() => setFirstNameFocused(true)}
                    onBlur={() => setFirstNameFocused(false)}
                    accessibilityLabel={t.signUp.firstNameLabel}
                  />
                </View>
              </View>
              <View style={[styles.fieldBlock, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>{t.signUp.lastNameLabel}</Text>
                <View style={[styles.inputWrap, lastNameFocused && styles.inputWrapFocused]}>
                  <TextInput
                    style={styles.input}
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder={t.signUp.lastNamePlaceholder}
                    placeholderTextColor={Colors.OUTLINE}
                    onFocus={() => setLastNameFocused(true)}
                    onBlur={() => setLastNameFocused(false)}
                    accessibilityLabel={t.signUp.lastNameLabel}
                  />
                </View>
              </View>
            </View>

            {/* Email field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t.signUp.emailLabel}</Text>
              <View style={[styles.inputWrap, emailFocused && styles.inputWrapFocused]}>
                <Text style={styles.inputIcon}>@</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder={t.signUp.emailPlaceholder}
                  placeholderTextColor={Colors.OUTLINE}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                  accessibilityLabel={t.signUp.emailLabel}
                />
              </View>
            </View>

            {/* Password field */}
            <View style={styles.fieldBlock}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.fieldLabel}>{t.signUp.passwordLabel}</Text>
                {password.length > 0 && (
                  <View style={styles.pwdIndicator}>
                    <View style={[styles.pwdDot, { backgroundColor: pwdStrength.color }]} />
                    <Text style={[styles.pwdIndicatorText, { color: pwdStrength.color }]}>
                      {t.signUp[pwdStrength.labelKey]}
                    </Text>
                  </View>
                )}
              </View>
              <View style={[styles.inputWrap, passwordFocused && styles.inputWrapFocused]}>
                <Image
                  source={require('@/assets/images/key.jpeg')}
                  style={styles.inputFieldIcon}
                  resizeMode="contain"
                />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t.signUp.passwordPlaceholder}
                  placeholderTextColor={Colors.OUTLINE}
                  secureTextEntry={secureText}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  accessibilityLabel={t.signUp.passwordLabel}
                />
                <Pressable
                  style={styles.eyeToggle}
                  onPress={() => setSecureText(v => !v)}
                  accessibilityLabel="Toggle password visibility"
                >
                  <Image
                    source={secureText ? require('@/assets/images/ClosedEye.png') : require('@/assets/images/OpenEye.png')}
                    style={styles.eyeIconImage}
                    resizeMode="contain"
                  />
                </Pressable>
              </View>
            </View>

            {/* Confirm Password field */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>{t.signUp.confirmPasswordLabel}</Text>
              <View style={[styles.inputWrap, confirmPasswordFocused && styles.inputWrapFocused]}>
                <Image
                  source={require('@/assets/images/padlock.jpeg')}
                  style={styles.inputFieldIcon}
                  resizeMode="contain"
                />
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder={t.signUp.confirmPasswordPlaceholder}
                  placeholderTextColor={Colors.OUTLINE}
                  secureTextEntry={secureText}
                  onFocus={() => setConfirmPasswordFocused(true)}
                  onBlur={() => setConfirmPasswordFocused(false)}
                  accessibilityLabel={t.signUp.confirmPasswordLabel}
                />
                <Pressable
                  style={styles.eyeToggle}
                  onPress={() => setSecureText(v => !v)}
                  accessibilityLabel="Toggle password visibility"
                >
                  <Image
                    source={secureText ? require('@/assets/images/ClosedEye.png') : require('@/assets/images/OpenEye.png')}
                    style={styles.eyeIconImage}
                    resizeMode="contain"
                  />
                </Pressable>
              </View>
            </View>

            {/* Terms checkbox */}
            <Pressable
              style={styles.termsRow}
              onPress={() => setAgreeTerms(v => !v)}
              accessibilityLabel="Agree to terms and privacy policy"
            >
              <View style={[styles.checkbox, agreeTerms && styles.checkboxChecked]}>
                {agreeTerms && (
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.ON_PRIMARY }} />
                )}
              </View>
              <Text style={styles.termsText}>
                {t.signUp.termsAgreement}{' '}
                <Text style={styles.termsLink}>{t.signUp.termsLink}</Text> &amp;{' '}
                <Text style={styles.termsLink}>{t.signUp.privacyLink}</Text>
              </Text>
            </Pressable>

            {/* Create Account button */}
            <Pressable
              onPressIn={() => Animated.spring(signUpScale, { toValue: 0.99, useNativeDriver: true }).start()}
              onPressOut={() => Animated.spring(signUpScale, { toValue: 1.0, useNativeDriver: true }).start()}
              onPress={handleSignUp}
              disabled={isSubmitting}
              accessibilityLabel={t.signUp.createAccountBtn}
            >
              <Animated.View style={[styles.signUpBtn, { transform: [{ scale: signUpScale }] }]}>
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={Colors.ON_PRIMARY} />
                ) : (
                  <Text style={styles.signUpBtnText}>{t.signUp.createAccountBtn}</Text>
                )}
              </Animated.View>
            </Pressable>
          </View>

          {/* ── Or divider (Moved to Bottom) ── */}
          <OrDivider label={t.signUp.orContinueWith} />

          {/* ── Social SSO grid at Bottom with fully rounded logos ── */}
          <View style={styles.ssoGrid}>
            <Pressable
              style={[styles.ssoBtn, Shadows.sm]}
              onPress={() => handleSSO('oauth_google')}
              disabled={isSubmitting}
              accessibilityLabel={`Sign up with ${t.signUp.google}`}
            >
              <Image source={require('@/assets/images/google.png')} style={styles.ssoLogo} />
              <Text style={styles.ssoBtnText}>{t.signUp.google}</Text>
            </Pressable>
            <Pressable
              style={[styles.ssoBtn, Shadows.sm]}
              onPress={() => handleSSO('oauth_facebook')}
              disabled={isSubmitting}
              accessibilityLabel={`Sign up with ${t.signUp.facebook}`}
            >
              <Image source={require('@/assets/images/facebook.png')} style={styles.ssoLogo} />
              <Text style={styles.ssoBtnText}>{t.signUp.facebook}</Text>
            </Pressable>
          </View>

          {/* ── Sign In redirect ── */}
          <View style={styles.signInRow}>
            <Text style={styles.signInText}>{t.signUp.haveAccount} </Text>
            <Pressable
              onPress={() => router.push('/(auth)/sign-in' as any)}
              accessibilityLabel={t.signUp.signInLink}
            >
              <Text style={styles.signInLink}>{t.signUp.signInLink}</Text>
            </Pressable>
          </View>

          {/* ── Anonymous Security Trust footer ── */}
          <View style={styles.trustFooter}>
            <View style={[styles.securityPill, Shadows.sm]}>
              <Image
                source={require('@/assets/images/padlock.jpeg')}
                style={{ width: 14, height: 14, borderRadius: 7, marginRight: 6 }}
                resizeMode="cover"
              />
              <Text style={styles.securityText}>{t.common.securedBy} 256-bit Encryption</Text>
            </View>
          </View>

          {/* ── Captcha mount point ── */}
          <View nativeID="auth-captcha" />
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
  // ── Hero card ─────────────────────────────────────────────────────────────
  heroCard: {
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBlobAmbient: {
    position: 'absolute',
    right: -24,
    bottom: -24,
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: Colors.PRIMARY_FIXED,
    opacity: 0.6,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  pillBadgeText: {
    ...Typography.labelSm,
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  heroTitle: {
    ...Typography.headlineLg,
    color: Colors.ON_SURFACE,
  },
  heroSub: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  walletTile: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.SURFACE_LOWEST,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroLogo: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
  },
  // ── SSO grid ──────────────────────────────────────────────────────────────
  ssoGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  ssoBtn: {
    flex: 1,
    height: 44,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  ssoBtnText: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  ssoLogo: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
  },
  // ── Divider ───────────────────────────────────────────────────────────────
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.SURFACE_HIGH,
  },
  dividerText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
    textTransform: 'uppercase',
  },
  // ── Form card ─────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderRadius: Radius.lg,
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
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    ...Typography.labelMd,
    color: Colors.ON_SURFACE,
  },
  pwdIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pwdDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pwdIndicatorText: {
    ...Typography.labelSm,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  inputWrapFocused: {
    backgroundColor: Colors.SURFACE_LOWEST,
    borderColor: Colors.PRIMARY,
  },
  inputIcon: {
    fontSize: 16,
    color: Colors.ON_SURFACE_VARIANT,
    marginRight: Spacing.sm,
  },
  inputFieldIcon: {
    width: 20,
    height: 20,
    marginRight: Spacing.sm,
    borderRadius: Radius.xs,
  },
  eyeIconImage: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
  },
  input: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
  },
  eyeToggle: {
    padding: Spacing.xs,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.OUTLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: Colors.PRIMARY,
    borderColor: Colors.PRIMARY,
  },
  termsText: {
    ...Typography.bodySm,
    color: Colors.ON_SURFACE_VARIANT,
    flex: 1,
  },
  termsLink: {
    color: Colors.PRIMARY,
    fontWeight: '600',
  },
  signUpBtn: {
    height: 48,
    backgroundColor: Colors.PRIMARY,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    shadowColor: Colors.PRIMARY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    marginTop: Spacing.xs,
  },
  signUpBtnText: {
    ...Typography.labelLg,
    color: Colors.ON_PRIMARY,
  },
  // ── Sign in redirect ──────────────────────────────────────────────────────
  signInRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signInText: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE_VARIANT,
  },
  signInLink: {
    ...Typography.labelLg,
    color: Colors.PRIMARY,
  },
  // ── Trust footer ──────────────────────────────────────────────────────────
  trustFooter: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  securityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.SURFACE_LOW,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  securityText: {
    ...Typography.labelSm,
    color: Colors.ON_SURFACE_VARIANT,
  },
  // ── Toast ─────────────────────────────────────────────────────────────────
  toast: {
    position: 'absolute',
    bottom: 24,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Colors.SECONDARY_CONTAINER,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    ...Shadows.md,
  },
  toastText: {
    ...Typography.bodySm,
    color: Colors.ON_SECONDARY_CONTAINER,
    fontWeight: '600',
    flex: 1,
  },
});
