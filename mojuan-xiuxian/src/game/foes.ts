import { tile, type PaintSet } from "./art"
import { shadow } from "./field"
import type { Enemy, GameState } from "./engine"
import { drawInkSprite } from "./ink-sprites"
import { GAME_W, GAME_H } from "./viewport"

type Brush = CanvasRenderingContext2D
type Body = Pick<Enemy, "kind" | "radius" | "scale" | "x" | "y" | "heading">
const TAU = 2 * Math.PI
const SIZE = { wolf: 3.88, spider: 3.94, corpse: 3.9, wraith: 4.05, demon: 4.1 }
const COLOR = { wolf: "#bc3424", spider: "#a12b23", corpse: "#58355f", wraith: "#863660", demon: "#ba370f" }

function pose(ctx: Brush, e: Body, frame: number, x: number, y: number, art?: PaintSet) {
  const size = e.radius * SIZE[e.kind]
  if (art?.beast?.(ctx, e.kind, e.heading, frame, x, y, size)) return
  if (art?.sprite) {
    const left = e.heading >= 3 && e.heading <= 5
    const flip = e.kind === "wraith" || e.kind === "demon" ? left : !left
    art.sprite(ctx, e.kind === "corpse" ? tile.jiangshi : tile[e.kind], x, y, size, flip)
  } else {
    drawInkSprite(ctx, e.kind, x, y, e.scale * 1.25)
  }
}

// 蓄势时锁定进攻方向，先在地面露出朱色的弧线，再沿攻击方向劈下。
function warning(ctx: Brush, e: Enemy, angle: number) {
  const a = e.attack
  const reach = e.radius + (e.kind === "demon" ? 24 : 19)
  const charge = Math.min(1, a * 2)
  ctx.save()
  ctx.translate(e.x, e.y)
  ctx.rotate(angle)
  ctx.globalAlpha = a < 0.5 ? 0.4 + charge * 0.54 : Math.max(0, 1 - (a - 0.5) * 4)
  ctx.fillStyle = "rgba(202,48,21,0.17)"
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, reach, -1.1, 1.1)
  ctx.fill()
  ctx.strokeStyle = "#b63519"
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, reach, -1.1 * charge, 1.1 * charge)
  ctx.stroke()
  ctx.strokeStyle = "#fff3b3"
  ctx.lineWidth = a < 0.5 ? 1 : 3
  ctx.beginPath()
  ctx.arc(0, 0, reach - 2, -0.82 * charge, 0.82 * charge)
  ctx.stroke()
  ctx.restore()
}

function spark(ctx: Brush, x: number, y: number, radius: number, angle: number, p: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.globalAlpha = Math.min(1, (1 - p) * 2.5)
  const d = radius * (0.8 + p)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(-d * 1.6, 0)
  ctx.lineTo(0, -2.1)
  ctx.lineTo(d, 0)
  ctx.lineTo(-2, 2.1)
  ctx.fill()
  ctx.fillStyle = "#fff6c4"
  ctx.beginPath()
  ctx.moveTo(-d, 0)
  ctx.lineTo(-2, -1.2)
  ctx.lineTo(0, -d * 0.67)
  ctx.lineTo(2, -1.2)
  ctx.lineTo(d, 0)
  ctx.lineTo(1.3, 1.4)
  ctx.lineTo(0, d * 0.58)
  ctx.lineTo(-1.2, 1)
  ctx.fill()
  ctx.restore()
}

