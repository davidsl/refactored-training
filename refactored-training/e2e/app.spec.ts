import { expect, test } from '@playwright/test'
import { FIELD_NOTE_LOCATION_PACKS, FIELD_NOTE_LOCATIONS } from '../src/MapWidget/missionLogic.ts'

test('primary routes render their main content', async ({ page }) => {
  const routes = [
    { path: './', heading: null },
    { path: 'about', heading: 'About This Site' },
    { path: 'game', heading: 'Minesweeper' },
    { path: 'leaderboard', heading: 'Leaderboard' },
    { path: 'styling-examples', heading: 'Styling Examples' },
    { path: 'clicking-game', heading: 'Serotonin Farm' },
    { path: 'table', heading: 'Reusable Table Component' },
    { path: 'spy-game', heading: 'Top Secret Spies' },
  ]

  for (const route of routes) {
    await page.goto(route.path)
    if (route.heading) {
      await expect(page.getByRole('heading', { name: route.heading, exact: true })).toBeVisible()
    } else {
      await expect(page.getByRole('searchbox', { name: 'Search map locations' })).toBeVisible()
    }
  }
})

test('Field Investigator mission can be started and reset', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('./')

  await expect(page.getByRole('heading', { name: 'The missing field notes' })).toBeVisible()
  await expect(page.getByText('Mission briefing', { exact: true })).toBeVisible()
  await page.getByRole('radio', { name: 'Relaxed' }).check()
  await expect(page.getByRole('radio', { name: 'Relaxed' })).toBeChecked()
  await page.getByRole('button', { name: 'Start investigation' }).click()
  await expect(page.getByText('Investigation in progress', { exact: true })).toBeVisible()
  await expect(page.getByText(/^Clue 1:/)).toBeVisible()
  await page.addStyleTag({
    content: '[data-testid="map-click-pulse"] { animation-duration: 5s !important; }',
  })

  const mapElement = page.locator('arcgis-map');
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady();
  });
  const mapBounds = await mapElement.boundingBox();
  if (!mapBounds) throw new Error('The map is not visible.');

  await page.mouse.click(mapBounds.x + mapBounds.width * 0.95, mapBounds.y + mapBounds.height * 0.9);
  const clickPulse = page.getByTestId('map-click-pulse')
  await expect(clickPulse).toBeVisible()
  await expect.poll(() => clickPulse.evaluate(element => getComputedStyle(element).animationName)).toContain('clickPulseCore')
  await expect(page.getByText(/No field note here\. The closest remaining field note is (?:\d+ m|\d+(?:\.\d+)? km) away\./)).toBeVisible();
  const hintButton = page.getByRole('button', { name: 'Use hint (-10 points)' })
  await expect(hintButton).toHaveCount(0)
  const offTargetX = mapBounds.x + mapBounds.width * 0.95
  const offTargetY = mapBounds.y + mapBounds.height * 0.9
  await page.mouse.click(offTargetX, offTargetY)
  await expect(hintButton).toBeVisible()
  await hintButton.click()
  await expect(page.getByText(/Hint: the note is about .+ (north|northeast|east|southeast|south|southwest|west|northwest) of the clue area\. 10 points deducted\./)).toBeVisible()

  const firstClue = await page.getByText(/^Clue 1:/).textContent()
  const activeTarget = FIELD_NOTE_LOCATIONS.find(target => firstClue?.includes(target.clue))
  if (!activeTarget) throw new Error('The active clue does not match a mission location.')
  const initialCenter = await mapElement.evaluate(element => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return { x: center.x, y: center.y }
  })
  await page.getByRole('button', { name: 'Show clue area' }).click()
  await expect(page.getByText('You are viewing the clue area. The exact note is not marked.')).toBeVisible()
  await expect.poll(async () => mapElement.evaluate((element, original) => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return Math.hypot(center.x - original.x, center.y - original.y)
  }, initialCenter)).toBeGreaterThan(1000)

  const targetClickPosition = await mapElement.evaluate(async (element, target) => {
    const view = (element as HTMLElement & {
      view: {
        center: { constructor: new (properties: { x: number; y: number; spatialReference: object }) => object };
        spatialReference: object;
        goTo: (target: object, options: { zoom: number; animate: boolean }) => Promise<unknown>;
        toScreen: (point: object) => { x: number; y: number } | null;
      };
    }).view
    const earthRadius = 6_378_137
    const targetPoint = new view.center.constructor({
      x: target.longitude * earthRadius * Math.PI / 180,
      y: earthRadius * Math.log(Math.tan((90 + target.latitude) * Math.PI / 360)),
      spatialReference: view.spatialReference,
    })
    await view.goTo(targetPoint, { zoom: 12, animate: false })
    const screenPoint = view.toScreen(targetPoint)
    if (!screenPoint) throw new Error('The selected target is not visible.')
    const bounds = element.getBoundingClientRect()
    return { x: bounds.left + screenPoint.x, y: bounds.top + screenPoint.y }
  }, { longitude: activeTarget.longitude, latitude: activeTarget.latitude })
  await page.mouse.click(targetClickPosition.x, targetClickPosition.y)
  await expect(page.getByText('1 / 3', { exact: true })).toBeVisible();
  await expect(page.getByText('90', { exact: true })).toBeVisible()
  await expect(page.getByText('Field note recovered. 2 clues remaining.')).toBeVisible();

  for (const expectedCount of [2, 3]) {
    const clueText = await page.getByText(/^Clue \d:/).textContent()
    const nextTarget = FIELD_NOTE_LOCATIONS.find(target => clueText?.includes(target.clue))
    if (!nextTarget) throw new Error('The active clue does not match a mission location.')
    const nextTargetClick = await mapElement.evaluate(async (element, target) => {
      const view = (element as HTMLElement & {
        view: {
          center: { constructor: new (properties: { x: number; y: number; spatialReference: object }) => object };
          spatialReference: object;
          goTo: (target: object, options: { zoom: number; animate: boolean }) => Promise<unknown>;
          toScreen: (point: object) => { x: number; y: number } | null;
        };
      }).view
      const earthRadius = 6_378_137
      const targetPoint = new view.center.constructor({
        x: target.longitude * earthRadius * Math.PI / 180,
        y: earthRadius * Math.log(Math.tan((90 + target.latitude) * Math.PI / 360)),
        spatialReference: view.spatialReference,
      })
      await view.goTo(targetPoint, { zoom: 12, animate: false })
      const screenPoint = view.toScreen(targetPoint)
      if (!screenPoint) throw new Error('The selected target is not visible.')
      const bounds = element.getBoundingClientRect()
      return { x: bounds.left + screenPoint.x, y: bounds.top + screenPoint.y }
    }, { longitude: nextTarget.longitude, latitude: nextTarget.latitude })
    await page.mouse.click(nextTargetClick.x, nextTargetClick.y)
    await expect(page.getByLabel(`Field notes found: ${expectedCount} of 3`)).toBeVisible()
  }

  await expect(page.getByRole('heading', { name: 'Round summary' })).toBeVisible()
  await expect(page.getByTestId('summary-found')).toHaveText('3 / 3')
  await expect(page.getByTestId('summary-base')).toHaveText('300')
  await expect(page.getByTestId('summary-penalties')).toHaveText('-10')
  await expect(page.getByTestId('summary-time-bonus')).toHaveText(/\+\d+/)
  await expect(page.getByTestId('summary-total')).toHaveText(/\d+/)

  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByText('Investigation in progress', { exact: true })).toBeVisible()
})

