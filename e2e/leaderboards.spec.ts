import { expect, test, type Locator, type Page } from './fixtures'
import {
  chooseTier,
  freshDevice,
  lightFirstDungeon,
  seedLeaderboards,
  shot,
  type SeedBoards,
} from './helpers'

freshDevice()

/** The kiosk leaderboards (Kevin, 2026-12-14): names, recording, the lists, the second screen. */

const SEED: SeedBoards = {
  'frechet/pond': [
    { name: 'fox', number: 3, score: 180 },
    { name: 'bear', number: 12, score: 191 },
  ],
  'roads/mst/ktLevel1': [{ name: 'raven', number: 5, score: 30 }],
}

/** "Du spielst als Kluge Eule 7": the current name, from the list while playing. */
async function playerName(page: Page) {
  return (await page.getByTestId('play-scores').locator('strong').first().textContent())!.trim()
}

/** Today's list while playing: the column beside the board, or (phones) the dialog behind "Bestenliste". */
async function playList(page: Page, phone: boolean) {
  if (!phone) return page.getByTestId('play-scores')
  await page.getByTestId('play-scores').getByRole('button', { name: 'Bestenliste' }).click()
  return page.getByRole('dialog', { name: /^Bestenliste heute/ })
}

/** "Anderer Name" (on phones in the list's dialog). */
async function otherName(page: Page, phone: boolean) {
  const before = await playerName(page)
  const list = await playList(page, phone)
  await list.getByRole('button', { name: 'Anderer Name' }).click()
  if (phone) await page.keyboard.press('Escape')
  await expect.poll(() => playerName(page)).not.toBe(before)
  return playerName(page)
}

/** Holds a row for `ms` like a finger or a mouse button (Pointer Events; Playwright has no long press). */
async function hold(row: Locator, ms: number) {
  const init = { pointerId: 9, isPrimary: true, button: 0, buttons: 1, bubbles: true }
  await row.dispatchEvent('pointerdown', init)
  await row.page().waitForTimeout(ms)
  await row.dispatchEvent('pointerup', { ...init, buttons: 0 })
}

test('a kiosk visit: an automatic name, "Anderer Name", a finished level on the list, "Nächste Person"', async ({
  page,
  phone,
}, testInfo) => {
  await page.goto('./?kiosk')
  const attract = page.getByRole('dialog', { name: 'Ruler of the Plane' })
  await attract.click()
  await expect(attract).toHaveCount(0)
  await page.getByRole('link', { name: /Licht ins Verlies/ }).click()
  await chooseTier(page, 'Leicht')

  // Every visitor has a name at once, and can draw another one at any time.
  await expect(page.getByTestId('play-scores')).toContainText(/Du spielst als .+ \d+/)
  const name = await otherName(page, phone)
  expect(name).toMatch(/^\S.* \d{1,2}$/)

  // Phones keep the list behind a button, so the board has the screen.
  if (phone) await expect(page.getByTestId('score-list')).toHaveCount(0)
  else await expect(page.getByTestId('play-scores')).toContainText('Heute noch kein Eintrag')
  await shot(page, testInfo, 'leaderboard-playing-empty')

  // A finished level is recorded without a dialog and shown highlighted.
  const result = await lightFirstDungeon(page, phone)
  await expect(result.getByTestId('recorded')).toHaveText(`Eingetragen als ${name}.`)
  const mine = result.locator('ol li[class*="mine"]')
  await expect(mine).toHaveCount(1)
  await expect(mine).toContainText(`1.${name}2 Fackeln`)
  await shot(page, testInfo, 'leaderboard-result')
  await result.getByRole('button', { name: 'Schließen', exact: true }).first().click()

  // The list while playing has it too.
  const list = await playList(page, phone)
  await expect(list.locator('li[class*="mine"]')).toContainText(name)
  await shot(page, testInfo, 'leaderboard-playing')
  if (phone) await page.keyboard.press('Escape')

  // "Nächste Person": the start map (not the attract screen) and a new name for the next visitor.
  await page.locator('header').getByRole('button', { name: 'Nächste Person' }).click()
  await expect(page.getByRole('heading', { name: 'Ruler of the Plane' })).toBeVisible()
  await expect(attract).toHaveCount(0)
  await page.getByRole('link', { name: /Licht ins Verlies/ }).click()
  // The tiers were reset with the visit: the tier screen comes first again.
  await chooseTier(page, 'Leicht')
  await expect.poll(() => playerName(page)).not.toBe(name)
  // The earlier visitor's entry stays, no longer highlighted.
  const next = await playList(page, phone)
  await expect(next.locator('li')).toHaveCount(1)
  await expect(next.locator('li')).toContainText(name)
  await expect(next.locator('li[class*="mine"]')).toHaveCount(0)
})

