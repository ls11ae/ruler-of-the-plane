import { expect, test, type Page } from './fixtures'
import { readFileSync } from 'node:fs'
import { mapOf } from '../src/core/games/roads/levels'
import { kruskal } from '../src/core/games/roads/mst'
import type { KingsTaxesLevel } from '../src/core/levels/schema'
import { de as frechet } from '../src/ui/games/frechet/i18n.de'
import { de as shell } from '../src/ui/i18n/de'
import { chooseTier, expectHeaderLaidOut, freshDevice, shot } from './helpers'
import { drag } from './roads-helpers'

freshDevice()

type TierName = 'Leicht' | 'Mittel' | 'Knifflig' | 'Schwer'

/**
 * What the game shows once a tier has started on the tier screen: its first level (the header names
 * it) and, for "Umwege", "Kreuzungen" and "Zwei Sorten", the "So geht's" of their new rules first. Only
 * "Straßenbau" has the fourth tier "Knifflig".
 */
const STARTS: Record<string, Partial<Record<TierName, { header: string; howTo?: RegExp }>>> = {
  'art-gallery': {
    Leicht: { header: 'Leicht 1 von 4 · Ziel: 2 Fackeln' },
    Mittel: { header: 'Mittel 1 von 5 · Ziel: 8 Fackeln' },
    Schwer: { header: 'Schwer 1 von 5 · Ziel: 4 Fackeln' },
  },
  voronoi: {
    Leicht: { header: 'Du gegen den Computer (Leicht) · Burg 1 von 10' },
    Mittel: { header: 'Du gegen den Computer (Mittel) · Burg 1 von 10' },
    Schwer: { header: 'Du gegen den Computer (Schwer) · Burg 1 von 10' },
  },
  frechet: {
    Leicht: { header: `Schlosspark · ${frechet.walks.avenue} · Spaziergang 1 von 6` },
    Mittel: { header: `Schlosspark · Mittel · ${frechet.walks.m1} · 1 von 4` },
    Schwer: { header: `Schlosspark · Schwer · ${frechet.walks.s1} · 1 von 4` },
  },
  'lawn-mowing': {
    Leicht: { header: 'Rasen 1 ·' },
    Mittel: { header: 'Rasen 2 ·' },
    Schwer: { header: 'Rasen 3 ·' },
  },
  roads: {
    Leicht: { header: 'Karte 1 von 8' },
    Mittel: { header: 'Umwege 1 von 6', howTo: /Jetzt soll niemand große Umwege fahren/ },
    Knifflig: { header: 'Kreuzungen 1 von 6', howTo: /Jetzt darfst du Kreuzungen bauen/ },
    Schwer: { header: 'Zwei Sorten 1 von 6', howTo: /Burgen und Dörfer/ },
  },
}

/**
 * The tier cards fit the screen: inside its width and not overlapping; on a laptop all of them (side by
 * side) without scrolling, on a phone below each other.
 */
async function expectCardsFit(page: Page) {
  const cards = page.getByTestId('tier-screen').locator('[data-tier]')
  const view = page.viewportSize()!
  const boxes = await cards.evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height, scroll: el.scrollWidth - el.clientWidth }
    }),
  )
  expect(boxes.length).toBeGreaterThanOrEqual(3)
  for (const [i, b] of boxes.entries()) {
    expect(b.x, `card ${i} left`).toBeGreaterThanOrEqual(0)
    expect(b.x + b.w, `card ${i} right`).toBeLessThanOrEqual(view.width)
    // Nothing inside a card is cut off at its sides.
    expect(b.scroll, `card ${i} overflows`).toBeLessThanOrEqual(0)
    if (view.width > 720) expect(b.y + b.h, `card ${i} bottom`).toBeLessThanOrEqual(view.height)
    for (const c of boxes.slice(i + 1)) {
      const overlap =
        Math.min(b.x + b.w, c.x + c.w) - Math.max(b.x, c.x) > 1 &&
        Math.min(b.y + b.h, c.y + c.h) - Math.max(b.y, c.y) > 1
      expect(overlap, `cards overlap`).toBe(false)
    }
  }
}

