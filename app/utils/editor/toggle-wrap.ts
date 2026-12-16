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
 * `***` is bold and italic together, and `__` is bold rather than two italics.
 * Longer runs of backticks come off one at a time.
 */
function runIncludes(delimiter: string, length: number): boolean {
  if (delimiter === '`') return length >= 1
  if (delimiter.length === 1) return length % 2 === 1
  return length >= delimiter.length
}

/** Length of the run of `char` at the start of `text`, or at its end. */
function runLength(text: string, char: string, atEnd: boolean): number {
  let n = 0
  while (n < text.length && text[atEnd ? text.length - 1 - n : n] === char) n++
  return n
}

const WORD = /[\p{L}\p{N}]/u

/**
 * Whether the first delimiter within `inner` closes something. Then the pair
 * around `inner` is really the outside of two spans, as in `a** and **b`, and
 * must stay. One that opens (`a **b** c`) is formatting inside a real pair.
 * An underscore within a word (`snake_case`) is ordinary text.
 */
function closesInside(inner: string, delimiter: string): boolean {
  let at = inner.indexOf(delimiter)
  while (delimiter === '_' && at > 0 && WORD.test(inner[at - 1]!) && WORD.test(inner[at + 1] ?? '')) {
    at = inner.indexOf(delimiter, at + 1)
  }
  if (at <= 0 || /\s/.test(inner[at - 1]!)) return false
  const next = inner[at + delimiter.length] ?? ' '
  return /\s/.test(next) || !/[([{"'“‘]/.test(inner[at - 1]!)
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
  const textBefore = state.sliceDoc(state.doc.lineAt(from).from, from)
  const textAfter = state.sliceDoc(to, state.doc.lineAt(to).to)
  const before = runLength(textBefore, char, true)
  const after = runLength(textAfter, char, false)
  // `my_[var]_name` is one identifier, not italics.
  const insideWord = delimiter === '_'
    && (WORD.test(textBefore.at(-1 - before) ?? '') || WORD.test(textAfter[after] ?? ''))
  if (
    !insideWord && runIncludes(delimiter, before) && runIncludes(delimiter, after)
    && !closesInside(selected, delimiter)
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
    && !closesInside(inner, delimiter)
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
