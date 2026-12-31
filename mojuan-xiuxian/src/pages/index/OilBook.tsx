import { ScrollView, Text, View } from "@tarojs/components"
import Taro from "@tarojs/taro"
import { useCallback, useEffect, useState, type ReactNode } from "react"
import { PaperSeal, ScrollArt } from "./ScrollArt"
import { PATH_INFO, type HudSnapshot, type PathId } from "@/game/engine"
import { oilNotes, oilSpecial } from "@/game/oil-state"
import SchoolDeck, { type Mode } from "./SchoolDeck"

export type OilHud = NonNullable<HudSnapshot["oil"]>
type Ending = NonNullable<OilHud["ending"]>
type Preferences = { mode: Mode; entered: boolean; hitStop: boolean }
type Book = Preferences & { save?: string[]; pass?: string[] }

// 偏好、两路结局独立存放。某一路损坏或写入失败时，另一条仍然能读。
const storage = "mojuan.oil.v1."
function load(key: string) {
  try {
    return Taro.getStorageSync(storage + key)
  } catch {
    return undefined
  }
}

// 旧见闻存的是战斗字幕原文。只在读时对照更新，保留其余条目和原来的两路存档。
const oldNotes = new Map([
  ["铁砂足秤。笼底忽然响了三声。", oilNotes.weighed],
  ["井里一声咳嗽，流波夔独足踏地。", oilNotes.reflection],
])
function journal(key: Ending) {
  const entries = load(key)
  if (!Array.isArray(entries) || !entries.every(line => typeof line === "string")) return undefined
  return Array.from(new Set(entries.map(line => oldNotes.get(line) ?? line)))
}

function readBook(): Book {
  const prefs = load("preferences")
  return {
    mode: prefs?.mode === "endless" ? "endless" : "oil",
    hitStop: prefs?.hitStop !== false,
    entered: prefs?.entered === true,
    save: journal("save"),
    pass: journal("pass"),
  }
}

export function useOilBook(hud: HudSnapshot) {
  const [book, setBook] = useState(readBook)
  const [temporary, setTemporary] = useState(false)

  const write = useCallback((key: string, value: Preferences | string[]) => {
    try {
      Taro.setStorageSync(storage + key, value)
    } catch {
      setTemporary(true)
    }
  }, [])

  function remember(patch: Partial<Preferences>) {
    const { mode, entered, hitStop } = { ...book, ...patch }
    const prefs = { mode, entered, hitStop }
    write("preferences", prefs)
    setBook(prev => ({ ...prev, ...prefs }))
  }

  const completed = hud.status === "ending" ? hud.oil : null
  useEffect(() => {
    const end = completed?.ending
    if (!end) return
    const previous = book[end]
    const lines = Array.from(new Set([...(previous ?? []), ...completed.journal]))
    if (previous && lines.length === previous.length) return
    write(end, lines)
    setBook(prev => ({ ...prev, [end]: lines }))
  }, [completed, book, write])

  return { book, remember, temporary }
}

export function OilPaper({ chapter, title, children, actions, ledger }: {
  chapter: string; title: string; children: ReactNode; actions: ReactNode; ledger?: boolean
}) {
  return (
    <View className="veil oil-veil game-overlay-interactive">
      <View className="paper-panel oil-paper">
        <ScrollArt />
        <View className="chapter">
          <View className="hairline" /><Text className="chapter-label text-base">{chapter}</Text><View className="hairline" />
        </View>
        <Text className="panel-title text-3xl">{title}</Text>
        <ScrollView key={title} scrollY className={ledger ? "oil-reader oil-ledger" : "oil-reader"}>
          <View className="oil-text">{children}</View>
        </ScrollView>
        <View className="oil-actions">{actions}</View>
      </View>
    </View>
  )
}

export function OilAction({ label, onClick, primary }: { label: string; onClick: () => void; primary?: boolean }) {
  return (
    <View className={primary ? "primary text-lg" : "oil-link text-sm"} hoverClass="is-pressed" onClick={onClick}>
      {!!primary && <PaperSeal />}
      <Text>{label}</Text>
    </View>
  )
}

