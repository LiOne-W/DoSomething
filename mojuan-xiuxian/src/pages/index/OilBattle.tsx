import { Text, View } from "@tarojs/components"
import { useState, type ReactNode } from "react"
import { PATH_INFO, type HudSnapshot, type UpgradeId, type UpgradeOption } from "@/game/engine"
import { guides, Lines, OilAction, OilEnding, OilPaper, OldAccount, weighing, type OilHud } from "./OilBook"
import { BeastLink } from "./BeastBook"

export function sameOil(a: OilHud | null, b: OilHud | null) {
  if (!a || !b) return a === b
  return a.stage === b.stage && a.task === b.task && a.hint === b.hint &&
    a.special === b.special && a.baskets === b.baskets && a.bossHp === b.bossHp &&
    a.bossMax === b.bossMax && a.guardLeft === b.guardLeft && a.ending === b.ending &&
    a.death === b.death && a.checkpoint === b.checkpoint && a.danger === b.danger &&
    a.hitStop === b.hitStop && a.ward === b.ward && a.journal.length === b.journal.length
}

function known(hud: HudSnapshot) {
  return [hud.oil?.special, ...hud.learned.map(({ option }) => option.title)].join(" · ")
}

export function OilUpgrade({ hud, choose, icon }: {
  hud: HudSnapshot; choose: (id: UpgradeId) => void; icon: (option: UpgradeOption) => ReactNode
}) {
  const [details, setDetails] = useState(false)
  const step = hud.level - 2
  return (
    <OilPaper chapter={`境界突破 · ${hud.realm.full}`} title={["择一门术法", "绝技或身法", "择一部心法"][step]} actions={
      <OilAction label={details ? "收起详情" : "展开详情"} onClick={() => setDetails(!details)} />
    }>
      <Text className="oil-insight text-sm">{hud.oil?.hint}</Text>
      <Text className="oil-known text-sm">已习 {known(hud)}</Text>
      {hud.upgrades.map(option => (
        <View key={option.id} className="upgrade oil-card" hoverClass="is-pressed" onClick={() => choose(option.id)}>
          {icon(option)}
          <View className="upgrade-copy">
            <View className="school-heading">
              <Text className="upgrade-title text-lg">{option.title}</Text><Text className="rank text-xs">将得</Text>
            </View>
            <Text className="school-desc text-sm">{option.desc}</Text>
            {!!details && !!option.detail && <Text className="oil-detail text-sm">{option.detail}</Text>}
          </View>
          <View className="chevron" />
        </View>
      ))}
    </OilPaper>
  )
}

export type OilCommand = "resume" | "restart" | "retry" | "menu" | "hitStop" | "save" | "pass"
type Page = "account" | "journal" | "restart" | "menu" | null

