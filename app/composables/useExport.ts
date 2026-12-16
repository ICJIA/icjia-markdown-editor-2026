/**
 * @fileoverview Export Composable
 * @description Handles copying content to clipboard, downloading files,
 * and uploading markdown files. Provides feedback via screen reader announcements.
 * 
 * @module composables/useExport
 * 
 * @example
 * ```typescript
 * const { copyMarkdown, copyHtml, downloadMarkdown, downloadHtml, uploadMarkdown } = useExport()
 * 
 * // Copy current content to clipboard
 * await copyMarkdown()
 * 
 * // Download as HTML file
 * await downloadHtml('my-document.html')
 * 
 * // Upload a markdown file
 * const success = await uploadMarkdown()
 * ```
 */

/**
 * Export composable for copying, downloading, and uploading content.
 * Manages loading and success states for UI feedback.
 * 
 * @returns {Object} Export methods and state
 * @returns {Function} returns.copyMarkdown - Copy markdown to clipboard
 * @returns {Function} returns.copyHtml - Copy rendered HTML to clipboard
 * @returns {Function} returns.downloadMarkdown - Download markdown file
 * @returns {Function} returns.downloadHtml - Download a self-contained HTML file
 * @returns {Function} returns.uploadMarkdown - Upload and load a markdown file
 * @returns {Readonly<Ref<boolean>>} returns.isCopyingMarkdown - Markdown copy in progress
 * @returns {Readonly<Ref<boolean>>} returns.isCopyingHtml - HTML copy in progress
 * @returns {Readonly<Ref<boolean>>} returns.copyMarkdownSuccess - Markdown copy succeeded
 * @returns {Readonly<Ref<boolean>>} returns.copyHtmlSuccess - HTML copy succeeded
 * @returns {Readonly<Ref<boolean>>} returns.isUploading - File upload in progress
 * @returns {Ref<OpenFileError | null>} returns.openFileError - Why the last file was not opened
 */

import { renderMarkdown } from '~/utils/markdown/config'
import { wrapHtmlDocument } from '~/utils/export/html-template'

/** Largest file that can be opened. */
const MAX_FILE_SIZE_MB = 10
const BYTES_PER_MB = 1024 * 1024

/** Why the last file was not opened, shown by FileErrorBanner. */
export interface OpenFileError {
  title: string
  description: string
}