test('theme toggle updates the document theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('refactored-training-theme', 'light'))
  await page.goto('game')

  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('the app remains usable when theme storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => { throw new DOMException('Storage blocked', 'SecurityError') },
    })
  })
  await page.goto('about')
  await expect(page.getByRole('heading', { name: 'About This Site' })).toBeVisible()
  const initialTheme = await page.locator('html').getAttribute('data-theme')
  await page.getByRole('button', { name: /Switch to (?:dark|light) mode/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', initialTheme === 'dark' ? 'light' : 'dark')
})

test('keyboard users can skip navigation to the main content', async ({ page }) => {
  await page.goto('about')
  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skipLink).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

test('mobile navigation closes on Escape and outside click', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('about')

  const menuButton = page.locator('button[aria-controls="main-nav"]')
  await menuButton.click()
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
  await expect(menuButton).toBeFocused()

  await menuButton.click()
  await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
  await page.locator('body').click({ position: { x: 1, y: 500 } })
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false')
})

test('Minesweeper reveals its guaranteed-safe opening tile', async ({ page }) => {
  await page.goto('game')

  const startingTile = page.locator('button[aria-label*="Guaranteed-safe starting cell"]')
  await expect(startingTile).toBeVisible()
  const tileIndex = await startingTile.getAttribute('data-tile-index')
  await startingTile.click()
  await expect(page.locator(`[data-tile-index="${tileIndex}"]`)).toHaveAttribute('aria-label', /revealed/)
})

