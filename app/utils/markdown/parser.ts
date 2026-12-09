/**
 * @fileoverview markdown-it Parser
 * @description Builds the markdown-it instance: plugins, custom renderers and
 * syntax highlighting. Everything here is pure string-in, string-out and touches
 * no DOM, which is the point of the file: it is what the render worker imports
 * (see `app/workers/markdown.worker.ts`), and a worker has no document for the
 * sanitizer to use. Sanitizing lives in `./config`, on the main thread.
 *
 * Output of this module is NOT safe to display. Raw HTML is enabled, so it
 * carries whatever the document carried. Only `renderMarkdown` / `sanitizeHtml`
 * in `./config` produce HTML that may reach `v-html`.
 *
 * @module utils/markdown/parser
 */

import markdownit, { type MarkdownIt } from 'markdown-it'
// @ts-expect-error - no type declarations available
import footnote from 'markdown-it-footnote'
import anchor from 'markdown-it-anchor'
// @ts-expect-error - no type declarations available
import taskLists from 'markdown-it-task-lists'
// @ts-expect-error - no type declarations available
import strikethrough from 'markdown-it-strikethrough-alt'
// @ts-expect-error - no type declarations available
import mark from 'markdown-it-mark'
// @ts-expect-error - no type declarations available
import ins from 'markdown-it-ins'
import katex from '@traptitech/markdown-it-katex'
// Core-only highlight.js: the full build ships ~190 languages (~1.7 MB of the
// main chunk). Register just the languages ICJIA researchers use; unregistered
// languages fall back to escaped plain text in the fence renderer below.
import hljs from 'highlight.js/lib/core'
import langJavascript from 'highlight.js/lib/languages/javascript'
import langTypescript from 'highlight.js/lib/languages/typescript'
import langPython from 'highlight.js/lib/languages/python'
import langR from 'highlight.js/lib/languages/r'
import langStata from 'highlight.js/lib/languages/stata'
import langSas from 'highlight.js/lib/languages/sas'
import langSql from 'highlight.js/lib/languages/sql'
import langBash from 'highlight.js/lib/languages/bash'
import langJson from 'highlight.js/lib/languages/json'
import langYaml from 'highlight.js/lib/languages/yaml'
import langXml from 'highlight.js/lib/languages/xml'
import langCss from 'highlight.js/lib/languages/css'
import langMarkdown from 'highlight.js/lib/languages/markdown'
import langJava from 'highlight.js/lib/languages/java'
import langC from 'highlight.js/lib/languages/c'
import langCpp from 'highlight.js/lib/languages/cpp'
import langCsharp from 'highlight.js/lib/languages/csharp'
import langDiff from 'highlight.js/lib/languages/diff'

hljs.registerLanguage('javascript', langJavascript) // aliases: js, jsx, mjs, cjs
hljs.registerLanguage('typescript', langTypescript) // aliases: ts, tsx
hljs.registerLanguage('python', langPython) // aliases: py
hljs.registerLanguage('r', langR)
hljs.registerLanguage('stata', langStata)
hljs.registerLanguage('sas', langSas)
hljs.registerLanguage('sql', langSql)
hljs.registerLanguage('bash', langBash) // aliases: sh
hljs.registerLanguage('json', langJson)
hljs.registerLanguage('yaml', langYaml) // aliases: yml
hljs.registerLanguage('xml', langXml) // aliases: html, xhtml, svg
hljs.registerLanguage('css', langCss)
hljs.registerLanguage('markdown', langMarkdown) // aliases: md
hljs.registerLanguage('java', langJava)
hljs.registerLanguage('c', langC)
hljs.registerLanguage('cpp', langCpp) // aliases: c++, h++
hljs.registerLanguage('csharp', langCsharp) // aliases: cs
hljs.registerLanguage('diff', langDiff)