export function useExport() {
  let copyStatusTimeout: ReturnType<typeof setTimeout> | null = null

  onUnmounted(() => {
    if (copyStatusTimeout) {
      clearTimeout(copyStatusTimeout)
      copyStatusTimeout = null
    }
  })

  const { content, setContent } = useEditor()
  const { confirmReplace, hasPreviousDraft } = useDraftBackup()
  const { announce } = useAccessibility()
  
  /**
   * Shared state for copy status message displayed in status bar.
   * Using useState for proper SSR-safe global state in Nuxt.
   */
  const copyStatusMessage = useState<string>('copy-status-message', () => '')
  
  /** Shared, so the banner shows failures from the toolbar and the shortcut alike. */
  const openFileError = useState<OpenFileError | null>('open-file-error', () => null)

  /**
   * Flag indicating markdown copy is in progress.
   * @type {Ref<boolean>}
   */
  const isCopyingMarkdown = ref(false)
  
  /**
   * Flag indicating HTML copy is in progress.
   * @type {Ref<boolean>}
   */
  const isCopyingHtml = ref(false)
  
  /**
   * Flag indicating markdown was successfully copied.
   * Resets to false after 2 seconds.
   * @type {Ref<boolean>}
   */
  const copyMarkdownSuccess = ref(false)
  
  /**
   * Flag indicating HTML was successfully copied.
   * Resets to false after 2 seconds.
   * @type {Ref<boolean>}
   */
  const copyHtmlSuccess = ref(false)
  
  /**
   * Flag indicating a file upload is in progress.
   * @type {Ref<boolean>}
   */
  const isUploading = ref(false)
  
  /**
   * Shows a copy status message in the header for 3 seconds.
   * @param {string} message - The message to display
   */
  function showCopyStatus(message: string): void {
    // Clear any existing timeout
    if (copyStatusTimeout) {
      clearTimeout(copyStatusTimeout)
    }
    
    // Set the message
    copyStatusMessage.value = message
    
    // Clear after 3 seconds
    copyStatusTimeout = setTimeout(() => {
      copyStatusMessage.value = ''
    }, 3000)
  }
  
  /**
   * Copies the current markdown content to the clipboard.
   * Announces success or failure to screen readers.
   * Shows success state for 2 seconds.
   * 
   * @returns {Promise<boolean>} True if copy was successful, false otherwise
   */
  async function copyMarkdown(): Promise<boolean> {
    isCopyingMarkdown.value = true
    
    try {
      await navigator.clipboard.writeText(content.value)
      copyMarkdownSuccess.value = true
      announce('Markdown copied to clipboard')
      
      // Show success message in status bar
      showCopyStatus('✓ Markdown copied to clipboard')
      
      // Reset success state after 2 seconds
      setTimeout(() => {
        copyMarkdownSuccess.value = false
      }, 2000)
      
      return true
    } catch (e) {
      console.error('Failed to copy markdown:', e)
      announce('Failed to copy markdown to clipboard')
      
      // Show error message in status bar
      showCopyStatus('✗ Failed to copy markdown')
      
      return false
    } finally {
      isCopyingMarkdown.value = false
    }
  }
  
  /**
   * Copies the rendered HTML content to the clipboard.
   * Announces success or failure to screen readers.
   * Shows success state for 2 seconds.
   * 
   * @returns {Promise<boolean>} True if copy was successful, false otherwise
   */
  async function copyHtml(): Promise<boolean> {
    isCopyingHtml.value = true
    
    try {
      // Render from the live content (not the debounced preview pipeline) so
      // the copied HTML always reflects the latest keystroke
      await navigator.clipboard.writeText(renderMarkdown(content.value))
      copyHtmlSuccess.value = true
      announce('HTML copied to clipboard')
      
      // Show success message in status bar
      showCopyStatus('✓ HTML copied to clipboard')
      
      setTimeout(() => {
        copyHtmlSuccess.value = false
      }, 2000)
      
      return true
    } catch (e) {
      console.error('Failed to copy HTML:', e)
      announce('Failed to copy HTML to clipboard')
      
      // Show error message in status bar
      showCopyStatus('✗ Failed to copy HTML')
      
      return false
    } finally {
      isCopyingHtml.value = false
    }
  }
  
  /**
   * Downloads a Blob as a file by creating a temporary link and clicking it.
   * Cleans up the URL object after download starts.
   * 
   * @param {Blob} blob - The blob to download
   * @param {string} filename - The filename for the download
   * @returns {void}
   */
  function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }
  
  /**
   * Downloads the current content as a markdown file.
   * Announces the download to screen readers.
   * 
   * @param {string} [filename='document.md'] - The filename for the download
   * @returns {void}
   */
  function downloadMarkdown(filename = 'document.md'): void {
    const blob = new Blob([content.value], { type: 'text/markdown;charset=utf-8' })
    downloadBlob(blob, filename)
    announce(`Downloaded ${filename}`)
  }
  
  /**
   * Downloads the rendered content as a styled, self-contained HTML file.
   *
   * Async because the export's stylesheets — and, for a document containing
   * math, KaTeX's embedded webfonts — are dynamically imported so they stay out
   * of the editor's main bundle. Announces the download to screen readers, and
   * announces a failure rather than leaving the author with nothing.
   *
   * @param {string} [filename='document.html'] - The filename for the download
   * @returns {Promise<void>} Resolves once the download has been triggered
   */
  async function downloadHtml(filename = 'document.html'): Promise<void> {
    try {
      const fullHtml = await wrapHtmlDocument(renderMarkdown(content.value))
      const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' })
      downloadBlob(blob, filename)
      announce(`Downloaded ${filename}`)
    } catch (e) {
      console.error('Failed to build HTML export:', e)
      announce('Failed to build the HTML export')
    }
  }
  
  /**
   * Opens a file picker and loads the selected markdown file into the editor.
   * Accepts .md, .markdown, and .txt files.
   * Announces success to screen readers; shows a message if the file cannot be opened.
   * 
   * @returns {Promise<boolean>} Resolves with true on success, false on cancel or error
   */
  function uploadMarkdown(): Promise<boolean> {
    return new Promise((resolve) => {
      isUploading.value = true
      
      // Create hidden file input
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.md,.markdown,.txt,text/markdown,text/plain'
      input.style.display = 'none'
      
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) {
          isUploading.value = false
          if (document.body.contains(input)) document.body.removeChild(input)
          resolve(false)
          return
        }

        // Only now: cancelling the picker leaves an earlier message in place.
        openFileError.value = null

        if (file.size > MAX_FILE_SIZE_MB * BYTES_PER_MB) {
          // Rounded up, so a file just over the limit is not shown as being at it.
          const size = (Math.ceil(file.size / BYTES_PER_MB * 10) / 10).toFixed(1)
          openFileError.value = {
            title: 'This file is too large to open',
            description: `${file.name} is ${size} MB, and the limit is ${MAX_FILE_SIZE_MB} MB. Your current document has not changed.`,
          }
          isUploading.value = false
          if (document.body.contains(input)) document.body.removeChild(input)
          resolve(false)
          return
        }

        try {
          const text = await file.text()
          // The current document is kept as the previous draft first.
          if (!confirmReplace()) {
            resolve(false)
            return
          }
          setContent(text)
          announce(hasPreviousDraft.value
            ? `Loaded ${file.name}. Your previous draft was kept; use the Previous draft button in the status bar to get it back.`
            : `Loaded ${file.name}`)
          resolve(true)
        } catch (err) {
          console.error('Failed to read file:', err)
          openFileError.value = {
            title: 'This file could not be read',
            description: `${file.name} may have been moved, or you may not have permission to open it. Your current document has not changed.`,
          }
          resolve(false)
        } finally {
          isUploading.value = false
          document.body.removeChild(input)
        }
      }
      
      input.oncancel = () => {
        isUploading.value = false
        document.body.removeChild(input)
        resolve(false)
      }
      
      document.body.appendChild(input)
      input.click()
    })
  }
  
  return {
    copyMarkdown,
    copyHtml,
    downloadMarkdown,
    downloadHtml,
    uploadMarkdown,
    isCopyingMarkdown: readonly(isCopyingMarkdown),
    isCopyingHtml: readonly(isCopyingHtml),
    copyMarkdownSuccess: readonly(copyMarkdownSuccess),
    copyHtmlSuccess: readonly(copyHtmlSuccess),
    isUploading: readonly(isUploading),
    copyStatusMessage,
    openFileError,
  }
}
