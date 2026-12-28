import type { FileRecord } from '../types/ide';

function resolveRelativePath(baseHtmlPath: string, refPath: string): string {
  const cleanRef = refPath.split('?')[0].split('#')[0].trim();
  if (/^(https?:|data:|blob:|\/\/)/i.test(cleanRef)) return '';
  if (cleanRef.startsWith('/')) return cleanRef.slice(1);

  const baseParts = baseHtmlPath.split('/');
  baseParts.pop(); // remove filename
  const refParts = cleanRef.split('/');
  for (const part of refParts) {
    if (!part || part === '.') continue;
    if (part === '..') baseParts.pop();
    else baseParts.push(part);
  }
  return baseParts.join('/');
}

const CONSOLE_INTERCEPTOR_SCRIPT = `<script>
(function() {
  function safeSerialize(arg) {
    if (arg === undefined) return 'undefined';
    if (arg === null) return 'null';
    if (typeof arg === 'string') return arg;
    if (arg instanceof Error) return arg.name + ': ' + arg.message;
    try {
      return typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg);
    } catch (e) {
      return String(arg);
    }
  }
  function send(level, args) {
    try {
      window.parent.postMessage({
        __pocketcode_console: true,
        level: level,
        args: Array.prototype.slice.call(args).map(safeSerialize),
        timestamp: Date.now()
      }, '*');
    } catch (e) {}
  }
  ['log', 'warn', 'error', 'info'].forEach(function(level) {
    var orig = console[level];
    console[level] = function() {
      send(level, arguments);
      if (orig) orig.apply(console, arguments);
    };
  });
  window.addEventListener('error', function(e) {
    send('error', [(e.message || 'Script error') + (e.lineno ? ' (line ' + e.lineno + ')' : '')]);
  });
  window.addEventListener('unhandledrejection', function(e) {
    send('error', ['Unhandled Promise Rejection: ' + safeSerialize(e.reason)]);
  });
})();
</script>`;

/**
 * Combines the target HTML file with local CSS (<link>) and JS (<script>) files from IndexedDB
 * so the Live Preview iframe runs completely offline with no server required.
 */
export function buildPreviewHtml(entryHtmlPath: string, files: FileRecord[]): string {
  const activeFiles = files.filter((f) => f.status !== 'deleted' && !f.isFolderPlaceholder);
  const fileMap = new Map(activeFiles.map((f) => [f.path, f.content]));

  const rawHtml =
    fileMap.get(entryHtmlPath) ??
    `<!DOCTYPE html><html><body style="background:#1e1e1e;color:#d4d4d4;font-family:sans-serif;padding:24px;"><h2>No HTML file selected</h2><p>Create an <code>index.html</code> file to see a live preview.</p></body></html>`;

  // Inline local <link rel="stylesheet" href="...">
  let output = rawHtml.replace(
    /<link\b([^>]*?)href=["']([^"']+)["']([^>]*?)>/gi,
    (fullMatch, pre: string, href: string, post: string) => {
      if (!/rel\s*=\s*["']stylesheet["']/i.test(pre + post)) return fullMatch;
      const resolved = resolveRelativePath(entryHtmlPath, href);
      if (!resolved) return fullMatch;
      const cssContent = fileMap.get(resolved);
      if (cssContent === undefined) return fullMatch;
      return `<style data-source="${resolved}">\n${cssContent}\n</style>`;
    }
  );

  // Inline local <script src="..."></script>
  output = output.replace(
    /<script\b([^>]*?)src=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (fullMatch, pre: string, src: string, post: string) => {
      const resolved = resolveRelativePath(entryHtmlPath, src);
      if (!resolved) return fullMatch;
      const jsContent = fileMap.get(resolved);
      if (jsContent === undefined) return fullMatch;
      const safeJs = jsContent.replace(/<\/script>/gi, '<\\/script>');
      const attrs = (pre + post).replace(/\bdefer\b|\basync\b/gi, '').trim();
      return `<script ${attrs} data-source="${resolved}">\n${safeJs}\n</script>`;
    }
  );

  // If style.css exists in same folder and wasn't explicitly linked, skip injecting to remain faithful to user's HTML.
  // Inject console interceptor right after <head> or at the start of document
  if (/<head[^>]*>/i.test(output)) {
    output = output.replace(/<head[^>]*>/i, (m) => `${m}\n${CONSOLE_INTERCEPTOR_SCRIPT}`);
  } else {
    output = `${CONSOLE_INTERCEPTOR_SCRIPT}\n${output}`;
  }

  return output;
}
