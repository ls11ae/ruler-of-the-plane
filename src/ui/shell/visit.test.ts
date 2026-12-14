// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { useBooth } from './booth'
import { useSettings } from './settings'
import { useTierMemory } from './tiers'
import { useUi } from './ui'
import { endVisit } from './visit'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = '#/play/voronoi'
  useSettings.setState({ language: 'en', kiosk: true })
  useUi.setState({ attract: false, staffOpen: true })
  useBooth.setState({ boards: {}, me: { name: 'owl', number: 7 } })
  useTierMemory.setState({ last: { voronoi: 'hard' } })
})

describe('the end of a visit', () => {
  it('"Nächste Person": the start map in German, the per-visitor reset and a new name, no attract screen', () => {
    const visitor = useUi.getState().visitor
    endVisit({ attract: false })
    expect(window.location.hash).toBe('#/')
    expect(useSettings.getState().language).toBe('de')
    expect(useUi.getState()).toMatchObject({ attract: false, staffOpen: false, visitor: visitor + 1 })
    expect(useTierMemory.getState().last).toEqual({})
    expect(useBooth.getState().me).not.toEqual({ name: 'owl', number: 7 })
  })

  it('the kiosk timeout: the same, behind the attract screen', () => {
    const visitor = useUi.getState().visitor
    endVisit({ attract: true })
    expect(useUi.getState()).toMatchObject({ attract: true, visitor: visitor + 1 })
  })
})
