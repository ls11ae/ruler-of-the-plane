import { navigate } from './router'
import { useSettings } from './settings'
import { useUi } from './ui'

/**
 * Ends a visit at the booth: back to the start map in German and the per-visitor reset (tiers, game
 * progress, a new name). After the kiosk timeout the attract screen follows; "Nächste Person" goes
 * straight to the map.
 */
export function endVisit({ attract }: { attract: boolean }): void {
  navigate({ name: 'start' })
  useSettings.getState().setLanguage('de')
  useUi.getState().closeStaff()
  if (attract) useUi.getState().showAttract()
  else useUi.getState().nextVisitor()
}
