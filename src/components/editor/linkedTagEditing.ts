import { EditorState, Transaction, Annotation } from '@codemirror/state';

const linkedTagAnnotation = Annotation.define<boolean>();

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

interface TagMatch {
  name: string;
  start: number; // start of tag name
  end: number;   // end of tag name
  isClosing: boolean;
  isSelfClosing: boolean;
}

function scanTags(doc: string): TagMatch[] {
  const tags: TagMatch[] = [];
  const regex = /<(\/?)([a-zA-Z][a-zA-Z0-9._-]*)(?:\s[^<>]*?)?(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(doc)) !== null) {
    const isClosing = m[1] === '/';
    const name = m[2];
    const isSelfClosing = !isClosing && (m[3] === '/' || VOID_TAGS.has(name.toLowerCase()));
    const nameStart = m.index + 1 + (isClosing ? 1 : 0);
    const nameEnd = nameStart + name.length;
    tags.push({
      name,
      start: nameStart,
      end: nameEnd,
      isClosing,
      isSelfClosing,
    });
  }
  return tags;
}

function findMatchingTag(tags: TagMatch[], targetIdx: number): TagMatch | null {
  const target = tags[targetIdx];
  if (!target || target.isSelfClosing) return null;

  if (!target.isClosing) {
    let depth = 0;
    for (let i = targetIdx + 1; i < tags.length; i++) {
      const t = tags[i];
      if (t.isSelfClosing) continue;
      if (t.name === target.name) {
        if (!t.isClosing) depth += 1;
        else if (depth === 0) return t;
        else depth -= 1;
      }
    }
  } else {
    let depth = 0;
    for (let i = targetIdx - 1; i >= 0; i--) {
      const t = tags[i];
      if (t.isSelfClosing) continue;
      if (t.name === target.name) {
        if (t.isClosing) depth += 1;
        else if (depth === 0) return t;
        else depth -= 1;
      }
    }
  }
  return null;
}

/**
 * Real-time Linked Tag Editing transaction filter:
 * Editing an opening HTML/JSX tag name (e.g. <h1> -> <h2>) automatically
 * updates its matching closing tag (</h1> -> </h2>) and vice versa.
 */
export const linkedTagEditing = EditorState.transactionFilter.of((tr: Transaction) => {
  if (!tr.docChanged || tr.annotation(linkedTagAnnotation)) return tr;
  // Skip undo/redo or bulk document replacements
  if (tr.isUserEvent('undo') || tr.isUserEvent('redo')) return tr;

  let singleChange: { fromA: number; toA: number; fromB: number; toB: number; inserted: string } | null = null;
  let changeCount = 0;
  tr.changes.iterChanges((fromA, toA, fromB, toB, inserted) => {
    changeCount += 1;
    singleChange = { fromA, toA, fromB, toB, inserted: inserted.toString() };
  });

  if (changeCount !== 1 || !singleChange) return tr;
  const ch = singleChange as { fromA: number; toA: number; fromB: number; toB: number; inserted: string };
  if (ch.inserted.includes('<') || ch.inserted.includes('>') || ch.inserted.includes(' ') || ch.inserted.includes('\n')) {
    return tr;
  }

  const oldDoc = tr.startState.doc.toString();
  const newDoc = tr.newDoc.toString();
  if (oldDoc.length > 150000) return tr; // guard huge files for mobile perf

  const oldTags = scanTags(oldDoc);
  const targetIdx = oldTags.findIndex((t) => ch.fromA >= t.start && ch.toA <= t.end);
  if (targetIdx === -1) return tr;

  const targetOld = oldTags[targetIdx];
  const matchOld = findMatchingTag(oldTags, targetIdx);
  if (!matchOld) return tr;

  // Compute the new tag name
  const relFrom = ch.fromA - targetOld.start;
  const relTo = ch.toA - targetOld.start;
  const newName = targetOld.name.slice(0, relFrom) + ch.inserted + targetOld.name.slice(relTo);
  if (!/^[a-zA-Z][a-zA-Z0-9._-]*$/.test(newName) || newName === targetOld.name) {
    return tr;
  }

  // Verify the matching tag in newDoc hasn't shifted unexpectedly
  const mappedStart = tr.changes.mapPos(matchOld.start, -1);
  const mappedEnd = tr.changes.mapPos(matchOld.end, 1);
  if (newDoc.slice(mappedStart, mappedEnd) !== matchOld.name) {
    return tr;
  }

  return [
    tr,
    {
      changes: { from: mappedStart, to: mappedEnd, insert: newName },
      annotations: linkedTagAnnotation.of(true),
      sequential: false,
    },
  ];
});
