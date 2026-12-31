import type { GameState } from "./engine"
import { drawOilBoss, drawOilBells, OIL_BELLS } from "./oil-boss"
import { WELL, distance } from "./oil-state"
import { ease } from "./motion"

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const brown = "#543d2a", ink = "#292d2d", gold = "#ffdc88"
const wood = "#5e4935", straw = "#edd09a", stone = "#525d52"

function paint(c: Ctx, fill: string, stroke = "", width = 1) {
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke() }
}
function disc(c: Ctx, x: number, y: number, r: number, fill: string, stroke = "", width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  paint(c, fill, stroke, width)
}
function line(c: Ctx, x: number, y: number, u: number, v: number, color: string, w = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  paint(c, "", color, w)
}
function lamp(c: Ctx, x: number, y: number, t: number, purple = false) {
  const aura = purple ? "#9b66e5" : "#f59727"
  const glow = c.createRadialGradient(x, y - 8, 1, x, y - 8, 19)
  glow.addColorStop(0, aura)
  glow.addColorStop(1, aura + "00")
  c.fillStyle = glow
  c.fillRect(x - 20, y - 28, 40, 40)
  if (purple) {
    disc(c, x, y - 7, 6, aura, ink, 1.5)
    disc(c, x + Math.sin(t * 7), y - 8, 3 + Math.sin(t * 10) * .5, "#fff5ca")
    line(c, x - 4, y, x + 4, y, ink, 3)
    line(c, x - 5, y - 14, x + 5, y - 14, ink, 2)
    return
  }
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.moveTo(-4, -14); c.quadraticCurveTo(-9, -7, -4, 0)
  c.lineTo(4, 0); c.quadraticCurveTo(9, -7, 4, -14)
  c.closePath()
  paint(c, "#e9973c", wood, 1.4)
  c.beginPath()
  c.moveTo(-6, -13); c.quadraticCurveTo(-1, -14, 0, -18)
  c.quadraticCurveTo(1, -14, 6, -13)
  c.closePath()
  paint(c, "#698071", wood)
  line(c, -5, 0, 5, 0, wood, 2)
  line(c, 0, 1, 0, 6, "#a84b2a", 1.8)
  c.beginPath()
  c.moveTo(Math.sin(t * 7), -11 + Math.sin(t * 10))
  c.quadraticCurveTo(6, -3, 0, -2)
  c.quadraticCurveTo(-5, -3, -1, -9)
  paint(c, "#fff5ca")
  c.restore()
}
function basket(c: Ctx, x: number, y: number, travel?: number) {
  c.save()
  c.translate(x, y)
  const cart = travel !== undefined, w = cart ? 15 : 9
  if (!cart) c.rotate(x < 0 ? -.07 : .09)
  c.beginPath()
  c.moveTo(-w - 3, 1)
  c.quadraticCurveTo(w, -3, w + 6, 3)
  c.quadraticCurveTo(0, 6, -w - 3, 1)
  paint(c, "#5248303b")
  if (cart) {
    line(c, -16, 0, 24, -3, wood, 3)
    line(c, -15, -1, 24, -4, straw)
  }
  // 篓腰收窄，竹篾随弧面走。赤铜碎屑只在受光面点金。
  c.beginPath()
  c.moveTo(-w, -11)
  c.quadraticCurveTo(0, -15, w, -11)
  c.quadraticCurveTo(w, -4, w - 3, 1)
  c.quadraticCurveTo(-1, 4, 2 - w, 1)
  c.closePath()
  paint(c, "#b58b52", wood, 1.1)
  c.beginPath()
  c.moveTo(3, -9)
  c.quadraticCurveTo(6, -3, 1, 2)
  c.lineTo(w - 3, 1)
  c.lineTo(w - 1, -10)
  paint(c, "#71472880")
  c.beginPath()
  for (let k = 0; k < 3; k++) {
    const v = k * 3 - 8
    c.moveTo(1 - w + k * .5, v)
    c.quadraticCurveTo(-1, v + 3, w - 1 - k * .5, v)
  }
  paint(c, "", "#674a31", .8)
  c.beginPath()
  for (let u = 3 - w; u < w; u += 4) {
    c.moveTo(u, -9)
    c.quadraticCurveTo(u + .5, -4, u * .8, 1)
  }
  paint(c, "", "#f1ce8dc4", .9)
  c.beginPath()
  c.moveTo(-w, -11)
  c.lineTo(3 - w, -14)
  c.lineTo(-4, -14)
  c.lineTo(x > 0 ? -4 : -2, -17)
  c.lineTo(2, x > 0 ? -14 : -16)
  c.lineTo(4, -14)
  c.lineTo(w - 3, -14)
  c.lineTo(w, -11)
  c.quadraticCurveTo(0, -6, -w, -11)
  paint(c, "#a95833", "#683920")
  line(c, -5, -13, -3, -13, "#ed9c5d", 2)
  line(c, -2, -16, 0, -15, "#ffcf80", 1.3)
  line(c, 2, -12, 5, -13, "#d88343", 1.8)
  if (!cart && x > 0) {
    line(c, -13, 2, -11, 1, "#975534", 2.2)
    line(c, -9, 4, -8, 4, "#bb713c", 1.7)
  }
  c.beginPath()
  c.moveTo(-w, -10)
  c.quadraticCurveTo(0, -6, w, -10)
  paint(c, "", straw, 1.4)
  if (cart) {
    for (let u = -9; u <= 9; u += 18) {
      c.save()
      c.translate(u, 3)
      c.rotate(travel / 5)
      disc(c, 0, 0, 5, "#916436", wood, 1.5)
      line(c, -4, 0, 4, 0, straw)
      line(c, 0, -4, 0, 4, straw)
      disc(c, 0, 0, 1.8, wood)
      c.restore()
    }
  }
  c.restore()
}