type Passage = (string | [string, string])[]
export function Lines({ lines }: { lines: Passage }) {
  return (
    <View className="oil-lines text-base">
      {lines.map(line => typeof line === "string" ? (
        <Text key={line} className="oil-narration">{line}</Text>
      ) : (
        <View key={line[1]} className="oil-dialogue">
          <Text className="oil-speaker">{line[0]}</Text>
          <Text className="oil-speech">{line[1]}</Text>
        </View>
      ))}
    </View>
  )
}

const contract: Passage = [
  ["管事", "酉时封井。你那两篓我称过了，第三篓上来，牌就归你。"],
]

export function OldAccount({ back }: { back: () => void }) {
  return (
    <OilPaper ledger chapter="七文灯油 · 小次山油铺" title="旧账" actions={<OilAction primary label="合上账簿" onClick={back} />}>
      <Lines lines={[
        "小次山的外门每月开一回。没师承的人，拿三篓赤铜砂，也能进山听一日经。",
        "山脚铜井旁，许伯开了间油铺。他的账簿上，你的名字底下只有一行小字。",
      ]} />
      <Text className="oil-slip text-base">七月初九，灯油一小壶。欠七文。</Text>
      <Lines lines={[
        ["许伯", "你那盏灯，风一吹就灭。把芯剪短些，还能多烧半宿。"],
        ["你", "等领了牌，我进山采些药来抵。"],
        ["许伯", "七文钱，犯得着拿命去抵？给我捎截井底的灯芯就成。"],
      ]} />
      <Text className="oil-section text-sm">今日 · 铜井口</Text>
      <Lines lines={[
        ...contract,
        ["你", "许伯呢？铺子没开。"],
        ["管事", "他去收旧灯了。你看着秤，别让人顺手摸一把。"],
        "你低头看了一眼。井水里映着一座山，山上竟有海鸟飞过。",
      ]} />
    </OilPaper>
  )
}

export const weighing: Passage = [
  "夔影散去，井水又映出小次山顶的白玉。长绳松了半尺。你把灯芯凑近井缝，青烟往下一钻，叫一声咳嗽吹了回来。",
  ["你", "许伯？"],
  ["许伯", "哎。劳驾，替我把铺门带上。柜上还摊着账。"],
  ["你", "绞盘坏了？"],
  ["许伯", "配重叫人卸了。短绳上挂一篓赤铜砂，我就上得来。那篓砂可就落进水眼里了。"],
  ["管事", "山门最后一班车。现在过秤，我还赶得上把你的名字写进去。"],
]

const endings: Record<Ending, { title: string; story: Passage; result: string; next: string }> = {
  save: {
    title: "井口有灯",
    story: [
      ["许伯", "我在下头都听见了。你那块牌，差我一篓。"],
      ["你", "我还欠你七文。"],
      ["许伯", "好。两笔都记上，往后慢慢算。"],
      "夜里，许伯用针挑开那截湿灯芯，从中抽出一缕细得几乎看不见的青苔。",
      ["许伯", "小次山背阴处才长这东西。井水跟山里是通的。明儿卯时，带双旧鞋来。"],
    ],
    result: "砂二篓。旧账未清。得避瘴方。",
    next: "旧水道 · 灯照青苔",
  },
  pass: {
    title: "一日山门",
    story: [
      "管事把牌递给你时，背面沾着一小片新鲜的桐油。去山门的车颠了一路，你把牌翻了七八回。",
      ["守山弟子", "入山听经的？牌背朝上，按个指印。"],
      ["你", "这几个小字，劳烦师兄念一念。"],
      ["守山弟子", "小次山，灯户，许茂生。怎么，这不是你的名字？"],
      "你把手缩了回来。管事给你的，是许伯早已挣到的那块牌。",
    ],
    result: "砂已交。得入山牌。牌上另有其人。",
    next: "外门药圃 · 冒名客",
  },
}

