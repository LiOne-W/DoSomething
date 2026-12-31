import type { Enemy } from "./engine"

export type Rank = "common" | "elite" | "boss"
export const RANK_TITLE: Record<Rank, string> = { common: "小怪", elite: "精英", boss: "首领" }
type Beast = {
  kind: Enemy["kind"]
  rank: Rank
  name: string
  source: string
  appearance: string
  attack: string
  dodge: string
  endless?: { attack: string; dodge: string }
}

// kind 沿用旧战斗存档的索引。画卷按此顺序排成九宫格，原型出处与游戏招式分列。
const YU = "《山海经·西山经》玉山"
const HUA = "《山海经·西山经》太华山"
const CI = "《山海经·西山经》小次山"
const ZHANG = "《山海经·西山经》章莪山"
export const BEASTS: Beast[] = [
  {
    kind: "wolf", rank: "common", name: "狡", source: YU,
    appearance: "玉山有狡，形似犬，黄毛带豹纹，额生牛角。",
    attack: "伏低前身，向前扑咬。",
    dodge: "等它低头，便往侧面闪开。",
  }, {
    kind: "spider", rank: "common", name: "肥遗", source: HUA,
    appearance: "太华山四面如削。山中有蛇，六足四翼，名叫肥遗。",
    attack: "振翼生旱裂，使人迟缓。",
    dodge: "裂纹浮现，转向绕开。",
    endless: { attack: "贴地扑袭。", dodge: "蛇首探出时横移。" },
  }, {
    kind: "corpse", rank: "common", name: "朱厌", source: CI,
    appearance: "小次山上多白玉，山下多赤铜。朱厌似猿，白首赤足。",
    attack: "收拳蓄力，向身前重捶。",
    dodge: "等肩膀一沉，便绕向背后。",
  }, {
    kind: "wraith", rank: "common", name: "毕方", source: ZHANG,
    appearance: "章莪山无草木，多瑶碧。毕方如鹤，青羽赤纹，白喙独足。",
    attack: "沿赤线吐出火羽。",
    dodge: "赤线一亮，立即横移。",
    endless: { attack: "俯冲啄击。", dodge: "让开喙尖所向。" },
  }, {
    kind: "wolf", rank: "elite", name: "玉山狡", source: YU,
    appearance: "卷中狡披白鬃，豹斑隐约。双角上挑，铜饰随步作响。",
    attack: "闻铃改道，直冲铃柱。",
    dodge: "虚线穿铃，实线横飞。",
    endless: { attack: "俯首掠角直冲。", dodge: "冲道一现，立即横飞。" },
  }, {
    kind: "spider", rank: "elite", name: "太华肥遗", source: HUA,
    appearance: "卷中肥遗头戴金冠，六足攀岩。四翼舒展，翼脉如烧红的金丝。",
    attack: "振翼引出三道旱裂，呈扇形同时迸发。",
    dodge: "离开蛇首，站进两道裂隙之间。",
  }, {
    kind: "corpse", rank: "elite", name: "赤足朱厌", source: CI,
    appearance: "卷中朱厌肩披兽面铜甲，雪鬃如戟，举臂时露出背脊。",
    attack: "架臂守绞盘，正面减伤。",
    dodge: "等它举臂，绕背出手。",
    endless: { attack: "双拳撼地，震伤近敌。", dodge: "红圈一现，退到圈外。" },
  }, {
    kind: "wraith", rank: "elite", name: "章莪毕方", source: ZHANG,
    appearance: "卷中毕方长冠如焰，青翼间赤纹镶金，独足收起时尾羽散开。",
    attack: "流火一式，向三个方向射出火羽。",
    dodge: "趁它展翅拉开距离，从火羽空隙穿过。",
  }, {
    kind: "demon", rank: "boss", name: "流波夔", source: "《山海经·大荒东经》东海流波山",
    appearance: "夔如苍牛，无角独足，出入水必有风雨。卷中夔影胸悬铜鼓。",
    attack: "循铃冲撞，半血扫后落雷。",
    dodge: "引它撞柱，绕背再躲雷。",
    endless: { attack: "踏雷成环，半血再追雷。", dodge: "进青圈或退远，再避追雷。" },
  },
]

export const BEAST_KIND = { wolf: 0, spider: 1, corpse: 2, wraith: 3, demon: 4 } as const
export function beastIndex(kind: Enemy["kind"], rank?: Rank) {
  return kind === "demon" ? 8 : BEAST_KIND[kind] + (rank === "elite" ? 4 : 0)
}
