import { useEffect, useRef } from 'react';
import { useAuth } from '@clerk/expo';
import { setAuthTokenGetter } from '@/services/api';
import { usersApi } from '@/services/backend';
import { useCurrency } from '@/context/currency-context';
import { useLanguage } from '@/context/language-context';

export function ApiAuthBridge() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { hydrateCurrencyCode } = useCurrency();
  const { hydrateLang } = useLanguage();
  const hydratedUserRef = useRef<string | null>(null);

  useEffect(() => {
    setAuthTokenGetter(async () => {
      if (!isLoaded || !isSignedIn || !getToken) {
        return null;
      }
      try {
        return await getToken();
      } catch {
        return null;
      }
    });

    return () => {
      setAuthTokenGetter(null);
    };
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      hydratedUserRef.current = null;
      return;
    }

    if (hydratedUserRef.current === userId) {
      return;
    }
    hydratedUserRef.current = userId;

    let cancelled = false;

    usersApi
      .getMe()
      .then((me) => {
        if (cancelled) return;
        if (me.language === 'FR' || me.language === 'EN') {
          hydrateLang(me.language === 'FR' ? 'fr' : 'en');
        }
        if (me.preferredCurrency) {
          hydrateCurrencyCode(me.preferredCurrency);
        }
      })
      .catch(() => {
        // Offline or backend unavailable — fail silently so UI remains responsive
        if (!cancelled) {
          hydratedUserRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, userId, hydrateLang, hydrateCurrencyCode]);

  return null;
}
