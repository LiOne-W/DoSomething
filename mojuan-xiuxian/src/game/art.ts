import type { OilUpgrade } from "./oil-state"
import type { Enemy, PathId, UpgradeId } from "./engine"
import { ease, type Motion } from "./motion"
import { beastIndex, type Rank } from "./bestiary"

export const DECK_SCROLL = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/c93e1df5dbb1.webp"
export const DECK_ART: Record<PathId, string> = {
  sword: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/653293e1cb2e.webp",
  poison: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/3549d89122b8.webp",
  corpse: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/3bb25db2a41d.webp",
}
/** 动作载入前的五种异兽、三位修士与飞剑。 */
export const ATLAS = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/3e0816141e76.webp"
export const BEAST_PORTRAITS = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/f6edb6749248.webp"
const MEADOW = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/f00c75a88298.webp"
const SCENERY = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/382058275794.webp"
const BESTIARY = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/7632705580b6.webp"
const MIST = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/f1b271ec213a.webp"
const NETHER = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/5c9ebbab7dc2.webp"
const TREASURE = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/b73b76e7141b.webp"
export const MANUALS = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/140843d3aaa3.webp"

// 每行对应一道，依次为线装书、羊皮卷、玉简与佩玉，图案与功法对应。
export const manualTile: Record<Exclude<UpgradeId, OilUpgrade>, number> = {
  giantSword: 0, gengArray: 1, swordIntent: 2,
  viperPoison: 4, spiritPattern: 5, myriadPoison: 6,
  corpseRefining: 8, ghostBanner: 9, soulFire: 10, soulCapture: 11,
  elephantArmor: 12, dayan: 13, windRiding: 14, spiritSense: 15,
}

const FLIGHT = {
  sword: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/a84913ba9941.webp",
  poison: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/238b60301b4d.webp",
  corpse: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/42c5a498b87d.webp",
}

export const tile = { sword: 0, poison: 1, corpse: 2, wolf: 3, spider: 4, jiangshi: 5, wraith: 6, demon: 7, blade: 8 }
type Context = CanvasRenderingContext2D
type Node2D = { createImage?: () => HTMLImageElement }
type Blade = (ctx: Context, x: number, y: number, length: number, angle: number) => void
export interface PaintSet {
  fieldTop?: number
  missionHeight?: number
  meadow?: HTMLImageElement
  scenery?: HTMLImageElement
  treasure?: HTMLImageElement
  walker?: (ctx: Context, path: PathId, heading: number, frame: number, x: number, y: number, size: number, motion?: Motion, lift?: number) => void
  sprite?: (ctx: Context, index: number, x: number, y: number, size: number, flip?: boolean) => void
  blade?: Blade
  beast?: (ctx: Context, kind: Enemy["kind"], heading: number, frame: number, x: number, y: number, size: number, motion?: Motion, rank?: Rank) => boolean
  effect?: (ctx: Context, key: "mist" | "rug" | "soul" | "imp", phase: number, x: number, y: number,
    width: number, height: number, angle?: number, flip?: boolean) => boolean
}

function prepareAtlas(image: HTMLImageElement): PaintSet {
  const side = image.width / 3
  const sprite: PaintSet["sprite"] = (ctx, index, x, y, size, flip = false) => {
    if (flip) {
      ctx.save()
      ctx.scale(-1, 1)
      x = -x
    }
    ctx.drawImage(image, (index % 3) * side, Math.floor(index / 3) * side, side, side,
      x - size / 2, y - size / 2, size, size)
    if (flip) ctx.restore()
  }
  const blade: Blade = (ctx, x, y, length, angle) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle + Math.PI / 2)
    // 第九格的银刃沿 192 像素单格中轴，先在原图下描墨，巨剑升级也只露出约 0.9 的细边。
    const size = length * 1.12
    const widthScale = 1.75
    const sy = size / 192
    const sx = sy * widthScale
    ctx.strokeStyle = "#102f32"
    ctx.lineWidth = 1.8
    ctx.lineJoin = "round"
    ctx.beginPath()
    ctx.moveTo(-6 * sx, -5 * sy)
    ctx.lineTo(-5 * sx, -73 * sy)
    ctx.lineTo(0, -85 * sy)
    ctx.lineTo(5 * sx, -73 * sy)
    ctx.lineTo(6 * sx, -5 * sy)
    ctx.stroke()
    ctx.scale(widthScale, 1)
    sprite(ctx, tile.blade, 0, 0, size)
    ctx.restore()
  }
  return { sprite, blade }
}

