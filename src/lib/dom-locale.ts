export const CONVERTIBLE_ATTRS = [
  'placeholder',
  'title',
  'aria-label',
  'alt',
] as const;

const CONVERTIBLE_ATTR_SET = new Set<string>(CONVERTIBLE_ATTRS);

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEXTAREA',
  'CODE',
  'PRE',
  'SVG',
  'MATH',
  'IFRAME',
  'CANVAS',
]);

const HAS_CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

const originalTextMap = new WeakMap<Node, string>();
const lastConvertedTextMap = new WeakMap<Node, string>();
const originalAttrMap = new WeakMap<Element, Map<string, string>>();
const lastConvertedAttrMap = new WeakMap<Element, Map<string, string>>();
const titleStateMap = new WeakMap<
  Document,
  { original: string; converted: string }
>();

export type TextConvertFn = (text: string) => string;

export interface DomLocaleController {
  applyTraditional: () => void;
  restoreOriginal: () => void;
  disconnect: () => void;
}

export function isSkippedElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    const tag = cur.tagName?.toUpperCase();
    if (tag === 'BODY' || tag === 'HTML') {
      if (cur.hasAttribute('data-no-locale-convert')) {
        return true;
      }
      break;
    }

    if (SKIP_TAGS.has(tag)) {
      return true;
    }

    if (cur.hasAttribute('data-no-locale-convert')) {
      return true;
    }

    const contentEditable = cur.getAttribute('contenteditable');
    if (contentEditable !== null) {
      const normalized = contentEditable.toLowerCase();
      if (
        normalized === '' ||
        normalized === 'true' ||
        normalized === 'plaintext-only'
      ) {
        return true;
      }
    } else if ((cur as HTMLElement).isContentEditable === true) {
      return true;
    }

    cur = cur.parentElement;
  }

  return false;
}

export function convertTextNode(node: Node, convertFn: TextConvertFn): void {
  if (node.nodeType !== 3) {
    return;
  }

  if (isSkippedElement(node.parentElement)) {
    return;
  }

  const current = node.nodeValue ?? '';
  if (!current || !HAS_CJK_RE.test(current)) {
    return;
  }

  if (lastConvertedTextMap.get(node) === current) {
    return;
  }

  originalTextMap.set(node, current);
  const converted = convertFn(current);
  lastConvertedTextMap.set(node, converted);

  if (converted !== current) {
    node.nodeValue = converted;
  }
}

export function restoreTextNode(node: Node): void {
  if (node.nodeType !== 3 || !originalTextMap.has(node)) {
    return;
  }

  const current = node.nodeValue ?? '';
  const lastConverted = lastConvertedTextMap.get(node);
  const original = originalTextMap.get(node);

  if (original !== undefined && current === lastConverted) {
    node.nodeValue = original;
  }

  originalTextMap.delete(node);
  lastConvertedTextMap.delete(node);
}

export function convertElementAttr(
  el: Element,
  attr: string,
  convertFn: TextConvertFn,
): void {
  if (!CONVERTIBLE_ATTR_SET.has(attr)) {
    return;
  }

  const current = el.getAttribute(attr);
  if (!current || !HAS_CJK_RE.test(current)) {
    return;
  }

  let lastMap = lastConvertedAttrMap.get(el);
  if (lastMap?.get(attr) === current) {
    return;
  }

  let origMap = originalAttrMap.get(el);
  if (!origMap) {
    origMap = new Map<string, string>();
    originalAttrMap.set(el, origMap);
  }
  if (!lastMap) {
    lastMap = new Map<string, string>();
    lastConvertedAttrMap.set(el, lastMap);
  }

  origMap.set(attr, current);
  const converted = convertFn(current);
  lastMap.set(attr, converted);

  if (converted !== current) {
    el.setAttribute(attr, converted);
  }
}

export function convertElementAttrs(
  el: Element,
  convertFn: TextConvertFn,
): void {
  for (const attr of CONVERTIBLE_ATTRS) {
    convertElementAttr(el, attr, convertFn);
  }
}

export function restoreElementAttrs(el: Element): void {
  const origMap = originalAttrMap.get(el);
  const lastMap = lastConvertedAttrMap.get(el);
  if (!origMap || !lastMap) {
    return;
  }

  for (const [attr, original] of origMap.entries()) {
    const current = el.getAttribute(attr);
    if (current === lastMap.get(attr)) {
      el.setAttribute(attr, original);
    }
    origMap.delete(attr);
    lastMap.delete(attr);
  }

  if (origMap.size === 0) {
    originalAttrMap.delete(el);
  }
  if (lastMap.size === 0) {
    lastConvertedAttrMap.delete(el);
  }
}

