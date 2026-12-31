import type { Enemy, GameState } from "./engine"
import { octant, POUNCE_DISTANCE, POUNCE_HALF_TIME } from "./motion"
import { createOilBoss, oilDanger, updateOilBoss } from "./oil-boss"
import { updateLandscape } from "./terrain"
import { cue, distance, giveWick, hint, oilNotes, oilXp, promptOilUpgrade, WELL, type OilOps } from "./oil-state"
import { markSword, placeMist, setLamp } from "./oil-skills"

function spawn(s: GameState, ops: OilOps, kind: Enemy["kind"], bearing: number, elite?: "demo" | "trial" | "boss") {
  const o = s.oil!
  let a = bearing
  let x = 180 + Math.cos(a) * 143, y = 360 + Math.sin(a) * 143
  if (distance(s.player, { x, y }) < 74) {
    a += Math.PI * .55
    x = 180 + Math.cos(a) * 143
    y = 360 + Math.sin(a) * 143
  }
  const e = ops.create(s, kind, x, y)
  e.rank = elite === "boss" ? "boss" : elite || kind === "corpse" ? "elite" : "common"
  s.enemies.push(e)
  if (elite) {
    e.hp = e.maxHp = elite === "boss" ? 735 : elite === "demo" ? 66 : 86
    e.damage = elite === "boss" ? 18 : 10
    if (kind === "wolf") e.radius = 17
    o.elite = e.id
    o.boss = createOilBoss(e, elite === "demo")
    return
  }
  const move = kind === "spider" ? "web" : kind === "corpse" ? "hammer" : kind === "wraith" ? "fire" : "pounce"
  if (kind === "corpse") {
    e.hp = e.maxHp = 84
    e.radius = 16
  }
  o.mobs[e.id] = { move, target: { x, y }, angle: a, wind: 0, rest: 0 }
}
function collect(s: GameState, ops: OilOps) {
  for (const orb of s.orbs) {
    s.spiritStones += orb.value
    oilXp(s, orb.value)
  }
  for (const item of s.drops) ops.collect(s, item)
  s.orbs = []
  s.drops = []
}
function clearField(s: GameState, ops: OilOps) {
  const o = s.oil!
  collect(s, ops)
  s.enemies = []; s.souls = []; s.minions = []; s.banners = []
  for (const sword of s.swords) sword.hitTimes = {}
  o.elite = 0; o.boss = null; o.mobs = {}; o.webs = []; o.fires = []; o.marks = {}
  o.mist = []; o.lamp = null; o.ward = 0; o.reward = false; o.cd = 0; o.swift = 0
  if (s.levels.corpseRefining) s.minionTimer = 0
  if (s.levels.ghostBanner) s.bannerTimer = .7
}
// Serialize only the current entry state. The preceding snapshot is never nested.
function savePoint(s: GameState, ops: OilOps, which: "boss" | "guard") {
  const o = s.oil!
  s.player.invuln = 1.2
  s.player.hurtLeft = 0
  s.player.x = 180; s.player.y = which === "guard" ? 399 : 428
  s.deaths = []; s.floats = []; s.particles = []
  o.checkpoint = which
  updateLandscape(s)
  o.snapshot = ""
  // Keep a held joystick alive on the initial transition, but never replay an old touch.
  const entry = { ...s, player: { ...s.player }, stick: { ...s.stick } }
  ops.release(entry)
  o.snapshot = JSON.stringify(entry)
}
export function restorePoint(s: GameState) {
  const snap = s.oil!.snapshot
  const option = s.oil!.hitStop
  const restored: GameState = JSON.parse(snap)
  Object.assign(s, restored)
  s.oil!.snapshot = snap
  s.oil!.hitStop = option
}
export function takeChoice(s: GameState, choice: "save" | "pass", ops: OilOps) {
  if (!s.oil || s.status !== "choice" || s.oil.baskets !== 3 || (choice !== "pass" && choice !== "save")) return
  const o = s.oil
  if (choice === "pass") {
    o.baskets = 0
    o.ending = "pass"
    o.stage = "ending"
    s.status = "ending"
    return
  }
  o.stage = "guard"
  o.defeated = 0
  o.baskets = 2
  s.status = "playing"
  s.hp = Math.max(50, s.hp)
  hint(s, "砂已落井。守在灯下，等许伯上来。")
  savePoint(s, ops, "guard")
}

