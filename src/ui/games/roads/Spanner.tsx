import { roadLength, type Road } from '../../../core/games/roads/mst'
import { routeOf, withinFactor, type PairDetour, type Routes } from '../../../core/games/roads/spanner'
import type { Vec2 } from '../../../core/geometry/types'
import type { RoadsSpannerLevel } from '../../../core/levels/schema'
import { Button } from '../../components/Button'
import { useBoard } from '../../components/boardContext'
import { detourText } from './detour'
import type { RoadsTexts } from './i18n.de'
import styles from './Roads.module.css'

/** A small label on the map, upright on a turned board; a detour that is too long is bold with a cross. */
function Label({ at, text, bad }: { at: Vec2; text: string; bad: boolean }) {
  const board = useBoard()
  const px = board.pxToBoard(1)
  const [x, y] = at
  const size = 15 * px
  const cross = bad ? 16 * px : 0
  const width = text.length * size * 0.5 + 12 * px + cross
  const left = x - width / 2
  return (
    <g transform={board.upright(x, y)} pointerEvents="none" data-detour={bad ? 'bad' : 'ok'}>
      <rect
        x={left}
        y={y - 12 * px}
        width={width}
        height={24 * px}
        rx={7 * px}
        fill="var(--paper)"
        fillOpacity={0.92}
        stroke={bad ? 'var(--warn)' : 'var(--ink-faint)'}
        strokeWidth={(bad ? 2.5 : 1.5) * px}
      />
      {bad && (
        <path
          d={`M${left + 6 * px},${y - 5 * px}l${10 * px},${10 * px}m0,${-10 * px}l${-10 * px},${10 * px}`}
          stroke="var(--ink)"
          strokeWidth={2.4 * px}
          strokeLinecap="round"
        />
      )}
      <text
        x={left + cross + (width - cross) / 2}
        y={y + 5 * px}
        textAnchor="middle"
        fontSize={size}
        fontWeight={bad ? 'bold' : undefined}
        fontFamily="var(--font-text)"
        fill="var(--ink)"
      >
        {text}
      </text>
    </g>
  )
}

/**
 * The straight line between two places: dotted ink while the detour is allowed, dashed in the warning
 * colour and thicker while it is too long (so not by colour alone), with its label at `labelAt` along it.
 */
function PairLine({
  a,
  b,
  text,
  bad,
  labelAt,
}: {
  a: Vec2
  b: Vec2
  text: string
  bad: boolean
  labelAt: number
}) {
  const board = useBoard()
  const px = board.pxToBoard(1)
  const at: Vec2 = [a[0] + (b[0] - a[0]) * labelAt, a[1] + (b[1] - a[1]) * labelAt]
  return (
    <g pointerEvents="none">
      <line
        x1={a[0]}
        y1={a[1]}
        x2={b[0]}
        y2={b[1]}
        stroke={bad ? 'var(--warn)' : 'var(--ink)'}
        strokeOpacity={bad ? 0.95 : 0.6}
        strokeWidth={(bad ? 3 : 2) * px}
        strokeDasharray={bad ? `${9 * px} ${6 * px}` : `${2 * px} ${5 * px}`}
        strokeLinecap="round"
      />
      <Label at={at} text={text} bad={bad} />
    </g>
  )
}

/** A route along the roads, as a broad wash under its roads. */
function RouteWash({ points, route }: { points: readonly Vec2[]; route: readonly number[] }) {
  const board = useBoard()
  return (
    <polyline
      points={route.map((i) => points[i]!.join(',')).join(' ')}
      fill="none"
      stroke="var(--warn)"
      strokeOpacity={0.28}
      strokeWidth={board.pxToBoard(16)}
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents="none"
    />
  )
}

/** A dashed ring around a place being looked at. */
function Ring({ at }: { at: Vec2 }) {
  const board = useBoard()
  const px = board.pxToBoard(1)
  return (
    <circle
      cx={at[0]}
      cy={at[1]}
      r={34 * px}
      fill="none"
      stroke="var(--ink)"
      strokeWidth={2.5 * px}
      strokeDasharray={`${6 * px} ${4 * px}`}
      pointerEvents="none"
    />
  )
}

/**
 * The detours on the map. While a place is looked at (`inspect`: the mouse on it, or held on a touch
 * screen), its straight lines to every other place with their detours, each marked allowed or too long.
 * Otherwise the pair to fix (`worst`): its route along the roads, its straight line and its detour, or
 * "keine Verbindung".
 */
export function DetourMarks({
  points,
  routes,
  limit,
  worst,
  inspect,
  t,
}: {
  points: readonly Vec2[]
  routes: Routes
  limit: number
  worst: PairDetour | null
  inspect: number | null
  t: RoadsTexts
}) {
  const { n, length } = routes
  if (inspect !== null) {
    const p = points[inspect]!
    return (
      <g data-testid="detours-of-place" data-place={inspect}>
        <Ring at={p} />
        {points.map((q, i) => {
          if (i === inspect) return null
          const factor = length[inspect * n + i]! / roadLength(points, [inspect, i])
          return (
            <PairLine
              key={i}
              a={p}
              b={q}
              text={detourText(factor, t)}
              bad={!withinFactor(factor, limit)}
              labelAt={0.7}
            />
          )
        })}
      </g>
    )
  }
  if (!worst) return null
  const a = points[worst.a]!
  const b = points[worst.b]!
  const route = routeOf(routes, worst.a, worst.b)
  return (
    <g data-testid="worst-pair" data-pair={`${worst.a}-${worst.b}`}>
      {route && <RouteWash points={points} route={route} />}
      <PairLine a={a} b={b} text={detourText(worst.factor, t)} bad labelAt={0.5} />
    </g>
  )
}

/** Theory beside the map (filled in with the greedy steps and the chart of all detours). */
export function SpannerTheory({
  t,
  onClose,
}: {
  level: RoadsSpannerLevel
  roads: readonly Road[]
  t: RoadsTexts
  onClose: () => void
}) {
  return (
    <aside className={styles.theory} aria-label={t.theory.title}>
      <div className={styles.theoryHead}>
        <h2>{t.theory.title}</h2>
        <Button small onClick={onClose} aria-label={t.theory.close}>
          ×
        </Button>
      </div>
      <p>{t.spanner.theory.name}</p>
      <p>{t.spanner.theory.greedy}</p>
      <p>{t.spanner.theory.bound}</p>
      <p>{t.spanner.theory.hard}</p>
      <p>{t.spanner.theory.chair}</p>
    </aside>
  )
}
