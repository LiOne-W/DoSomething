export type PointerPoint = {
  clientX: number
  clientY: number
}

type TouchPoint = {
  identifier?: number
  x?: number
  y?: number
  clientX?: number
  clientY?: number
  pageX?: number
  pageY?: number
}

type PointerEvent = TouchPoint & {
  touches?: ArrayLike<TouchPoint>
  changedTouches?: ArrayLike<TouchPoint>
}

function findTouch(list: ArrayLike<TouchPoint> | undefined, id: number) {
  if (!list) return
  for (let i = 0; i < list.length; i++) {
    if (list[i].identifier === id) return list[i]
  }
}

export function getPointerPoint(
  e: PointerEvent,
  id: number | null = null,
  rect?: { left: number; top: number },
): (PointerPoint & { touchId: number | null }) | null {
  // 没有触点编号时只接收单指输入，避免第二根手指改变方向。
  if (!e || (id === null && (e.touches?.length ?? 0) > 1)) return null
  const touch = id === null
    ? e.changedTouches?.[0] ?? e.touches?.[0] ?? e
    : findTouch(e.changedTouches, id) ?? findTouch(e.touches, id)
  if (!touch) return null
  // Canvas 的 x/y 为相对画布的坐标，统一还原到视口后再按画布尺寸换算。
  const x = typeof touch.x === "number" ? touch.x + (rect?.left ?? 0) : touch.clientX ?? touch.pageX ?? e.clientX ?? e.pageX
  const y = typeof touch.y === "number" ? touch.y + (rect?.top ?? 0) : touch.clientY ?? touch.pageY ?? e.clientY ?? e.pageY
  if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) return null
  return { clientX: x, clientY: y, touchId: touch.identifier ?? null }
}

export function pointerEnded(e: PointerEvent, id: number | null) {
  if (id === null || !e) return true
  if (findTouch(e.changedTouches, id)) return true
  if (e.touches) return !findTouch(e.touches, id)
  return e.changedTouches?.[0]?.identifier == null
}

/**
 * 鼠标拖拽兼容层已移除；兴趣卡落地页仅使用触摸事件。
 * 保留空实现，避免历史引用直接炸编译。
 */
export function getMouseDragBindProps(_params: {
  enabled?: boolean
  onStart?: (e: any) => void
  onMove: (e: any) => void
  onEnd?: () => void
}) {
  return {}
}
