import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { LanguageProvider } from '@/context/language-context';
import { CurrencyProvider } from '@/context/currency-context';
import { OfflineSyncProvider } from '@/context/offline-sync-context';
import { RealtimeProvider } from '@/context/realtime-context';
import { IdleTimeoutProvider } from '@/context/idle-timeout-context';
import { AdsProvider } from '@/context/ads-context';
import { CurrencySelectorModal } from '@/components/currency-selector-modal';
import { ApiAuthBridge } from '@/components/api-auth-bridge';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
  throw new Error('Missing authentication publishable key configuration.');
}

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <LanguageProvider>
        <CurrencyProvider>
          <OfflineSyncProvider>
            <RealtimeProvider>
              <IdleTimeoutProvider>
                <AdsProvider>
                  <ApiAuthBridge />
                  <Stack screenOptions={{ headerShown: false }} />
                  <CurrencySelectorModal />
                </AdsProvider>
              </IdleTimeoutProvider>
            </RealtimeProvider>
          </OfflineSyncProvider>
        </CurrencyProvider>
      </LanguageProvider>
    </ClerkProvider>
  );
}