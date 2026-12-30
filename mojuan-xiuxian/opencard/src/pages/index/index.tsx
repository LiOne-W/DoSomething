import { useCallback, useRef, useState } from "react";
import { View, Text, Image, Button } from "@tarojs/components";
import { useCardTaro, useReady } from "@tarojs/taro";
import { navigateToMiniProgram } from "@open-dy/vibecoding-sdk-opencard/interest-card/runtime/opencard";
import "./index.css";

const HERO_IMAGE_URL =
  "https://lf-aihub.douyinpic.com/obj/developer/card_7724357471644732169_ext/imagex-q75/6f4fca1c5f61.jpg";

type RectQuery = {
  select(selector: string): { boundingClientRect(): unknown };
  exec(callback: (res: unknown[]) => void): void;
};

export default function IndexPage() {
  const taroRef = useRef<openCardTaro>();
  const [navState, setNavState] = useState<"idle" | "going" | "failed">("idle");
  const [slot, setSlot] = useState({ width: 343, height: 420 });
  const [imageFailed, setImageFailed] = useState(false);
  const compact = slot.height < 360;

  const measureSlot = useCallback(() => {
    const taro = taroRef.current;
    if (!taro) return;
    try {
      const query = taro.createSelectorQuery() as unknown as RectQuery;
      query.select(".widget-root").boundingClientRect();
      query.exec((res) => {
        const rect = res?.[0] as { width?: number; height?: number } | undefined;
        const height = rect?.height;
        if (typeof height === "number" && height > 0) {
          setSlot({ height, width: rect?.width || 343 });
        }
      });
    } catch {
      // 尺寸不可得时保留默认舒展布局
    }
  }, []);

  useCardTaro((taro) => {
    taroRef.current = taro;
  });

  useReady(() => {
    measureSlot();
  });

  const handleStart = useCallback(async () => {
    if (navState === "going") return;
    const taro = taroRef.current;
    if (!taro) {
      setNavState("failed");
      return;
    }
    setNavState("going");
    try {
      await navigateToMiniProgram(taro, { path: "pages/index/index" });
      setNavState("idle");
    } catch {
      setNavState("failed");
    }
  }, [navState]);

  const buttonText =
    navState === "going" ? "启卷中…" : navState === "failed" ? "重新进入" : "择道入卷";

  return (
    <View className="widget-root">
      <View
        className="widget-body poster-body"
        __lynx_timing_flag="__lynx_timing_actual_fmp"
      >
        {imageFailed ? (
          <View className="poster-blank"><Text className="poster-title">墨卷修仙录</Text></View>
        ) : (
          <Image className="poster-hero" src={HERO_IMAGE_URL} mode="aspectFill"
            style={{ height: `${Math.min(slot.height, slot.width)}px` }}
            onError={() => setImageFailed(true)} />
        )}
        <View className={compact ? "poster-overlay poster-compact" : "poster-overlay"}>
          {!compact && (
            <View className="poster-caption">
              <View className="poster-rule" />
              <Text className="poster-tip">剑修  ·  毒修  ·  尸修</Text>
              <View className="poster-rule" />
            </View>
          )}
          <Button className={navState === "going" ? "poster-cta poster-busy" : "poster-cta"} hideBorder onClick={handleStart}>
            <View className="poster-key" />
            <Text className="poster-cta-text">{buttonText}</Text>
            <View className="poster-key" />
          </Button>
        </View>
      </View>
    </View>
  );
}
