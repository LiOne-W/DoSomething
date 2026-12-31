import type { GameState } from "./engine"
import type { PaintSet } from "./art"
import { ease } from "./motion"
import { GAME_W, GAME_H } from "./viewport"

type Brush = CanvasRenderingContext2D
const SIDE = 1056
const XIAOCI = 2
const LIUBO = 4
// 六列图集，按行依次为聚落、山石、林木、浅滩。景物宽度使用世界单位，人物约高 68。
const TEMPLE = 0, SHOP = 1, MINE = 2, HOIST = 3, TOWER = 4, BRIDGE = 5, HALL = 6, GATE = 7, PIER = 8
const PEAK = 9, RIDGE = 14, ROCK = 15, ORE = 16, SLAB = 17
const GROVE = 18, PINE = 19, BAMBOO = 20, MAPLE = 21, PLUM = 22, SNAG = 23, GRASS = 24, WALL = 25, CRATES = 26
const HILLS = 27, REEDS = 28, SCREE = 29, POOL = 30, WAVE = 31, REEF = 32, ROAD = 33, FENCE = 34, BANK = 35
// 原纸偏灰，各地以半透明暖色罩染，保留纸纹。东海的青绿只落在山石和岸边。
const PLACES = [
  { name: "玉山", verse: "西王母居", tint: "#f4edd380", sites: [TEMPLE, GATE, HALL, BRIDGE, TOWER],
    edge: [BAMBOO, PLUM, PINE, GROVE, ROCK], detail: [GRASS, REEDS, ROAD, WALL, POOL] },
  { name: "太华山", verse: "四面如削", tint: "#ffe6bf80", sites: [GATE, HALL, TOWER],
    edge: [ORE, SNAG, SLAB, ROCK], detail: [BANK, ROAD, SCREE, CRATES, FENCE] },
  { name: "小次山", verse: "上玉下铜", tint: "#fce7ce80", sites: [HOIST, MINE, SHOP, GATE],
    edge: [PINE, ORE, MAPLE, GROVE, ORE], detail: [CRATES, SCREE, FENCE, REEDS, BANK] },
  { name: "章莪山", verse: "瑶碧盈山", tint: "#edf1d980", sites: [GATE, BRIDGE, TOWER],
    edge: [SLAB, SCREE, RIDGE], detail: [BANK, ROAD, SCREE, CRATES] },
  { name: "流波山", verse: "东海风雨", tint: "#f8edd080", sites: [PIER, HALL, BRIDGE],
    edge: [SLAB, REEF, WAVE], detail: [REEF, WAVE, CRATES, WAVE] },
]
export function landscape(story = false) {
  const current = story ? XIAOCI : 0
  return { current, previous: current, since: 0 }
}

// 无尽在两波精英之间换景，夔在场时海景占先。剧情则由铜井映入东海。
export function updateLandscape(s: GameState) {
  const atSea = s.oil ? s.oil.stage === "boss" && !s.oil.defeated
    : s.enemies.some(e => e.kind === "demon" && e.hp > 0)
  const next = atSea ? LIUBO : s.oil ? XIAOCI : Math.max(0, Math.floor((s.time - 4) / 16)) % 4
  const view = s.landscape
  if (next === view.current) return
  view.previous = view.current
  view.current = next
  view.since = s.time
}

function seed(x: number, y: number) {
  let h = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  return (h ^ (h >>> 15)) >>> 0
}

// 只有没有方向性的纸面肌理镜像平铺。山、树与房屋始终正立，和战斗对象共享相机。
function ground(c: Brush, image: HTMLImageElement, x: number, y: number) {
  const u = Math.round((x + 186) * 2) / 2
  const v = Math.round((y - 40) * 2) / 2
  for (let j = Math.floor(v / SIDE); j * SIDE < v + GAME_H; j++) {
    for (let i = Math.floor(u / SIDE); i * SIDE < u + GAME_W; i++) {
      const fx = i & 1, fy = j & 1
      c.save()
      c.translate((i + fx) * SIDE - u, (j + fy) * SIDE - v)
      c.scale(fx ? -1 : 1, fy ? -1 : 1)
      c.drawImage(image, 0, 0, SIDE, SIDE)
      c.restore()
    }
  }
}

// 极淡的界栏也随地面移动，素材尚未解码时仍有方向参照。
function ruling(c: Brush, x: number, y: number) {
  const gap = 88
  c.beginPath()
  for (let i = Math.ceil((x - 48) / gap); i * gap + 48 < x + GAME_W; i++) {
    const px = i * gap + 48 - x
    c.moveTo(px, 0)
    c.lineTo(px, GAME_H)
  }
  for (let j = Math.ceil((y - 52) / gap); j * gap + 52 < y + GAME_H; j++) {
    const py = j * gap + 52 - y
    c.moveTo(0, py)
    c.lineTo(GAME_W, py)
  }
  c.strokeStyle = "#695b4107"
  c.lineWidth = .5
  c.stroke()
}

