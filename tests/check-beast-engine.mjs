// node --test tests/check-beast-engine.mjs (Node 24)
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

const { createGameState, drawGame, startGame, startOil, updateGame } =
  await import('../mojuan-xiuxian/src/game/engine.ts')

function trial() {
  const s = createGameState()
  startGame(s, 'poison')
  s.drops.length = 0
  s.poisonTimer = s.dropTimer = Infinity
  return s
}

function run(s, frames = 1) {
  for (let i = 0; i < frames; i++) updateGame(s, 1000 / 60)
}

test('normal spawns promote one beast per wave, then cycle again without delaying bosses', () => {
  const s = trial(), elites = [], bosses = []
  for (let i = 0; i < 92 * 60; i++) {
    run(s)
    for (const e of s.enemies) {
      if (e.rank === 'elite') {
        const delay = s.time - (12 + 16 * elites.length)
        assert.ok(delay >= 0 && delay < 1.4)
        assert.ok(e.xp >= 6 && e.maxHp > 40 && e.damage >= 7)
        assert.ok(s.bannerFlashLife > 0)
        elites.push([e.kind, e.radius, s.bannerFlash])
      } else if (e.rank === 'boss') {
        assert.equal(e.radius, 22)
        assert.equal(s.bannerFlash, '首领 · 流波夔')
        bosses.push(Math.round(s.time))
      } else {
        assert.equal(e.rank, 'common')
        assert.ok(e.radius >= 10 && e.radius <= 13 && e.xp <= 3)
      }
    }
    s.enemies.length = 0
  }
  assert.deepEqual(elites, [
    ['wolf', 17, '精英 · 玉山狡'], ['spider', 16, '精英 · 太华肥遗'],
    ['corpse', 18, '精英 · 赤足朱厌'], ['wraith', 16, '精英 · 章莪毕方'],
    ['wolf', 17, '精英 · 玉山狡'],
  ])
  assert.deepEqual(bosses, [42, 90])
})

function firstCast(boss = false) {
  const s = trial()
  s.time = 12
  s.spawnTimer = boss ? Infinity : 0
  s.bossTimer = boss ? 0 : Infinity
  run(s)
  s.spawnTimer = s.bossTimer = Infinity
  const [e] = s.enemies
  e.x = s.player.x + 105
  e.y = s.player.y
  run(s)
  assert.equal(s.wild.cast.id, e.id)
  assert.equal(e.attack, .06)
  return [s, e]
}

test('a warning takes precedence over the arrival banner, then charge hits once and pursuit resumes', () => {
  const [s, e] = firstCast(), labels = []
  const gradient = () => ({ addColorStop() {} })
  const ctx = new Proxy({
    globalAlpha: 1, fillText(text) { labels.push(text) },
    createRadialGradient: gradient, createLinearGradient: gradient,
  }, { get(target, key) { return target[key] ?? (() => {}) } })
  drawGame(ctx, s)
  assert.ok(labels.includes('掠角 · 横移'))
  assert.ok(!labels.includes(s.bannerFlash))
  run(s, 43)
  assert.equal(e.x, s.player.x + 105)
  assert.equal(s.hp, s.maxHp)
  run(s, 42)
  assert.equal(e.x, s.player.x - 43)
  assert.equal(s.hp, s.maxHp - e.damage)
  run(s, 10)
  assert.equal(s.wild.cast, null)
  assert.ok(e.wildReady > s.time && e.x > s.player.x - 43)
  run(s, 40)
  assert.equal(s.hp, s.maxHp - 2 * e.damage, 'ordinary melee hits again after recovery')
})

for (const rank of ['elite', 'boss']) {
  test(rank + ' death removes the warning, keeps the sprite rank and leaves room for the nameplate', () => {
    const [s, e] = firstCast(rank === 'boss')
    e.x = s.player.x + 40
    e.hp = 1
    s.poisonTimer = 0
    run(s)
    assert.equal(s.wild.cast, null)
    assert.equal(s.enemies.length, 0)
    assert.equal(s.deaths[0].rank, rank)
    const hit = s.floats.find(f => f.impact)
    assert.ok(hit.y <= e.y - (rank === 'boss' ? 86 : 69))
    assert.ok(s.orbs.length && s.orbs[0].value === (rank === 'boss' ? 5 : e.xp))
    run(s, 100)
    assert.equal(s.hp, s.maxHp)
  })
}

test('respawning a distant boss cancels its cast before the old mark can hit', () => {
  const [s, e] = firstCast(true)
  e.x += 2000
  run(s)
  assert.equal(s.wild.cast, null)
  assert.equal(e.attack, 0)
  assert.equal(s.enemies[0], e)
  run(s, 80)
  assert.equal(s.hp, s.maxHp)
})

test('the first chapter and isolated trials never inherit an endless wave or active cast', () => {
  const [s] = firstCast()
  startOil(s, 'poison')
  run(s, 14 * 60)
  assert.ok(s.oil)
  assert.equal(s.wild.cast, null)
  assert.equal(s.eliteWave, -1)
  startGame(s, 'sword')
  s.spawnTimer = s.bossTimer = Infinity
  run(s, 64 * 60)
  assert.equal(s.enemies.length, 0)
  assert.equal(s.eliteWave, -1)
})
