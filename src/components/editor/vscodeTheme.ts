import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import type { Extension } from '@codemirror/state';

/**
 * Refined Zed / Linear inspired dark graphite theme for CodeMirror 6
 */
export const vscodeDarkTheme = EditorView.theme(
  {
    '&': {
      color: '#DCE0E8',
      backgroundColor: '#0F1115',
      height: '100%',
    },
    '.cm-content': {
      caretColor: '#5B9CF6',
      padding: '12px 0',
      fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#5B9CF6',
      borderLeftWidth: '2px',
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      {
        backgroundColor: 'rgba(91, 156, 246, 0.24)',
      },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      borderRadius: '2px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.035)',
    },
    '.cm-gutters': {
      backgroundColor: '#0F1115',
      color: '#525A6D',
      border: 'none',
      paddingRight: '8px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 14px',
      minWidth: '38px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'transparent',
      color: '#9BA3B8',
    },
    '.cm-foldPlaceholder': {
      backgroundColor: '#1C2029',
      border: '1px solid rgba(255,255,255,0.08)',
      color: '#B4BAC9',
      borderRadius: '4px',
    },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'rgba(91, 156, 246, 0.16)',
      outline: '1px solid rgba(91, 156, 246, 0.45)',
      borderRadius: '2px',
    },
    '.cm-searchMatch': {
      backgroundColor: 'rgba(91, 156, 246, 0.2)',
      outline: '1px solid rgba(91, 156, 246, 0.45)',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: 'rgba(230, 192, 123, 0.28)',
      outline: '1px solid #E6C07B',
    },
  },
  { dark: true }
);

export const vscodeDarkHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: '#82AAFF' },
  { tag: [t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: '#C792EA' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#DCE0E8' },
  { tag: [t.propertyName], color: '#89DDFF' },
  { tag: [t.variableName], color: '#DCE0E8' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.labelName], color: '#7EB6FF' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#73DACA' },
  { tag: [t.definition(t.name)], color: '#7EB6FF' },
  { tag: [t.typeName, t.className, t.namespace], color: '#E6C07B' },
  { tag: [t.number, t.changed, t.annotation, t.modifier, t.self], color: '#F0B27A' },
  { tag: [t.operator, t.punctuation, t.separator], color: '#9BA3B8' },
  { tag: [t.string, t.special(t.string), t.inserted], color: '#8FD694' },
  { tag: [t.regexp, t.escape], color: '#F07C7C' },
  { tag: [t.meta, t.comment], color: '#5F697E', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: '600', color: '#82AAFF' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.heading, fontWeight: '600', color: '#82AAFF' },
  { tag: t.link, color: '#5B9CF6', textDecoration: 'underline' },
  { tag: t.url, color: '#5B9CF6' },
  { tag: t.bool, color: '#F0B27A' },
  { tag: t.null, color: '#F0B27A' },
  { tag: t.tagName, color: '#7EB6FF' },
  { tag: t.attributeName, color: '#C792EA' },
  { tag: t.attributeValue, color: '#8FD694' },
  { tag: t.angleBracket, color: '#6E778B' },
  { tag: t.invalid, color: '#F07C7C' },
]);

export const vscodeDarkPlus: Extension = [
  vscodeDarkTheme,
  syntaxHighlighting(vscodeDarkHighlightStyle),
];
