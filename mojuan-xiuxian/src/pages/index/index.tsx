/**
 * 墨卷修仙录 · 兴趣卡落地页主玩法
 * 按下处生成定点摇杆，控制修士八向飞行，剑修、毒修、尸修三道自动攻伐。
 * 拾取灵石与丹药积累修为，境界突破时三选一领悟功法。
 */
import { Canvas, View, Text, Image } from "@tarojs/components"
import { useCallback, useEffect, useRef, useState } from "react"
import { useDidHide, useDidShow } from "@tarojs/taro"
import {
  GAME_CANVAS_FILL_CLASS,
  GAME_ONE_SCREEN_CLASS,
  toCanvasPoint,
  useCanvas2D,
  useFrameScheduler,
  useGameVisibility,
} from "@/lib/canvas-game"
import { DECK_SCROLL, MANUALS, loadAtlas, manualTile, type PaintSet } from "@/game/art"
import { updateHeroMotion } from "@/game/motion"
import { getPointerPoint, pointerEnded } from "@/lib/pointer"
import { CustomNavSpace } from "@/components/custom-nav-space"
import { measureCustomNavLayout } from "@/lib/custom-nav-layout"
import {
  GAME_H,
  GAME_W,
  PATH_INFO,
  applyUpgrade,
  chooseOil,
  createGameState,
  drawGame,
  getHudSnapshot,
  retryOil,
  setStickEnd,
  setStickMove,
  setStickStart,
  startGame,
  startOil,
  updateGame,
  type GameState,
  type HudSnapshot,
  type PathId,
  type UpgradeId,
  type UpgradeOption,
} from "@/game/engine"

