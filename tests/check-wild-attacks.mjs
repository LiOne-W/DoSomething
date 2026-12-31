// node --test tests/check-wild-attacks.mjs (Node 24)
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

const { clearWild, createWildState, drawThunderRim, drawWild, updateWild, wildBusy, wildHint } =
  await import('../mojuan-xiuxian/src/game/wild-attacks.ts')

const cases = [
  ['wolf', '掠角', 105, .74, 32],
  ['spider', '旱裂', 100, .94, 30],
  ['corpse', '撼地', 42, .94, 62],
  ['wraith', '流火', 118, .78, 24],
  ['demon', '踏雷', 84, 1.12, 100],
]

function scenario(kind, range, fps = 60) {
  const e = { kind, x: 3521, y: -843, id: 4, attack: 0, heading: 6, hitFlash: 0, hp: 100, maxHp: 100,
    rank: kind === 'demon' ? 'boss' : 'elite', damage: 12 }
  const p = { x: e.x + range, y: e.y }
  const s = { player: p, enemies: [e], status: 'playing', time: 0, wild: createWildState() }
  const hits = []
  function step() {
    s.time += 1 / fps
    updateWild(s, 1 / fps, (state, damage) => hits.push([state.time, damage]))
  }
  function finish() {
    for (let i = 0; i < 4 * fps && s.wild.cast; i++) step()
    assert.equal(s.wild.cast, null)
  }
  return { s, e, p, hits, step, finish }
}

for (const [kind, name, range, warning, gap] of cases) {
  for (const fps of [30, 60, 120]) {
    test(name + '锁向、预警、命中一次、侧移闪避与冷却 · ' + fps + ' Hz', () => {
      for (const dodge of [false, true]) {
        const { s, e, p, hits, step, finish } = scenario(kind, range, fps)
        step()
        assert.ok(wildBusy(s, e) && wildHint(s).startsWith(name))
        const start = s.time
        const origin = e.x
        while (s.time < start + warning - 1 / fps - 1e-8) {
          if (dodge) p.y = Math.min(e.y + gap, p.y + 108 / fps)
          step()
          assert.equal(hits.length, 0)
          assert.equal(e.x, origin)
          assert.equal(e.heading, 0)
        }
        for (let n = 0; n < 3 * fps && s.wild.cast; n++) {
          const before = e.x
          step()
          assert.ok(Math.abs(e.x - before) < 390 / fps)
        }
        finish()
        assert.equal(e.x - origin, kind === 'wolf' ? 148 : 0)
        assert.deepEqual(hits.map(pair => pair[1]), dodge ? [] : [12])
        if (!dodge) assert.ok(hits[0][0] >= start + warning - 1e-8)
        assert.equal(e.attack, 0)
        assert.ok(!wildBusy(s, e) && !wildHint(s))
        for (let n = 0; n < fps; n++) step()
        assert.equal(s.wild.cast, null)
      }
    })
  }
}

test('夔的内圈与远处安全，半血追雷在首击后重新锁定，仍能闪避', () => {
  for (const move of [false, true]) {
    const { s, e, p, hits, step, finish } = scenario('demon', 93)
    e.hp = 50
    step()
    p.x = e.x + 25
    for (let i = 0; i < 120 && !wildHint(s).startsWith('追雷'); i++) step()
    assert.equal(hits.length, 0)
    assert.equal(s.wild.cast.x, p.x)
    if (move) p.x += 40
    finish()
    assert.deepEqual(hits.map(pair => pair[1]), move ? [] : [9])
  }
  const { e, p, hits, step, finish } = scenario('demon', 84)
  step()
  p.x = e.x + 127
  finish()
  assert.equal(hits.length, 0)
})