export function OilDialog({ hud, oil, act, temporary }: {
  hud: HudSnapshot; oil: OilHud; act: (cmd: OilCommand) => void; temporary: boolean
}) {
  const [page, setPage] = useState<Page>(null)
  const place = oil.stage === "boss" ? "流波山影" : "小次山"
  const read = <OilAction label="翻看旧账" onClick={() => setPage("account")} />
  const notes = <OilAction label="小次山见闻" onClick={() => setPage("journal")} />
  const menu = <OilAction label="重选道统" onClick={() => act("menu")} />
  const restart = <OilAction label="重开整卷" onClick={() => act("restart")} />
  const back = <OilAction primary label="返回" onClick={() => setPage(null)} />
  if (page === "account") return <OldAccount back={() => setPage(null)} />
  if (page === "journal") return (
    <OilPaper chapter="七文灯油 · 此行" title="小次山见闻" actions={back}>
      <Lines lines={oil.journal.length ? oil.journal : ["井台上搁着两篓赤铜砂，许伯的油铺还没开门。"]} />
      {(oil.stage === "guard" || oil.stage === "ending") && (
        <View>
          <Text className="oil-section text-sm">战后 · 过秤</Text>
          <Lines lines={weighing} />
        </View>
      )}
    </OilPaper>
  )
  if (page === "restart" || page === "menu") return (
    <OilPaper chapter="首卷 · 七文灯油" title={page === "restart" ? "重开整卷？" : "回到选道页？"} actions={
      <View>{back}<OilAction label={page === "restart" ? "确认重开" : "结束本局并重选"} onClick={() => act(page)} /></View>
    }>
      <Text className="oil-next text-base">本局修为和重试进度将清零。</Text>
    </OilPaper>
  )
  if (hud.status === "choice") return (
    <OilPaper chapter="小次山 · 过秤" title="这一篓，往哪头放？" actions={
      <View>
        <View className="oil-fork">
          <View className="oil-decision" hoverClass="is-pressed" onClick={() => act("save")}>
            <Text className="oil-choice text-lg">放篓救人</Text>
            <Text className="text-sm">剩两篓，今月无牌</Text>
            <Text className="text-sm">在灯圈内守满 18 秒</Text>
          </View>
          <View className="oil-decision" hoverClass="is-pressed" onClick={() => act("pass")}>
            <Text className="oil-choice text-lg">交砂领牌</Text>
            <Text className="text-sm">交足三篓，立即离开</Text>
            <Text className="text-sm">许伯仍在井下</Text>
          </View>
        </View>
        <View className="oil-links">{read}{notes}<OilAction label="重开整卷" onClick={() => setPage("restart")} /></View>
      </View>
    }>
      <Lines lines={weighing} />
    </OilPaper>
  )
  if (hud.status === "ending" && oil.ending) return (
    <OilEnding ending={oil.ending} actions={
      <View>
        {!!temporary && <Text className="oil-next text-sm">本机暂时无法保存，见闻仅本次可读。</Text>}
        <OilAction primary label="重选道统" onClick={() => act("menu")} />
        <View className="oil-links">{notes}{restart}</View>
      </View>
    } />
  )
  if (hud.status === "gameover") {
    const retry = oil.checkpoint === "boss" ? "重试流波夔" : oil.checkpoint === "guard" ? "重守绞盘" : "再下矿台"
    return (
      <OilPaper chapter={`${place} · 失手`} title={oil.task} actions={
        <View>
          <OilAction primary label={retry} onClick={() => act("retry")} />
          <View className="oil-links">{!!oil.checkpoint && restart}{menu}</View>
        </View>
      }>
        <Lines lines={[oil.death]} />
        <Text className="oil-known text-sm">已习 {known(hud)}</Text>
      </OilPaper>
    )
  }
  return (
    <OilPaper chapter={`七文灯油 · ${place}`} title="静心调息" actions={
      <View>
        <OilAction primary label="继续修行" onClick={() => act("resume")} />
        <View className="oil-links">
          <OilAction label="重开整卷" onClick={() => setPage("restart")} />
          <BeastLink />
          <OilAction label="重选道统" onClick={() => setPage("menu")} />
        </View>
      </View>
    }>
      <Text className="pause-stats text-sm">气血 {hud.hp}/{hud.maxHp} · {hud.level === 4 ? "回血" : "修为"} {hud.xp}/{hud.xpNeed} · {hud.realm.full}</Text>
      <Text className="oil-slip text-base">{oil.task} 赤铜砂 {oil.baskets}/3</Text>
      <View className="oil-guide">
        <Text className="oil-skill text-base">{PATH_INFO[hud.path].name} · {oil.special}</Text>
        <Text className="text-sm">{guides[hud.path]}</Text>
        {hud.learned.map(({ option }) => (
          <Text key={option.id} className="oil-detail text-sm">{option.title} {option.detail || option.desc}</Text>
        ))}
      </View>
      <View className="oil-links">
        {read}{notes}
        <OilAction label={oil.hitStop ? "撞击短顿 · 开" : "撞击短顿 · 关"} onClick={() => act("hitStop")} />
      </View>
    </OilPaper>
  )
}