import { playOilSound, primeOilSound } from "@/game/oil-sound"
import { OilDialog, OilUpgrade, sameOil, type OilCommand } from "./OilBattle"
import { OilMenu, useOilBook } from "./OilBook"
import { BeastLink, BeastShelf } from "./BeastBook"
import { BattleHud } from "./BattleHud"
import { PaperSeal, ScrollArt } from "./ScrollArt"
import type { Mode } from "./SchoolDeck"

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`
}

function ManualIcon({ option, compact }: { option: UpgradeOption; compact?: boolean }) {
  const [failed, setFailed] = useState(false)
  const cell = option.tile ?? manualTile[option.id as keyof typeof manualTile]
  return (
    <View className={compact ? "manual manual-small" : "manual"}>
      {failed ? (
        <View className="stamp text-xl" style={{ backgroundColor: option.path === "common" ? "#aa3b28" : PATH_INFO[option.path].color }}>
          <Text>{option.icon}</Text>
        </View>
      ) : (
        <Image className="manual-sheet" src={MANUALS} webp mode="scaleToFill"
          onError={() => setFailed(true)}
          style={{ left: `${-(cell % 4) * 100}%`, top: `${-Math.floor(cell / 4) * 100}%` }} />
      )}
    </View>
  )
}

export default function Index() {
  const [initialGame] = useState(createGameState)
  const gameRef = useRef<GameState>(initialGame)
  const artRef = useRef<PaintSet | undefined>(undefined)
  const atlasRef = useRef<ReturnType<typeof loadAtlas> | undefined>(undefined)
  const pausedByHide = useRef(false)
  const [hud, setHud] = useState<HudSnapshot>(() => getHudSnapshot(gameRef.current))
  const { book, remember, temporary } = useOilBook(hud)

  const visible = useGameVisibility(true)
  const canvas = useCanvas2D({
    canvasId: "ink-xiuxian-canvas",
    logicalWidth: GAME_W,
    logicalHeight: GAME_H,
    visible,
  })
  const scheduler = useFrameScheduler(visible, canvas.canvasRef)
  const { scheduleNextFrame, cancelScheduledFrame } = scheduler

  const syncHud = useCallback((state: GameState) => {
    const next = getHudSnapshot(state)
    setHud((prev) =>
      prev.status === next.status &&
      prev.path === next.path &&
      prev.hasMoved === next.hasMoved &&
      prev.spiritStones === next.spiritStones &&
      prev.maxHp === next.maxHp &&
      prev.hp === next.hp &&
      prev.level === next.level &&
      prev.xp === next.xp &&
      prev.kills === next.kills &&
      prev.seconds === next.seconds &&
      prev.shieldLeft === next.shieldLeft &&
      prev.hasteLeft === next.hasteLeft &&
      prev.bannerActive === next.bannerActive &&
      prev.lastDrop === next.lastDrop &&
      sameOil(prev.oil, next.oil)
        ? prev
        : next,
    )
  }, [])

  useEffect(() => {
    if (!visible || !canvas.canvasReady || !canvas.canvasRef.current) return
    // 卷首题字随导航避让。对应 app.css 的状态行与任务题签。
    const { width, height } = canvas.canvasRectRef.current
    const unit = GAME_H / height, rem = width * unit / 25
    const fieldTop = measureCustomNavLayout().paddingTop * unit + 3.5 * rem
    const atlas = loadAtlas(canvas.canvasRef.current, (art) => {
      art.fieldTop = fieldTop
      art.missionHeight = 1.65 * rem
      artRef.current = art
      const ctx = canvas.ctxRef.current
      // 连续解码的几张图集共用下一次动画帧，暂停时才单独补画。
      if (ctx && gameRef.current.status !== "playing") drawGame(ctx, gameRef.current, art)
    })
    atlasRef.current = atlas
    return () => {
      atlas.release()
      atlasRef.current = undefined
      artRef.current = undefined
    }
  }, [canvas.canvasReady, canvas.canvasVersion, canvas.canvasRef, canvas.canvasRectRef, canvas.ctxRef, visible])

  const activePath = hud.status === "menu" ? undefined : hud.path
  useEffect(() => {
    if (visible && canvas.canvasReady) atlasRef.current?.select(activePath)
  }, [activePath, canvas.canvasVersion, canvas.canvasReady, visible])

  useEffect(() => {
    if (!canvas.canvasReady || !visible) return
    const ctx = canvas.ctxRef.current
    if (!ctx) return
    let active = true
    let previous: number | null = null
    let lastHudSync = 0

    const render = () => {
      const current = canvas.ctxRef.current
      if (current) drawGame(current, gameRef.current, artRef.current)
    }

    const frame = (time: number) => {
      if (!active || !visible || !canvas.ctxRef.current) return
      const dt = previous === null ? 16 : Math.max(0, Math.min(time - previous, 50))
      previous = time
      const state = gameRef.current
      updateGame(state, dt)
      if (state.oil) playOilSound(state)
      // 战斗已停止，只播放最后半秒的受击与倒地，再打开结算卷轴。
      if (state.status === "gameover" && state.player.fallLeft > 0) {
        state.player.fallLeft = Math.max(0, state.player.fallLeft - dt / 1000)
        updateHeroMotion(state, dt / 1000)
        render()
        scheduleNextFrame(frame)
        return
      }
      render()
      if (time - lastHudSync > 90 || state.status !== "playing") {
        lastHudSync = time
        syncHud(state)
      }
      if (state.status === "playing") {
        scheduleNextFrame(frame)
      }
    }

    render()
    if (gameRef.current.status === "playing" || gameRef.current.player.fallLeft > 0) {
      scheduleNextFrame(frame)
    }
    return () => {
      active = false
      cancelScheduledFrame()
    }
  }, [
    canvas.canvasReady,
    canvas.canvasVersion,
    canvas.ctxRef,
    visible,
    hud.status,
    syncHud,
    scheduleNextFrame,
    cancelScheduledFrame,
  ])

  useDidHide(() => {
    const state = gameRef.current
    setStickEnd(state)
    if (state.status === "playing") {
      state.status = "paused"
      pausedByHide.current = true
      syncHud(state)
    }
  })

  useDidShow(() => {
    if (pausedByHide.current && gameRef.current.status === "paused") {
      gameRef.current.status = "playing"
      pausedByHide.current = false
      syncHud(gameRef.current)
    }
  })

  const toGamePoint = useCallback(
    (e: any) => {
      const rect = canvas.canvasRectRef.current
      const point = getPointerPoint(e, gameRef.current.stick.touchId, rect)
      if (!point) return null
      return { ...toCanvasPoint(point, rect, GAME_W, GAME_H), touchId: point.touchId }
    },
    [canvas.canvasRectRef],
  )

  const handleTouchStart = useCallback(
    (e: any) => {
      if (gameRef.current.stick.active) return
      const point = toGamePoint(e)
      if (!point) return
      const { width, height } = canvas.canvasRectRef.current
      const scaleY = (height * GAME_W) / (width * GAME_H)
      setStickStart(gameRef.current, point.x, point.y, point.touchId, scaleY)
    },
    [toGamePoint, canvas.canvasRectRef],
  )

  const handleTouchMove = useCallback(
    (e: any) => {
      if (!gameRef.current.stick.active) return
      const point = toGamePoint(e)
      if (point) setStickMove(gameRef.current, point.x, point.y)
    },
    [toGamePoint],
  )

  const handleTouchEnd = useCallback((e: any) => {
    const state = gameRef.current
    if (pointerEnded(e, state.stick.touchId)) setStickEnd(state)
  }, [])

  function beginOil(state: GameState, path: PathId) {
    primeOilSound()
    startOil(state, path)
    if (state.oil) state.oil.hitStop = book.hitStop
  }

  function handleStart(path: PathId, mode: Mode) {
    const state = gameRef.current
    if (state.status !== "menu") return
    setStickEnd(state)
    if (mode === "oil") beginOil(state, path)
    else startGame(state, path)
    remember({ mode, entered: book.entered || mode === "oil" })
    syncHud(state)
  }

  const handleReplay = useCallback(() => {
    if (gameRef.current.status !== "gameover") return
    startGame(gameRef.current, gameRef.current.path)
    syncHud(gameRef.current)
  }, [syncHud])

  const handleTogglePause = useCallback(() => {
    const state = gameRef.current
    if (state.status === "playing") {
      setStickEnd(state)
      state.status = "paused"
    } else if (state.status === "paused") {
      pausedByHide.current = false
      state.status = "playing"
    }
    syncHud(state)
  }, [syncHud])

  const handleUpgrade = useCallback(
    (id: UpgradeId) => {
      if (gameRef.current.status !== "levelup") return
      setStickEnd(gameRef.current)
      applyUpgrade(gameRef.current, id)
      syncHud(gameRef.current)
    },
    [syncHud],
  )

  const [confirmLeave, setConfirmLeave] = useState(false)
  const handleMenu = useCallback(() => {
    pausedByHide.current = false
    setConfirmLeave(false)
    Object.assign(gameRef.current, createGameState())
    syncHud(gameRef.current)
  }, [syncHud])

  function handleOil(command: OilCommand) {
    const state = gameRef.current
    if (!state.oil || state.status !== hud.status || state.status === "playing") return
    setStickEnd(state)
    if (command === "menu") return handleMenu()
    if (command === "restart") beginOil(state, state.path)
    if (command === "retry" && state.status === "gameover") {
      primeOilSound()
      retryOil(state)
      state.oil.hitStop = book.hitStop
    }
    if (command === "resume" && state.status === "paused") return handleTogglePause()
    if (command === "hitStop" && state.status === "paused") {
      state.oil.hitStop = !state.oil.hitStop
      remember({ hitStop: state.oil.hitStop })
    }
    if ((command === "save" || command === "pass") && state.status === "choice") chooseOil(state, command)
    syncHud(state)
  }

  const playing = hud.status === "playing"
  const menu = hud.status === "menu"
  const paused = hud.status === "paused"
  const gameover = hud.status === "gameover"
  const path = PATH_INFO[hud.path]
  const clock = formatTime(hud.seconds)

  return (
    <View className={GAME_ONE_SCREEN_CLASS}>
      <Canvas
        id="ink-xiuxian-canvas"
        type="2d"
        className={GAME_CANVAS_FILL_CLASS}
        style={{ pointerEvents: playing ? "auto" : "none" }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      />
      {!!menu && <Image className="deck-landscape" src={DECK_SCROLL} webp mode="aspectFill" />}
      <View className={playing && !canvas.canvasInitFailed ? "game-flow game-overlay-pass-through" : "game-flow"}>
        <View className="nav-void game-overlay-pass-through"><CustomNavSpace /></View>
        <BeastShelf gameRef={gameRef}>
        {!!menu && <OilMenu start={handleStart} book={book} temporary={temporary} />}
        {!menu && (
          <View className="battle-ui game-overlay-pass-through">
            <BattleHud hud={hud} clock={clock} pause={handleTogglePause} />
            {!!hud.oil && !playing && (hud.status === "levelup" ? (
              <OilUpgrade hud={hud} choose={handleUpgrade} icon={option => <ManualIcon option={option} />} />
            ) : (
              <OilDialog key={hud.status} hud={hud} oil={hud.oil} act={handleOil} temporary={temporary} />
            ))}
          </View>
        )}

        {!hud.oil && hud.status === "levelup" && (
          <View className="veil">
            <View className="paper-panel">
              <ScrollArt />
              <View className="chapter"><View className="hairline" /><Text className="chapter-label text-base">境界突破</Text><View className="hairline" /></View>
              <Text className="panel-title text-2xl">{hud.realm.full}</Text>
              <Text className="panel-note text-sm">择一门功法，继续修行</Text>
              {hud.upgrades.map((option) => {
                const learned = gameRef.current.levels[option.id]
                return (
                  <View key={option.id} className="upgrade" hoverClass="is-pressed" onClick={() => handleUpgrade(option.id)}>
                    <ManualIcon option={option} />
                    <View className="upgrade-copy">
                      <View className="school-heading">
                        <Text className="upgrade-title text-lg">{option.title}</Text>
                        <Text className="rank text-xs">{learned ? `${learned} → ${learned + 1} 重` : "初悟"}</Text>
                      </View>
                      <Text className="school-desc text-sm">{option.desc}</Text>
                    </View>
                    <View className="chevron" />
                  </View>
                )
              })}
            </View>
          </View>
        )}

        {!hud.oil && !!(paused || gameover) && (
          <View className="veil">
            <View className="paper-panel">
              <ScrollArt />
              <View className="chapter"><View className="hairline" /><Text className="chapter-label text-base">{path.name} · {hud.realm.full}</Text><View className="hairline" /></View>
              <Text className="panel-title text-2xl">{gameover ? "此卷修行已尽" : confirmLeave ? "结束本局？" : "静心调息"}</Text>
              <Text className="pause-stats text-sm">气血 {hud.hp}/{hud.maxHp} · 修为 {hud.xp}/{hud.xpNeed}</Text>
              <View className="tally">
                <View className="tally-item text-sm"><Text className="tally-value text-xl">{hud.kills}</Text><Text>斩妖</Text></View>
                <View className="tally-item text-sm"><Text className="tally-value text-xl">{clock}</Text><Text>历时</Text></View>
                <View className="tally-item text-sm"><Text className="tally-value text-xl">{hud.spiritStones}</Text><Text>灵石</Text></View>
              </View>
              {paused && confirmLeave ? (
                <Text className="panel-note text-sm">重选道统后，本局修为将清零</Text>
              ) : hud.learned.length ? (
                <View className="learned-list">
                  {hud.learned.slice(0, 3).map(({ option, level }) => (
                    <View key={option.id} className="learned-skill">
                      <ManualIcon compact option={option} />
                      <Text className="learned-title text-sm">{option.title}</Text>
                      <Text className="learned-level text-xs">{level} 重</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text className="panel-note text-sm">靠近灵石即可吸收，修为满后领悟功法</Text>
              )}
              <View className="primary text-lg" hoverClass="is-pressed" onClick={gameover ? handleReplay : () => {
                setConfirmLeave(false)
                handleTogglePause()
              }}>
                <PaperSeal />
                <Text>{gameover ? "再入仙途" : "继续修行"}</Text>
              </View>
              <View className="secondary text-sm" hoverClass="is-pressed" onClick={paused && !confirmLeave ? () => setConfirmLeave(true) : handleMenu}>
                <Text>{confirmLeave ? "结束本局并重选" : "重选道统"}</Text>
              </View>
              {!!paused && !confirmLeave && <BeastLink />}
            </View>
          </View>
        )}
        </BeastShelf>
        {!!canvas.canvasInitFailed && (
          <View className="veil">
            <View className="paper-panel">
              <ScrollArt />
              <Text className="panel-title text-2xl">画卷未能展开</Text>
              <View className="primary text-lg" onClick={() => canvas.initCanvas()}><PaperSeal /><Text>重新打开</Text></View>
            </View>
          </View>
        )}
      </View>
    </View>
  )
}