// 东、东南、南、西南、西、西北、北、东北。西侧三个方向共享右侧的飞行姿态。
const ROWS = [2, 1, 0, 1, 2, 3, 4, 3]
const HEAD_X = [13, 7, 0, -7, -13, -8, 0, 8]

// summit 图集按整幅剪影裁切，飘带的宽度会带偏身体中心。以下为各姿态的
// 头冠、肩线相对第 0 格的偏移，按原图像素记录，镜像时与画面一同反转。
// 蓄势时保留少量俯身，受击只抵消一部分后仰，倒地不做头部配准。
const HERO_X = {
  sword:  [[0,1,-1,1,5,4,1], [0,4,-3,5,9,2,-3], [0,6,6,8,-1,-3,-4], [0,8,9,8,-8,-1,-5], [0,5,6,3,-4,-1,1]],
  poison: [[0,3,13,5,4,-3,3], [0,4,19,4,9,-1,-1], [0,6,19,5,1,-8,-8], [0,6,23,4,4,-3,1], [0,8,24,5,2,0,4]],
  corpse: [[0,1,8,2,5,4,5], [0,3,0,1,4,3,-1], [0,-1,-7,-1,-3,-4,-10], [0,3,-2,1,-3,0,-5], [0,3,6,1,-5,-1,2]],
}
const ACTION_Y = {
  sword:  [[2,0,-4], [6,0,-4], [1,2,-3], [4,1,-1], [4,0,0]],
  poison: [[2,1,-4], [3,1,-3], [2,1,-2], [4,0,-3], [5,1,0]],
  corpse: [[6,3,1], [10,5,0], [1,2,-1], [2,2,-1], [6,2,0]],
}

type Cel<T> = (ctx: Context, kind: T, dir: number, frame: number, x: number, y: number, size: number,
  align: boolean, hem?: boolean) => void

// 两张姿态在同一世界锚点短暂交接。source-over 会让下层再乘 (1-t)，
// 让旧姿态稍晚淡出，避免中段身体变透明。稳定帧仅一次 drawImage。
function paintPose<T>(draw: Cel<T>, ctx: Context, kind: T, dir: number, frame: number,
  x: number, y: number, size: number, motion?: Motion, turn?: number) {
  if (!motion || motion.phase >= 1 || motion.frame !== frame || motion.heading !== dir) {
    draw(ctx, kind, dir, frame, x, y, size, !!motion)
    return
  }
  const t = motion.phase * .55 + ease(motion.phase) * .45
  const alpha = ctx.globalAlpha
  if (turn !== undefined) {
    // 头部只绘一份。上身先换势，袖摆和发尾在下半幅交接。
    const oldX = x + turn * t, newX = oldX - turn
    if (t < .5) {
      draw(ctx, kind, motion.fromHeading, motion.fromFrame, oldX, y, size, true)
      ctx.globalAlpha = alpha * t
      draw(ctx, kind, dir, frame, newX, y, size, true, true)
    } else {
      draw(ctx, kind, dir, frame, newX, y, size, true)
      ctx.globalAlpha = alpha * (1 - t)
      draw(ctx, kind, motion.fromHeading, motion.fromFrame, oldX, y, size, true, true)
    }
  } else {
    ctx.globalAlpha = alpha * (1 - t ** 4)
    draw(ctx, kind, motion.fromHeading, motion.fromFrame, x, y, size, true)
    ctx.globalAlpha = alpha * t
    draw(ctx, kind, dir, frame, x, y, size, true)
  }
  ctx.globalAlpha = alpha
}