const events = [.4, 3.8, 8, 12, 21, 25, 30, 39, 44, 50, 54, 59, 63, 66, 70]
function mine(s: GameState, ops: OilOps) {
  const o = s.oil!
  if (s.time + 1e-6 < events[o.event]) return
  const t = events[o.event++]
  switch (t) {
    case .4: spawn(s, ops, "wolf", -.5); break
    case 3.8: spawn(s, ops, "wolf", 2.3); break
    case 8: spawn(s, ops, "spider", .8); hint(s, "肥遗振翅，避开脚下的旱裂。"); break
    case 12:
      giveWick(s)
      clearField(s, ops)
      hint(s, "矿车碰铃，玉山狡循声转头。")
      spawn(s, ops, "wolf", Math.PI, "demo")
      break
    case 21: case 39: case 54: spawn(s, ops, "wolf", 1.7); break
    case 25: case 44: case 59: spawn(s, ops, "spider", -.85); break
    case 30:
      clearField(s, ops)
      hint(s, "轮到你了 · 趁虚线亮起掠过铜铃")
      spawn(s, ops, "wolf", Math.PI, "trial")
      break
    case 50:
      clearField(s, ops)
      hint(s, "赤足朱厌护住绞盘，绕背出手。")
      spawn(s, ops, "corpse", -.9)
      break
    case 63:
      hint(s, { sword: "井底响起闷雷，剑脊也跟着颤。", poison: "风往井里走，药得下在上风口。", corpse: "灯还照得出影子。底下是活人。" }[s.path])
      break
    case 66:
      o.baskets = 3
      cue(o, "knock")
      hint(s, oilNotes.weighed, 4)
      break
    case 70:
      clearField(s, ops)
      o.stage = "boss"
      hint(s, oilNotes.reflection)
      spawn(s, ops, "demon", -Math.PI / 2, "boss")
      savePoint(s, ops, "boss")
      break
  }
}
export function oilSpeed(s: GameState, ux: number, uy: number) {
  const o = s.oil!, b = o.boss
  if (s.levels.smoke && b?.phase === "lock" && !o.usedStep && Math.abs(ux * Math.cos(b.angle) + uy * Math.sin(b.angle)) <= .50001) {
    o.swift = s.time + .6
    o.usedStep = true
  }
  return (o.swift > s.time && s.buffs.haste <= 0 ? 1.45 : 1) * (o.webs.some(w => w.end > s.time && distance(s.player, w) < 28) ? .7 : 1)
}
export function confine(s: GameState) {
  const p = s.player
  const d = distance(p, WELL)
  if (d > 156) {
    p.x = WELL.x + (p.x - WELL.x) * 156 / d
    p.y = WELL.y + (p.y - WELL.y) * 156 / d
  }
}

