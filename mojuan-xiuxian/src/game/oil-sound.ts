import type { GameState } from "./engine"
import type { OilState } from "./oil-state"

// Only initialise audio on a user gesture. On hosts without Web Audio all cues also have a visual signal.
let context: AudioContext | undefined
let last: OilState | null = null
let serial = 0
export function primeOilSound() {
  try {
    if (typeof AudioContext === "undefined") return
    context ??= new AudioContext()
    if (context.state === "suspended") void context.resume().catch(() => { })
  } catch { context = undefined }
}
export function playOilSound(s: GameState) {
  const o = s.oil
  if (!o || !context || !o.cue || (last === o && serial === o.cueId)) return
  last = o
  serial = o.cueId
  const ctx = context
  if (ctx.state !== "running") return
  const tone = (hz: number, duration: number, volume: number, delay = 0, drop = 1) => {
    const osc = ctx.createOscillator(), amp = ctx.createGain(), t = ctx.currentTime + delay
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(hz * drop, t + duration)
    amp.gain.setValueAtTime(.0001, t)
    amp.gain.exponentialRampToValueAtTime(volume, t + .008)
    amp.gain.exponentialRampToValueAtTime(.0001, t + duration)
    osc.connect(amp)
    amp.connect(ctx.destination)
    osc.start(t)
    osc.stop(t + duration)
  }
  switch (o.cue) {
    case "bell": tone(740, 1, .09); tone(1510, .48, .04); tone(2080, .2, .02); break
    case "knock": for (let i = 0; i < 3; i++) tone(270, .19, .13, i * .32, .52); break
    case "lock": tone(160, .25, .08, 0, .4); break
    case "crash": tone(165, .44, .18, 0, .23); tone(840, .23, .04, .04, .44); break
    case "sword": tone(980, .21, .044, 0, 1.5); tone(1230, .22, .042, .09); break
    case "poison": tone(330, .26, .04, 0, 1.6); break
    case "corpse": tone(275, .45, .058, 0, .56); break
  }
}
