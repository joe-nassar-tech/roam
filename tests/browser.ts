import { expect, test as base } from '@playwright/test'
import type { Page, TestInfo } from '@playwright/test'
import type { Studio } from '../src/studio'

declare global {
  interface Window {
    __roam: Studio
  }
}

export const test = base.extend<{ checked: Page }>({
  checked: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    page.on('request', req => {
      const url = new URL(req.url())
      if (url.protocol.startsWith('http') && url.hostname !== 'localhost') errors.push('External request ' + req.url())
      if (req.method() !== 'GET') errors.push(req.method() + ' ' + req.url())
    })
    await use(page)
    expect(errors).toEqual([])
  },
})

export async function settle(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

export async function open(page: Page, reel = false, fallback = false) {
  await page.goto(reel ? '/?reel=true' : '/')
  await page.waitForSelector('main.ready')
  await settle(page)
  await expect(page.locator('canvas')).toHaveCount(fallback ? 0 : 1)
  expect(await page.evaluate(() => window.__roam.snapshot().fallback)).toBe(fallback)
}

export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

export async function photo(page: Page, info: TestInfo, name: string) {
  await settle(page)
  return page.screenshot({ path: info.outputPath(name + '.png') })
}

export async function idle(page: Page) {
  await page.waitForFunction(() => !window.__roam.snapshot().busy)
  await settle(page)
}

export function stats(page: Page) {
  return page.evaluate(() => window.__roam.renderer?.stats())
}

export async function checkTargets(page: Page) {
  const bad = await page.locator('button:visible').evaluateAll(nodes => nodes.flatMap(node => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return width >= 44 && height >= 44 && x >= 0 && y >= 0 &&
      x + width <= innerWidth + 0.1 && y + height <= innerHeight + 0.1
      ? [] : [[node.getAttribute('aria-label') ?? node.textContent, { x, y, width, height }]]
  }))
  expect(bad).toEqual([])
}

export { expect }
