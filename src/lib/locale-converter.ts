import { Converter, type ConvertText, CustomConverter } from 'opencc-js';

import type { AppLocale } from '@/lib/locale';

const HAS_CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const MAX_CACHE_ENTRIES = 4000;

const TAIWAN_ORTHOGRAPHY_OVERRIDES: ReadonlyArray<[string, string]> = [
  ['賬號', '帳號'],
  ['賬戶', '帳戶'],
  ['自定義', '自訂'],
  ['默認', '預設'],
  ['緩存', '快取'],
  ['服務器', '伺服器'],
  ['鏈接', '連結'],
  ['在線', '線上'],
  ['軟件', '軟體'],
  ['硬件', '硬體'],
];

let baseConvert: ConvertText | null = null;
let postNormalize: ConvertText | null = null;
const conversionCache = new Map<string, string>();

function getConverters(): {
  base: ConvertText;
  normalize: ConvertText;
} {
  if (!baseConvert) {
    baseConvert = Converter({ from: 'cn', to: 'twp' });
  }
  if (!postNormalize) {
    postNormalize = CustomConverter(TAIWAN_ORTHOGRAPHY_OVERRIDES);
  }
  return { base: baseConvert, normalize: postNormalize };
}

export function toTraditionalUI(text: string): string {
  if (!text || !HAS_CJK_RE.test(text)) {
    return text;
  }

  const cached = conversionCache.get(text);
  if (cached !== undefined) {
    return cached;
  }

  const { base, normalize } = getConverters();
  const converted = normalize(base(text));

  if (conversionCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = conversionCache.keys().next().value;
    if (oldestKey !== undefined) {
      conversionCache.delete(oldestKey);
    }
  }
  conversionCache.set(text, converted);

  return converted;
}

export function convertForLocale(text: string, locale: AppLocale): string {
  return locale === 'zh-TW' ? toTraditionalUI(text) : text;
}
