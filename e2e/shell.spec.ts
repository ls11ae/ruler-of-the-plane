import { expect, test } from './fixtures'
import { freshDevice, shot } from './helpers'

freshDevice()

test('start map shows every place and switches the language', async ({ page }, testInfo) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Ruler of the Plane' })).toBeVisible()
  for (const name of ['Licht ins Verlies', 'Erobere das Land', 'Gassi gehen', 'Rasenmähen', 'Straßenbau']) {
    await expect(page.getByText(name, { exact: true })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: /Alte Ruinen/ })).toHaveAttribute(
    'href',
    'https://kbuchin.github.io/ruler/',
  )
  // "Rundreise" follows the build variable VITE_TSP_BOARDS_URL: hidden without it, a new tab with it.
  const tsp = page.getByRole('link', { name: /Rundreise/ })
  if (await tsp.count()) await expect(tsp).toHaveAttribute('target', '_blank')
  else await expect(page.getByText('Rundreise')).toHaveCount(0)
  await shot(page, testInfo, 'start')

  await page.getByRole('button', { name: /Switch to English/ }).click()
  await expect(page.getByText('Light the Dungeon')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await shot(page, testInfo, 'start-en')
  await page.reload()
  await expect(page.getByText('Light the Dungeon')).toBeVisible()
})

