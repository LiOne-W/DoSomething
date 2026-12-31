import type { Enemy, GameState, PathId, UpgradeOption } from "./engine"
import { oilDanger, type OilBoss } from "./oil-boss"

export type OilUpgrade = "snow" | "sunder" | "spread" | "choke" | "keep" | "cross" | "smoke" | "ward" | "insight" | "breath"
export const oilLevels = { snow: 0, sunder: 0, spread: 0, choke: 0, keep: 0, cross: 0, smoke: 0, ward: 0, insight: 0, breath: 0 }
export const WELL = { x: 180, y: 360 }
export const oilNotes = {
  weighed: "赤铜砂足秤。笼底忽然响了三声。",
  reflection: "井水映出东海流波山，夔挟风雨而来。",
}
export type Point = { x: number; y: number }
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export type OilOps = {
  create: (s: GameState, kind: Enemy["kind"], x: number, y: number) => Enemy
  hit: (s: GameState, e: Enemy, damage: number, color: string, fixed?: boolean) => void
  hurt: (s: GameState, raw: number, death: string) => void
  label: (s: GameState, x: number, y: number, text: string, color: string, life?: number) => void
  release: (s: GameState) => void
  collect: (s: GameState, item: GameState["drops"][number]) => void
}
export type OilMob = {
  move: "web" | "hammer" | "fire" | "pounce"
  target: Point
  angle: number
  wind: number
  rest: number
}
type Mist = Point & {
  end: number; second: boolean; chained: boolean
  hits: Record<number, { at: number; ticks: number; choked: boolean }>
}
export type OilState = {
  stage: "mine" | "boss" | "choice" | "guard" | "ending"
  ending: "save" | "pass" | null
  baskets: number
  journal: string[]
  hint: string
  hintEnd: number
  death: string
  hitStop: boolean
  freeze: number
  checkpoint: "boss" | "guard" | null
  snapshot: string
  wick: boolean
  event: number
  guard: number
  guardWave: number
  defeated: number
  elite: number
  boss: OilBoss | null
  mobs: Record<number, OilMob>
  webs: (Point & { end: number })[]
  fires: (Point & { end: number; vx: number; vy: number })[]
  nextChoice: number
  cd: number
  swift: number
  usedStep: boolean
  ward: number
  insight: number
  healed: boolean
  reward: boolean
  sweepUsed: boolean
  lastSweep: number
  marks: Record<number, { end: number; far: boolean }>
  lamp: (Point & { lockedUntil: number }) | null
  mist: Mist[]
  echo: (Point & { at: number; origin: Point }) | null
  skillCount: number
  cue: "bell" | "crash" | PathId | "knock" | "lock" | null
  cueId: number
}