function bank(c: Ctx) {
  // 主线贴着行走边界，外侧以断笔、薄赭色晕染收进山石。
  const sand = c.createRadialGradient(0, 0, 145, 0, 0, 166)
  sand.addColorStop(0, "#b9804400")
  sand.addColorStop(.54, "#a977423c")
  sand.addColorStop(1, "#86653600")
  c.fillStyle = sand
  c.beginPath(); c.arc(0, 0, 166, 0, TAU); c.fill()
  disc(c, 0, 0, 156, "", "#615239b0", 1.35)
  disc(c, 0, 0, 154.5, "", "#fff2cda8")
  c.beginPath()
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, r = 159 + i % 3
    c.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    c.arc(0, 0, r, a, a + .24 + (i % 4) * .09)
  }
  paint(c, "", "#75644169", .8)
}

function wellhead(c: Ctx, tide: boolean, t: number) {
  c.beginPath()
  c.moveTo(-32, 12)
  c.quadraticCurveTo(-4, -15, 36, 9)
  c.quadraticCurveTo(22, 25, -26, 19)
  paint(c, "#43533e36")
  // 井栏分出背阴的石壁、受光的顶面和井内暗部。
  c.beginPath()
  c.moveTo(-26, -1); c.lineTo(-25, 8); c.lineTo(-17, 14)
  c.quadraticCurveTo(-2, 21, 19, 13)
  c.lineTo(26, 7); c.lineTo(26, -2)
  paint(c, "#899080", stone)
  c.beginPath()
  c.moveTo(-26, -1)
  c.quadraticCurveTo(-26, -13, -5, -15)
  c.quadraticCurveTo(21, -16, 26, -2)
  c.lineTo(24, 4); c.lineTo(16, 9)
  c.quadraticCurveTo(-4, 17, -19, 8)
  c.closePath()
  paint(c, "#d1c4a2", stone)
  c.beginPath()
  c.moveTo(-22, 0); c.quadraticCurveTo(-12, 14, 13, 8)
  c.moveTo(-17, 11); c.lineTo(-11, 14)
  c.moveTo(18, 5); c.lineTo(23, 1)
  paint(c, "", "#fff1c9", 1.5)
  c.beginPath()
  c.moveTo(-16, 4); c.lineTo(-19, 8); c.lineTo(-18, 14)
  c.moveTo(-6, 7); c.lineTo(-8, 12); c.lineTo(-7, 16)
  c.moveTo(7, 7); c.lineTo(9, 11); c.lineTo(9, 16)
  c.moveTo(15, 3); c.lineTo(19, 7); c.lineTo(19, 13)
  c.moveTo(-13, -13); c.lineTo(-10, -8)
  c.moveTo(8, -14); c.lineTo(6, -9)
  paint(c, "", "#5b56469e")
  c.save()
  c.scale(1, .5)
  disc(c, 0, -3, 17, "#344b44", stone, 1.5)
  disc(c, 0, -1, 14, tide ? "#b7d4bf" : "#5a8075")
  c.restore()
  const drift = Math.sin(t * 2)
  if (tide) {
    // 流波山倒影落在水面内，井外潮纹留缺口，避开落雷预警的圆形轮廓。
    c.beginPath()
    c.moveTo(-13, -1); c.lineTo(-9, 2); c.lineTo(-6, 0)
    c.lineTo(-2 + drift, 5); c.lineTo(1, 2); c.lineTo(4, 3)
    c.lineTo(7, -1); c.lineTo(12, -2)
    paint(c, "#42766b")
    c.beginPath()
    c.moveTo(-49, -2); c.quadraticCurveTo(-33, -4 + drift, -27, -1)
    c.moveTo(-44, 2); c.quadraticCurveTo(-40, 4 - drift, -31, 3)
    c.moveTo(28, 4); c.quadraticCurveTo(35, 1 + drift, 51, 3)
    c.moveTo(34, 7); c.quadraticCurveTo(39, 8 - drift, 47, 6)
    paint(c, "", "#477d728c", 1.5)
    paint(c, "", "#fcf7d9", .55)
  }
  line(c, -12 + drift, 1, -5, 1, "#f3f2cabf")
  line(c, 3, 3, 9 + drift, 2, "#f3f2cabf")
}