test('leaderboard request failures offer retry instead of an empty state', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  let requestCount = 0
  await page.route('**/GameResults', async route => {
    requestCount++
    await route.abort()
  })
  await page.goto('leaderboard')

  const retryButton = page.getByRole('button', { name: 'Retry' })
  await expect(retryButton).toBeVisible()
  await expect(page.getByText('No wins yet.')).toHaveCount(0)
  const initialRequestCount = requestCount
  await retryButton.click()
  await expect.poll(() => requestCount).toBe(initialRequestCount + 1)
  await expect(retryButton).toBeVisible()
})

test('leaderboard retry displays results when the API recovers', async ({ page }) => {
  let apiAvailable = false
  await page.route('**/GameResults', async route => {
    if (!apiAvailable) {
      await route.fulfill({ status: 503 })
    } else {
      await route.fulfill({
        json: [{
          gameResultId: 1, playerName: 'Player', difficulty: 'Beginner', result: 'Win',
          durationSeconds: 30, boardWidth: 8, boardHeight: 8, minesCount: 10,
          movesCount: 12, score: 321, playedAtUtc: '2026-01-01T00:00:00Z',
        }],
      })
    }
  })
  await page.goto('leaderboard')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  apiAvailable = true
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('button', { name: 'Retry' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: '321' })).toBeVisible()
})

test('Minesweeper restores active and custom settings after reload', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('refactored-training-minesweeper-settings', JSON.stringify({
      rows: 16,
      cols: 16,
      mines: 40,
      draftRows: 21,
      draftCols: 15,
      draftMines: 35,
      unknownBombCount: false,
    }))
  })
  await page.goto('game')
  await expect(page.getByRole('grid')).toHaveAttribute('aria-rowcount', '16')
  await expect(page.getByRole('grid')).toHaveAttribute('aria-colcount', '16')
  await page.reload()
  await expect(page.getByRole('grid')).toHaveAttribute('aria-rowcount', '16')

  await page.getByRole('button', { name: 'Custom Game' }).click()
  await expect(page.getByLabel('Rows')).toHaveValue('21')
  await expect(page.getByLabel('Columns')).toHaveValue('15')
  await expect(page.getByRole('spinbutton', { name: 'Bombs' })).toHaveValue('35')
})

test('Serotonin Farm restores and saves progress', async ({ page }) => {
  await page.goto('about')
  await page.evaluate(() => localStorage.setItem('clickingGameSaveV2', JSON.stringify({
    points: 125, lifetime: 200, cortisol: 0,
    levels: { click: 0, cursor: 0, farm: 0, factory: 0 },
    soundEnabled: false, hapticsEnabled: false,
  })))
  await page.goto('clicking-game')
  await expect(page.getByText('Total Serotonin').locator('..').getByText('125.0')).toBeVisible()
  await page.getByRole('button', { name: 'Sound off' }).click()
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem('clickingGameSaveV2') ?? '{}').soundEnabled
  )).toBe(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sound on' })).toBeVisible()
  await expect(page.getByText('Total Serotonin').locator('..').getByText('125.0')).toBeVisible()
})

