import type { Enemy, GameState } from "./engine"
import { octant } from "./motion"

// 无尽试炼里同一时间只开一道大招。预警、轨迹和命中都用起手时的世界坐标。
type Move = Enemy["kind"] | "bolt"
type Cast = {
  id: number
  move: Move
  x: number
  y: number
  angle: number
  age: number
  hit: boolean
}
export type WildState = { cast: Cast | null; next: number }
export function createWildState(): WildState {
  return { cast: null, next: 0 }
}

// length 为 0 的招式在原地落下。travel 为 0 时，蓄力结束只判定一次。
const moves = {
  wolf:   { hint: "掠角 · 横移", wind: .74, length: 148, radius: 15, spread: 0, travel: .38 },
  spider: { hint: "旱裂 · 避开裂隙", wind: .94, length: 134, radius: 10, spread: .56, travel: 0 },
  corpse: { hint: "撼地 · 退至圈外", wind: .94, length: 0, radius: 69, spread: 0, travel: 0 },
  wraith: { hint: "流火 · 穿过羽隙", wind: .78, length: 180, radius: 9, spread: .42, travel: 1 },
  demon:  { hint: "踏雷 · 进青圈或退到红圈外", wind: 1.12, length: 0, radius: 126, spread: 0, travel: 0 },
  bolt:   { hint: "追雷 · 离开脚下红圈", wind: .72, length: 0, radius: 33, spread: 0, travel: 0 },
}
const INNER = 44, REST = .32, TAU = 2 * Math.PI
const straight = [0], fan = [-1, 0, 1]
const clamp = (t: number) => Math.min(1, Math.max(t, 0))

export function wildBusy(s: GameState, e: Enemy) {
  return s.wild.cast?.id === e.id
}

export function clearWild(s: GameState, id: number) {
  if (s.wild.cast?.id === id) {
    s.wild.cast = null
    s.wild.next = s.time + .45
  }
}

export function wildHint(s: GameState) {
  const a = s.wild.cast
  return a && a.age < moves[a.move].wind ? moves[a.move].hint : ""
}

function cast(s: GameState, e: Enemy, move: Move) {
  const dx = s.player.x - e.x, dy = s.player.y - e.y
  const angle = dx || dy ? Math.atan2(dy, dx) : e.heading * Math.PI / 4
  const origin = move === "bolt" ? s.player : e
  if (dx || dy) e.heading = octant(dx, dy)
  e.attack = .06
  s.wild.cast = { id: e.id, move, x: origin.x, y: origin.y, angle, age: 0, hit: false }
}

function selectCaster(s: GameState) {
  let next: Enemy | undefined
  for (const e of s.enemies) {
    if ((e.rank !== "elite" && e.rank !== "boss") || e.hp <= 0 || e.attack || e.hitFlash > .1 ||
        (e.wildReady ?? 0) > s.time) continue
    const move = moves[e.kind]
    const d = Math.hypot(s.player.x - e.x, s.player.y - e.y)
    if (d > Math.min(146, move.length || move.radius)) continue
    if (!next || (e.rank === "boss" && next.rank !== "boss")) next = e
  }
  if (next) cast(s, next, next.kind)
}

function travelAt(a: Cast, age: number) {
  const m = moves[a.move]
  return m.length * clamp((age - m.wind) / m.travel)
}

// 用弹道局部坐标计算扫过的胶囊，低帧率下也不会穿过目标。
function touches(a: Cast, p: GameState["player"], start: number, end: number) {
  const m = moves[a.move]
  const dx = p.x - a.x, dy = p.y - a.y
  if (!m.length) {
    const d = Math.hypot(dx, dy)
    return d <= m.radius && (a.move !== "demon" || d >= INNER)
  }
  for (const side of m.spread ? fan : straight) {
    const angle = a.angle + side * m.spread
    const x = Math.cos(angle), y = Math.sin(angle)
    const along = Math.min(end, Math.max(start, dx * x + dy * y))
    if ((dx - x * along) ** 2 + (dy - y * along) ** 2 <= m.radius ** 2) return true
  }
  return false
}

export function updateWild(s: GameState, dt: number, hurt: (s: GameState, damage: number) => void) {
  if (s.oil || s.status !== "playing" || dt <= 0) return
  const a = s.wild.cast
  if (!a) {
    if (s.time >= s.wild.next) selectCaster(s)
    return
  }
  const e = s.enemies.find(enemy => enemy.id === a.id)
  if (!e || e.hp <= 0) {
    clearWild(s, a.id)
    return
  }
  const m = moves[a.move]
  const prev = a.age
  a.age += dt
  const released = a.age - m.wind
  if (released < 0) {
    e.attack = .06 + .43 * a.age / m.wind
    return
  }
  e.attack = .5 + .43 * clamp(released / (m.travel + REST))
  if (prev < m.wind + m.travel) {
    const start = m.travel ? travelAt(a, prev) : 0
    const end = m.travel ? travelAt(a, a.age) : m.length
    if (a.move === "wolf") {
      e.x = a.x + Math.cos(a.angle) * end
      e.y = a.y + Math.sin(a.angle) * end
    }
    if (!a.hit && touches(a, s.player, start, end)) {
      a.hit = true
      hurt(s, a.move === "bolt" ? Math.round(e.damage * .75) : e.damage)
    }
  }
  if (released < m.travel + REST) return
  if (a.move === "demon" && e.hp <= e.maxHp * .5) {
    // 追雷在第一击落地后才锁定，半血时仍给足第二次走位的时间。
    cast(s, e, "bolt")
  } else {
    e.attack = 0
    e.wildReady = s.time + (e.rank === "boss" ? 3.2 : 4.8)
    clearWild(s, e.id)
  }
}

