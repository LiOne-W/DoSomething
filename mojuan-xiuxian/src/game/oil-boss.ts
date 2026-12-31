import type { Enemy, GameState } from "./engine"

type Point = { x: number; y: number }
type Brush = CanvasRenderingContext2D
const WELL = { x: 180, y: 360 }
const EDGE = 156, HALF_WIDTH = 28, SWEEP = 76
const THUNDER_RADIUS = 35, THUNDER_WINDUP = .95, THUNDER_FADE = .28
const TAU = Math.PI * 2, EPS = 1e-8
export const OIL_BELLS = [
  { x: WELL.x, y: WELL.y - 88 },
  { x: WELL.x + 76, y: WELL.y + 44 },
  { x: WELL.x - 76, y: WELL.y + 44 },
] as const

type Phase = "intro" | "move" | "listen" | "lock" | "rush" | "broken" | "rest" | "sweep"
export type OilBoss = {
  demo: boolean; wolf: boolean; age: number; round: number
  phase: Phase; elapsed: number; left: number
  start: Point; end: Point; angle: number
  bell: number; spent: number; radius: number; rang: boolean; rangAt: number
  contact: boolean; misses: number; helped: boolean
  thunder: Point | null
}
export type OilBossHooks = {
  hint: (message: string) => void
  ring: (x: number, y: number) => void
  hit: (damage: number, cause: "rush" | "sweep" | "thunder") => void
  dodge: () => void
  crash: () => void
  miss: () => void
}

export function createOilBoss(e: Enemy, demo: boolean): OilBoss {
  const wolf = e.kind === "wolf"
  return {
    demo, wolf, age: 0, round: 0, phase: wolf ? "move" : "intro", elapsed: 0, left: wolf ? 0.8 : 1.2,
    start: { x: e.x, y: e.y }, end: { ...WELL }, angle: Math.atan2(WELL.y - e.y, WELL.x - e.x),
    bell: -1, spent: -1, radius: 22, rang: false, rangAt: -1, contact: false, misses: 0, helped: false, thunder: null,
  }
}

export function oilBossMultiplier(b: OilBoss) {
  if (b.phase === "broken") return 1.5
  return b.wolf || b.age + EPS >= 65 ? 1 : 0.6
}

export function oilDanger(b: OilBoss) {
  return b.phase === "listen" || b.phase === "lock" || b.phase === "rush" || b.phase === "sweep"
    || (!!b.thunder && b.elapsed + EPS < THUNDER_WINDUP)
}

function enter(b: OilBoss, phase: Phase, seconds: number) {
  b.phase = phase
  b.elapsed = 0
  b.left = seconds
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function nearestBell(b: OilBoss, p: Point) {
  let index = -1, best = Infinity
  for (let i = 0; i < OIL_BELLS.length; i++) {
    if (i === b.spent) continue
    const d = distance(OIL_BELLS[i], p)
    if (d < best) { best = d; index = i }
  }
  return index
}

function canListen(e: Point, p: Point) {
  const d = distance(e, p)
  return d >= 90 && d <= 135 && distance(e, WELL) <= EDGE && OIL_BELLS.every(c => distance(e, c) >= 54)
}

// 在玩家周围找可见的起跑点。首轮从铃的另一侧过来，之后优先往井边绕。
function approach(b: OilBoss, e: Enemy, p: Point, adjust = false) {
  const bell = OIL_BELLS[nearestBell(b, p)]
  let best = Infinity
  const away = Math.atan2(p.y - bell.y, p.x - bell.x)
  b.start = { x: e.x, y: e.y }
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24
    const q = { x: p.x + 116 * Math.cos(a), y: p.y + 116 * Math.sin(a) }
    if (distance(q, WELL) > EDGE - 5 || !canListen(q, p)) continue
    // 矿车示范要让玩家看见玉山狡转头，不能把人和铃放在同一条直线上。
    const score = adjust ? distance(q, e) + distance(q, WELL) * 0.55 :
      b.round ? distance(q, e) * 0.35 + Math.abs(distance(q, WELL) - 55) :
      b.demo ? -Math.cos(a - away - Math.PI / 2) : -distance(q, bell)
    if (score < best) { best = score; b.end = q }
  }
}

function moveTo(e: Enemy, x: number, y: number) {
  const step = Math.hypot(x - e.x, y - e.y)
  if (step > EPS) {
    e.heading = (Math.round(Math.atan2(y - e.y, x - e.x) * 4 / Math.PI) + 8) % 8
    e.stride = (e.stride + step / (e.kind === "wolf" ? 22 : 32)) % 1
  }
  e.x = x
  e.y = y
}