test('踏雷内外缘与预警一致，半血连段可各命中一次', () => {
  for (const distance of [43.99, 44, 126, 126.01]) {
    const { e, p, hits, step, finish } = scenario('demon', 84)
    e.hp = 50
    step()
    p.x = e.x + distance
    finish()
    const expected = distance >= 44 && distance <= 126 ? [12, 9] : [9]
    assert.deepEqual(hits.map(pair => pair[1]), expected)
    if (hits.length === 2) assert.ok(hits[1][0] - hits[0][0] > 1)
  }
})

test('不能覆盖已经起手的普攻，受击也不取消锁向', () => {
  const { s, e, step, finish, hits } = scenario('wolf', 87)
  e.attack = .38
  step()
  assert.ok(!wildBusy(s, e))
  e.attack = 0
  step()
  assert.ok(wildBusy(s, e))
  e.hitFlash = .16
  finish()
  assert.equal(hits.length, 1)
  assert.equal(e.heading, 0)
})

test('三道裂隙与三枚火羽覆盖两侧，交叉点只结算一次', () => {
  for (const [kind, spread] of [['spider', .56], ['wraith', .42]]) {
    for (const side of [-1, 0, 1]) {
      const { e, p, hits, step, finish } = scenario(kind, 70)
      step()
      const length = side ? 70 : 3
      p.x = e.x + length * Math.cos(spread * side)
      p.y = e.y + length * Math.sin(spread * side)
      finish()
      assert.equal(hits.length, 1)
    }
  }
})

test('仅无尽精英与首领使用大招，优先首领，暂停不推进，退场和击杀取消攻击', () => {
  const { s, e, hits, step } = scenario('wolf', 86)
  s.oil = {}
  step()
  assert.equal(s.wild.cast, null)
  s.oil = null
  e.rank = 'common'
  step()
  assert.equal(s.wild.cast, null)
  e.rank = 'elite'
  const boss = { ...e, id: 7, kind: 'demon', rank: 'boss' }
  s.enemies.push(boss)
  step()
  assert.ok(wildBusy(s, boss) && !wildBusy(s, e))
  s.status = 'paused'
  const before = structuredClone(s.wild)
  for (let i = 0; i < 150; i++) step()
  assert.deepEqual(s.wild, before)
  s.status = 'playing'
  boss.hp = 0
  step()
  assert.equal(s.wild.cast, null)
  for (let i = 0; i < 35; i++) step()
  assert.ok(wildBusy(s, e))
  clearWild(s, boss.id)
  assert.ok(wildBusy(s, e))
  clearWild(s, e.id)
  assert.equal(s.wild.cast, null)
  assert.equal(hits.length, 0)
})

test('重绘攻击范围不改变状态，绘制坐标有限且画笔进栈、出栈相抵', () => {
  let depth = 0
  const ctx = new Proxy({ save() { depth++ }, restore() { assert.ok(depth-- > 0) } },
    { get: (o, k) => o[k] ?? ((...args) => assert.ok((k==='fillText'?args.slice(1):args).every(Number.isFinite))) })
  for (const [kind,, distance] of cases) {
    const { s, e, step } = scenario(kind, distance)
    e.hp = 49
    for (let n = 0; n < 175; n++) {
      step()
      const before = structuredClone(s.wild)
      drawWild(ctx, s)
      drawThunderRim(ctx, s)
      assert.equal(depth, 0)
      assert.deepEqual(s.wild, before)
    }
  }
})

test('踏雷蓄力时勾出内缘，贴身安全区与实际受击边界相符', () => {
  for (const offset of [-1,1]) {
    const { s, e, p, hits, step, finish } = scenario('demon', 90)
    const rings = []
    const c = new Proxy({arc(x,y,r){rings.push(r)}}, {get:(o,k)=>o[k]??(()=>{})})
    step()
    drawThunderRim(c,s)
    assert.equal(rings.length,1)
    p.x = e.x + rings[0] + offset
    finish()
    assert.equal(hits.length,offset===1?1:0)
    drawThunderRim(c,s)
    assert.equal(rings.length,1)
  }
})
