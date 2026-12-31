import type { Enemy, GameState } from "./engine"
import { beginCast } from "./motion"
import { cue, distance, oilSpecial, type OilOps, type Point } from "./oil-state"
import { getPoisonRadius } from "./new-effects"

const GREEN = "#45642e", VIOLET = "#6e3781", TEAL = "#0b575c"
function ready(s: GameState, e: Enemy) {
  const o = s.oil!
  if (o.elite === e.id && o.boss?.phase === "broken") return o.reward
  return s.time >= o.cd && !(o.boss?.rang && (o.boss.phase === "listen" || o.boss.phase === "lock" || o.boss.phase === "rush"))
}
function trigger(s: GameState, ops: OilOps, e: Enemy) {
  const o = s.oil!, l = s.levels
  const multiplier = l.insight && o.insight > s.time ? 1.4 : 1
  o.insight = 0
  o.cd = s.time + (s.path === "sword" ? 4 : 5)
  if (e.id === o.elite) o.reward = false
  o.skillCount++
  beginCast(s)
  o.echo = { x: e.x, y: e.y, origin: { x: s.player.x, y: s.player.y }, at: s.time }
  if (!(o.freeze > 0)) cue(o, s.path)
  ops.label(s, e.x, e.y - e.radius - 43, oilSpecial[s.path], s.path === "sword" ? TEAL : s.path === "poison" ? GREEN : VIOLET)
  return multiplier
}
function hitLine(s: GameState, ops: OilOps, start: Point, end: Point, excluded: Enemy, power: number, color: string) {
  const dx = end.x - start.x, dy = end.y - start.y
  const len2 = dx * dx + dy * dy || 1
  for (const other of s.enemies) {
    if (other === excluded || other.hp <= 0) continue
    const t = Math.max(0, Math.min(1, ((other.x - start.x) * dx + (other.y - start.y) * dy) / len2))
    if (Math.hypot(other.x - start.x - dx * t, other.y - start.y - dy * t) <= other.radius + 6) ops.hit(s, other, power, color)
  }
}
export function markSword(s: GameState, e: Enemy) {
  if (s.path === "sword") s.oil!.marks[e.id] = { end: s.time + 2.4, far: distance(s.player, e) > 68 }
}

function fold(s: GameState, ops: OilOps) {
  const o = s.oil!, p = s.player
  let target: Enemy | undefined
  for (const e of s.enemies) {
    const mark = o.marks[e.id]
    if (!mark || e.hp <= 0 || mark.end < s.time) continue
    if (distance(p, e) > 68) mark.far = true
    else if (mark.far && ready(s, e) && (!target || e.id === o.elite)) target = e
  }
  if (!target) return
  const e = target
  delete o.marks[e.id]
  const m = trigger(s, ops, e)
  // 两道剑光作为同一绝技结算，只乘一次心法，合并显示伤害。
  ops.hit(s, e, 26 * m, TEAL)
  if (s.levels.sunder && e.hp > 0) ops.hit(s, e, 16, TEAL)
  if (s.levels.snow) {
    const scale = 90 / Math.max(1, distance(p, e))
    hitLine(s, ops, e, { x: e.x + (e.x - p.x) * scale, y: e.y + (e.y - p.y) * scale }, e, 13, TEAL)
  }
}
export function placeMist(s: GameState, at: Point, secondary = false) {
  const o = s.oil!
  if (!secondary) o.mist = o.mist.filter(m => m.second)
  o.mist.push({ x: at.x, y: at.y, end: s.time + (secondary ? 2 : 4), second: secondary, chained: false, hits: {} })
}
// Poison carries a once-per-target entry hit, independent of the pulse timer.
export function poisonEntry(s: GameState, e: Enemy, ops: OilOps) {
  const o = s.oil!, near = distance(e, s.player) <= getPoisonRadius(s) + e.radius
  if (o.elite === e.id && o.boss?.phase === "intro") return
  if (near && !e.enteredMist) {
    e.enteredMist = true
    ops.hit(s, e, 6, GREEN)
  }
  const reserved = o.boss?.rang && ["listen", "lock", "rush", "broken"].includes(o.boss.phase)
  if (!near && e.inMist && e.hp > 0 && s.time >= o.cd && !reserved) {
    placeMist(s, e)
    o.cd = s.time + 5
  }
  e.inMist = near
}
export function spreadMist(s: GameState, e: Enemy) {
  if (!s.levels.spread || s.path !== "poison") return
  const cloud = s.oil!.mist.find(m => !m.second && !m.chained && s.time < m.end && distance(m, e) <= 40)
  if (cloud) {
    cloud.chained = true
    placeMist(s, e, true)
  }
}
function poison(s: GameState, ops: OilOps) {
  const o = s.oil!
  for (let i = o.mist.length - 1; i >= 0; i--) {
    const m = o.mist[i]
    if (s.time > m.end) { o.mist.splice(i, 1); continue }
    for (const e of s.enemies) {
      if (e.hp <= 0) continue
      const boss = e.id === o.elite
      const hit = m.hits[e.id]
      if (distance(m, e) > (m.second ? 32 : 40)) {
        if (hit) hit.at = s.time
        continue
      }
      if (!hit) {
        if (!m.second && o.boss?.rang && ["listen", "lock", "rush"].includes(o.boss.phase) && (boss || o.cd > s.time)) continue
        m.hits[e.id] = { at: s.time, ticks: 0, choked: false }
        if (m.second) ops.hit(s, e, 10, GREEN)
        else {
          // A crowd entering together triggers one cast; damage still applies to each enemy.
          const first = Object.keys(m.hits).length === 1 || (boss && o.reward)
          const mult = first ? trigger(s, ops, e) : 1
          ops.hit(s, e, 18 * mult, GREEN)
        }
      } else if (!m.second) {
        const age = s.time - hit.at
        if (age >= hit.ticks + 1 && hit.ticks < 3) {
          hit.ticks++
          ops.hit(s, e, 4, GREEN)
        }
        if ((boss || e.rank === "elite") && s.levels.choke && !hit.choked && age >= 1.5) {
          hit.choked = true
          ops.hit(s, e, 16, GREEN)
        }
      }
    }
  }
}

export function setLamp(s: GameState, target: Point, until: number) {
  s.oil!.lamp = { x: target.x, y: target.y, lockedUntil: until }
}
function reap(s: GameState, ops: OilOps) {
  const o = s.oil!, lamp = o.lamp
  if (!lamp || distance(lamp, s.player) < 88) return
  const matches = (e: Enemy) => e.hp > 0 && distance(e, lamp) <= 44 && ready(s, e)
  const target = s.enemies.find(e => e.id === o.elite && matches(e)) ?? s.enemies.find(matches)
  if (!target) return
  const m = trigger(s, ops, target)
  ops.hit(s, target, 24 * m, VIOLET)
  if (s.levels.cross && distance(lamp, s.player) > 120) hitLine(s, ops, lamp, s.player, target, 12, VIOLET)
  if (s.levels.keep) {
    s.minions = s.minions.filter(g => g.remaining === undefined)
    s.minions.push({ id: s.nextId++, x: lamp.x, y: lamp.y, life: 4, maxLife: 4, damage: 6, facing: 1, strike: 0, attackCd: .2, phase: 0, remaining: 2 })
  }
}

export function updateOilSkill(s: GameState, ops: OilOps) {
  if (s.path === "sword") fold(s, ops)
  else if (s.path === "poison") poison(s, ops)
  else reap(s, ops)
}
