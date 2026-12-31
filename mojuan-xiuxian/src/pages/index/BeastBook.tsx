import { Image, ScrollView, Text, View } from "@tarojs/components"
import { createContext, useContext, useState, type ReactNode } from "react"
import { BEAST_PORTRAITS } from "@/game/art"
import { ScrollArt } from "./ScrollArt"
import { BEASTS, RANK_TITLE, beastIndex } from "@/game/bestiary"
import type { GameState } from "@/game/engine"

const species = [
  { kind: "wolf", label: "狡" }, { kind: "spider", label: "肥遗" },
  { kind: "corpse", label: "朱厌" }, { kind: "wraith", label: "毕方" },
  { kind: "demon", label: "夔" },
] as const
const order = { common: 0, elite: 1, boss: 2 }
const OpenBook = createContext<() => void>(() => {})

// 暂停时先翻到场上品阶最高的异兽。同阶时优先显示最近的一只。
function currentPage({ enemies, player }: GameState) {
  let page = 0, bestRank = -1, nearest = Infinity
  for (const e of enemies) {
    if (e.hp <= 0) continue
    const index = beastIndex(e.kind, e.rank)
    const rank = order[BEASTS[index].rank]
    const distance = (e.x - player.x) ** 2 + (e.y - player.y) ** 2
    if (rank > bestRank || (rank === bestRank && distance < nearest)) {
      page = index
      bestRank = rank
      nearest = distance
    }
  }
  return page
}

export function BeastLink({ deck = false }: { deck?: boolean }) {
  const open = useContext(OpenBook)
  return (
    <View className={deck ? "beast-bookmark text-sm" : "oil-link beast-link text-sm"} hoverClass="is-pressed" onClick={open}>
      <Text>异兽图鉴</Text>
    </View>
  )
}

// 图鉴始终在原界面之上开合，切换物种不会卸载道统牌组或改变战斗状态。
export function BeastShelf({ gameRef, children }: { gameRef: { current: GameState }; children: ReactNode }) {
  const [page, setPage] = useState<number | null>(null)
  const open = () => {
    const game = gameRef.current
    if (game.status === "menu" || game.status === "paused") setPage(currentPage(game))
  }
  return (
    <OpenBook.Provider value={open}>
      <View className="beast-shelf">
        {children}
        {page !== null && <BeastBook page={page} select={setPage} close={() => setPage(null)}
          endlessFirst={gameRef.current.status === "paused" && !gameRef.current.oil} />}
      </View>
    </OpenBook.Provider>
  )
}

function BeastBook({ page, select, close, endlessFirst }: {
  page: number; select: (i: number) => void; close: () => void; endlessFirst: boolean
}) {
  const [failed, setFailed] = useState(false)
  const b = BEASTS[page]
  function advice(key: "attack" | "dodge") {
    if (!b.endless) return b[key]
    const mine = "小次山 · " + b[key]
    const trial = "无尽 · " + b.endless[key]
    return endlessFirst ? trial + "\n" + mine : mine + "\n" + trial
  }
  return (
    <View className="veil beast-veil game-overlay-interactive">
      <View className="paper-panel beast-paper">
        <ScrollArt />
        <View className="beast-head">
          <Text className="beast-count text-sm">{page + 1} / {BEASTS.length}</Text>
          <Text className="beast-title text-xl">山海异兽志</Text>
          <View className="beast-close text-sm" onClick={close} hoverClass="is-pressed"><Text>合卷</Text></View>
        </View>
        <View className="beast-index">
          {species.map(({ kind, label }) => (
            <View key={kind} className={b.kind === kind ? "beast-tab beast-current text-base" : "beast-tab text-base"}
              hoverClass="is-pressed" onClick={() => select(beastIndex(kind, b.rank))}>
              <Text>{label}</Text>
            </View>
          ))}
        </View>
        <ScrollView key={page} scrollY className="beast-reader">
          <View className="beast-scene">
            <View className="beast-name text-2xl">
              {b.name.split("").map((ch, i) => <Text key={i}>{ch}</Text>)}
              <View className="beast-seal" />
            </View>
            <View className="beast-halo" />
            <View className={`beast-cut beast-${b.rank}`}>
              {failed ? <Text className="beast-title text-3xl">{b.name}</Text> : (
                <Image className="beast-sheet" src={BEAST_PORTRAITS} webp mode="scaleToFill"
                  onError={() => setFailed(true)}
                  style={{ left: `${-(page % 3) * 100}%`, top: `${-Math.floor(page / 3) * 100}%` }} />
              )}
            </View>
            <View className="beast-ranks">
              {BEASTS.map((entry, i) => entry.kind === b.kind && (
                <View key={entry.rank} hoverClass="is-pressed" onClick={() => select(i)}
                  className={page === i ? "beast-rank beast-picked text-sm" : "beast-rank text-sm"}>
                  <Text>{RANK_TITLE[entry.rank]}</Text>
                </View>
              ))}
            </View>
          </View>
          <View className="beast-source text-sm">
            <View className="hairline" /><Text>取材{b.source}</Text><View className="hairline" />
          </View>
          <View className="beast-entry text-base">
            <Text className="beast-label">形貌</Text><Text className="beast-detail">{b.appearance}</Text>
          </View>
          <View className="beast-entry text-base">
            <Text className="beast-label beast-danger">招式</Text><Text className="beast-detail">{advice("attack")}</Text>
          </View>
          <View className="beast-entry text-base">
            <Text className="beast-label beast-tactic">应对</Text><Text className="beast-detail">{advice("dodge")}</Text>
          </View>
        </ScrollView>
      </View>
    </View>
  )
}