function face(b: OilBoss, e: Enemy, target: Point) {
  if (distance(target, e) > EPS) b.angle = Math.atan2(target.y - e.y, target.x - e.x)
  e.heading = (Math.round(b.angle * 4 / Math.PI) + 8) % 8
}

function listen(b: OilBoss, e: Enemy, p: Point, hooks: OilBossHooks) {
  const bell = OIL_BELLS[b.bell]
  const cart = b.demo && b.round === 1
  if (!b.rang && (cart ? b.elapsed + EPS >= 0.76 : distance(p, bell) <= b.radius)) {
    b.rang = true
    b.rangAt = b.age
    hooks.ring(bell.x, bell.y)
    hooks.hint(cart ? "矿车碰铃 · 铜铃能引开冲锋" : "铃响了 · 横飞离开冲道")
  }
  face(b, e, b.rang ? bell : p)
}

function lock(b: OilBoss, e: Enemy, p: Point, hooks: OilBossHooks) {
  b.start = { x: e.x, y: e.y }
  if (b.rang) {
    b.end = { ...OIL_BELLS[b.bell] }
  } else {
    // 沿原方向截到圆形场界。径向投影会让贴边的冲道偏离玩家。
    const ux = Math.cos(b.angle), uy = Math.sin(b.angle)
    const dx = e.x - WELL.x, dy = e.y - WELL.y
    const dot = dx * ux + dy * uy
    const limit = Math.sqrt(Math.max(0, dot * dot + EDGE * EDGE - dx * dx - dy * dy)) - dot
    const length = Math.min(distance(e, p) + 56, limit)
    b.end = { x: e.x + ux * length, y: e.y + uy * length }
  }
  enter(b, "lock", 1.1)
  hooks.hint("实线已定 · 往侧面飞")
}

function charge(b: OilBoss, e: Enemy, p: Point, hooks: OilBossHooks) {
  const t = b.elapsed / (b.left + b.elapsed)
  const x = b.start.x + (b.end.x - b.start.x) * t
  const y = b.start.y + (b.end.y - b.start.y) * t
  const dx = x - e.x, dy = y - e.y
  const u = ((p.x - e.x) * dx + (p.y - e.y) * dy) / (dx * dx + dy * dy || 1)
  const a = Math.min(1, Math.max(0, u))
  if (!b.demo && !b.contact && Math.hypot(p.x - e.x - a * dx, p.y - e.y - a * dy) <= HALF_WIDTH + EPS) {
    b.contact = true // 护盾挡住伤害也算碰到。
    hooks.hit(b.wolf ? e.damage : 18, "rush")
  }
  moveTo(e, x, y)
}

function finishPhase(b: OilBoss, e: Enemy, p: Point, hooks: OilBossHooks) {
  switch (b.phase) {
    case "intro":
      enter(b, "move", 1)
      break
    case "move": {
      b.bell = nearestBell(b, p)
      const bell = OIL_BELLS[b.bell]
      if (!canListen(e, p)) {
        // 换位期间玩家可能已绕到了另一侧，继续走到合法位置才起手。
        enter(b, "move", 0)
        break
      }
      b.round++
      b.rang = b.contact = false
      b.radius = b.misses >= 2 ? 36 : 22
      const dx = Math.abs(bell.x - p.x), dy = Math.abs(bell.y - p.y)
      const path = Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)
      enter(b, "listen", Math.max(1.8, path / 108 + 0.25))
      if (b.radius === 36 && !b.helped) {
        b.helped = true
        hooks.hint("井下三响 · 亮铃范围扩大")
      } else if (!(b.demo && b.round === 1)) hooks.hint("虚线时穿过亮铃")
      listen(b, e, p, hooks)
      break
    }
    case "listen":
      lock(b, e, p, hooks)
      break
    case "lock":
      enter(b, "rush", Math.min(0.48, distance(b.start, b.end) / 480))
      break
    case "rush":
      if (!b.contact && !b.demo) hooks.dodge()
      if (b.rang) {
        b.misses = 0
        b.spent = b.bell
        enter(b, "broken", b.wolf ? 2 : 3.2)
        hooks.crash()
      } else {
        b.misses++
        b.spent = -1
        enter(b, "rest", 1.4)
        if (!b.contact) hooks.miss()
      }
      break
    case "broken":
    case "rest":
      if (!b.wolf && e.hp <= e.maxHp / 2) {
        enter(b, "sweep", 1)
        hooks.hint("回山扫 · 退到圈外或绕到背后")
      } else enter(b, "move", 3.6)
      break
    case "sweep": {
      const d = distance(p, e)
      const forward = (p.x - e.x) * Math.cos(b.angle) + (p.y - e.y) * Math.sin(b.angle)
      if (d <= SWEEP + EPS && (d < EPS || forward > -d * Math.SQRT1_2 + EPS)) hooks.hit(12, "sweep")
      enter(b, "move", 3.6)
      // 雷圈在回山扫收势时锁定地面，换位、寻铃和破甲的时长不变。
      b.thunder = { x: p.x, y: p.y }
      hooks.hint("落雷 · 飞出蓝白雷圈")
      break
    }
  }
}