type Brush = CanvasRenderingContext2D
const RED = "#a32c1c", LIGHT = "#ffebae", INK = "#3a2120", THUNDER = "#a6fcff"

function stroke(c: Brush, width: number, color: string) {
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

function circle(c: Brush, r: number, end = TAU) {
  c.beginPath()
  c.arc(0, 0, r, -Math.PI / 2, end - Math.PI / 2)
}

function roundMark(c: Brush, a: Cast, progress: number) {
  const r = moves[a.move].radius, inner = a.move === "demon" ? INNER : 0
  const thunder = a.move !== "corpse"
  const released = progress === 1
  const light = released && thunder ? THUNDER : LIGHT
  circle(c, (r + inner) * .5)
  stroke(c, r - inner, released && thunder ? "rgba(61,157,181,.28)" : "rgba(184,37,18,.27)")
  for (const radius of [r, inner]) {
    if (!radius) continue
    circle(c, radius)
    stroke(c, 4, INK)
    stroke(c, 2, released ? light : RED)
  }
  circle(c, r - 4, TAU * progress)
  stroke(c, 2.5, light)
  if (!released) return
  if (a.move === "bolt") {
    c.beginPath()
    c.moveTo(14, -109); c.lineTo(-8, -48); c.lineTo(8, -54); c.lineTo(0, 2)
    stroke(c, 7, "#305e79")
    stroke(c, 3, THUNDER)
    return
  }
  for (let i = 0; i < 10; i++) {
    c.rotate(TAU / 10)
    c.beginPath()
    c.moveTo(inner, 0); c.lineTo((r + inner) * .5, -5)
    c.lineTo((r + inner) * .56, 3); c.lineTo(r, i % 2 ? 5 : -2)
    stroke(c, 4, INK)
    stroke(c, 1.8, light)
  }
}

function lane(c: Brush, a: Cast, progress: number) {
  const m = moves[a.move]
  const length = m.length, r = m.radius
  if (progress < 1) {
    c.beginPath()
    c.moveTo(0, -r); c.arc(length, 0, r, -Math.PI / 2, Math.PI / 2)
    c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
    c.closePath()
    c.fillStyle = "rgba(196,44,18,.22)"
    c.fill()
    stroke(c, 2, RED)
    c.beginPath()
    c.moveTo(0, 0); c.lineTo(length * progress, 0)
    stroke(c, 3, INK)
    stroke(c, 1.6, LIGHT)
    c.beginPath()
    c.moveTo(length - 6, -5); c.lineTo(length + 1, 0); c.lineTo(length - 6, 5)
    stroke(c, 2.2, LIGHT)
  } else if (a.move === "spider") {
    c.beginPath(); c.moveTo(0, 0)
    for (let i = 1; i < 11; i++) c.lineTo(i * length / 11, i % 2 ? 4 : -4)
    c.lineTo(length, 0)
    stroke(c, 7, "#4e261b")
    stroke(c, 2, LIGHT)
  } else {
    const x = travelAt(a, a.age)
    c.beginPath(); c.moveTo(Math.max(0, x - 48), 0); c.lineTo(x, 0)
    stroke(c, 7, "rgba(175,55,25,.66)")
    stroke(c, 2, LIGHT)
    if (a.move === "wraith") {
      c.beginPath()
      c.moveTo(x - 23, -6)
      c.quadraticCurveTo(x + 7, -r * 1.5, x + r, 0)
      c.quadraticCurveTo(x, r * 1.5, x - 23, -6)
      c.fillStyle = "#e3441a"
      c.fill()
      stroke(c, 1.5, LIGHT)
    }
  }
}

export function drawWild(c: Brush, s: GameState) {
  const a = s.wild.cast
  if (!a || s.oil) return
  const m = moves[a.move], progress = clamp(a.age / m.wind)
  c.save()
  c.translate(a.x, a.y)
  c.lineJoin = "round"
  c.globalAlpha = 1 - clamp((a.age - m.wind - m.travel) / REST)
  if (m.length) {
    for (const side of m.spread ? fan : straight) {
      c.save()
      c.rotate(a.angle + m.spread * side)
      lane(c, a, progress)
      c.restore()
    }
  } else roundMark(c, a, progress)
  c.restore()
}

// 踏雷的内缘小于夔的身宽。在异兽上层补一线青白，标明可贴身躲避的区域。
export function drawThunderRim(c: Brush, s: GameState) {
  const a = s.wild.cast
  if (!a || a.move !== "demon" || a.age >= moves.demon.wind) return
  c.save()
  c.translate(a.x, a.y)
  circle(c, INNER)
  c.fillStyle = "rgba(32,195,153,.14)"
  c.fill()
  stroke(c, 5, "#134640")
  stroke(c, 2.5, "#a2ffe5")
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4)
    c.beginPath()
    c.moveTo(INNER - 2, -4)
    c.lineTo(INNER - 6, 0)
    c.lineTo(INNER - 2, 4)
    stroke(c, 3, "#1e3d40")
    stroke(c, 1.4, "#b2ffed")
  }
  c.fillStyle = "#0e584c"
  c.fillRect(-18, 20, 36, 15)
  c.fillStyle = "#d3fff4"
  c.font = "bold 12px 'KaiTi','STKaiti',serif"
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.fillText("安全", 0, 27.5)
  c.restore()
}