/**
 * Creates and configures a markdown-it instance with all plugins and custom renderers.
 * 
 * Configuration:
 * - Raw HTML enabled for embedding tables and custom elements
 * - XHTML-compliant output
 * - Automatic line breaks
 * - URL auto-linking
 * - Typographic replacements (smart quotes, dashes)
 * - Syntax highlighting for code blocks
 * 
 * @returns {MarkdownIt} Configured markdown-it instance
 */
/**
 * Whether text that directly follows an auto-detected link carries on the URL,
 * meaning the link was cut short. Anything but whitespace, closing brackets,
 * quotes, dashes and sentence punctuation (Latin or CJK) continues it, and so does
 * sentence punctuation that is itself followed by more URL (`:pw@host`).
 */
const ENDS_LINK = `\\s'")\\]}><.,;:!?’”»–—…，。、；：！？`
const CONTINUES_URL = new RegExp(`^(?:[^${ENDS_LINK}]|[.,;:!?][^${ENDS_LINK}])`, 'u')
function continuesUrl(text: string): boolean {
  return CONTINUES_URL.test(text)
}

export function createMarkdownIt(): MarkdownIt {
  const md = markdownit({
    html: true,           // Enable raw HTML for embedding tables, etc.
    xhtmlOut: true,       // Use XHTML-compliant output
    breaks: true,         // Convert \n to <br>
    linkify: true,        // Auto-convert URLs to links
    typographer: true,    // Enable smartquotes, dashes
    // Note: syntax highlighting is handled by the custom fence renderer below,
    // which adds data-source-line for scroll sync and ARIA attributes for a11y.
  })

  // markdown-it 15 ships linkify-it 6, which stopped linking addresses typed
  // without a scheme (`www.icjia.illinois.gov`, `example.com`). Turn that back
  // on so drafts written before the upgrade render as they did. linkify-it 6's
  // other change stays: a URL's `user:password@` part is no longer linked.
  md.linkify.set({ fuzzyLink: true })

  // …but linkify-it 6 then links only the part before it: `http://user:pw@host`
  // becomes a link to `http://user`, and a URL past its 10,000-character limit
  // becomes a link to its first 10,000 characters. Both point somewhere the
  // author never wrote. A link that stops mid-URL is followed directly by more
  // URL; one that ends properly is followed by nothing, whitespace, closing
  // punctuation or markdown markup (which is its own token, not text). Such a
  // partial link is put back as plain text.
  md.core.ruler.after('linkify', 'drop_partial_links', (state) => {
    for (const block of state.tokens) {
      const children = block.children
      if (block.type !== 'inline' || !children) continue
      for (let i = 0; i < children.length; i++) {
        if (children[i]?.type !== 'link_open' || children[i]?.markup !== 'linkify') continue
        const close = children.findIndex((t, j) => j > i && t.type === 'link_close')
        const after = children[close + 1]
        if (close < 0 || after?.type !== 'text' || !continuesUrl(after.content)) continue
        const text = new state.Token('text', '', 0)
        text.content = children.slice(i + 1, close).map((t) => t.content).join('')
        children.splice(i, close - i + 1, text)
      }
    }
  })

  // Add footnote support
  md.use(footnote)
  
  // Add strikethrough support (~~text~~)
  md.use(strikethrough)
  
  // Add highlight/mark support (==text==)
  md.use(mark)

  // Add inserted-text support (++text++)
  md.use(ins)
  
  // Add KaTeX math support ($inline$ and $$block$$)
  md.use(katex, {
    throwOnError: false,
    errorColor: '#cc0000',
  })
  
  // Add task list support (checkboxes: - [ ] and - [x])
  md.use(taskLists, {
    enabled: true,
    label: true,
    labelAfter: true,
  })
  
  // Add heading anchors for navigation
  md.use(anchor, {
    permalink: anchor.permalink.headerLink({
      safariReaderFix: true,
    }),
    permalinkClass: 'header-anchor',
    permalinkSymbol: '#',
    permalinkAttrs: () => ({ 'aria-hidden': 'true', 'tabindex': '-1' }),
    level: [1, 2, 3, 4, 5, 6],
  })
  
  // Custom renderer: add rel="noopener noreferrer" to external links
  const defaultLinkRender = md.renderer.rules.link_open || function(tokens, idx, options, _env, self) {
    return self.renderToken(tokens, idx, options)
  }
  
  md.renderer.rules.link_open = function(tokens, idx, options, env, self) {
    const token = tokens[idx]
    if (token) {
      const href = token.attrGet('href')
      if (typeof href === 'string' && (href.startsWith('http://') || href.startsWith('https://'))) {
        token.attrPush(['rel', 'noopener noreferrer'])
        token.attrPush(['target', '_blank'])
      }
    }
    return defaultLinkRender(tokens, idx, options, env, self)
  }
  
  // Custom renderer: add loading="lazy" to images
  const defaultImageRender = md.renderer.rules.image || function(tokens, idx, options, _env, self) {
    return self.renderToken(tokens, idx, options)
  }
  
  md.renderer.rules.image = function(tokens, idx, options, env, self) {
    const token = tokens[idx]
    if (token) {
      token.attrPush(['loading', 'lazy'])
    }
    return defaultImageRender(tokens, idx, options, env, self)
  }

  // Source line attributes for scroll sync: add data-source-line to block elements
  const blockRules = [
    'paragraph_open',
    'heading_open',
    'blockquote_open',
    'bullet_list_open',
    'ordered_list_open',
    'list_item_open',
    'table_open',
    'thead_open',
    'tbody_open',
    'tr_open',
    'th_open',
    'td_open',
    'hr',
  ] as const

  blockRules.forEach((ruleName) => {
    const defaultRule = md.renderer.rules[ruleName] || function(tokens, idx, options, _env, self) {
      return self.renderToken(tokens, idx, options)
    }
    md.renderer.rules[ruleName] = function(tokens, idx, options, env, self) {
      const token = tokens[idx]
      if (token?.map) {
        token.attrPush(['data-source-line', String(token.map[0])])
      }
      return defaultRule(tokens, idx, options, env, self)
    }
  })

  // Fence (code blocks): highlight returns full HTML, so we wrap with data-source-line
  // Also add role="figure" and aria-label for accessibility (WCAG 2.1 preformatted text compliance)
  // The default fence renderer is replaced outright rather than delegated to,
  // so its arguments beyond the token list are unused.
  md.renderer.rules.fence = function(tokens, idx, _options, _env, _self) {
    const token = tokens[idx]
    const lang = token?.info?.trim() ?? ''
    const code = token?.content ?? ''
    let highlighted: string
    if (lang && hljs.getLanguage(lang)) {
      try {
        highlighted = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
      } catch {
        highlighted = md.utils.escapeHtml(code)
      }
    } else {
      highlighted = md.utils.escapeHtml(code)
    }
    const lineAttr = token?.map ? ` data-source-line="${token.map[0]}"` : ''
    // Sanitize lang to prevent attribute injection (user controls fenced code block language)
    const safeLang = lang.replace(/[^a-zA-Z0-9_-]/g, '')
    const langLabel = safeLang ? `${safeLang} ` : ''
    const ariaLabel = `${langLabel}code block`
    return `<pre class="hljs language-${safeLang}"${lineAttr} role="figure" aria-label="${ariaLabel}"><code>${highlighted}</code></pre>`
  }
  
  return md
}

/**
 * Singleton markdown-it instance for the application.
 * @type {MarkdownIt | null}
 */
let mdInstance: MarkdownIt | null = null

/**
 * Gets or creates the singleton markdown-it instance.
 * Creates the instance on first call, returns cached instance thereafter.
 * 
 * @returns {MarkdownIt} The shared markdown-it instance
 */
export function getMarkdownIt(): MarkdownIt {
  if (!mdInstance) {
    mdInstance = createMarkdownIt()
  }
  return mdInstance
}