test('"Bestenliste des Tages": every list of today by game, and the table label', async ({
  page,
  phone,
}, testInfo) => {
  await page.goto('./?table=1')
  await seedLeaderboards(page, SEED)
  // The label is stored: the start map shows it after a reload without the parameter.
  await page.goto('./')
  await expect(page.getByTestId('table-label')).toHaveText('Tisch 1')

  if (phone) await page.getByRole('link', { name: 'Bestenliste' }).click()
  else await page.getByRole('link', { name: /Bestenliste.*Alle Listen von heute/ }).click()
  await expect(page.getByRole('heading', { name: 'Bestenliste des Tages – Tisch 1', level: 1 })).toBeVisible()
  const overview = page.getByTestId('overview')
  // Grouped by game in the order of the map, each list titled as its game names the level.
  await expect(overview.getByRole('heading', { level: 2 })).toHaveText(['Gassi gehen', 'Straßenbau'])
  await expect(overview.getByRole('heading', { level: 3 })).toHaveText(['Am Teich', 'Von Ort zu Ort 1'])
  const pond = overview.getByRole('article', { name: 'Gassi gehen: Am Teich' })
  await expect(pond.locator('li')).toHaveText([/^1\.Flinker Fuchs 3/, /^2\.Brummender Bär 12/])
  await shot(page, testInfo, 'leaderboard-overview')

  // The heading of the list while playing names the table too.
  await page.goto('./#/play/art-gallery')
  await chooseTier(page, 'Leicht')
  const list = await playList(page, phone)
  await expect(list.getByRole('heading', { name: 'Bestenliste heute – Tisch 1' })).toBeVisible()
  if (phone) await page.keyboard.press('Escape')

  // An empty value clears it.
  await page.goto('./?table=')
  await expect(page.getByRole('heading', { name: 'Ruler of the Plane' })).toBeVisible()
  await expect(page.getByTestId('table-label')).toHaveCount(0)
})

test('two windows of one browser: a new entry shows in the other; a removal stays removed', async ({
  page,
  phone,
}, testInfo) => {
  await page.goto('./#/play/art-gallery')
  await chooseTier(page, 'Leicht')
  const name = await playerName(page)
  // The second window: today's lists (a page of the same browser profile).
  const overview = await page.context().newPage()
  await overview.goto('./#/bestenliste')
  await expect(overview.getByText('Heute hat noch niemand gespielt')).toBeVisible()

  // Recorded in the game window, shown in the other within 10 s.
  const result = await lightFirstDungeon(page, phone)
  await expect(result.getByTestId('recorded')).toHaveText(`Eingetragen als ${name}.`)
  const card = overview.getByRole('article', { name: 'Licht ins Verlies: Verlies 1 · Leicht' })
  await expect(card.locator('li')).toHaveText([new RegExp(`^1\\.${name}2 Fackeln`)], { timeout: 11_000 })

  // Shift+Delete on the focused row asks; "Abbrechen" keeps it.
  const row = card.locator('li').first()
  await row.focus()
  await overview.keyboard.press('Shift+Delete')
  const ask = overview.getByRole('alertdialog', { name: `„${name}“ aus der Bestenliste entfernen?` })
  await expect(ask).toBeVisible()
  await shot(overview, testInfo, 'leaderboard-remove')
  await ask.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(ask).toHaveCount(0)
  await expect(card.locator('li')).toHaveCount(1)
  await expect(row).toBeFocused()
  // A short press does nothing; holding the row for 1.5 s asks; "Entfernen" removes it.
  await hold(row, 300)
  await overview.waitForTimeout(1500)
  await expect(ask).toHaveCount(0)
  await hold(row, 1700)
  await ask.getByRole('button', { name: 'Entfernen' }).click()
  await expect(overview.getByText('Heute hat noch niemand gespielt')).toBeVisible()
  // The game window follows: its result screen no longer lists it.
  await expect(result.locator('ol li')).toHaveCount(0)

  // The game window records again, under another name: the removed entry does not come back.
  await result.getByRole('button', { name: 'Nochmal', exact: true }).click()
  const second = await otherName(page, phone)
  const again = await lightFirstDungeon(page, phone)
  await expect(again.getByTestId('recorded')).toHaveText(`Eingetragen als ${second}.`)
  await expect(again.locator('ol li')).toHaveCount(1)
  await expect(card.locator('li')).toHaveText([new RegExp(`^1\\.${second}2 Fackeln`)], { timeout: 11_000 })
  await overview.close()
})

