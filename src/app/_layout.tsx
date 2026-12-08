import { ClerkProvider } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { LanguageProvider } from '@/context/language-context';
import { CurrencyProvider } from '@/context/currency-context';
import { OfflineSyncProvider } from '@/context/offline-sync-context';
import { RealtimeProvider } from '@/context/realtime-context';
import { CurrencySelectorModal } from '@/components/currency-selector-modal';
import { ApiAuthBridge } from '@/components/api-auth-bridge';

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
  throw new Error("Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add your key to .env.local.\nRun: 1) clerk auth login  2) clerk link  3) clerk env pull — then restart the dev server.");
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
              <ApiAuthBridge />
              <Stack screenOptions={{ headerShown: false }} />
              <CurrencySelectorModal />
            </RealtimeProvider>
          </OfflineSyncProvider>
        </CurrencyProvider>
      </LanguageProvider>
    </ClerkProvider>
  );
}