test('Serotonin Farm preserves an unreadable saved game', async ({ page }) => {
  for (const saved of ['{', '{"levels":[]}']) {
    await page.goto('about')
    await page.evaluate(value => localStorage.setItem('clickingGameSaveV2', value), saved)
    await page.goto('clicking-game')
    await expect(page.getByRole('alert')).toContainText('Saved progress could not be loaded')
    await page.getByRole('button', { name: 'Main click button' }).click()
    await expect(page.getByText('Total Serotonin').locator('..').getByText('1.0')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('clickingGameSaveV2'))).toBe(saved)
  }
})

for (const failingOperation of ['getItem', 'setItem'] as const) {
  test(`Serotonin Farm stays usable when storage ${failingOperation} fails`, async ({ page }) => {
    await page.addInitScript(operation => {
      if (operation === 'getItem') {
        const original = Storage.prototype.getItem
        Storage.prototype.getItem = function (key: string) {
          if (key === 'clickingGameSaveV2') throw new DOMException('Storage blocked', 'SecurityError')
          return original.call(this, key)
        }
      } else {
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function (key: string, value: string) {
          if (key === 'clickingGameSaveV2') throw new DOMException('Storage blocked', 'SecurityError')
          return original.call(this, key, value)
        }
      }
    }, failingOperation)
    await page.goto('clicking-game')
    await expect(page.getByRole('alert')).toContainText('Progress will not be saved in this session.')
    await page.getByRole('button', { name: 'Main click button' }).click()
    await expect(page.getByText('Total Serotonin').locator('..').getByText('1.0')).toBeVisible()
  })
}

test('primary routes fit a narrow mobile viewport without page-level horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })

  for (const route of ['about', 'game', 'leaderboard', 'styling-examples', 'clicking-game', 'table', 'spy-game']) {
    await page.goto(route)
    await expect(page.locator('main')).toBeVisible()
    const dimensions = await page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    }))
    expect(dimensions.pageWidth, `${route} page width`).toBeLessThanOrEqual(dimensions.viewportWidth)
  }
})

test('styling playground controls and motion examples remain usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 })
  await page.goto('styling-examples')

  const viewModes = page.getByRole('group', { name: 'View mode examples' })
  await viewModes.getByRole('button', { name: 'List' }).click()
  await expect(viewModes.getByRole('button', { name: 'List' })).toHaveAttribute('aria-pressed', 'true')
  await expect(viewModes.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'false')

  const motionTile = page.getByTitle('Rotational loader')
  const initialHeight = await motionTile.evaluate(element => element.getBoundingClientRect().height)
  await page.getByLabel('Compact mode').check()
  await expect.poll(() => motionTile.evaluate(element => element.getBoundingClientRect().height)).toBeLessThan(initialHeight)

  const ring = motionTile.locator('div')
  const coolColor = await ring.evaluate(element => getComputedStyle(element).borderTopColor)
  await page.getByLabel('Warm palette loaders').check()
  await expect.poll(() => ring.evaluate(element => getComputedStyle(element).borderTopColor)).not.toBe(coolColor)

  const speed = page.getByRole('slider', { name: 'Animation speed' })
  expect(await speed.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(160)
  await speed.fill('1.5')
  await expect(page.getByText('1.5x', { exact: true })).toBeVisible()
  await expect(ring).toHaveCSS('animation-duration', '0.73s')
  await speed.focus()
  await page.keyboard.press('Home')
  await expect(speed).toHaveValue('0.6')
  await expect(speed).toHaveAttribute('aria-valuetext', '0.6 times speed')
  await expect(ring).toHaveCSS('animation-duration', '1.83s')
  await page.keyboard.press('End')
  await expect(speed).toHaveValue('1.8')
  await expect(ring).toHaveCSS('animation-duration', '0.61s')
  await page.getByRole('button', { name: 'Reset speed' }).click()
  await expect(speed).toHaveValue('1')
  await expect(page.getByRole('button', { name: 'Reset speed' })).toBeDisabled()
  await page.getByTitle('Pulsing tile loader').scrollIntoViewIfNeeded()
  await expect(page.getByTitle('Pulsing tile loader')).toBeInViewport()
})

