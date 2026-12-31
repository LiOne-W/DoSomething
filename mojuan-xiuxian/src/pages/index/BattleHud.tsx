import { Image, Text, View } from "@tarojs/components"
import { DECK_ART } from "@/game/art"
import { PATH_INFO, type HudSnapshot } from "@/game/engine"
import type { OilHud } from "./OilBook"

function Meter({ fraction, jade = false }: { fraction: number; jade?: boolean }) {
  const percent = Math.max(0, Math.min(1, fraction)) * 100
  return (
    <View className={jade ? "meter cultivation" : "meter"}>
      <View className={jade ? "experience" : "life"} style={{ width: percent + "%" }} />
    </View>
  )
}

function Objective({ oil }: { oil: OilHud }) {
  const guard = oil.stage === "guard"
  return (
    <View className="oil-field">
      <View className="oil-task text-sm">
        {oil.stage !== "boss" && <Text className="oil-task-name">{oil.task}</Text>}
        <Text className="oil-ore">赤铜砂 {oil.baskets}/3</Text>
      </View>
      {!!(guard || oil.bossMax > 0) && (
        <View className="oil-target text-sm">
          <Text>{guard ? "吊笼" : oil.stage === "mine" ? "玉山狡" : "流波夔"}</Text>
          <Meter jade={guard} fraction={guard ? 1 - oil.guardLeft / 18 : oil.bossHp / oil.bossMax} />
          <Text>{guard ? `还需 ${oil.guardLeft} 秒` : `${Math.ceil(oil.bossHp)}/${oil.bossMax}`}</Text>
        </View>
      )}
    </View>
  )
}

function FieldHint({ hud }: { hud: HudSnapshot }) {
  const { oil, seconds, hasMoved } = hud
  const guide = !hasMoved && seconds < (oil ? 3 : 4) && (!oil || oil.journal.length <= 1)
  const tip = guide ? "按住拖动飞行，松手悬停" : oil?.hint
  if (!tip || hud.status !== "playing") return null
  return (
    <View className="hint-anchor">
      <View className={oil?.danger ? "oil-hint oil-alert text-base" : "oil-hint text-base"}>
        <Text className={oil ? "hint-text" : "hint-text touch-tip"}>{tip}</Text>
      </View>
    </View>
  )
}

export function BattleHud({ hud, clock, pause }: { hud: HudSnapshot; clock: string; pause: () => void }) {
  const { hp, maxHp, path, oil, shieldLeft, hasteLeft, bannerActive } = hud
  const playing = hud.status === "playing"
  const ride = path === "sword" ? "御剑" : path === "poison" ? "驾雾" : "飞毯"
  return (
    <View className="battle-ink">
      <View className="hud">
        <View className="portrait compact">
          <Image className="portraits" src={DECK_ART[path]} webp mode="scaleToFill" />
        </View>
        <View className="vitals">
          <View className="hud-line">
            <Text className="realm-name text-sm">{PATH_INFO[path].name} · {hud.realm.full}</Text>
            {hp <= maxHp * .25 && <Text className="life-low text-xs">{hp}/{maxHp}</Text>}
          </View>
          <Meter fraction={hp / maxHp} />
          <Meter jade fraction={hud.xp / hud.xpNeed} />
        </View>
        <View className="hud-score">
          <Text className="timer text-base">{clock}</Text>
          <Text className="kills text-sm">斩妖 {hud.kills}</Text>
        </View>
        <View className={playing ? "pause-hit game-overlay-interactive" : "pause-hit"} hoverClass="is-pressed" onClick={playing ? pause : undefined}>
          <View className="pause-bars" />
        </View>
      </View>
      {oil ? <Objective oil={oil} /> : (
        <View className="wave-line"><Text className="wave-note text-sm">第 {hud.wave} 波  ·  灵石 {hud.spiritStones}</Text></View>
      )}
      {!!(oil?.ward || shieldLeft || hasteLeft || bannerActive) && (
        <View className="buff-line">
          {!!oil?.ward && <Text className="buff text-xs">鸣金护盾 {oil.ward}</Text>}
          {shieldLeft > 0 && <Text className="buff text-xs">护体 {shieldLeft}秒</Text>}
          {hasteLeft > 0 && <Text className="buff text-xs">{ride} {hasteLeft}秒</Text>}
          {!!bannerActive && <Text className="buff text-xs">鬼罗幡</Text>}
        </View>
      )}
      <FieldHint hud={hud} />
    </View>
  )
}
