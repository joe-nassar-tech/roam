import { button, checkTargets, expect, idle, open, photo, settle, stats, test } from './browser'
import { items } from '../src/packing'
import type { Item } from '../src/packing'

test('desktop · short drag, pointer cancellation, rapid drags and switch while settling', async ({ checked: page }, info) => {
  await open(page)
  await button(page, 'Close creator panel').click()
  await settle(page)
  await checkTargets(page)
  const first = await photo(page, info, 'opening')
  const original = await stats(page)
  const { mouse } = page
  const { x, y } = await page.evaluate(() => window.__roam.layout.homes.Laptop)
  await mouse.move(x, y)
  await mouse.down()
  await mouse.move(x + 34, y + 8, { steps: 4 })
  await mouse.up()
  await mouse.move(10, 10)
  await idle(page)
  await expect(page.getByText('0 of 4 packed')).toBeVisible()
  expect(await stats(page)).toEqual(original)

  await mouse.move(x, y)
  await mouse.down()
  await mouse.move(707, 336, { steps: 9 })
  await page.waitForFunction(() => window.__roam.pose.bag.seam === 1)
  await photo(page, info, 'approach')
  await mouse.move(31, 270)
  await mouse.up()
  await mouse.move(x, y)
  await mouse.down()
  await mouse.move(715, 314)
  await mouse.up()
  await mouse.move(10, 10)
  await idle(page)
  await expect(page.getByText('0 of 4 packed')).toBeVisible()
  expect(await stats(page)).toEqual(original)

  await mouse.move(x, y)
  await mouse.down()
  await mouse.move(722, 333)
  await mouse.up()
  await page.waitForFunction(() => window.__roam.pose.gear.Laptop.travel > 0.91)
  await button(page, 'Plus').click()
  await idle(page)
  await expect(button(page, 'Plus')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('1 of 4 packed')).toBeVisible()
  await expect(page.locator('.price')).toContainText('$119')
  await button(page, 'Remove Laptop').click()
  await idle(page)
  await button(page, 'Day').click()
  await idle(page)
  await mouse.move(10, 10)
  expect(await stats(page)).toEqual(original)
  expect((await photo(page, info, 'after-removal')).equals(first)).toBe(true)

  await mouse.move(x, y)
  await mouse.down()
  await mouse.move(697, 354)
  await page.keyboard.press('Escape')
  await mouse.up()
  await mouse.move(10, 10)
  await idle(page)
  expect(await stats(page)).toEqual(original)
})

