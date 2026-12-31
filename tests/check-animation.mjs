// node --test tests/check-animation.mjs (Node 24)
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({ resolve(specifier, context, next) {
  if (specifier.startsWith('.') && context.parentURL) {
    const ts = new URL(specifier + '.ts', context.parentURL)
    if (existsSync(ts)) return next(ts.href, context)
  }
  return next(specifier, context)
} })

const { createGameState, startGame, startOil, setStickStart, setStickMove, setStickEnd, updateGame } =
  await import('../mojuan-xiuxian/src/game/engine.ts')
const { drawFoe } = await import('../mojuan-xiuxian/src/game/foes.ts')
const { drawMine } = await import('../mojuan-xiuxian/src/game/oil-field.ts')
const { drawCultivator } = await import('../mojuan-xiuxian/src/game/field.ts')

function canvas(overrides = {}) {
  const noop = () => {}
  const gradient = () => ({ addColorStop: noop })
  return new Proxy({ globalAlpha: 1, createRadialGradient: gradient, createLinearGradient: gradient, ...overrides },
    { get: (obj, key) => obj[key] ?? noop })
}

for (const hz of [30, 60, 90, 120]) {
  test(`八向在边界微颤时保持稳定，主动转向与重新按下立即响应 · ${hz} Hz`, () => {
    for (let dir = 0; dir < 8; dir++) {
      const s = createGameState()
      startGame(s, 'sword')
      const p = s.player
      function push(deg, expected) {
        const angle = (dir * 45 + deg) * Math.PI / 180
        setStickMove(s, 100 + 40 * Math.cos(angle), 440 + 40 * Math.sin(angle))
        updateGame(s, 1000 / hz)
        assert.equal(p.heading, expected % 8)
        const a = expected * Math.PI / 4
        assert.ok(Math.hypot(p.dirX - Math.cos(a), p.dirY - Math.sin(a)) < 1e-6)
      }
      setStickStart(s, 100, 440)
      push(0, dir)
      for (let i = 0; i < hz / 3; i++) push(i % 2 ? 21 : 24, dir)
      push(-90, dir + 6) // 包括东北转西北，跨过 atan2 的负角区。
      push(0, dir)
      push(30, dir + 1)
      push(210, dir + 5)
      const { x, y } = p
      setStickEnd(s)
      updateGame(s, 1000 / hz)
      assert.deepEqual([p.x, p.y, p.dirX, p.dirY], [x, y, 0, 0])
      setStickStart(s, 100, 440)
      push(201, dir + 4) // 重新按下时不能沿用上次触摸的方向余量。
    }
  })

  test(`首卷狼扑击一次，保留半秒预警、23 像素位移与单次伤害 · ${hz} Hz`, () => {
    const s = createGameState()
    startOil(s, 'poison')
    // 起步稍向左，让第一只狼以步相后半段进入蓄势，覆盖跨周期的扑击。
    setStickStart(s, 150, 460)
    setStickMove(s, 110, 460)
    let wolf, start, previous, warning = false, warnings = 0, hits = 0, maxStep = 0
    const ctx = canvas({ arc(x, y, r) {
      if (r === 51 && x === wolf.x && y === wolf.y) warning = true
    } })
    for (let i = 0; i < 4.2 * hz; i++) {
      if (i === Math.round(.15 * hz)) setStickEnd(s)
      const hp = s.hp
      updateGame(s, 1000 / hz)
      wolf ??= s.enemies[0]
      if (!wolf) continue
      assert.ok(wolf.stride >= 0 && wolf.stride < 1, `stride=${wolf.stride}`)
      const wasWarning = warning
      warning = false
      drawMine(ctx, s, false)
      if (warning && !wasWarning) {
        warnings++
        start = { x: wolf.x, y: wolf.y, time: s.time }
      }
      if (s.hp < hp) {
        hits++
        assert.ok(wasWarning && !warning)
        assert.ok(Math.abs(s.time - start.time - .5) <= 1 / hz + 1e-6)
        assert.equal(hp - s.hp, wolf.damage)
      }
      let center
      drawFoe(ctx, s, wolf, { beast(_ctx, kind, _heading, _pose, x, y) {
        assert.equal(kind, 'wolf')
        center ??= { x, y }
        return true
      } })
      assert.ok(center)
      if (previous) maxStep = Math.max(maxStep, Math.hypot(center.x - previous.x, center.y - previous.y))
      previous = center
    }
    assert.deepEqual([warnings, hits], [1, 1])
    assert.ok(Math.abs(Math.hypot(wolf.x - start.x, wolf.y - start.y) - 23) < 1e-6)
    assert.ok(Math.hypot(previous.x - wolf.x, previous.y - wolf.y) < 5, '收招后画面应跟上实际位置')
    assert.ok(maxStep < 9 * 60 / hz, `扑击最大单帧位移 ${maxStep}`)
  })
}

test('复活保护不触发受击姿态', () => {
  for (const path of ['sword', 'poison', 'corpse']) {
    const s = createGameState()
    startOil(s, path)
    s.player.invuln = 1.2
    const ctx = canvas(), poses = []
    const art = { walker(_ctx, _path, _heading, frame) { poses.push(frame) } }
    for (let i = 0; i < 72; i++) {
      drawCultivator(ctx, s, '#000', art)
      updateGame(s, 1000 / 60)
    }
    assert.ok(poses.length >= 72 && !poses.includes(6), path)
  }
})
