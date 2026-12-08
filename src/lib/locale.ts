export type AppLocale = 'zh-TW' | 'zh-CN';

export const DEFAULT_LOCALE: AppLocale = 'zh-CN';
export const LOCALE_STORAGE_KEY = 'decotv_locale';
export const LOCALE_COOKIE_KEY = 'decotv_locale';

const TRADITIONAL_ZH_TAG_RE = /^zh-(?:tw|hk|mo|hant)(?:-|$)/i;
const SIMPLIFIED_ZH_TAG_RE = /^zh(?:$|-(?:cn|sg|hans)(?:-|$))/i;

export function isAppLocale(value?: string | null): value is AppLocale {
  return value === 'zh-TW' || value === 'zh-CN';
}

export function normalizeLocale(
  value?: string | null,
  fallback: AppLocale = DEFAULT_LOCALE,
): AppLocale {
  return isAppLocale(value) ? value : fallback;
}

export function detectLocaleFromLanguageTags(
  tags?: readonly string[] | null,
): AppLocale {
  if (!tags || tags.length === 0) {
    return DEFAULT_LOCALE;
  }

  for (const rawTag of tags) {
    const tag = rawTag.trim();
    if (!tag) {
      continue;
    }

    if (TRADITIONAL_ZH_TAG_RE.test(tag)) {
      return 'zh-TW';
    }

    if (SIMPLIFIED_ZH_TAG_RE.test(tag)) {
      return 'zh-CN';
    }
  }

  return DEFAULT_LOCALE;
}

export function detectLocaleFromAcceptLanguage(
  acceptLanguage?: string | null,
): AppLocale {
  if (!acceptLanguage || !acceptLanguage.trim()) {
    return DEFAULT_LOCALE;
  }

  const parsed: Array<{ tag: string; q: number; index: number }> = [];
  const parts = acceptLanguage.split(',');

  for (let index = 0; index < parts.length; index += 1) {
    const segment = parts[index]?.trim();
    if (!segment) {
      continue;
    }

    const [rawTag, ...params] = segment.split(';');
    const tag = rawTag?.trim() ?? '';
    if (!tag) {
      continue;
    }

    let q = 1;
    let validQ = true;
    for (const param of params) {
      const trimmedParam = param.trim();
      if (trimmedParam.toLowerCase().startsWith('q=')) {
        const parsedQ = Number(trimmedParam.slice(2).trim());
        if (!Number.isFinite(parsedQ) || parsedQ <= 0 || parsedQ > 1) {
          validQ = false;
          break;
        }
        q = parsedQ;
      }
    }

    if (validQ) {
      parsed.push({ tag, q, index });
    }
  }

  parsed.sort((a, b) => b.q - a.q || a.index - b.index);
  return detectLocaleFromLanguageTags(parsed.map((item) => item.tag));
}

function readCookieLocale(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }

  const prefix = `${LOCALE_COOKIE_KEY}=`;
  const parts = document.cookie ? document.cookie.split(';') : [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }

  return null;
}

export function getSavedClientLocale(): AppLocale | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isAppLocale(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }

  const cookieLocale = readCookieLocale();
  if (isAppLocale(cookieLocale)) {
    return cookieLocale;
  }

  return null;
}

export function persistClientLocale(locale: AppLocale): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }

  if (typeof document !== 'undefined') {
    document.cookie = `${LOCALE_COOKIE_KEY}=${encodeURIComponent(locale)}; path=/; max-age=31536000; samesite=lax`;
  }
}
