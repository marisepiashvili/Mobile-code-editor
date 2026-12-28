import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import type { Extension } from '@codemirror/state';

/**
 * Authentic VS Code Dark+ theme for CodeMirror 6
 */
export const vscodeDarkTheme = EditorView.theme(
  {
    '&': {
      color: '#D4D4D4',
      backgroundColor: '#1E1E1E',
      height: '100%',
    },
    '.cm-content': {
      caretColor: '#AEAFAD',
      padding: '8px 0',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#AEAFAD',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      {
        backgroundColor: '#264F78',
      },
    '.cm-selectionMatch': {
      backgroundColor: '#3A3D41',
    },
    '.cm-activeLine': {
      backgroundColor: '#282828',
    },
    '.cm-gutters': {
      backgroundColor: '#1E1E1E',
      color: '#858585',
      border: 'none',
      paddingRight: '4px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 12px',
      minWidth: '34px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#282828',
      color: '#C6C6C6',
    },
    '.cm-foldPlaceholder': {
      backgroundColor: '#37373D',
      border: '1px solid #3E3E42',
      color: '#CCCCCC',
    },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: '#0064001a',
      outline: '1px solid #888888',
    },
    '.cm-searchMatch': {
      backgroundColor: '#515C6A',
      outline: '1px solid #74879F',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: '#613214',
      outline: '1px solid #E2C08D',
    },
  },
  { dark: true }
);

export const vscodeDarkHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: '#569CD6' },
  { tag: [t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: '#C586C0' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#9CDCFE' },
  { tag: [t.propertyName], color: '#9CDCFE' },
  { tag: [t.variableName], color: '#9CDCFE' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.labelName], color: '#DCDCAA' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#4FC1FF' },
  { tag: [t.definition(t.name)], color: '#DCDCAA' },
  { tag: [t.typeName, t.className, t.namespace], color: '#4EC9B0' },
  { tag: [t.number, t.changed, t.annotation, t.modifier, t.self], color: '#B5CEA8' },
  { tag: [t.operator, t.punctuation, t.separator], color: '#D4D4D4' },
  { tag: [t.string, t.special(t.string), t.inserted], color: '#CE9178' },
  { tag: [t.regexp, t.escape], color: '#D16969' },
  { tag: [t.meta, t.comment], color: '#6A9955', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold', color: '#569CD6' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.heading, fontWeight: 'bold', color: '#569CD6' },
  { tag: t.link, color: '#3794FF', textDecoration: 'underline' },
  { tag: t.url, color: '#3794FF' },
  { tag: t.bool, color: '#569CD6' },
  { tag: t.null, color: '#569CD6' },
  { tag: t.tagName, color: '#569CD6' },
  { tag: t.attributeName, color: '#9CDCFE' },
  { tag: t.attributeValue, color: '#CE9178' },
  { tag: t.angleBracket, color: '#808080' },
  { tag: t.invalid, color: '#F44747' },
]);

export const vscodeDarkPlus: Extension = [
  vscodeDarkTheme,
  syntaxHighlighting(vscodeDarkHighlightStyle),
];
