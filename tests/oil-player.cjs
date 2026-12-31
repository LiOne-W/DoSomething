// Shared by Node and the offline browser harness. Play through public joystick actions only.
function controller(engine, OIL_BELLS) {
  const paths = ['sword', 'poison', 'corpse']
  const { setStickStart, setStickMove, setStickEnd } = engine
  const well = { x: 180, y: 360 }
  function steer(s, q) {
    const p = s.player, dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy)
    if (d < 2) { setStickEnd(s); return }
    if (!s.stick.active) setStickStart(s, 100, 440)
    setStickMove(s, 100 + dx / d * 40, 440 + dy / d * 40)
  }
  function plan(s) {
    const o = s.oil, b = o.boss, p = s.player, e = s.enemies.find(e => e.id === o.elite)
    if (o.stage === 'guard') return { x: 180 + 40 * Math.sin(s.time * 2), y: 360 + 40 * Math.cos(s.time * 2) }
    if (!e || b.demo) return { x: 180 + 80 * Math.cos(s.time), y: 360 + 80 * Math.sin(s.time) }
    if (b.phase === 'listen' && !b.rang) return OIL_BELLS[b.bell]
    if (['listen', 'lock', 'rush', 'broken', 'sweep', 'rest'].includes(b.phase)) {
      const bell = b.rang ? OIL_BELLS[b.bell] : b.end
      const ux = Math.cos(b.angle), uy = Math.sin(b.angle)
      const side = ((180 - bell.x) * uy - (360 - bell.y) * ux >= 0 ? 1 : -1)
      const len = (b.phase === 'broken' || b.phase === 'rest') ? [53, 60, 107][paths.indexOf(s.path)] : 104
      return { x: bell.x + side * len * uy, y: bell.y - side * len * ux }
    }
    return well
  }
  return s => steer(s, plan(s))
}
module.exports = controller