function flightCycle(image: HTMLImageElement, path: PathId): PaintSet["walker"] {
  const cell = image.width / 8
  const draw: Cel<PathId> = (ctx, current, heading, frame, x, y, size, align, hem) => {
    const flip = heading >= 3 && heading <= 5
    if (flip) {
      ctx.save()
      ctx.scale(-1, 1)
      x = -x
    }
    const row = ROWS[heading]
    if (align && frame < 7) {
      x -= HERO_X[current][row][frame] * size / cell
      if (frame >= 4) y -= ACTION_Y[current][row][frame - 4] * size / cell
    }
    // 从肩线到腰间分段加深，避免残留衣摆在腰间出现水平切口。
    if (hem) {
      const alpha = ctx.globalAlpha
      for (let i = 0; i < 3; i++) {
        const start = 32 + i * 12
        ctx.globalAlpha = alpha * (i + 1) * .25
        ctx.drawImage(image, frame * cell, row * cell + start, cell, 12,
          x - size / 2, y - size / 2 + start * size / cell, size, 12 * size / cell)
      }
      ctx.globalAlpha = alpha
    }
    const cut = hem ? 68 : 0
    const trim = cut * size / cell
    ctx.drawImage(image, frame * cell, row * cell + cut, cell, cell - cut,
      x - size / 2, y - size / 2 + trim, size, size - trim)
    if (flip) ctx.restore()
  }
  return (ctx, current, heading, frame, x, y, size, motion, lift = 0) => {
    if (current !== path) return
    // 侧飞时头颈在中心前方。换向的两格共用同一条头部轨迹。
    const turn = motion ? (HEAD_X[heading] - HEAD_X[motion.fromHeading]) * size / cell : 0
    paintPose(draw, ctx, current, heading, frame, x, y + lift, size, motion, turn)
  }
}

function texture(node: Node2D, src: string, ready: (image: HTMLImageElement) => void) {
  const image = node.createImage?.() ?? (typeof Image === "function" ? new Image() : null)
  if (!image) return
  image.onload = () => {
    if (image.width > 0 && image.height > 0) ready(image)
  }
  image.onerror = () => console.warn("画卷纹理暂不可用，沿用墨笔绘制")
  image.src = src
  return () => {
    image.onload = null
    image.onerror = null
  }
}

// 与山海异兽/pack.cjs 对应。行走帧的重心已在装帧时对齐。
const BEAST_STRATA = [
  { side: 96, cols: 20, top: 0 },
  { side: 128, cols: 15, top: 576 },
  { side: 144, cols: 10, top: 1600 },
]
function monsterCycle(image: HTMLImageElement): PaintSet["beast"] {
  const draw: Cel<number> = (ctx, species, dir, frame, x, y, size) => {
    const flip = dir >= 3 && dir <= 5
    if (flip) {
      ctx.save()
      ctx.scale(-1, 1)
      x = -x
    }
    // 每朝向六格，追击两帧、蓄势、出招、受击、倒地。
    const { side: s, cols, top } = BEAST_STRATA[Math.floor(species / 4)]
    const index = species % 4 * 30 + ROWS[dir] * 6 + Math.min(5, frame)
    const u = index % cols * s
    const v = top + Math.floor(index / cols) * s
    if (frame < 6) {
      ctx.drawImage(image, u, v, s, s, x - size / 2, y - size / 2, size, size)
    } else {
      // 化墨时六道笔痕向不同方向散开，上层先消散。
      const last = frame === 7
      for (let i = 0; i < 6; i++) {
        if (last && i % 2 === 0) continue
        const dx = (i % 2 ? 1 : -1) * (i + 1) * (last ? 1.9 : 0.63)
        const lift = (6 - i) * (last ? 2.2 : 0.45)
        const strip = s * (last ? 0.08 : 0.145)
        ctx.drawImage(image, u, v + i * s / 6, s, strip, x - size / 2 + dx,
          y - size / 2 + i * size / 6 - lift, size, strip * size / s)
      }
    }
    if (flip) ctx.restore()
  }
  return (ctx, kind, dir, frame, x, y, size, motion, rank) => {
    paintPose(draw, ctx, beastIndex(kind, rank), dir, frame, x, y, size, motion)
    return true
  }
}