export function makeOil(): OilState {
  return {
    stage: "mine", ending: null, baskets: 2, journal: [], hint: "", hintEnd: 0, death: "",
    hitStop: true, freeze: 0, checkpoint: null, snapshot: "", wick: false, event: 0,
    guard: 0, guardWave: 0, defeated: 0, elite: 0, boss: null, mobs: {}, webs: [], fires: [],
    nextChoice: 0, cd: 0, swift: 0, usedStep: false, ward: 0, insight: 0, healed: false, reward: false,
    sweepUsed: false, lastSweep: -10, marks: {}, lamp: null, mist: [], echo: null, skillCount: 0, cue: null, cueId: 0
  }
}
export function hint(s: GameState, text: string, duration = 3.2) {
  const o = s.oil!
  o.hint = text
  o.hintEnd = s.time + duration
  if (!o.journal.includes(text)) o.journal.push(text)
}
export function cue(o: OilState, sound: OilState["cue"]) {
  o.cue = sound
  o.cueId++
}
export function giveWick(s: GameState) {
  const o = s.oil!
  if (o.wick) return
  o.wick = true
  hint(s, "湿灯芯，焦痕却在浸油的那头。")
}
function option(id: UpgradeOption["id"], title: string, desc: string, detail: string, path: UpgradeOption["path"], tile: number): UpgradeOption {
  return { id, title, desc, detail, path, tile, icon: title[0] }
}
const basics: Record<PathId, UpgradeOption[]> = {
  sword: [
    option("giantSword", "巨剑术", "剑身长一截，剑圈宽三分。", "剑身加长 7，剑圈扩大 3，伤害提升 15%。", "sword", 0),
    option("gengArray", "大庚剑阵", "添一柄剑，与你轮守左右。", "飞剑从 1 柄增至 2 柄，剑身分别命中。", "sword", 1),
    option("swordIntent", "青元剑诀", "引雷入锋，每剑添五点伤害。", "剑身伤害由 11 增至 16，附金色电弧。", "sword", 2)],
  poison: [
    option("spiritPattern", "灵纹术", "雾再散开些，退一步也能伤敌。", "随身毒雾半径由 56 增至 72。", "poison", 5),
    option("viperPoison", "蝮尸之毒", "出了雾，还要再咳四秒。", "雾中受伤会中毒，持续 4 秒，每 0.8 秒发作。", "poison", 4),
    option("myriadPoison", "万毒混元", "浓一分药，添一分毒伤。", "随身毒雾每一跳由 4 点增至 6 点。", "poison", 6)],
  corpse: [
    option("corpseRefining", "炼尸之法", "唤刀鬼守灯，近身便斩。", "立刻唤出刀鬼，之后每 6.6 秒召唤一次。", "corpse", 8),
    option("ghostBanner", "鬼罗幡", "人在幡下，魂在远处也受益。", "定期立幡，人留阵中时伤害提升 50%。", "corpse", 9),
    option("soulCapture", "摄魂诀", "上一道魂未散，下一道已至。", "发魂间隔由 1.55 秒降至 1.41 秒。", "corpse", 11)]
}
const variants: Record<PathId, UpgradeOption[]> = {
  sword: [
    option("snow", "回雪", "第二剑透过去，连后排一并扫了。", "折锋第二斩穿透 90，沿途小怪各受 13 点伤害。", "sword", 0),
    option("sunder", "沉锋", "两剑落在一处，再补一记。", "折锋两斩打中同一目标后，追加 16 点伤害。", "sword", 2)],
  poison: [
    option("spread", "连汀", "先倒下的那只，替你再铺一团雾。", "雾中首杀留次雾 2 秒，入雾受 10 点，不再扩散。", "poison", 4),
    option("choke", "封喉", "困足一息半，再发一道暗毒。", "精英或首领连续留在遗香中 1.5 秒，再受 16 点。", "poison", 6)],
  corpse: [
    option("keep", "守灯", "两刃过后，留一只刀鬼守灯。", "隔岸命中唤刀鬼 4 秒，最多补两刀，每刀 6 点。", "corpse", 8),
    option("cross", "渡魂", "离灯更远，第二刃沿线穿敌。", "人灯相隔超过 120，魂线沿途各受 12 点伤害。", "corpse", 10)]
}
const step = option("smoke", "穿烟", "锁住冲道，借一阵风侧身而过。", "锁定后首次横移提速 45%，持续 0.6 秒，与轻身符取高值。", "common", 14)
const hearts = [
  option("ward", "鸣金诀", "铃一响，先护住心脉。", "引响铜铃得 12 点护盾，冲锋结束后消散。", "common", 12),
  option("insight", "观隙录", "避过锋头，再取一招。", "躲过冲锋，5 秒内下一次绝技本体伤害提升 40%。", "common", 13),
  option("breath", "藏息法", "留三分气力，走回去。", "首次降至半血且未倒下，回复 24 气血。领悟时也能触发。", "common", 15)
]
export function oilChoices(path: PathId, level: number) {
  return level === 2 ? basics[path] : level === 3 ? [...variants[path], step] : hearts
}
export function oilLearned(s: GameState) {
  return [...basics[s.path], ...variants[s.path], step, ...hearts].filter(opt => s.levels[opt.id] > 0)
}
export function breathe(s: GameState) {
  const o = s.oil!
  if (s.levels.breath && s.hp > 0 && s.hp <= s.maxHp / 2 && !o.healed) {
    o.healed = true
    s.hp = Math.min(s.maxHp, s.hp + 24)
    hint(s, "藏息法 · 气血回转 24")
  }
}
export function oilXp(s: GameState, n: number) {
  s.xp += n
  if (s.level === 4 && s.xp >= 12) {
    s.hp = Math.min(s.maxHp, s.hp + 5 * Math.floor(s.xp / 12))
    s.xp %= 12
  }
}
const verses = ["丹田里那丝热气，终于走完了一个周天。", "收回灵力，掌心没再发麻。", "隔着山石，你听清了井底的呼吸。"]
export function promptOilUpgrade(s: GameState, ops: OilOps) {
  const o = s.oil!
  if (s.level >= 4 || s.time < o.nextChoice || s.status !== "playing" || (o.boss && oilDanger(o.boss))) return
  if (s.xp < s.xpNeed && s.time + 1e-6 < [0, 12, 36, 64][s.level]) return
  s.xp = Math.max(0, s.xp - s.xpNeed)
  s.level++
  s.xpNeed = [0, 6, 16, 26, 12][s.level]
  oilXp(s, 0)
  s.upgrades = oilChoices(s.path, s.level)
  s.status = "levelup"
  ops.release(s)
  hint(s, verses[s.level - 2])
  o.nextChoice = s.time + 3
}
export const oilSpecial = { sword: "折锋", poison: "遗香", corpse: "隔岸" }
const advice = { sword: "避过一击，先拉开再折回剑圈", poison: "引怪穿过毒圈，在身后留下药雾", corpse: "人与灯拉开，诱敌靠近魂灯" }
export function oilHud(s: GameState, o: OilState) {
  const boss = s.enemies.find(e => e.id === o.elite)
  const guard = o.stage === "guard", inside = distance(s.player, WELL) <= 92
  const task = guard ? (inside ? "守住绞盘" : "回到金圈内") : o.stage === "boss" ? "击败流波夔" :
    s.time < 12 ? (o.wick ? "护住矿台" : "收取灯芯") : s.time < 30 ? "留意矿车铜铃" : s.time < 50 ? "引狡撞柱" : s.time < 66 ? "夺回绞盘" : "听井下的声音"
  const fallback = guard ? (inside ? "守在灯下，等吊笼升上来" : "离圈暂停，进度保留") : advice[s.path]
  return {
    stage: o.stage, task, hint: s.time < o.hintEnd ? o.hint : fallback, baskets: o.baskets,
    bossHp: boss ? Math.max(0, boss.hp) : 0, bossMax: boss?.maxHp ?? 0,
    special: oilSpecial[s.path], guardLeft: Math.max(0, Math.ceil(18 - o.guard - 1e-6)), ending: o.ending,
    checkpoint: o.checkpoint, death: o.death, journal: o.journal.slice(), danger: !!o.boss && oilDanger(o.boss),
    hitStop: o.hitStop, ward: o.ward
  }
}
