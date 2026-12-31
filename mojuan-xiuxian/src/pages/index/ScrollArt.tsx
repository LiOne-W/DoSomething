import { Image, View } from "@tarojs/components"
import { useState } from "react"

const LEAF = "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/10003529d988.webp"

// 短笺和长卷保留同样的留白。装饰图加载时用素纸托住正文。
export function ScrollArt() {
  const [failed, setFailed] = useState(false)
  return (
    <View className="scroll-art">
      <View className="scroll-page" />
      {!failed && <Image className="panel-texture" src={LEAF} webp mode="scaleToFill" onError={() => setFailed(true)} />}
    </View>
  )
}

// 边角内收，章印只标在可执行的主操作旁。
export function PaperSeal() {
  return (
    <View className="paper-stamp">
      <View className="seal-curl" />
      <View className="seal-curl" />
    </View>
  )
}
