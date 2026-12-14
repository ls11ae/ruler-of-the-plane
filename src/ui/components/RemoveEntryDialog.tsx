import { useT } from '../i18n'
import { useBooth } from '../shell/booth'
import { Button } from './Button'
import styles from './Leaderboard.module.css'
import { useNameLabel } from './leaderboardHooks'
import { Overlay } from './Overlay'
import { useRemoval } from './removal'

/**
 * "„Kluge Eule 7“ aus der Bestenliste entfernen?": removes that one entry (by value, so an entry another
 * window added meanwhile stays) after the staff confirm. No PIN: the booth is staffed, and the
 * confirmation keeps it from happening by accident (as in tsp-boards).
 */
export function RemoveEntryDialog() {
  const t = useT()
  const label = useNameLabel()
  const request = useRemoval((s) => s.request)
  const close = useRemoval((s) => s.close)
  const remove = useBooth((s) => s.remove)
  if (!request) return null
  const { board, entry, place, format } = request
  const done = () => {
    close()
    const back = request.row?.isConnected ? request.row : request.list?.isConnected ? request.list : null
    back?.focus({ preventScroll: true })
  }
  return (
    <Overlay
      role="alertdialog"
      className={styles.removeCard}
      title={t.leaderboard.removeAsk(label(entry))}
      onClose={done}
      actions={
        <>
          <Button
            variant="accent"
            onClick={() => {
              remove(board, entry)
              done()
            }}
          >
            {t.leaderboard.remove}
          </Button>
          <Button data-autofocus onClick={done}>
            {t.leaderboard.cancel}
          </Button>
        </>
      }
    >
      <p className={styles.removeRow}>
        {place}. {label(entry)} · {format(entry.score)}
      </p>
    </Overlay>
  )
}
