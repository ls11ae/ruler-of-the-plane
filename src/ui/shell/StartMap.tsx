import { useState, type CSSProperties } from 'react'
import { cartography } from '../art/cartography'
import { Button, LinkButton } from '../components/Button'
import { useTableLabel } from '../components/leaderboardHooks'
import { GAME_IDS } from '../games/registry'
import { useT } from '../i18n'
import { usePointerGesture } from '../input/hooks'
import { LegalDialog } from './LegalDialog'
import { MapArt } from './MapArt'
import { OLD_VERSION_URL, tspBoardsUrl, useGameStates } from './places'
import { MAP_LAYOUTS, type MapLayout, type PlaceId } from './mapLayout'
import { hrefFor } from './router'
import { useSettings } from './settings'
import styles from './StartMap.module.css'
import { useUi } from './ui'
import { endVisit } from './visit'
import { useFullscreen } from './useFullscreen'
import { useLayout } from './useLayout'

/** Hold the compass this long to open the staff menu. */
const STAFF_LONG_PRESS_MS = 3000

function at(layout: MapLayout, [x, y]: readonly [number, number]): CSSProperties {
  return { left: `${(x / layout.width) * 100}%`, top: `${(y / layout.height) * 100}%` }
}

function Compass({ layout }: { layout: MapLayout }) {
  const openStaff = useUi((s) => s.openStaff)
  const [spin, setSpin] = useState(0)
  const gesture = usePointerGesture(
    { onTap: () => setSpin((n) => n + 1), onLongPress: openStaff },
    { dragThreshold: 20, longPressMs: STAFF_LONG_PRESS_MS },
  )
  const size = `${(layout.compass.size / layout.width) * 100}%`
  return (
    <button
      key={spin}
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      className={`${styles.anchored} ${styles.compass} ${spin ? styles.spin : ''}`}
      style={{ ...at(layout, layout.compass.at), width: size, aspectRatio: '1' }}
      onContextMenu={(e) => e.preventDefault()}
      {...gesture}
    >
      <img src={cartography.compass} alt="" draggable={false} />
    </button>
  )
}