// 伤害数字上浮，刀光留在命中的世界坐标，近身时也能看清。
export function drawImpact(ctx: Brush, path: GameState["path"], x: number, y: number, r: number, angle: number, t: number) {
  const blade = path === "sword"
  const tone = blade ? "#16aea4" : path === "poison" ? "#aed840" : "#bc62ef"
  const radius = Math.min(20, r * 1.2)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + (blade ? 0.66 : -0.18))
  ctx.globalAlpha = Math.min(1, (1 - t) * 1.7)
  if (blade) {
    const length = radius * (1.62 + t * 0.68)
    ctx.fillStyle = "#184444"
    ctx.beginPath()
    ctx.moveTo(-length * 1.16, 9)
    ctx.quadraticCurveTo(0, -14, length * 1.08, -3)
    ctx.quadraticCurveTo(0, -6, -length * 1.16, 9)
    ctx.fill()
    ctx.fillStyle = tone
    ctx.beginPath()
    ctx.moveTo(-length, 6)
    ctx.quadraticCurveTo(2, -11, length, -3)
    ctx.quadraticCurveTo(0, -1, -length, 6)
    ctx.fill()
    ctx.fillStyle = "#fff9d6"
    ctx.beginPath()
    ctx.moveTo(-length * 0.9, 4)
    ctx.quadraticCurveTo(0, -7, length * 1.12, -3)
    ctx.quadraticCurveTo(0, -3, -length * 0.9, 4)
    ctx.fill()
  } else {
    ctx.strokeStyle = tone
    ctx.lineWidth = 2.6 - t * 1.8
    ctx.beginPath()
    ctx.arc(0, 0, (0.65 + t * 0.75) * r, 0, TAU)
    ctx.stroke()
  }
  if (t < 0.34) {
    ctx.fillStyle = "rgba(255,255,222,0.69)"
    ctx.beginPath()
    ctx.arc(0, 0, r * (1 - t * 1.8), 0, TAU)
    ctx.fill()
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4
    const distance = radius * (0.6 + (i % 3 + 1) * 0.65 * t)
    ctx.fillStyle = i % 3 === 0 ? "#203b37" : i % 2 ? "#fff5b0" : tone
    ctx.beginPath()
    ctx.arc(distance * Math.cos(a), distance * Math.sin(a), (1 - t) * (1.7 + i % 2), 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

export function drawFoe(ctx: Brush, state: GameState, e: Enemy, art?: PaintSet) {
  const r = e.radius
  const a = e.attack
  const angle = e.heading * Math.PI / 4
  const hurt = e.hitFlash > 0
  let x = e.x, y = e.y
  let frame = e.stride < 0.5 ? 0 : 1
  const stride = Math.abs(Math.sin(e.stride * TAU))
  if (e.kind === "wraith") y -= 3 + Math.sin(state.time * 4 + e.phase) * 3
  else if (!a) y -= stride * (e.kind === "corpse" ? 4.8 : r * 0.13)
  shadow(ctx, x, e.y + r, r * (e.kind === "wraith" ? 0.75 : 1.05))
  if (a) {
    if (a < 0.75) warning(ctx, e, angle)
    const thrust = a < 0.36 ? -a : a < 0.5 ? (a - 0.36) * 7 - 0.36 : Math.max(0, (0.86 - a) * 1.72)
    x += Math.cos(angle) * r * thrust
    y += Math.sin(angle) * r * thrust
    frame = a < 0.42 ? 2 : a < 0.78 ? 3 : 0
  }
  if (hurt) {
    const elapsed = 1 - e.hitFlash / 0.16
    const recoil = Math.sin(elapsed * Math.PI) * (e.kind === "demon" ? 2.2 : 5)
    x += e.hitX * recoil
    y += e.hitY * recoil - recoil * 0.45
    if (elapsed < 0.77) frame = 4
  }
  pose(ctx, e, frame, x, y, art)
  if (e.poisonTime > 0) {
    ctx.fillStyle = "rgba(133,236,43,0.31)"
    ctx.beginPath()
    ctx.arc(x, y, r * 0.92, 0, TAU)
    ctx.fill()
  }
  if (hurt) spark(ctx, x, y, r, Math.atan2(e.hitY, e.hitX) - 0.65, 1 - e.hitFlash / 0.16, "#e57d14")
  if (e.hp < e.maxHp) {
    const w = e.kind === "demon" ? 48 : 23
    const top = y - r * 1.57 - 6
    ctx.fillStyle = "rgba(40,24,18,0.62)"
    ctx.fillRect(x - w / 2, top, w, 3.5)
    ctx.fillStyle = hurt ? "#ffb037" : "#be3524"
    ctx.fillRect(x - w / 2, top, w * Math.max(0, e.hp / e.maxHp), 3.5)
  }
}

export function drawDeaths(ctx: Brush, state: GameState, art?: PaintSet) {
  for (const e of state.deaths) {
    if (Math.abs(e.x - state.player.x) > GAME_W / 2 + 66 || Math.abs(e.y - state.player.y) > GAME_H / 2 + 66) continue
    const p = e.progress
    const r = e.radius
    const offset = r * (1 - (1 - p) ** 3)
    const x = e.x + e.hitX * offset
    const y = e.y + e.hitY * offset - Math.sin(Math.PI * Math.min(1, p * 2)) * r * 0.65 + r * Math.min(p, 0.5)
    ctx.save()
    ctx.globalAlpha = Math.min(1, (1 - p) * 2.4)
    pose(ctx, e, p < 0.14 ? 4 : p < 0.37 ? 5 : p < 0.61 ? 6 : 7, x, y, art)
    if (p < 0.36) spark(ctx, x, y, r * 1.4, Math.atan2(e.hitY, e.hitX) - 0.85, p / 0.36, COLOR[e.kind])
    ctx.fillStyle = COLOR[e.kind]
    for (let j = 0; j < 5; j++) {
      const theta = e.heading + j * 2.4
      const d = (0.65 + p * 1.6) * r
      ctx.beginPath()
      ctx.arc(x + d * Math.cos(theta), y + d * Math.sin(theta) - 9 * p, (1 - p) * (1.7 + j % 3), 0, TAU)
      ctx.fill()
    }
    ctx.restore()
  }
}
