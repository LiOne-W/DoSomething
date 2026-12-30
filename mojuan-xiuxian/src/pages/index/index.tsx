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
  GAME_STAGE_CLASS,
  toCanvasPoint,
  useCanvas2D,
  useFrameScheduler,
  useGameVisibility,
} from "@/lib/canvas-game"
import { PORTRAITS, PANEL, MANUALS, SCROLL, loadAtlas, manualTile, tile, type PaintSet } from "@/game/art"
import { getPointerPoint, pointerEnded } from "@/lib/pointer"
import { CustomNavSpace } from "@/components/custom-nav-space"
import {
  GAME_H,
  GAME_W,
  PATH_INFO,
  applyUpgrade,
  createGameState,
  drawGame,
  getHudSnapshot,
  setStickEnd,
  setStickMove,
  setStickStart,
  startGame,
  updateGame,
  type GameState,
  type HudSnapshot,
  type PathId,
  type UpgradeId,
  type UpgradeOption,
} from "@/game/engine"

const PATHS: PathId[] = ["sword", "poison", "corpse"]

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`
}

function Portrait({ path, compact }: { path: PathId; compact?: boolean }) {
  return (
    <View className={compact ? "portrait compact" : "portrait"}>
      <Image className="portraits" src={PORTRAITS} webp mode="scaleToFill"
        style={{ left: `${-tile[path] * 100}%` }} />
    </View>
  )
}

function ManualIcon({ option, compact }: { option: UpgradeOption; compact?: boolean }) {
  const [failed, setFailed] = useState(false)
  const cell = manualTile[option.id]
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
      prev.lastDrop === next.lastDrop
        ? prev
        : next,
    )
  }, [])

  useEffect(() => {
    if (!visible || !canvas.canvasReady || !canvas.canvasRef.current) return
    const atlas = loadAtlas(canvas.canvasRef.current, (art) => {
      artRef.current = art
      const ctx = canvas.ctxRef.current
      if (ctx) drawGame(ctx, gameRef.current, art)
    })
    atlasRef.current = atlas
    return () => {
      atlas.release()
      atlasRef.current = undefined
      artRef.current = undefined
    }
  }, [canvas.canvasReady, canvas.canvasVersion, canvas.canvasRef, canvas.ctxRef, visible])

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
      // 战斗已停止，只播放最后半秒的受击与倒地，再打开结算卷轴。
      if (state.status === "gameover" && state.player.fallLeft > 0) {
        state.player.fallLeft = Math.max(0, state.player.fallLeft - dt / 1000)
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

  const handleStart = useCallback(
    (path: PathId) => {
      if (gameRef.current.status !== "menu") return
      startGame(gameRef.current, path)
      syncHud(gameRef.current)
    },
    [syncHud],
  )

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
      applyUpgrade(gameRef.current, id)
      syncHud(gameRef.current)
    },
    [syncHud],
  )

  const [confirmLeave, setConfirmLeave] = useState(false)
  const handleMenu = useCallback(() => {
    pausedByHide.current = false
    setConfirmLeave(false)
    gameRef.current = createGameState()
    syncHud(gameRef.current)
  }, [syncHud])
  const playing = hud.status === "playing"
  const menu = hud.status === "menu"
  const paused = hud.status === "paused"
  const gameover = hud.status === "gameover"
  const path = PATH_INFO[hud.path]
  const hp = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))
  const progress = Math.min(100, (hud.xp / hud.xpNeed) * 100)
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
      <View className="nav-paper game-overlay-pass-through"><CustomNavSpace /></View>
      <View className={playing && !canvas.canvasInitFailed ? GAME_STAGE_CLASS + " game-overlay-pass-through" : GAME_STAGE_CLASS}>

        {!!menu && (
          <View className="opening">
            <View className="opening-art">
              <Image className="scroll-image" src={SCROLL} mode="aspectFill" />
              <View className="ink-tide" />
            </View>
            <View className="school-list">
              <Image className="paper-texture" src={PANEL} webp mode="scaleToFill" />
              <View className="chapter">
                <View className="hairline" />
                <Text className="chapter-label text-base">择一道统</Text>
                <View className="hairline" />
              </View>
              {PATHS.map((id) => {
                const info = PATH_INFO[id]
                return (
                  <View key={id} className="school" hoverClass="is-pressed"
                    onClick={() => handleStart(id)}>
                    <Portrait path={id} />
                    <View className="school-copy">
                      <View className="school-heading">
                        <Text className="school-name text-xl" style={{ color: info.color }}>{info.name}</Text>
                        <Text className="combat-type text-xs">{info.tag}</Text>
                      </View>
                      <Text className="school-desc text-sm">{info.desc}</Text>
                    </View>
                    <View className="chevron" />
                  </View>
                )
              })}
              <Text className="instruction text-xs">点选入道  ·  摇杆飞行  ·  自动攻敌</Text>
            </View>
          </View>
        )}

        {!menu && (
          <View className="battle-ui game-overlay-pass-through">
            <View className="hud">
              <Portrait path={hud.path} compact />
              <View className="vitals">
                <View className="hud-line">
                  <Text className="realm-name text-xs">{path.name} · {hud.realm.full}</Text>
                  <Text className="life-number text-sm">{hud.hp}/{hud.maxHp}</Text>
                </View>
                <View className="meter"><View className="life" style={{ width: `${hp}%` }} /></View>
                <View className="cultivation-line">
                  <View className="meter cultivation"><View className="experience" style={{ width: `${progress}%` }} /></View>
                  <Text className="cultivation-number text-xs">修为 {hud.xp}/{hud.xpNeed}</Text>
                </View>
              </View>
              <View className="hud-score">
                <Text className="timer text-base">{clock}</Text>
                <Text className="kills text-sm">斩妖 {hud.kills}</Text>
              </View>
              <View className={playing ? "pause-hit game-overlay-interactive" : "pause-hit"} hoverClass="is-pressed" onClick={playing ? handleTogglePause : undefined}>
                <View className="pause-glyph"><View className="pause-bar" /><View className="pause-bar" /></View>
              </View>
            </View>
            <View className="wave-line">
              <Text className="wave-note text-sm">第 {hud.wave} 波  ·  灵石 {hud.spiritStones}</Text>
              {hud.shieldLeft > 0 && <Text className="buff text-xs">护体 {hud.shieldLeft}秒</Text>}
              {hud.hasteLeft > 0 && <Text className="buff text-xs">{hud.path === "sword" ? "御剑" : hud.path === "poison" ? "驾雾" : "飞毯"} {hud.hasteLeft}秒</Text>}
              {!!hud.bannerActive && <Text className="buff text-xs">鬼罗幡</Text>}
              {!!playing && hud.seconds < 4 && !hud.hasMoved && hud.shieldLeft <= 0 && !hud.bannerActive && hud.hasteLeft <= 0 && (
                <Text className="touch-tip text-sm">推杆飞行，松手悬停</Text>
              )}
            </View>
          </View>
        )}

        {hud.status === "levelup" && (
          <View className="veil">
            <View className="paper-panel">
              <Image className="panel-texture level-texture" src={PANEL} webp mode="scaleToFill" />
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

        {!!(paused || gameover) && (
          <View className="veil">
            <View className="paper-panel">
              <Image className="panel-texture" src={PANEL} webp mode="scaleToFill" />
              <View className="chapter"><View className="hairline" /><Text className="chapter-label text-base">{path.name} · {hud.realm.full}</Text><View className="hairline" /></View>
              <Text className="panel-title text-2xl">{gameover ? "此卷修行已尽" : confirmLeave ? "结束本局？" : "静心调息"}</Text>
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
              <View className="primary text-base" hoverClass="is-pressed" onClick={gameover ? handleReplay : () => {
                setConfirmLeave(false)
                handleTogglePause()
              }}>
                <Text>{gameover ? "再入仙途" : "继续修行"}</Text>
              </View>
              <View className="secondary text-sm" hoverClass="is-pressed" onClick={paused && !confirmLeave ? () => setConfirmLeave(true) : handleMenu}>
                <Text>{confirmLeave ? "结束本局并重选" : "重选道统"}</Text>
              </View>
            </View>
          </View>
        )}
        {!!canvas.canvasInitFailed && (
          <View className="veil">
            <View className="paper-panel">
              <Image className="panel-texture" src={PANEL} webp mode="scaleToFill" />
              <Text className="panel-title text-2xl">画卷未能展开</Text>
              <View className="primary text-base" onClick={() => canvas.initCanvas()}><Text>重新打开</Text></View>
            </View>
          </View>
        )}
      </View>
    </View>
  )
}
