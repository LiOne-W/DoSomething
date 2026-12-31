import { useState } from "react"
import { View, Text, Image, Button } from "@tarojs/components"
import { useCardTaro } from "@tarojs/taro"
import {
  resolveNavigateMiniProgramEnvType,
  type NavigateMiniProgramEnvType,
} from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard"
import { useImmersiveSafeArea } from "../../hooks/useImmersiveSafeArea"
import "./index.css"

const HERO = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/ea25287b5c69.webp"
const APP_ID = "tt56a3201ec8ec186801"

export default function IndexPage() {
  const { width, height, top, bottom, left, rightFor, ready } = useImmersiveSafeArea()
  // 题字位于原画上方约 10%，让出抖音顶栏，再从底部裁掉多余的山石。
  const offset = Math.max(0, top + 10 - width * 0.16)
  const right = rightFor(height - bottom - 102, height - bottom)
  const [loaded, setLoaded] = useState(false)
  const [env, setEnv] = useState<NavigateMiniProgramEnvType>()
  useCardTaro((taro) => setEnv(resolveNavigateMiniProgramEnvType(taro)))

  return (
    <View className="widget-root widget-root-immersive">
      <View className="widget-body" __lynx_timing_flag="__lynx_timing_actual_fmp">
        {!loaded && <Text className="poster-title">墨卷修仙录</Text>}
        <Image className="poster-hero" mode="aspectFill" src={HERO} style={{ top: `${offset}px`, height: `${Math.max(height - offset, width * 16 / 9)}px` }} onLoad={() => setLoaded(true)} />
        <View className="poster-fog" style={{ height: `${offset + 50}px` }} />
        <View className="poster-shade" />
        <View className="poster-overlay" style={{
          paddingTop: `${top + 12}px`, paddingBottom: `${bottom + 14}px`,
          paddingLeft: `${Math.max(18, left)}px`, paddingRight: `${Math.max(18, right)}px`
        }}>
          <View className="poster-caption">
            <View className="poster-rule" />
            <Text className="poster-tip">剑修 · 毒修 · 尸修</Text>
            <View className="poster-rule" />
          </View>
          <Button className="poster-cta" hideBorder hoverClass="poster-busy"
            openType="navigateToMiniProgram" data-app-id={APP_ID} data-path="pages/index/index"
            data-env-version={env} disabled={!ready || !env}>
            <View className="poster-key" />
            <Text className="poster-cta-text">择道入卷</Text>
            <View className="poster-key" />
          </Button>
        </View>
      </View>
    </View>
  )
}