test('showcase panel labels meet small-text contrast in both themes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('refactored-training-theme', 'light'))
  await page.goto('styling-examples')

  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const labels = page.locator('p').filter({ hasText: /^0[1-4] \/ / })
    await expect(labels).toHaveCount(4)
    const contrasts = await labels.evaluateAll(elements => elements.map(element => {
      const panel = element.closest('article, section')
      if (!panel) throw new Error('Panel label has no panel.')
      const luminance = (color: string) => {
        const channels = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/)
        if (!channels) throw new Error(`Unexpected color: ${color}`)
        const linear = channels.slice(1).map(value => {
          const channel = Number(value) / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
      }
      const text = luminance(getComputedStyle(element).color)
      const background = luminance(getComputedStyle(panel).backgroundColor)
      return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05)
    }))
    for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(4.5)
    if (theme === 'light') await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  }
})

for (const badgeName of ['Draft', 'Review']) {
test(`${badgeName} badge meets small-text contrast in both themes`, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('refactored-training-theme', 'light'))
  await page.goto('styling-examples')
  const badge = page.getByText(badgeName, { exact: true })

  for (const theme of ['light', 'dark']) {
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.mouse.move(0, 0)
    const contrast = () => badge.evaluate(element => {
      const wrapper = element.closest('table')?.parentElement
      if (!wrapper) throw new Error('Badge has no table wrapper.')
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas is unavailable.')
      const layers: Element[] = []
      for (let node: Element | null = element; node; node = node.parentElement) {
        layers.push(node)
        if (node === wrapper) break
      }
      for (const layer of layers.reverse()) {
        context.fillStyle = getComputedStyle(layer).backgroundColor
        context.fillRect(0, 0, 1, 1)
      }
      const background = context.getImageData(0, 0, 1, 1).data
      context.clearRect(0, 0, 1, 1)
      context.fillStyle = getComputedStyle(element).color
      context.fillRect(0, 0, 1, 1)
      const text = context.getImageData(0, 0, 1, 1).data
      const luminance = (color: Uint8ClampedArray) => {
        const linear = Array.from(color.slice(0, 3), value => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
      }
      const foreground = luminance(text)
      const backdrop = luminance(background)
      return (Math.max(foreground, backdrop) + 0.05) / (Math.min(foreground, backdrop) + 0.05)
    })
    expect(await contrast()).toBeGreaterThanOrEqual(4.5)
    await badge.hover()
    expect(await contrast()).toBeGreaterThanOrEqual(4.5)
    if (theme === 'light') await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  }
})
}

test('motion lab previews a selected study and pauses every animation', async ({ page }) => {
  await page.goto('styling-examples')
  const lab = page.getByRole('region', { name: 'Motion Lab' })
  const dots = lab.getByRole('button', { name: 'Dots' })
  await dots.click()
  await expect(dots).toHaveAttribute('aria-pressed', 'true')
  await expect(lab.getByRole('heading', { name: 'Dots', exact: true })).toBeVisible()
  await expect(lab.getByRole('button', { name: 'Ring', exact: true })).toHaveAttribute('aria-pressed', 'false')

  await lab.getByRole('button', { name: 'Pause animations' }).click()
  await expect.poll(() => dots.locator('div span').first().evaluate(element => getComputedStyle(element).animationPlayState)).toBe('paused')
  const sweep = lab.getByRole('button', { name: 'Sweep' }).locator('div')
  await expect.poll(() => sweep.evaluate(element => getComputedStyle(element, '::before').animationPlayState)).toBe('paused')
  await lab.getByRole('button', { name: 'Resume animations' }).click()
  await expect.poll(() => dots.locator('div span').first().evaluate(element => getComputedStyle(element).animationPlayState)).toBe('running')

  const tiles = lab.getByRole('button', { name: 'Tiles' })
  await tiles.click()
  await expect(tiles).toHaveAttribute('aria-pressed', 'true')
  await expect(lab.getByRole('heading', { name: 'Tiles', exact: true })).toBeVisible()
  await expect(tiles.locator('div span')).toHaveCount(4)
})