export function convertElementTree(root: Node, convertFn: TextConvertFn): void {
  const stack: Node[] = [root];

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      continue;
    }

    if (current.nodeType === 3) {
      convertTextNode(current, convertFn);
      continue;
    }

    if (current.nodeType === 1) {
      const el = current as Element;
      if (isSkippedElement(el)) {
        continue;
      }
      convertElementAttrs(el, convertFn);
    } else if (current.nodeType !== 9 && current.nodeType !== 11) {
      continue;
    }

    const children = current.childNodes;
    for (let i = children.length - 1; i >= 0; i -= 1) {
      const child = children[i];
      if (child) {
        stack.push(child);
      }
    }
  }
}

export function restoreElementTree(root: Node): void {
  const stack: Node[] = [root];

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      continue;
    }

    if (current.nodeType === 3) {
      restoreTextNode(current);
      continue;
    }

    if (current.nodeType === 1) {
      const el = current as Element;
      if (isSkippedElement(el)) {
        continue;
      }
      restoreElementAttrs(el);
    } else if (current.nodeType !== 9 && current.nodeType !== 11) {
      continue;
    }

    const children = current.childNodes;
    for (let i = children.length - 1; i >= 0; i -= 1) {
      const child = children[i];
      if (child) {
        stack.push(child);
      }
    }
  }
}

export function convertDocumentTitle(
  doc: Document,
  convertFn: TextConvertFn,
): void {
  const current = doc.title;
  if (!current || !HAS_CJK_RE.test(current)) {
    return;
  }

  const state = titleStateMap.get(doc);
  if (state && state.converted === current) {
    return;
  }

  const converted = convertFn(current);
  titleStateMap.set(doc, { original: current, converted });

  if (converted !== current) {
    doc.title = converted;
  }
}

export function restoreDocumentTitle(doc: Document): void {
  const state = titleStateMap.get(doc);
  if (!state) {
    return;
  }

  if (doc.title === state.converted) {
    doc.title = state.original;
  }
  titleStateMap.delete(doc);
}

export function createDomLocaleController(
  doc: Document,
  convertFn: TextConvertFn,
): DomLocaleController {
  let isApplying = false;
  let isActive = false;

  const bodyObserver = new MutationObserver((mutations: MutationRecord[]) => {
    if (isApplying || !isActive) {
      return;
    }

    isApplying = true;
    try {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          convertTextNode(mutation.target, convertFn);
        } else if (
          mutation.type === 'attributes' &&
          mutation.target.nodeType === 1 &&
          mutation.attributeName
        ) {
          const el = mutation.target as Element;
          if (!isSkippedElement(el)) {
            convertElementAttr(el, mutation.attributeName, convertFn);
          }
        } else if (mutation.type === 'childList') {
          for (let i = 0; i < mutation.addedNodes.length; i += 1) {
            const added = mutation.addedNodes[i];
            if (added) {
              convertElementTree(added, convertFn);
            }
          }
        }
      }
      bodyObserver.takeRecords();
    } finally {
      isApplying = false;
    }
  });

  const headObserver = new MutationObserver(() => {
    if (isApplying || !isActive) {
      return;
    }

    isApplying = true;
    try {
      convertDocumentTitle(doc, convertFn);
      headObserver.takeRecords();
    } finally {
      isApplying = false;
    }
  });

  const applyTraditional = () => {
    isActive = true;
    isApplying = true;
    try {
      convertDocumentTitle(doc, convertFn);
      if (doc.body) {
        convertElementTree(doc.body, convertFn);
      }
      bodyObserver.takeRecords();
      headObserver.takeRecords();

      if (doc.body) {
        bodyObserver.observe(doc.body, {
          subtree: true,
          childList: true,
          characterData: true,
          attributes: true,
          attributeFilter: [...CONVERTIBLE_ATTRS],
        });
      }
      if (doc.head) {
        headObserver.observe(doc.head, {
          subtree: true,
          childList: true,
          characterData: true,
        });
      }
    } finally {
      isApplying = false;
    }
  };

  const restoreOriginal = () => {
    isActive = false;
    bodyObserver.disconnect();
    headObserver.disconnect();

    isApplying = true;
    try {
      restoreDocumentTitle(doc);
      if (doc.body) {
        restoreElementTree(doc.body);
      }
    } finally {
      isApplying = false;
    }
  };

  const disconnect = () => {
    isActive = false;
    bodyObserver.disconnect();
    headObserver.disconnect();
  };

  return {
    applyTraditional,
    restoreOriginal,
    disconnect,
  };
}
