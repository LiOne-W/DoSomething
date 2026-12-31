import { Image, Text, View } from "@tarojs/components"
import { useEffect, useRef, useState } from "react"
import { PATH_INFO, type PathId } from "@/game/engine"
import { DECK_ART } from "@/game/art"
import { OUT_MS, SETTLE_MS, cardPose, rotateDeck, schools, swipeStep, type Direction } from "@/game/deck"
import { getPointerPoint, pointerEnded } from "@/lib/pointer"
import { BeastLink } from "./BeastBook"

type Finger = NonNullable<ReturnType<typeof getPointerPoint>> & { at: number }

const seals: Record<PathId, string> = { sword: "御剑", poison: "毒雾", corpse: "御魂" }

function Painting({ id }: { id: PathId }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <Text className="deck-fallback text-3xl">{PATH_INFO[id].name}</Text>
  return <Image className="deck-painting" webp src={DECK_ART[id]} mode="aspectFill" onError={() => setFailed(true)} />
}

export type Mode = "oil" | "endless"

type DeckProps = {
  start: (id: PathId, mode: Mode, skip?: boolean) => void
  preferred: Mode
  canSkip: boolean
  read: () => void
  endings: number
}

export default function SchoolDeck({ start, preferred, canSkip, read, endings }: DeckProps) {
  const [front, setFront] = useState(0)
  const [exit, setExit] = useState<Direction | 0>(0)
  const [settling, setSettling] = useState(false)
  const [pull, setPull] = useState(0)
  const finger = useRef<Finger | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ignoreUntil = useRef(0)
  const info = PATH_INFO[schools[front]]

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current)
  }, [])

  function turn(step: Direction) {
    if (timer.current !== null || finger.current) return
    setExit(step)
    timer.current = setTimeout(() => {
      // Change stacking order only while the outgoing painting is off to the side.
      setFront(rotateDeck(front, step))
      setExit(0)
      setPull(0)
      setSettling(true)
      timer.current = setTimeout(() => {
        timer.current = null
        setSettling(false)
      }, SETTLE_MS)
    }, OUT_MS)
  }

  function cancel() {
    finger.current = null
    ignoreUntil.current = Date.now() + 400
    setPull(0)
  }

  function begin(e: any) {
    if (timer.current !== null) return
    if (e.touches?.length > 1) return cancel()
    const point = getPointerPoint(e)
    if (point) finger.current = { ...point, at: Date.now() }
  }

  function move(e: any) {
    const from = finger.current
    if (!from) return
    if (e.touches?.length > 1) return cancel()
    const point = getPointerPoint(e, from.touchId)
    if (!point) return
    const dx = point.clientX - from.clientX
    if (Math.abs(point.clientY - from.clientY) > Math.max(12, Math.abs(dx))) return cancel()
    setPull(Math.min(210, Math.max(-210, dx)))
  }

  function end(e: any) {
    const from = finger.current
    if (!from || !pointerEnded(e, from.touchId)) return
    const point = getPointerPoint(e, from.touchId)
    if (!point) return cancel()
    const dx = point.clientX - from.clientX
    const dy = point.clientY - from.clientY
    const elapsed = Date.now() - from.at
    const step = swipeStep(dx, dy, elapsed)
    finger.current = null
    ignoreUntil.current = Date.now() + 450
    if (step) turn(step)
    else if (Math.hypot(dx, dy) < 8 && elapsed < 350) turn(1)
    else setPull(0)
  }

  function enter(mode: Mode, skip = false) {
    if (!exit && !finger.current) start(schools[front], mode, skip)
  }

  return (
    <View className="opening">
      <View className="deck-glaze" />
      <View className="deck-title oil-deck-title">
        <BeastLink deck />
        <View className="deck-rule" /><Text className="text-2xl">择一道统</Text><View className="deck-rule" />
        <View className="oil-bookmark text-sm" hoverClass="is-pressed" onClick={read}>
          <Text>见闻 {endings}/2</Text>
        </View>
      </View>
      <View className="deck-stage" onTouchStart={begin} onTouchMove={move} onTouchEnd={end}
        onTouchCancel={cancel} onClick={() => { if (Date.now() > ignoreUntil.current) turn(1) }}>
        {schools.map((id, index) => {
          const rank = rotateDeck(index, -front)
          return (
            <View key={id} className="deck-card" style={cardPose(rank, pull, exit, settling)}>
              <View className="deck-ink">
                <Painting id={id} />
              </View>
              <View className="deck-frame" />
              <View className="deck-seal text-sm"><Text>{seals[id][0]}</Text><Text>{seals[id][1]}</Text></View>
              <View className="deck-shade" style={{ opacity: rank * 0.25 }} />
            </View>
          )
        })}
      </View>
      <View className="deck-controls">
        <View className="deck-turn" hoverClass="is-pressed" onClick={() => turn(-1)}><View className="deck-prev" /></View>
        <View className="deck-name">
          <Text className="text-3xl">{info.name}</Text><Text className="combat-type text-xs">{info.tag}</Text>
        </View>
        <View className="deck-turn" hoverClass="is-pressed" onClick={() => turn(1)}><View className="deck-next" /></View>
      </View>
      <Text className="deck-desc text-sm">{info.desc}</Text>
      <View className="deck-progress">
        {schools.map((id, i) => <View key={id} className={front === i ? "deck-dot deck-current" : "deck-dot"} />)}
      </View>
      <View className="oil-entrances">
        <View className={preferred === "oil" ? "deck-start oil-entry" : "deck-start oil-entry oil-unselected"}
          hoverClass="is-pressed" onClick={() => enter("oil")}>
          <Text className="text-lg">入卷 · 小次山</Text>
          <Text className="oil-deck-note text-xs">首卷 七文灯油</Text>
        </View>
        <View className={preferred === "endless" ? "deck-start oil-entry" : "deck-start oil-entry oil-unselected"}
          hoverClass="is-pressed" onClick={() => enter("endless")}>
          <Text className="text-lg">无尽试炼</Text>
          <Text className="oil-deck-note text-xs">巡游山海 · 斩妖</Text>
        </View>
      </View>
      <View className="oil-deck-foot">
        <Text className="deck-tip text-sm">左右滑动或轻点立绘切换流派</Text>
        {!!canSkip && (
          <View className="oil-skip text-sm" hoverClass="is-pressed" onClick={() => enter("oil", true)}>
            <Text>略过旧账</Text>
          </View>
        )}
      </View>
    </View>
  )
}
