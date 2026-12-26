import { describe, it, expect } from 'vitest'
import { tourRequest } from '~/modules/tour/tour-request'

describe('tourRequest', () => {
  it('opens the tour for ?tour=start, beside other parameters too', () => {
    expect(tourRequest('?tour=start')).toBe('start')
    expect(tourRequest('?utm_source=mail&tour=START')).toBe('start')
  })

  it('dismisses the tour for ?tour=false', () => {
    expect(tourRequest('?tour=false')).toBe('dismiss')
  })

  it('asks for nothing otherwise', () => {
    for (const search of ['', '?recover', '?tour', '?tour=', '?tour=1', '?tour=starting', '?detour=start']) {
      expect(tourRequest(search)).toBeNull()
    }
  })
})
