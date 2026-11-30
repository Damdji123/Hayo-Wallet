import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useClerk, useSSO } from '@clerk/expo';

import { RateLimiter } from '@/utils/rate-limiter';
import { getClerkErrorMessage } from '@/utils/clerk-errors';

// Ensures OAuth popup or deep link returns control back to the app
WebBrowser.maybeCompleteAuthSession();

export type SocialStrategy = 'oauth_google' | 'oauth_facebook';

export type SocialAuthResult =
  | { status: 'success' }
  | { status: 'cancelled' }
  | { status: 'incomplete'; missingFields: string[] }
  | { status: 'rate_limited'; waitSeconds: number }
  | { status: 'timeout' }
  | { status: 'error'; message: string };

/** 45 seconds ceiling for OAuth round-trip prevents infinite loading spinner */
export const SSO_TIMEOUT_MS = 45_000;

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
}

export function useSocialAuth() {
  useWarmUpBrowser();
  const { startSSOFlow } = useSSO();
  const { setActive, client } = useClerk();
  const [activeStrategy, setActiveStrategy] = useState<SocialStrategy | null>(null);
  const inFlight = useRef(false);

  const startSocialAuth = useCallback(
    async (strategy: SocialStrategy): Promise<SocialAuthResult> => {
      if (inFlight.current) return { status: 'error', message: 'Auth request already in progress' };

      const key = `sso_${strategy}`;
      const rate = RateLimiter.check(key);
      if (!rate.allowed) return { status: 'rate_limited', waitSeconds: rate.waitSeconds };

      inFlight.current = true;
      setActiveStrategy(strategy);

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<SocialAuthResult>((resolve) => {
        timeoutId = setTimeout(() => resolve({ status: 'timeout' }), SSO_TIMEOUT_MS);
      });

      const flowPromise = (async (): Promise<SocialAuthResult> => {
        try {
          const redirectUrl = AuthSession.makeRedirectUri({ path: 'sso-callback' });
          const { createdSessionId, setActive: ssoSetActive, signUp, signIn, authSessionResult } =
            await startSSOFlow({
              strategy,
              redirectUrl,
            });

          const activeFn = ssoSetActive || setActive;

          // 1. New session created (Sign In or Sign Up completed via OAuth)
          if (createdSessionId) {
            if (activeFn) {
              await activeFn({ session: createdSessionId });
            }
            return { status: 'success' };
          }

          // 2. User dismissed or cancelled the web authentication modal
          const type = authSessionResult?.type;
          if (type === 'cancel' || type === 'dismiss' || type === 'locked') {
            return { status: 'cancelled' };
          }

          // 3. Existing session found on signIn or signUp resource
          const existingSessionId =
            (signIn as any)?.existingSession?.sessionId ||
            (signUp as any)?.existingSession?.sessionId ||
            (signIn as any)?.createdSessionId ||
            (signUp as any)?.createdSessionId;

          if (existingSessionId) {
            if (activeFn) {
              await activeFn({ session: existingSessionId });
            }
            return { status: 'success' };
          }

          // 4. Missing required profile fields (e.g. phone or custom metadata)
          if (signUp?.status === 'missing_requirements') {
            return {
              status: 'incomplete',
              missingFields: [...((signUp as any).missingFields ?? [])],
            };
          }

          // 5. Client already has an active session
          const clientSessionId = client?.sessions?.[0]?.id;
          if (clientSessionId && activeFn) {
            await activeFn({ session: clientSessionId });
            return { status: 'success' };
          }

          return { status: 'incomplete', missingFields: [] };
        } catch (err: unknown) {
          const errMsg = getClerkErrorMessage(err, 'Authentication failed. Please try again.');
          const errCode = (err as any)?.errors?.[0]?.code || (err as any)?.code || '';
          const lowerMsg = errMsg.toLowerCase();

          // If user is already signed in or session exists, activate & treat as success!
          if (
            errCode === 'session_exists' ||
            lowerMsg.includes('already signed in') ||
            lowerMsg.includes('session already exist')
          ) {
            const activeSessionId = client?.sessions?.[0]?.id;
            if (activeSessionId && setActive) {
              try {
                await setActive({ session: activeSessionId });
              } catch {
                // ignore if already active
              }
            }
            return { status: 'success' };
          }

          return {
            status: 'error',
            message: errMsg,
          };
        }
      })();

      try {
        const result = await Promise.race([flowPromise, timeoutPromise]);
        if (result.status === 'timeout') {
          try {
            await WebBrowser.dismissAuthSession();
          } catch {
            // ignore dismiss error
          }
        }
        RateLimiter.record(key, result.status === 'success' || result.status === 'cancelled');
        return result;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        inFlight.current = false;
        setActiveStrategy(null);
      }
    },
    [startSSOFlow, setActive, client],
  );

  return {
    startSocialAuth,
    activeStrategy,
    isSocialLoading: activeStrategy !== null,
  };
}
