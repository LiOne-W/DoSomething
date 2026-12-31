import test from "node:test"
import assert from "node:assert/strict"
import {
  OIL_BELLS, createOilBoss, drawOilBells, drawOilBoss, oilBossMultiplier, oilDanger, updateOilBoss,
} from "../mojuan-xiuxian/src/game/oil-boss.ts"

const well = { x: 180, y: 360 }
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + " != " + b)

function fight({ wolf = false, demo = false, fps = 60 } = {}) {
  const e = { kind: wolf ? "wolf" : "demon", x: 180, y: 232, radius: wolf ? 15 : 22, hp: 360,
    maxHp: 360, damage: 9, heading: 2, stride: 0 }
  const s = { player: { ...well } }
  const b = createOilBoss(e, demo)
  const events = [], hints = []
  const hooks = {
    hint: text => hints.push(text),
    ring(x, y) {
      assert.deepEqual({ x, y }, OIL_BELLS[b.bell])
      events.push("ring")
    },
    hit: (n, cause) => events.push(cause + n),
    dodge: () => events.push("dodge"),
    crash() {
      assert.equal(b.phase, "broken")
      assert.equal(oilBossMultiplier(b), 1.5)
      near(distance(e, OIL_BELLS[b.bell]), 0)
      events.push("crash")
    },
    miss: () => events.push("miss"),
  }
  const step = (dt = 1 / fps) => updateOilBoss(b, e, s, dt, hooks)
  function until(phase) {
    for (let i = 0; i < 12 * fps && b.phase !== phase; i++) step()
    assert.equal(b.phase, phase)
  }
  function lure(offset = 0) {
    until("listen")
    const bell = OIL_BELLS[b.bell]
    s.player = { x: bell.x + offset, y: bell.y }
    step()
  }
  return { e, s, b, events, hints, step, until, lure }
}

test("示范玉山狡只接受首次矿车碰铃，转头冲柱，伏地两秒且不伤人", () => {
  const { b, s, step, until, events } = fight({ wolf: true, demo: true })
  assert.equal(oilBossMultiplier(b), 1)
  until("listen")
  const angle = b.angle
  step(0.75)
  assert.equal(b.rang, false)
  step(0.01)
  assert.equal(b.rang, true)
  assert.ok(Math.abs(b.angle - angle) > 0.35)
  s.player = { ...OIL_BELLS[b.bell] }
  until("rush")
  step(b.left)
  assert.equal(b.phase, "broken")
  near(b.left, 2)
  s.player = { ...well }
  until("lock")
  assert.equal(b.rang, false)
  assert.deepEqual(events, ["ring", "crash"])
})

test("试铃时可自行引开玉山狡，未侧移仍会受伤", () => {
  const { b, step, until, lure, events } = fight({ wolf: true })
  lure(22.001)
  assert.equal(b.rang, false)
  lure(22)
  assert.equal(b.rang, true)
  until("rush")
  step(b.left)
  assert.deepEqual(events, ["ring", "rush9", "crash"])
  near(b.left, 2)
})

test("首领先冲向空架，听声按八向路程延长，撞过的柱只歇一轮", () => {
  const { b, e, s, step, until, events } = fight()
  step(1.1)
  near(distance(e, well), 0)
  assert.deepEqual(events, [])
  assert.equal(b.phase, "intro")
  assert.equal(oilBossMultiplier(b), 0.6)
  s.player = { x: 180, y: 204 }
  until("listen")
  assert.equal(b.bell, 0)
  near(b.left + b.elapsed, 1.8)
  s.player = { ...OIL_BELLS[0] }
  step()
  s.player = { ...OIL_BELLS[2] }
  until("lock")
  assert.deepEqual(b.end, OIL_BELLS[0])
  near(b.left + b.elapsed, 1.1)
  until("broken")
  assert.deepEqual(events, ["ring", "dodge", "crash"])
  s.player = { x: 180, y: 204 }
  until("listen")
  assert.notEqual(b.bell, 0)
  near(b.left + b.elapsed, (200 + (Math.SQRT2 - 1) * 76) / 108 + 0.25)
  until("rest")
  assert.equal(b.spent, -1)
  until("listen")
  assert.equal(b.bell, 0)
})

