'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  createDomLocaleController,
  type DomLocaleController,
} from '@/lib/dom-locale';
import {
  type AppLocale,
  DEFAULT_LOCALE,
  getSavedClientLocale,
  normalizeLocale,
  persistClientLocale,
} from '@/lib/locale';

interface LocaleContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  toggleLocale: () => void;
  isTraditional: boolean;
  t: (zhTW: string, zhCN: string) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => undefined,
  toggleLocale: () => undefined,
  isTraditional: false,
  t: (zhTW, zhCN) => (DEFAULT_LOCALE === 'zh-TW' ? zhTW : zhCN),
});

export function LocaleProvider({
  initialLocale = DEFAULT_LOCALE,
  children,
}: {
  initialLocale?: AppLocale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<AppLocale>(() =>
    normalizeLocale(initialLocale),
  );
  const controllerRef = useRef<DomLocaleController | null>(null);

  useEffect(() => {
    const normalizedInitial = normalizeLocale(initialLocale);
    const saved = getSavedClientLocale();
    if (saved !== null) {
      persistClientLocale(saved);
      if (saved !== normalizedInitial) {
        setLocaleState(saved);
      }
    }
  }, [initialLocale]);

  useEffect(() => {
    let cancelled = false;

    if (typeof document === 'undefined') {
      return undefined;
    }

    document.documentElement.lang = locale;
    document.documentElement.dataset.locale = locale;

    const syncDomLocale = async () => {
      if (locale === 'zh-TW') {
        if (!controllerRef.current) {
          const { toTraditionalUI } = await import('@/lib/locale-converter');
          if (cancelled) {
            return;
          }
          if (!controllerRef.current) {
            controllerRef.current = createDomLocaleController(
              document,
              toTraditionalUI,
            );
          }
        }
        controllerRef.current.applyTraditional();
      } else if (controllerRef.current) {
        controllerRef.current.restoreOriginal();
      }
    };

    void syncDomLocale();

    return () => {
      cancelled = true;
    };
  }, [locale]);

  useEffect(() => {
    return () => {
      controllerRef.current?.disconnect();
      controllerRef.current = null;
    };
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    const normalized = normalizeLocale(next);
    persistClientLocale(normalized);
    setLocaleState(normalized);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: AppLocale = prev === 'zh-TW' ? 'zh-CN' : 'zh-TW';
      persistClientLocale(next);
      return next;
    });
  }, []);

  const t = useCallback(
    (zhTW: string, zhCN: string) => (locale === 'zh-TW' ? zhTW : zhCN),
    [locale],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      isTraditional: locale === 'zh-TW',
      t,
    }),
    [locale, setLocale, toggleLocale, t],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