test('desktop · the conflict, approval, X-ray picking and guarded downsizing', async ({ checked: page }, info) => {
  await open(page)
  await button(page, 'Close creator panel').click()
  await settle(page)
  await button(page, 'Mute sound').click()
  await expect(button(page, 'Turn sound on')).toBeVisible()
  await page.keyboard.press('m')
  await expect(button(page, 'Mute sound')).toBeVisible()

  await page.keyboard.press('Tab')
  await button(page, 'Pack Laptop').focus()
  await expect(button(page, 'Pack Laptop')).toBeFocused()
  expect(await button(page, 'Pack Laptop').evaluate(el => getComputedStyle(el).outlineStyle)).toBe('solid')
  await page.keyboard.press('Enter')
  await idle(page)
  await button(page, 'Pack Flask').press('Space')
  await idle(page)
  await button(page, 'Pack Camera').click()
  await idle(page)
  await button(page, 'Pack Headphones').click()
  await page.waitForFunction(() => window.__roam.pose.bag.pressure <= -1.4)
  await photo(page, info, 'inhale')
  await idle(page)
  await expect(page.getByText('One pocket short.')).toBeVisible()
  await expect(page.getByText('3 of 4 packed')).toBeVisible()
  await expect(button(page, 'Pack Headphones')).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'X-ray').click()
  await page.waitForFunction(() => window.__roam.pose.bag.scan === 1)
  await photo(page, info, 'shared-bay')
  await button(page, 'Try Plus').click()
  await idle(page)
  await expect(page.getByText('4 of 4 packed')).toBeVisible()
  await photo(page, info, 'separate-bays')
  await button(page, 'Day').click()
  await expect(page.getByText('Remove the camera or headphones to switch to Day.')).toBeVisible()
  await expect(button(page, 'Plus')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Dismiss').click()
  await page.mouse.click(688, 554)
  await idle(page)
  await expect(button(page, 'Pack Camera')).toBeVisible()
  await button(page, 'Day').click()
  await idle(page)
  await expect(button(page, 'Day')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('3 of 4 packed')).toBeVisible()
  await button(page, 'X-ray').click()
  await page.waitForFunction(() => window.__roam.pose.bag.scan === 0)
  await button(page, 'Reset').click()
  await expect(page.getByText('0 of 4 packed')).toBeVisible()
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('touch drag, cancellation, reverse conflict and upgrade', async ({ checked: page }, info) => {
    await open(page)
    await button(page, 'Close creator panel').click()
    await settle(page)
    await checkTargets(page)
    await photo(page, info, 'phone')
    await button(page, 'Pack Headphones').tap()
    await idle(page)

    const cdp = await page.context().newCDPSession(page)
    const { x, y } = await page.evaluate(() => window.__roam.layout.homes.Camera)
    const drag = async () => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (let i = 1; i <= 6; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
          touchPoints: [{ x: x + (193 - x) * i / 6, y: y + (243 - y) * i / 6 }] })
      }
    }
    await drag()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await idle(page)
    await expect(page.getByText('1 of 4 packed')).toBeVisible()
    await drag()
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await idle(page)
    await expect(page.getByText('One pocket short.')).toBeVisible()
    await expect(page.getByText('1 of 4 packed')).toBeVisible()
    await checkTargets(page)
    await button(page, 'Try Plus').tap()
    await idle(page)
    await expect(page.getByText('2 of 4 packed')).toBeVisible()
    await button(page, 'X-ray').tap()
    await page.waitForFunction(() => window.__roam.pose.bag.scan === 1)
    await photo(page, info, 'phone-xray')
    await button(page, 'Day').tap()
    await expect(page.getByRole('status')).toContainText('Remove the camera or headphones')
    await checkTargets(page)
    await page.touchscreen.tap(174, 378)
    await idle(page)
    await expect(button(page, 'Pack Camera')).toBeVisible()
    await expect(page.locator('.notice')).toHaveCount(0)
  })

  test('local cart, live totals and review retain the correct list without payment', async ({ checked: page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    await button(page, 'Close creator panel').click()
    await settle(page)
    await button(page, 'Sample packing guide').tap()
    await expect(page.getByRole('dialog')).toContainText('Actual fit depends on item dimensions')
    await button(page, 'Close').tap()
    await button(page, 'Pack Headphones').tap()
    await button(page, 'Pack Laptop').tap()
    await button(page, 'Add pack').tap()
    await expect(page.locator('dialog')).toContainText('Headphones, Laptop')
    await button(page, 'Increase Day quantity').tap()
    await expect(page.locator('dialog .total')).toContainText('$178')
    await button(page, 'Close').tap()
    await button(page, 'Plus').tap()
    await button(page, 'Pack Camera').tap()
    await button(page, 'Add pack').tap()
    await expect(page.locator('dialog .total')).toContainText('$297')
    await page.reload()
    await page.waitForSelector('main.ready')
    await button(page, 'Cart 3').tap()
    await expect(page.locator('dialog .total')).toContainText('$297')
    await button(page, 'Decrease Day quantity').tap()
    await expect(page.locator('dialog .total')).toContainText('$208')
    await photo(page, info, 'phone-cart')
    await button(page, 'Review order').tap()
    await expect(page.getByText('Review demo order')).toBeVisible()
    await expect(page.locator('dialog')).toContainText('Headphones, Laptop, Camera')
    await button(page, 'Back to cart').tap()
    await button(page, 'Remove Day from cart').tap()
    await expect(page.locator('dialog .total')).toContainText('$119')
    await button(page, 'Review order').tap()
    await expect(page.locator('dialog input')).toHaveCount(0)
    await button(page, 'Complete demo').tap()
    await expect(page.getByText('Demo complete')).toBeVisible()
    await expect(page.locator('dialog')).toContainText('No payment taken. No order sent.')
    await photo(page, info, 'phone-result')
    await button(page, 'Back to packing').tap()
    await button(page, 'Cart 0').tap()
    await expect(page.getByText('Your cart is empty.')).toBeVisible()
  })
})