test('the second screen (?scoreboard) never shows the attract screen, and turns its pages', async ({
  page,
  phone,
}, testInfo) => {
  test.skip(phone, 'the second screen is a monitor beside the booth')
  await page.clock.install()
  // A booth laptop in kiosk mode with lists for 12 levels: more than one page of the second screen.
  await page.goto('./?kiosk')
  await expect(page.getByRole('dialog', { name: 'Ruler of the Plane' })).toBeVisible()
  const keys = [
    ...[1, 2, 3, 4].map((i) => `roads/mst/ktLevel${i}`),
    ...['1-gabel', '2-viereck', '3-zickzack', '4-leiter', '5-kette', '6-wabe'].map(
      (id) => `roads/steiner/${id}`,
    ),
    ...['1-burgen', '2-weiler'].map((id) => `roads/bichromatic/${id}`),
  ]
  const boards: SeedBoards = Object.fromEntries(
    keys.map((key, i) => [key, [{ name: 'owl', number: i + 1, score: 20 + i }]]),
  )
  await seedLeaderboards(page, boards)

  await page.goto('./?scoreboard&table=2')
  const board = page.getByTestId('scoreboard')
  await expect(board.getByRole('heading', { name: 'Bestenliste des Tages – Tisch 2' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Ruler of the Plane' })).toHaveCount(0)
  // No navigation on the second screen.
  await expect(page.getByRole('link')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Karte/ })).toHaveCount(0)
  const pageLabel = page.getByTestId('scoreboard-page')
  await expect(pageLabel).toHaveText('Seite 1 von 2')
  await shot(page, testInfo, 'leaderboard-scoreboard')
  // Five minutes without input: still the scoreboard, pages turning every 18 s.
  await page.clock.runFor(18_500)
  await expect(pageLabel).toHaveText('Seite 2 von 2')
  await page.clock.runFor(300_000)
  await expect(page.getByRole('dialog', { name: 'Ruler of the Plane' })).toHaveCount(0)
  await expect(board).toBeVisible()
  // The parameter is not stored: without it the kiosk is the kiosk again.
  await page.goto('./')
  await expect(page.getByRole('dialog', { name: 'Ruler of the Plane' })).toBeVisible()
})

test('the attract screen shows today’s lists after the demos', async ({ page, phone }, testInfo) => {
  test.skip(phone, 'the attract screen runs on the booth laptops')
  await page.clock.install()
  await page.goto('./?kiosk')
  // Only one game open, so the overview comes after one demo.
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('rotp-settings')!) as { state: Record<string, unknown> }
    stored.state.disabledGames = ['voronoi', 'frechet', 'lawn-mowing', 'roads']
    localStorage.setItem('rotp-settings', JSON.stringify(stored))
  })
  await seedLeaderboards(page, SEED)
  const attract = page.getByRole('dialog', { name: 'Ruler of the Plane' })
  const stage = attract.locator('[data-demo]')
  await expect(stage).toHaveAttribute('data-demo', 'art-gallery')
  for (let s = 0; s < 45 && (await stage.getAttribute('data-demo')) !== 'overview'; s++) {
    await page.clock.runFor(1000)
    await page.waitForTimeout(20)
  }
  await expect(stage).toHaveAttribute('data-demo', 'overview')
  const slide = attract.getByTestId('attract-overview')
  await expect(slide.locator('h3')).toHaveText(['Am Teich', 'Von Ort zu Ort 1'])
  await expect(attract.getByText('Wer war heute am besten?')).toBeVisible()
  await shot(page, testInfo, 'attract-overview')
  // About 15 s, then the demos again.
  await page.clock.runFor(15_500)
  await expect(stage).toHaveAttribute('data-demo', 'art-gallery')
})
