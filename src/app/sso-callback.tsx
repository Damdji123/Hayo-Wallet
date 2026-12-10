import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@clerk/expo';
import { AuthenticateWithRedirectCallback } from '@clerk/react';

import { Colors, Radius, Shadows, Spacing, Typography } from '@/constants/theme';
import { useLanguage } from '@/context/language-context';
import { validateInternalRedirect } from '@/utils/security-validation';

WebBrowser.maybeCompleteAuthSession();

export default function SSOCallback() {
  const router = useRouter();
  const { t } = useLanguage();
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (isLoaded) {
      if (isSignedIn) {
        router.replace(validateInternalRedirect('/(main)/dashboard') as any);
      } else {
        const timer = setTimeout(() => {
          router.replace(validateInternalRedirect('/(auth)/sign-in') as any);
        }, 2000);
        return () => clearTimeout(timer);
      }
    }
  }, [isLoaded, isSignedIn, router]);

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' && (
        <AuthenticateWithRedirectCallback
          signUpFallbackRedirectUrl={validateInternalRedirect('/(auth)/complete-profile')}
          signInFallbackRedirectUrl={validateInternalRedirect('/(main)/dashboard')}
        />
      )}
      <View style={[styles.card, Shadows.md]}>
        <ActivityIndicator size="large" color={Colors.PRIMARY} />
        <Text style={styles.text}>{t.common.loading}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.SURFACE_LOWEST,
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    alignItems: 'center',
    gap: Spacing.md,
    minWidth: 200,
  },
  text: {
    ...Typography.bodyMd,
    color: Colors.ON_SURFACE,
    fontWeight: '500',
  },
});