type Site = readonly [id: number, x: number, y: number, width: number, wash?: number]
// 取景框外也有场景。入口一带留出走位、矿车驶入和守井的位置。
const ENTRANCE: ReadonlyArray<readonly Site[]> = [
  [
    [HILLS, 292, 98, 200], [PEAK, 162, 147, 254], [GROVE, 9, 198, 125],
    [BAMBOO, 306, 202, 127], [ROAD, 163, 305, 119], [GATE, 192, 220, 204],
    [WALL, 83, 275, 72], [GRASS, 273, 292, 47], [PINE, 365, 338, 144],
    [PLUM, 8, 402, 128], [REEDS, 95, 435, 78], [ROCK, 343, 458, 108],
    [ROAD, 142, 484, 137, .59], [POOL, 64, 592, 243], [POOL, 262, 588, 248], [BRIDGE, 137, 554, 193],
    [BAMBOO, 20, 538, 103], [MAPLE, 303, 546, 152], [GRASS, 244, 610, 47],
    [HILLS, 84, 684, 193], [HALL, 308, 722, 169],
  ], [
    [RIDGE, 50, 130, 191], [PEAK + 1, 236, 167, 245], [ORE, 314, 241, 80],
    [ROAD, 131, 278, 122], [HALL, 115, 216, 160], [CRATES, 203, 261, 51],
    [SCREE, -4, 319, 138], [SNAG, 356, 376, 122], [BANK, 283, 437, 95],
    [SLAB, 37, 509, 106], [FENCE, 126, 533, 105], [WALL, 174, 565, 59],
    [ROAD, 211, 611, 137], [GATE, 283, 560, 197], [RIDGE, 34, 676, 207],
    [ORE, 247, 720, 108],
  ], [
    [HILLS, 23, 122, 211], [PEAK + 2, 239, 140, 258], [PINE, -12, 193, 123],
    [BANK, 138, 260, 149], [MINE, 120, 184, 190], [HOIST, 305, 211, 164],
    [FENCE, 21, 248, 85], [ORE, 288, 275, 68], [GRASS, 6, 326, 45],
    [BANK, 359, 367, 87], [SLAB, -30, 426, 118], [MAPLE, 361, 494, 137],
    [FENCE, 32, 517, 100], [CRATES, 79, 543, 76], [ROAD, 152, 623, 125],
    [SHOP, 203, 563, 199], [BAMBOO, 342, 594, 115], [REEDS, 308, 657, 103],
    [ORE, 30, 678, 138], [HILLS, 223, 749, 203],
  ], [
    [RIDGE, 250, 129, 255], [PEAK + 3, 125, 162, 228], [SLAB, 326, 203, 94],
    [ROAD, 192, 285, 120], [TOWER, 234, 193, 184], [SCREE, 47, 265, 119],
    [BANK, 316, 352, 89], [SLAB, -7, 401, 138], [CRATES, 361, 444, 70],
    [BANK, 90, 517, 128], [RIDGE, 340, 542, 200], [ROAD, 161, 646, 161], [GATE, 183, 566, 202],
    [SLAB, 40, 658, 106], [SCREE, 303, 700, 175],
  ], [
    [WAVE, 26, 147, 148], [PEAK + LIUBO, 214, 159, 260], [REEF, 32, 244, 117],
    [WAVE, 316, 263, 165], [WAVE, 5, 348, 92], [REEF, 367, 405, 143],
    [WAVE, 78, 491, 178], [REEF, 264, 538, 238], [PIER, 151, 571, 249],
    [CRATES, 46, 617, 61], [WAVE, 338, 604, 112], [WAVE, 240, 690, 203],
    [SLAB, -17, 699, 130],
  ],
]