test("锁线后碰铃不能改向，延伸 56 后按原射线截到场界", () => {
  for (const p of [well, { x: 278, y: 468 }]) {
    const { b, e, s, step, until } = fight()
    s.player = { ...p }
    until("lock")
    const end = { ...b.end }
    if (p === well) near(distance(end, p), 56)
    else near(distance(end, well), 156)
    near(distance(e, end), distance(e, p) + distance(p, end))
    s.player = { ...OIL_BELLS[b.bell] }
    step()
    assert.deepEqual(b.end, end)
    until("rest")
    assert.equal(b.rang, false)
    near(distance(e, end), 0)
    near(b.left + b.elapsed, 1.4)
  }
})

test("冲锋按整段扫过，含 28 的边沿和圆形端点，碰撞与破甲可同帧结算", () => {
  for (const fps of [30, 60, 120]) {
    for (const d of [0, 28, 28.01]) {
      for (const tip of [true, false]) {
        const { b, s, step, until, lure, events } = fight({ fps })
        lure()
        until("lock")
        const a = b.angle + (tip ? 0 : Math.PI / 2)
        s.player = {
          x: (tip ? b.end.x : (b.start.x + b.end.x) / 2) + d * Math.cos(a),
          y: (tip ? b.end.y : (b.start.y + b.end.y) / 2) + d * Math.sin(a),
        }
        until("rush")
        assert.ok(b.left + b.elapsed <= 0.48 + 1e-7)
        if (fps === 30) step(b.left) // 单次跨越整个中段，端点均不相交也应命中。
        until("broken")
        assert.deepEqual(events, ["ring", d <= 28 ? "rush18" : "dodge", "crash"])
        assert.equal(b.contact, d <= 28)
        near(b.left + b.elapsed, 3.2)
      }
    }
  }
})

test("未引铃时穿过沉寂的柱不会破甲，连续落空后扩大到 36，只提示一次", () => {
  const { b, s, hints, events, step, until, lure } = fight()
  for (let n = 0; n < 3; n++) {
    s.player = { ...well }
    until("listen")
    assert.equal(b.radius, n >= 2 ? 36 : 22)
    s.player = { ...OIL_BELLS[(b.bell + 1) % 3] }
    until("lock")
    s.player = { x: 180 - 110 * Math.sign(b.end.x - 180), y: 360 }
    until("rest")
    assert.equal(b.misses, n + 1)
    assert.equal(b.spent, -1)
    assert.deepEqual(events.splice(0), ["dodge", "miss"])
  }
  s.player = { ...well }
  lure(36)
  assert.equal(b.rang, true)
  assert.equal(hints.filter(t => t.includes("范围扩大")).length, 1)
  until("broken")
  step(b.left)
  until("listen")
  assert.equal(b.radius, 22)
})

test("降到半血保留完整破甲时间，回山扫只命中半径 76 内的正面 270 度", () => {
  for (const [r, angle, hit] of [[75, 0, true], [76, 100, true], [77, 0, false],
    [63, -134, true], [60, 136, false], [45, -180, false]]) {
    const { b, e, s, events, step, until, lure } = fight()
    lure()
    until("rush")
    step(b.left)
    e.hp = 180
    step(3.19)
    assert.equal(b.phase, "broken")
    assert.equal(oilDanger(b), false)
    step(0.01)
    assert.equal(b.phase, "sweep")
    assert.equal(oilDanger(b), true)
    const a = b.angle + angle * Math.PI / 180
    s.player = { x: e.x + r * Math.cos(a), y: e.y + r * Math.sin(a) }
    step(0.99)
    assert.ok(!events.includes("sweep12"))
    step(0.01)
    assert.equal(events.includes("sweep12"), hit)
    assert.equal(b.phase, "move")
    near(b.left, 3.6)
  }
})

