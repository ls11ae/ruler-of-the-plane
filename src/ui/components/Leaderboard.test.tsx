// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nameKey, type LeaderboardEntry } from '../../core/leaderboard'
import { de } from '../i18n/de'
import { reloadBooth, today, useBooth } from '../shell/booth'
import { useSettings } from '../shell/settings'
import { useUi } from '../shell/ui'
import { LeaderboardPanel, PlayerNameLine, ScoreList } from './Leaderboard'
import { RemoveEntryDialog } from './RemoveEntryDialog'
import { LONG_PRESS_MS, useRemoval } from './removal'
import type { LeaderboardSubmission } from './ResultScreen'

const spec = { higherIsBetter: false }
const submission = (board: string, score: number): LeaderboardSubmission => ({
  board,
  spec,
  score,
  format: (s) => `${s} Schritte`,
})
const entry = (name: string, number: number, score: number, at: number): LeaderboardEntry => ({
  name,
  number,
  score,
  at,
  day: today(),
})

/** What another window of the same browser profile stores. */
function writeFromOtherWindow(boards: Record<string, LeaderboardEntry[]>) {
  const stored = JSON.parse(localStorage.getItem('rotp-booth') ?? '{"state":{},"version":2}') as {
    state: Record<string, unknown>
    version: number
  }
  stored.state.boards = boards
  localStorage.setItem('rotp-booth', JSON.stringify(stored))
}

beforeEach(() => {
  localStorage.clear()
  act(() => {
    useSettings.setState({ language: 'de' })
    useBooth.setState({ boards: {}, me: { name: 'owl', number: 7 } })
    useUi.setState({ attract: false })
    useRemoval.getState().close()
  })
})

afterEach(cleanup)

describe('names', () => {
  it('draws a new name for every visitor, avoiding today’s names', () => {
    act(() => useBooth.setState({ boards: { a: [entry('fox', 3, 5, 1)] } }))
    const before = useBooth.getState().me!
    act(() => useUi.getState().nextVisitor())
    const next = useBooth.getState().me!
    expect(next).not.toEqual(before)
    expect(next.name in de.nicknames).toBe(true)
    expect(next.number).toBeGreaterThanOrEqual(1)
    expect(next.number).toBeLessThanOrEqual(99)
    // The attract screen hands the booth on too.
    act(() => useUi.getState().showAttract())
    expect(useBooth.getState().me).not.toEqual(next)
  })

  it('shows the name with "Anderer Name", which draws another one; earlier entries keep theirs', () => {
    act(() => useBooth.getState().record('a', spec, 10))
    render(<PlayerNameLine />)
    expect(screen.getByTestId('player-name').textContent).toContain('Du spielst als Kluge Eule 7')
    act(() => screen.getByRole('button', { name: 'Anderer Name' }).click())
    expect(screen.getByTestId('player-name').textContent).not.toContain('Kluge Eule 7')
    expect(useBooth.getState().boards.a!.map(nameKey)).toEqual(['owl 7'])
  })
})

describe('recording', () => {
  it('records a finished game under the current name, without a dialog, and highlights it', () => {
    act(() => useBooth.setState({ boards: { b: [entry('fox', 3, 12, 1)] } }))
    render(<LeaderboardPanel submission={submission('b', 10)} />)
    expect(screen.getByTestId('recorded').textContent).toBe('Eingetragen als Kluge Eule 7.')
    const rows = screen.getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual([
      '1.Kluge Eule 710 Schritte',
      '2.Flinker Fuchs 312 Schritte',
    ])
    expect(rows[0]!.className).toMatch(/mine/)
  })

  it('keeps the better result of a name, and says so', () => {
    act(() => useBooth.getState().record('b', spec, 8))
    render(<LeaderboardPanel submission={submission('b', 11)} />)
    expect(screen.getByTestId('recorded').textContent).toContain('Heute warst du schon besser')
    expect(screen.getAllByRole('listitem').map((r) => r.textContent)).toEqual(['1.Kluge Eule 78 Schritte'])
  })

  it('shows the place below the ten best when the name is further down', () => {
    const others = Array.from({ length: 13 }, (_, i) => entry('fox', i + 1, i + 1, i))
    act(() => useBooth.setState({ boards: { c: others } }))
    render(<LeaderboardPanel submission={submission('c', 20)} />)
    // The gap ("…") is hidden from screen readers, so not a list item for them.
    const rows = [...screen.getByTestId('score-list').querySelectorAll('li')].map((r) => r.textContent)
    expect(rows).toHaveLength(12)
    expect(rows[10]).toBe('…')
    expect(rows[11]).toBe('14.Kluge Eule 720 Schritte')
  })

  it('shows another list without recording', () => {
    act(() => useBooth.setState({ boards: { d: [entry('owl', 7, 3, 1)] } }))
    render(<ScoreList board="d" spec={spec} format={(s) => `${s}`} />)
    expect(screen.getByRole('listitem').className).toMatch(/mine/)
  })
})

