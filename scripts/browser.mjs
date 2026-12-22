import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

// Prefer Playwright's matching Chromium. A local Chrome installation is also
// usable on a laptop with no Playwright browser download.
const bundled = chromium.executablePath()
const chrome = [
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync)
const software = process.env.ROAM_SOFTWARE === '1' ||
  (process.platform === 'linux' && !existsSync('/dev/dri/renderD128'))

export const launchOptions = {
  executablePath: process.env.ROAM_BROWSER || (existsSync(bundled) ? bundled : chrome),
  args: software
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : process.platform === 'linux' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-gpu'],
}
