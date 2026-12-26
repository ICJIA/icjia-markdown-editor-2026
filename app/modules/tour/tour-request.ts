/**
 * @fileoverview What the page's address asks of the tour
 *
 * @module modules/tour/tour-request
 */

/** `start`: open the tour. `dismiss`: treat it as already seen. */
export type TourRequest = 'start' | 'dismiss' | null

/**
 * Reads `?tour=start` and `?tour=false` from an address's query string.
 * Any other value asks for nothing.
 *
 * @param search - The query string, as in `window.location.search`
 */
export function tourRequest(search: string): TourRequest {
  const value = new URLSearchParams(search).get('tour')?.toLowerCase()
  if (value === 'start') return 'start'
  if (value === 'false') return 'dismiss'
  return null
}
