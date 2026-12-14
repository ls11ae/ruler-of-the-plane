import { useMemo, useState } from 'react'
import type { RoadsMap } from '../../../core/games/roads/levels'
import { networkLength, roadKey, roadLength, type Road } from '../../../core/games/roads/mst'
import {
  allRoutes,
  pairDetours,
  routeOf,
  withinFactor,
  type GreedyStep,
  type PairDetour,
  type Routes,
} from '../../../core/games/roads/spanner'
import type { Vec2 } from '../../../core/geometry/types'
import type { RoadsSpannerLevel } from '../../../core/levels/schema'
import { Button } from '../../components/Button'
import { useBoard } from '../../components/boardContext'
import { useAnimationFrame } from '../../input/hooks'
import { CASTLE, VILLAGES } from './art'
import { detourText } from './detour'
import type { RoadsTexts } from './i18n.de'
import styles from './Roads.module.css'
import { useMedia } from './useMedia'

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

/** The greedy computer's decision being looked at in the theory: the route between the road's ends so far. */
export function GreedyMarks({
  points,
  step,
  t,
}: {
  points: readonly Vec2[]
  step: GreedyStep
  t: RoadsTexts
}) {
  const [a, b] = step.road
  const mid: Vec2 = [(points[a]![0] + points[b]![0]) / 2, (points[a]![1] + points[b]![1]) / 2]
  return (
    <g data-testid="greedy-step" data-taken={step.taken}>
      {step.route && <RouteWash points={points} route={step.route} />}
      <Label at={mid} text={detourText(step.factor, t)} bad={step.taken} />
    </g>
  )
}

/** The animation's pace: a built road is looked at longer than one that is not needed. */
const TAKEN_MS = 600
const SKIPPED_MS = { min: 110, max: 420, total: 5000 }
/** How long the greedy network stays before the best one appears (ms). */
const HOLD_MS = 1800

function timeline(steps: readonly GreedyStep[]) {
  const skipped = steps.filter((s) => !s.taken).length
  const skip = Math.max(SKIPPED_MS.min, Math.min(SKIPPED_MS.max, SKIPPED_MS.total / Math.max(1, skipped)))
  const starts: number[] = []
  let at = 0
  for (const step of steps) {
    starts.push(at)
    at += step.taken ? TAKEN_MS : skip
  }
  return { starts, end: at }
}

function viewOf(map: RoadsMap) {
  const { minX, minY, maxX, maxY } = map.bounds
  const pad = 0.5
  const w = maxX - minX + 2 * pad
  return { viewBox: `${minX - pad} ${minY - pad} ${w} ${maxY - minY + 2 * pad}`, w }
}