const VFX = {
  mist: { count: 8, y: 0, columns: 4, w: 192, h: 192 },
  rug: { count: 4, y: 384, columns: 4, w: 192, h: 192 },
  soul: { count: 24, y: 0, columns: 6, w: 192, h: 116 },
  imp: { count: 24, y: 464, columns: 6, w: 132, h: 112 },
}

// 每张纹理独立生效。仅解码当局角色，换道统或重建画布时释放旧回调。
export function loadAtlas(node: Node2D, ready: (art: PaintSet) => void) {
  const art: PaintSet = {}
  const base = texture(node, ATLAS, (img) => {
    if (img.width !== img.height) return
    Object.assign(art, prepareAtlas(img))
    ready(art)
  })
  const ground = texture(node, MEADOW, (img) => {
    art.meadow = img
    ready(art)
  })
  const scenery = texture(node, SCENERY, (img) => {
    if (img.width !== img.height) return
    art.scenery = img
    ready(art)
  })
  const enemies = texture(node, BESTIARY, (img) => {
    if (img.width !== 1920 || img.height !== 2032) return
    art.beast = monsterCycle(img)
    ready(art)
  })
  let flight: ReturnType<typeof texture>
  let treasure: ReturnType<typeof texture>
  let clouds: ReturnType<typeof texture>
  let spirits: ReturnType<typeof texture>
  let mist: HTMLImageElement | undefined
  let nether: HTMLImageElement | undefined
  art.effect = (ctx, key, phase, x, y, w, h, rotation = 0, flip = false) => {
    const image = key === "mist" || key === "rug" ? mist : nether
    if (!image) return false
    const box = VFX[key]
    const f = Math.min(box.count - 1, Math.floor(Math.max(0, phase) * box.count))
    const sx = (f % box.columns) * box.w
    const sy = box.y + Math.floor(f / box.columns) * box.h
    if (rotation || flip) {
      ctx.save()
      ctx.translate(x, y)
      if (rotation) ctx.rotate(rotation)
      if (flip) ctx.scale(-1, 1)
      x = y = 0
    }
    ctx.drawImage(image, sx, sy, box.w, box.h, x - w / 2, y - h / 2, w, h)
    if (rotation || flip) ctx.restore()
    return true
  }
  function resetPath() {
    flight?.()
    clouds?.()
    spirits?.()
    treasure?.()
    flight = clouds = spirits = treasure = undefined
    mist = nether = undefined
    art.walker = undefined
  }
  return {
    select(path?: PathId) {
      resetPath()
      if (!path) return
      flight = texture(node, FLIGHT[path], (img) => {
        if (img.width !== 1280 || img.height !== 800) return
        art.walker = flightCycle(img, path)
        ready(art)
      })
      if (path !== "sword") {
        clouds = texture(node, MIST, (img) => {
          if (img.width !== 768 || img.height !== 576) return
          mist = img
          ready(art)
        })
      }
      if (path === "corpse") {
        spirits = texture(node, NETHER, (img) => {
          if (img.width !== 1152 || img.height !== 912) return
          nether = img
          ready(art)
        })
      }
      // 首次入场才请求，重选道统时复用已加载的图集。
      if (!art.treasure) {
        treasure = texture(node, TREASURE, (img) => {
          if (img.width !== 384 || img.height !== 384) return
          art.treasure = img
          ready(art)
        })
      }
    },
    release() {
      base?.()
      ground?.()
      scenery?.()
      enemies?.()
      resetPath()
    },
  }
}
