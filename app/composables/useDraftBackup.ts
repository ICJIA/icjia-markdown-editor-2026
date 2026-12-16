/**
 * @fileoverview Draft Backup Composable
 * @description Keeps the document that was in the editor before something
 * replaced it whole, so the author can have it back.
 *
 * Auto-save holds one draft. Opening a file, or showing the tutorial and
 * pressing "Start Editing", used to put new content over it about two seconds
 * later, and after a reload not even undo could recover the old one. Every
 * action that replaces the document calls `backUpDraft()` first. One previous
 * draft is kept; restoring it swaps it with the current document, so restoring
 * cannot lose anything either.
 *
 * @module composables/useDraftBackup
 */

import { AUTOSAVE_KEY, AUTOSAVE_VERSION, PREVIOUS_DRAFT_KEY, draftToBackUp, parseSavedRecord } from '~/utils/autosave'
import { DEFAULT_CONTENT, START_PLACEHOLDER } from '~/utils/default-content'

/** The kept draft's text, shared by every caller; null when there is none. */
const previousContent = ref<string | null>(null)

/** Re-reads the kept draft, which another tab may have changed. */
function readPrevious(): string | null {
  try {
    const record = parseSavedRecord(localStorage.getItem(PREVIOUS_DRAFT_KEY))
    previousContent.value = record && record.content.trim() ? record.content : null
  } catch {
    previousContent.value = null
  }
  return previousContent.value
}

export function useDraftBackup() {
  const { content, setContent } = useEditor()
  const { isRecoveryMode } = useAutoSave()
  const { announce } = useAccessibility()

  onMounted(readPrevious)

  /** True when there is a previous draft that differs from what is showing. */
  const hasPreviousDraft = computed(() =>
    !isRecoveryMode.value && previousContent.value !== null && previousContent.value !== content.value,
  )

  /**
   * Keeps the author's current document, ahead of replacing it.
   *
   * @returns {boolean} False if there is work to keep and it could not be stored
   */
  function backUpDraft(): boolean {
    // Recovery mode writes nothing, and leaves the stored draft in place.
    if (isRecoveryMode.value) return true

    let stored = null
    try {
      stored = parseSavedRecord(localStorage.getItem(AUTOSAVE_KEY))
    } catch {
      // Storage is blocked: only what is in the editor can be lost.
    }
    const draft = draftToBackUp(content.value, stored, [DEFAULT_CONTENT, START_PLACEHOLDER])
    if (draft === null) return true

    try {
      localStorage.setItem(
        PREVIOUS_DRAFT_KEY,
        JSON.stringify({ content: draft, savedAt: Date.now(), version: AUTOSAVE_VERSION }),
      )
      previousContent.value = draft
      return true
    } catch (e) {
      console.error('Could not keep the previous draft:', e)
      return false
    }
  }

  /**
   * Keeps the current document, or asks whether to go on without it.
   *
   * @returns {boolean} True if the document may be replaced
   */
  function confirmReplace(): boolean {
    return backUpDraft() || window.confirm(
      'Replace your current draft?\n\nThis browser has no room for a copy, so your current draft could not be kept. Cancel and download it first if you may want it.',
    )
  }

  /** Swaps the previous draft with the current document. */
  function restorePreviousDraft(): void {
    const previous = readPrevious()
    if (previous === null || !confirmReplace()) return
    setContent(previous)
    announce('Previous draft restored')
  }

  return { hasPreviousDraft, backUpDraft, confirmReplace, restorePreviousDraft }
}