export function updateOilBoss(b: OilBoss, e: Enemy, s: GameState, dt: number, hooks: OilBossHooks) {
  const p = s.player
  // 跨阶段帧只消耗当前阶段剩余时间，避免不同帧率改变锁线、冲撞与破甲的先后。
  while (dt > EPS && e.hp > 0) {
    if (b.phase === "move" && !b.elapsed) {
      const adjust = !b.left
      approach(b, e, p, adjust)
      if (adjust) {
        // 保持追赶速度，逐帧重新选最近的合法点，不追逐半秒前的玩家位置。
        b.left = dt
        const t = Math.min(1, 184 * dt / (distance(e, b.end) || 1))
        b.end.x = e.x + (b.end.x - e.x) * t
        b.end.y = e.y + (b.end.y - e.y) * t
      }
    }
    const step = Math.min(b.left, dt)
    b.age += step
    b.elapsed += step
    b.left -= step
    dt -= step
    switch (b.phase) {
      case "intro": {
        const t = Math.max(0, Math.min(1, (b.elapsed - 0.7) / 0.4))
        moveTo(e, b.start.x + (WELL.x - b.start.x) * t, b.start.y + (WELL.y - b.start.y) * t)
        if (b.elapsed >= 1.1) face(b, e, p)
        break
      }
      case "move": {
        if (b.thunder) {
          if (b.elapsed - step + EPS < THUNDER_WINDUP && b.elapsed + EPS >= THUNDER_WINDUP &&
            distance(p, b.thunder) <= THUNDER_RADIUS + EPS) hooks.hit(9, "thunder")
          if (b.elapsed >= THUNDER_WINDUP + THUNDER_FADE) b.thunder = null
        }
        const t = b.elapsed / (b.elapsed + b.left)
        // 二次曲线的控制点落在井心，三点都在场内，换位不会越界。
        const k = b.elapsed + b.left > 3 ? 2 * t * (1 - t) : 0
        moveTo(e, (1 - t - k / 2) * b.start.x + k * WELL.x + (t - k / 2) * b.end.x,
          (1 - t - k / 2) * b.start.y + k * WELL.y + (t - k / 2) * b.end.y)
        break
      }
      case "listen":
        listen(b, e, p, hooks)
        break
      case "rush":
        charge(b, e, p, hooks)
        break
    }
    if (b.left < EPS) finishPhase(b, e, p, hooks)
  }
}

const INK = "#362922", GOLD = "#ffd768", IVORY = "#fff9d7", RED = "#ac2b19"

