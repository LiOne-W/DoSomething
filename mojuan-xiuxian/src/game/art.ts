import type { Enemy, PathId, UpgradeId } from "./engine"

export const DECK_NIGHT = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/4708e0dbb0eb.webp"
export const DECK_ART: Record<PathId, string> = {
  sword: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/653293e1cb2e.webp",
  poison: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/3549d89122b8.webp",
  corpse: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/3bb25db2a41d.webp",
}
/** 三位修士、五只妖兽和飞剑共用一张透明图集。 */
export const ATLAS = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/e57dcc9c15a9.webp"
export const PANEL = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/a2f6261cf74e.webp"
const MEADOW = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/1e5169aa7b35.webp"
const SCENERY = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/0fe956faf7c8.webp"
const BESTIARY = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/1a99a0759c7b.webp"
const MIST = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/f1b271ec213a.webp"
const NETHER = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/5c9ebbab7dc2.webp"
const TREASURE = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/b73b76e7141b.webp"
export const MANUALS = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/140843d3aaa3.webp"

// 每行对应一道，依次为线装书、羊皮卷、玉简与佩玉，图案与功法对应。
export const manualTile: Record<UpgradeId, number> = {
  giantSword: 0, gengArray: 1, swordIntent: 2,
  viperPoison: 4, spiritPattern: 5, myriadPoison: 6,
  corpseRefining: 8, ghostBanner: 9, soulFire: 10, soulCapture: 11,
  elephantArmor: 12, dayan: 13, windRiding: 14, spiritSense: 15,
}

const FLIGHT = {
  sword: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/406eb42cae89.webp",
  poison: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/a6b413846a45.webp",
  corpse: "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/15a23c882d7a.webp",
}

export const tile = { sword: 0, poison: 1, corpse: 2, wolf: 3, spider: 4, jiangshi: 5, wraith: 6, demon: 7, blade: 8 }
type Context = CanvasRenderingContext2D
type Node2D = { createImage?: () => HTMLImageElement }
type Blade = (ctx: Context, x: number, y: number, length: number, angle: number) => void
export interface PaintSet {
  meadow?: HTMLImageElement
  scenery?: HTMLImageElement
  treasure?: HTMLImageElement
  walker?: (ctx: Context, path: PathId, heading: number, frame: number, x: number, y: number, size: number) => void
  sprite?: (ctx: Context, index: number, x: number, y: number, size: number, flip?: boolean) => void
  blade?: Blade
  beast?: (ctx: Context, kind: Enemy["kind"], heading: number, frame: number, x: number, y: number, size: number) => boolean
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
function flightCycle(image: HTMLImageElement, path: PathId): PaintSet["walker"] {
  const cell = image.width / 8
  return (ctx, current, heading, frame, x, y, size) => {
    if (current !== path) return
    const flip = heading >= 3 && heading <= 5
    if (flip) {
      ctx.save()
      ctx.scale(-1, 1)
      x = -x
    }
    ctx.drawImage(image, frame * cell, ROWS[heading] * cell, cell, cell,
      x - size / 2, y - size / 2, size, size)
    if (flip) ctx.restore()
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

const BEAST_COLUMN = { wolf: 0, spider: 1, corpse: 2, wraith: 3, demon: 4 }
function monsterCycle(image: HTMLImageElement): PaintSet["beast"] {
  const s = image.width / 15
  return (ctx, kind, dir, frame, x, y, size) => {
    const flip = dir >= 3 && dir <= 5
    if (flip) {
      ctx.save()
      ctx.scale(-1, 1)
      x = -x
    }
    // 每类妖兽占两行，每朝向六格：追击两帧、蓄势、扑击、受击、倒地。
    const index = BEAST_COLUMN[kind] * 30 + ROWS[dir] * 6 + Math.min(5, frame)
    const u = (index % 15) * s
    const v = Math.floor(index / 15) * s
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
    if (img.width !== 1920 || img.height !== 1280) return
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
