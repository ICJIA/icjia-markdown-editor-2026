<script setup lang="ts">
/**
 * Main Editor Page
 * The primary and only page of the application
 */

import { useTour } from '~/modules/tour/composables/useTour'
import { tourRequest } from '~/modules/tour/tour-request'
import TourOverlay from '~/modules/tour/components/TourOverlay.vue'
import TourWelcome from '~/modules/tour/components/TourWelcome.vue'
import TourIntro from '~/modules/tour/components/TourIntro.vue'
import { tourConfig } from '~/config/tour'
import { openedAddress } from '~/utils/opened-address'

const TOUR_SKIP_MESSAGE = 'Tour skipped. You can start it anytime from the Tour button in the status bar.'

// Page meta for SEO and accessibility
useHead({
  title: 'ICJIA Markdown Editor 2.0',
  meta: [
    { name: 'description', content: 'Accessible markdown editor for ICJIA researchers. Write, preview, and export markdown documents.' },
  ],
})

// Initialize global keyboard shortcuts (Ctrl+S, Ctrl+Shift+C, etc.)
useKeyboardShortcuts()

// Announce page load to screen readers
const { announce } = useAccessibility()

// Initialize tour
const tour = useTour(tourConfig)

// Whether what the address asks of the tour has been acted on
const addressRead = useState('tour-address-read', () => false)

// Welcome modal state - shown when the tour is asked for
const showWelcome = ref(false)

// What had the keyboard when the welcome modal was asked for
let opener: HTMLElement | null = null

function openWelcome() {
  opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
    ? document.activeElement
    : null
  showWelcome.value = true
}

/**
 * Gives the keyboard back to what opened the tour or, when a link did, to the
 * Tour button. After nextTick: until then the page behind the modal is inert
 * and cannot take focus.
 */
async function returnFocus() {
  await nextTick()
  const target = opener?.isConnected ? opener : document.querySelector<HTMLElement>('[data-tour="tour-button"]')
  target?.focus()
}

// Intro slides state - shown after welcome, before tour
const showIntro = ref(false)

onMounted(() => {
  // Small delay to ensure components are ready
  setTimeout(() => {
    announce('ICJIA Markdown Editor 2.0 ready. Press Tab to navigate to the editor.')
  }, 100)
  
  // The tour opens when it is asked for: by its button, or by a link to
  // /?tour=start. /?tour=false counts as having seen it. It opens by itself on
  // a first visit only if tourConfig.autoStart says so.
  // Read once per page load: coming back here from Technical Details does not
  // open it again.
  const request = addressRead.value ? null : tourRequest(openedAddress().search)
  addressRead.value = true
  if (request === 'start') {
    openWelcome()
  } else if (request === 'dismiss') {
    tour.markAsSeen()
  } else if (tour.autoStart && !tour.hasCompletedTour.value) {
    setTimeout(openWelcome, tour.autoStartDelay)
  }
})

// Handle welcome modal - user wants to start tour
function handleWelcomeStart() {
  showWelcome.value = false
  // Show intro slides after welcome
  setTimeout(() => {
    showIntro.value = true
  }, 100)
}

// Handle intro slides - user completed intro, start actual tour
function handleIntroNext() {
  showIntro.value = false
  // Small delay to let the intro modal fade out
  setTimeout(async () => {
    // The tour hands the keyboard back, when it ends, to what has it now.
    await returnFocus()
    tour.start()
  }, 100)
}

// Handle intro slides - user wants to skip tour
function handleIntroSkip() {
  showIntro.value = false
  returnFocus()
  // Mark as seen so we don't ask again (uses explicit localStorage write for Safari)
  tour.markAsSeen()
  announce(TOUR_SKIP_MESSAGE)
}

// Handle welcome modal - user wants to skip tour
function handleWelcomeSkip() {
  showWelcome.value = false
  returnFocus()
  // Mark as seen so we don't ask again (uses explicit localStorage write for Safari)
  tour.markAsSeen()
  announce(TOUR_SKIP_MESSAGE)
}

// Handle tour start from the status bar button
// Shows welcome screen first, then starts tour
function handleStartTour() {
  openWelcome()
}

// Reset tour completion and show welcome again (for Tutorial button)
function handleResetTour() {
  tour.resetCompletion()
  openWelcome()
}

// Provide tour functions to child components
provide('startTour', handleStartTour)
provide('resetTour', handleResetTour)

// Inert background when any modal is open (prevents focus escaping into hidden content)
const { isOpen: isToolsModalOpen } = useConversionToolsModal()
const { isOpen: isDownloadModalOpen } = useDownloadModal()
const isAnyModalOpen = computed(() => isToolsModalOpen.value || isDownloadModalOpen.value || showWelcome.value || showIntro.value)
</script>

<template>
  <div class="page-container">
    <!-- Header landmark -->
    <AppHeader :inert="isAnyModalOpen || undefined" />

    <!-- Shown only when the page was opened as /?recover -->
    <RecoveryBanner :inert="isAnyModalOpen || undefined" />

    <!-- Shown when a file could not be opened -->
    <FileErrorBanner :inert="isAnyModalOpen || undefined" />

    <!-- Main content landmark -->
    <main class="main-content" role="main" :inert="isAnyModalOpen || undefined">
      <EditorLayout />
    </main>
    
    <!-- Modals -->
    <DownloadModal />
    <ConversionToolsModal />
    
    <!-- Guided Tour Welcome Modal (from the Tour button, or /?tour=start) -->
    <TourWelcome
      :is-visible="showWelcome"
      @start-tour="handleWelcomeStart"
      @skip-tour="handleWelcomeSkip"
    />
    
    <!-- Guided Tour Intro Slides (What is Markdown?) -->
    <TourIntro
      :is-visible="showIntro"
      @next="handleIntroNext"
      @skip="handleIntroSkip"
    />
    
    <!-- Guided Tour Overlay -->
    <TourOverlay
      :is-active="tour.isActive.value"
      :current-step="tour.currentStep.value"
      :progress="tour.progress.value"
      @next="tour.next()"
      @previous="tour.previous()"
      @cancel="tour.cancel()"
    />
  </div>
</template>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}
</style>