export function OilEnding({ ending, actions, notes }: { ending: Ending; actions: ReactNode; notes?: string[] }) {
  const epilogue = endings[ending]
  return (
    <OilPaper chapter="七文灯油 · 卷终" title={epilogue.title} actions={actions}>
      <Lines lines={epilogue.story} />
      <Text className="oil-slip text-base">{epilogue.result}</Text>
      <Text className="oil-next text-sm">下卷预告 {epilogue.next}</Text>
      {!!notes && (
        <View>
          <Text className="oil-section text-sm">小次山见闻</Text>
          <Lines lines={notes} />
          <Text className="oil-section text-sm">战后 · 过秤</Text>
          <Lines lines={weighing} />
        </View>
      )}
    </OilPaper>
  )
}

export const guides: Record<PathId, string> = {
  sword: "敌人扑空或撞柱，先出剑圈，再折回剑痕处连斩两剑。",
  poison: "穿过亮铃，在铃下留雾。横飞让开冲道，沿雾边等它撞进来。",
  corpse: "引响铜铃，灯就留在柱下。与灯拉开距离，魂线绷白便能出刀。",
}

export function OilMenu({ book, temporary, start }: {
  book: Book; temporary: boolean; start: (path: PathId, mode: Mode) => void
}) {
  const [intro, setIntro] = useState<PathId | null>(null)
  const [account, setAccount] = useState(false)
  const [archive, setArchive] = useState(false)
  const [reading, setReading] = useState<Ending | null>(null)

  function page() {
    if (account) return <OldAccount back={() => setAccount(false)} />
    if (reading) return (
      <OilEnding ending={reading} notes={book[reading]}
        actions={<OilAction primary label="返回见闻" onClick={() => setReading(null)} />} />
    )
    if (archive) return (
      <OilPaper chapter="首卷 · 七文灯油" title="小次山见闻"
        actions={<OilAction primary label="返回选道" onClick={() => setArchive(false)} />}>
        <View className="oil-index" onClick={() => setAccount(true)} hoverClass="is-pressed">
          <Text>卷首 小次山油铺 · 旧账</Text><View className="chevron" />
        </View>
        {(["save", "pass"] as const).map((id, i) => (
          <View key={id} className={book[id] ? "oil-index" : "oil-index oil-locked"}
            onClick={book[id] ? () => setReading(id) : undefined}>
            <Text>{i ? "乙" : "甲"} · {book[id] ? endings[id].title : "尚未读到此结局"}</Text>
            {!!book[id] && <View className="chevron" />}
          </View>
        ))}
        <Text className="oil-next text-sm">{temporary ? "本机暂时无法保存，见闻仅本次可读。" : "走完一条路，便在此留下一页见闻。"}</Text>
        <Text className="oil-next text-sm">山川异兽取材于《山海经》。铜井、油铺和井中异象均为本卷虚构。</Text>
      </OilPaper>
    )
    if (!intro) return null
    return (
      <OilPaper chapter="首卷 · 小次山" title="七文灯油" actions={
        <View>
          <OilAction primary label="下矿台" onClick={() => start(intro, "oil")} />
          <View className="oil-links">
            <OilAction label="翻看旧账" onClick={() => setAccount(true)} />
            <OilAction label="返回选道" onClick={() => setIntro(null)} />
          </View>
        </View>
      }>
        <Text className="oil-next text-base">小次山上多白玉，山下多赤铜。替许伯送油换来两篓砂，再攒一篓就能入山听经。</Text>
        <Text className="oil-slip text-base">七月初九，灯油一小壶。欠七文。</Text>
        <Lines lines={contract} />
        <View className="oil-guide">
          <Text className="oil-skill text-lg">{PATH_INFO[intro].name}绝技 · {oilSpecial[intro]}</Text>
          <Text className="text-base">{guides[intro]}</Text>
        </View>
        <Text className="oil-next text-sm">按住任意处拖动，松手悬停，自动攻敌。</Text>
      </OilPaper>
    )
  }

  return (
    <View className={intro || archive ? "oil-menu oil-reading" : "oil-menu"}>
      <SchoolDeck preferred={book.mode} canSkip={book.entered}
        read={() => setArchive(true)} endings={Number(!!book.save) + Number(!!book.pass)}
        start={(path, mode, skip) => mode === "oil" && !skip ? setIntro(path) : start(path, mode)} />
      {page()}
    </View>
  )
}
