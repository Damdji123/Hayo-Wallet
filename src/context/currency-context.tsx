import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import currencyCodes from 'currency-codes';
import { getAuthToken } from '@/services/api';
import { usersApi } from '@/services/backend';

// ─── Common Currency Symbols & Country Flags ─────────────────────────────────
const POPULAR_CURRENCY_SYMBOLS: Record<string, { symbol: string; flag: string }> = {
  UGX: { symbol: 'USh', flag: '🇺🇬' },
  XOF: { symbol: 'CFA', flag: '🇸🇳' },
  XAF: { symbol: 'FCFA', flag: '🇨🇲' },
  USD: { symbol: '$', flag: '🇺🇸' },
  EUR: { symbol: '€', flag: '🇪🇺' },
  GBP: { symbol: '£', flag: '🇬🇧' },
  KES: { symbol: 'KSh', flag: '🇰🇪' },
  TZS: { symbol: 'TSh', flag: '🇹🇿' },
  RWF: { symbol: 'FRw', flag: '🇷🇼' },
  NGN: { symbol: '₦', flag: '🇳🇬' },
  GHS: { symbol: 'GH₵', flag: '🇬🇭' },
  ZAR: { symbol: 'R', flag: '🇿🇦' },
  CAD: { symbol: 'CA$', flag: '🇨🇦' },
  AUD: { symbol: 'A$', flag: '🇦🇺' },
  CHF: { symbol: 'CHF', flag: '🇨🇭' },
  JPY: { symbol: '¥', flag: '🇯🇵' },
  CNY: { symbol: '¥', flag: '🇨🇳' },
  INR: { symbol: '₹', flag: '🇮🇳' },
  AED: { symbol: 'AED', flag: '🇦🇪' },
  SAR: { symbol: 'SAR', flag: '🇸🇦' },
  BRL: { symbol: 'R$', flag: '🇧🇷' },
  EGP: { symbol: 'E£', flag: '🇪🇬' },
  MAD: { symbol: 'MAD', flag: '🇲🇦' },
};

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  digits: number;
  flag: string;
  countries: string[];
}

export interface CurrencyContextType {
  currency: CurrencyInfo;
  setCurrencyCode: (code: string) => void;
  hydrateCurrencyCode: (code: string) => void;
  formatAmount: (amount: number, overrideCode?: string) => string;
  formatMinorUnits: (minorUnits: number, overrideCode?: string) => string;
  toMinorUnits: (amount: number, overrideCode?: string) => number;
  fromMinorUnits: (minorUnits: number, overrideCode?: string) => number;
  allCurrencies: CurrencyInfo[];
  isSelectorOpen: boolean;
  openCurrencySelector: () => void;
  closeCurrencySelector: () => void;
  openCurrencyModal: () => void;
}

// Build standardized list from free library `currency-codes`
const ALL_CURRENCIES: CurrencyInfo[] = (currencyCodes.data || []).map((item: any) => {
  const meta = POPULAR_CURRENCY_SYMBOLS[item.code] || {
    symbol: item.code,
    flag: '',
  };
  return {
    code: item.code,
    name: item.currency,
    digits: typeof item.digits === 'number' ? item.digits : 2,
    symbol: meta.symbol,
    flag: meta.flag,
    countries: item.countries || [],
  };
}).filter((item: CurrencyInfo) => !!item.code && item.code.length === 3);

// Default to UGX (East Africa anchor)
const DEFAULT_CURRENCY = ALL_CURRENCIES.find((c) => c.code === 'UGX') || {
  code: 'UGX',
  name: 'Uganda Shilling',
  symbol: 'USh',
  digits: 0,
  flag: '🇺🇬',
  countries: ['Uganda'],
};

const CurrencyContext = createContext<CurrencyContextType>({
  currency: DEFAULT_CURRENCY,
  setCurrencyCode: () => {},
  hydrateCurrencyCode: () => {},
  formatAmount: (amount: number) => `UGX ${amount.toLocaleString()}`,
  formatMinorUnits: (minorUnits: number) => `UGX ${minorUnits.toLocaleString()}`,
  toMinorUnits: (amount: number) => Math.round(amount),
  fromMinorUnits: (minorUnits: number) => minorUnits,
  allCurrencies: ALL_CURRENCIES,
  isSelectorOpen: false,
  openCurrencySelector: () => {},
  closeCurrencySelector: () => {},
  openCurrencyModal: () => {},
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currentCode, setCurrentCode] = useState<string>('UGX');
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);

  const currency = useMemo(() => {
    return ALL_CURRENCIES.find((c) => c.code === currentCode) || DEFAULT_CURRENCY;
  }, [currentCode]);

  const hydrateCurrencyCode = useCallback((code: string) => {
    const found = ALL_CURRENCIES.find((c) => c.code === code.toUpperCase());
    if (found) {
      setCurrentCode(found.code);
    }
  }, []);

  const setCurrencyCode = useCallback((code: string) => {
    const found = ALL_CURRENCIES.find((c) => c.code === code.toUpperCase());
    if (found) {
      setCurrentCode(found.code);
      void getAuthToken().then((token) => {
        if (token) {
          usersApi.updateMe({ preferredCurrency: found.code }).catch(() => {});
        }
      });
    }
  }, []);

  /**
   * Formats a financial amount according to currency precision and symbol.
   * e.g. formatAmount(80000, 'UGX') -> "UGX 80,000"
   * e.g. formatAmount(45.5, 'USD') -> "USD 45.50"
   */
  const formatAmount = useCallback(
    (amount: number, overrideCode?: string): string => {
      const cur = overrideCode
        ? ALL_CURRENCIES.find((c) => c.code === overrideCode) || currency
        : currency;

      const formattedNumber = amount.toLocaleString('en-US', {
        minimumFractionDigits: cur.digits,
        maximumFractionDigits: cur.digits,
      });

      return `${cur.code} ${formattedNumber}`;
    },
    [currency],
  );

  /**
   * Section 23 compliance: Financial integers without float drift.
   */
  const toMinorUnits = useCallback(
    (amount: number, overrideCode?: string): number => {
      const cur = overrideCode
        ? ALL_CURRENCIES.find((c) => c.code === overrideCode) || currency
        : currency;
      const factor = Math.pow(10, cur.digits);
      return Math.round(amount * factor);
    },
    [currency],
  );

  const fromMinorUnits = useCallback(
    (minorUnits: number, overrideCode?: string): number => {
      const cur = overrideCode
        ? ALL_CURRENCIES.find((c) => c.code === overrideCode) || currency
        : currency;
      const factor = Math.pow(10, cur.digits);
      return minorUnits / factor;
    },
    [currency],
  );

  const formatMinorUnits = useCallback(
    (minorUnits: number, overrideCode?: string): string => {
      return formatAmount(fromMinorUnits(minorUnits, overrideCode), overrideCode);
    },
    [formatAmount, fromMinorUnits],
  );

  const value = useMemo(
    () => ({
      currency,
      setCurrencyCode,
      hydrateCurrencyCode,
      formatAmount,
      formatMinorUnits,
      toMinorUnits,
      fromMinorUnits,
      allCurrencies: ALL_CURRENCIES,
      isSelectorOpen,
      openCurrencySelector: () => setIsSelectorOpen(true),
      closeCurrencySelector: () => setIsSelectorOpen(false),
      openCurrencyModal: () => setIsSelectorOpen(true),
    }),
    [
      currency,
      setCurrencyCode,
      hydrateCurrencyCode,
      formatAmount,
      formatMinorUnits,
      toMinorUnits,
      fromMinorUnits,
      isSelectorOpen,
    ],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return ctx;
}
