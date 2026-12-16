/**
 * @fileoverview Toggle Wrap
 * @description Adds markdown delimiters around the selection, or removes them if
 * they are already there. Shared by the toolbar (`useEditor`) and the keyboard
 * shortcuts (`keymaps`), which used to carry a copy each; both only ever added,
 * so pressing Bold twice gave `****text****`.
 *
 * @module utils/editor/toggle-wrap
 */

import type { EditorState, TransactionSpec } from '@codemirror/state'

/**
 * Whether a run of `length` delimiter characters includes this delimiter.
 * `***` is bold and italic together, `__` is bold rather than two italics, and
 * a run of backticks is one longer code delimiter.
 */
function runIncludes(delimiter: string, length: number): boolean {
  if (delimiter === '`') return length === 1
  if (delimiter.length === 1) return length % 2 === 1
  return length >= delimiter.length
}

/** Length of the run of `char` at the start of `text`, or at its end. */
function runLength(text: string, char: string, atEnd: boolean): number {
  let n = 0
  while (n < text.length && text[atEnd ? text.length - 1 - n : n] === char) n++
  return n
}

/**
 * Whether `inner` has a delimiter of its own at the edge of a word, as in
 * `a** and **b`. Then the outer pair does not belong together. One inside a
 * word (`snake_case`) is ordinary text.
 */
function hasOwnDelimiter(inner: string, delimiter: string): boolean {
  const d = delimiter.replace(/\*/g, '\\*')
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${d}|${d}(?:[^\\p{L}\\p{N}]|$)`, 'u').test(inner)
}

/**
 * Builds the transaction that toggles `delimiter` around the main selection.
 * The text stays selected, so toggling again undoes it.
 *
 * @param {EditorState} state - The current editor state
 * @param {string} delimiter - `**`, `_` or a backtick
 * @returns {TransactionSpec} Changes and selection to dispatch
 */
export function toggleWrap(state: EditorState, delimiter: string): TransactionSpec {
  const { from, to } = state.selection.main
  const size = delimiter.length
  const char = delimiter.charAt(0)
  const selected = state.sliceDoc(from, to)

  // Delimiters just outside the selection: **[text]**
  const before = runLength(state.sliceDoc(state.doc.lineAt(from).from, from), char, true)
  const after = runLength(state.sliceDoc(to, state.doc.lineAt(to).to), char, false)
  if (
    runIncludes(delimiter, before) && runIncludes(delimiter, after)
    && !hasOwnDelimiter(selected, delimiter)
  ) {
    return {
      changes: [{ from: from - size, to: from }, { from: to, to: to + size }],
      selection: { anchor: from - size, head: to - size },
    }
  }

  // Delimiters inside the selection: [**text**]
  const inner = selected.slice(size, -size)
  if (
    selected.length > size * 2
    && runIncludes(delimiter, runLength(selected, char, false))
    && runIncludes(delimiter, runLength(selected, char, true))
    && !hasOwnDelimiter(inner, delimiter)
  ) {
    return {
      changes: { from, to, insert: inner },
      selection: { anchor: from, head: from + inner.length },
    }
  }

  return {
    changes: { from, to, insert: `${delimiter}${selected}${delimiter}` },
    selection: { anchor: from + size, head: from + size + selected.length },
  }
}