function stroke(ctx: Brush, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function ring(ctx: Brush, x: number, y: number, r: number, color: string, width: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  stroke(ctx, color, width)
}

function bellPost(ctx: Brush, p: Point, lit: boolean, swing: number) {
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.lineJoin = "round"
  ctx.fillStyle = "rgba(31,39,35,0.27)"
  ctx.beginPath()
  ctx.moveTo(-16, 7)
  ctx.quadraticCurveTo(-9, 0, 20, 4)
  ctx.quadraticCurveTo(23, 14, -16, 11)
  ctx.fill()
  // 石座、木梁和铃舌，各自有清楚的轮廓，静默时也能认出铃柱。
  const stone = ctx.createLinearGradient(-10, 0, 11, 0)
  stone.addColorStop(0, "#69746a")
  stone.addColorStop(.42, "#cbc3a0")
  stone.addColorStop(1, "#60685c")
  ctx.fillStyle = stone
  ctx.beginPath()
  ctx.moveTo(-13, 8)
  ctx.lineTo(-10, 3)
  ctx.lineTo(-6, 1)
  ctx.lineTo(-5, -18)
  ctx.lineTo(6, -18)
  ctx.lineTo(7, 1)
  ctx.lineTo(11, 3)
  ctx.lineTo(13, 8)
  ctx.lineTo(6, 11)
  ctx.lineTo(-7, 11)
  ctx.closePath()
  ctx.fill()
  stroke(ctx, "#364442", 1)
  ctx.fillStyle = "#b9baa1"
  ctx.fillRect(-8, 4, 13, 2)
  ctx.fillStyle = INK
  ctx.fillRect(-11, -20, 22, 3.5)
  ctx.beginPath()
  ctx.moveTo(-13, -20)
  ctx.quadraticCurveTo(-6, -19, -4, -23)
  ctx.lineTo(4, -23)
  ctx.quadraticCurveTo(7, -19, 13, -20)
  ctx.quadraticCurveTo(0, -16, -13, -20)
  ctx.fillStyle = "#607371"
  ctx.fill()
  stroke(ctx, "#35372e", .85)
  ctx.fillStyle = lit ? "#ca4220" : "#83412d"
  ctx.fillRect(-8, -19, 16, 1.6)
  ctx.translate(0, -16)
  ctx.rotate(swing)
  const brass = ctx.createLinearGradient(-8, 0, 8, 0)
  brass.addColorStop(0, lit ? "#ba7822" : "#856137")
  brass.addColorStop(.48, lit ? "#fffac0" : "#e3c584")
  brass.addColorStop(1, lit ? "#f1b434" : "#946635")
  ctx.fillStyle = brass
  ctx.beginPath()
  ctx.arc(0, 17, 2.8, 0, TAU)
  ctx.fill()
  stroke(ctx, INK, 1.4)
  ctx.beginPath()
  ctx.moveTo(-9, 15)
  ctx.quadraticCurveTo(-6, 12, -6, 7)
  ctx.quadraticCurveTo(-5, -1, 0, 0)
  ctx.quadraticCurveTo(6, 0, 6, 8)
  ctx.quadraticCurveTo(6, 12, 9, 15)
  ctx.quadraticCurveTo(0, 18, -9, 15)
  ctx.fill()
  stroke(ctx, INK, lit ? 1.5 : .95)
  ctx.beginPath()
  ctx.moveTo(-3, 9)
  ctx.lineTo(-2, 4)
  ctx.moveTo(-6, 13)
  ctx.lineTo(6, 13)
  stroke(ctx, lit ? "#fffde3" : "#e6c080", lit ? 1.8 : 1.25)
  ctx.restore()
}

export function drawOilBells(ctx: Brush) {
  for (const p of OIL_BELLS) bellPost(ctx, p, false, 0)
}

function litBell(ctx: Brush, b: OilBoss, bell: Point) {
  const age = b.age - b.rangAt
  ring(ctx, bell.x, bell.y, b.radius, "#b68638a6", 1.6)
  const aura = ctx.createRadialGradient(bell.x, bell.y, 2, bell.x, bell.y, b.radius)
  aura.addColorStop(0, "#fff6b79e")
  aura.addColorStop(.72, "#f6c45b5c")
  aura.addColorStop(1, "#ffd57319")
  ctx.fillStyle = aura
  ctx.fill()
  if (!b.rang || age < 0.8) {
    ctx.save()
    for (let i = 0; i < 2; i++) {
      const t = b.rang ? (age - i * 0.16) / 0.64 : (b.elapsed + i * 0.5) % 1
      if (t < 0 || t > 1) continue
      ctx.globalAlpha = 1 - t
      const radius = b.radius + t * (b.rang ? 36 : 10)
      const start = b.elapsed * 2 + i * Math.PI
      for (let side = 0; side < 2; side++) {
        const a = start + side * Math.PI
        ctx.beginPath()
        ctx.arc(bell.x, bell.y, radius, a, a + 2.35)
        stroke(ctx, b.rang ? GOLD : "#ce9437", b.rang ? 3.6 : 2.5)
        ctx.beginPath()
        ctx.arc(bell.x, bell.y, radius + 2, a + .64, a + 2.6)
        stroke(ctx, "#e7c266", 1)
      }
    }
    ctx.restore()
  }
  bellPost(ctx, bell, true, b.rang ? 0.6 * Math.sin(age * 24) * Math.max(0, 1 - age) : 0)
}

function track(ctx: Brush, b: OilBoss, e: Enemy, p: Point) {
  const length = distance(e, b.rang ? OIL_BELLS[b.bell] : p)
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.rotate(b.angle)
  ctx.beginPath()
  for (let x = e.radius; x < length - 5; x += 13) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 7, 0)
  }
  for (let x = e.radius + 18; x < length - 6; x += 39) {
    ctx.moveTo(x - 6, -5)
    ctx.lineTo(x, 0)
    ctx.lineTo(x - 6, 5)
  }
  stroke(ctx, INK, 4.2)
  stroke(ctx, b.rang ? GOLD : IVORY, 2)
  ctx.restore()
  if (!b.rang) {
    ctx.save()
    for (let i = 0; i < 2; i++) {
      const pulse = (b.elapsed * 1.3 + i * 0.5) % 1
      ctx.globalAlpha = 1 - pulse
      ring(ctx, p.x, p.y, 10 + 23 * pulse, INK, 2.8)
      stroke(ctx, IVORY, 1.2)
    }
    ctx.restore()
  }
}

