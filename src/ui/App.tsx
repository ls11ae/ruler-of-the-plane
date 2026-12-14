import { useEffect } from 'react'
import { InkDefs } from './components/InkDefs'
import { RemoveEntryDialog } from './components/RemoveEntryDialog'
import { AttractScreen } from './shell/AttractScreen'
import { useBooth } from './shell/booth'
import { Credits } from './shell/Credits'
import { DemoPage } from './shell/DemoPage'
import { OverviewPage, Scoreboard } from './shell/Overview'
import { GameRoute } from './shell/GameRoute'
import { KIOSK_IDLE_MS, useIdle } from './shell/idle'
import { navigate, useRoute } from './shell/router'
import { useSettings } from './shell/settings'
import { StaffMenu } from './shell/StaffMenu'
import { StartMap } from './shell/StartMap'
// Loaded with the shell (not only with a game), so the kiosk start and timeout always forget the tiers.
import './shell/tiers'
import { TspFrame } from './shell/TspFrame'
import { useUi } from './shell/ui'
import { endVisit } from './shell/visit'
import { canReloadNow, useUpdate } from './shell/update'
import './styles/global.css'

/** Ctrl+Shift+S opens the staff menu (the other way in is a 3 s press on the compass). */
function useStaffShortcut() {
  const openStaff = useUi((s) => s.openStaff)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyS' && e.ctrlKey && e.shiftKey && !e.altKey) {
        e.preventDefault()
        openStaff()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openStaff])
}

/** Kiosk mode: after 90 s without input, back to the map in German, behind the attract screen. */
function useKiosk(enabled: boolean) {
  const kiosk = useSettings((s) => s.kiosk) && enabled
  const attract = useUi((s) => s.attract)
  useIdle(KIOSK_IDLE_MS, () => endVisit({ attract: true }), kiosk && !attract)
}

/** A new version waits: switch to it as soon as a reload loses nothing (start map, attract screen). */
function useUpdateWhenIdle(safe: boolean) {
  const install = useUpdate((s) => s.install)
  useEffect(() => {
    if (!install || !safe) return
    useUpdate.setState({ install: null })
    install()
  }, [install, safe])
}

/** The player's name: drawn at the start if the device has none (kiosk mode draws one per visitor). */
function usePlayerName(enabled: boolean) {
  useEffect(() => {
    if (enabled) useBooth.getState().ensureName()
  }, [enabled])
}

export function App() {
  const route = useRoute()
  const language = useSettings((s) => s.language)
  const staffOpen = useUi((s) => s.staffOpen)
  const attract = useUi((s) => s.attract)
  // `?scoreboard`: a second screen with the day's leaderboards only (no timeout, no names of its own).
  const scoreboard = useUi((s) => s.scoreboard)
  useStaffShortcut()
  useKiosk(!scoreboard)
  usePlayerName(!scoreboard)
  useUpdateWhenIdle(canReloadNow({ onStartMap: route.name === 'start' || scoreboard, attract, staffOpen }))

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  useEffect(() => {
    if (route.name === 'unknown') navigate({ name: 'start' })
  }, [route.name])

  if (scoreboard) {
    return (
      <>
        <InkDefs />
        <Scoreboard />
        <RemoveEntryDialog />
      </>
    )
  }

  return (
    <>
      <InkDefs />
      {route.name === 'game' ? (
        <GameRoute game={route.game} />
      ) : route.name === 'tsp' ? (
        <TspFrame />
      ) : route.name === 'credits' ? (
        <Credits />
      ) : route.name === 'scores' ? (
        <OverviewPage />
      ) : route.name === 'demo' ? (
        <DemoPage />
      ) : (
        <StartMap />
      )}
      <RemoveEntryDialog />
      {attract && <AttractScreen />}
      {staffOpen && <StaffMenu />}
    </>
  )
}
