<script setup lang="ts">
/**
 * File Error Banner
 *
 * Says why a file was not opened. It stays until it is closed or another file
 * is chosen. role="alert" announces it to screen readers when it appears, so
 * whatever sets `openFileError` must not call `announce()` as well.
 */
const { openFileError } = useExport()

const { showEditor } = useViewMode()

/**
 * Closes the banner and moves focus on, as the focused button is gone: to the
 * editor, or to the view mode button when only the preview is showing.
 */
function dismiss(): void {
  openFileError.value = null
  const target = showEditor.value ? '.cm-content' : '[data-tour="view-mode"]'
  document.querySelector<HTMLElement>(target)?.focus()
}
</script>

<template>
  <!-- The section stays a plain landmark; only the text is the alert. -->
  <section v-if="openFileError" class="file-error" aria-label="File error">
    <UIcon name="i-heroicons-exclamation-triangle" class="file-error-icon" />
    <div class="file-error-text" role="alert">
      <p class="file-error-title">{{ openFileError.title }}</p>
      <p>{{ openFileError.description }}</p>
    </div>
    <button type="button" class="file-error-close" @click="dismiss">
      Close
    </button>
  </section>
</template>

<style scoped>
/* One fixed pairing on both themes, as in RecoveryBanner: #fee2e2 on #450a0a
   is above 7:1. */
.file-error {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;
  padding: 0.75rem 1rem;
  background: #450a0a;
  color: #fee2e2;
  border-bottom: 2px solid #ef4444;
  font-size: 0.9375rem;
  line-height: 1.5;
}

.file-error-icon {
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
}

.file-error-text {
  flex: 1 1 16rem;
  min-width: 0;
  overflow-wrap: anywhere;
}

.file-error-title {
  font-weight: 700;
}

.file-error-close {
  min-height: 2.75rem;
  min-width: 2.75rem;
  padding: 0.375rem 0.875rem;
  background: transparent;
  color: #fee2e2;
  border: 1px solid #fca5a5;
  border-radius: 0.375rem;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.file-error-close:hover {
  background: rgba(252, 165, 165, 0.15);
}

.file-error-close:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}
</style>