// 定向与冲撞共享同一条胶囊形冲道。锯齿、斜纹都收在实际危险区内。
function lane(ctx: Brush, b: OilBoss, e: Enemy) {
  const length = distance(e, b.end), r = HALF_WIDTH
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.rotate(b.angle)
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
  ctx.lineTo(length, -r)
  ctx.arc(length, 0, r, -Math.PI / 2, Math.PI / 2)
  ctx.closePath()
  ctx.fillStyle = b.phase === "rush" ? "rgba(229,67,21,.32)" : "rgba(180,34,9,.21)"
  ctx.fill()
  stroke(ctx, RED, 3.6)
  stroke(ctx, IVORY, 1)
  ctx.beginPath()
  for (let x = 0; x < length - 8; x += 12) {
    for (const side of [-1, 1]) {
      ctx.moveTo(x, side * (r - 1))
      ctx.lineTo(x + 3, side * (r - 6))
      ctx.lineTo(x + 8, side * (r - 1))
    }
    if (x + 19 < length) {
      ctx.moveTo(x, r - 6)
      ctx.lineTo(x + 19, 6 - r)
    }
  }
  stroke(ctx, "rgba(148,29,14,.68)", 1.4)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(length, 0)
  stroke(ctx, RED, 4.8)
  stroke(ctx, IVORY, 1.7)
  if (b.phase === "lock") {
    const lead = length * b.elapsed / 1.1
    ctx.beginPath()
    ctx.moveTo(lead - 8, -7)
    ctx.lineTo(lead, 0)
    ctx.lineTo(lead - 8, 7)
    stroke(ctx, RED, 5)
    stroke(ctx, IVORY, 2)
  }
  ctx.restore()
}

function sweep(ctx: Brush, b: OilBoss, e: Enemy) {
  const arc = Math.PI * 0.75
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.rotate(b.angle)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, SWEEP, -arc, arc)
  ctx.closePath()
  ctx.fillStyle = "rgba(135,28,11,.22)"
  ctx.fill()
  stroke(ctx, INK, 5)
  stroke(ctx, IVORY, 1.6)
  ctx.beginPath()
  ctx.arc(0, 0, SWEEP - 6, -arc, arc)
  stroke(ctx, RED, 4)
  ctx.beginPath()
  ctx.arc(0, 0, SWEEP * b.elapsed, -arc, arc)
  stroke(ctx, INK, 3)
  stroke(ctx, IVORY, 1)
  ctx.restore()
}

function thunder(ctx: Brush, point: Point, elapsed: number) {
  const t = elapsed / THUNDER_WINDUP
  const r = THUNDER_RADIUS
  ctx.save()
  ctx.translate(point.x, point.y)
  if (t + EPS < 1) {
    ring(ctx, 0, 0, r, "#173e65", 4)
    ctx.fillStyle = "rgba(59,152,219,.22)"
    ctx.fill()
    stroke(ctx, "#bfeaff", 1.7)
    ctx.beginPath()
    ctx.arc(0, 0, r - 4, -Math.PI / 2, TAU * t - Math.PI / 2)
    stroke(ctx, "#2464a1", 4.5)
    stroke(ctx, "#ffffff", 2)
    // 四道雷纹都朝向落点，无论人物往何处飞，外环始终对应碰撞半径。
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(-4, -27)
      ctx.lineTo(2, -21)
      ctx.lineTo(-2, -20)
      ctx.lineTo(1, -15 + 9 * t)
      stroke(ctx, "#173e65", 3.8)
      stroke(ctx, "#e9fdff", 1.8)
    }
  } else {
    const after = (elapsed - THUNDER_WINDUP) / THUNDER_FADE
    ctx.globalAlpha = Math.max(0, Math.min(1, 1 - after))
    ring(ctx, 0, 0, r, "#b7faff", 4)
    ctx.fillStyle = "rgba(211,249,255,.44)"
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(18, -94)
    ctx.lineTo(-8, -53)
    ctx.lineTo(5, -56)
    ctx.lineTo(-7, -26)
    ctx.lineTo(3, -28)
    ctx.lineTo(0, 0)
    ctx.moveTo(-7, -26)
    ctx.lineTo(-16, -22)
    ctx.lineTo(-19, -12)
    stroke(ctx, "#205183", 7)
    stroke(ctx, "#7de5ff", 5)
    stroke(ctx, "#ffffff", 2.7)
  }
  ctx.restore()
}