test('compact screens keep all buttons reachable without overlap', async ({ checked: page }) => {
  await open(page)
  await button(page, 'Close creator panel').click()
  await settle(page)
  for (const [width, height] of [[320,640], [375,667], [360,800], [721,640], [800,710], [1024,768], [1280,720]]) {
    await page.setViewportSize({ width, height })
    await settle(page)
    await checkTargets(page)
    const overlap = await page.locator('button').evaluateAll(nodes => {
      const bounds = nodes.map(button => button.getBoundingClientRect())
      return bounds.some((a, i) => bounds.slice(i + 1).some(b =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom))
    })
    expect(overlap, width + ' × ' + height).toBe(false)
  }
})

test('reduced motion · every permutation on Day and Plus through DOM controls', async ({ checked: page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await button(page, 'Close creator panel').click()
  await settle(page)
  const result = await page.evaluate(async gear => {
    function permutations(left: Item[]): Item[][] {
      if (left.length === 0) return [[]]
      return left.flatMap(id => permutations(left.filter(other => other !== id)).map(row => [id, ...row]))
    }
    let attempts = 0
    const session = window.__roam
    const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!
    const click = async (selector: string) => {
      button(selector).click()
      await Promise.resolve()
    }
    for (const order of permutations(gear)) {
      for (const plus of [false, true]) {
        await click('.reset')
        if (plus) await click('.size-options button:last-child')
        const expected: Item[] = []
        for (const item of order) {
          const other = item === 'Camera' ? 'Headphones' : item === 'Headphones' ? 'Camera' : null
          const reject = !plus && other && expected.includes(other)
          if (!reject) expected.push(item)
          await click('[data-item="' + item + '"]')
          const state = session.snapshot()
          if (state.busy || state.load.rejected !== (reject ? item : null) ||
            state.load.packed.join() !== expected.join()) throw new Error(order.join() + ' failed on ' + item)
          attempts++
        }
        await new Promise(resolve => requestAnimationFrame(resolve))
      }
    }
    return attempts
  }, [...items])
  expect(result).toBe(192)
})

test('WebGL unavailable · packing, X-ray and demo checkout remain accessible', async ({ checked: page }, info) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        return kind.startsWith('webgl') ? null : Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await open(page, false, true)
  await expect(page.locator('img.poster')).toBeVisible()
  await photo(page, info, 'no-webgl')
  await button(page, 'Pack Camera').press('Enter')
  await button(page, 'Pack Headphones').press('Enter')
  await button(page, 'Try Plus').press('Enter')
  await button(page, 'X-ray').press('Space')
  await expect(page.locator('.inside-text')).toContainText('Camera, Headphones')
  await page.setViewportSize({ width: 320, height: 640 })
  await settle(page)
  await checkTargets(page)
  await photo(page, info, 'no-webgl-phone')
  await button(page, 'Add pack').click()
  await button(page, 'Review order').click()
  await button(page, 'Complete demo').click()
  await expect(page.getByText('Demo complete')).toBeVisible()
})

test('creator panel opens by default, links to Joe and preserves the load on resize', async ({ checked: page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const panel = page.getByRole('complementary')
  await expect(panel.getByText('Joe Nassar')).toBeVisible()
  await expect(panel.getByRole('link')).toHaveCount(3)
  await expect(panel.getByRole('link', {name: /GitHub/})).toHaveAttribute('href', 'https://github.com/joe-nassar-tech')
  await button(page, 'Pack Camera').click()
  await button(page, 'Close creator panel').click()
  await expect(panel.getByRole('link')).toHaveCount(0)
  await page.setViewportSize({width:390,height:844})
  await button(page, 'Open creator panel').click()
  await expect(panel.getByRole('link')).toHaveCount(3)
  await expect(page.getByText('1 of 4 packed')).toBeVisible()
})