function winch(c: Ctx, fallen: boolean, guard: number) {
  // 立柱下粗上细，以麻绳扎束。夔落地时两侧木柱向外倾倒。
  for (let side = -1; side <= 1; side += 2) {
    c.save()
    c.scale(side, 1)
    c.translate(fallen ? 18 : 21, 3)
    if (fallen) { c.rotate(.54 + side * .05); c.scale(1, .67) }
    c.beginPath()
    c.moveTo(-3, 1); c.lineTo(-3, -33); c.lineTo(1, -34)
    c.quadraticCurveTo(1, -14, 3, 0)
    c.closePath()
    paint(c, "#93663e", wood, 1.2)
    line(c, -1.5, -30, -1, -6, "#d4a865", 1.3)
    line(c, -3, -9, 3, -10, straw, 1.1)
    line(c, -3, -7, 3, -8, straw, 1.1)
    c.restore()
  }
  c.save()
  c.translate(0, fallen ? -12 : -22)
  if (fallen) c.rotate(.08)
  else {
    c.beginPath()
    c.moveTo(-29, -11); c.quadraticCurveTo(0, -7, 29, -12)
    c.lineTo(26, -7); c.quadraticCurveTo(0, -3, -27, -6)
    c.closePath()
    paint(c, "#93663e", wood, 1.2)
    c.beginPath()
    c.moveTo(-32, -13); c.lineTo(-24, -17)
    c.quadraticCurveTo(1, -14, 24, -18)
    c.lineTo(32, -14)
    c.quadraticCurveTo(0, -6, -32, -13)
    paint(c, "#738778", "#40584f", 1.2)
    c.beginPath()
    for (let u = -24; u <= 24; u += 6) {
      const h = -15 - u * u * .004
      c.moveTo(u, h); c.lineTo(u * 1.16, h + 4)
    }
    paint(c, "", "#ccd1ad", .9)
  }
  line(c, fallen ? -31 : -23, 0, fallen ? 29 : 24, 0, wood, 5)
  line(c, fallen ? -30 : -22, -.8, fallen ? 28 : 22, -1, "#c69860", 1.8)
  c.beginPath()
  for (let i = -5; i <= 5; i += 2) {
    c.moveTo(i, -3.4); c.lineTo(i + 1, 3.4)
  }
  paint(c, "", straw, 1.45)
  if (!fallen || guard > 0) line(c, 0, 3, 0, fallen ? 13 : 23, straw, 1.3)
  disc(c, 23, 0, 5, "#876136", wood, 1.3)
  c.translate(23, 0)
  c.rotate(guard * 3 - .9)
  line(c, 0, 0, 8, 0, wood, 3)
  line(c, 0, 0, 8, 0, straw, 1.4)
  disc(c, 8, 0, 1.9, "#bd8043", wood)
  c.restore()
}