test('motion lab respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('styling-examples')
  const lab = page.getByRole('region', { name: 'Motion Lab' })
  await expect(lab.getByText('Animations are turned off to respect your reduced-motion preference.')).toBeVisible()
  await expect(lab.getByRole('button', { name: 'Ring', exact: true }).locator('div')).toHaveCSS('animation-name', 'none')
  await expect(lab.getByRole('button', { name: 'Tiles' }).locator('div span').first()).toHaveCSS('animation-name', 'none')
})

test('Bergen region pack selects Bergen clues and recenters the map', async ({ page }) => {
  await page.goto('./')
  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
  })
  const initialCenter = await mapElement.evaluate(element => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return { x: center.x, y: center.y }
  })

  await page.getByLabel('Region').selectOption('bergen')
  await expect(page.getByText('Field Investigator / Bergen / Mission 01')).toBeVisible()
  await expect.poll(async () => mapElement.evaluate((element, original) => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return Math.hypot(center.x - original.x, center.y - original.y)
  }, initialCenter)).toBeGreaterThan(1000)
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const firstClue = await page.getByText(/^Clue 1:/).textContent()
  expect(FIELD_NOTE_LOCATION_PACKS.bergen.locations.some(target => firstClue?.includes(target.clue))).toBe(true)
})

test('tutorial teaches a miss, distance feedback, and a recovered marker', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start tutorial' }).click()
  await expect(page.getByText(/Tutorial step 1 of 3:/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start tutorial' })).toHaveCount(0)

  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
  })
  const mapBounds = await mapElement.boundingBox()
  if (!mapBounds) throw new Error('The map is not visible.')
  await page.mouse.click(mapBounds.x + mapBounds.width * 0.95, mapBounds.y + mapBounds.height * 0.9)
  await expect(page.getByText(/Tutorial step 2 of 3: use the distance feedback/)).toBeVisible()
  await expect(page.getByText(/The closest remaining field note is/)).toBeVisible()

  const clueText = await page.getByText(/^Clue 1:/).textContent()
  const activeTarget = FIELD_NOTE_LOCATIONS.find(target => clueText?.includes(target.clue))
  if (!activeTarget) throw new Error('The tutorial clue does not match a location.')
  const targetClickPosition = await mapElement.evaluate(async (element, target) => {
    const view = (element as HTMLElement & {
      view: {
        center: { constructor: new (properties: { x: number; y: number; spatialReference: object }) => object };
        spatialReference: object;
        goTo: (target: object, options: { zoom: number }) => Promise<unknown>;
        toScreen: (point: object) => { x: number; y: number } | null;
      };
    }).view
    const earthRadius = 6_378_137
    const targetPoint = new view.center.constructor({
      x: target.longitude * earthRadius * Math.PI / 180,
      y: earthRadius * Math.log(Math.tan((90 + target.latitude) * Math.PI / 360)),
      spatialReference: view.spatialReference,
    })
    await view.goTo(targetPoint, { zoom: 12 })
    const screenPoint = view.toScreen(targetPoint)
    if (!screenPoint) throw new Error('The tutorial target is not visible.')
    const bounds = element.getBoundingClientRect()
    return { x: bounds.left + screenPoint.x, y: bounds.top + screenPoint.y }
  }, { longitude: activeTarget.longitude, latitude: activeTarget.latitude })
  await page.mouse.click(targetClickPosition.x, targetClickPosition.y)
  await expect(page.getByText('Tutorial complete: you followed a clue, used distance feedback, and recovered the marker.')).toBeVisible()
  await expect(page.getByTestId('summary-found')).toHaveText('1 / 1')
})