test('credits: from the start map, with the licence texts', async ({ page }, testInfo) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Mitwirkende' }).click()
  await expect(page).toHaveURL(/#\/credits$/)
  await expect(page.getByRole('heading', { name: 'Mitwirkende', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Das Original' })).toBeVisible()
  await expect(page.getByText('Patrick Wagesreiter', { exact: false })).toBeVisible()
  await shot(page, testInfo, 'credits')
  await page.getByRole('button', { name: 'Alle Dateien und Lizenztexte' }).click()
  const text = page.locator('pre')
  await expect(text).toContainText('assets/kenney/cartography-pack/compass.png')
  await expect(text).toContainText('SIL OPEN FONT LICENSE')
  await expect(text).toContainText('zustand')
  await page.getByRole('link', { name: 'Zurück zur Karte' }).click()
  await expect(page.getByRole('heading', { name: 'Ruler of the Plane' })).toBeVisible()
})

test('Impressum and privacy: links, in kiosk mode addresses with QR codes', async ({ page }, testInfo) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Impressum · Datenschutz' }).click()
  const dialog = page.getByRole('dialog', { name: 'Impressum und Datenschutz' })
  await expect(dialog.getByRole('link', { name: /Impressum/ })).toHaveAttribute(
    'href',
    'https://ae.cs.tu-dortmund.de/imprint/',
  )
  await shot(page, testInfo, 'legal')
  await page.goto('./?kiosk')
  await page.getByRole('dialog', { name: 'Ruler of the Plane' }).click()
  await page.getByRole('button', { name: 'Impressum · Datenschutz' }).click()
  await expect(dialog.getByRole('img', { name: /QR-Code/ })).toHaveCount(3)
  await expect(dialog.getByRole('link')).toHaveCount(0)
  await shot(page, testInfo, 'legal-kiosk')
})

test('demo page: board, tokens, how-to, result and leaderboard', async ({ page }, testInfo) => {
  await page.goto('./#/demo')
  const board = page.getByRole('img', { name: 'Werkstatt' })
  await expect(board).toBeVisible()
  // Tap twice into corridors of agLevel4_8 (inside the dungeon, outside the pillars), given in level
  // coordinates and mapped to the screen through the board's transformation.
  const toScreen = (x: number, y: number) =>
    board.evaluate(
      (svg, [x, y]) => {
        const p = new DOMPoint(x, y).matrixTransform((svg as SVGSVGElement).getScreenCTM()!)
        return { x: p.x, y: p.y }
      },
      [x, y],
    )
  for (const [x, y] of [
    [0, -2.5],
    [-3.2, 2.5],
  ] as const) {
    const p = await toScreen(x, y)
    await page.mouse.click(p.x, p.y)
  }
  await expect(page.getByText('Marken: 2')).toBeVisible()
  await shot(page, testInfo, 'demo')

  await page.getByRole('button', { name: "So geht's" }).click()
  await expect(page.getByRole('dialog', { name: "So geht's" })).toBeVisible()
  await shot(page, testInfo, 'demo-howto')
  await page.getByRole('button', { name: "Los geht's!" }).click()

  await page.getByRole('button', { name: 'Ergebnis' }).click()
  const result = page.getByRole('dialog', { name: 'Geschafft!' })
  await expect(result.getByText('Was steckt dahinter?')).toBeVisible()
  // Recorded under the device's name without a dialog, and highlighted in today's list.
  const recorded = result.getByTestId('recorded')
  await expect(recorded).toHaveText(/^Eingetragen als .+ \d+\.$/)
  const signature = (await recorded.textContent())!.replace(/^Eingetragen als /, '').replace(/\.$/, '')
  await expect(result.locator('ol li')).toHaveCount(1)
  await expect(result.locator('ol li')).toContainText(`${signature}2 Marken`)
  await shot(page, testInfo, 'demo-result')
  // A worse result keeps the earlier entry.
  await result.getByRole('button', { name: 'Nochmal' }).click()
  for (const [x, y] of [
    [0, -2.5],
    [-3.2, 2.5],
    [3.2, 2.5],
  ] as const) {
    const p = await toScreen(x, y)
    await page.mouse.click(p.x, p.y)
  }
  await expect(page.getByText('Marken: 3')).toBeVisible()
  await page.getByRole('button', { name: 'Ergebnis' }).click()
  await expect(recorded).toHaveText(`Heute warst du schon besser: Der Eintrag von ${signature} bleibt.`)
  await expect(result.locator('ol li')).toHaveCount(1)
})

test('staff menu: open with Ctrl+Shift+S, key test, switch a game off', async ({ page, phone }, testInfo) => {
  test.skip(phone, 'keyboard test on the laptop only')
  await page.goto('./')
  const menu = page.getByRole('dialog', { name: 'Personalmenü' })
  // The shortcut listener starts with the app; under load the first press can come before it.
  await expect(async () => {
    await page.keyboard.press('Control+Shift+KeyS')
    await expect(menu).toBeVisible({ timeout: 1000 })
  }).toPass()
  await shot(page, testInfo, 'staff')

  await menu.getByRole('button', { name: 'Tastentest' }).click()
  const keyTest = page.getByRole('dialog', { name: 'Tastentest' })
  await page.keyboard.down('KeyA')
  await page.keyboard.down('KeyL')
  await expect(keyTest.getByText('KeyA + KeyL')).toBeVisible()
  await shot(page, testInfo, 'key-test')
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyL')
  await expect(keyTest.getByText('Meiste gleichzeitig: 2')).toBeVisible()
  await keyTest.getByRole('button', { name: 'Personalmenü' }).click()

  // A suggested tier for "Straßenbau": marked on its tier screen ("empfohlen").
  const roads = menu.getByRole('group', { name: 'Schwierigkeit beim Start: Straßenbau' })
  await roads.getByRole('button', { name: 'Schwer' }).click()
  await expect(roads.getByRole('button', { name: 'Schwer' })).toHaveAttribute('aria-pressed', 'true')
  await menu.getByRole('button', { name: 'Schließen', exact: true }).last().click()
  await expect(menu).toHaveCount(0)
})

test('kiosk mode returns to the attract screen after 90 s without input', async ({ page }, testInfo) => {
  await page.clock.install()
  await page.goto('./?kiosk#/demo')
  const attract = page.getByRole('dialog', { name: 'Ruler of the Plane' })
  await expect(attract).toBeVisible()
  await shot(page, testInfo, 'attract')
  await attract.click()
  await expect(attract).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Werkstatt' })).toBeVisible()

  await page.clock.fastForward('01:00')
  await expect(attract).toHaveCount(0)
  await page.clock.fastForward('00:35')
  await expect(attract).toBeVisible()
  await expect(page).toHaveURL(/#\/$/)
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Ruler of the Plane' })).toBeVisible()
  // Wait until the service worker has precached everything and controls the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve))
    }
  })
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Licht ins Verlies')).toBeVisible()
  await page.goto('./#/demo')
  await expect(page.getByRole('img', { name: 'Werkstatt' })).toBeVisible()
  await context.setOffline(false)
})