/** Back to the start map and into the game again: the tier screen. */
async function reopen(page: Page, game: keyof typeof shell.places) {
  await page.getByRole('link', { name: 'Zurück zur Karte' }).click()
  await page.getByRole('link', { name: new RegExp(shell.places[game].name) }).click()
  await expect(page.getByTestId('tier-screen')).toBeVisible()
}

for (const [game, starts] of Object.entries(STARTS)) {
  test(`${game}: the tier screen starts each tier`, async ({ page, phone }, testInfo) => {
    const names = Object.keys(starts) as TierName[]
    await page.goto(`./#/play/${game}`)
    const tiers = page.getByTestId('tier-screen')
    for (const tier of names)
      await expect(tiers.getByRole('button', { name: new RegExp(`^${tier}`) })).toBeVisible()
    if (!names.includes('Knifflig'))
      await expect(tiers.getByRole('button', { name: /^Knifflig/ })).toHaveCount(0)
    await expectCardsFit(page)
    // A fresh device: nothing to continue, no tier marked.
    await expect(tiers.getByRole('button', { name: /^Weiterspielen/ })).toHaveCount(0)
    await expect(tiers.getByText('zuletzt gespielt')).toHaveCount(0)
    if (!phone) await expectHeaderLaidOut(page)
    await shot(page, testInfo, `tiers-${game}`)
    for (const tier of names) {
      // Through the start map: the same address again would not open the game anew.
      await page.goto('./#/')
      await page.goto(`./#/play/${game}`)
      await chooseTier(page, tier)
      const { header, howTo } = starts[tier]!
      if (howTo) {
        const dialog = page.getByRole('dialog', { name: "So geht's" })
        await expect(dialog.getByText(howTo)).toBeVisible()
        await dialog.getByRole('button', { name: "Los geht's!" }).click()
      }
      await expect(page.getByTestId('tier-screen')).toHaveCount(0)
      await expect(page.locator('header')).toContainText(header)
      await shot(page, testInfo, `tiers-${game}-${tier}`)
    }
    // The tier played last is marked when the game opens again.
    await reopen(page, game as keyof typeof shell.places)
    await expect(page.getByTestId('tier-screen').getByRole('button', { name: /^Schwer/ })).toContainText(
      'zuletzt gespielt',
    )
  })
}

