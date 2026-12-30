import type { PathId } from "./engine"

export const schools: PathId[] = ["sword", "poison", "corpse"]
export type Direction = 1 | -1
export const OUT_MS = 210
export const SETTLE_MS = 285

export function rotateDeck(front: number, step: number) {
  return (front + step + schools.length) % schools.length
}

// Both slow deliberate pulls and short flicks count. Vertical moves cancel the tap.
export function swipeStep(dx: number, dy: number, elapsedMs: number): Direction | 0 {
  const distance = Math.abs(dx)
  if (distance < Math.abs(dy) * 1.25) return 0
  if (distance < 48 && !(distance >= 22 && elapsedMs <= 190)) return 0
  return dx < 0 ? 1 : -1
}

export function cardPose(rank: number, dx: number, leaving: Direction | 0, settling: boolean) {
  const top = rank === 0
  const side = rank === 1 ? 1 : -1
  const offset = top ? 0 : side * (rank === 1 ? 7 : 9)
  const angle = top ? 0 : side * (rank === 1 ? 5 : 7)
  const pull = top ? dx : 0
  const exit = top && leaving !== 0
  const duration = dx && !leaving ? 0 : settling ? SETTLE_MS : OUT_MS
  const x = exit ? -leaving * 113 + "%" : pull ? pull + "px" : offset + "%"
  const y = exit ? -6 : -rank * 3
  const tilt = exit ? -leaving * 18 : angle + pull * 0.07
  const scale = exit ? 0.91 : 1 - rank * 0.036
  return {
    zIndex: schools.length - rank,
    opacity: exit ? 0.6 : 1,
    transform: `translate3d(${x}, ${y}%, 0) rotate(${tilt}deg) scale(${scale})`,
    transition: `transform ${duration}ms cubic-bezier(0.22,0.72,0.28,1), opacity ${duration}ms ease`,
  }
}
