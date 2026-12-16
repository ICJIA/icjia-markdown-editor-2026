/**
 * @fileoverview Draft Backup Composable
 * @description Keeps the document that was in the editor before something
 * replaced it whole, so the author can have it back.
 *
 * Auto-save holds one draft. Opening a file, or showing the tutorial and
 * pressing "Start Editing", used to put new content over it about two seconds
 * later, and after a reload not even undo could recover the old one. Every
 * action that replaces the document calls `confirmReplace()` first. One previous
 * draft is kept; restoring it swaps it with the current document, so restoring
 * cannot lose anything either.
 *
 * @module composables/useDraftBackup
 */

import { AUTOSAVE_KEY, AUTOSAVE_VERSION, PREVIOUS_DRAFT_KEY, draftToBackUp, parseSavedRecord } from '~/utils/autosave'
import { DEFAULT_CONTENT, START_PLACEHOLDER } from '~/utils/default-content'

/** The kept draft's text, shared by every caller; null when there is none. */
const previousContent = ref<string | null>(null)

const record = (content: string) =>
  JSON.stringify({ content, savedAt: Date.now(), version: AUTOSAVE_VERSION })

/** Re-reads the kept draft, which another tab may have changed. */
function readPrevious(): string | null {
  try {
    const kept = parseSavedRecord(localStorage.getItem(PREVIOUS_DRAFT_KEY))
    previousContent.value = kept && kept.content.trim() ? kept.content : null
  } catch {
    previousContent.value = null
  }
  return previousContent.value
}

export function useDraftBackup() {
  const { content, setContent } = useEditor()
  const { isRecoveryMode } = useAutoSave()
  const { announce } = useAccessibility()

  // Another tab can replace the previous draft (a null key means storage was cleared).
  function onStorage(event: StorageEvent): void {
    if (event.key === PREVIOUS_DRAFT_KEY || event.key === null) readPrevious()
  }

  onMounted(() => {
    readPrevious()
    window.addEventListener('storage', onStorage)
  })
  onUnmounted(() => window.removeEventListener('storage', onStorage))

  /** True when there is a previous draft that differs from what is showing. */
  const hasPreviousDraft = computed(() =>
    !isRecoveryMode.value && previousContent.value !== null && previousContent.value !== content.value,
  )

  /** The author's current work, or null if only built-in text is at stake. */
  function currentDraft(): string | null {
    let stored = null
    try {
      stored = parseSavedRecord(localStorage.getItem(AUTOSAVE_KEY))
    } catch {
      // Storage is blocked: only what is in the editor can be lost.
    }
    return draftToBackUp(content.value, stored, [DEFAULT_CONTENT, START_PLACEHOLDER])
  }

  function askToReplace(): boolean {
    return window.confirm(
      'Replace your current draft?\n\nThis browser has no room for a copy, so your current draft could not be kept. Cancel and download it first if you may want it.',
    )
  }

  /**
   * Keeps the current document ahead of replacing it. If it cannot be stored,
   * asks whether to go on without it.
   *
   * @returns {boolean} True if the document may be replaced
   */
  function confirmReplace(): boolean {
    // Recovery mode writes nothing, and leaves the stored draft in place.
    if (isRecoveryMode.value) return true

    const draft = currentDraft()
    if (draft === null) return true
    try {
      localStorage.setItem(PREVIOUS_DRAFT_KEY, record(draft))
      previousContent.value = draft
      return true
    } catch (e) {
      console.error('Could not keep the previous draft:', e)
      return askToReplace()
    }
  }

  /**
   * Swaps the previous draft with the current document.
   *
   * The previous draft is written as the saved draft before its own slot is
   * reused. Leaving that to auto-save would lose it if auto-save had been
   * switched off by a full storage quota. If either write fails, storage is put
   * back as it was.
   */
  function restorePreviousDraft(): void {
    const previous = readPrevious()
    if (previous === null) return

    const current = currentDraft()
    const savedBefore = localStorage.getItem(AUTOSAVE_KEY)
    try {
      localStorage.setItem(AUTOSAVE_KEY, record(previous))
      if (current !== null) {
        localStorage.setItem(PREVIOUS_DRAFT_KEY, record(current))
        previousContent.value = current
      }
    } catch (e) {
      console.error('Could not swap the drafts in storage:', e)
      try {
        if (savedBefore === null) localStorage.removeItem(AUTOSAVE_KEY)
        else localStorage.setItem(AUTOSAVE_KEY, savedBefore)
      } catch {
        // The previous draft is still in its own slot.
      }
      if (!askToReplace()) return
    }
    setContent(previous)
    announce('Previous draft restored')
  }

  return { hasPreviousDraft, confirmReplace, restorePreviousDraft }
}