test('Give up reveals notes, advances clues, and finishes the round with penalties', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const giveUpButton = page.getByRole('button', { name: 'Give up and show (-50 points)' })
  await expect(giveUpButton).toBeVisible()

  await giveUpButton.click()
  await expect(page.getByText(/^Clue 2:/)).toBeVisible()
  await expect(page.getByLabel('Field notes found: 0 of 3')).toBeVisible()
  await expect(page.getByText('Note revealed. 2 clues remain. 50 points deducted.')).toBeVisible()
  await giveUpButton.click()
  await expect(page.getByText(/^Clue 3:/)).toBeVisible()
  await giveUpButton.click()

  await expect(page.getByRole('heading', { name: 'Round summary' })).toBeVisible()
  await expect(page.getByTestId('summary-found')).toHaveText('0 / 3')
  await expect(page.getByTestId('summary-given-up')).toHaveText('3')
  await expect(page.getByTestId('summary-penalties')).toHaveText('-150')
})

test('replaying selects a different set of three locations', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const giveUpButton = page.getByRole('button', { name: 'Give up and show (-50 points)' })
  const firstRoundIds: string[] = []

  for (let index = 0; index < 3; index++) {
    const clueText = await page.getByText(/^Clue \d:/).textContent()
    const target = FIELD_NOTE_LOCATIONS.find(location => clueText?.includes(location.clue))
    if (!target) throw new Error('The clue does not match a location.')
    firstRoundIds.push(target.id)
    await giveUpButton.click()
    if (index < 2) await expect(page.getByText(new RegExp(`^Clue ${index + 2}:`))).toBeVisible()
  }

  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible()
  await page.getByRole('button', { name: 'Play again' }).click()
  const secondRoundIds: string[] = []

  for (let index = 0; index < 3; index++) {
    const clueText = await page.getByText(/^Clue \d:/).textContent()
    const target = FIELD_NOTE_LOCATIONS.find(location => clueText?.includes(location.clue))
    if (!target) throw new Error('The replay clue does not match a location.')
    secondRoundIds.push(target.id)
    await giveUpButton.click()
    if (index < 2) await expect(page.getByText(new RegExp(`^Clue ${index + 2}:`))).toBeVisible()
  }

  expect([...secondRoundIds].sort()).not.toEqual([...firstRoundIds].sort())
})

test('click pulse respects reduced-motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await page.addStyleTag({
    content: '[data-testid="map-click-pulse"], [data-testid="map-click-pulse"]::before, [data-testid="map-click-pulse"]::after { animation-play-state: paused !important; }',
  })
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
  })
  const mapBounds = await mapElement.boundingBox()
  if (!mapBounds) throw new Error('The map is not visible.')
  await page.mouse.click(mapBounds.x + mapBounds.width * 0.95, mapBounds.y + mapBounds.height * 0.9)

  const clickPulse = page.getByTestId('map-click-pulse')
  await expect(clickPulse).toBeVisible()
  const durationSeconds = await clickPulse.evaluate(element =>
    Number.parseFloat(getComputedStyle(element).animationDuration)
  )
  expect(durationSeconds).toBeLessThanOrEqual(0.001)
})

