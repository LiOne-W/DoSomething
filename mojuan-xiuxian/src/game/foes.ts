import { tile, type PaintSet } from "./art"
import { BEASTS, RANK_TITLE, beastIndex } from "./bestiary"
import { shadow } from "./field"
import type { Enemy, GameState } from "./engine"
import { GAME_W, GAME_H } from "./viewport"
import { ease, foePose, POUNCE_DISTANCE, POUNCE_HALF_TIME } from "./motion"
import { wildBusy } from "./wild-attacks"

type Brush = CanvasRenderingContext2D
type Body = Pick<Enemy, "kind" | "rank" | "heading" | "motion">
const TAU = 2 * Math.PI
// 顺序同图录。绘制尺寸只随阶位改变，受击半径、难度成长和死亡帧都不改变身量。
const SIZE = [50, 46, 54, 50, 76, 72, 80, 76, 112]
const COLOR = { wolf: "#bc3424", spider: "#a12b23", corpse: "#58355f", wraith: "#863660", demon: "#ba370f" }
const FONT = "'KaiTi','STKaiti',serif"

function pose(ctx: Brush, e: Body, frame: number, x: number, y: number, art?: PaintSet) {
  const index = beastIndex(e.kind, e.rank)
  const size = SIZE[index]
  if (art?.beast?.(ctx, e.kind, e.heading, frame, x, y, size, e.motion, e.rank)) return
  if (art?.sprite) {
    const left = e.heading >= 3 && e.heading <= 5
    art.sprite(ctx, e.kind === "corpse" ? tile.jiangshi : tile[e.kind], x, y, size, left)
  } else {
    // 两张图集均未就绪时暂用兽名印，避免开局闪现旧怪物。
    const name = BEASTS[beastIndex(e.kind)].name
    ctx.save()
    ctx.fillStyle = "#203037"
    ctx.beginPath()
    ctx.arc(x, y, size * .33, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = "#cfb37f"
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.font = `bold ${Math.floor(size * .52 / Math.max(2, name.length))}px ${FONT}`
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = "#fff4df"
    ctx.fillText(name, x, y)
    ctx.restore()
  }
}

// 足下两道墨痕，端点鎏金。只沿横向铺开，和可造成伤害的圆环区分。
function crest(ctx: Brush, x: number, y: number, size: number, boss: boolean) {
  const w = size * .39
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = boss ? "rgba(33,49,61,.66)" : "rgba(39,58,57,.5)"
  ctx.beginPath()
  ctx.moveTo(-w, 0)
  ctx.quadraticCurveTo(0, 13, w, 0)
  ctx.quadraticCurveTo(0, 5, -w, 0)
  ctx.fill()
  ctx.strokeStyle = boss ? "#f9c476" : "#d5c399"
  ctx.lineWidth = boss ? 1.5 : 1
  ctx.beginPath()
  ctx.moveTo(-w, 0)
  ctx.quadraticCurveTo(0, 12, w, 0)
  if (boss) {
    ctx.moveTo(-w * .64, 6)
    ctx.quadraticCurveTo(0, 12, w * .64, 6)
  }
  ctx.stroke()
  ctx.restore()
}

// 名签固定在地面坐标上方，避开扑击起伏、受击后坐及主角身形。
function nameplate(ctx: Brush, state: GameState, e: Enemy, x: number, y: number, casting: boolean) {
  const index = beastIndex(e.kind, e.rank)
  const { name, rank } = BEASTS[index]
  const common = rank === "common", boss = rank === "boss"
  if (common && e.hp >= e.maxHp) return
  const tracked = state.oil?.elite === e.id
  // 首卷的引铃目标已有常驻血条，头顶仅留阶位小印。破甲时让位给裂纹倒计时。
  if (tracked && state.oil?.boss?.phase === "broken") return
  const width = common ? 23 : tracked ? 27 : 32 + name.length * (boss ? 14 : 12)
  const top = y - SIZE[index] * .5 - (common ? 4 : 14)
  const gap = Math.max(Math.abs(state.player.x - x) - width / 2, Math.abs(state.player.y - top) - 12)
  const opacity = ease((gap - 10) / 19)
  if (!opacity) return
  // 两道名签靠拢时，让首领或先入场的同阶异兽居前，避免名字叠字。
  if (!common) {
    for (const other of state.enemies) {
      if (other.id === e.id || (other.rank !== "elite" && other.rank !== "boss")) continue
      if (other.rank === rank ? other.id > e.id : boss) continue
      const otherTop = other.y - SIZE[beastIndex(other.kind, other.rank)] * .5 - 14
      if (Math.abs(otherTop - top) < 24 && Math.abs(other.x - x) < width / 2 + 44) return
    }
  }
  ctx.save()
  ctx.translate(x, top)
  ctx.globalAlpha *= opacity
  const half = width / 2
  const trim = boss ? "#ecc47d" : "#d2bf96"
  const ink = "#192c30"
  if (!common && !casting) {
    ctx.fillStyle = "rgba(21,34,38,.89)"
    ctx.beginPath()
    ctx.moveTo(-half - 5, -6)
    ctx.lineTo(-half + 1, -9)
    ctx.lineTo(half + 4, -8)
    ctx.lineTo(half + 1, -4)
    ctx.lineTo(half + 5, 5)
    ctx.lineTo(half, 8)
    ctx.lineTo(-half - 4, 8)
    ctx.lineTo(-half - 1, 1)
    ctx.fill()
    ctx.fillStyle = boss ? "#973c2c" : "#3a5e5c"
    ctx.fillRect(-half + 1, -7, 24, 14)
    ctx.fillStyle = trim
    ctx.fillRect(-half, -9, width, .8)
    ctx.fillRect(-half + 24, -5, .8, 10)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.font = `bold 10px ${FONT}`
    ctx.fillStyle = "#fff0c6"
    ctx.fillText(RANK_TITLE[rank], -half + 13, 0)
    if (!tracked) {
      ctx.font = `bold ${boss ? 13 : 12}px ${FONT}`
      ctx.fillStyle = "#fff8e7"
      ctx.fillText(name, 13, 0)
    }
  }
  if (!tracked) {
    const h = boss ? 4 : common ? 2 : 3
    const barY = common ? 0 : 8
    ctx.fillStyle = common ? "rgba(40,24,18,.68)" : ink
    ctx.fillRect(-half - 1, barY - 1, width + 2, h + 2)
    ctx.fillStyle = e.hitFlash > 0 ? "#ffb64c" : common ? "#be3929" : "#ce5138"
    ctx.fillRect(-half, barY, width * Math.max(0, e.hp / e.maxHp), h)
    if (boss) {
      ctx.fillStyle = trim
      ctx.fillRect(-.7, barY - 1, 1.4, h + 2)
    }
  }
  ctx.restore()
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
  const casting = !state.oil && wildBusy(state, e)
  const angle = e.heading * Math.PI / 4
  const hurt = e.hitFlash > 0
  let x = e.x, y = e.y
  const frame = foePose(e)
  const gait = ease(e.motion?.gait ?? 1)
  const beat = Math.sin(e.stride * TAU)
  if (e.kind === "wraith") y -= 3 + Math.sin(state.time * 3.6 + e.phase) * 2.2
  else if (gait) {
    if (e.kind === "corpse") {
      const t = Math.min(1, e.stride / .84)
      y -= 4.5 * Math.sin(t * Math.PI) ** 2 * gait
    } else if (e.kind === "wolf") {
      y -= (1 - Math.cos(e.stride * TAU)) * 1.12 * gait
    } else if (e.kind === "spider") {
      // 肥遗六足交替，蛇身横摆。夔以独足落地，每周期仅有一次起伏。
      const sway = beat * .68 * gait
      x -= Math.sin(angle) * sway
      y += Math.cos(angle) * sway - beat * beat * gait * r * .045
    } else {
      y -= (1 - Math.cos(e.stride * TAU)) * 2.1 * gait
    }
  }
  let groundX = e.x, groundY = e.y
  const mob = state.oil?.mobs[e.id]
  if (mob?.move === "pounce" && (mob.wind > 0 || a >= .5)) {
    // 伤害和位置仍在扑中的瞬间结算。用判定前后各 80 ms 走完弧线，
    // 后半段扣掉已经计入世界坐标的位移，让身体、投影、血条同步落地。
    const struck = a >= .5
    const t = ease(.5 + (struck ? a - .5 : -mob.wind) / (2 * POUNCE_HALF_TIME))
    const shift = POUNCE_DISTANCE * (struck ? t - 1 : t)
    const dx = shift * Math.cos(mob.angle), dy = shift * Math.sin(mob.angle)
    x += dx
    y += dy - 4 * Math.sin(Math.PI * t)
    groundX += dx
    groundY += dy
  }
  const size = SIZE[beastIndex(e.kind, e.rank)]
  const floor = groundY + size * (e.kind === "demon" ? .41 : .36)
  shadow(ctx, groundX, floor, size * (e.kind === "wraith" ? .18 : .27), e.rank === "common")
  if (!casting && (e.rank === "elite" || e.kind === "demon")) crest(ctx, groundX, floor, size, e.kind === "demon")
  if (a && !casting) {
    if (!state.oil && a < 0.75) warning(ctx, e, angle)
    if (!state.oil || (mob && mob.move !== "pounce")) {
      const crouch = ease(a / .32) - ease((a - .32) / .18)
      const release = ease((a - .32) / .2) - ease((a - .52) / .39)
      const thrust = -.21 * crouch + .48 * release
      const power = r * (state.oil ? .56 : 1)
      x += Math.cos(angle) * power * thrust
      y += Math.sin(angle) * power * thrust + power * (.1 * crouch - .065 * release)
    }
  }
  if (hurt) {
    const elapsed = 1 - (e.recoil?.left ?? e.hitFlash) / .16
    const recoil = Math.sin(elapsed * Math.PI) ** 2 * (a ? 1 : e.kind === "demon" ? 1.65 : 3.4)
    x += (e.recoil?.x ?? e.hitX) * recoil
    y += (e.recoil?.y ?? e.hitY) * recoil - recoil * .35
  }
  pose(ctx, e, frame, x, y, art)
  if (e.poisonTime > 0) {
    ctx.fillStyle = "rgba(133,236,43,0.31)"
    ctx.beginPath()
    ctx.arc(x, y, r * 0.92, 0, TAU)
    ctx.fill()
  }
  if (hurt) spark(ctx, x, y, r, Math.atan2(e.hitY, e.hitX) - 0.65, 1 - e.hitFlash / 0.16, "#e57d14")
  const hammer = mob?.move === "hammer" && mob.wind > 0 && Math.sin(mob.angle) < 0
  nameplate(ctx, state, e, groundX, groundY, casting || hammer)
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
