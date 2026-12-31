// node tests/record-map.cjs — capture the offline page, including the React HUD.
const assert = require('node:assert/strict')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { chromium } = require('playwright')
const sharp = require('sharp')

const html = join(__dirname, '../本地试玩/墨卷修仙录.html')
const output = join(__dirname, '../墨卷修仙录-美术与验收/山海舆图/move.webp')
const width = 360, height = 720, fps = 20, count = 90

// Inject only in memory. Keep the page's render loop and advance the simulation
// on demand so that the time spent reading screenshots never changes the flight.
function recording() {
  const engine = require('game/engine')
  const { updateGame, drawGame, setStickStart, setStickMove } = engine
  let state
  engine.updateGame = s => { state = s }
  engine.drawGame = (ctx, s, art) => {
    drawGame(ctx, s, art)
    if (state === s && s.status === 'playing' && art?.beast && art.walker && art.blade &&
        art.treasure && art.meadow && art.scenery) window.mapReady = true
  }
  window.fly = async ticks => {
    const s = state
    if (s.oil || s.status !== 'playing') throw Error('Expected an active endless battle')
    if (!s.stick.active) setStickStart(s, 72, 608, 1)
    for (let i = 0; i < ticks; i++) {
      const turn = Math.max(0, Math.min(1, (s.time - 2.05) / .4))
      const angle = -Math.PI / 4 * turn
      setStickMove(s, 72 + 42 * Math.cos(angle), 608 + 42 * Math.sin(angle))
      updateGame(s, 1000 / 60)
    }
    await new Promise(requestAnimationFrame)
    return [s.player.x, s.player.y, s.time]
  }
}

async function capture() {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync'],
  })
  try {
    const page = await browser.newPage({ offline: true, viewport: { width, height }, hasTouch: true, deviceScaleFactor: 2 })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const marker = 'ReactDOM.createRoot(document.getElementById'
    const source = readFileSync(html, 'utf8')
    assert.ok(source.includes(marker))
    await page.setContent(source.replace(marker, () => '(' + recording + ')();\n' + marker))
    await page.locator('.oil-entry:last-child').tap()
    await page.waitForFunction(() => window.mapReady)
    await page.locator('.hud .portraits').evaluate(img => img.decode())
    const frames = []
    let lastX = width / 2, lastY = height / 2
    for (let i = 0; i < count; i++) {
      const [x, y, time] = await page.evaluate(n => window.fly(n), 60 / fps)
      assert.ok(Math.abs(time - (i + 1) / fps) < 1e-6)
      assert.ok(x > lastX && (time < 2 ? y === lastY : time < 2.5 || y < lastY))
      lastX = x
      lastY = y
      if (!i) await page.locator('.touch-tip').waitFor({ state: 'hidden' })
      const shot = await page.screenshot()
      frames.push(await sharp(shot).resize(width, height).removeAlpha().raw().toBuffer())
    }
    assert.equal(await page.locator('.timer').innerText(), '00:04')
    assert.deepEqual(errors, [])
    console.log('End position', lastX, lastY)
    return frames
  } finally { await browser.close() }
}

async function run() {
  const frames = await capture()
  const delay = Array(count).fill(1000 / fps)
  const raw = { width, height: height * count, pageHeight: height, channels: 3 }
  const webp = await sharp(Buffer.concat(frames), { raw })
    .webp({ quality: 86, effort: 4, delay, loop: 0 }).toBuffer()
  const meta = await sharp(webp, { animated: true }).metadata()
  assert.deepEqual([meta.width, meta.pageHeight, meta.pages, meta.loop], [width, height, count, 0])
  assert.deepEqual(meta.delay, delay)
  writeFileSync(output, webp)
  console.log(output, width, height, count, 'frames', fps, 'fps', webp.length, 'bytes')
}
run().catch(error => { console.error(error); process.exitCode = 1 })
