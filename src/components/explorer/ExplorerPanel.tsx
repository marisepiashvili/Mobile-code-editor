import { useMemo, useRef, useState } from 'react';
import {
  FilePlus,
  FolderPlus,
  RefreshCw,
  Search,
  ChevronRight,
  ChevronDown,
  GitBranch,
  Download,
  Upload,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { FileRecord, RepoRecord } from '../../types/ide';
import { FileIcon } from '../FileIcon';

interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  file?: FileRecord;
  children: TreeNode[];
}

function buildFileTree(files: FileRecord[]): TreeNode[] {
  const root: TreeNode[] = [];
  const folderMap = new Map<string, TreeNode>();

  const getOrCreateFolder = (folderPath: string): TreeNode => {
    const existing = folderMap.get(folderPath);
    if (existing) return existing;

    const parts = folderPath.split('/');
    const name = parts[parts.length - 1];
    const node: TreeNode = {
      name,
      path: folderPath,
      isFolder: true,
      children: [],
    };
    folderMap.set(folderPath, node);

    if (parts.length === 1) {
      root.push(node);
    } else {
      const parentPath = parts.slice(0, -1).join('/');
      const parent = getOrCreateFolder(parentPath);
      parent.children.push(node);
    }
    return node;
  };

  for (const file of files) {
    if (file.status === 'deleted') continue;
    if (file.isFolderPlaceholder) {
      getOrCreateFolder(file.path);
      continue;
    }
    const parts = file.path.split('/');
    const fileName = parts[parts.length - 1];
    const node: TreeNode = {
      name: fileName,
      path: file.path,
      isFolder: false,
      file,
      children: [],
    };
    if (parts.length === 1) {
      root.push(node);
    } else {
      const parentPath = parts.slice(0, -1).join('/');
      const parent = getOrCreateFolder(parentPath);
      parent.children.push(node);
    }
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isFolder && !b.isFolder) return -1;
      if (!a.isFolder && b.isFolder) return 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => {
      if (n.isFolder) sortNodes(n.children);
    });
  };
  sortNodes(root);
  return root;
}

function StatusLetter({ status }: { status: FileRecord['status'] }) {
  if (status === 'modified') {
    return (
      <span className="font-mono text-[11px] font-semibold text-[#E2C08D] w-4 text-center shrink-0" title="Modified">
        M
      </span>
    );
  }
  if (status === 'added') {
    return (
      <span className="font-mono text-[11px] font-semibold text-[#73C991] w-4 text-center shrink-0" title="Added">
        A
      </span>
    );
  }
  if (status === 'deleted') {
    return (
      <span className="font-mono text-[11px] font-semibold text-[#F48771] w-4 text-center shrink-0" title="Deleted">
        D
      </span>
    );
  }
  return null;
}

interface ExplorerPanelProps {
  repo: RepoRecord | null;
  files: FileRecord[];
  activeFileId: string | null;
  isRefreshing: boolean;
  onSelectFile: (file: FileRecord) => void;
  onOpenRepoPicker: () => void;
  onCreateFile: (parentDir?: string) => void;
  onCreateFolder: (parentDir?: string) => void;
  onRenameFile: (file: FileRecord) => void;
  onDeleteFile: (file: FileRecord) => void;
  onDeleteFolder: (folderPath: string) => void;
  onRefresh: () => void;
  onExportZip: () => void;
  onImportFiles: (fileList: FileList) => void;
}

