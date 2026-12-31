// Run after build-local.mjs with the same NODE_PATH and EDGE_PATH as check-local.cjs.
const { chromium } = require('playwright')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const assert = require('node:assert/strict')

// In-memory only. Hold the game at the same moment for each screen, then
// fast-forward the actual combat loop. Leave rendering and HUD updates intact.
function fixture() {
  const engine = require('game/engine')
  const tick = engine.updateGame
  const draw = engine.drawGame
  let current, seed = 42
  function stepUntil(done) {
    const random = Math.random
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    try {
      for (let i = 0; i < 18000 && !done(current); i++) {
        if (current.status === 'levelup') engine.applyUpgrade(current, current.upgrades[0].id)
        if (current.status !== 'playing') break
        tick(current, 1000 / 60)
      }
    } finally { Math.random = random }
  }
  engine.updateGame = state => {
    current = state
    if (state.time === 0) stepUntil(s => s.time >= 2)
  }
  engine.drawGame = (ctx, state, art) => {
    draw(ctx, state, art)
    if (art?.walker && art.beast && art.meadow && art.scenery && state.time >= 2)
      window.drawnMode = state.oil ? 'oil' : 'endless'
  }
  window.advanceUI = status => {
    stepUntil(s => s.status === status)
    return current.status
  }
}

// Check the actual lines, including those below the fold of a vertical reader.
// Sprite sheets and decorative borders intentionally extend beyond their boxes.
function textOverflows(root) {
  const failures = new Set()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const label = node.textContent.trim()
    const element = node.parentElement
    if (!label || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    range.selectNodeContents(node)
    const lines = [...range.getClientRects()].filter(r => r.width && r.height)
    for (let box = element; box; box = box.parentElement) {
      const style = getComputedStyle(box)
      if (style.display === 'inline' || style.display === 'contents') continue
      if (box !== element && box !== root && style.overflowX === 'visible' && box.role !== 'button') continue
      const { left, right } = box.getBoundingClientRect()
      const excess = Math.max(...lines.map(line => Math.max(left - line.left, line.right - right)))
      if (excess > 1) {
        failures.add(`"${label.slice(0, 32)}" exceeds ${box.className || box.id} by ${excess.toFixed(1)}px`)
        break
      }
      if (box === root) break
    }
  }
  return [...failures]
}

async function verify(browser, html, width, height) {
  const size = width + 'x' + height
  const folder = join(__dirname, '.tmp', 'ui-' + size)
  const page = await browser.newPage({ viewport: { width, height }, offline: true, hasTouch: true })
  page.setDefaultTimeout(6000)
  const issues = []
  page.on('pageerror', error => issues.push(error.message))
  const tap = selector => page.locator(selector).tap()
  const capture = async (name, selector) => {
    await page.locator(selector).first().waitFor()
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    const game = page.locator('#game')
    await game.screenshot({ path: join(folder, name + '.png'), animations: 'disabled' })
    for (const problem of await game.evaluate(textOverflows)) issues.push(name + ' ' + problem)
  }
  const battle = async mode => {
    await page.waitForFunction(m => window.drawnMode === m, mode)
    await capture(mode, mode === 'oil' ? '.oil-task' : '.hud')
    await tap('.pause-hit')
    await capture(mode + '-pause', '.paper-panel .primary')
  }
  const advance = async status => {
    assert.equal(await page.evaluate(target => window.advanceUI(target), status), status)
  }
  try {
    await page.setContent(html)
    await capture('menu', '.deck-stage')
    await tap('.beast-bookmark')
    await capture('beasts', '.beast-reader')
    await tap('.beast-close')
    await tap('.oil-entry:last-child')
    await battle('endless')
    await tap('.primary')
    await advance('levelup')
    await capture('levelup', '.upgrade')
    assert.equal(await page.locator('.upgrade').count(), 3)
    await page.locator('.upgrade').first().tap()
    await advance('gameover')
    await capture('gameover', '.paper-panel .primary')
    await tap('.secondary')
    await tap('.oil-entry:first-child')
    await capture('intro', '.oil-reader')
    await tap('.oil-actions .primary')
    await battle('oil')
    assert.deepEqual(issues, [], size + '\n' + issues.join('\n'))
    console.log(size, 'OK', folder)
  } finally { await page.close() }
}

async function run() {
  const source = readFileSync(join(__dirname, '../本地试玩/墨卷修仙录.html'), 'utf8')
  const marker = 'ReactDOM.createRoot(document.getElementById'
  assert.ok(source.includes(marker))
  const html = source.replace(marker, () => '(' + fixture.toString() + ')();\n' + marker)
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync'],
  })
  try {
    const sizes = [[320, 568], [375, 812], [414, 736]]
    const results = await Promise.allSettled(sizes.map(([w, h]) => verify(browser, html, w, h)))
    for (const [i, result] of results.entries()) {
      if (result.status === 'rejected') {
        console.error(sizes[i], result.reason)
        process.exitCode = 1
      }
    }
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
