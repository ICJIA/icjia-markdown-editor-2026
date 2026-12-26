/**
 * @fileoverview Tour Module Entry Point
 * @description Re-exports all tour module components and utilities.
 * 
 * @module modules/tour
 * 
 * @example
 * ```typescript
 * import { useTour, type TourConfig, type TourStep } from '~/modules/tour'
 * ```
 */

// Types
export type {
  TourPosition,
  TourAlign,
  TourStep,
  TourConfig,
  TourProgress,
  UseTourReturn
} from './types'

// What the page's address asks of the tour
export { tourRequest, type TourRequest } from './tour-request'

// Composables
export { useTour } from './composables/useTour'

// Note: Components should be imported directly from their files
// due to Vue SFC compilation requirements:
// import TourOverlay from '~/modules/tour/components/TourOverlay.vue'
// import TourTrigger from '~/modules/tour/components/TourTrigger.vue'