export function ExplorerPanel({
  repo,
  files,
  activeFileId,
  isRefreshing,
  onSelectFile,
  onOpenRepoPicker,
  onCreateFile,
  onCreateFolder,
  onRenameFile,
  onDeleteFile,
  onDeleteFolder,
  onRefresh,
  onExportZip,
  onImportFiles,
}: ExplorerPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(['src']));
  const [selectedActionPath, setSelectedActionPath] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const visibleFiles = useMemo(
    () => files.filter((f) => f.status !== 'deleted'),
    [files]
  );

  const filteredFlat = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return visibleFiles.filter(
      (f) => !f.isFolderPlaceholder && f.path.toLowerCase().includes(q)
    );
  }, [visibleFiles, searchQuery]);

  const tree = useMemo(() => buildFileTree(visibleFiles), [visibleFiles]);

  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const renderNode = (node: TreeNode, depth: number) => {
    const isExpanded = expandedFolders.has(node.path);
    const isActive = node.file?.id === activeFileId;
    const isMenuOpen = selectedActionPath === node.path;

    return (
      <div key={node.path}>
        <div
          className={`group flex items-center justify-between min-h-[42px] lg:min-h-[32px] pr-1.5 select-none transition-colors ${
            isActive
              ? 'bg-[#094771] text-white'
              : 'text-[#D4D4D4] hover:bg-[#2A2D2E]'
          }`}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
        >
          <button
            type="button"
            onClick={() => {
              if (node.isFolder) {
                toggleFolder(node.path);
              } else if (node.file) {
                onSelectFile(node.file);
              }
            }}
            className="flex items-center gap-2 flex-1 min-w-0 h-full text-left py-2 lg:py-1 cursor-pointer"
          >
            {node.isFolder ? (
              isExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#858585] shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#858585] shrink-0" />
              )
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <FileIcon name={node.name} isFolder={node.isFolder} isOpen={isExpanded} />
            <span
              className={`truncate text-sm lg:text-[13px] ${
                node.file?.status === 'modified'
                  ? 'text-[#E2C08D]'
                  : node.file?.status === 'added'
                  ? 'text-[#73C991]'
                  : ''
              }`}
            >
              {node.name}
            </span>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            {node.file && <StatusLetter status={node.file.status} />}
            <div
              className={`flex items-center gap-0.5 ${
                isMenuOpen ? 'opacity-100' : 'opacity-70 lg:opacity-0 lg:group-hover:opacity-100'
              } transition-opacity`}
            >
              {node.isFolder ? (
                <>
                  <button
                    type="button"
                    onClick={() => onCreateFile(node.path)}
                    title="New file in folder"
                    aria-label={`New file in ${node.name}`}
                    className="flex items-center justify-center w-8 h-8 lg:w-6 lg:h-6 rounded hover:bg-[#3E3E42] text-[#CCCCCC] cursor-pointer"
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFolder(node.path)}
                    title="Delete folder"
                    aria-label={`Delete ${node.name}`}
                    className="flex items-center justify-center w-8 h-8 lg:w-6 lg:h-6 rounded hover:bg-[#3E3E42] text-[#F48771] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                node.file && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedActionPath(null);
                        onRenameFile(node.file!);
                      }}
                      title="Rename file"
                      aria-label={`Rename ${node.name}`}
                      className="flex items-center justify-center w-8 h-8 lg:w-6 lg:h-6 rounded hover:bg-[#3E3E42] text-[#CCCCCC] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedActionPath(null);
                        onDeleteFile(node.file!);
                      }}
                      title="Delete file"
                      aria-label={`Delete ${node.name}`}
                      className="flex items-center justify-center w-8 h-8 lg:w-6 lg:h-6 rounded hover:bg-[#3E3E42] text-[#F48771] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )
              )}
            </div>
          </div>
        </div>

        {node.isFolder && isExpanded && (
          <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  const fileCount = visibleFiles.filter((f) => !f.isFolderPlaceholder).length;

  return (
    <div className="flex flex-col h-full bg-[#252526] text-[#D4D4D4] overflow-hidden">
      {/* Top bar: repo/branch selector + quick actions */}
      <div className="px-3 pt-2.5 pb-2 border-b border-[#3E3E42] shrink-0">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={onOpenRepoPicker}
            className="flex items-center gap-2 min-w-0 flex-1 min-h-[38px] px-2.5 rounded bg-[#1E1E1E] hover:bg-[#2D2D30] border border-[#3E3E42] text-left cursor-pointer"
          >
            <GitBranch className="w-4 h-4 text-[#007ACC] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#D4D4D4] truncate">
                {repo ? (repo.isLocal ? repo.name : `${repo.owner}/${repo.name}`) : 'Select project'}
              </div>
              <div className="text-[11px] text-[#858585] truncate">
                {repo ? `${repo.branch} · ${repo.isLocal ? 'Local' : 'GitHub'}` : 'Offline'}
              </div>
            </div>
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCreateFile()}
              title="New file"
              className="flex items-center gap-1 min-h-[36px] px-2 rounded hover:bg-[#37373D] text-xs font-medium text-[#D4D4D4] whitespace-nowrap cursor-pointer"
            >
              <FilePlus className="w-4 h-4 text-[#73C991]" />
              <span>File</span>
            </button>
            <button
              type="button"
              onClick={() => onCreateFolder()}
              title="New folder"
              className="flex items-center gap-1 min-h-[36px] px-2 rounded hover:bg-[#37373D] text-xs font-medium text-[#D4D4D4] whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-[#DCB67A]" />
              <span>Folder</span>
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              title="Import files or ZIP"
              aria-label="Import files or ZIP"
              className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#CCCCCC] cursor-pointer"
            >
              <Upload className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onExportZip}
              title="Export project as ZIP"
              aria-label="Export project as ZIP"
              className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#CCCCCC] cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh explorer"
              aria-label="Refresh explorer"
              className="flex items-center justify-center w-9 h-9 rounded hover:bg-[#37373D] text-[#CCCCCC] disabled:opacity-40 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <input
            ref={importInputRef}
            type="file"
            multiple
            accept=".zip,.html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.py,.md,.txt,.svg,.xml,.yml,.yaml"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        {/* Search input */}
        <div className="relative mt-2">
          <Search className="w-3.5 h-3.5 text-[#858585] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter files..."
            aria-label="Filter files by name"
            className="w-full min-h-[36px] pl-8 pr-7 rounded bg-[#3C3C3C] border border-[#3E3E42] focus:border-[#007ACC] text-xs text-[#D4D4D4] placeholder-[#858585] outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear filter"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-[#858585] hover:text-[#D4D4D4] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {filteredFlat ? (
          filteredFlat.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#858585]">
              No matching files found.
            </div>
          ) : (
            filteredFlat.map((file) => {
              const name = file.path.split('/').pop() || file.path;
              const isActive = file.id === activeFileId;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onSelectFile(file)}
                  className={`w-full flex items-center gap-2 px-3 min-h-[42px] lg:min-h-[32px] text-left cursor-pointer ${
                    isActive ? 'bg-[#094771] text-white' : 'hover:bg-[#2A2D2E] text-[#D4D4D4]'
                  }`}
                >
                  <FileIcon name={name} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm lg:text-[13px] truncate">{name}</div>
                    <div className="text-[11px] text-[#858585] truncate">{file.path}</div>
                  </div>
                  <StatusLetter status={file.status} />
                </button>
              );
            })
          )
        ) : tree.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-2">
            <p className="text-sm text-[#858585]">This workspace is empty.</p>
            <button
              type="button"
              onClick={() => onCreateFile()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded bg-[#007ACC] hover:bg-[#1A8AD4] text-xs font-medium text-white cursor-pointer"
            >
              <FilePlus className="w-4 h-4" />
              <span>Create index.html</span>
            </button>
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>

      {/* Subtle footer summary */}
      <div className="px-3 py-1.5 border-t border-[#3E3E42] text-[11px] text-[#858585] flex items-center justify-between shrink-0 tabular-nums">
        <span>{fileCount} {fileCount === 1 ? 'file' : 'files'}</span>
        <span>{repo?.isLocal ? 'IndexedDB' : 'Synced'}</span>
      </div>
    </div>
  );
}
