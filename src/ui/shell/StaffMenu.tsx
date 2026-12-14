import { useState } from 'react'
import { TIERS } from '../../core/tiers'
import { Button } from '../components/Button'
import { Overlay } from '../components/Overlay'
import { GAME_IDS, isImplemented } from '../games/registry'
import { useT } from '../i18n'
import { useBooth } from './booth'
import { KeyTest } from './KeyTest'
import { navigate } from './router'
import { parseTableLabel, useSettings } from './settings'
import styles from './StaffMenu.module.css'
import { useUi } from './ui'

/** The staff PIN from the build (`VITE_STAFF_PIN`); empty means no PIN. Public in the bundle by design. */
const staffPin = () => import.meta.env.VITE_STAFF_PIN?.trim() ?? ''

function PinForm({ onUnlock }: { onUnlock: () => void }) {
  const t = useT()
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  return (
    <form
      className={styles.pin}
      onSubmit={(e) => {
        e.preventDefault()
        if (pin === staffPin()) onUnlock()
        else {
          setWrong(true)
          setPin('')
        }
      }}
    >
      <label>
        {t.staff.pin}{' '}
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          data-autofocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value)
            setWrong(false)
          }}
        />
      </label>
      <Button type="submit">{t.staff.unlock}</Button>
      {wrong && (
        <span className={styles.error} role="alert">
          {t.staff.wrongPin}
        </span>
      )}
    </form>
  )
}

/** The table label ("Tisch 1"): taken while typing when valid; empty clears it. */
function TableField() {
  const t = useT()
  const table = useSettings((s) => s.table)
  const setTable = useSettings((s) => s.setTable)
  const [draft, setDraft] = useState(table)
  const valid = parseTableLabel(draft) !== null
  return (
    <div className={styles.field}>
      <label>
        {t.staff.table}{' '}
        <input
          type="text"
          maxLength={12}
          autoComplete="off"
          value={draft}
          aria-invalid={!valid}
          aria-describedby="staff-table-hint"
          onChange={(e) => {
            setDraft(e.target.value)
            const label = parseTableLabel(e.target.value)
            if (label !== null) setTable(label)
          }}
        />
      </label>
      <span id="staff-table-hint" className={valid ? styles.muted : styles.error}>
        {valid ? t.staff.tableHint : t.staff.tableInvalid}
      </span>
    </div>
  )
}

/** The second screen: this app with `?scoreboard` in a window of its own (the same profile, so the same lists). */
function openScoreboardWindow(): void {
  const { origin, pathname } = window.location
  window.open(`${origin}${pathname}?scoreboard`, 'rotp-scoreboard', 'popup,width=1280,height=800')
}

function ConfirmButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const t = useT()
  const [step, setStep] = useState<'idle' | 'confirm' | 'done'>('idle')
  return (
    <Button
      small
      variant={step === 'confirm' ? 'accent' : 'solid'}
      onClick={() => {
        if (step === 'confirm') {
          onConfirm()
          setStep('done')
        } else setStep('confirm')
      }}
    >
      {step === 'idle'
        ? label
        : step === 'confirm'
          ? `${label}: ${t.staff.confirm}`
          : `${label}: ${t.staff.done}`}
    </Button>
  )
}

/**
 * Hidden staff menu (long press on the compass, or Ctrl+Shift+S): games on/off, the tier suggested at
 * the start of each game, kiosk mode, clearing the booth data, the key test.
 */