/** Places and roads without a board. */
function Sketch({
  map,
  roads,
  unit,
  faint = [],
  current = null,
  route = null,
}: {
  map: RoadsMap
  roads: readonly Road[]
  unit: number
  /** Roads drawn faintly (not in the best network). */
  faint?: readonly Road[]
  /** The road being decided: built (person colour, solid) or not needed (warning colour, thin). */
  current?: { road: Road; taken: boolean } | null
  /** The route between its ends so far. */
  route?: readonly number[] | null
}) {
  const { points } = map
  const line = (r: Road, key: string, stroke: string, width: number, dash: string, opacity = 1) => (
    <line
      key={key}
      x1={points[r[0]]![0]}
      y1={points[r[0]]![1]}
      x2={points[r[1]]![0]}
      y2={points[r[1]]![1]}
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={unit * width}
      strokeDasharray={dash}
      strokeLinecap="round"
    />
  )
  const dashed = `${unit * 8} ${unit * 5}`
  return (
    <>
      {route && (
        <polyline
          points={route.map((i) => points[i]!.join(',')).join(' ')}
          fill="none"
          stroke="var(--warn)"
          strokeOpacity={0.3}
          strokeWidth={unit * 16}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {faint.map((r) => line(r, `f${roadKey(r)}`, 'var(--warn)', 3, dashed, 0.35))}
      {roads.map((r) => line(r, roadKey(r), 'var(--ink)', 3, dashed))}
      {current &&
        (current.taken
          ? line(current.road, 'current', 'var(--person)', 5, '')
          : line(current.road, 'current', 'var(--warn)', 2.5, `${unit * 3} ${unit * 6}`))}
      {points.map(([x, y], i) => {
        const size = unit * 42
        return (
          <image
            key={i}
            href={i >= map.villages ? CASTLE : VILLAGES[i % VILLAGES.length]}
            x={x - size / 2}
            y={y - size / 2}
            width={size}
            height={size}
          />
        )
      })}
    </>
  )
}

/**
 * "Was steckt dahinter?" for "Umwege": the greedy computer looks at the roads by length, shortest first,
 * shows the route between the road's ends so far and its detour, and builds the road only if that detour
 * is too large; then the greedy network fades where the shortest network differs from it.
 */
export function SpannerAnimation({
  map,
  steps,
  best,
  t,
}: {
  map: RoadsMap
  steps: readonly GreedyStep[]
  best: readonly Road[]
  t: RoadsTexts
}) {
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const { starts, end } = useMemo(() => timeline(steps), [steps])
  const [begin, setBegin] = useState(() => performance.now())
  const [elapsed, setElapsed] = useState(0)
  const last = end + HOLD_MS
  const shown = still ? last : elapsed
  useAnimationFrame((now) => setElapsed(Math.min(last, Math.max(0, now - begin))), !still && elapsed < last)
  const greedy = steps.filter((s) => s.taken).map((s) => s.road)
  const { points } = map
  const { viewBox, w } = viewOf(map)
  const unit = w / 360
  let sketch
  let caption: string
  if (shown >= last) {
    const keys = new Set(best.map(roadKey))
    sketch = <Sketch map={map} roads={best} unit={unit} faint={greedy.filter((r) => !keys.has(roadKey(r)))} />
    caption = t.spanner.bestDone(t.km(networkLength(points, greedy)), t.km(networkLength(points, best)))
  } else if (shown >= end) {
    sketch = <Sketch map={map} roads={greedy} unit={unit} />
    caption = t.spanner.greedyDone(t.km(networkLength(points, greedy)))
  } else {
    let k = 0
    while (k + 1 < starts.length && starts[k + 1]! <= shown) k++
    const step = steps[k]!
    const built = steps.slice(0, k).filter((s) => s.taken)
    sketch = (
      <Sketch map={map} roads={built.map((s) => s.road)} unit={unit} current={step} route={step.route} />
    )
    caption = step.route
      ? t.spanner.step(t.km(step.length), detourText(step.factor, t), step.taken)
      : t.spanner.stepNone(t.km(step.length))
  }
  return (
    <div>
      <svg viewBox={viewBox} className={styles.animationSvg} role="img" aria-label={t.spanner.animation}>
        {sketch}
      </svg>
      <p className={styles.animationCaption} data-testid="spanner-animation-caption">
        {caption}
      </p>
      <Button
        small
        onClick={() => {
          setBegin(performance.now())
          setElapsed(0)
        }}
      >
        {t.replay}
      </Button>
    </div>
  )
}

const CHART_W = 160
const CHART_H = 80

/**
 * The detours of all pairs in a network, largest first, as bars over a dashed line at the allowed detour:
 * a bar above the line is a detour that is too large. Pairs without a route reach the top, hatched.
 */
function DetourChart({
  points,
  roads,
  limit,
  top,
  name,
  kind,
  t,
}: {
  points: readonly Vec2[]
  roads: readonly Road[]
  limit: number
  /** The detour at the top of the chart (the same in all charts). */
  top: number
  name: string
  kind: string
  t: RoadsTexts
}) {
  const factors = pairDetours(points, allRoutes(points, roads))
    .map((p) => p.factor)
    .sort((a, b) => b - a)
  const largest = factors[0] ?? 1
  const length = t.km(networkLength(points, roads))
  const apart = largest === Infinity
  const texts = t.spanner.theory
  const caption = apart
    ? texts.chartApart(name, length)
    : texts.chartCaption(name, length, detourText(largest, t))
  const label = apart ? caption : texts.chartLabel(name, length, detourText(largest, t))
  const y = (f: number) => CHART_H - 2 - ((Math.min(f, top) - 1) / (top - 1)) * (CHART_H - 6)
  const bar = CHART_W / Math.max(1, factors.length)
  return (
    <figure data-testid="detour-chart" data-network={kind}>
      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-label={label}>
        <defs>
          <pattern id={`apart-${kind}`} width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M0,4L4,0" stroke="var(--warn)" strokeWidth="1.2" />
          </pattern>
        </defs>
        {factors.map((f, i) => (
          <rect
            key={i}
            x={i * bar + bar * 0.1}
            y={y(f)}
            width={bar * 0.8}
            height={CHART_H - 2 - y(f)}
            fill={
              f === Infinity ? `url(#apart-${kind})` : withinFactor(f, limit) ? 'var(--ink)' : 'var(--warn)'
            }
            fillOpacity={withinFactor(f, limit) ? 0.55 : 0.9}
          />
        ))}
        <line
          x1={0}
          x2={CHART_W}
          y1={y(limit)}
          y2={y(limit)}
          stroke="var(--ink)"
          strokeWidth={1.4}
          strokeDasharray="5 3"
        />
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

/**
 * Theory beside the map: what such networks are called, the greedy computer step by step on the board,
 * how good it is and why the shortest one is hard, and the detours of all pairs in four networks.
 */
export function SpannerTheory({
  level,
  roads,
  steps,
  step,
  setStep,
  t,
  onClose,
}: {
  level: RoadsSpannerLevel
  roads: readonly Road[]
  steps: readonly GreedyStep[]
  step: number
  setStep: (k: number) => void
  t: RoadsTexts
  onClose: () => void
}) {
  const points: Vec2[] = useMemo(() => [...level.villages, ...level.castles], [level])
  const texts = t.spanner.theory
  const networks = [
    { kind: 'mine', name: texts.mine, roads },
    { kind: 'greedy', name: texts.greedyNet, roads: level.greedy.roads },
    { kind: 'best', name: texts.best, roads: level.optimum.roads },
    { kind: 'tree', name: texts.tree, roads: level.mst.roads },
  ]
  // One scale for all charts: up to the tree's largest detour, at least a bit above the limit.
  const top = Math.ceil(Math.max(level.t + 0.5, level.mst.detour) * 2) / 2
  const current = steps[step - 1]
  return (
    <aside className={styles.theory} aria-label={t.theory.title}>
      <div className={styles.theoryHead}>
        <h2>{t.theory.title}</h2>
        <Button small onClick={onClose} aria-label={t.theory.close}>
          ×
        </Button>
      </div>
      <p>{texts.name}</p>
      <p>{texts.greedy}</p>
      <div className={styles.toggles}>
        <Button small variant="accent" disabled={step >= steps.length} onClick={() => setStep(step + 1)}>
          {t.theory.step}
        </Button>
        <Button small disabled={step >= steps.length} onClick={() => setStep(steps.length)}>
          {t.theory.all}
        </Button>
        <Button small disabled={step === 0} onClick={() => setStep(0)}>
          {t.theory.reset}
        </Button>
      </div>
      <p data-testid="greedy-status" aria-live="polite">
        {step === 0
          ? ''
          : step >= steps.length
            ? texts.done(t.km(level.greedy.length))
            : `${t.theory.status(step, steps.length)}: ${
                current!.route
                  ? t.spanner.step(t.km(current!.length), detourText(current!.factor, t), current!.taken)
                  : t.spanner.stepNone(t.km(current!.length))
              }`}
      </p>
      <p>{texts.bound}</p>
      <p>{texts.hard}</p>
      <p>{texts.chair}</p>
      <p>{texts.chart(t.times(level.t))}</p>
      <div className={styles.sketches}>
        {networks.map((n) => (
          <DetourChart
            key={n.kind}
            points={points}
            roads={n.roads}
            limit={level.t}
            top={top}
            name={n.name}
            kind={n.kind}
            t={t}
          />
        ))}
      </div>
    </aside>
  )
}

/** "So geht's" of "Umwege": a tree round a bay; its two ends are neighbours, but far apart by road. */
const HOW_TO_MAP: RoadsMap = {
  points: [
    [90, 45],
    [40, 140],
    [170, 150],
    [300, 140],
    [250, 45],
  ],
  villages: 4,
  bounds: { minX: 40, minY: 45, maxX: 300, maxY: 150 },
}
const HOW_TO_TREE: Road[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
]
const HOW_TO_FIX: Road = [0, 4]
const HOW_TO_LIMIT = 2
/** The how-to loop (ms). */
const HOW_TO_LOOP_MS = 7000

/** A paper box with a text in the how-to's drawing; a cross before it for a detour that is too large. */
function SketchLabel({ x, y, text, bad }: { x: number; y: number; text: string; bad?: boolean }) {
  const cross = bad ? 18 : 0
  const width = text.length * 8.6 + 16 + cross
  const left = x - width / 2
  return (
    <g>
      <rect
        x={left}
        y={y - 15}
        width={width}
        height={28}
        rx={8}
        fill="var(--paper)"
        stroke={bad ? 'var(--warn)' : 'var(--ink)'}
        strokeWidth={bad ? 2.5 : 2}
      />
      {bad && (
        <path
          d={`M${left + 7},${y - 6}l11,11m0,-11l-11,11`}
          stroke="var(--ink)"
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      )}
      <text
        x={left + cross + (width - cross) / 2}
        y={y + 5}
        textAnchor="middle"
        fontSize={17}
        fontWeight={bad ? 'bold' : undefined}
        fontFamily="var(--font-text)"
        fill="var(--ink)"
      >
        {text}
      </text>
    </g>
  )
}

export function SpannerHowTo({ label, t }: { label: string; t: RoadsTexts }) {
  const still = useMedia('(prefers-reduced-motion: reduce)')
  const [now, setNow] = useState(() => performance.now())
  const [begin] = useState(now)
  useAnimationFrame((time) => setNow(time), !still)
  // Without motion: the moment the detour is marked.
  const f = still ? 0.5 : (Math.max(0, now - begin) % HOW_TO_LOOP_MS) / HOW_TO_LOOP_MS
  const { points } = HOW_TO_MAP
  const [a, b] = HOW_TO_FIX
  const detour = useMemo(() => {
    const routes = allRoutes(points, HOW_TO_TREE)
    return {
      factor: routes.length[a * routes.n + b]! / roadLength(points, HOW_TO_FIX),
      route: routeOf(routes, a, b),
    }
  }, [points, a, b])
  const tree = HOW_TO_TREE.filter((_, i) => f >= 0.06 + 0.08 * i)
  const marked = f >= 0.36 && f < 0.66
  const fixed = f >= 0.66
  const mid = { x: (points[a]![0] + points[b]![0]) / 2, y: (points[a]![1] + points[b]![1]) / 2 }
  return (
    <svg viewBox="0 0 340 185" className={styles.animationSvg} role="img" aria-label={label}>
      <Sketch
        map={HOW_TO_MAP}
        roads={fixed && f >= 0.74 ? [...tree, HOW_TO_FIX] : tree}
        unit={1}
        current={
          marked
            ? { road: HOW_TO_FIX, taken: false }
            : fixed && f < 0.74
              ? { road: HOW_TO_FIX, taken: true }
              : null
        }
        route={marked ? detour.route : null}
      />
      {marked && <SketchLabel x={mid.x} y={mid.y} text={detourText(detour.factor, t)} bad />}
      {f >= 0.74 && f < 0.97 && <SketchLabel x={170} y={168} text={t.spanner.allOk(t.times(HOW_TO_LIMIT))} />}
    </svg>
  )
}
