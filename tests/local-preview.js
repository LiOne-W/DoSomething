// Browser bindings for the Taro calls used by the game page. The page itself,
// its React hooks, pointer math, canvas loop and game logic run unmodified.
const h = React.createElement
const screen = document.getElementById('game')

function usePageEvent(type, fn) {
  const latest = React.useRef(fn)
  latest.current = fn
  React.useEffect(() => {
    const notify = () => latest.current()
    window.addEventListener(type, notify)
    return () => window.removeEventListener(type, notify)
  }, [type])
}

let hidden = false
function setHidden(next) {
  if (hidden === next) return
  hidden = next
  window.dispatchEvent(new Event(next ? 'game-hide' : 'game-show'))
}
window.addEventListener('blur', () => setHidden(true))
window.addEventListener('focus', () => setHidden(document.hidden))
window.addEventListener('pagehide', () => setHidden(true))
window.addEventListener('pageshow', () => setHidden(document.hidden))
document.addEventListener('visibilitychange', () => setHidden(document.hidden))

function createSelectorQuery() {
  const results = []
  return {
    select(selector) {
      const element = screen.querySelector(selector)
      return {
        fields() {
          const rect = element?.getBoundingClientRect()
          results.push({ node: element, width: rect?.width, height: rect?.height })
        },
        boundingClientRect() { results.push(element?.getBoundingClientRect()) },
      }
    },
    exec(fn) { fn(results) },
  }
}

const taro = {
  createSelectorQuery,
  getSystemInfoSync: () => ({ statusBarHeight: 0, windowWidth: screen.clientWidth, windowHeight: screen.clientHeight }),
  getStorageSync(key) {
    const saved = localStorage.getItem(key)
    return saved === null ? '' : JSON.parse(saved)
  },
  setStorageSync(key, data) { localStorage.setItem(key, JSON.stringify(data)) },
  removeStorageSync(key) { localStorage.removeItem(key) },
  useDidShow: fn => usePageEvent('game-show', fn),
  useDidHide: fn => usePageEvent('game-hide', fn),
  useReady(fn) {
    React.useEffect(() => { fn() }, [])
    // The canvas hook caches its client rectangle. Refresh it after resizing.
    usePageEvent('resize', fn)
  },
}
taro.default = taro

// Pointer capture keeps a drag active across the edges of the portrait play area.
// Supply clientX/Y only. Taro canvas x/y would instead mean relative coordinates.
function TouchSurface({ tag, props, handlers }) {
  const pointers = React.useRef(new Map()).current
  usePageEvent('game-hide', () => {
    if (pointers.size) handlers.onTouchCancel?.({ touches: [], changedTouches: [...pointers.values()] })
    pointers.clear()
  })
  const emit = phase => event => {
    const { currentTarget, pointerId: identifier, clientX, clientY } = event
    if (phase === 'Start') {
      if (event.button !== 0) return
      currentTarget.setPointerCapture(identifier)
    } else if (!pointers.has(identifier)) return
    const touch = { identifier, clientX, clientY }
    if (phase === 'End' || phase === 'Cancel') pointers.delete(identifier)
    else pointers.set(identifier, touch)
    handlers['onTouch' + phase]?.({
      touches: [...pointers.values()], changedTouches: [touch],
      preventDefault: () => event.preventDefault(),
      stopPropagation: () => event.stopPropagation(),
    })
  }
  return h(tag, {
    ...props, onPointerDown: emit('Start'), onPointerMove: emit('Move'),
    onPointerUp: emit('End'), onPointerCancel: emit('Cancel'), onLostPointerCapture: emit('Cancel'),
  })
}

function view(tag) {
  return ({ hoverClass, onTouchStart, onTouchMove, onTouchEnd, onTouchCancel, ...props }) => {
    if (hoverClass) props['data-hover'] = hoverClass
    if (props.onClick) {
      props.role = 'button'
      props.tabIndex = 0
      props.onKeyDown = e => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && e.currentTarget === e.target) {
          e.preventDefault()
          e.currentTarget.click()
        }
      }
    }
    if (!onTouchStart) return h(tag, props)
    return h(TouchSurface, { tag, props, handlers: { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel } })
  }
}

const components = {
  View: view('div'),
  Text: view('span'),
  Canvas: view('canvas'),
  Image({ mode, webp, style, ...props }) {
    const objectFit = mode === 'aspectFill' ? 'cover' : mode === 'aspectFit' ? 'contain' : 'fill'
    return h('img', { alt: '', draggable: false, ...props, style: { objectFit, ...style } })
  },
  ScrollView({ scrollY, scrollX, showScrollbar, style, ...props }) {
    return h('div', { ...props, style: {
      overflowY: scrollY ? 'auto' : 'hidden', overflowX: scrollX ? 'auto' : 'hidden',
      overscrollBehavior: 'contain', ...style,
    } })
  },
}