const baskets = [[-37, 22], [36, 24], [-21, 30]] as const
function shaft(c: Ctx, s: GameState) {
  const o = s.oil!, b = o.boss, d = distance(s.player, WELL)
  c.save()
  c.translate(WELL.x, WELL.y)
  // 靠近井台边缘才显出完整的界线，避免长时间用实线切断山水。
  c.save()
  c.globalAlpha *= .15 + .85 * ease((d - 69) / 71)
  bank(c)
  c.restore()
  if (o.stage === "guard") {
    disc(c, 0, 0, 92, "#ffdc7326", brown, 4)
    disc(c, 0, 0, 92, "", d <= 92 ? gold : "#ffa373", 2)
    c.beginPath()
    c.arc(0, 0, 87, -Math.PI / 2, TAU * o.guard / 18 - Math.PI / 2)
    paint(c, "", "#2b8472", 4)
    lamp(c, 0, -32, s.time)
  }
  // 开局人物正居井心。分开淡出井架和竹篓，保留两侧的铜砂计数。
  c.globalAlpha = .25 + .66 * ease((d - 18) / 46)
  wellhead(c, o.stage === "boss", s.time)
  winch(c, o.stage !== "mine" && (!b || b.age >= 1.1), o.guard)
  for (let i = 0; i < o.baskets; i++) {
    const [x, y] = baskets[i]
    const range = Math.hypot(s.player.x - WELL.x - x, s.player.y - WELL.y - y + 8)
    c.globalAlpha = .25 + .66 * ease((range - 12) / 27)
    basket(c, x, y)
  }
  c.restore()
  if (b?.demo && b.round === 1 && b.phase === "listen") {
    const pos = OIL_BELLS[b.bell], travel = 90 * Math.max(0, 1 - b.elapsed / .76)
    basket(c, pos.x + travel, pos.y + 10, travel)
  }
}
// 肥遗掠过时先浮出一圈焦土，落地后三秒内裂纹保留在原处。
function drought(c: Ctx, x: number, y: number, wind = 0) {
  const age = ease(1 - wind / .9)
  disc(c, x, y, 28, wind ? "#f5a44138" : "#9b542982", "#73361b", 2)
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 5; i++) {
    c.rotate(1.26)
    const branch = i % 2 ? 1 : -1
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(7, 3 * branch)
    c.lineTo(13, -branch)
    c.lineTo(21, 4 * branch)
    c.lineTo(27, 2 * branch)
    c.moveTo(13, -branch)
    c.lineTo(17, -8 * branch)
    c.lineTo(21, -9 * branch)
    c.strokeStyle = "#5c2b13"; c.lineWidth = 1.5 + age * 1.8; c.stroke()
    c.strokeStyle = wind ? "#e49748" : "#ffc175"; c.lineWidth = 1; c.stroke()
  }
  if (wind) {
    c.beginPath(); c.arc(0, 0, 26, 0, age * TAU)
    c.strokeStyle = "#ffef9a"; c.lineWidth = 2; c.stroke()
  }
  c.restore()
}

function fireFeather(c: Ctx, x: number, y: number, angle: number) {
  c.save()
  c.translate(x, y); c.rotate(angle)
  c.beginPath()
  c.moveTo(6, 0)
  c.quadraticCurveTo(0, -7, -16, -4)
  c.lineTo(-11, -2)
  c.lineTo(-23, 0)
  c.quadraticCurveTo(-5, 9, 6, 0)
  c.fillStyle = "#dd5321"; c.fill()
  c.strokeStyle = "#832c1d"; c.lineWidth = 1.4; c.stroke()
  line(c, -16, 0, 4, 0, "#fff4ad", 2)
  disc(c, 2, 0, 2.6, "#fffded")
  c.restore()
}