function broken(ctx: Brush, b: OilBoss, e: Enemy) {
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.beginPath()
  ctx.moveTo(-9, 9)
  ctx.lineTo(1, 0)
  ctx.lineTo(-3, -3)
  ctx.lineTo(8, -13)
  stroke(ctx, INK, 6)
  stroke(ctx, "#ffffff", 3.5)
  // 头顶两段裂纹依次缩短。撞碎的铜片沿来路溅回。
  const remain = b.left / (b.elapsed + b.left)
  const y = -e.radius * 1.57 - 13
  for (let i = 0; i < 2; i++) {
    const t = Math.min(1, remain * 2 - i)
    if (t <= 0) continue
    const x = i ? 2 : -20
    ctx.beginPath()
    ctx.moveTo(x, y + 1)
    ctx.lineTo(x + t * 6, y - 2)
    ctx.lineTo(x + t * 10, y + 1)
    ctx.lineTo(x + t * 18, y - 2)
    stroke(ctx, INK, 4.4)
    stroke(ctx, IVORY, 2.1)
  }
  const t = b.elapsed / 0.56
  if (t < 1) {
    ctx.globalAlpha = 1 - t * t
    for (let i = 0; i < 8; i++) {
      const a = b.angle + (i - 3.5) * 0.36
      const r = 10 + t * (24 + (i % 3) * 15)
      const x = -r * Math.cos(a), y = -r * Math.sin(a) - 46 * t * (1 - t)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 1, y - 6)
      ctx.lineTo(x + 6, y - 2)
      ctx.closePath()
      ctx.fillStyle = i % 2 ? GOLD : "#bf6930"
      ctx.fill()
      stroke(ctx, INK, 1)
    }
  }
  ctx.restore()
}

function edgeArrow(ctx: Brush, p: Point, target: Point, text: string, color: string) {
  const dx = target.x - p.x, dy = target.y - p.y
  const scale = Math.max(Math.abs(dx) / 153, -dy / 151, dy / 274)
  if (scale <= 1) return
  ctx.save()
  ctx.translate(p.x + dx / scale, p.y + dy / scale)
  ctx.fillStyle = INK
  ring(ctx, 0, 0, 11, color, 3)
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = "center"
  ctx.font = "bold 13px serif"
  ctx.fillText(text, 0, 4)
  ctx.rotate(Math.atan2(dy, dx))
  ctx.beginPath()
  ctx.moveTo(13, -6)
  ctx.lineTo(20, 0)
  ctx.lineTo(13, 6)
  ctx.fill()
  stroke(ctx, INK, 1.5)
  ctx.restore()
}

export function drawOilBoss(ctx: Brush, b: OilBoss, e: Enemy, s: GameState, top: boolean) {
  const p = s.player
  const live = b.phase === "listen" || (b.rang && (b.phase === "lock" || b.phase === "rush"))
  if (!top) {
    for (let i = 0; i < OIL_BELLS.length; i++) {
      if (!live || i !== b.bell) bellPost(ctx, OIL_BELLS[i], false, 0)
    }
    return
  }
  ctx.save()
  ctx.lineJoin = "round"
  if (b.phase === "listen") track(ctx, b, e, p)
  if (b.phase === "lock" || b.phase === "rush") lane(ctx, b, e)
  if (b.phase === "sweep") sweep(ctx, b, e)
  if (b.thunder) thunder(ctx, b.thunder, b.elapsed)
  if (b.phase === "broken") broken(ctx, b, e)
  if (live) {
    const bell = OIL_BELLS[b.bell]
    litBell(ctx, b, bell)
    edgeArrow(ctx, p, bell, "铃", GOLD)
  }
  edgeArrow(ctx, p, e, b.wolf ? "狡" : "夔", "#ffab83")
  ctx.restore()
}
