import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import NextTopLoader from 'nextjs-toploader';
import React, { Suspense } from 'react';

import './globals.css';

import { getAuthMode, isPublicAdminAllowed } from '@/lib/auth-mode';
import { getConfig } from '@/lib/config';
import {
  detectLocaleFromAcceptLanguage,
  isAppLocale,
  LOCALE_COOKIE_KEY,
} from '@/lib/locale';

import { BangumiSubscriptionProvider } from '@/contexts/BangumiSubscriptionContext';
import { DownloadManagerProvider } from '@/contexts/DownloadManagerContext';
import { GlobalCacheProvider } from '@/contexts/GlobalCacheContext';
import { LocaleProvider } from '@/contexts/LocaleContext';

import { GlobalErrorIndicator } from '../components/GlobalErrorIndicator';
import NavbarGate from '../components/NavbarGate';
import ParticleBackground from '../components/ParticleBackground';
import { SiteProvider } from '../components/SiteProvider';
import { ThemeProvider } from '../components/ThemeProvider';
import TopNavbar from '../components/TopNavbar';

const inter = Inter({ subsets: ['latin'] });
export const dynamic = 'force-dynamic';

async function getInitialLocale() {
  const cookieStore = await cookies();
  const savedCookie = cookieStore.get(LOCALE_COOKIE_KEY)?.value;
  if (isAppLocale(savedCookie)) {
    return savedCookie;
  }

  const headerStore = await headers();
  return detectLocaleFromAcceptLanguage(headerStore.get('accept-language'));
}

// 动态生成 metadata，支持配置更新后的标题变化
export async function generateMetadata(): Promise<Metadata> {
  const initialLocale = await getInitialLocale();
  const storageType = process.env.NEXT_PUBLIC_STORAGE_TYPE || 'localstorage';
  const config = await getConfig();
  let siteName = process.env.NEXT_PUBLIC_SITE_NAME || 'DecoTV';
  if (storageType !== 'localstorage') {
    siteName = config.SiteConfig.SiteName;
  }

  return {
    title: siteName,
    description: initialLocale === 'zh-TW' ? '影視聚合' : '影视聚合',
    manifest: '/manifest.json',
  };
}

export const viewport: Viewport = {
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLocale = await getInitialLocale();
  const storageType = process.env.NEXT_PUBLIC_STORAGE_TYPE || 'localstorage';

  let siteName = process.env.NEXT_PUBLIC_SITE_NAME || 'DecoTV';
  let announcement =
    process.env.ANNOUNCEMENT ||
    '本网站仅提供影视信息搜索服务，所有内容均来自第三方网站。本站不存储任何视频资源，不对任何内容的准确性、合法性、完整性负责。';

  let doubanProxyType = process.env.NEXT_PUBLIC_DOUBAN_PROXY_TYPE || 'auto';
  let doubanProxy = process.env.NEXT_PUBLIC_DOUBAN_PROXY || '';
  let doubanImageProxyType =
    process.env.NEXT_PUBLIC_DOUBAN_IMAGE_PROXY_TYPE || 'auto';
  let doubanImageProxy = process.env.NEXT_PUBLIC_DOUBAN_IMAGE_PROXY || '';
  let disableYellowFilter =
    process.env.NEXT_PUBLIC_DISABLE_YELLOW_FILTER === 'true';
  let fluidSearch = process.env.NEXT_PUBLIC_FLUID_SEARCH !== 'false';
  let searchResultLoadMode =
    process.env.NEXT_PUBLIC_SEARCH_RESULT_LOAD_MODE === 'pagination'
      ? 'pagination'
      : 'infinite';
  let privateLibraryEnabled = false;
  let customCategories = [] as {
    name: string;
    type: 'movie' | 'tv';
    query: string;
  }[];
  if (storageType !== 'localstorage') {
    const config = await getConfig();
    siteName = config.SiteConfig.SiteName;
    announcement = config.SiteConfig.Announcement;

    doubanProxyType = config.SiteConfig.DoubanProxyType;
    doubanProxy = config.SiteConfig.DoubanProxy;
    doubanImageProxyType = config.SiteConfig.DoubanImageProxyType;
    doubanImageProxy = config.SiteConfig.DoubanImageProxy;
    disableYellowFilter = config.SiteConfig.DisableYellowFilter;
    customCategories = config.CustomCategories.filter(
      (category) => !category.disabled,
    ).map((category) => ({
      name: category.name || '',
      type: category.type,
      query: category.query,
    }));
    fluidSearch = config.SiteConfig.FluidSearch;
    searchResultLoadMode =
      config.SiteConfig.SearchResultLoadMode === 'pagination'
        ? 'pagination'
        : 'infinite';
    privateLibraryEnabled = Boolean(
      config.PrivateLibraryConfig?.connectors?.some((item) => item.enabled),
    );
  }

  // 将运行时配置注入到全局 window 对象，供客户端在运行时读取
  const runtimeConfig = {
    STORAGE_TYPE: process.env.NEXT_PUBLIC_STORAGE_TYPE || 'localstorage',
    DOUBAN_PROXY_TYPE: doubanProxyType,
    DOUBAN_PROXY: doubanProxy,
    DOUBAN_IMAGE_PROXY_TYPE: doubanImageProxyType,
    DOUBAN_IMAGE_PROXY: doubanImageProxy,
    DISABLE_YELLOW_FILTER: disableYellowFilter,
    CUSTOM_CATEGORIES: customCategories,
    FLUID_SEARCH: fluidSearch,
    SEARCH_RESULT_LOAD_MODE: searchResultLoadMode,
    PRIVATE_LIBRARY_ENABLED: privateLibraryEnabled,
    AUTH_MODE: getAuthMode(),
    PUBLIC_ALLOW_ADMIN: isPublicAdminAllowed(),
  };

  return (
    <html
      lang={initialLocale}
      data-locale={initialLocale}
      suppressHydrationWarning
    >
      <head>
        <meta
          name='viewport'
          content='width=device-width, initial-scale=1.0, viewport-fit=cover'
        />
        <link rel='apple-touch-icon' href='/icons/icon-192x192.png' />
        {/* 将配置序列化后直接写入脚本，浏览器端可通过 window.RUNTIME_CONFIG 获取 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `window.RUNTIME_CONFIG = ${JSON.stringify(runtimeConfig)};`,
          }}
        />
      </head>
      <body
        className={`${inter.className} min-h-screen bg-white text-gray-900 dark:bg-black dark:text-gray-200 bg-animated-gradient`}
      >
        {/* 顶部进度条：点击链接瞬间显示，消除"死机感" */}
        <NextTopLoader
          color='#ec4899'
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={false}
          easing='ease'
          speed={200}
          shadow='0 0 10px #ec4899,0 0 5px #ec4899'
        />
        <GlobalCacheProvider>
          <LocaleProvider initialLocale={initialLocale}>
            <ThemeProvider
              attribute='class'
              defaultTheme='system'
              enableSystem
              disableTransitionOnChange
            >
              <DownloadManagerProvider>
                <BangumiSubscriptionProvider>
                  <SiteProvider siteName={siteName} announcement={announcement}>
                    <ParticleBackground />
                    <NavbarGate>
                      <Suspense fallback={null}>
                        <TopNavbar />
                      </Suspense>
                    </NavbarGate>
                    {children}
                    <GlobalErrorIndicator />
                  </SiteProvider>
                </BangumiSubscriptionProvider>
              </DownloadManagerProvider>
            </ThemeProvider>
          </LocaleProvider>
        </GlobalCacheProvider>
      </body>
    </html>
  );
}
