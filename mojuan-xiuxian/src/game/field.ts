import { tile, type PaintSet } from "./art"
import { drawInkSprite } from "./ink-sprites"
import { ease, heroPose } from "./motion"
import type { GameState } from "./engine"

type Brush = CanvasRenderingContext2D

export function shadow(ctx: Brush, x: number, y: number, width: number, contact = false) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, 0.28)
  ctx.fillStyle = contact ? "rgba(31,42,42,.22)" : "rgba(41,54,53,0.13)"
  ctx.beginPath()
  ctx.moveTo(-width * 1.24, 1)
  ctx.quadraticCurveTo(-width * 0.18, -width * 1.42, width, -1)
  ctx.quadraticCurveTo(width * 0.26, width * 1.51, -width * 1.24, 1)
  ctx.fill()
  ctx.fillStyle = contact ? "rgba(23,35,35,.25)" : "rgba(29,45,45,0.11)"
  ctx.beginPath()
  ctx.arc(0, 0, width * 0.49, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// 飞行中的风痕留在身后，脚下的投影落在地表，角色中心不随风痕摆动。
function wind(ctx: Brush, state: GameState, color: string) {
  const p = state.player
  const fast = state.buffs.haste > 0
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.rotate(p.heading * Math.PI / 4)
  for (let i = 0; i < (fast ? 6 : 3); i++) {
    const t = (state.time * (fast ? 2.1 : 1.55) + i * 0.36) % 1
    const side = (i % 2 ? 1 : -1) * (9 + i * 2.9)
    const end = -16 - t * (fast ? 47 : 25)
    ctx.globalAlpha = Math.sin(t * Math.PI) * (fast ? 0.86 : 0.58)
    ctx.fillStyle = i % 3 ? "#fff7c4" : color
    ctx.beginPath()
    ctx.moveTo(-4, side * 0.54)
    ctx.quadraticCurveTo(end * 0.65, side + 3, end, side + 2 * Math.cos(t * 6))
    ctx.quadraticCurveTo(end * 0.42, side - 2, -4, side * 0.54)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(end - 4, side, 1.4 - t, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function mount(ctx: Brush, state: GameState, y: number, art?: PaintSet) {
  const p = state.player
  const t = state.time
  const theta = p.heading * Math.PI / 4
  const dx = Math.cos(theta)
  const dy = Math.sin(theta)
  if (state.path === "sword") {
    const angle = Math.atan2(0.44 * dy, dx)
    const length = 74 - Math.abs(dy) * 23
    ctx.save()
    ctx.translate(p.x, y)
    ctx.rotate(angle)
    ctx.fillStyle = "rgba(91,254,242,0.48)"
    ctx.beginPath()
    ctx.moveTo(length * 0.6, 0)
    ctx.quadraticCurveTo(-5, -13, -length * 0.72, 0)
    ctx.quadraticCurveTo(-5, 13, length * 0.6, 0)
    ctx.fill()
    if (art?.blade) art.blade(ctx, 0, 0, length, 0)
    else {
      ctx.fillStyle = "#e6fffe"
      ctx.fillRect(-length * 0.46, -2, length * 0.94, 4)
      ctx.fillStyle = "#9a540f"
      ctx.fillRect(-length * 0.25, -8, 4, 16)
    }
    ctx.restore()
  } else if (state.path === "poison") {
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.78 + i * 0.35) % 1
      const x = p.x - dx * phase * 14 + (i - 1) * 9
      const cy = y - dy * phase * 9 + Math.sin(t * 6 + i) * 2
      if (!art?.effect?.(ctx, "mist", phase, x, cy, 42, 21)) {
        ctx.fillStyle = "rgba(93,180,48,0.82)"
        ctx.beginPath()
        ctx.arc(x, cy, 8, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (!art?.effect?.(ctx, "rug", (t * 1.5) % 1, p.x, y, 66, 64, dx * dy * 0.26, dx < 0)) {
    ctx.fillStyle = "#522c63"
    ctx.fillRect(p.x - 25, y - 6, 50, 13)
    ctx.strokeStyle = "#eaba5e"
    ctx.lineWidth = 1.6
    ctx.strokeRect(p.x - 24, y - 4, 48, 10)
  }
}

export function drawCultivator(ctx: Brush, state: GameState, color: string, art?: PaintSet) {
  const p = state.player
  const moving = !!(p.dirX || p.dirY)
  const fast = state.buffs.haste > 0
  const fallen = state.status === "gameover"
  const frame = heroPose(state)
  const lift = fallen ? 0 : 1.15 * Math.sin(state.time * 3.15) + .45 * Math.sin(p.walkPhase)
  const feet = p.y + 34
  shadow(ctx, p.x, feet + 11, 14 + Math.sin(state.time * 3) * 1.65)
  if (p.walking) wind(ctx, state, color)
  if (fast && !fallen) mount(ctx, state, feet + lift, art)
  else if (!fallen) {
    ctx.save()
    ctx.translate(p.x, feet + lift)
    ctx.scale(1, 0.27)
    for (let i = 0; i < 2; i++) {
      const a = state.time * 2.3 + i * Math.PI
      ctx.strokeStyle = i ? "#fff2bb" : color
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, 0, 17, a, a + 2.4)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (!fallen && (state.buffs.shield > 0 || p.invuln > 0)) {
    ctx.strokeStyle = state.buffs.shield > 0 ? "#d49934" : "rgba(171,42,18,0.7)"
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(p.x, p.y, 27, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.save()
  if (!fallen && state.enemies.some(e => (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (34 + e.radius) ** 2)) {
    // 只在近身交叠时给衣袍衬一层宣纸亮边，避免遮住敌方预警。
    ctx.shadowColor = "#fff8df"
    ctx.shadowBlur = 6
  }
  // 无敌护身只留外圈。真正受到伤害才有一次短促明暗变化。
  if (!fallen && p.hurtLeft > 0) ctx.globalAlpha = 1 - .18 * Math.sin(p.hurtLeft / .16 * Math.PI)
  if (fallen) ctx.translate(0, 9 * ease((.5 - p.fallLeft) / .28))
  if (art?.walker) art.walker(ctx, state.path, p.heading, frame, p.x, p.y, 80, p.motion, lift)
  else if (art?.sprite) art.sprite(ctx, tile[state.path], p.x, p.y, 80, p.facing < 0)
  else drawInkSprite(ctx, "cultivator", p.x, p.y, 2.9)
  ctx.restore()
  if (moving) {
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.atan2(p.dirY, p.dirX))
    ctx.beginPath()
    ctx.moveTo(38, 0)
    ctx.lineTo(30, -4)
    ctx.lineTo(32, 0)
    ctx.lineTo(30, 4)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 1
    ctx.strokeStyle = "#ffe198"
    ctx.stroke()
    ctx.restore()
  }
}
