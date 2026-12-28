import {
  FileCode2,
  FileJson,
  FileText,
  Folder,
  FolderOpen,
  Braces,
  FileType2,
  Atom,
  Globe,
} from 'lucide-react';

interface FileIconProps {
  name: string;
  isFolder?: boolean;
  isOpen?: boolean;
  className?: string;
}

export function FileIcon({ name, isFolder, isOpen, className = 'w-4 h-4 shrink-0' }: FileIconProps) {
  if (isFolder) {
    return isOpen ? (
      <FolderOpen className={`${className} text-[#DCB67A]`} />
    ) : (
      <Folder className={`${className} text-[#C09553]`} />
    );
  }

  const lower = name.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return <Globe className={`${className} text-[#E34C26]`} />;
  }
  if (lower.endsWith('.css') || lower.endsWith('.scss')) {
    return <FileType2 className={`${className} text-[#519ABA]`} />;
  }
  if (lower.endsWith('.jsx') || lower.endsWith('.tsx')) {
    return <Atom className={`${className} text-[#61DAFB]`} />;
  }
  if (lower.endsWith('.ts')) {
    return <FileCode2 className={`${className} text-[#3178C6]`} />;
  }
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) {
    return <Braces className={`${className} text-[#F1E05A]`} />;
  }
  if (lower.endsWith('.json')) {
    return <FileJson className={`${className} text-[#CBCB41]`} />;
  }
  if (lower.endsWith('.py')) {
    return <FileCode2 className={`${className} text-[#3572A5]`} />;
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return <FileText className={`${className} text-[#519ABA]`} />;
  }
  return <FileText className={`${className} text-[#8B92A5]`} />;
}