test('keyboard map controls pan and submit a map-center guess', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
  })
  const originalCenter = await mapElement.evaluate(element => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return { x: center.x, y: center.y }
  })

  const panNorthButton = page.getByRole('button', { name: 'Pan map north' })
  await panNorthButton.focus()
  await page.keyboard.press('Enter')
  await expect.poll(async () => mapElement.evaluate((element, original) => {
    const center = (element as HTMLElement & { view: { center: { x: number; y: number } } }).view.center
    return Math.hypot(center.x - original.x, center.y - original.y)
  }, originalCenter)).toBeGreaterThan(1000)

  const clueText = await page.getByText(/^Clue 1:/).textContent()
  const target = FIELD_NOTE_LOCATIONS.find(item => clueText?.includes(item.clue))
  if (!target) throw new Error('The active clue does not match a location.')
  await mapElement.evaluate(async (element, location) => {
    const view = (element as HTMLElement & {
      view: {
        center: { constructor: new (properties: { x: number; y: number; spatialReference: object }) => object };
        spatialReference: object;
        goTo: (target: object, options: { zoom: number }) => Promise<unknown>;
      };
    }).view
    const earthRadius = 6_378_137
    const targetPoint = new view.center.constructor({
      x: location.longitude * earthRadius * Math.PI / 180,
      y: earthRadius * Math.log(Math.tan((90 + location.latitude) * Math.PI / 360)),
      spatialReference: view.spatialReference,
    })
    await view.goTo(targetPoint, { zoom: 12 })
  }, { longitude: target.longitude, latitude: target.latitude })

  const checkCenterButton = page.getByRole('button', { name: 'Check map center' })
  await checkCenterButton.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Field notes found: 1 of 3')).toBeVisible()
})

test('zoomed-out center guesses must still be geographically close to the active note', async ({ page }) => {
  await page.goto('./')
  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
  })
  await expect(page.getByText('Loading map...')).toHaveCount(0)
  await page.getByRole('radio', { name: 'Expert' }).check()
  await page.getByRole('button', { name: 'Start investigation' }).click()
  const clueText = await page.getByText(/^Clue 1:/).textContent()
  const target = FIELD_NOTE_LOCATIONS.find(item => clueText?.includes(item.clue))
  if (!target) throw new Error('The active clue does not match a location.')

  const goToCenter = async (longitude: number, latitude: number) => {
    await mapElement.evaluate(async (element, center) => {
      const view = (element as HTMLElement & {
        view: { goTo: (target: object, options: object) => Promise<unknown> };
      }).view
      await view.goTo({ center, zoom: 6 }, { animate: false })
    }, [longitude, latitude])
  }

  const center = FIELD_NOTE_LOCATION_PACKS.oslofjord.center
  await goToCenter(center.longitude, center.latitude)
  const checkCenter = page.getByRole('button', { name: 'Check map center' })
  for (let attempt = 0; attempt < 3; attempt++) {
    await checkCenter.click()
    await expect(page.getByLabel('Field notes found: 0 of 3')).toBeVisible()
    await expect(page.getByText(/^Clue 1:/)).toBeVisible()
    await expect(page.getByText(/No field note here\./)).toBeVisible()
  }

  await goToCenter(target.longitude, target.latitude)
  await checkCenter.click()
  await expect(page.getByLabel('Field notes found: 1 of 3')).toBeVisible()
})

test('mission controls remain reachable on a short narrow viewport at high zoom', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await page.goto('./')
  const mapElement = page.locator('arcgis-map')
  await mapElement.evaluate(async element => {
    await (element as HTMLElement & { viewOnReady: () => Promise<void> }).viewOnReady()
    await (element as HTMLElement & { view: { goTo: (target: object) => Promise<unknown> } }).view.goTo({ zoom: 18 })
  })

  const missionPanel = page.getByRole('region', { name: 'The missing field notes' })
  const bounds = await missionPanel.boundingBox()
  if (!bounds) throw new Error('The mission panel is not visible.')
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(600)

  const overflowY = await missionPanel.evaluate(element => getComputedStyle(element).overflowY)
  expect(overflowY).toBe('auto')
  await missionPanel.evaluate(element => { element.scrollTop = element.scrollHeight })
  await expect(page.getByRole('button', { name: 'Start investigation' })).toBeInViewport()
})