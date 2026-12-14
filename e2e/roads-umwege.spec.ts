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
  await shot(page, testInfo, 'umwege-howto')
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
