import { writeFile } from 'node:fs/promises'
import { expect, open, photo, stats, test } from './browser'
import { storageKey } from '../src/packing'

test.use({
  viewport: { width: 1080, height: 1920 },
})

test('runs three consecutive 12-second takes with identical resets and stable GPU resources', async ({ checked: page }, info) => {
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify([{ size: 'Plus', quantity: 3, packed: ['Laptop'] }]))
  }, storageKey)
  await open(page, true)
  const stored = await page.evaluate(key => localStorage.getItem(key), storageKey)
  const cdp = await page.context().newCDPSession(page)
  async function memory() {
    await cdp.send('HeapProfiler.collectGarbage')
    return {
      ...(await cdp.send('Memory.getDOMCounters')),
      heap: (await cdp.send('Runtime.getHeapUsage')).usedSize,
    }
  }

  await expect(page.locator('button, dialog')).toHaveCount(0)
  await expect(page.locator('canvas')).toHaveAttribute('width', '1080')
  await expect(page.locator('canvas')).toHaveAttribute('height', '1920')
  const first = await photo(page, info, 'start')
  const initial = await stats(page)
  const samples = []
  for (const run of [1, 2, 3]) {
    const key = run === 1 ? 'r' : 'Space'
    const started = performance.now()
    await page.keyboard.press(key)
    await expect(page.locator('main')).toHaveCSS('cursor', 'none')
    const take = await page.evaluate(async () => {
      const stage = window.__roam
      let frames = 0
      let inhaled = false, popped = false, lit = false
      const choice = new Set<number>(), payoff = new Set<number>()
      while (stage.snapshot().playing) {
        frames++
        const { bag, gear, question } = stage.pose
        const { packed } = stage.snapshot().load
        if (bag.pressure < -1) inhaled = true
        if (gear.Headphones.pop > 0.65) popped = true
        if (bag.glow > 0.6) lit = true
        if (question.visible > 0.99) choice.add(packed.length)
        if (question.count > 0.99) payoff.add(packed.length)
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
      }
      return { frames, inhaled, popped, lit, choice: [...choice], payoff: [...payoff] }
    })
    const elapsed = performance.now() - started
    expect(take).toMatchObject({ inhaled: true, popped: true, lit: true, choice: [3], payoff: [4] })
    expect(elapsed).toBeGreaterThan(11950)
    expect(elapsed).toBeLessThan(13500)
    await expect(page.locator('main')).toHaveCSS('cursor', 'pointer')
    const reset = await photo(page, info, 'reset-' + run)
    expect(reset.equals(first)).toBe(true)
    expect(await stats(page)).toEqual(initial)
    expect(await page.locator('canvas')).toHaveCount(1)
    expect(await page.evaluate(() => window.__roam.snapshot().load.packed)).toEqual([])
    expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toEqual(stored)
    samples.push({ run, elapsed, frames: take.frames, ...await memory() })
  }
  console.log('Browser samples after each replay', samples)
  expect(samples[2].nodes).toBeLessThanOrEqual(samples[0].nodes + 5)
  expect(samples[2].heap - samples[0].heap).toBeLessThan(2_000_000)
  await writeFile(info.outputPath('replays.json'), JSON.stringify({ samples, initial }, null, 2))
})
