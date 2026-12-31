// Offline smoke test. Point NODE_PATH at the local Playwright installation.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const assert = require('node:assert/strict')
const html = join(__dirname, '../本地试玩/墨卷修仙录.html')

// Test-only fixture, loaded in memory after smoke testing the unmodified file.
// Advance the real engine at 60 Hz. Only supply joystick input, never change
// health, enemy timers or quest flags. UI decisions are still clicked on screen.
function storyFixture() {
  const marker = 'ReactDOM.createRoot(document.getElementById'
  const source = readFileSync(html, 'utf8')
  assert.ok(source.includes(marker))
  assert.ok(!source.includes('window.advanceStory'))
  return source.replace(marker, `
    const engine = require('game/engine')
    const steer = (${require('./oil-player.cjs')})(engine,require('game/oil-boss').OIL_BELLS)
    const tick = engine.updateGame
    let current
    engine.updateGame = (game, ms) => {
      current = game
      tick(game, ms)
    }
    window.advanceStory = target => {
      const s = current
      if (!s?.oil) return null
      if (target === 'victory') {
        if (s.oil.stage !== 'boss') throw Error('Expected a live boss')
        target = 220
      }
      for (let i = 0; i < 12000 && s.time < target && s.status === 'playing'; i++) {
        steer(s)
        tick(s, 1000 / 60)
      }
      return { status: s.status, stage: s.oil.stage, level: s.level, seconds: s.time }
    }
  ` + marker)
}