describe('removing an entry', () => {
  const list = () => (
    <>
      <ScoreList board="c" spec={spec} format={(s) => `${s} Schritte`} />
      <RemoveEntryDialog />
    </>
  )
  const rows = () => screen.getAllByRole('listitem').map((r) => r.textContent)

  it('asks on Shift+Delete; "Abbrechen" keeps the entry, "Entfernen" removes that one', () => {
    act(() => useBooth.setState({ boards: { c: [entry('fox', 3, 12, 1), entry('owl', 7, 10, 2)] } }))
    render(list())
    const fox = screen.getByText('Flinker Fuchs 3').closest('li')!
    fireEvent.keyDown(fox, { key: 'Delete' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    fireEvent.keyDown(fox, { key: 'Delete', shiftKey: true })
    const dialog = screen.getByRole('alertdialog', {
      name: '„Flinker Fuchs 3“ aus der Bestenliste entfernen?',
    })
    expect(dialog.textContent).toContain('2. Flinker Fuchs 3 · 12 Schritte')
    act(() => screen.getByRole('button', { name: 'Abbrechen' }).click())
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(rows()).toHaveLength(2)
    expect(document.activeElement).toBe(fox)
    fireEvent.keyDown(fox, { key: 'Delete', shiftKey: true })
    act(() => screen.getByRole('button', { name: 'Entfernen' }).click())
    expect(rows()).toEqual(['1.Kluge Eule 710 Schritte'])
    expect(JSON.parse(localStorage.getItem('rotp-booth')!).state.boards.c).toHaveLength(1)
  })

  it('asks after holding a row for 1.5 s, not on a shorter press', () => {
    vi.useFakeTimers()
    try {
      act(() => useBooth.setState({ boards: { c: [entry('fox', 3, 12, 1)] } }))
      render(list())
      const fox = screen.getByText('Flinker Fuchs 3').closest('li')!
      fireEvent.pointerDown(fox, { button: 0 })
      act(() => vi.advanceTimersByTime(LONG_PRESS_MS - 100))
      fireEvent.pointerUp(fox)
      act(() => vi.advanceTimersByTime(1000))
      expect(screen.queryByRole('alertdialog')).toBeNull()
      fireEvent.pointerDown(fox, { button: 0 })
      act(() => vi.advanceTimersByTime(LONG_PRESS_MS))
      expect(screen.getByRole('alertdialog')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('removes by value: an entry the other window added meanwhile stays', () => {
    act(() => useBooth.setState({ boards: { c: [entry('fox', 3, 12, 1)] } }))
    render(list())
    fireEvent.keyDown(screen.getByText('Flinker Fuchs 3').closest('li')!, { key: 'Delete', shiftKey: true })
    writeFromOtherWindow({ c: [entry('fox', 3, 12, 1), entry('bee', 2, 11, 3)] })
    act(() => screen.getByRole('button', { name: 'Entfernen' }).click())
    expect(useBooth.getState().boards.c!.map(nameKey)).toEqual(['bee 2'])
  })
})

describe('two windows of one browser profile', () => {
  it('reads the stored lists again before every change, so nothing another window wrote is lost', () => {
    act(() => useBooth.getState().record('e', spec, 10))
    // The other window (the overview) stored a list meanwhile, without a storage event reaching us.
    writeFromOtherWindow({
      e: [entry('owl', 7, 10, useBooth.getState().boards.e![0]!.at)],
      f: [entry('cat', 2, 4, 3)],
    })
    act(() => useBooth.getState().record('g', spec, 6))
    expect(Object.keys(useBooth.getState().boards).sort()).toEqual(['e', 'f', 'g'])
  })

  it('a removal in the other window stays removed when this window records again', () => {
    act(() => useBooth.setState({ boards: { h: [entry('fox', 3, 5, 1), entry('cat', 4, 6, 2)] } }))
    // The overview removes "fox 3" (its own copy, stored).
    writeFromOtherWindow({ h: [entry('cat', 4, 6, 2)] })
    act(() => useBooth.getState().record('h', spec, 9))
    expect(useBooth.getState().boards.h!.map(nameKey).sort()).toEqual(['cat 4', 'owl 7'])
    // And a removal here re-reads first as well.
    writeFromOtherWindow({ h: [entry('cat', 4, 6, 2), entry('owl', 7, 9, 3), entry('bear', 1, 7, 4)] })
    act(() => useBooth.getState().remove('h', entry('cat', 4, 6, 2)))
    expect(useBooth.getState().boards.h!.map(nameKey).sort()).toEqual(['bear 1', 'owl 7'])
  })

  it('migrates version 1 without losing today’s entries', () => {
    const v1Entry = { name: 'fox', score: 5, day: today(), at: 1 }
    const old = { name: 'cat', score: 2, day: '2020-01-01', at: 0 }
    localStorage.setItem(
      'rotp-booth',
      JSON.stringify({
        state: { boards: { x: [v1Entry, old] }, me: { name: 'raven', number: 4 } },
        version: 1,
      }),
    )
    act(() => reloadBooth())
    expect(useBooth.getState().boards).toEqual({ x: [v1Entry] })
    expect(useBooth.getState().me).toEqual({ name: 'raven', number: 4 })
    expect(JSON.parse(localStorage.getItem('rotp-booth')!).version).toBe(2)
  })
})