test("流波夔回山扫后雷圈定点，预警结束只命中一次，不延长换位", () => {
  for (const fps of [30, 60, 120]) for (const offset of [0, 35, 35.01]) {
    const { b, e, s, until, step, events, hints } = fight({ fps })
    e.hp = e.maxHp / 2
    until("rest")
    until("sweep")
    s.player = { ...well }
    step(b.left)
    assert.equal(b.phase, "move")
    assert.equal(oilDanger(b), true)
    assert.deepEqual(b.thunder, well)
    assert.ok(hints.at(-1).includes("落雷"))
    s.player.x += offset
    const rings = []
    const ctx = new Proxy({ arc(x, y, r) { rings.push(r) } }, { get(o, k) { return o[k] ?? (() => {}) } })
    drawOilBoss(ctx, b, e, s, true)
    assert.ok(rings.includes(35))
    assert.deepEqual(b.thunder, well)
    step(.94)
    assert.ok(!events.includes("thunder9"))
    step(.01)
    assert.equal(oilDanger(b), false)
    assert.equal(events.includes("thunder9"), offset <= 35)
    drawOilBoss(ctx, b, e, s, true)
    for (let i = 0; i < fps; i++) step()
    assert.equal(b.thunder, null)
    assert.equal(events.filter(x => x === "thunder9").length, offset <= 35 ? 1 : 0)
    near(b.left, 1.65)
    near(b.elapsed + b.left, 3.6)
  }
})

test("玉山狡和半血以上的流波夔均不触发落雷", () => {
  for (const wolf of [true, false]) {
    const { b, e, step, events, hints } = fight({ wolf })
    e.hp = wolf ? 1 : e.maxHp / 2 + 1
    step(35)
    assert.equal(b.thunder, null)
    assert.ok(!events.includes("thunder9"))
    assert.ok(!hints.some(hint => hint.includes("落雷")))
  }
})

test("开战第 65 秒甲片松动，仍可引撞", () => {
  const { b, step, until, lure } = fight()
  step(64.99)
  assert.equal(oilBossMultiplier(b), 0.6)
  step(0.01)
  assert.equal(oilBossMultiplier(b), 1)
  lure()
  until("broken")
  assert.equal(oilBossMultiplier(b), 1.5)
})

test("沿边加速或持续绕圈都能开战，起跑点可见且离各柱至少 54", () => {
  for (const fps of [30, 60, 120]) for (const r of [45, 76, 100, 156]) for (const speed of [-108, 157]) {
    const { b, e, s, step } = fight({ fps })
    for (let i = 0; i < fps * 50; i++) {
      const a = speed * i / (r * fps)
      s.player = { x: 180 + r * Math.cos(a), y: 360 + r * Math.sin(a) }
      const round = b.round
      step()
      assert.ok(distance(e, well) <= 156.0001)
      if (b.round !== round) {
        const d = distance(e, s.player)
        assert.ok(d >= 90 && d <= 135)
        assert.ok(OIL_BELLS.every(c => distance(e, c) >= 54))
      }
    }
    assert.ok(b.round >= 4)
  }
})

test("预警世界层无副作用，各阶段坐标有限且成对恢复画布状态", () => {
  const { b, e, s, until, lure } = fight()
  let depth = 0
  function gradient(...coords) {
    assert.ok(coords.every(Number.isFinite))
    return { addColorStop(offset, color) {
      assert.ok(Number.isFinite(offset) && offset >= 0 && offset <= 1)
      assert.equal(typeof color, "string")
    } }
  }
  const ctx = new Proxy({
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    save() { depth++ },
    restore() { assert.ok(--depth >= 0) },
  }, { get(target, key) {
    return target[key] ?? ((...args) => {
      for (const x of args) if (typeof x === "number") assert.ok(Number.isFinite(x), String(key))
    })
  } })
  drawOilBells(ctx)
  for (const phase of ["intro", "move", "listen", "lock", "rush", "broken", "sweep", "rest"]) {
    if (phase === "lock") lure()
    if (phase === "sweep") e.hp = 160
    if (phase === "rest") s.player = { ...well }
    until(phase)
    const copy = structuredClone({ b, e, s })
    for (const top of [false, true]) drawOilBoss(ctx, b, e, s, top)
    assert.deepEqual({ b, e, s }, copy)
    assert.equal(depth, 0)
  }
})
