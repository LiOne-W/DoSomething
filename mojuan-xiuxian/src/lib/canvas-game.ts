import Taro, { useDidHide, useDidShow, useReady } from "@tarojs/taro"
import { useCallback, useEffect, useRef, useState } from "react"

import type { PointerPoint } from "@/lib/pointer"

export const GAME_ONE_SCREEN_CLASS = "game-one-screen"
export const GAME_STAGE_CLASS = "game-stage"
export const GAME_CANVAS_FILL_CLASS = "game-canvas-fill"
export const GAME_OVERLAY_PASSTHROUGH_CLASS = "game-overlay-pass-through"
export const GAME_OVERLAY_INTERACTIVE_CLASS = "game-overlay-interactive"

export type CanvasRect = {
  left: number
  top: number
  width: number
  height: number
}

export type Canvas2DOptions = {
  canvasId: string
  logicalWidth: number
  logicalHeight: number
  retryLimit?: number
  retryDelayMs?: number
  visible?: boolean
  ready?: boolean
}

export function toCanvasPoint(
  point: PointerPoint,
  rect: CanvasRect,
  logicalWidth: number,
  logicalHeight: number,
) {
  return {
    x: ((point.clientX - rect.left) / rect.width) * logicalWidth,
    y: ((point.clientY - rect.top) / rect.height) * logicalHeight,
  }
}

/**
 * Canvas 2D 初始化通用 Hook。
 *
 * 约定：
 * - 统一使用 Taro.createSelectorQuery，不要使用浏览器 DOM API。
 * - 同时缓存 canvas node、ctx 与 bounding rect，供触摸坐标换算使用。
 * - 支持页面隐藏时清空旧上下文，再次显示时按 canvasVersion 重建。
 * - 对应 `#canvasId` 的 Canvas 必须已经挂在树上；条件渲染时传 ready=false 并手动调用 initCanvas。
 */
export function useCanvas2D(options: Canvas2DOptions) {
  const {
    canvasId,
    logicalWidth,
    logicalHeight,
    retryLimit = 8,
    retryDelayMs = 150,
    visible = true,
    ready = true,
  } = options
  const canvasRef = useRef<any>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const canvasRectRef = useRef<CanvasRect>({
    left: 0,
    top: 0,
    width: logicalWidth,
    height: logicalHeight,
  })
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeRef = useRef(true)
  const queryEpoch = useRef(0)
  const [canvasReady, setCanvasReady] = useState(false)
  const [canvasInitFailed, setCanvasInitFailed] = useState(false)
  const [canvasVersion, setCanvasVersion] = useState(0)

  const clearRetry = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
  }, [])

  const initCanvas = useCallback((attempt = 0) => {
    if (!activeRef.current) return
    clearRetry()
    const epoch = ++queryEpoch.current
    const query = Taro.createSelectorQuery()
    query.select(`#${canvasId}`).fields({ node: true, size: true })
    query.select(`#${canvasId}`).boundingClientRect()
    query.exec((res: any[]) => {
      if (!activeRef.current || epoch !== queryEpoch.current) return
      const canvasInfo = res?.[0]
      const rect = res?.[1]
      const canvas = canvasInfo?.node

      const retry = () => {
        if (attempt >= retryLimit) {
          setCanvasInitFailed(true)
          return
        }
        retryTimerRef.current = setTimeout(() => initCanvas(attempt + 1), retryDelayMs)
      }

      if (!canvas) {
        retry()
        return
      }

      const ctx = canvas.getContext("2d")
      if (!ctx) {
        retry()
        return
      }

      canvasRef.current = canvas
      ctxRef.current = ctx
      // 只提升画笔分辨率，输入、碰撞和速度仍按逻辑坐标计算。
      const ratio = 2
      canvas.width = Math.round(logicalWidth * ratio)
      canvas.height = Math.round(logicalHeight * ratio)
      ctx.scale(canvas.width / logicalWidth, canvas.height / logicalHeight)
      ctx.imageSmoothingEnabled = true
      if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high"
      canvasRectRef.current = {
        left: rect?.left || 0,
        top: rect?.top || 0,
        width: rect?.width || canvasInfo?.width || logicalWidth,
        height: rect?.height || canvasInfo?.height || logicalHeight,
      }
      setCanvasInitFailed(false)
      setCanvasReady(true)
      setCanvasVersion((version) => version + 1)
    })
  }, [canvasId, clearRetry, logicalHeight, logicalWidth, retryDelayMs, retryLimit])

  useReady(() => {
    if (visible && ready) initCanvas()
  })

  useEffect(() => {
    activeRef.current = visible
    if (!visible) {
      clearRetry()
      canvasRef.current = null
      ctxRef.current = null
      setCanvasReady(false)
      return
    }
    if (ready) initCanvas()
  }, [visible, ready, initCanvas, clearRetry])

  useEffect(() => () => {
    activeRef.current = false
    queryEpoch.current++
    clearRetry()
  }, [clearRetry])

  return {
    canvasRef,
    ctxRef,
    canvasRectRef,
    canvasReady,
    canvasInitFailed,
    canvasVersion,
    initCanvas,
  }
}

export function useFrameScheduler(visible = true, canvasRef?: { current: any }) {
  const cancelRef = useRef<(() => void) | null>(null)
  const visibleRef = useRef(visible)
  visibleRef.current = visible

  const cancelScheduledFrame = useCallback(() => {
    cancelRef.current?.()
    cancelRef.current = null
  }, [])

  const scheduleNextFrame = useCallback((callback: FrameRequestCallback) => {
    cancelScheduledFrame()
    if (!visibleRef.current) return
    const canvas = canvasRef?.current
    const tick = (now: number) => {
      cancelRef.current = null
      if (visibleRef.current) callback(Number.isFinite(now) ? now : Date.now())
    }
    if (typeof canvas?.requestAnimationFrame === "function" && typeof canvas?.cancelAnimationFrame === "function") {
      const id = canvas.requestAnimationFrame(tick)
      cancelRef.current = () => canvas.cancelAnimationFrame(id)
    } else if (typeof requestAnimationFrame === "function" && typeof cancelAnimationFrame === "function") {
      const id = requestAnimationFrame(tick)
      cancelRef.current = () => cancelAnimationFrame(id)
    } else {
      const id = setTimeout(() => tick(Date.now()), 16)
      cancelRef.current = () => clearTimeout(id)
    }
  }, [canvasRef, cancelScheduledFrame])

  useEffect(() => {
    if (!visible) cancelScheduledFrame()
    return cancelScheduledFrame
  }, [visible, cancelScheduledFrame])

  return { scheduleNextFrame, cancelScheduledFrame }
}

export function useGameVisibility(initialVisible = true) {
  const [visible, setVisible] = useState(initialVisible)
  useDidShow(() => setVisible(true))
  useDidHide(() => setVisible(false))
  return visible
}