export function drawMine(c: Ctx, s: GameState, top: boolean) {
  const o = s.oil!, p = s.player, t = s.time, b = o.boss, elite = s.enemies.find(e => e.id === o.elite)
  c.save()
  c.lineCap = "round"; c.lineJoin = "round"
  if (!top) {
    shaft(c, s)
    if (!elite) drawOilBells(c)
    for (const w of o.webs) drought(c, w.x, w.y)
    for (const m of o.mist) {
      const r = m.second ? 32 : 40
      disc(c, m.x, m.y, r, "#79a32c4a", "#42601e")
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4 + t
        disc(c, m.x + Math.cos(a) * r * .68, m.y + Math.sin(a) * r * .68, 10 + Math.sin(t * 3 + i) * 3, "#6596353a")
        disc(c, m.x + Math.cos(a) * r * .82, m.y + Math.sin(a) * r * .82, 1.7, "#e0ff96")
      }
    }
    if (o.lamp) {
      const l = o.lamp, full = distance(p, l) >= 88
      disc(c, l.x, l.y, 44, "#61389121", "#634280a0")
      line(c, l.x, l.y, p.x, p.y, full ? "#693393" : "#806e846b", full ? 3 : 1)
      if (full) line(c, l.x, l.y, p.x, p.y, "#fce3ff", 1)
      lamp(c, l.x, l.y, t, true)
    }
    for (const e of s.enemies) {
      if ((o.marks[e.id]?.end ?? 0) > t) {
        disc(c, e.x, e.y, e.radius + 7, "", "#177b76", 2)
        line(c, e.x - 8, e.y + 10, e.x + 8, e.y - 10, "white", 2)
      }
      const m = o.mobs[e.id]
      if (!m || m.wind <= 0) continue
      if (m.move === "web") drought(c, m.target.x, m.target.y, m.wind)
      else if (m.move === "fire") {
        const dx = Math.cos(m.angle), dy = Math.sin(m.angle)
        const d = 26 + ease(1 - m.wind) * 22
        line(c, e.x, e.y, e.x + 294 * dx, e.y + 294 * dy, "#ffecbe", 3)
        line(c, e.x, e.y, e.x + 294 * dx, e.y + 294 * dy, "#ab3722", 1.5)
        fireFeather(c, e.x + dx * d, e.y + dy * d, m.angle)
      } else {
        const heavy = m.move === "hammer", r = heavy ? 66 : 51, a = heavy ? 1.16 : .99
        c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, r, m.angle - a, m.angle + a); c.closePath()
        c.fillStyle = "#bd2d1a38"; c.fill()
        c.strokeStyle = "#fff3cbbf"; c.lineWidth = 4; c.stroke()
        c.strokeStyle = "#a92c1a"; c.lineWidth = 2; c.stroke()
        const progress = 1 - m.wind / (heavy ? 1.1 : .5)
        c.beginPath(); c.arc(e.x, e.y, r - 3, m.angle - a * progress, m.angle + a * progress)
        c.strokeStyle = "#ffde83"; c.lineWidth = 2; c.stroke()
      }
    }
  } else {
    for (const f of o.fires) fireFeather(c, f.x, f.y, Math.atan2(f.vy, f.vx))
    const echo = o.echo
    if (echo && t - echo.at < .38) {
      c.save()
      const u = (t - echo.at) / .38
      c.globalAlpha = 1 - u
      if (s.path === "poison") disc(c, echo.x, echo.y, 15 + 28 * u, "", "#d8ff68", 3)
      else {
        c.translate(echo.x, echo.y)
        c.rotate(Math.atan2(echo.y - echo.origin.y, echo.x - echo.origin.x))
        for (let j = -1; j <= 1; j += 2) {
          if (u < .22 && j === 1) continue
          line(c, -46, -j * 21, 30 + u * 30, 18 * j, s.path === "corpse" ? "#9740cf" : "#247679", 6)
          line(c, -46, -j * 21, 30 + u * 30, 18 * j, "#fffde8", 2)
        }
      }
      c.restore()
    }
  }
  if (b && elite) drawOilBoss(c, b, elite, s, top)
  if (top) {
    if (o.ward > 0) disc(c, p.x, p.y, 24, "#ffdc8829", gold, 2)
    disc(c, p.x, p.y, 2.5, "#fffdf4", ink)
  }
  c.restore()
}
