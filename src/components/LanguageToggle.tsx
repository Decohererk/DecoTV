'use client';

import { useLocale } from '@/contexts/LocaleContext';

export function LanguageToggle() {
  const { isTraditional, toggleLocale } = useLocale();
  const label = isTraditional ? '切換為简体中文' : '切换为繁體中文';

  return (
    <button
      type='button'
      onClick={toggleLocale}
      data-no-locale-convert='true'
      className='w-10 h-10 p-2 rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-200/50 dark:text-gray-300 dark:hover:bg-gray-700/50 transition-colors'
      aria-label={label}
      title={label}
    >
      <span className='inline-flex items-center justify-center w-6 h-6 rounded-md border border-current/25 text-xs font-semibold leading-none'>
        {isTraditional ? '繁' : '简'}
      </span>
    </button>
  );
}
