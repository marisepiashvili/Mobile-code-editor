import expandEmmet from 'emmet';
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import { snippetCompletion } from '@codemirror/autocomplete';

export type SupportedLang =
  | 'html'
  | 'css'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'json'
  | 'python'
  | 'markdown'
  | 'text';

export function detectLanguage(path: string): SupportedLang {
  const lower = path.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.svg')) return 'html';
  if (lower.endsWith('.css') || lower.endsWith('.scss')) return 'css';
  if (lower.endsWith('.tsx')) return 'tsx';
  if (lower.endsWith('.ts')) return 'typescript';
  if (lower.endsWith('.jsx')) return 'jsx';
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) return 'javascript';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.py')) return 'python';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
  return 'text';
}

export function getLanguageLabel(path: string): string {
  const map: Record<SupportedLang, string> = {
    html: 'HTML',
    css: 'CSS',
    javascript: 'JavaScript',
    typescript: 'TypeScript',
    jsx: 'JSX',
    tsx: 'TSX',
    json: 'JSON',
    python: 'Python',
    markdown: 'Markdown',
    text: 'Plain Text',
  };
  return map[detectLanguage(path)];
}

export interface ExpansionResult {
  from: number;
  to: number;
  text: string;
  cursorOffset: number;
}

const HTML5_BOILERPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Document</title>
</head>
<body>
  |
</body>
</html>`;

const CUSTOM_SNIPPETS: Record<string, { langs: SupportedLang[]; template: string; label: string }> = {
  '!': {
    langs: ['html', 'text'],
    template: HTML5_BOILERPLATE,
    label: 'HTML5 Boilerplate',
  },
  clg: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx', 'html'],
    template: 'console.log(|);',
    label: 'console.log()',
  },
  cle: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: 'console.error(|);',
    label: 'console.error()',
  },
  clw: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: 'console.warn(|);',
    label: 'console.warn()',
  },
  rafce: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: `import React from 'react';

const |Component = () => {
  return (
    <div>
      Component
    </div>
  );
};

export default Component;`,
    label: 'React Arrow Function Component Export',
  },
  us: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: 'const [|state, setState] = useState();',
    label: 'useState Hook',
  },
  ue: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: `useEffect(() => {
  |
}, []);`,
    label: 'useEffect Hook',
  },
  fn: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: `function |name() {
  
}`,
    label: 'Function declaration',
  },
  afn: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: `const |name = () => {
  
};`,
    label: 'Arrow function',
  },
  qs: {
    langs: ['javascript', 'typescript'],
    template: "document.querySelector('|')",
    label: 'querySelector',
  },
  ael: {
    langs: ['javascript', 'typescript'],
    template: `addEventListener('|click', (e) => {
  
});`,
    label: 'addEventListener',
  },
  try: {
    langs: ['javascript', 'typescript', 'jsx', 'tsx'],
    template: `try {
  |
} catch (error) {
  console.error(error);
}`,
    label: 'try / catch block',
  },
  flex: {
    langs: ['css', 'html'],
    template: `display: flex;
justify-content: center;
align-items: center;|`,
    label: 'Flexbox center',
  },
  grid: {
    langs: ['css', 'html'],
    template: `display: grid;
grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
gap: 1rem;|`,
    label: 'Responsive CSS Grid',
  },
  'link:css': {
    langs: ['html'],
    template: '<link rel="stylesheet" href="|style.css" />',
    label: 'Stylesheet link',
  },
  'script:src': {
    langs: ['html'],
    template: '<script src="|script.js"></script>',
    label: 'External script',
  },
  'a:link': {
    langs: ['html'],
    template: '<a href="|https://"></a>',
    label: 'Anchor link',
  },
  img: {
    langs: ['html'],
    template: '<img src="|" alt="" />',
    label: 'Image tag',
  },
  def: {
    langs: ['python'],
    template: `def |name():
    pass`,
    label: 'Python function',
  },
  pr: {
    langs: ['python'],
    template: 'print(|)',
    label: 'Python print()',
  },
};

/**
 * Cleans Emmet tabstop markers like ${1:foo} or ${0} and returns text + cursor offset.
 */
function stripEmmetTabstops(raw: string): { text: string; cursorOffset: number } {
  let cursorOffset = -1;
  let result = '';
  let i = 0;
  while (i < raw.length) {
    if (raw[i] === '$' && raw[i + 1] === '{') {
      const end = raw.indexOf('}', i + 2);
      if (end !== -1) {
        const inner = raw.slice(i + 2, end);
        const colonIdx = inner.indexOf(':');
        const placeholder = colonIdx !== -1 ? inner.slice(colonIdx + 1) : '';
        if (cursorOffset === -1) cursorOffset = result.length;
        result += placeholder;
        i = end + 1;
        continue;
      }
    }
    if (raw[i] === '|' && cursorOffset === -1) {
      cursorOffset = result.length;
      i += 1;
      continue;
    }
    result += raw[i];
    i += 1;
  }
  if (cursorOffset === -1) cursorOffset = result.length;
  return { text: result, cursorOffset };
}

function getLineIndent(lineText: string): string {
  const match = /^[\t ]*/.exec(lineText);
  return match ? match[0] : '';
}

function applyIndent(text: string, indent: string, tabSize: number): string {
  const unit = ' '.repeat(tabSize);
  const lines = text.replace(/\t/g, unit).split('\n');
  return lines.map((line, idx) => (idx === 0 ? line : indent + line)).join('\n');
}

function extractEmmetToken(lineBeforeCursor: string): { token: string; startCol: number } | null {
  // Handle single !
  if (/(^|\s)!$/.test(lineBeforeCursor)) {
    return { token: '!', startCol: lineBeforeCursor.length - 1 };
  }
  // Extract contiguous abbreviation (allow >, +, *, ^, ., #, :, [, ], =, ", ', -, _)
  const match = /([a-zA-Z0-9._#:\-+*>()[\]="',^$@!{}]+)$/.exec(lineBeforeCursor);
  if (!match) return null;
  const token = match[1];
  // Avoid expanding plain JS expressions like foo.bar(x) or a=1
  if (token.includes('(') && !token.includes('[')) return null;
  if (/[;,]$/.test(token)) return null;
  return { token, startCol: match.index };
}

export function tryExpandAbbreviation(
  docText: string,
  lineStart: number,
  lineText: string,
  cursorPos: number,
  lang: SupportedLang,
  tabSize: number
): ExpansionResult | null {
  const col = cursorPos - lineStart;
  const before = lineText.slice(0, col);
  const extracted = extractEmmetToken(before);
  if (!extracted) return null;

  const { token, startCol } = extracted;
  const from = lineStart + startCol;
  const to = cursorPos;
  const indent = getLineIndent(lineText);

  // 1. Check custom snippets first (exact match)
  const custom = CUSTOM_SNIPPETS[token];
  if (custom && custom.langs.includes(lang)) {
    const indented = applyIndent(custom.template, indent, tabSize);
    const { text, cursorOffset } = stripEmmetTabstops(indented);
    return { from, to, text, cursorOffset };
  }

  // 2. Use Emmet engine for HTML / JSX / TSX / CSS
  const emmetSyntax =
    lang === 'css'
      ? 'css'
      : lang === 'html'
      ? 'html'
      : lang === 'jsx' || lang === 'tsx'
      ? 'jsx'
      : null;

  if (!emmetSyntax) return null;

  // Avoid expanding bare keywords inside JS/JSX unless they contain emmet operators or are known tags
  if (emmetSyntax === 'jsx' && !/[.#>+*:\-^]/.test(token)) {
    return null;
  }

  // Avoid expanding plain English words ending a sentence or single chars other than !
  if (emmetSyntax === 'html' && token.length < 2 && token !== 'a' && token !== 'p' && token !== 'i' && token !== 'b') {
    return null;
  }

  // Do not expand inside HTML attribute value or closing tag
  if (emmetSyntax === 'html' && /<\/[a-zA-Z0-9-]*$/.test(before)) {
    return null;
  }

  // Avoid expanding CSS property names when followed by colon
  if (emmetSyntax === 'css' && token.includes('=') ) {
    return null;
  }

  try {
    const expanded = expandEmmet(token, {
      syntax: emmetSyntax,
      options: {
        'output.indent': ' '.repeat(tabSize),
        'output.field': (index: number, placeholder: string) => `\${${index}:${placeholder}}`,
        'output.selfClosingStyle': emmetSyntax === 'jsx' ? 'xhtml' : 'html',
      },
    });
    if (!expanded || expanded === token || expanded === `<${token}></${token}>` && !isKnownHtmlTag(token)) {
      if (expanded && /[.#>+*]/.test(token)) {
        // Complex abbreviation always expands
      } else {
        return null;
      }
    }
    const indented = applyIndent(expanded, indent, tabSize);
    const { text, cursorOffset } = stripEmmetTabstops(indented);
    return { from, to, text, cursorOffset };
  } catch {
    return null;
  }
}

const HTML_TAGS = new Set([
  'html', 'head', 'body', 'title', 'meta', 'link', 'style', 'script',
  'header', 'nav', 'main', 'section', 'article', 'aside', 'footer',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'span', 'a', 'img',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'form', 'label', 'input', 'button', 'select', 'option', 'textarea', 'fieldset', 'legend',
  'video', 'audio', 'source', 'canvas', 'svg', 'path', 'circle', 'rect', 'line',
  'strong', 'em', 'code', 'pre', 'blockquote', 'hr', 'br', 'small', 'mark', 'figure', 'figcaption',
  'details', 'summary', 'dialog', 'template', 'iframe', 'picture',
]);

function isKnownHtmlTag(tag: string): boolean {
  return HTML_TAGS.has(tag.toLowerCase());
}

const HTML_ATTR_COMPLETIONS: Completion[] = [
  'class', 'id', 'href', 'src', 'alt', 'placeholder', 'type', 'value', 'name',
  'style', 'title', 'role', 'aria-label', 'aria-hidden', 'data-', 'tabindex',
  'disabled', 'checked', 'required', 'readonly', 'autofocus', 'target', 'rel',
  'width', 'height', 'loading', 'defer', 'async', 'charset', 'content', 'lang',
].map((attr) =>
  attr === 'data-'
    ? { label: attr, type: 'property', detail: 'HTML attribute' }
    : snippetCompletion(`${attr}="\${1}"`, {
        label: attr,
        type: 'property',
        detail: 'HTML attribute',
      })
);

const CSS_PROP_COMPLETIONS: Completion[] = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
  'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'gap',
  'grid', 'grid-template-columns', 'grid-template-rows', 'grid-column',
  'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'color', 'background', 'background-color', 'background-image', 'background-size',
  'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align',
  'border', 'border-radius', 'border-color', 'box-shadow', 'opacity', 'overflow',
  'cursor', 'transition', 'transform', 'animation', 'box-sizing', 'object-fit',
].map((prop) =>
  snippetCompletion(`${prop}: \${1};`, {
    label: prop,
    type: 'property',
    detail: 'CSS property',
  })
);

const CSS_VALUE_COMPLETIONS: Completion[] = [
  'flex', 'inline-flex', 'grid', 'block', 'inline-block', 'none',
  'relative', 'absolute', 'fixed', 'sticky', 'center', 'space-between',
  'space-around', 'column', 'row', 'wrap', 'nowrap', 'pointer', 'hidden',
  'auto', 'border-box', 'cover', 'contain', 'solid', 'dashed', 'transparent',
].map((v) => ({ label: v, type: 'keyword', detail: 'CSS value' }));

const JS_COMPLETIONS: Completion[] = [
  { label: 'document.querySelector', type: 'method', detail: 'DOM', apply: "document.querySelector('')" },
  { label: 'document.querySelectorAll', type: 'method', detail: 'DOM', apply: "document.querySelectorAll('')" },
  { label: 'document.getElementById', type: 'method', detail: 'DOM', apply: "document.getElementById('')" },
  { label: 'document.createElement', type: 'method', detail: 'DOM', apply: "document.createElement('div')" },
  { label: 'addEventListener', type: 'method', detail: 'Event', apply: "addEventListener('click', (e) => {\n  \n})" },
  { label: 'console.log', type: 'function', detail: 'Console', apply: 'console.log()' },
  { label: 'console.error', type: 'function', detail: 'Console', apply: 'console.error()' },
  { label: 'console.warn', type: 'function', detail: 'Console', apply: 'console.warn()' },
  { label: 'JSON.parse', type: 'method', detail: 'JSON', apply: 'JSON.parse()' },
  { label: 'JSON.stringify', type: 'method', detail: 'JSON', apply: 'JSON.stringify()' },
  { label: 'fetch', type: 'function', detail: 'Network', apply: "fetch('')" },
  { label: 'setTimeout', type: 'function', detail: 'Timer', apply: 'setTimeout(() => {\n  \n}, 1000)' },
  { label: 'setInterval', type: 'function', detail: 'Timer', apply: 'setInterval(() => {\n  \n}, 1000)' },
  { label: 'localStorage.getItem', type: 'method', detail: 'Storage', apply: "localStorage.getItem('')" },
  { label: 'localStorage.setItem', type: 'method', detail: 'Storage', apply: "localStorage.setItem('', '')" },
  { label: 'map', type: 'method', detail: 'Array', apply: 'map((item) => item)' },
  { label: 'filter', type: 'method', detail: 'Array', apply: 'filter((item) => item)' },
  { label: 'reduce', type: 'method', detail: 'Array', apply: 'reduce((acc, item) => acc, 0)' },
  { label: 'forEach', type: 'method', detail: 'Array', apply: 'forEach((item) => {\n  \n})' },
  { label: 'Promise.all', type: 'method', detail: 'Async', apply: 'Promise.all([])' },
  { label: 'useState', type: 'function', detail: 'React', apply: 'useState()' },
  { label: 'useEffect', type: 'function', detail: 'React', apply: 'useEffect(() => {\n  \n}, [])' },
  { label: 'useMemo', type: 'function', detail: 'React', apply: 'useMemo(() => , [])' },
  { label: 'useCallback', type: 'function', detail: 'React', apply: 'useCallback(() => {\n  \n}, [])' },
  { label: 'useRef', type: 'function', detail: 'React', apply: 'useRef(null)' },
];

export function createSnippetCompletionSource(lang: SupportedLang) {
  return (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[!a-zA-Z0-9._#:\-+*>$@]+/);
    if (!word && !context.explicit) return null;
    if (word && word.from === word.to && !context.explicit) return null;

    const options: Completion[] = [];

    // Add custom snippets for this language
    for (const [trigger, def] of Object.entries(CUSTOM_SNIPPETS)) {
      if (def.langs.includes(lang)) {
        const cleaned = def.template.replace('|', '${1}');
        options.push(
          snippetCompletion(cleaned, {
            label: trigger,
            detail: def.label,
            type: 'snippet',
            boost: trigger === '!' ? 99 : 50,
          })
        );
      }
    }

    if (lang === 'html') {
      const before = context.state.sliceDoc(Math.max(0, context.pos - 40), context.pos);
      if (/<[a-zA-Z][^>]*$/.test(before)) {
        options.push(...HTML_ATTR_COMPLETIONS);
      } else {
        for (const tag of HTML_TAGS) {
          options.push(
            snippetCompletion(`<${tag}>\${1}</${tag}>`, {
              label: tag,
              type: 'keyword',
              detail: 'HTML tag',
            })
          );
        }
      }
    }

    if (lang === 'css') {
      options.push(...CSS_PROP_COMPLETIONS, ...CSS_VALUE_COMPLETIONS);
    }

    if (lang === 'javascript' || lang === 'typescript' || lang === 'jsx' || lang === 'tsx') {
      options.push(...JS_COMPLETIONS);
    }

    if (options.length === 0) return null;

    return {
      from: word ? word.from : context.pos,
      options,
      validFor: /^[!a-zA-Z0-9._:-]*$/,
    };
  };
}

/**
 * Lightweight client-side code formatter for JSON, HTML, CSS, and JS/TS.
 */
export function formatCode(code: string, lang: SupportedLang, tabSize: number): string {
  const indentUnit = ' '.repeat(tabSize);
  if (lang === 'json') {
    try {
      return JSON.stringify(JSON.parse(code), null, tabSize) + '\n';
    } catch {
      return code;
    }
  }

  if (lang === 'html') {
    const voidTags = new Set([
      'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr', '!doctype',
    ]);
    const lines = code
      .replace(/>\s+</g, '>\n<')
      .split('\n')
      .map((l) => l.trim())
      .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0));

    let depth = 0;
    const out: string[] = [];
    for (const line of lines) {
      if (/^<\//.test(line)) {
        depth = Math.max(0, depth - 1);
      }
      out.push(indentUnit.repeat(depth) + line);
      const openMatch = /^<([a-zA-Z!][a-zA-Z0-9-]*)\b[^>]*>/.exec(line);
      if (openMatch) {
        const tag = openMatch[1].toLowerCase();
        const isSelfClosing = /\/>$/.test(line) || voidTags.has(tag);
        const closesOnSameLine = new RegExp(`</${tag}>\\s*$`, 'i').test(line);
        if (!isSelfClosing && !closesOnSameLine && !/^<\//.test(line)) {
          depth += 1;
        }
      }
    }
    return out.join('\n') + '\n';
  }

  if (lang === 'css' || lang === 'javascript' || lang === 'typescript' || lang === 'jsx' || lang === 'tsx') {
    const lines = code.split('\n');
    let depth = 0;
    const out: string[] = [];
    for (const raw of lines) {
      const trimmed = raw.trim();
      if (!trimmed) {
        out.push('');
        continue;
      }
      if (/^[}\])]/.test(trimmed)) {
        depth = Math.max(0, depth - 1);
      }
      out.push(indentUnit.repeat(depth) + trimmed);
      // Count net brace change ignoring strings/comments roughly
      const stripped = trimmed
        .replace(/\/\/.*$/, '')
        .replace(/'(?:\\.|[^'])*'/g, '')
        .replace(/"(?:\\.|[^"])*"/g, '')
        .replace(/`(?:\\.|[^`])*`/g, '');
      const opens = (stripped.match(/[{(]/g) || []).length;
      const closes = (stripped.match(/[})]/g) || []).length;
      let delta = opens - closes;
      if (/^[}\])]/.test(trimmed)) {
        delta += 1; // already decremented above
      }
      depth = Math.max(0, depth + delta);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  }

  return code;
}
