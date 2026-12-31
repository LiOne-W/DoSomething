import type { Enemy, GameState } from "./engine"

export const POUNCE_DISTANCE = 23
export const POUNCE_HALF_TIME = .08

// 逻辑方向仍然只有八个。持续推杆或追击时，越过分界线 5° 再换面。
// 起步没有历史方向，锁定攻击也始终使用实际瞄准角。
export function octant(dx: number, dy: number, previous?: number) {
  const turn = Math.atan2(dy, dx) * 4 / Math.PI
  if (previous !== undefined) {
    const delta = Math.abs(turn - previous) % 8
    if (Math.min(delta, 8 - delta) < 27.5 / 45) return previous
  }
  return (Math.round(turn) + 8) % 8
}

export function ease(t: number) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
}

// 动作时钟只随游戏推进，暂停、纹理回调和同一帧多次绘制均不会推进它。
export type Motion = {
  heading: number
  frame: number
  fromHeading: number
  fromFrame: number
  phase: number
  duration: number
  gait: number
}

export function still(heading: number, frame = 0): Motion {
  return { heading, frame, fromHeading: heading, fromFrame: frame, phase: 1, duration: 0, gait: 0 }
}

function advance(m: Motion, heading: number, frame: number, seconds: number, dt: number) {
  if (heading !== m.heading || frame !== m.frame) {
    const reverse = heading === m.fromHeading && frame === m.fromFrame
    // 快速折返沿原过渡退回。连续转身只保留占比更大的姿态，避免叠出多道残影。
    if (reverse || m.phase >= .5) {
      m.fromHeading = m.heading
      m.fromFrame = m.frame
    }
    m.phase = reverse ? 1 - m.phase : 0
    m.duration = seconds
    m.heading = heading
    m.frame = frame
  }
  if (m.phase < 1) m.phase = Math.min(1, m.phase + dt / m.duration)
}

// 0 收袖悬停，1、3 顺风交替，2 为衣袍完全展开的大姿态。
// 起飞与加速才用大幅度动作，速度变化不会重新采样全局时钟。
export function flightPose(airTime: number, phase: number, moving: boolean, fast: boolean) {
  if (!moving) return 0
  if (airTime < .14) return 1
  if (airTime < .31) return 2
  const step = Math.floor(phase * 2 / Math.PI) % 4
  if (fast && step === 1) return 2
  return step < 2 ? 1 : 3
}

export function heroPose(s: GameState) {
  const p = s.player
  if (s.status === "gameover") return p.fallLeft > .34 ? 6 : 7
  if (s.status !== "playing") return p.motion.frame
  if (p.hurtLeft > 0) return 6
  if (p.castLeft > 0) return p.castLeft > .16 ? 4 : 5
  return flightPose(p.airTime, p.walkPhase, !!(p.dirX || p.dirY), s.buffs.haste > 0)
}

// 多剑、毒雾与绝技同时命中时只做一套完整手势，所有伤害和特效仍各自触发。
export function beginCast(s: GameState) {
  const p = s.player
  if (p.hurtLeft > 0 || s.time < p.nextGesture) return
  p.castLeft = .26
  p.nextGesture = s.time + .48
}

export function foePose(e: Enemy) {
  // 冲锋、出爪和收招期间只显示命中火花与轻微后坐，出招轮廓始终可读。
  if (e.attack > 0 && e.attack < .78) return e.attack < .42 ? 2 : 3
  if (e.hitFlash > .04 && (!e.recoil || e.recoil.left > .04)) return 4
  return e.stride < .5 ? 0 : 1
}

export function updateHeroMotion(s: GameState, dt: number) {
  const p = s.player
  const frame = heroPose(s)
  const duration = frame === 6 ? .065 : frame >= 4 ? .092 :
    p.motion.heading !== p.heading ? .098 : p.motion.frame >= 4 ? .115 : .146
  advance(p.motion, p.heading, frame, duration, dt)
}

export function updateMotion(s: GameState, dt: number) {
  updateHeroMotion(s, dt)
  for (const e of s.enemies) {
    if (!e.motion) e.motion = still(e.heading)
    const moving = !e.attack && !e.hitFlash && !s.oil?.mobs[e.id]?.rest &&
      (s.oil?.elite !== e.id || s.oil?.boss?.phase === "move")
    // 接敌时先落稳重心。收招、硬直恢复后逐渐找回步幅。
    e.motion.gait = Math.max(0, Math.min(1, e.motion.gait + (moving ? 7 : -10) * dt))
    const f = foePose(e)
    const seconds = f === 4 ? .052 : f === 3 ? .072 : f === 2 ? .105 :
      e.kind === "spider" || e.kind === "wolf" ? .072 : .094
    advance(e.motion, e.heading, f, seconds, dt)
  }
  for (const d of s.deaths) {
    if (d.motion && d.progress < .37) advance(d.motion, d.heading, d.progress < .14 ? 4 : 5, .06, dt)
  }
}