export function StaffMenu() {
  const t = useT()
  const close = useUi((s) => s.closeStaff)
  const showAttract = useUi((s) => s.showAttract)
  const settings = useSettings()
  const resetBoards = useBooth((s) => s.resetBoards)
  const resetVersus = useBooth((s) => s.resetVersus)
  // Unlocking lasts while the menu is open: closing it (also by the kiosk idle reset) unmounts the
  // menu, so the next visitor who finds it needs the PIN again.
  const [unlocked, setUnlocked] = useState(() => staffPin() === '')
  const [view, setView] = useState<'menu' | 'keys'>('menu')

  if (!unlocked) {
    return (
      <Overlay title={t.staff.title} onClose={close}>
        <PinForm onUnlock={() => setUnlocked(true)} />
      </Overlay>
    )
  }

  if (view === 'keys') {
    return (
      <Overlay
        title={t.keyTest.title}
        onClose={close}
        actions={
          <Button data-autofocus onClick={() => setView('menu')}>
            {t.staff.title}
          </Button>
        }
      >
        <KeyTest />
      </Overlay>
    )
  }

  return (
    <Overlay
      title={t.staff.title}
      onClose={close}
      className={styles.menu}
      actions={
        <Button data-autofocus onClick={close}>
          {t.staff.close}
        </Button>
      }
    >
      {staffPin() === '' && <p className={styles.muted}>{t.staff.noPin}</p>}
      <div className={styles.sections}>
        <section className={styles.section}>
          <h3>{t.staff.games}</h3>
          {GAME_IDS.map((id) => {
            const built = isImplemented(id)
            const on = !settings.disabledGames.includes(id)
            return (
              <div key={id} className={styles.row}>
                <span>
                  {t.places[id].name}
                  {!built && <span className={styles.muted}> ({t.staff.notBuilt})</span>}
                </span>
                <Button
                  small
                  selected={on}
                  aria-pressed={on}
                  onClick={() => settings.setGameEnabled(id, !on)}
                >
                  {on ? t.staff.on : t.staff.off}
                </Button>
              </div>
            )
          })}
        </section>
        <section className={styles.section}>
          <h3>{t.staff.kiosk}</h3>
          <div className={styles.row}>
            <span className={styles.muted}>{t.staff.kioskHint}</span>
            <Button
              small
              selected={settings.kiosk}
              aria-pressed={settings.kiosk}
              onClick={() => settings.setKiosk(!settings.kiosk)}
            >
              {settings.kiosk ? t.staff.on : t.staff.off}
            </Button>
          </div>
          <TableField />
          <div className={styles.row}>
            <span className={styles.muted}>{t.staff.scoreboardHint}</span>
            <Button small onClick={openScoreboardWindow}>
              {t.staff.scoreboard}
            </Button>
          </div>
        </section>
        <section className={styles.section}>
          <h3>{t.staff.data}</h3>
          <div className={styles.group}>
            <ConfirmButton label={t.staff.resetLeaderboards} onConfirm={resetBoards} />
            <ConfirmButton label={t.staff.resetVersus} onConfirm={resetVersus} />
          </div>
          <h3>{t.staff.keyTest}</h3>
          <div className={styles.group}>
            <Button small onClick={() => setView('keys')}>
              {t.staff.keyTest}
            </Button>
            <Button
              small
              onClick={() => {
                close()
                navigate({ name: 'start' })
                showAttract()
              }}
            >
              {t.staff.attractNow}
            </Button>
          </div>
        </section>
        <section className={`${styles.section} ${styles.wide}`}>
          <h3>{t.staff.difficulty}</h3>
          <p className={styles.muted}>{t.staff.difficultyHint}</p>
          <div className={styles.tierRows}>
            {GAME_IDS.filter(isImplemented).map((id) => (
              <div
                key={id}
                className={styles.tierRow}
                role="group"
                aria-label={`${t.staff.difficulty}: ${t.places[id].name}`}
              >
                <span>{t.places[id].name}</span>
                <div className={styles.group}>
                  {TIERS.map((tier) => {
                    const on = settings.tierDefaults[id] === tier
                    return (
                      <Button
                        key={tier}
                        small
                        selected={on}
                        aria-pressed={on}
                        onClick={() => settings.setTierDefault(id, on ? null : tier)}
                      >
                        {t.tiers.names[tier]}
                      </Button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className={styles.footer}>{t.staff.build(`${__APP_VERSION__} (${__BUILD_TIME__})`)}</p>
    </Overlay>
  )
}
