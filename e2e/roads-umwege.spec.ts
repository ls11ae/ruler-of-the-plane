import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'
import type { RoadsSpannerLevel } from '../src/core/levels/schema'
import { expectHeaderLaidOut, freshDevice, shot, startGame } from './helpers'
import { drag, toScreen, type Pt } from './roads-helpers'

freshDevice()

const read = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../public/levels/roads/spanner/${name}.json`, import.meta.url), 'utf8'),
  ) as RoadsSpannerLevel

test('Umwege: the tree has a big detour, marked; one more road makes it valid', async ({
  page,
  phone,
}, testInfo) => {
  const level = read('1-ring')
  const places: Pt[] = [...level.villages, ...level.castles]
  await startGame(page, 'roads', 'Mittel')
  const howTo = page.getByRole('dialog', { name: "So geht's" })
  await expect(howTo.getByText(/Jetzt soll niemand große Umwege fahren/)).toBeVisible()
  // The animation: a tree, then the long detour between two neighbours is marked, then a road fixes it.
  const animation = howTo.getByRole('img', { name: /Ein Straßennetz ohne Ring/ })
  await expect(animation.getByText(/^\d,\d\d×$/)).toBeVisible({ timeout: 8000 })
  await shot(page, testInfo, 'umwege-howto')
  await expect(animation.getByText('Alle Umwege höchstens 2×')).toBeVisible({ timeout: 8000 })
  await howTo.getByRole('button', { name: "Los geht's!" }).click()
  await expect(page.locator('header')).toContainText('Umwege 1 von 6')
  await expect(page.locator('header')).toContainText('Umweg bis 2×')
  await expect(page.getByTestId('roads-state')).toHaveText('Verbinde alle Orte – Umwege höchstens 2×')
  await shot(page, testInfo, 'umwege-start')

  // The shortest tree: connected, but with a detour of 2.58×, marked on the map with its route.
  for (const [a, b] of level.mst.roads) await drag(page, places[a]!, places[b]!, phone)
  await expect(page.getByTestId('roads-state')).toHaveText('Größter Umweg: 2,58× – erlaubt 2×')
  const worst = page.getByTestId('worst-pair')
  await expect(worst).toHaveCount(1)
  await expect(worst.locator('[data-detour]')).toHaveText('2,58×')
  await expect(page.getByTestId('roads-finish')).toHaveCount(0)
  if (!phone) await expectHeaderLaidOut(page)
  await shot(page, testInfo, 'umwege-tree')

  if (!phone) {
    const p = await toScreen(page, places[1]!)
    await page.mouse.move(p.x, p.y)
    await expect(page.getByTestId('detours-of-place')).toBeVisible()
    await shot(page, testInfo, 'umwege-hover')
    await page.mouse.move(5, 5)
    await expect(page.getByTestId('detours-of-place')).toHaveCount(0)
  }

  // The greedy network: valid, but not the shortest; "Fertig" hands it in.
  await drag(page, places[1]!, places[2]!, phone)
  await expect(page.getByTestId('roads-state')).toHaveText(/^Alle Umwege höchstens 2× · \+\d+,\d %$/)
  await expect(page.getByTestId('worst-pair')).toHaveCount(0)
  await expect(page.getByTestId('roads-finish')).toBeVisible()
  if (!phone) await expectHeaderLaidOut(page)
  await shot(page, testInfo, 'umwege-greedy')
})

test('Umwege: the greedy network is a draw, the shortest beats the computer; the greedy steps', async ({
  page,
  phone,
}, testInfo) => {
  const level = read('1-ring')
  const places: Pt[] = [...level.villages, ...level.castles]
  await startGame(page, 'roads', 'Mittel')
  await page.getByRole('dialog', { name: "So geht's" }).getByRole('button', { name: "Los geht's!" }).click()

  // The greedy computer's network, handed in with "Fertig": as long as the computer's, a draw.
  for (const [a, b] of level.greedy.roads) await drag(page, places[a]!, places[b]!, phone)
  await page.getByTestId('roads-finish').click()
  const result = page.getByRole('dialog', { name: 'Geschafft!' })
  await expect(result).toBeVisible()
  await expect(result.getByTestId('roads-versus')).toHaveAttribute('data-outcome', 'draw')
  await expect(result.getByTestId('roads-versus')).toHaveText(
    'Der Computer baut gierig 9,4 km – du 9,4 km: Gleichstand!',
  )
  await expect(result.getByRole('img', { name: '2 Sterne von 3' })).toBeVisible()
  await expect(result.getByText('Rekord!')).toHaveCount(0)
  await result.getByRole('button', { name: 'Schließen', exact: true }).first().click()

  // The shortest network: finished by itself, shorter than the computer's.
  await page.getByRole('button', { name: 'Neu' }).click()
  for (const [a, b] of level.optimum.roads) await drag(page, places[a]!, places[b]!, phone)
  await expect(page.getByTestId('roads-state')).toHaveText('Optimal!')
  await expect(result).toBeVisible()
  await expect(result.getByTestId('roads-versus')).toHaveAttribute('data-outcome', 'human')
  await expect(result.getByTestId('roads-versus')).toHaveText(
    'Der Computer baut gierig 9,4 km – du nur 9,0 km!',
  )
  await expect(result.getByText('Rekord!')).toBeVisible()
  await expect(result.getByRole('img', { name: '3 Sterne von 3' })).toBeVisible()
  await expect(result.getByText(/Unser Lehrstuhl arbeitet an geometrischen Spanngraphen/)).toBeVisible()
  await expect(result.getByTestId('spanner-animation-caption')).toContainText('Umweg', { timeout: 5000 })
  await shot(page, testInfo, 'umwege-result-step')
  await expect(result.getByTestId('spanner-animation-caption')).toHaveText(
    'Gierig: 9,4 km · am kürzesten: 9,0 km',
    { timeout: 15_000 },
  )
  await shot(page, testInfo, 'umwege-result')

  // The theory: the greedy computer step by step on the board, and the detours of all pairs.
  await result.getByRole('button', { name: 'Theorie' }).click()
  const theory = page.getByRole('complementary', { name: 'Theorie' })
  await expect(theory.getByText(/geometrische Spanngraphen \(t-Spanner\)/)).toBeVisible()
  await theory.getByRole('button', { name: 'Nächster Schritt' }).click()
  await expect(theory.getByTestId('greedy-status')).toContainText('Schritt 1 von 10')
  await expect(theory.getByTestId('greedy-status')).toContainText('noch keine Verbindung – gebaut')
  await expect(page.getByTestId('greedy-step')).toHaveAttribute('data-taken', 'true')
  await shot(page, testInfo, 'umwege-theory-step')
  await theory.getByRole('button', { name: 'Alle Schritte' }).click()
  await expect(theory.getByTestId('greedy-status')).toHaveText('Fertig: Das gierige Netz ist 9,4 km lang.')
  const charts = theory.getByTestId('detour-chart')
  await expect(charts).toHaveCount(4)
  await expect(charts.nth(0)).toContainText('Dein Netz · 9,0 km')
  await expect(charts.nth(3)).toContainText('Ohne Regel · 7,0 km · bis 2,58×')
  await charts.nth(3).scrollIntoViewIfNeeded()
  await shot(page, testInfo, 'umwege-theory')
})