function eliteTurn(s: GameState, e: Enemy, dt: number, ops: OilOps) {
  const o = s.oil!, b = o.boss!
  const old = b.phase
  const heading = e.heading, x = e.x, y = e.y, stride = e.stride
  e.hitFlash = Math.max(0, e.hitFlash - dt)
  updateOilBoss(b, e, s, dt, {
    hint: text => {
      hint(s, text, b.thunder ? 1.15 : 3.2)
      if (text.includes("井下三响")) cue(o, "knock")
      if (b.thunder) cue(o, "lock")
    },
    ring: (x, y) => {
      cue(o, "bell")
      if (!b.demo && s.levels.ward) o.ward = 12
      if (s.path === "corpse") setLamp(s, { x, y }, s.time + 7)
      if (s.path === "poison") placeMist(s, { x, y })
    },
    hit: (n, cause) => ops.hurt(s, n, b.wolf ? "玉山狡循声而至。听见铃声就往侧面飞。" :
      cause === "rush" ? "流波夔俯首冲来，实线一亮就横飞。" :
        cause === "thunder" ? "落雷劈在你方才立足之处。蓝白雷圈一现，就飞出圈外。" :
          "夔独足一旋，碎石横飞。下次见它收脚，退到圈外。"),
    dodge: () => { if (s.levels.insight) o.insight = s.time + 5 },
    miss: () => markSword(s, e),
    crash: () => {
      cue(o, "crash")
      if (o.hitStop) o.freeze = .06
      o.sweepUsed = false
      o.reward = true
      markSword(s, e)
      if (s.path === "poison") placeMist(s, e)
      if (s.path === "corpse") setLamp(s, e, s.time + 3)
      if (!b.wolf) ops.hit(s, e, 36, "#a83a21", true)
      if (b.wolf && !b.demo && !o.journal.includes("引狡撞柱 · 得护身符")) s.buffs.shield = 7
      const text = b.demo ? "铜铃能引开冲锋" : b.wolf ? "引狡撞柱 · 得护身符" : "破甲 3.2 秒 · " + ({ sword: "折回剑圈", poison: "守住雾边", corpse: "退到魂灯外" })[s.path]
      hint(s, text, b.wolf ? 2 : 3.2)
    }
  })
  // 只稳住跟踪阶段的画面朝向，冲锋锁线仍由首领逻辑按真实角度计算。
  if (b.phase === "listen") e.heading = octant(Math.cos(b.angle), Math.sin(b.angle), heading)
  else if (b.phase === "move" && (x !== e.x || y !== e.y)) {
    e.heading = octant(e.x - x, e.y - y, heading)
    // 高速换位时限制步频，避免一秒切换十几次腿部姿态。
    const cycles = Math.hypot(e.x - x, e.y - y) / (b.wolf ? 22 : 32)
    e.stride = (stride + Math.min(cycles, dt * (b.wolf ? 2.8 : 1.8))) % 1
  }
  if (old !== b.phase) {
    if (b.phase === "lock") { cue(o, "lock"); o.usedStep = false }
    if (b.phase === "listen") o.webs = []
    if (b.phase !== "broken") o.reward = false
    if (old === "rush") o.ward = 0
  }
  const striking = b.phase === "rush" || ((b.phase === "lock" || b.phase === "sweep") && b.left < .06)
  e.attack = striking ? .56 : b.phase === "lock" || b.phase === "sweep" ? .35 : b.phase === "listen" || b.phase === "intro" ? .22 : 0
}

