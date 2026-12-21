type SanitizerConfig = {
  elements: string[];
  attributes: string[];
};

type ElementWithSetHTML = HTMLElement & {
  setHTML: (html: string, options?: { sanitizer?: SanitizerConfig }) => void;
};

const ALLOWED_ELEMENTS = [
  'div',
  'section',
  'article',
  'header',
  'footer',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'small',
  'mark',
  'sub',
  'sup',
  'br',
  'ul',
  'ol',
  'li',
  'blockquote',
  'code',
  'pre',
  'hr'
];

const ALLOWED_ATTRIBUTES = ['class'];

let domPurifyPromise: Promise<typeof import('dompurify')['default']> | undefined;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

/**
 * Remove cercas markdown (```html ... ```) caso o modelo retorne HTML envolto em bloco de código,
 * inclusive quando um advisor anexa HTML extra após a cerca (como no rated_joke).
 */
export function unwrapMarkdownHtmlFence(raw: string): string {
  const trimmed = raw.trim();
  const fullMatch = /^```(?:html)?\s*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  if (fullMatch) {
    return fullMatch[1].trim();
  }
  return raw.replace(/^```(?:html)?\s*\r?\n([\s\S]*?)\r?\n```/i, '$1');
}

/**
 * Sanitiza e insere HTML não confiável (vindo da LLM ou do banco) usando a Sanitizer API nativa
 * quando disponível, com fallback sob demanda para DOMPurify.
 */
export async function safeSetHTML(el: HTMLElement, rawHtml: string): Promise<void> {
  const cleaned = unwrapMarkdownHtmlFence(rawHtml);

  if ('setHTML' in el && typeof (el as ElementWithSetHTML).setHTML === 'function') {
    try {
      (el as ElementWithSetHTML).setHTML(cleaned, {
        sanitizer: {
          elements: ALLOWED_ELEMENTS,
          attributes: ALLOWED_ATTRIBUTES
        }
      });
      return;
    } catch {
      // Fallback para DOMPurify caso a implementação de setHTML no navegador divirja da spec.
    }
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(cleaned, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true
  });
}