test('"Weiterspielen", the tier played last, the kiosk reset and the staff suggestion', async ({
  page,
  phone,
}, testInfo) => {
  test.skip(phone, 'one project is enough for the stored state')
  await page.clock.install()
  await page.goto('./#/play/roads')
  await chooseTier(page, 'Knifflig')
  await page.getByRole('dialog', { name: "So geht's" }).getByRole('button', { name: "Los geht's!" }).click()
  await expect(page.locator('header')).toContainText('Kreuzungen 1 von 6')

  // Back on the tier screen: "Knifflig" is marked, "Weiterspielen" returns to the same map.
  await reopen(page, 'roads')
  const tiers = page.getByTestId('tier-screen')
  await expect(tiers.getByRole('button', { name: /^Knifflig/ })).toHaveAttribute('aria-current', 'true')
  await expect(tiers.getByRole('button', { name: /^Knifflig/ })).toContainText('zuletzt gespielt')
  await shot(page, testInfo, 'tiers-roads-played')
  await tiers.getByRole('button', { name: 'Weiterspielen: Kreuzungen, Karte 1' }).click()
  await expect(page.locator('header')).toContainText('Kreuzungen 1 von 6')

  // The staff suggests "Schwer" for "Straßenbau" (Ctrl+Shift+S; no PIN in the test build).
  await page.keyboard.press('Control+Shift+KeyS')
  const menu = page.getByRole('dialog', { name: 'Personalmenü' })
  // Each game offers only its own tiers: "Knifflig" only for "Straßenbau".
  const roadsTiers = menu.getByRole('group', { name: 'Schwierigkeit beim Start: Straßenbau' })
  await expect(roadsTiers.getByRole('button')).toHaveText(['Leicht', 'Mittel', 'Knifflig', 'Schwer'])
  await expect(
    menu.getByRole('group', { name: 'Schwierigkeit beim Start: Licht ins Verlies' }).getByRole('button'),
  ).toHaveText(['Leicht', 'Mittel', 'Schwer'])
  await roadsTiers.getByRole('button', { name: 'Schwer' }).click()
  await menu.getByRole('button', { name: 'Schließen', exact: true }).last().click()

  // The tier played here wins over the suggestion.
  await reopen(page, 'roads')
  await expect(tiers.getByRole('button', { name: /^Knifflig/ })).toContainText('zuletzt gespielt')
  await expect(tiers.getByText('empfohlen')).toHaveCount(0)

  // Kiosk mode starts on the attract screen and hands the booth to the next visitor: no tier played,
  // nothing to continue, the staff's suggestion marked.
  await page.goto('./?kiosk')
  const attract = page.getByRole('dialog', { name: 'Ruler of the Plane' })
  await attract.click()
  await page.getByRole('link', { name: /Straßenbau/ }).click()
  await expect(tiers.getByRole('button', { name: /^Weiterspielen/ })).toHaveCount(0)
  await expect(tiers.getByRole('button', { name: /^Schwer/ })).toContainText('empfohlen')
  await expect(tiers.getByText('zuletzt gespielt')).toHaveCount(0)
  await shot(page, testInfo, 'tiers-roads-suggested')
  await chooseTier(page, 'Leicht')
  await expect(page.locator('header')).toContainText('Karte 1 von 8')
  // So again after the kiosk timeout (90 s without input).
  await page.clock.fastForward('01:35')
  await expect(attract).toBeVisible()
  await attract.click()
  await page.getByRole('link', { name: /Straßenbau/ }).click()
  await expect(tiers.getByText('zuletzt gespielt')).toHaveCount(0)
  await expect(tiers.getByRole('button', { name: /^Schwer/ })).toContainText('empfohlen')
})

test('after the last map of "Leicht", the result offers "Mittel"', async ({ page, phone }, testInfo) => {
  test.setTimeout(120_000)
  const level = JSON.parse(
    readFileSync(new URL('../public/levels/kings-taxes/tsp/ktLevel3.json', import.meta.url), 'utf8'),
  ) as KingsTaxesLevel
  const map = mapOf(level)
  await page.goto('./#/play/roads')
  await chooseTier(page, 'Leicht')
  await page.getByRole('button', { name: 'Karten' }).click()
  const picker = page.getByRole('dialog', { name: 'Karten' })
  // The picker's sections are the tiers, in the same order.
  await expect(picker.getByRole('heading', { level: 3 })).toHaveText([
    'Leicht · Von Ort zu Ort',
    'Mittel · Umwege',
    'Knifflig · Kreuzungen',
    'Schwer · Zwei Sorten',
  ])
  await picker.getByRole('button', { name: 'Von Ort zu Ort: Karte 8' }).click()
  await expect(page.locator('header')).toContainText('Karte 8 von 8')
  for (const [a, b] of kruskal(map.points).roads) await drag(page, map.points[a]!, map.points[b]!, phone)
  const result = page.getByRole('dialog', { name: 'Geschafft!' })
  await expect(result).toBeVisible()
  const next = result.getByRole('button', { name: 'Weiter mit „Mittel“' })
  await expect(next).toBeVisible()
  await shot(page, testInfo, 'tiers-next')
  await next.click()
  await expect(
    page.getByRole('dialog', { name: "So geht's" }).getByText(/Jetzt soll niemand große Umwege fahren/),
  ).toBeVisible()
})

test('the four tier cards of "Straßenbau" fit a 1366 × 768 laptop', async ({ page, phone }, testInfo) => {
  test.skip(phone, 'a laptop size')
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('./#/play/roads')
  await expect(page.getByTestId('tier-screen').locator('[data-tier]')).toHaveCount(4)
  await expectCardsFit(page)
  await expectHeaderLaidOut(page)
  await shot(page, testInfo, 'tiers-roads-1366')
})
