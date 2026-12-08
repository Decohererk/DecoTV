/* global afterEach, describe, expect, it */

const {
  convertElementTree,
  createDomLocaleController,
  restoreElementTree,
} = require('../src/lib/dom-locale');
const { detectLocaleFromAcceptLanguage } = require('../src/lib/locale');
const { toTraditionalUI } = require('../src/lib/locale-converter');

describe('detectLocaleFromAcceptLanguage', () => {
  it('detects Traditional Chinese locales from Accept-Language headers', () => {
    expect(detectLocaleFromAcceptLanguage('zh-TW,zh;q=0.9,en;q=0.8')).toBe(
      'zh-TW',
    );
    expect(detectLocaleFromAcceptLanguage('zh-HK,zh-TW;q=0.9')).toBe('zh-TW');
    expect(detectLocaleFromAcceptLanguage('zh-MO')).toBe('zh-TW');
    expect(detectLocaleFromAcceptLanguage('zh-Hant-TW,en-US;q=0.8')).toBe(
      'zh-TW',
    );
    expect(detectLocaleFromAcceptLanguage('en-US,en;q=0.9,zh-TW;q=0.8')).toBe(
      'zh-TW',
    );
    expect(detectLocaleFromAcceptLanguage('zh-CN;q=0.5,zh-TW;q=0.9')).toBe(
      'zh-TW',
    );
  });

  it('falls back to Simplified Chinese for Simplified, generic zh, non-Chinese, or empty headers', () => {
    expect(detectLocaleFromAcceptLanguage('zh-CN,zh-TW;q=0.8,zh;q=0.7')).toBe(
      'zh-CN',
    );
    expect(detectLocaleFromAcceptLanguage('zh-SG,zh;q=0.9')).toBe('zh-CN');
    expect(detectLocaleFromAcceptLanguage('zh,en;q=0.8')).toBe('zh-CN');
    expect(detectLocaleFromAcceptLanguage('en-US,en;q=0.9')).toBe('zh-CN');
    expect(detectLocaleFromAcceptLanguage('')).toBe('zh-CN');
    expect(detectLocaleFromAcceptLanguage(null)).toBe('zh-CN');
    expect(detectLocaleFromAcceptLanguage(undefined)).toBe('zh-CN');
  });
});

describe('toTraditionalUI', () => {
  it('converts core DecoTV Simplified Chinese UI phrases to Taiwan Traditional Chinese', () => {
    const cases = [
      ['首页', '首頁'],
      ['搜索', '搜尋'],
      ['设置', '設定'],
      ['恢复默认', '恢復預設'],
      ['追番缓存', '追番快取'],
      ['创建新账号', '建立新帳號'],
      ['自定义代理', '自訂代理'],
      ['服务器代理', '伺服器代理'],
      ['视频', '影片'],
      ['登录', '登入'],
    ];

    for (const [input, expected] of cases) {
      expect(toTraditionalUI(input)).toBe(expected);
    }
  });

  it('leaves pure ASCII and URLs untouched', () => {
    expect(toTraditionalUI('DecoTV v1.5.0')).toBe('DecoTV v1.5.0');
    expect(toTraditionalUI('https://example.com/api/search?q=test')).toBe(
      'https://example.com/api/search?q=test',
    );
    expect(toTraditionalUI('')).toBe('');
  });
});

describe('DOM localization tree conversion and restoration', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.title = '';
  });

  it('converts text nodes and convertible attributes while skipping protected elements and restoring losslessly', () => {
    const container = document.createElement('div');
    container.innerHTML = [
      '<span id="nav">首页</span>',
      '<input id="search-input" placeholder="搜索电影、剧集" value="设置保留值" />',
      '<button id="btn" title="恢复默认" aria-label="追番缓存">设置</button>',
      '<img id="poster" alt="视频封面" src="https://example.com/a.jpg" />',
      '<textarea id="ta">用户输入的默认设置</textarea>',
      '<code id="code">服务器代理</code>',
      '<pre id="pre">自定义代理</pre>',
      '<script id="script">const label = "登录";</script>',
      '<div id="opt-out" data-no-locale-convert="true"><span>简体中文</span></div>',
    ].join('');

    convertElementTree(container, toTraditionalUI);

    expect(container.querySelector('#nav').textContent).toBe('首頁');
    expect(
      container.querySelector('#search-input').getAttribute('placeholder'),
    ).toBe('搜尋電影、劇集');
    expect(container.querySelector('#search-input').value).toBe('设置保留值');
    expect(container.querySelector('#btn').textContent).toBe('設定');
    expect(container.querySelector('#btn').getAttribute('title')).toBe(
      '恢復預設',
    );
    expect(container.querySelector('#btn').getAttribute('aria-label')).toBe(
      '追番快取',
    );
    expect(container.querySelector('#poster').getAttribute('alt')).toBe(
      '影片封面',
    );

    // Skipped nodes remain unchanged
    expect(container.querySelector('#ta').textContent).toBe(
      '用户输入的默认设置',
    );
    expect(container.querySelector('#code').textContent).toBe('服务器代理');
    expect(container.querySelector('#pre').textContent).toBe('自定义代理');
    expect(container.querySelector('#script').textContent).toBe(
      'const label = "登录";',
    );
    expect(container.querySelector('#opt-out span').textContent).toBe(
      '简体中文',
    );

    restoreElementTree(container);

    expect(container.querySelector('#nav').textContent).toBe('首页');
    expect(
      container.querySelector('#search-input').getAttribute('placeholder'),
    ).toBe('搜索电影、剧集');
    expect(container.querySelector('#search-input').value).toBe('设置保留值');
    expect(container.querySelector('#btn').textContent).toBe('设置');
    expect(container.querySelector('#btn').getAttribute('title')).toBe(
      '恢复默认',
    );
    expect(container.querySelector('#btn').getAttribute('aria-label')).toBe(
      '追番缓存',
    );
    expect(container.querySelector('#poster').getAttribute('alt')).toBe(
      '视频封面',
    );
  });

  it('observes dynamically appended nodes and restores cleanly on restoreOriginal', async () => {
    document.title = '影视聚合 - 首页';
    document.body.innerHTML = '<div id="app"><span>设置</span></div>';

    const controller = createDomLocaleController(document, toTraditionalUI);
    controller.applyTraditional();

    expect(document.title).toBe('影視聚合 - 首頁');
    expect(document.querySelector('#app span').textContent).toBe('設定');

    const dynamic = document.createElement('p');
    dynamic.textContent = '创建新账号并登录';
    dynamic.setAttribute('title', '自定义代理');
    document.getElementById('app').appendChild(dynamic);

    // Allow MutationObserver microtask delivery
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(dynamic.textContent).toBe('建立新帳號並登入');
    expect(dynamic.getAttribute('title')).toBe('自訂代理');

    controller.restoreOriginal();

    expect(document.title).toBe('影视聚合 - 首页');
    expect(document.querySelector('#app span').textContent).toBe('设置');
    expect(dynamic.textContent).toBe('创建新账号并登录');
    expect(dynamic.getAttribute('title')).toBe('自定义代理');

    controller.disconnect();
  });
});