function inkWash(c: Brush, x: number, y: number, rx: number, ry: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const pigment = c.createRadialGradient(0, 0, .2, 0, 0, 1)
  pigment.addColorStop(0, color)
  pigment.addColorStop(1, color.slice(0, 7) + "00")
  c.fillStyle = pigment
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function landmark(c: Brush, image: HTMLImageElement, state: GameState, id: number,
  wx: number, wy: number, width: number, fade: number) {
  const x = wx - state.player.x + GAME_W / 2, y = wy - state.player.y + GAME_H / 2
  const peak = id >= PEAK && id <= RIDGE
  const height = peak ? width * .74 : width
  const rx = width / 2, ry = height / 2
  // 码头下方水色略宽于图块，等它离开视野再剔除。
  const margin = id === PIER ? rx : 0
  if (x < -rx - margin || x > GAME_W + rx + margin || y < -ry - margin || y > GAME_H + ry + margin) return
  // 树冠、屋檐和扁平的水线占画格比例不同。仅在笔墨实际覆盖战斗区时淡化。
  const halfH = height * (id >= HILLS ? .16 : .39)
  const distance = Math.hypot(Math.max(0, Math.abs(x - GAME_W / 2) - rx * .8),
    Math.max(0, Math.abs(y - GAME_H / 2) - halfH))
  let visibility = .14 + .86 * ease((distance - 12) / 64)
  for (let i = 0; i < state.enemies.length && visibility > .33; i++) {
    const e = state.enemies[i]
    const dx = Math.max(0, Math.abs(e.x - wx) - rx * .88)
    const dy = Math.max(0, Math.abs(e.y - wy) - halfH)
    const edge = e.radius + 45
    if (dx > edge || dy > edge) continue
    visibility = Math.min(visibility, .33 + .67 * ease((Math.hypot(dx, dy) - e.radius) / 45))
  }
  const seaPeak = id === PEAK + LIUBO
  const ink = seaPeak ? .6 : peak ? .56 : id >= HILLS ? .61 : id < PEAK ? .95 : .86
  c.globalAlpha = visibility * fade
  if (id === PIER) inkWash(c, x + width * .12, y + height * .4, width * .88, height * .56, "#528e804a")
  c.globalAlpha *= ink
  c.drawImage(image, (id % 6) * 336, Math.floor(id / 6) * 336, 336, 336,
    x - rx, y - ry, width, height)
  if (seaPeak) {
    inkWash(c, x + width * .06, y - height * .04, width * .34, height * .32, "#448f6773")
    inkWash(c, x, y + height * .19, width * .42, height * .21, "#548e7466")
  } else if (id === REEF) {
    inkWash(c, x + width * .1, y, width * .39, height * .14, "#47896764")
  }
}

// 同一块地的落点和物种由格坐标决定。每帧只遍历视野及四周一圈，不为走过的地块保留缓存。
function district(c: Brush, image: HTMLImageElement, state: GameState, place: number, fade: number) {
  const camX = state.player.x - GAME_W / 2, camY = state.player.y - GAME_H / 2
  const region = PLACES[place]
  const stepX = 296, stepY = 241
  for (let j = Math.floor((camY - 235) / stepY); j * stepY < camY + GAME_H + 235; j++) {
    for (let i = Math.floor((camX - 230) / stepX); i * stepX < camX + GAME_W + 230; i++) {
      const h = seed(i + 12, j - 9)
      const x = i * stepX + 132 + (h & 63)
      const y = j * stepY + 80 + ((h >>> 6) & 63)
      if (i === 0 && y > -12 && y < 786) continue
      const s = (h & 1) ? -1 : 1
      const kind = (h >>> 14) % 5
      const main = kind < 2 ? region.sites[(h >>> 19) % region.sites.length]
        : kind === 2 ? PEAK + place : region.edge[(h >>> 22) % region.edge.length]
      const width = (kind < 2 ? 182 : kind === 2 ? 192 : 112) + (h >>> 27)
      if (kind === 0) landmark(c, image, state, PEAK + place, x - s * 35, y - 61, 216, fade * .79)
      const detail = region.detail[(h >>> 16) % region.detail.length]
      landmark(c, image, state, detail, x - s * 69, y + 83, detail === CRATES ? 62 : 112, fade)
      landmark(c, image, state, main, x, y, width, fade)
      const edge = region.edge[(h >>> 11) % region.edge.length]
      landmark(c, image, state, edge, x + s * 114, y + 38, 82 + (h >>> 27), fade)
      if (kind !== 0) landmark(c, image, state, place === LIUBO ? WAVE : HILLS, x - s * 92, y - 105, 126, fade * .72)
    }
  }
  if (camX < 504 && camX + GAME_W > -148 && camY < 888 && camY + GAME_H > -24) {
    for (const [id, x, y, width, wash = 1] of ENTRANCE[place]) landmark(c, image, state, id, x, y, width, fade * wash)
  }
}

function weather(c: Brush, time: number, place: number, alpha: number) {
  c.globalAlpha = alpha
  if (place === LIUBO) {
    // 水纹只取两段细弧，与首领的整圈攻击预警区分。
    c.save()
    c.translate(GAME_W / 2, GAME_H / 2 + 32)
    c.scale(1, .24)
    for (let i = 0; i < 2; i++) {
      const t = (time * .74 + i * .5) % 1
      c.globalAlpha = alpha * Math.sin(t * Math.PI) * .8
      c.lineWidth = 2.1
      c.strokeStyle = "#f4faf5"
      c.beginPath()
      c.arc(0, 0, 15 + 25 * t, .24, 2.68)
      c.moveTo(-14 - 25 * t, -1)
      c.arc(0, 0, 14 + 25 * t, 3.22, 5.78)
      c.stroke()
    }
    c.restore()
    c.lineWidth = .6
    c.strokeStyle = "rgba(56,91,87,.36)"
    c.beginPath()
    for (let i = 0; i < 38; i++) {
      const x = (i * 131 + time * (63 + i % 5 * 6)) % 380 - 10
      const y = (i * 97 + time * (240 + i % 5 * 22)) % 748 - 18
      c.moveTo(x, y)
      c.lineTo(x + 3, y + 11)
    }
    c.stroke()
  } else if (place === 0 || place === XIAOCI) {
    for (let i = 0; i < 7; i++) {
      const t = time * (.48 + (i % 3) * .06) + i * 22.72
      const x = (i % 2 ? 306 : 47) + 41 * Math.sin(t * .8)
      const y = (i * 143 + time * (13 + i % 5)) % 740 - 10
      c.save()
      c.translate(x, y)
      c.rotate(t)
      c.fillStyle = i % 3 ? "rgba(120,68,41,.54)" : "rgba(146,119,55,.63)"
      c.beginPath()
      c.moveTo(-4, 1)
      c.quadraticCurveTo(1, -3, 5, -1)
      c.quadraticCurveTo(1, 2, -4, 1)
      c.fill()
      c.restore()
    }
  }
}

// 入境短题。与关卡时间共用时钟，暂停、调息或素材回调不重播。
function inscription(c: Brush, state: GameState, age: number, horizon: number) {
  if (age >= 6) return
  const place = state.landscape.current
  const { name, verse } = PLACES[place]
  const top = Math.min(horizon + 72, 246)
  // 题跋不抢妖兽的轮廓。以敌人到题字矩形的距离渐隐，避免逐帧换边。
  let alpha = ease(age / .7) * ease((6 - age) / 1.4)
  for (const e of state.enemies) {
    const dx = Math.max(0, Math.abs(e.x - state.player.x + GAME_W / 2 - 31) - 21)
    const dy = Math.max(0, Math.abs(e.y - state.player.y + GAME_H / 2 - top - 26) - 39)
    alpha = Math.min(alpha, ease((Math.hypot(dx, dy) - e.radius * 1.55) / 25))
    if (alpha === 0) return
  }
  c.translate(0, top)
  c.globalAlpha = alpha
  inkWash(c, 31, 25, 49, 63, "#faf1dbb0")
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.fillStyle = "#231f19"
  c.font = "bold 16px KaiTi, STKaiti, serif"
  c.shadowColor = "#fff7e7"
  c.shadowBlur = 3
  for (let i = 0; i < name.length; i++) c.fillText(name[i], 41, i * 18.5)
  c.font = "bold 10px KaiTi, STKaiti, serif"
  for (let i = 0; i < verse.length; i++) c.fillText(verse[i], 21, 7 + i * 12.5)
  c.shadowBlur = 0
  c.translate(41, name.length * 18.5 - 1)
  c.rotate(-.035)
  c.fillStyle = "#a43b29"
  c.fillRect(-5.2, -5.5, 10.4, 11)
  c.fillStyle = "#fff0d6"
  c.font = "bold 9px KaiTi, STKaiti, serif"
  c.fillText(place === LIUBO ? "海" : "山", 0, 0)
}

export function drawTerrain(c: Brush, x: number, y: number, state: GameState, art?: PaintSet) {
  const { previous, current, since } = state.landscape
  const age = state.time - since
  const blend = previous === current ? 1 : ease(age / .72)
  const horizon = Math.min(184, (art?.fieldTop ?? 56) + (state.oil ? art?.missionHeight ?? 26 : 0))
  c.save()
  if (art?.meadow) ground(c, art.meadow, x, y)
  else {
    c.fillStyle = "#e0dfda"
    c.fillRect(0, 0, GAME_W, GAME_H)
  }
  if (blend < 1) {
    c.fillStyle = PLACES[previous].tint
    c.globalAlpha = 1 - blend
    c.fillRect(0, 0, GAME_W, GAME_H)
  }
  c.globalAlpha = blend
  c.fillStyle = PLACES[current].tint
  c.fillRect(0, 0, GAME_W, GAME_H)
  c.globalAlpha = 1
  ruling(c, x, y)
  if (art?.scenery) {
    if (blend < 1) district(c, art.scenery, state, previous, 1 - blend)
    district(c, art.scenery, state, current, blend)
  }
  if (blend < 1) weather(c, state.time, previous, 1 - blend)
  weather(c, state.time, current, blend)
  inscription(c, state, age, horizon)
  c.restore()
}
