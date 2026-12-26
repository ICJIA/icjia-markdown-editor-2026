/**
 * @fileoverview The address this page was opened at
 */

/**
 * The address as the browser recorded it when the page was opened.
 *
 * Read from the navigation entry rather than `location.search`. While Nuxt
 * hydrates a prerendered page it takes the query off the address and puts it
 * back afterwards; `onMounted` runs inside that window, so `location.search` is
 * empty exactly when it is read. The navigation entry is fixed for the life of
 * the page: it does not change when a link inside the app is followed.
 */
export function openedAddress(): URL {
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return new URL(entry?.name || window.location.href)
}
