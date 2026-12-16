import { describe, it, expect } from 'vitest'
import { EditorState } from '@codemirror/state'
import { toggleWrap } from '~/utils/editor/toggle-wrap'

/** Applies a toggle to text whose selection is marked with `[` and `]`. */
function toggle(marked: string, delimiter: string): string {
  const from = marked.indexOf('[')
  const to = marked.indexOf(']') - 1
  const doc = marked.replace('[', '').replace(']', '')
  const state = EditorState.create({ doc, selection: { anchor: from, head: to } })
  const next = state.update(toggleWrap(state, delimiter)).state
  const { from: a, to: b } = next.selection.main
  const text = next.doc.toString()
  return `${text.slice(0, a)}[${text.slice(a, b)}]${text.slice(b)}`
}

describe('toggleWrap', () => {
  it.each(['**', '_', '`'])('adds %s, then removes it again', (d) => {
    expect(toggle('a [word] b', d)).toBe(`a ${d}[word]${d} b`)
    expect(toggle(`a ${d}[word]${d} b`, d)).toBe('a [word] b')
  })

  it('removes delimiters that are inside the selection', () => {
    expect(toggle('a [**word**] b', '**')).toBe('a [word] b')
  })

  it('inserts an empty pair at the cursor, and takes it back', () => {
    expect(toggle('a []', '**')).toBe('a **[]**')
    expect(toggle('a **[]**', '**')).toBe('a []')
  })

  it('tells bold and italic underscores and asterisks apart', () => {
    expect(toggle('*[word]*', '**')).toBe('***[word]***')
    expect(toggle('***[word]***', '**')).toBe('*[word]*')
    expect(toggle('__[word]__', '_')).toBe('___[word]___')
    expect(toggle('___[word]___', '_')).toBe('__[word]__')
  })

  it('takes longer backtick runs off one at a time', () => {
    expect(toggle('``[word]``', '`')).toBe('`[word]`')
  })

  it('does not mistake two bold phrases for one', () => {
    expect(toggle('[**a** and **b**]', '**')).toBe('**[**a** and **b**]**')
    expect(toggle('[**a**x**b**]', '**')).toBe('**[**a**x**b**]**')
    expect(toggle('[`a`x`b`]', '`')).toBe('`[`a`x`b`]`')
  })

  it.each(['a **b** c', '**a** and **b**', 'a (**b**) c'])('undoes itself around formatted text: %s', (text) => {
    expect(toggle(`[${text}]`, '**')).toBe(`**[${text}]**`)
    expect(toggle(`**[${text}]**`, '**')).toBe(`[${text}]`)
  })

  it('does not break an identifier apart', () => {
    expect(toggle('my_[var]_name', '_')).toBe('my__[var]__name')
  })

  it('unwraps text that contains the delimiter inside a word', () => {
    expect(toggle('_[snake_case]_', '_')).toBe('[snake_case]')
  })
})
