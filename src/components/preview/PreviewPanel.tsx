import { useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  Smartphone,
  Monitor,
  ExternalLink,
  Terminal,
  Trash2,
  ChevronUp,
  ChevronDown,
  Zap,
} from 'lucide-react';
import type { ConsoleEntry, FileRecord } from '../../types/ide';
import { buildPreviewHtml } from '../../services/previewBuilder';

interface PreviewPanelProps {
  files: FileRecord[];
  autoReload: boolean;
  onToggleAutoReload: () => void;
}

export function PreviewPanel({
  files,
  autoReload,
  onToggleAutoReload,
}: PreviewPanelProps) {
  const htmlFiles = useMemo(
    () =>
      files
        .filter(
          (f) =>
            f.status !== 'deleted' &&
            !f.isFolderPlaceholder &&
            (f.path.toLowerCase().endsWith('.html') || f.path.toLowerCase().endsWith('.htm'))
        )
        .map((f) => f.path),
    [files]
  );

  const [entryPath, setEntryPath] = useState<string>('index.html');
  const [viewport, setViewport] = useState<'mobile' | 'desktop'>('mobile');
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [renderKey, setRenderKey] = useState(0);
  const [debouncedHtml, setDebouncedHtml] = useState('');
  const iframeWrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperWidth, setWrapperWidth] = useState(400);

  const activeEntry = htmlFiles.includes(entryPath) ? entryPath : htmlFiles[0] || 'index.html';

  // Compute bundled HTML
  const liveHtml = useMemo(
    () => buildPreviewHtml(activeEntry, files),
    [activeEntry, files]
  );

  // Sync immediately on mount, entry change, or manual refresh; debounce on edits if autoReload is enabled
  useEffect(() => {
    if (!autoReload && debouncedHtml !== '') return;
    const t = setTimeout(() => {
      setLogs([]);
      setDebouncedHtml(liveHtml);
      setRenderKey((k) => k + 1);
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveHtml, autoReload]);

  // Listen for console messages from iframe
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.__pocketcode_console) {
        const entry: ConsoleEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          level: data.level || 'log',
          args: Array.isArray(data.args) ? data.args : [String(data.args)],
          timestamp: data.timestamp || Date.now(),
        };
        setLogs((prev) => [...prev.slice(-199), entry]);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  // Measure container width for accurate Desktop (1280px) scale-down
  useEffect(() => {
    const el = iframeWrapperRef.current;
    if (!el) return;
    const update = () => setWrapperWidth(el.clientWidth || 400);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleManualRefresh = () => {
    setLogs([]);
    setDebouncedHtml(liveHtml);
    setRenderKey((k) => k + 1);
  };

  const handleOpenInNewTab = () => {
    const blob = new Blob([liveHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const errorCount = logs.filter((l) => l.level === 'error').length;
  const desktopScale = Math.min(1, wrapperWidth / 1280);

  return (
    <div className="flex flex-col h-full bg-[#0F1115] overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-2 px-2 h-[48px] bg-[#14171D] border-b border-white/[0.07] shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <select
            value={activeEntry}
            onChange={(e) => {
              setEntryPath(e.target.value);
              setDebouncedHtml('');
            }}
            aria-label="Select HTML entry file"
            className="min-h-[34px] max-w-[140px] px-2 rounded bg-[#1C2029] border border-white/[0.07] text-xs font-mono text-[#E6E8EE] outline-none truncate"
          >
            {htmlFiles.length > 0 ? (
              htmlFiles.map((path) => (
                <option key={path} value={path}>
                  {path}
                </option>
              ))
            ) : (
              <option value="index.html">index.html</option>
            )}
          </select>

          <div className="flex items-center bg-[#0F1115] rounded border border-white/[0.07] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              title="Mobile viewport (100%)"
              aria-label="Mobile viewport"
              className={`flex items-center justify-center w-8 h-7 rounded-sm cursor-pointer ${
                viewport === 'mobile'
                  ? 'bg-[#5B9CF6] text-[#0B0E14] font-semibold'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              title="Desktop viewport (1280px scaled)"
              aria-label="Desktop viewport"
              className={`flex items-center justify-center w-8 h-7 rounded-sm cursor-pointer ${
                viewport === 'desktop'
                  ? 'bg-[#5B9CF6] text-[#0B0E14] font-semibold'
                  : 'text-[#8B92A5] hover:text-[#E6E8EE]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoReload}
            title={autoReload ? 'Auto-reload ON' : 'Auto-reload OFF'}
            className={`flex items-center gap-1 min-h-[34px] px-2 rounded text-xs font-medium whitespace-nowrap cursor-pointer border ${
              autoReload
                ? 'bg-[#5B9CF6]/20 border-[#5B9CF6] text-white'
                : 'bg-[#1C2029] border-white/[0.07] text-[#8B92A5]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Auto</span>
          </button>
          <button
            type="button"
            onClick={handleManualRefresh}
            title="Reload preview"
            aria-label="Reload preview"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#E6E8EE] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleOpenInNewTab}
            title="Open in new tab"
            aria-label="Open preview in new tab"
            className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#232834] text-[#E6E8EE] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live iframe */}
      <div
        ref={iframeWrapperRef}
        className="flex-1 relative bg-white overflow-hidden"
      >
        {viewport === 'mobile' ? (
          <iframe
            key={renderKey}
            title="Live Preview"
            srcDoc={debouncedHtml || liveHtml}
            sandbox="allow-scripts allow-modals allow-same-origin"
            className="w-full h-full border-0 bg-white"
          />
        ) : (
          <div className="w-full h-full overflow-auto bg-[#141414]">
            <div
              style={{
                width: '1280px',
                height: `${100 / Math.max(desktopScale, 0.1)}%`,
                transform: `scale(${desktopScale})`,
                transformOrigin: 'top left',
              }}
            >
              <iframe
                key={renderKey}
                title="Live Preview (Desktop 1280px)"
                srcDoc={debouncedHtml || liveHtml}
                sandbox="allow-scripts allow-modals allow-same-origin"
                className="w-full h-full border-0 bg-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Mini Console */}
      <div className="border-t border-white/[0.07] bg-[#14171D] shrink-0">
        <div className="flex items-center justify-between h-[38px] px-3">
          <button
            type="button"
            onClick={() => setConsoleOpen((o) => !o)}
            className="flex items-center gap-2 text-xs font-medium text-[#E6E8EE] flex-1 h-full cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5 text-[#8B92A5]" />
            <span>Console</span>
            <span className="text-[#8B92A5] tabular-nums">{logs.length}</span>
            {errorCount > 0 && (
              <span className="text-[#F07C7C] font-semibold tabular-nums">
                · {errorCount} {errorCount === 1 ? 'error' : 'errors'}
              </span>
            )}
            {consoleOpen ? (
              <ChevronDown className="w-4 h-4 text-[#8B92A5] ml-auto" />
            ) : (
              <ChevronUp className="w-4 h-4 text-[#8B92A5] ml-auto" />
            )}
          </button>
          {consoleOpen && logs.length > 0 && (
            <button
              type="button"
              onClick={() => setLogs([])}
              title="Clear console"
              aria-label="Clear console"
              className="flex items-center justify-center w-8 h-8 ml-2 rounded hover:bg-[#232834] text-[#8B92A5] hover:text-[#E6E8EE] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {consoleOpen && (
          <div className="max-h-[190px] overflow-y-auto bg-[#0F1115] border-t border-white/[0.07] divide-y divide-white/[0.05] font-mono text-xs">
            {logs.length === 0 ? (
              <div className="px-3 py-4 text-[#8B92A5] text-center">
                No console output yet.
              </div>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-3 py-2 flex items-start gap-2 whitespace-pre-wrap break-words ${
                    entry.level === 'error'
                      ? 'bg-[#F07C7C]/12 text-[#F07C7C]'
                      : entry.level === 'warn'
                      ? 'bg-[#E6C07B]/12 text-[#E6C07B]'
                      : entry.level === 'info'
                      ? 'text-[#93C1FF]'
                      : 'text-[#E6E8EE]'
                  }`}
                >
                  <span className="text-[10px] opacity-65 shrink-0 pt-0.5 tabular-nums w-12">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour12: false,
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span className="flex-1 min-w-0">{entry.args.join(' ')}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