function mobTurn(s: GameState, e: Enemy, dt: number, ops: OilOps) {
  const o = s.oil!, m = o.mobs[e.id], p = s.player
  if (!m) return
  e.hitFlash = Math.max(0, e.hitFlash - dt)
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1
  const danger = o.boss && (oilDanger(o.boss) || o.boss.phase === "intro")
  if (danger) {
    m.wind = 0; e.attack = 0
    m.rest = Math.max(m.rest, .35)
    return
  }
  if (m.rest > 0) {
    m.rest = Math.max(0, m.rest - dt)
    e.attack = e.attack >= .5 && e.attack < .78 ? e.attack + dt : 0
    return
  }
  const web = m.move === "web", hammer = m.move === "hammer", fire = m.move === "fire"
  const windup = web ? .9 : hammer ? 1.1 : fire ? 1 : .5
  const reach = hammer ? 66 : fire ? 145 : web ? 115 : 51
  if (m.wind > 0) {
    m.wind -= dt
    e.attack = m.wind < POUNCE_HALF_TIME ? .5 - m.wind :
      .06 + .36 * (1 - (m.wind - POUNCE_HALF_TIME) / (windup - POUNCE_HALF_TIME))
    if (m.wind > 0) return
    m.rest = hammer ? 2 : web ? 2.4 : fire ? 1.5 : .75
    e.attack = .5
    const ax = Math.cos(m.angle), ay = Math.sin(m.angle)
    if (web) o.webs.push({ ...m.target, end: s.time + 3 })
    else if (fire) o.fires.push({ x: e.x, y: e.y, vx: ax * 98, vy: ay * 98, end: s.time + 3 })
    else {
      if (!hammer) {
        e.x += ax * POUNCE_DISTANCE
        e.y += ay * POUNCE_DISTANCE
        e.stride = (e.stride + .5) % 1
      }
      if (d <= reach && dx * ax + dy * ay >= d * (hammer ? .4 : .55)) ops.hurt(s, e.damage, hammer ? "赤足朱厌双拳捶地。绕到它背后再出手。" : "狡压低双角时，向侧面让出半步。")
      else markSword(s, e)
    }
    return
  }
  const heading = Math.atan2(dy, dx)
  e.heading = octant(dx, dy, e.heading)
  m.angle = heading
  if (d <= reach - (fire || web ? 0 : 7)) {
    m.wind = windup
    m.target = { x: p.x + p.dirX * 23, y: p.y + p.dirY * 23 }
    return
  }
  const amount = Math.min(d, dt * e.speed)
  e.x += amount * dx / d
  e.y += amount * dy / d
  e.stride = (e.stride + amount / 24) % 1
}

export function oilTurn(s: GameState, dt: number, ops: OilOps) {
  const o = s.oil!
  if (o.stage === "mine") mine(s, ops)
  else if (o.stage === "guard" && o.guardWave < 3 && o.guard + 1e-6 >= 6 * o.guardWave) {
    spawn(s, ops, "wolf", .25 + o.guardWave)
    spawn(s, ops, (["wolf", "spider", "wraith"] as const)[o.guardWave], -2.4 + o.guardWave)
    if (o.guardWave === 2) hint(s, "毕方引火，横移避开火羽。")
    o.guardWave++
  }
  if (o.defeated) return
  const elite = s.enemies.find(e => e.id === o.elite)
  if (elite) eliteTurn(s, elite, dt, ops)
  for (const e of s.enemies) {
    if (s.hp <= 0 || o.defeated) return
    if (e !== elite && e.hp > 0) mobTurn(s, e, dt, ops)
  }
  for (let i = o.webs.length - 1; i >= 0; i--)if (o.webs[i].end <= s.time) o.webs.splice(i, 1)
  for (let i = o.fires.length - 1; i >= 0; i--) {
    const f = o.fires[i]
    f.x += dt * f.vx; f.y += dt * f.vy
    if (distance(f, s.player) < 12) {
      ops.hurt(s, 8, "毕方的火羽贴地掠来。赤线一亮，横移避开。")
      o.fires.splice(i, 1)
    } else if (s.time >= f.end) o.fires.splice(i, 1)
  }
}

export function finishOilFrame(s: GameState, dt: number, ops: OilOps) {
  if (s.hp <= 0 || s.status !== "playing") return
  const o = s.oil!
  if (o.defeated) {
    if (s.time - o.defeated >= .72) {
      clearField(s, ops)
      ops.release(s)
      s.status = "choice"
      o.stage = "choice"
    }
    return
  }
  if (o.stage === "guard") {
    if (distance(s.player, WELL) <= 92) o.guard += dt
    if (o.guard >= 18 - 1e-6) {
      o.guard = 18
      ops.release(s)
      o.ending = "save"
      o.stage = "ending"
      s.status = "ending"
    }
  }
  if (o.stage === "mine") promptOilUpgrade(s, ops)
}