async function verify(browser, viewport, hasTouch) {
  const page = await browser.newPage({ offline: true, hasTouch, viewport })
  const errors = []
  page.on('request', request => {
    if (!/^(file:|data:)/.test(request.url())) errors.push(request.url().slice(0, 140))
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', msg => {
    if (['error', 'warning'].includes(msg.type())) errors.push(msg.text().slice(0, 300))
  })
  page.setDefaultTimeout(6000)
  const click = selector => hasTouch ? page.locator(selector).tap() : page.locator(selector).click()
  const shown = selector => page.locator(selector).waitFor({ state: 'visible' })
  const text = selector => page.locator(selector).innerText()
  const shot = async name => {
    if (!process.env.PREVIEW_SCREENSHOTS) return
    await page.waitForTimeout(220)
    await page.locator('#game').screenshot({ path: join(__dirname, '.tmp', viewport.width + '-' + name + '.png') })
  }
  try {
    await page.goto(pathToFileURL(html).href)
    await shown('.deck-stage')
    await page.evaluate(() => Promise.all([...document.images].map(img => img.decode())))
    await shot('menu')
    assert.match(await text('.deck-name'), /剑修/)
    await click('.beast-bookmark')
    await shown('.beast-reader')
    await page.locator('.beast-sheet').evaluate(el => el.decode())
    for (const [tab,name] of ['狡','肥遗','朱厌','毕方','夔'].entries()) {
      await click('.beast-tab:nth-child(' + (tab+1) + ')')
      const ranks = page.locator('.beast-rank')
      assert.equal(await ranks.count(),tab===4?1:2)
      for (let rank=0;rank<(tab===4?1:2);rank++) {
        await click('.beast-rank:nth-child(' + (rank+1) + ')')
        assert.ok((await text('.beast-name')).replace(/\s/g,'').includes(name))
        assert.equal(await page.locator('.beast-detail').count(),3)
        assert.ok(await page.locator('.beast-sheet').evaluate(el=>el.naturalWidth===1056))
        assert.ok(await page.locator('.beast-reader').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
        if ((tab===0 && rank===0) || (tab===2 && rank===1) || tab===4) await shot('beast'+tab)
      }
    }
    await click('.beast-close')
    assert.match(await text('.deck-name'), /剑修/)
    await click('.oil-bookmark')
    await shown('.oil-reader')
    assert.match(await text('.oil-reader'), /尚未读到此结局/)
    await shot('book')
    await click('.oil-actions .primary')
    await click('.oil-entry:first-child')
    await shown('.oil-reader')
    assert.match(await text('.oil-reader'), /小次山上多白玉，山下多赤铜/)
    assert.match(await text('.oil-reader'), /折锋/)
    await shot('intro')
    await click('.oil-links .oil-link:first-child')
    await shown('.oil-reader')
    assert.match(await text('.oil-reader'), /许伯/)
    await shot('account')
    const ledgerSpace = await page.locator('.oil-reader').evaluate(reader => {
      reader.scrollTop = reader.scrollHeight
      const last = Array.from(reader.querySelectorAll('.oil-narration')).at(-1)
      return reader.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom
    })
    assert.ok(ledgerSpace >= 1.55 * await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)),
      'Final line of the ledger must scroll fully above the paper fade')
    await shot('account-end')
    await click('.oil-actions .primary')
    await click('.oil-links .oil-link:last-child')
    await click('.deck-turn:last-child')
    await page.waitForTimeout(550)
    assert.match(await text('.deck-name'), /毒修/)
    await click('.oil-entry:last-child')
    await shown('.touch-tip')
    const canvas = page.locator('canvas')
    assert.deepEqual(await canvas.evaluate(el => [el.width, el.height]), [720, 1440])
    const rect = await canvas.boundingBox()
    const x = rect.x + rect.width * 0.3, y = rect.y + rect.height * 0.72
    const session = hasTouch ? await page.context().newCDPSession(page) : null
    const drag = async (phase, offset = 0) => {
      if (hasTouch) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touch' + phase, touchPoints: phase === 'End' ? [] : [{ x: x + offset, y, id: 1 }],
        })
      } else if (phase === 'Start') {
        await page.mouse.move(x, y)
        await page.mouse.down()
      } else if (phase === 'Move') await page.mouse.move(x + offset, y, { steps: 5 })
      else await page.mouse.up()
    }
    await drag('Start')
    await drag('Move', 65)
    await page.locator('.touch-tip').waitFor({ state: 'hidden', timeout: 1300 })
    await shot('battle')
    await drag('End')
    await click('.pause-hit')
    await shown('.paper-panel')
    assert.match(await text('.paper-panel'), /静心调息/)
    await page.waitForTimeout(250)
    await shot('pause')
    await click('.beast-link')
    await shown('.beast-reader')
    await click('.beast-close')
    assert.match(await text('.paper-panel'), /静心调息/)
    await click('.primary')
    await page.locator('.paper-panel').waitFor({ state: 'hidden' })
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await shown('.paper-panel')
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.locator('.paper-panel').waitFor({ state: 'hidden' })
    await page.reload()
    await shown('.deck-stage')
    assert.equal(await page.locator('.oil-entry:last-child').evaluate(el => el.classList.contains('oil-unselected')), false)
    await click('.oil-entry:first-child')
    await click('.oil-actions .primary')
    await shown('.oil-task')
    await shot('mine')
    await click('.pause-hit')
    await shown('.oil-paper')
    await shot('mine-pause')
    await click('.beast-link')
    await shown('.beast-reader')
    await click('.beast-close')
    await shown('.oil-paper')
    await click('.oil-reader .oil-links .oil-link:last-child')
    assert.match(await text('.oil-reader'), /撞击短顿.*关/)
    await click('.oil-actions .oil-links .oil-link:last-child')
    await click('.oil-actions .oil-link')
    await shown('.deck-stage')
    await page.reload()
    await click('.oil-skip')
    await shown('.oil-task')
    await click('.pause-hit')
    await shown('.oil-paper')
    assert.match(await text('.oil-reader'), /撞击短顿.*关/)

    await page.setContent(storyFixture())
    const advance = target => page.evaluate(t => window.advanceStory(t), target)
    for (const ending of ['pass', 'save']) {
      await click('.oil-skip')
      await shown('.oil-task')
      await page.waitForFunction(() => window.advanceStory(0)?.stage === 'mine')
      for (let level = 2; level <= 4; level++) {
        const snapshot = await advance(72)
        assert.equal(snapshot.level, level)
        assert.equal(snapshot.status, 'levelup')
        await shown('.oil-card:last-child')
        assert.equal(await page.locator('.oil-card').count(), 3)
        if (ending === 'pass') {
          await shot('level' + level)
          await click('.oil-actions .oil-link')
          await page.locator('.oil-detail').first().waitFor()
          await shot('detail' + level)
        }
        await click('.oil-card:last-child')
        await page.locator('.oil-card').first().waitFor({ state: 'hidden' })
        if (ending === 'pass' && level === 2 && snapshot.seconds < 16) {
          await advance(14)
          await shot('trial')
        }
      }
      assert.equal((await advance(72)).stage, 'boss')
      await shown('.oil-target')
      if (ending === 'pass') await shot('boss')
      assert.equal((await advance('victory')).status, 'choice')
      await shown('.oil-fork')
      if (ending === 'pass') await shot('choice')
      await click(ending === 'pass' ? '.oil-decision:last-child' : '.oil-decision:first-child')
      if (ending === 'save') {
        await shown('.oil-target')
        await shot('guard')
        assert.equal((await advance(245)).status, 'ending')
      }
      await page.getByText(ending === 'pass' ? '一日山门' : '井口有灯', { exact: true }).waitFor()
      await shot(ending)
      await click('.oil-actions .primary')
      await shown('.deck-stage')
    }
    // Reload from disk without the fixture. Both completed entries should persist.
    await page.goto(pathToFileURL(html).href)
    await shown('.deck-stage')
    assert.equal(await page.evaluate(() => typeof window.advanceStory), 'undefined')
    assert.match(await text('.oil-bookmark'), /2\/2/)
    await click('.oil-bookmark')
    await shown('.oil-reader')
    await shot('completed')
    for (const title of ['一日山门', '井口有灯']) {
      const entry = page.locator('.oil-index').filter({ hasText: title })
      if (hasTouch) await entry.tap()
      else await entry.click()
      assert.equal(await text('.panel-title'), title)
      assert.match(await text('.oil-reader'), /战后.*过秤/)
      await click('.oil-actions .primary')
      await shown('.oil-index:first-child')
    }
    // Old saves contain literal strings. Display new place names without rewriting the stored notes.
    const legacy = ['铁砂足秤。笼底忽然响了三声。','井里一声咳嗽，流波夔独足踏地。','留在账簿中的另一笔。']
    await page.evaluate(lines => localStorage.setItem('mojuan.oil.v1.save', JSON.stringify(lines)), legacy)
    await page.reload()
    await shown('.oil-bookmark')
    await click('.oil-bookmark')
    await page.locator('.oil-index').filter({hasText:'井口有灯'}).click()
    const notes = await text('.oil-reader')
    assert.match(notes, /赤铜砂足秤/)
    assert.match(notes, /井水映出东海流波山/)
    assert.doesNotMatch(notes, /铁砂足秤|西井/)
    assert.ok(notes.includes(legacy[2]))
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mojuan.oil.v1.save'))), legacy)
    assert.deepEqual(errors, [])
    console.log(viewport, hasTouch ? 'touch' : 'mouse', 'OK')
  } catch (error) {
    console.error(errors, await text('body'))
    throw error
  } finally { await page.close() }
}

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args: ['--disable-background-networking', '--disable-component-update', '--disable-sync'],
  })
  try {
    await Promise.all([
      verify(browser, { width: 1280, height: 800 }, false),
      verify(browser, { width: 375, height: 667 }, true),
    ])
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