/** Four corners: full screen (or, when active, the window again). */
function FullscreenIcon({ active }: { active: boolean }) {
  const corner = active ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'
  return (
    <svg className={styles.fullscreenIcon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={corner} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
    </svg>
  )
}

/** The start screen: a parchment map of the kingdom with one labelled place per game. */
export function StartMap() {
  const t = useT()
  const layoutName = useLayout()
  const layout = MAP_LAYOUTS[layoutName]
  const states = useGameStates()
  const fullscreen = useFullscreen()
  const language = useSettings((s) => s.language)
  const setLanguage = useSettings((s) => s.setLanguage)
  const kiosk = useSettings((s) => s.kiosk)
  const table = useTableLabel()
  const attract = useUi((s) => s.attract)
  const [legal, setLegal] = useState(false)
  const [attractSeen, setAttractSeen] = useState(attract)
  const tspUrl = tspBoardsUrl()

  // The kiosk timeout brings back the attract screen over the map; the next visitor starts without the dialog.
  if (attract !== attractSeen) {
    setAttractSeen(attract)
    if (attract) setLegal(false)
  }

  const hidden = new Set<PlaceId>(tspUrl ? [] : ['tsp'])

  const place = (id: PlaceId) => {
    const texts = t.places[id]
    const style = at(layout, layout.labels[id])
    if (id === 'old-version' && kiosk) {
      // Leaving the app would strand the next visitor (a kiosk browser has no back button and the
      // timeout no longer runs), so the booth shows the address instead of a link.
      return (
        <div key={id} className={`${styles.anchored} ${styles.place} ${styles.external}`} style={style}>
          <span className={styles.name}>{texts.name}</span>
          <span className={styles.tagline}>{t.start.oldVersionAddress}</span>
        </div>
      )
    }
    if (id === 'old-version' || id === 'tsp') {
      if (hidden.has(id)) return null
      // Rundreise: in kiosk mode inside the app (a frame below "‹ Karte"), otherwise in a new tab, so
      // the map stays open.
      const link =
        id === 'old-version'
          ? { href: OLD_VERSION_URL, rel: 'noopener' }
          : kiosk
            ? { href: hrefFor({ name: 'tsp' }) }
            : { href: tspUrl, target: '_blank', rel: 'noopener' }
      return (
        <a
          key={id}
          className={`${styles.anchored} ${styles.place} ${styles.external}`}
          style={style}
          {...link}
        >
          <span className={styles.name}>{texts.name}</span>
          <span className={styles.tagline}>{texts.tagline}</span>
        </a>
      )
    }
    const state = states[id]
    if (state !== 'open') {
      return (
        <div key={id} className={`${styles.anchored} ${styles.place} ${styles.unavailable}`} style={style}>
          <span className={styles.name}>{texts.name}</span>
          <span className={styles.tagline}>{state === 'soon' ? t.start.comingSoon : t.start.closed}</span>
        </div>
      )
    }
    return (
      <a
        key={id}
        className={`${styles.anchored} ${styles.place}`}
        style={style}
        href={hrefFor({ name: 'game', game: id })}
      >
        <span className={styles.name}>{texts.name}</span>
        <span className={styles.tagline}>{texts.tagline}</span>
      </a>
    )
  }

  const credits = (
    <LinkButton className={styles.credits} href={hrefFor({ name: 'credits' })}>
      {t.credits.open}
    </LinkButton>
  )
  // Today's leaderboards: a card on the map, or (portrait) a button among the controls.
  const scoresHref = hrefFor({ name: 'scores' })
  const portrait = layoutName === 'portrait'

  return (
    <main className={styles.screen}>
      <div className={styles.stage} data-layout={layoutName}>
        <MapArt layout={layout} hidden={hidden} />
        <Compass layout={layout} />
        <h1 className={`${styles.anchored} ${styles.title}`} style={at(layout, layout.title)}>
          {t.start.title}
        </h1>
        <p className={`${styles.anchored} ${styles.subtitle}`} style={at(layout, layout.subtitle)}>
          {t.start.subtitle}
          {table && (
            <>
              {' '}
              <span className={styles.table} data-testid="table-label">
                {table}
              </span>
            </>
          )}
        </p>
        <div className={`${styles.anchored} ${styles.controls}`} style={at(layout, layout.controls)}>
          {kiosk && <Button onClick={() => endVisit({ attract: false })}>{t.visit.next}</Button>}
          <Button
            className={styles.languages}
            aria-label={`DE·EN – ${t.language.switch}`}
            onClick={() => setLanguage(language === 'de' ? 'en' : 'de')}
          >
            <span aria-current={language === 'de'}>DE</span>·<span aria-current={language === 'en'}>EN</span>
          </Button>
          {/* The booth's browser runs in kiosk mode: full screen already. */}
          {fullscreen.supported && !kiosk && (
            <Button
              onClick={fullscreen.toggle}
              aria-label={
                portrait ? (fullscreen.active ? t.start.exitFullscreen : t.start.fullscreen) : undefined
              }
            >
              {portrait ? (
                <FullscreenIcon active={fullscreen.active} />
              ) : fullscreen.active ? (
                t.start.exitFullscreen
              ) : (
                t.start.fullscreen
              )}
            </Button>
          )}
          {layout.creditsWithControls && credits}
          {!layout.scores && <LinkButton href={scoresHref}>{t.overview.place.name}</LinkButton>}
        </div>
        {layout.scores && (
          <a
            className={`${styles.anchored} ${styles.place} ${styles.external}`}
            style={at(layout, layout.scores)}
            href={scoresHref}
          >
            <span className={styles.name}>{t.overview.place.name}</span>
            <span className={styles.tagline}>{t.overview.place.tagline}</span>
          </a>
        )}
        {[...GAME_IDS, 'old-version' as const, 'tsp' as const].map(place)}
        <div className={`${styles.anchored} ${styles.footer}`} style={at(layout, layout.logo)}>
          <span className={styles.logo}>{t.start.logo}</span>
          {!layout.creditsWithControls && credits}
          <button type="button" className={styles.legal} onClick={() => setLegal(true)}>
            {t.legal.open}
          </button>
        </div>
      </div>
      {legal && <LegalDialog onClose={() => setLegal(false)} />}
    </main>
  )
}
