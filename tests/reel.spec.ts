import { expect, open, photo, settle, test } from './browser'

test('the stage fits any window, ignores typing, mutes and restores after an interrupted tap', async ({ checked: page }, info) => {
  await open(page, true)
  for (const [width, height] of [[1440, 900], [390, 844], [720, 400], [260, 400], [1080, 1920]]) {
    await page.setViewportSize({ width, height })
    await settle(page)
    const rect = (await page.locator('main').boundingBox())!
    expect(rect.width / rect.height).toBeCloseTo(9 / 16, 3)
    expect(rect.y).toBeGreaterThanOrEqual(-0.01)
    expect(rect.x).toBeGreaterThanOrEqual(-0.01)
    expect(rect.width + rect.x).toBeLessThanOrEqual(width + 0.01)
    expect(rect.height + rect.y).toBeLessThanOrEqual(height + 0.01)
  }
  await page.evaluate(() => {
    const el = document.createElement('input')
    document.body.append(el)
    el.focus()
  })
  await page.keyboard.type('r mf')
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' })))
  await expect(page.locator('main')).not.toHaveClass(/playing/)
  expect(await page.evaluate(() => window.__roam.snapshot().muted)).toBe(false)
  await page.evaluate(() => {
    document.querySelector('input')!.remove()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' }))
  })
  await expect(page.locator('main')).toHaveClass(/playing/)
  await page.keyboard.press('Escape')
  await page.keyboard.press('f')
  await page.waitForFunction(() => document.fullscreenElement !== null)
  await page.keyboard.press('f')
  await page.waitForFunction(() => document.fullscreenElement === null)
  await page.keyboard.press('m')
  await settle(page)
  const first = await photo(page, info, 'pre-interruption')
  await page.mouse.click(540, 1000)
  await page.waitForFunction(() => window.__roam.pose.bag.open > 0.6)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.__roam.pose.gear.Laptop.travel < 0.25)
  await page.keyboard.press('Escape')
  await expect(page.locator('main')).not.toHaveClass(/playing/)
  expect(await page.evaluate(() => window.__roam.snapshot().muted)).toBe(true)
  expect((await photo(page, info, 'interrupted')).equals(first)).toBe(true)
})

test.describe('portrait', () => {
  test.use({
    viewport: { width: 1080, height: 1920 },
  })

  test('captures the impact, choice and payoff at exact timeline positions', async ({ checked: page }, info) => {
    await open(page, true)
    const first = await photo(page, info, 'opening')
    // PNG encoding can take longer than the impact on some machines. Sample
    // the same master timeline outside the live video test for exact stills.
    for (const [at, name] of [
      [5.24, 'inhale'], [5.5, 'impact'], [6.22, 'plus'], [8.26, 'all-four'], [9.78, 'close'], [12, 'end'],
    ] as const) {
      await page.evaluate(t => window.__roam.sampleTake(t), at)
      const png = await photo(page, info, name)
      expect(png.equals(first)).toBe(at === 12)
    }
    await page.keyboard.press('Escape')
  })
})
