import type { GameState } from "./engine"
import type { PaintSet } from "./art"
import { GAME_W, GAME_H } from "./viewport"

type Brush = CanvasRenderingContext2D
const SIDE = 732
const CELL = 182
// 出生点周围手工留出一条山道。每项依次为景物、世界中心坐标和画幅。
const GARDEN: ReadonlyArray<readonly [number, number, number, number]> = [
  [1, 184, 246, 115], [0, 24, 171, 168], [5, 324, 193, 105],
  [6, 116, 284, 46], [6, 252, 284, 46], [2, 12, 293, 120],
  [4, 338, 401, 126], [3, 9, 466, 141], [7, 65, 548, 75],
  [0, 330, 596, 201], [8, 229, 626, 107], [5, 24, 682, 139],
]
const SIZES = [153, 162, 126, 112, 108, 113, 69, 75, 89]

function seed(x: number, y: number) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  return (h ^ (h >>> 15)) >>> 0
}

function drawGround(ctx: Brush, image: HTMLImageElement, x: number, y: number) {
  // 相邻地表共享边缘像素。只在地表层对齐到双倍画布的像素网格。
  const u = Math.round((x + 186) * 2) / 2
  const v = Math.round((y - 40) * 2) / 2
  for (let j = Math.floor(v / SIDE); j * SIDE < v + GAME_H; j++) {
    for (let i = Math.floor(u / SIDE); i * SIDE < u + GAME_W; i++) {
      const fx = i & 1
      const fy = j & 1
      ctx.save()
      ctx.translate((i + fx) * SIDE - u, (j + fy) * SIDE - v)
      ctx.scale(fx ? -1 : 1, fy ? -1 : 1)
      ctx.drawImage(image, 0, 0, SIDE, SIDE)
      ctx.restore()
    }
  }
  // 薄雾提亮战斗中心，石庭四角压暗。光照只作用于地面。
  const light = ctx.createRadialGradient(GAME_W / 2, GAME_H / 2, 24, GAME_W / 2, GAME_H / 2, 395)
  light.addColorStop(0, "rgba(255,249,230,0.46)")
  light.addColorStop(0.52, "rgba(204,216,214,0.16)")
  light.addColorStop(1, "rgba(23,31,44,0.43)")
  ctx.fillStyle = light
  ctx.fillRect(0, 0, GAME_W, GAME_H)
}

// 地表到达前保留移动参照，低网速下也能辨认前进方向。
function drawGrass(ctx: Brush, x: number, y: number) {
  ctx.fillStyle = "#d1d3cc"
  ctx.fillRect(0, 0, GAME_W, GAME_H)
  ctx.fillStyle = "#a2aca4"
  ctx.beginPath()
  for (let j = Math.floor(y / 76); j * 76 < y + GAME_H; j++) {
    for (let i = Math.floor(x / 76); i * 76 < x + GAME_W; i++) {
      const h = seed(i, j)
      const cx = i * 76 + (h % 59) - x
      const cy = j * 76 + ((h >>> 8) % 61) - y
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo(cx + 1, cy - 5, cx + 9, cy - 6)
      ctx.lineTo(cx, cy)
      ctx.lineTo(cx - 3, cy - 7)
      ctx.lineTo(cx + 1, cy - 3)
    }
  }
  ctx.fill()
}

function landmark(ctx: Brush, image: HTMLImageElement, idx: number, x: number, y: number, size: number, state: GameState) {
  const r = size / 2
  if (x < -r || x > GAME_W + r || y < -r || y > GAME_H + r) return
  const d = Math.hypot(x - GAME_W / 2, y - GAME_H / 2)
  const t = Math.min(1, Math.max(0, (d - r * 0.58) / 59))
  const cell = image.width / 3
  let opacity = 0.15 + 0.83 * t * t * (3 - 2 * t)
  // 林木与屋檐下的妖兽仍需清晰。只看最近的重叠程度，群怪不叠加透明度。
  const wx = x + state.player.x - GAME_W / 2
  const wy = y + state.player.y - GAME_H / 2
  for (let i = 0; i < state.enemies.length && opacity > 0.36; i++) {
    const e = state.enemies[i]
    const dx = e.x - wx
    const dy = e.y - wy
    const edge = r + e.radius + 23
    if (dx * dx + dy * dy >= edge * edge) continue
    const clear = Math.max(0, 1 - (edge - Math.sqrt(dx * dx + dy * dy)) / 38)
    opacity = Math.min(opacity, 0.36 + 0.62 * clear * clear * (3 - 2 * clear))
  }
  ctx.globalAlpha = idx === 8 ? opacity * 0.78 : opacity
  ctx.drawImage(image, (idx % 3) * cell, Math.floor(idx / 3) * cell, cell, cell, x - r, y - r, size, size)
  if (idx === 6) {
    const pulse = Math.sin(3 * state.time + wx)
    const lightY = y - size * 0.1
    ctx.fillStyle = "rgba(255,184,55,0.21)"
    ctx.beginPath()
    ctx.arc(x, lightY, size * (0.175 + pulse * 0.025), 0, 2 * Math.PI)
    ctx.fill()
    ctx.fillStyle = "#fff9d6"
    ctx.beginPath()
    ctx.arc(x, lightY, 1.8 + pulse * 0.65, 0, 2 * Math.PI)
    ctx.fill()
  }
}

export function drawTerrain(ctx: Brush, x: number, y: number, state: GameState, art?: PaintSet) {
  if (art?.meadow) drawGround(ctx, art.meadow, x, y)
  else drawGrass(ctx, x, y)
  const image = art?.scenery
  if (!image) return
  for (let k = 0; k < GARDEN.length; k++) {
    const a = GARDEN[k]
    landmark(ctx, image, a[0], a[1] - x, a[2] - y, a[3], state)
  }

  // 仅采样镜头周围的格子。相同坐标始终得到相同的景物，不消耗战斗随机数。
  for (let j = Math.floor((y - 98) / CELL); j * CELL < y + GAME_H + 98; j++) {
    for (let i = Math.floor((x - 98) / CELL); i * CELL < x + GAME_W + 98; i++) {
      const h = seed(i, j)
      if ((h & 7) === 0) continue
      const cx = i * CELL + 42 + ((h >>> 3) % 100)
      const cy = j * CELL + 42 + ((h >>> 10) % 100)
      if (cx > -105 && cx < 457 && cy > -62 && cy < 810) continue
      const idx = (h >>> 19) % SIZES.length
      landmark(ctx, image, idx, cx - x, cy - y, SIZES[idx] * (0.78 + (h >>> 26) / 160), state)
    }
  }
  ctx.globalAlpha = 1
}
