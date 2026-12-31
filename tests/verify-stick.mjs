// Run from project root with Node 24. Only the project's TypeScript modules are loaded.
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL) {
      const ts = new URL(specifier + '.ts', context.parentURL)
      if (existsSync(ts)) return next(ts.href, context)
    }
    return next(specifier, context)
  }
})
const { getSwordLength, getSwordRadius, getPoisonRadius } = await import('../mojuan-xiuxian/src/game/new-effects.ts')
const { loadAtlas } = await import('../mojuan-xiuxian/src/game/art.ts')
const { getPointerPoint, pointerEnded } = await import('../mojuan-xiuxian/src/lib/pointer.ts')
const { createGameState, startGame, updateGame, setStickStart, setStickMove, setStickEnd, applyUpgrade, drawGame, getHudSnapshot, GAME_W, GAME_H } = await import('../mojuan-xiuxian/src/game/engine.ts')
const frame = (state, fps = 60) => updateGame(state, 1000 / fps)
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, String(a) + ' != ' + b)
const setup = (path = 'sword', withCharm = false) => {
  const s = createGameState()
  startGame(s, path)
  s.spawnTimer = s.bossTimer = s.dropTimer = Infinity
  s.orbs = []
  if (!withCharm) s.drops = [] // Isolate movement from the new starting pickup.
  setStickStart(s, 30, 100, 0)
  return s
}

const enemyStats = {
  wolf:[20,42,12,7], spider:[16,54,10,5], corpse:[34,28,13,10], wraith:[24,48,11,8], demon:[170,27,22,17]
}
const kinds = Object.keys(enemyStats)
function addEnemy(s,kind,dx,dy,props={}) {
  const [hp,speed,radius,damage] = enemyStats[kind]
  const e = {
    id:s.nextId++, kind, x:s.player.x + dx, y:s.player.y + dy, hp,maxHp:hp,speed,radius,damage,
    scale:2.4, xp:2, phase:0, heading:0, stride:0, attack:0, hitX:0, hitY:0,
    hitFlash:0, poisonTime:0, poisonTick:0, poisonDps:0, ...props
  }
  s.enemies.push(e)
  return e
}
function advance(s, condition, max=120) {
  let count=0
  while(!condition() && count<max) { frame(s); count++ }
  assert.ok(condition(), 'condition not reached: '+condition+' after '+count+' frames')
  return count
}

const CX = GAME_W / 2, CY = GAME_H / 2
const octants = Array.from({length: 8}, (_, heading) => [Math.cos(heading * Math.PI / 4), Math.sin(heading * Math.PI / 4)])
const schools = ['sword', 'poison', 'corpse']
const throttle = r => Math.max(0,Math.min(1,(r-5)/31))

function anchor(s,x,y,id=0,ratio=1){
  setStickEnd(s)
  setStickStart(s,x,y,id,ratio)
  assert.ok(s.stick.active)
  assert.equal(s.stick.touchId,id)
  close(s.stick.originX,x)
  close(s.stick.originY,y)
}
function motion(s,dx,dy){
  const j=s.stick
  setStickMove(s,j.originX+dx,j.originY+dy)
}
function hold(s,frames=1,fps=60){
  for(let i=0;i<frames;i++)frame(s,fps)
}

test('latest touch per frame controls the lever against a fixed origin, including a same-side turn',()=>{
  for(const path of schools){
    const s=setup(path)
    const p=s.player
    anchor(s,117.25,490.75)
    motion(s,-100,-5)
    motion(s,100,0)
    hold(s,5)
    close(p.x,CX+9)
    close(p.y,CY)
    motion(s,20.5,0)
    hold(s,12)
    close(p.x,CX+9+10.8)
    assert.equal(p.heading,0)
    motion(s,10,-40)
    frame(s)
    assert.equal(p.heading,6)
    close(p.x,CX+19.8)
    close(p.y,CY-1.8)
    motion(s,-42,0)
    hold(s,11)
    assert.equal(p.heading,4)
    close(p.x,CX)
    close(s.stick.originX,117.25)
    close(s.stick.originY,490.75)
    motion(s,0,0)
    hold(s,12)
    close(p.x,CX); close(p.y,CY-1.8)
    assert.equal(p.heading,4)
  }
})

test('dead zone suppresses taps, full push continues without new events, release cancels immediately',()=>{
  for(const path of schools){
    const s=setup(path),p=s.player
    anchor(s,70,440,3)
    for(const [dx,dy] of [[0,0],[3,4],[-5,0],[4.999,0],[0,-4.99]]){
      motion(s,dx,dy)
      hold(s,20)
      close(p.x,CX); close(p.y,CY)
      assert.equal(p.walking,false)
      assert.equal(p.moved,false)
      assert.equal(getHudSnapshot(s).hasMoved,false)
      assert.equal(s.stick.active,true)
    }
    motion(s,40,0)
    hold(s,180)
    close(p.x,CX+324)
    assert.ok(p.walking && p.moved && getHudSnapshot(s).hasMoved)
    const end=p.x
    setStickEnd(s)
    setStickMove(s,10,20)
    hold(s,60)
    close(p.x,end)
    close(p.y,CY)
    assert.equal(s.stick.active,false)
    assert.equal(s.stick.touchId,null)
    assert.equal(p.walking,false)
    anchor(s,293,562,5)
    hold(s,12)
    close(p.x,end)
    motion(s,-36,0)
    frame(s)
    close(p.x,end-1.8)
    motion(s,63,40)
    setStickEnd(s)
    frame(s)
    close(p.x,end-1.8)
    close(p.y,CY)
  }
})

for (const [heading,[ux,uy]] of octants.entries()) {
  test('octant '+heading+': continuous eight-way flight, same-side return, recenter, reverse and release',()=>{
    for(const path of schools){
      for(const error of [-20,0,20]){
        const s=setup(path)
        const p=s.player
        anchor(s,165,555)
        close(p.x,CX);close(p.y,CY)
        assert.equal(p.heading,2)
        const a=(heading*45+error)*Math.PI/180
        const dx=Math.cos(a),dy=Math.sin(a)
        motion(s,dx*130,dy*130)
        hold(s,20)
        assert.equal(p.heading,heading)
        close(p.dirX,ux); close(p.dirY,uy)
        close(p.x,CX+36*ux);close(p.y,CY+36*uy)
        assert.ok(p.walking && p.moved && p.walkPhase>0)
        motion(s,dx*20.5,dy*20.5)
        hold(s,10)
        assert.equal(p.heading,heading)
        close(p.x,CX+45*ux);close(p.y,CY+45*uy)
        motion(s,dx*4.9,dy*4.9)
        frame(s)
        close(p.dirX,0);close(p.dirY,0)
        assert.equal(p.heading,heading)
        assert.equal(p.walking,false)
        hold(s,17)
        close(p.x,CX+45*ux);close(p.y,CY+45*uy)
        motion(s,-dx*42,-dy*42)
        hold(s,25)
        assert.equal(p.heading,(heading+4)%8)
        close(p.x,CX);close(p.y,CY)
        assert.ok(p.walking)
        setStickEnd(s)
        hold(s,5)
        assert.equal(p.walking,false)
        assert.equal(p.heading,(heading+4)%8)
        close(p.x,CX);close(p.y,CY)
      }
    }
  })
}

test('continuous linear pressure, 36-unit clamp, wind riding and diagonal speed beyond old screen edges',()=>{
  for (const radius of [0,1,4.9999,5,5.001,6,10,20.5,30,35.999,36,36.001,130,900]) {
    const s=setup('corpse')
    s.levels.windRiding=2
    anchor(s,100,410)
    s.player.x=GAME_W-.25
    const p0={...s.player}
    motion(s,.6*radius,.8*radius)
    hold(s,60)
    const dist=108*1.24*throttle(radius)
    close(s.player.x,p0.x+dist*Math.SQRT1_2)
    close(s.player.y,p0.y+dist*Math.SQRT1_2)
    motion(s,-.6*radius,-.8*radius)
    hold(s,60)
    close(s.player.x,p0.x);close(s.player.y,p0.y)
  }
})
for (const [fps,hz] of [[30,30],[60,60],[90,90],[120,120],[60,30],[120,60],[120,30]]) {
  test('held analog input at '+fps+' fps / '+hz+' Hz is independent of event frequency',()=>{
    for(const path of schools){
      for(const r of [5,12.75,20.5,36,120]){
        const s=setup(path)
        anchor(s,110,550)
        for(let i=0;i<fps;i++){
          if(i%(fps/hz)===0) motion(s,r,0)
          frame(s,fps)
        }
        close(s.player.x,CX+108*throttle(r))
        close(s.player.y,CY)
        close(s.stick.originX,110)
        close(s.stick.originY,550)
      }
    }
  })
}

test('level up while dragging, then start another path', () => {
  const s = setup()
  s.orbs = [{ x: s.player.x, y: s.player.y, id: 10, tier: 'jade', value: s.xpNeed }]
  setStickMove(s, 50, 100)
  frame(s)
  assert.equal(s.status, 'levelup')
  assert.equal(s.player.walking, false)
  assert.equal(s.stick.active, false)
  assert.equal(s.player.dirX, 0)
  applyUpgrade(s, s.upgrades[0].id)
  const x = s.player.x
  setStickMove(s, 90, 100)
  frame(s)
  close(s.player.x, x)
  setStickStart(s, 10, 20, 2)
  startGame(s, 'poison')
  assert.equal(s.stick.active, false)
  assert.equal(s.stick.touchId, null)
})

test('pause and resume drops the previously tracked touch', () => {
  const s = setup()
  setStickMove(s, 50, 100)
  frame(s)
  setStickEnd(s)
  s.status = 'paused'
  assert.equal(s.player.walking, false)
  const x = s.player.x
  const clock = s.time, phase = s.player.walkPhase
  setStickStart(s, 12, 20)
  setStickMove(s, 99, 20)
  frame(s)
  close(s.time, clock)
  close(s.player.walkPhase, phase)
  s.status = 'playing'
  frame(s)
  close(s.player.x, x)
  assert.equal(s.stick.active, false)
})

test('fatal collision cancels input', () => {
  const s = setup()
  s.hp = 1
  s.swords = []
  addEnemy(s,'wolf',-17,0)
  setStickMove(s, 90, 100)
  frame(s)
  motion(s,0,0)
  assert.equal(s.status,'playing','wind-up must be dodgeable')
  advance(s,()=>s.status==='gameover')
  assert.equal(s.status, 'gameover')
  assert.equal(s.player.walking, false)
  assert.equal(s.stick.active, false)
  assert.equal(s.player.dirX, 0)
})

test('finger ID 0, reordered arrays, another finger lifted, missing events, local coordinates', () => {
  const a = {identifier: 0, x: 7, y: 8}
  const b = {identifier: 8, clientX: 55, clientY: 66}
  const rect = {left: 1, top: 50}
  assert.deepEqual(getPointerPoint({touches: [a]}, null, rect), {clientX: 8, clientY: 58, touchId: 0})
  assert.deepEqual(getPointerPoint({touches: [b, a], changedTouches: [b]}, 0, rect), {clientX: 8, clientY: 58, touchId: 0})
  assert.equal(getPointerPoint({touches: [b]}, 0, rect), null)
  assert.equal(getPointerPoint({touches: [b, a]}, null, rect), null)
  assert.equal(pointerEnded({touches: [a], changedTouches: [b]}, 0), false)
  assert.equal(pointerEnded({touches: [b], changedTouches: [a]}, 0), true)
  assert.equal(pointerEnded({changedTouches: [b]}, 0), false)
  assert.equal(pointerEnded({}, 0), true)
  assert.equal(pointerEnded({touches: []}, 0), true)
  const s = setup()
  setStickStart(s, 55, 66, 8)
  assert.equal(s.stick.touchId, 0)
})


const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

function swipe(s,heading,count=60){
  const [x,y]=octants[heading]
  anchor(s,CX,CY,3)
  motion(s,x*44,y*44)
  hold(s,count)
  motion(s,0,0)
}

test('identical flight distances produce the same animation phase at variable sampling rates',()=>{
  const phases=[]
  for(const [fps,hz] of [[30,30],[60,30],[60,60],[120,120],[120,30]]){
    const s=setup()
    for(let i=0;i<fps;i++){
      if(i%(fps/hz)===0)motion(s,5+31*38/108,0)
      frame(s,fps)
    }
    close(s.player.x,CX+38)
    phases.push(s.player.walkPhase)
  }
  for(const value of phases)close(value,phases[0])
})

test('multi-touch: secondary touches cannot steal, displace or release the active joystick',()=>{
  const s=setup('poison')
  setStickEnd(s)
  const rect={left:7,top:23}
  const primary={identifier:0,x:101,y:500}
  const secondary={identifier:11,x:321,y:320}
  const source=getPointerPoint({changedTouches:[primary],touches:[primary]},null,rect)
  setStickStart(s,source.clientX-rect.left,source.clientY-rect.top,source.touchId)
  const moved={...primary,x:148}
  const next=getPointerPoint({changedTouches:[secondary],touches:[secondary,moved]},s.stick.touchId,rect)
  assert.equal(next.touchId,0)
  setStickMove(s,next.clientX-rect.left,next.clientY-rect.top)
  setStickStart(s,secondary.x,secondary.y,secondary.identifier)
  if(pointerEnded({touches:[moved],changedTouches:[secondary]},s.stick.touchId))setStickEnd(s)
  hold(s,10)
  assert.equal(s.stick.touchId,0)
  close(s.stick.originX,101); close(s.stick.originY,500)
  close(s.player.x,CX+18);close(s.player.y,CY)
  if(pointerEnded({touches:[secondary],changedTouches:[moved]},s.stick.touchId)) setStickEnd(s)
  hold(s,10)
  assert.equal(s.stick.active,false)
  close(s.player.x,CX+18);close(s.player.y,CY)
  assert.equal(getPointerPoint({changedTouches:[{x:NaN,y:10}]},null,rect),null)
  assert.equal(getPointerPoint({touches:[{pageX:7,pageY:Infinity}]},null,rect),null)
  anchor(s,secondary.x,secondary.y,secondary.identifier)
  motion(s,0,-44)
  hold(s,4)
  close(s.player.y,CY-7.2)
  if(pointerEnded({},s.stick.touchId))setStickEnd(s)
  assert.ok(!s.stick.active && !s.player.walking)
})

test('world aim is independent of camera position: joystick remains at touch-down even on clipped edges',()=>{
  for(const path of schools){
    for(const [x,y] of [[0,0],[359.5,0.5],[0,719],[359.75,719.5],[CX,CY],[118.25,625.875],[6,301],[301,704]]){
      const s=setup(path)
      anchor(s,x,y,2)
      const before=render(s)
      before.at('arc:42',x,y)
      before.at('arc:13',x,y)
      const sign=x<CX?1:-1
      motion(s,sign*160,0)
      hold(s,120)
      close(s.player.x,CX+sign*216)
      close(s.stick.originX,x);close(s.stick.originY,y)
      const moving=render(s)
      moving.at('arc:42',x,y)
      moving.at('arc:13',x+sign*36,y)
      moving.at('walker',CX,CY)
      s.player.x+=6759
      s.player.y-=5442
      const far=render(s)
      far.at('arc:42',x,y)
      far.at('arc:13',x+sign*36,y)
      far.at('walker',CX,CY)
      motion(s,sign*2,-3)
      frame(s)
      render(s).at('arc:13',x,y)
      setStickEnd(s)
      const off=render(s)
      assert.equal(off.all('arc:13').length,0)
      if(path!=='sword')assert.equal(off.all('arc:42').length,0)
    }
  }
})

test('aspect-correct lever follows the actual finger angle while travel snaps to the nearest octant',()=>{
  const ox=110,oy=509
  for(const [width,height] of [[375,667],[375,812],[360,720],[430,932],[320,568],[390,844]]){
    const ratio=(height/GAME_H)/(width/GAME_W)
    for(const [heading,[ux,uy]] of octants.entries()){
      for(const error of [-21,0,21]){
        const s=setup('corpse')
        anchor(s,ox,oy,2,ratio)
        const raw=(45*heading+error)*Math.PI/180
        for(const r of [0,4.8,20.5,36,130]){
          const dx=Math.cos(raw),dy=Math.sin(raw)
          motion(s,r*dx,r*dy/ratio)
          const last={...s.player}
          frame(s)
          const view=render(s)
          const base=view.at('arc:42',ox,oy)
          const length=r<=5?0:Math.min(r,36)
          const head=view.at('arc:13',ox+dx*length,oy+dy*length/ratio)
          for(const a of [base,head]){
            close(a.meta.scaleX,1)
            close(a.meta.scaleY*ratio,1)
          }
          close(Math.hypot(head.x-ox,(head.y-oy)*ratio),length)
          if (r>5) {
            assert.equal(s.player.heading,heading)
            view.at('stickArrow',ox+56*ux,oy+56*uy/ratio)
          } else assert.equal(view.all('stickArrow').length,0)
          close(s.player.x-last.x,ux*1.8*throttle(r))
          close(s.player.y-last.y,uy*1.8*throttle(r))
        }
      }
    }
  }
})

test('return to center, loss of control, and the next touch never inherit momentum',()=>{
  for(const status of ['menu','levelup','paused','gameover']){
    const s=setup('corpse')
    anchor(s,203,506,2)
    motion(s,120,0)
    hold(s,10)
    close(s.player.x,CX+18)
    setStickEnd(s)
    s.status=status
    setStickStart(s,257,396,9)
    setStickMove(s,260,510)
    hold(s,20)
    assert.equal(s.stick.active,false)
    close(s.player.x,CX+18)
    assert.equal(render(s).all('arc:13').length,0)
    s.status='playing'
    hold(s,10)
    close(s.player.x,CX+18)
    close(s.player.y,CY)
    anchor(s,242,421,4)
    hold(s,12)
    render(s).at('arc:13',242,421)
    assert.ok(!s.player.walking)
  }
})

test('unbounded travel, screen-relative spawning and restarts in all eight directions', () => seeded(() => {
  for (const [heading, [ux, uy]] of octants.entries()) {
    const s = setup()
    for (let i = 0; i < 20; i++)swipe(s, heading)
    const p = s.player
    close(p.x, CX + ux * 2160)
    close(p.y, CY + uy * 2160)
    setStickEnd(s)
    assert.equal(p.walking, false)
    s.spawnTimer = s.bossTimer = s.dropTimer = 0
    frame(s)
    assert.ok(s.enemies.some(e => e.kind !== 'demon'))
    assert.ok(s.enemies.some(e => e.kind === 'demon'))
    for (const enemy of s.enemies) {
      assert.ok(distance(enemy, p) > 95, 'enemy spawn too close')
      assert.ok(Math.abs(enemy.x - p.x) < CX + 90 && Math.abs(enemy.y - p.y) < CY + 90, 'enemy not near viewport')
      const d = distance(enemy, p)
      frame(s)
      assert.ok(distance(enemy, p) < d, 'enemy did not pursue')
    }
    assert.ok(s.drops.length || s.lastDrop, 'no supply')
    for (const drop of s.drops) {
      assert.ok(Math.abs(drop.x - p.x) < CX && Math.abs(drop.y - p.y) < CY)
    }
    startGame(s, 'corpse')
    close(s.player.x, CX)
    close(s.player.y, CY)
    assert.ok(!s.player.walking && !s.player.moved && !s.stick.active)
    assert.equal(s.enemies.length + s.banners.length + s.deaths.length, 0)
    assert.deepEqual(s.drops.map(d=>d.kind),['windCharm'])
  }
}))

test('translated world: stationary orbs, elixirs and banners, pickup by distance, contact and death', () => {
  const s = setup('corpse')
  s.player.x = -4120.75
  s.player.y = 9310.125
  const p = s.player
  const x = p.x, y = p.y
  s.hp = 40
  s.levels.ghostBanner = 1
  s.bannerTimer = 0
  s.orbs.push({id: 41, x: x + 155, y, value: 2, tier: 'jade'})
  s.drops.push({id: 42, x: x + 154, y, kind: 'elixir', life: 18})
  frame(s)
  const b = s.banners[0]
  close(b.x, x)
  close(b.y, y)
  assert.equal(getHudSnapshot(s).bannerActive, true)
  swipe(s, 0, 40)
  close(s.orbs[0].x, x + 155)
  close(s.orbs[0].y, y)
  close(s.drops[0].x, x + 154)
  close(s.drops[0].y, y)
  close(b.x, x)
  close(b.y, y)
  swipe(s, 0, 30)
  assert.ok(!s.orbs.length || s.orbs[0].x < x + 155)
  assert.ok(!s.drops.length || s.drops[0].x < x + 154)
  assert.ok(distance(b, p) > b.radius)
  assert.equal(getHudSnapshot(s).bannerActive, false)
  close(b.x, x)
  close(b.y, y)
  swipe(s, 0, 18)
  assert.equal(s.orbs.length + s.drops.length, 0)
  assert.equal(s.hp, 70)
  assert.equal(s.spiritStones, 2)
  assert.equal(s.xp, 2)
  s.soulTimer = Infinity
  addEnemy(s,'wolf',-20,0,{hp:100,maxHp:100})
  advance(s,()=>s.hp<70)
  assert.equal(s.hp,63)
  s.player.invuln = 0
  s.hp = 1
  advance(s,()=>s.status==='gameover')
  assert.equal(s.status, 'gameover')
  assert.equal(s.stick.active, false)
  assert.equal(s.player.walking, false)
})

function seeded(fn) {
  let r = 0x620751
  const prev = Math.random
  try {
    Math.random = () => ((r = Math.imul(r, 1664525) + 1013904223 >>> 0) / 4294967296)
    return fn()
  } finally {
    Math.random = prev
  }
}

test('identical replay in distant world coordinates preserves pursuit, attacks and loot', () => {
  const replay = (path, dx, dy) => seeded(() => {
    const s = setup(path)
    s.player.x += dx
    s.player.y += dy
    addEnemy(s,'wolf',42,0,{hp:1,speed:1})
    s.soulTimer = 0
    s.spawnTimer = 0.05
    s.bossTimer = 2
    s.dropTimer = 0.5
    if (path === 'corpse') {
      s.bannerTimer = 0.2
      s.levels.ghostBanner = 1
      s.minionTimer = 0.4
      s.levels.corpseRefining = 1
    }
    for (let i = 0; i < 400; i++) {
      if (s.status === 'levelup') applyUpgrade(s, s.upgrades[0].id)
      if (s.status !== 'playing') break
      if (!s.stick.active) setStickStart(s, 120, 260)
      motion(s, 90 * Math.cos(i * 0.04), 80 * Math.sin(i * 0.04))
      frame(s)
    }
    return s
  })
  for (const path of schools) {
    const dx = 5000, dy = -4300
    const near = replay(path, 0, 0)
    const far = replay(path, dx, dy)
    assert.ok(near.kills >= 1, path + ' should be able to kill a target')
    for (const k of ['status', 'hp', 'level', 'kills', 'spiritStones', 'xp', 'lastDrop']) assert.equal(near[k], far[k], path + ': ' + k)
    close(far.player.x, near.player.x + dx)
    close(far.player.y, near.player.y + dy)
    for (const k of ['enemies', 'orbs', 'drops', 'souls', 'minions', 'banners', 'deaths', 'particles', 'floats']) {
      assert.equal(near[k].length, far[k].length, k)
      near[k].forEach((entry, i) => {
        close(far[k][i].x, entry.x + dx)
        close(far[k][i].y, entry.y + dy)
      })
    }
  }
})

test('distant entities: cull ordinary foes and orbs, retain boss health and loot timers', () => {
  const s = setup()
  const p = s.player
  p.x = 12345
  p.y = -12345
  s.spawnTimer = s.bossTimer = 0
  frame(s)
  const boss = s.enemies.find(e => e.kind === 'demon')
  const foe = s.enemies.find(e => e.kind !== 'demon')
  const remainingHp = boss.hp -= 12
  boss.x = p.x - 1100
  boss.y = p.y
  foe.x = p.x + 1100
  foe.y = p.y
  s.swords[0].hitTimes[foe.id] = 1
  s.orbs.push({id: 41, x: p.x + 1450, y: p.y, value: 2, tier: 'jade'})
  s.orbs.push({id: 42, x: p.x + 1200, y: p.y, value: 2, tier: 'jade'})
  s.drops.push({id: 43, x: p.x + 1900, y: p.y, kind: 'elixir', life: 0.045})
  frame(s)
  assert.deepEqual(s.enemies, [boss])
  assert.equal(s.swords[0].hitTimes[foe.id], undefined)
  assert.equal(boss.hp, remainingHp)
  assert.ok(boss.x < p.x && distance(boss, p) < 350)
  assert.deepEqual(s.orbs.map(o => o.id), [42])
  assert.equal(s.drops[0].id, 43)
  close(s.drops[0].x, p.x + 1900)
  frame(s)
  frame(s)
  assert.equal(s.drops.length, 0)
})

test('all four arrival edges track the current frame and a crowded field keeps the boss', () => seeded(() => {
  const s = setup()
  const p = s.player
  p.x = -2048
  p.y = 8192
  const sides = new Set()
  s.bossTimer = 0
  for (let i = 1; i <= 60; i++) {
    s.spawnTimer = 0
    setStickMove(s, 30 + i * 2, 100)
    const nextId = s.nextId
    frame(s)
    const e = s.enemies.find(e => e.id === nextId)
    const screenX = e.x - p.x + CX
    const screenY = e.y - p.y + CY
    const errors = [screenY - 150, screenX - GAME_W - 20, screenY - GAME_H - 20, screenX + 20]
    const side = errors.findIndex(value => Math.abs(value) <= 1.1)
    assert.ok(side >= 0, 'spawn at ' + [screenX, screenY])
    sides.add(side)
  }
  assert.equal(sides.size, 4)
  for (let i = 0; i < 40; i++) {
    s.spawnTimer = 0
    frame(s)
  }
  assert.equal(s.enemies.length, 80)
  assert.equal(s.enemies.filter(e => e.kind === 'demon').length, 1)
}))

test('full orb pool retains rewards and keeps the demon relic anchored at the kill site', () => seeded(() => {
  const s = setup('poison')
  const p = s.player
  p.x = -4250
  p.y = -1125
  s.bossTimer = 0
  frame(s)
  const boss = s.enemies[0]
  Object.assign(boss, {x: p.x + 80, y: p.y, hp: 1, speed: 0})
  s.orbs = Array.from({length: 256}, (_, i) => ({
    id: s.nextId++, x: p.x + (i ? -130 : 88), y: p.y + i, value: 1, tier: 'jade'
  }))
  s.levels.spiritPattern = 3
  s.poisonTimer = 0
  frame(s)
  assert.equal(s.kills, 1)
  assert.equal(s.enemies.length, 0)
  assert.equal(s.orbs.length, 256)
  assert.equal(s.orbs[0].value, 1 + 6 * 5)
  assert.equal(s.drops.length, 1)
  close(s.drops[0].x, boss.x)
  close(s.drops[0].y, boss.y)
  swipe(s, 4, 18)
  close(s.drops[0].x, boss.x)
  close(s.drops[0].y, boss.y)
}))

// Observe coordinates where they reach Canvas, after all parent transforms.
// Colors and actual rasterization are intentionally outside this unit test.

const meadow = {width: 1536, height: 1536}
const scenery = {width: 2016, height: 2016}
const CELL = 336
const objectId = ({meta}) => Math.floor(meta.sy / CELL) * 6 + Math.floor(meta.sx / CELL)

function render(s, withArt = true) {
  const marks = []
  const stack = []
  const identity = [1, 0, 0, 1, 0, 0]
  let matrix = identity
  function mark(tag, x, y, meta) {
    const [a, b, c, d, e, f] = matrix
    const mx = a * x + c * y + e, my = b * x + d * y + f
    assert.ok(Number.isFinite(mx) && Number.isFinite(my), 'invalid Canvas location for ' + tag)
    marks.push({tag, x: mx, y: my, meta})
  }
  function multiply(A, B, C, D, E, F) {
    const [a, b, c, d, e, f] = matrix
    matrix = [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f]
  }
  const gradient = () => ({addColorStop() {}})
  const noop = () => {}
  const ctx = new Proxy({
    globalAlpha: 1,
    save() {stack.push([matrix, this.globalAlpha])},
    restore() {
      assert.ok(stack.length > 0, 'unbalanced restore')
      const [saved, alpha] = stack.pop()
      matrix = saved
      this.globalAlpha = alpha
    },
    transform: multiply,
    setTransform(...args) {matrix = args},
    resetTransform() {matrix = identity},
    translate(x, y) {multiply(1, 0, 0, 1, x, y)},
    rotate(t) {multiply(Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0)},
    scale(x, y) {multiply(x, 0, 0, y, 0, 0)},
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    arc(x, y, r) {
      const [a,b,c,d]=matrix
      mark('arc:' + r, x, y,{scaleX:Math.hypot(a,c),scaleY:Math.hypot(b,d)})
    },
    beginPath(){this.linePoints=[]},
    moveTo(x,y){
      assert.ok(Number.isFinite(x+y))
      if (x===56 && y===0)mark('stickArrow',x,y)
    },
    lineTo(x,y){ assert.ok(Number.isFinite(x+y)); this.linePoints?.push([x,y]) },
    stroke(){ if(this.strokeStyle==='#fff966') mark('lightning',0,0,{width:this.lineWidth,points:this.linePoints}) },
    fillText(t, x, y) {mark('text:' + t, x, y)},
    drawImage(image, ...args) {
      const [a, b, c, d] = matrix
      const [sx, sy, sw, sh] = args.length === 8 ? args.slice(0, 4) : [0, 0, image.width, image.height]
      const [x, y, w, h] = args.slice(-4)
      const tag = image === meadow ? 'ground' : image === scenery ? 'object' : image.mockTag
      assert.ok(tag, 'unexpected image')
      for(const value of [a,b,c,d,x,y,w,h]) assert.ok(Number.isFinite(value))
      assert.ok(sx >= 0 && sy >= 0 && sw > 0 && sh > 0 && sx + sw <= image.width && sy + sh <= image.height)
      if (image === meadow) {
        assert.ok(sx === 0 && sy === 0 && sw === 1536 && sh === 1536, 'paper must use the whole tile')
        assert.ok(Math.abs(w * a) === 1056 && Math.abs(h * d) === 1056 && this.globalAlpha === 1)
      } else if (image === scenery) {
        assert.ok(sx + sw <= (Math.floor(sx / CELL) + 1) * CELL, 'scenery overran atlas column')
        assert.ok(sy + sh <= (Math.floor(sy / CELL) + 1) * CELL, 'scenery overran atlas row')
        assert.ok(a > 0 && d > 0 && b === 0 && c === 0 && w > 0 && h > 0, 'rotated or mirrored scenery')
        assert.ok(w * a < GAME_W && h * d < GAME_H, 'single scenery sprite spans the field')
      }
      mark(tag, x + w / 2, y + h / 2, {
        sx, sy, sw, sh, w: Math.abs(w * a), h: Math.abs(h * d),
        flipX: Math.sign(a), flipY: Math.sign(d), alpha: this.globalAlpha
      })
    },
  }, {get: (obj, key) => obj[key] ?? noop})
  drawGame(ctx, s, typeof withArt === 'object' ? withArt : withArt ? {
    meadow, scenery,
    sprite(_ctx, id, x, y) {mark('sprite:' + id, x, y)},
    blade(_ctx,x,y,length,angle) {mark('blade',x,y,{length,angle})},
    beast(_ctx,kind,heading,pose,x,y,size) {
      assert.ok(kinds.includes(kind))
      assert.ok(Number.isInteger(heading) && heading>=0 && heading<8)
      assert.ok(Number.isInteger(pose) && pose>=0)
      assert.ok(size>0)
      mark('beast:'+kind,x,y,{heading,pose,size,alpha:_ctx.globalAlpha})
      return true
    },
    effect(_ctx,key,phase,x,y,width,height,angle=0,flip=false){
      assert.ok(Number.isFinite(width+height+angle) && width>0 && height>0)
      assert.ok(phase>=0 && phase<=1, key+' phase '+phase)
      mark('fx:'+key,x,y,{phase,width,height,angle,flip,alpha:_ctx.globalAlpha})
      return true
    },
    walker(_ctx, path, heading, pose, x, y, size) {mark('walker', x, y, {path, heading, pose, size});return true}
  } : undefined)
  assert.equal(stack.length, 0)
  assert.deepEqual(matrix, identity)
  return {
    all: tag => marks.filter(m => m.tag === tag),
    at(tag, x, y) {
      const matches = marks.filter(m => m.tag === tag)
      const found = matches.find(m => Math.hypot(m.x - x, m.y - y) < 1e-6)
      assert.ok(found, JSON.stringify({tag, x, y, matches: matches.slice(-5)}))
      return found
    }
  }
}

test('camera scrolls enemy, pickup, banner and combat text, preserving orbit, HUD and finger', () => {
  const s = setup()
  const p = s.player
  p.x = 6419.5
  p.y = -3080.75
  p.dirX = 1
  p.heading = 0
  p.walking = true
  anchor(s,60,610)
  motion(s,70,0)
  s.floats = [{x: p.x - 50, y: p.y - 60, text: 'loot', color: '#232', life: 2}]
  s.bannerFlash = 'hud'
  s.bannerFlashLife = 2
  addEnemy(s,'wolf',80,10)
  s.enemies.push({...s.enemies[0], id: 10, x: CX, y: CY})
  s.banners = [{id: 8, x: p.x + 60, y: p.y + 45, radius: 101, life: 5, bonus: 0.5}]
  s.drops = [{id: 0, kind: 'elixir', x: p.x - 110, y: p.y - 80, life: 12}]
  let hudY
  for (const [dx, dy] of [[0, 0], [47, 31], [-35, -24]]) {
    p.x = 6419.5 + dx
    p.y = -3080.75 + dy
    const c = render(s)
    c.at('arc:42', CX, CY)
    c.at('arc:101', CX + 60 - dx, CY + 45 - dy)
    c.at('arc:12', CX - 110 - dx, CY - 80 - dy)
    c.at('text:loot', CX - 50 - dx, CY - 60 - dy)
    hudY ??= c.all('text:hud')[0].y
    assert.ok(hudY > 0 && hudY < CY)
    c.at('text:hud', CX, hudY)
    c.at('arc:42',60,610)
    c.at('arc:13',96,610)
    const beasts=c.all('beast:wolf')
    assert.equal(beasts.length,1,'offscreen wolf rendered')
    close(beasts[0].x,CX+80-dx)
    assert.ok(Math.abs(beasts[0].y - (CY+10-dy))<7)
  }
})

test('camera remains stable while art loads and after damage, pause and defeat', () => {
  const s = setup()
  s.player.x = -9234
  s.player.y = 8036
  s.flash = 0.42
  s.player.invuln = 0.55
  s.floats = [{x: s.player.x, y: s.player.y - 28, text: '-7', color: '#822', life: 1}]
  for (const status of ['playing', 'paused', 'levelup', 'gameover']) {
    s.status = status
    const c = render(s, false)
    c.at('arc:42', CX, CY)
    c.at('text:-7', CX, CY - 28)
  }
})

test('drawGame centers the animated player in all 8 headings before and after release', () => {
  for (const path of schools) {
    const s = setup(path)
    s.poisonTimer = Infinity // Isolate flight from timed spell casts.
    s.player.x += 3412.125
    s.player.y -= 7541.625
    for (const [heading, [ux, uy]] of octants.entries()) {
      setStickEnd(s)
      setStickStart(s, CX, CY)
      const frames = new Set()
      for (let i = 1; i <= 30; i++) {
        setStickMove(s, CX + 3 * ux * i, CY + 3 * uy * i)
        frame(s)
        if (i % 3 !== 0) continue
        const c = render(s)
        assert.equal(c.all('walker').length, 1)
        const {meta} = c.at('walker', CX, CY)
        assert.equal(meta.path, path)
        assert.equal(meta.heading, heading)
        assert.ok(Number.isInteger(meta.pose) && meta.pose >= 0 && meta.pose <= 3)
        frames.add(meta.pose)
      }
      assert.ok(frames.size>1, path + ' ' + heading + ' flight cycle')
      setStickEnd(s)
      const {meta} = render(s).at('walker', CX, CY)
      assert.equal(meta.heading, heading)
    }
  }
})

// The signature peak is on the north side of the starting area. It scrolls out of view.
function peak(view, place) {
  const mountain = view.all('object').find(o => objectId(o) === 9 + place && o.y < CY)
  assert.ok(mountain, 'missing starting peak for landscape ' + place)
  return mountain
}

// Compare the same source crop and size after moving the camera. Opacity can change
// when the player or a monster crosses a landmark.
function checkScroll(before, after, dx, dy) {
  const visible = after.all('object')
  let matched = 0
  for (const obj of before.all('object')) {
    const x = obj.x - dx, y = obj.y - dy
    if (x < 0 || x > GAME_W || y < 0 || y > GAME_H) continue
    const hit = visible.find(o => objectId(o) === objectId(obj) && Math.hypot(o.x - x, o.y - y) < 1e-6)
    assert.ok(hit, 'scenery ' + objectId(obj) + ' did not move to ' + x + ', ' + y)
    for (const key of ['sx','sy','sw','sh','w','h']) close(hit.meta[key], obj.meta[key])
    matched++
  }
  return matched
}

test('five distinct landscapes share one paper ground and independent upright world objects', () => {
  const s = setup()
  const layouts = new Set()
  const paper = render(s).all('ground')
  for (let current = 0; current < 5; current++) {
    s.landscape = {current, previous: current, since: 0}
    const start = render(s)
    assert.deepEqual(start.all('ground'), paper)
    assert.ok(peak(start, current).meta.alpha > 0)
    const ids = start.all('object').map(objectId)
    layouts.add(ids.join(','))
    for (const group of [0,1,2]) assert.ok(ids.some(id => Math.floor(id / 9) === group), 'missing scenery group ' + group)
    for (const [dx, dy] of [[0,0], [120,0], [240,0], [7000,-9888], [-8732,6134], [-1200,-2100], [4300,4100]]) {
      s.player.x = CX + dx
      s.player.y = CY + dy
      const view = render(s)
      view.at('walker', CX, CY)
      if (!dy && dx) assert.ok(checkScroll(start, view, dx, dy) > 0)
      s.player.x += 37.625
      s.player.y -= 49.875
      const shifted = render(s)
      assert.ok(checkScroll(view, shifted, 37.625, -49.875) > 0)
      assert.ok(checkScroll(shifted, view, -37.625, 49.875) > 0)
    }
    s.player.x = CX
    s.player.y = CY
    assert.deepEqual(render(s).all('object'), start.all('object'))
  }
  assert.equal(layouts.size, 5)
})

test('an approaching monster clears the inscription without affecting the landscape or the timer', () => {
  const s = setup()
  s.time = 2
  const initial = render(s)
  const label = initial.all('text:玉')[0]
  assert.ok(label)
  const e = addEnemy(s, 'wolf', label.x - CX, label.y - CY)
  const fight = render(s)
  assert.equal(fight.all('text:玉').length, 0)
  assert.deepEqual(fight.all('ground'), initial.all('ground'))
  assert.ok(checkScroll(initial, fight, 0, 0) > 0)
  e.x = 260
  render(s).at('text:玉', label.x, label.y)
  s.time = 6
  assert.equal(render(s).all('text:玉').length, 0)
})

test('web and host navigation never stretch or shift the map', () => {
  const s = setup()
  for (const fieldTop of [52, 64, 132, 162]) {
    for (const y of [-6200, 0, 6200]) {
      s.player.y = CY + y
      const initial = render(s)
      const adjusted = render(s, {meadow, scenery, fieldTop})
      assert.deepEqual(adjusted.all('ground'), initial.all('ground'))
      assert.ok(checkScroll(initial, adjusted, 0, 0) > 0)
    }
  }
})

test('endless landscapes follow the clock, freeze during transitions and yield to a live boss', () => {
  const s = setup()
  assert.deepEqual(s.landscape, {current:0, previous:0, since:0})
  for (const [at, id] of [[20,1], [36,2], [52,3]]) {
    s.time = at - .025
    frame(s)
    assert.equal(s.landscape.current, id - 1)
    frame(s)
    assert.equal(s.landscape.previous, id - 1)
    assert.equal(s.landscape.current, id)
    close(s.landscape.since, s.time)
    hold(s, 12)
    const blend = render(s)
    assert.ok(peak(blend, id - 1).meta.alpha > 0)
    const upcoming = peak(blend, id)
    assert.ok(upcoming.meta.alpha > 0 && upcoming.meta.alpha < 1)
    s.status = 'paused'
    hold(s, 90)
    assert.deepEqual(render(s).all('object'), blend.all('object'))
    s.status = 'playing'
    hold(s, 180)
    const settled = render(s)
    assert.ok(peak(settled, id).meta.alpha > upcoming.meta.alpha)
    assert.deepEqual(settled.all('ground'), blend.all('ground'))
  }
  s.bossTimer = 0
  frame(s)
  assert.ok(s.enemies.some(e => e.rank === 'boss'))
  assert.equal(s.landscape.current, 4)
  hold(s, 180)
  assert.ok(peak(render(s), 4).meta.alpha > 0)
  s.enemies = []
  frame(s)
  assert.equal(s.landscape.current, 3)
  startGame(s, 'poison')
  assert.deepEqual(s.landscape, {current:0, previous:0, since:0})
})

// Each picture is recorded in screen coordinates. Evaluate both the visible
// rectangles and the orientation of the source border on every shared edge.
function groundTiles(view) {
  return view.all('ground').map(({x, y, meta: {w, h, flipX, flipY}}) => ({
    left: x - w / 2, top: y - h / 2, right: x + w / 2, bottom: y + h / 2,
    flipX, flipY
  }))
}

test('mirrored paper covers the whole viewport at positive and negative tile seams', () => {
  const s = setup()
  const {w, h} = render(s).all('ground')[0].meta
  const axes = new Set()
  let joinsX = 0, joinsY = 0
  for (const ix of [-7, -1, 0, 1, 5]) {
    for (const iy of [-8, -1, 0, 1, 6]) {
      for (const d of [-0.75, -0.251, -0.1, 0, 0.125, 0.5, 0.75, 25.4, 480.5]) {
        // The paper origin in the current world lies at (-186, 40).
        s.player.x = CX + ix * w - 186 + d
        s.player.y = CY + iy * h + 40 + d
        const tiles = groundTiles(render(s))
        assert.ok(tiles.length >= 1 && tiles.length <= 4)
        let area = 0
        for (const t of tiles) {
          const width = Math.min(t.right, GAME_W) - Math.max(t.left, 0)
          const height = Math.min(t.bottom, GAME_H) - Math.max(t.top, 0)
          assert.ok(width > 0 && height > 0)
          area += width * height
          axes.add(t.flipX + ',' + t.flipY)
          for (const u of tiles) {
            if (t === u) continue
            const w = Math.min(t.right, u.right) - Math.max(t.left, u.left)
            const h = Math.min(t.bottom, u.bottom) - Math.max(t.top, u.top)
            assert.ok(w <= 0 || h <= 0, 'overlapping tiles')
            if (t.right === u.left && h > 0) {
              joinsX++
              assert.equal(t.flipX, -u.flipX)
              assert.equal(t.flipY, u.flipY)
            }
            if (t.bottom === u.top && w > 0) {
              joinsY++
              assert.equal(t.flipY, -u.flipY)
              assert.equal(t.flipX, u.flipX)
            }
          }
        }
        close(area, GAME_W * GAME_H)
      }
    }
  }
  assert.ok(joinsX > 0 && joinsY > 0)
  assert.equal(axes.size, 4)
})

function groundUV(view, x, y) {
  const t = groundTiles(view).find(t => x >= t.left && x < t.right && y >= t.top && y < t.bottom)
  assert.ok(t, 'empty ground')
  return [
    t.flipX > 0 ? x - t.left : t.right - x,
    t.flipY > 0 ? y - t.top : t.bottom - y
  ]
}

test('paper and landmarks scroll opposite to the exact player step in all octants', () => {
  let matched = 0
  for (const [x, y] of [[0, 0], [-366.125, -320.125], [-2562.125, -2536.375], [3527.25, 2121.625]]) {
    for (const [dx, dy] of octants) {
      const s = setup()
      const p = s.player
      p.x = CX + x
      p.y = CY + y
      let previous = render(s)
      for (let i = 1; i <= 12; i++) {
        const x0 = p.x, y0 = p.y
        setStickMove(s, 30 + dx * 3 * i, 100 + dy * 3 * i)
        frame(s)
        const mx = p.x - x0, my = p.y - y0
        const current = render(s)
        current.at('walker', CX, CY)
        for (const [px, py] of [[CX, CY], [30, 45], [GAME_W - 20, GAME_H - 20]]) {
          const oldUV = groundUV(previous, px + mx, py + my)
          const newUV = groundUV(current, px, py)
          // The ground snaps to half-pixels, so consecutive rounded offsets
          // can differ from exact displacement by at most half a pixel.
          for (let k = 0; k < 2; k++) assert.ok(Math.abs(oldUV[k] - newUV[k]) <= 0.500001)
        }
        matched += checkScroll(previous, current, mx, my)
        previous = current
      }
    }
  }
  assert.ok(matched > 300)
})

test('scenery is repeatable at distant coordinates and fades behind the hero', () => {
  const s = setup()
  const rand = Math.random
  try {
    Math.random = () => assert.fail('render must not consume battle randomness')
    const initial = render(s)
    const landmark = initial.all('object').find(obj => obj.meta.alpha > 0.9)
    assert.ok(landmark)
    s.player.x = landmark.x
    s.player.y = landmark.y
    const centered = render(s)
    centered.at('walker', CX, CY)
    assert.ok(centered.at('object', CX, CY).meta.alpha < 0.3)
    s.player.x = -6543.875
    s.player.y = 9021.25
    const far = render(s).all('object')
    assert.ok(far.length > 0)
    s.player.x = CX
    s.player.y = CY
    s.time = 57
    assert.deepEqual(render(s).all('object'), initial.all('object'))
    s.player.x = -6543.875
    s.player.y = 9021.25
    assert.deepEqual(render(s).all('object'), far)
  } finally {
    Math.random = rand
  }
})

// Decode only coordinates and callbacks. The mock image has no loader and cannot touch the network.
function textureProbe() {
  const images=[], draws=[]
  let current
  const textures=loadAtlas({createImage(){const image={}; images.push(image);return image}},art=>{current=art})
  const ctx={
    stack:[], sx:1, sy:1, tx:0, ty:0,
    save(){this.stack.push([this.sx,this.sy,this.tx,this.ty])},
    restore(){[this.sx,this.sy,this.tx,this.ty]=this.stack.pop()},
    translate(x,y){this.tx+=this.sx*x;this.ty+=this.sy*y},
    scale(x,y){this.sx*=x;this.sy*=y},
    rotate(angle){assert.ok(Number.isFinite(angle))},
    drawImage(image,sx,sy,sw,sh,x,y,w,h) {
      assert.ok(image.width>0 && image.height>0 && sw>0 && sh>0 && sx>=0 && sy>=0)
      assert.ok(sx+sw<=image.width && sy+sh<=image.height,'source outside texture')
      const cx=this.tx+(x+w/2)*this.sx
      const cy=this.ty+(y+h/2)*this.sy
      draws.push({image,sx,sy,sw,sh,cx,cy,flip:this.sx<0,alpha:this.globalAlpha})
    }
  }
  function decode(image,width,height,mockTag){
    assert.ok(image && typeof image.onload==='function')
    Object.assign(image,{width,height,mockTag})
    image.onload()
  }
  function closeTextures(){
    textures.release()
    for(const image of images){
      assert.equal(image.onload,null)
      assert.equal(image.onerror,null)
    }
    assert.deepEqual(ctx.stack,[])
  }
  return {images,draws,ctx,textures,decode,closeTextures,get paint(){return current}}
}
const rows=[2,1,0,1,2,3,4,3]

test('flight and attack blend once per update, retain the root and never advance on repaint',()=>{
  const q=textureProbe()
  const {ctx,draws,images,textures,decode}=q
  decode(images[3],1920,2032,'beasts')
  textures.select('poison')
  decode(images[4],1280,800,'poison')
  ctx.globalAlpha=.8
  const s=setup('poison')
  s.poisonTimer=Infinity
  const p=s.player
  const e=addEnemy(s,'demon',-17,0,{heading:0})
  const paint=()=>{
    draws.length=0
    q.paint.walker(ctx,s.path,p.heading,p.motion.frame,CX,CY,80,p.motion)
    q.paint.beast(ctx,e.kind,e.heading,e.motion.frame,e.x,e.y,80,e.motion)
    assert.equal(ctx.globalAlpha,.8)
    return draws.slice()
  }
  motion(s,0,-40)
  frame(s)
  const poses=paint()
  assert.equal(poses.length,7)
  assert.equal(poses[0].alpha,.8)
  assert.equal(poses[0].sh,160)
  assert.ok(poses.slice(1,5).every(c=>c.sh<100 && c.sy%160>=32))
  assert.ok(poses[1].alpha<poses[2].alpha && poses[2].alpha<poses[3].alpha)
  assert.ok(poses.slice(1).every(c=>c.alpha>0 && c.alpha<.8))
  assert.deepEqual(paint(),poses)
  for(let i=0;i<12;i++)frame(s)
  assert.equal(p.motion.frame,2)
  const extended=paint()
  // The north-facing poison robe extends 24 source pixels to the side.
  // The crown stays anchored at screen center throughout the transition.
  close(extended.find(c=>c.image===images[4] && c.sx===320).cx+24*80/160,CX)
  assert.equal(extended.length,6)
  s.status='paused'
  frame(s)
  assert.deepEqual(paint(),extended)
  s.status='playing'
  for(let i=0;i<5;i++)frame(s)
  assert.equal(paint().length,2)
  q.closeTextures()
})

test('a flurry keeps enemy wind-up and hit timing while one recoil and cast play',()=>{
  const s=setup('poison')
  const e=addEnemy(s,'demon',-18,0,{heading:0,hp:999,maxHp:999})
  const poses=[]
  for(let i=0;i<8;i++){
    s.poisonTimer=0
    frame(s)
    poses.push(e.motion.frame)
  }
  assert.ok(poses.every(f=>f===2))
  assert.ok(s.player.castLeft>0 && s.player.castLeft<.16)
  close(e.recoil.left,.16-7/60)
  close(e.hitFlash,.16)
  assert.equal(e.hp,999-8*2)
  assert.deepEqual(s.floats.filter(f=>f.impact).map(f=>f.text),Array(8).fill('2'))
})

test('192 action atlas poses use the correct rows and west-facing mirrors, with cancellation when changing schools',()=>{
  const q=textureProbe()
  const {textures,images,draws,ctx,decode}=q
  const urls=new Set()
  textures.select('corpse')
  const abandoned=images.slice(4)
  for(const path of schools){
    const from=images.length
    textures.select(path)
    for(const img of abandoned)assert.equal(img.onload,null)
    const fly=images[from]
    urls.add(fly.src)
    decode(fly,1280,800,'fly:'+path)
    const s=setup(path)
    s.player.x=-3100.625
    s.player.y=7400.875
    s.player.walking=true
    addEnemy(s,'wolf',130,0)
    for(let heading=0;heading<8;heading++){
      s.player.heading=heading
      for(let pose=0;pose<8;pose++){
        const count=draws.length
        q.paint.walker(ctx,path,heading,pose,CX,CY,60)
        assert.equal(draws.length,count+1)
        const a=draws.at(-1)
        assert.equal(a.image,fly)
        assert.equal(a.sx,pose*160)
        assert.equal(a.sy,rows[heading]*160)
        assert.equal(a.sw,160)
        assert.equal(a.sh,160)
        assert.equal(a.flip,[3,4,5].includes(heading))
        close(a.cx,CX)
        close(a.cy,CY)
      }
      // Partial loading: the hero is ready, the shared monster texture is still pending.
      const poses=render(s,q.paint).all('fly:'+path)
      assert.equal(poses.length,1)
      close(poses[0].x,CX)
      assert.ok(Math.abs(poses[0].y-CY)<=4)
    }
  }
  assert.equal(urls.size,schools.length)
  q.closeTextures()
})

test('576 beast poses use the correct rank, species, mirrored headings and dissolving death strips',()=>{
  const q=textureProbe()
  const {images,draws,ctx,decode}=q
  const sheet=images[3]
  decode(sheet,1920,2032,'bestiary')
  const cells=new Set()
  for(const [id,kind] of [...kinds.slice(0,4),...kinds].entries()){
    const rank=id<4?'common':id<8?'elite':'boss'
    const [side,cols,top]=id<4?[96,20,0]:id<8?[128,15,576]:[144,10,1600]
    for(let heading=0;heading<8;heading++){
      for(let pose=0;pose<8;pose++){
        const cursor=draws.length
        assert.equal(q.paint.beast(ctx,kind,heading,pose,112,410,40,undefined,rank),true)
        const parts=draws.slice(cursor)
        assert.equal(parts.length,pose===6?6:pose===7?3:1)
        const offsets=new Set()
        for(const a of parts){
          assert.equal(a.image,sheet)
          assert.equal(a.sw,side)
          const cell=id%4*30+rows[heading]*6+Math.min(5,pose), x=(cell%cols)*side
          const y=top+Math.floor(cell/cols)*side
          assert.equal(a.sx,x)
          assert.ok(a.sy>=y && a.sy+a.sh<=y+side)
          assert.equal(a.flip,[3,4,5].includes(heading))
          if(pose<6){
            close(a.cx,112);close(a.cy,410)
            assert.equal(a.sh,side)
            cells.add(a.sx+':'+a.sy)
          }else{
            assert.ok(a.sh<side/6)
            assert.ok(Math.abs(a.cy-410)<36)
            offsets.add(a.cx)
          }
        }
        assert.equal(offsets.size,pose===6?6:pose===7?3:0)
      }
    }
  }
  assert.equal(draws.length,9*8*(6+6+3))
  assert.equal(cells.size,270)
  q.closeTextures()
})

test('effect sheets route every phase to the correct source rectangle and release unused callbacks',()=>{
  const q=textureProbe()
  const {textures,images,draws,ctx,decode}=q
  const from=images.length
  textures.select('corpse')
  const [fly,mist,nether]=images.slice(from)
  decode(fly,1280,800,'hero')
  assert.ok(!q.paint.effect?.(ctx,'imp',.33,0,0,55,55))
  decode(nether,1152,912,'nether')
  decode(mist,768,576,'mist')
  for(const [key,target,w,h,y0,frames] of [
    ['mist',mist,192,192,0,8], ['rug',mist,192,192,384,4],
    ['soul',nether,192,116,0,24], ['imp',nether,132,112,464,24],
  ]){
    const seen=new Set()
    for(let i=0;i<=128;i++){
      assert.equal(q.paint.effect(ctx,key,i/128,91,113,w/3,h/3,0,i%2===1),true)
      const a=draws.at(-1)
      assert.equal(a.image,target)
      assert.equal(a.sw,w)
      assert.equal(a.sh,h)
      assert.ok(a.sy>=y0 && a.sy<y0+Math.ceil(frames/(target===mist?4:6))*h)
      close(a.sx%w,0);close((a.sy-y0)%h,0)
      assert.equal(a.flip,i%2===1)
      close(a.cx,91);close(a.cy,113)
      seen.add(a.sx+':'+a.sy)
    }
    assert.equal(seen.size,frames)
  }
  textures.select('sword')
  for(const img of [fly,mist,nether])assert.equal(img.onload,null)
  q.closeTextures()
})



test('moving enemies soften nearby landmarks, with no flicker from stacked foes', () => {
  const s = setup()
  const target = render(s).all('object').find(a=>a.meta.alpha>.9 && a.y>192 && a.y<650)
  const {x,y}=target
  function opacity(){
    return render(s).at('object',x,y).meta.alpha
  }
  const foe=addEnemy(s,'wolf',x-CX,y-CY)
  const dim=opacity()
  assert.ok(dim>=.3 && dim<.5)
  s.enemies.push({...foe,id:2})
  close(opacity(),dim)
  let last=dim
  for(let i=1;i<180;i++){
    for(const e of s.enemies)e.x=x+i
    const next=opacity()
    assert.ok(next>=last && next-last<.04)
    last=next
  }
  close(last,target.meta.alpha)
})

for (const path of schools) {
  test(path + ' starting wind charm is reachable, speed is temporary, refreshes without stacking, pause and reset', () => {
    const s = setup(path,true)
    assert.deepEqual(s.drops.map(d=>d.kind),['windCharm'])
    const p=s.player
    const dist=distance(s.drops[0],p)
    assert.ok(dist>58 && dist<130)
    for(let i=0;i<40;i++)frame(s)
    assert.equal(getHudSnapshot(s).hasteLeft,0)
    // From the spawn point, a straight downward swipe should be enough.
    motion(s,0,48)
    for(let i=1;i<=70 && !s.buffs.haste;i++) frame(s)
    assert.equal(s.drops.length,0)
    close(s.buffs.haste,6)
    assert.equal(getHudSnapshot(s).hasteLeft,6)
    assert.match(s.lastDrop,/轻身符/)
    assert.equal(s.buffs.shield,0)
    const keep=p.y
    swipe(s,0,60)
    close(p.x-CX,108*1.45)
    close(p.y,keep)
    close(s.buffs.haste,5)
    setStickEnd(s)
    s.status='paused'
    for(let i=0;i<80;i++)frame(s)
    close(s.buffs.haste,5)
    s.status='playing'
    s.drops.push({kind:'windCharm',id:s.nextId++,x:p.x,y:p.y,life:9})
    frame(s)
    close(s.buffs.haste,6)
    s.levels.windRiding=2
    const from={...p}
    swipe(s,5,60)
    close(distance(p,from),108*1.45*1.24)
    for(let i=0;i<300;i++)frame(s)
    assert.equal(s.buffs.haste,0)
    assert.equal(getHudSnapshot(s).hasteLeft,0)
    const end={...p}
    swipe(s,1,60)
    close(distance(p,end),108*1.24)
    s.buffs.haste=3
    startGame(s,path)
    close(s.buffs.haste,0)
    assert.equal(s.drops.length,1)
  })
}

test('periodic world supplies can spawn another wind charm',()=>seeded(()=>{
  const s=setup()
  const seen=new Set()
  for(let i=0;i<150;i++){
    s.drops=[]
    s.dropTimer=0
    frame(s)
    for (const d of s.drops) seen.add(d.kind)
  }
  assert.ok(seen.has('windCharm'))
  assert.ok(seen.has('talisman'))
}))

for (const kind of kinds) {
  test(kind+' chases at the same speed across all eight octants and advances its facing animation',()=>{
    for (const [heading,[dx,dy]] of octants.entries()){
      const s=setup('corpse')
      s.soulTimer=Infinity
      const e=addEnemy(s,kind,-dx*149,-dy*149)
      const poses=new Set()
      const count=Math.ceil(2.5*e.radius/e.speed*60)
      for(let i=0;i<count;i++){
        const before={...e}
        frame(s)
        assert.equal(e.heading,heading)
        assert.equal(e.attack,0)
        close(e.x-before.x,dx*e.speed/60)
        close(e.y-before.y,dy*e.speed/60)
        assert.ok(e.stride>=0 && e.stride<1 && e.stride!==before.stride)
        if(i%2===0){
          const sprites=render(s).all('beast:'+kind)
          assert.ok(sprites.length)
          assert.equal(sprites.at(-1).meta.heading,heading)
          poses.add(sprites.at(-1).meta.pose)
        }
      }
      assert.ok(poses.size>=2,'missing motion for '+kind+' heading '+heading)
    }
  })

  test(kind+' locks its wind-up, attacks once at halfway, can be dodged and blocked',()=>{
    for(const fps of [30,60,120]){
      for(const mode of ['hit','block','out-of-range','sidestep']){
        const s=setup('corpse')
        s.soulTimer=Infinity
        if(mode==='block')s.buffs.shield=1.6
        const e=addEnemy(s,kind,enemyStats[kind][2]+8,0)
        const hp=s.hp
        frame(s,fps)
        assert.equal(s.hp,hp)
        assert.equal(e.heading,4)
        assert.ok(e.attack>0 && e.attack<.5)
        const start=render(s).all('beast:'+kind).at(-1)
        if(mode==='out-of-range')s.player.x-=80
        if(mode==='sidestep'){
          s.player.x=e.x
          s.player.y=e.y+e.radius+5
        }
        let seenImpact=false
        let damageTicks=0
        for(let i=0;i<fps && e.attack>0;i++){
          const prev=e.attack
          const before=s.hp
          frame(s,fps)
          assert.equal(e.heading,4,'heading should stay locked through strike')
          if(e.attack>=.5 && prev<.5){
            seenImpact=true
            const impact=render(s).all('beast:'+kind).at(-1)
            assert.ok(impact.meta.pose!==start.meta.pose || distance(start,impact)>2,'no visible attack')
          }
          if(before>s.hp){
            damageTicks++
            assert.ok(prev<.5 && e.attack>=.5)
            s.player.invuln=0 // rule out the player cooldown masking repeated strikes
          }
        }
        assert.equal(e.attack,0)
        assert.ok(seenImpact)
        assert.equal(damageTicks,mode==='hit'?1:0)
        assert.equal(s.hp,hp-(mode==='hit'?e.damage:0))
      }
    }
  })

  test(kind+' takes a directional hit, recovers and dies exactly once, leaving no live target',()=>{
    const s=setup('poison')
    s.poisonTimer=0
    const e=addEnemy(s,kind,50,0,{hp:3})
    const tag='beast:'+kind
    const moving=render(s).all(tag).at(-1)
    frame(s)
    assert.equal(e.hp,1)
    close(e.hitFlash,.16)
    close(e.hitX,1)
    close(e.hitY,0)
    assert.equal(e.heading,4)
    const x=e.x
    const hits=[]
    for(let i=0;i<10;i++){
      const mark=render(s).all(tag).at(-1)
      hits.push(mark)
      frame(s)
      if(i===0)close(e.x,x)
      if(i===1)assert.equal(e.x<x,kind==='demon','boss should recover earlier')
    }
    assert.ok(hits.some(m=>m.meta.pose!==moving.meta.pose || Math.abs(m.x-x)>1 || m.meta.alpha<.99))
    assert.ok(e.x<x)
    close(e.hitFlash,0)
    s.poisonTimer=0
    frame(s)
    assert.equal(s.enemies.length,0)
    assert.equal(s.kills,1)
    assert.equal(s.deaths.length,1)
    const d=s.deaths[0]
    assert.equal(d.kind,kind)
    close(d.x,e.x); close(d.y,e.y)
    close(d.progress,0)
    close(Math.hypot(d.hitX,d.hitY),1)
    assert.equal(d.heading,e.heading)
    assert.ok(s.orbs.length>0)
    s.orbs=[]; s.drops=[]
    const hp=s.hp
    s.player.x=e.x
    s.player.y=e.y
    let shown=0
    let life=0
    while(s.deaths.length && life<60){
      const view=render(s)
      if(view.all(tag).length)shown++
      const progress=d.progress
      frame(s)
      assert.ok(d.progress>progress)
      assert.equal(s.kills,1)
      life++
    }
    assert.ok(shown>2,'no death animation for '+kind)
    assert.ok(life>20 && life<=42)
    assert.equal(s.deaths.length,0)
    assert.equal(s.hp,hp)
    assert.equal(s.orbs.length,0)
    assert.equal(render(s).all(tag).length,0)
  })
}

test('simultaneous kills are all counted despite the cap on visible death animations',()=>seeded(()=>{
  const s=setup('poison')
  s.poisonTimer=0
  s.levels.spiritPattern=4
  for(let i=0;i<60;i++)addEnemy(s,kinds[i%4],85+i%6,i%7,{hp:1})
  frame(s)
  assert.equal(s.kills,60)
  assert.equal(s.enemies.length,0)
  assert.equal(s.deaths.length,20)
  assert.ok(s.orbs.length>=60)
  assert.ok(s.particles.length<=140)
  s.status='paused'
  const before=structuredClone(s.deaths)
  for(let i=0;i<50;i++)frame(s)
  assert.deepEqual(s.deaths,before)
  s.status='playing'
  for(let i=0;i<50;i++)frame(s)
  assert.equal(s.deaths.length,0)
  assert.equal(s.kills,60)
}))

test('poison tick outside the aura still produces hit direction and a single death',()=>{
  const s=setup('poison')
  s.levels.viperPoison=1
  s.poisonTimer=0
  const e=addEnemy(s,'spider',51,0,{hp:9})
  frame(s)
  assert.ok(e.poisonTime>0 && e.hp>0 && e.hp<9)
  e.x=s.player.x+210
  e.y=s.player.y-30
  advance(s,()=>s.deaths.length===1,100)
  assert.equal(s.kills,1)
  const d=s.deaths[0]
  assert.ok(distance(d,s.player)>getPoisonRadius(s)+d.radius)
  assert.ok(d.hitX>.9 && d.hitY<0)
  assert.equal(s.enemies.length,0)
  assert.ok(s.floats.some(f=>f.text==='毒'))
})


test('radial sword aligns collision and art from hilt to tip in all directions with multiple swords and giant sword levels',()=>{
  for(const giantSword of [0,1,4]){
    for(const count of [1,2,5]){
      const s=setup('sword')
      s.levels.giantSword=giantSword
      for(let i=1;i<count;i++)applyUpgrade(s,'gengArray')
      const length=getSwordLength(s)
      const radius=getSwordRadius(s)
      s.player.x+=4135.25
      s.player.y-=2701.75
      for(const [heading,[ux,uy]] of octants.entries()){
        s.swordSpin=heading*Math.PI/4 - 2.6/60
        s.enemies=[]
        for(const sword of s.swords)sword.hitTimes={}
        const at=d=>addEnemy(s,'wolf',d*ux,d*uy,{speed:0,hp:1000,maxHp:1000})
        const hilt=at(radius-length/2)
        const center=at(radius)
        const tip=at(radius+length/2+9)
        const miss=at(radius+length/2+17)
        frame(s)
        const view=render(s)
        const blades=view.all('blade')
        assert.equal(blades.length,count)
        for(const [i,b] of blades.entries()){
          const angle=(heading*Math.PI/4+i*2*Math.PI/count)
          close(b.meta.length,length)
          close(Math.cos(b.meta.angle),Math.cos(angle))
          close(Math.sin(b.meta.angle),Math.sin(angle))
          close(b.x,CX+radius*Math.cos(angle))
          close(b.y,CY+radius*Math.sin(angle))
        }
        const dmg=Math.round(11*(1+giantSword*.15))
        for(const e of [hilt,center,tip]){
          close(s.swords[0].hitTimes[e.id],s.time)
          assert.ok(e.hp<=1000-dmg)
          if(count===1)assert.equal(e.hp,1000-dmg,'blade plus body sweep hit twice')
        }
        close(miss.hp,1000)
        assert.equal(s.swords[0].hitTimes[miss.id],undefined)
        const old=tip.hp
        frame(s)
        close(tip.hp,old)
      }
    }
  }
})

test('all six sword intent levels strengthen damage and yellow lightning, with no lightning at base',()=>{
  const s=setup('sword')
  let count=0,width=0,damage=0
  for(let i=0;i<=6;i++){
    s.swordSpin=-2.6/60
    if(i)applyUpgrade(s,'swordIntent')
    const e=addEnemy(s,'wolf',52,0,{speed:0,hp:100,maxHp:100})
    frame(s)
    const view=render(s)
    const arcs=view.all('lightning')
    assert.ok(100-e.hp>damage)
    damage=100-e.hp
    if(i===0){assert.equal(arcs.length,0);continue}
    assert.equal(arcs.length,1)
    const a=view.at('lightning',CX+getSwordRadius(s),CY)
    assert.ok(a.meta.points.length>count)
    assert.ok(a.meta.width>width)
    count=a.meta.points.length
    width=a.meta.width
    s.time+=0.16
    assert.notDeepEqual(render(s).all('lightning')[0].meta.points,a.meta.points)
  }
  for(let i=1;i<5;i++)applyUpgrade(s,'gengArray')
  frame(s)
  assert.equal(render(s).all('lightning').length,5)
})

test('multiple swords and body sweep cannot duplicate one death or loot',()=>seeded(()=>{
  const s=setup('sword')
  for(let i=0;i<4;i++)applyUpgrade(s,'gengArray')
  addEnemy(s,'demon',18,0,{hp:1})
  frame(s)
  assert.equal(s.kills,1)
  assert.equal(s.deaths.length,1)
  assert.equal(s.enemies.length,0)
  assert.equal(s.orbs.length+s.spiritStones/5,6)
  assert.equal(s.drops.length+Number(!!s.lastDrop),1)
  assert.equal(s.hp,100)
}))

test('poison mist has staggered phases, non-opaque centers, a stable outer range and matching damage',()=>{
  for (const hot of [false,true]){
    for(const level of [0,2,4]){
      const s=setup('poison')
      s.levels.spiritPattern=level
      if(hot)s.buffs.poisonBurst=4
      s.poisonTimer=0
      const radius=getPoisonRadius(s)
      const hit=addEnemy(s,'wolf',radius+11,0,{speed:0})
      const miss=addEnemy(s,'wolf',radius+13,0,{speed:0})
      frame(s)
      assert.ok(hit.hp<hit.maxHp)
      assert.equal(miss.hp,miss.maxHp)
      const c=render(s)
      c.at('arc:'+radius,CX,CY)
      const clouds=c.all('fx:mist')
      assert.ok(clouds.length>=3)
      assert.ok(new Set(clouds.map(m=>m.meta.phase)).size>=3)
      for(const cloud of clouds){
        assert.ok(distance(cloud,s.player)<radius)
        assert.ok(cloud.meta.alpha>=0 && cloud.meta.alpha<1)
      }
      for(let i=0;i<10;i++)frame(s)
      assert.notDeepEqual(clouds,render(s).all('fx:mist'))
      render(s,false)
    }
  }
})

test('soul attack targets all eight directions, animates in flight, hits once and disappears',()=>{
  for(const [dx,dy] of octants){
    const s=setup('corpse')
    s.soulTimer=0
    const e=addEnemy(s,'wolf',dx*149,dy*149,{speed:0})
    frame(s)
    s.soulTimer=Infinity
    assert.equal(s.souls.length,1)
    const soul=s.souls[0]
    assert.equal(soul.targetId,e.id)
    const phases=new Set()
    const life=soul.life
    for(let i=0;i<90 && s.souls.length;i++){
      const view=render(s)
      const casts=view.all('fx:soul')
      assert.equal(casts.length,1)
      const mark=casts[0]
      phases.add(Math.round(mark.meta.phase*24))
      assert.ok(distance(mark,soul)<30)
      assert.ok(mark.meta.alpha>0)
      if(i%8===0)render(s,false)
      frame(s)
    }
    assert.ok(phases.size>=4)
    assert.ok(soul.life<life)
    assert.equal(s.souls.length,0)
    assert.equal(render(s).all('fx:soul').length,0)
    assert.equal(e.hp,e.maxHp-8)
    close(Math.hypot(e.hitX,e.hitY),1)
    assert.ok(e.hitX*dx+e.hitY*dy>.9)
  }
})

test('summon enters from smoke, faces and strikes targets on both sides, fades and expires',()=>seeded(()=>{
  for(const direction of [-1,1]){
    const s=setup('corpse')
    s.soulTimer=Infinity
    s.levels.corpseRefining=2
    s.minionTimer=0
    frame(s)
    s.minionTimer=Infinity
    assert.equal(s.minions.length,1)
    const m=s.minions[0]
    assert.ok(m.maxLife>=m.life && m.life>8)
    const start=render(s).all('fx:imp')[0]
    assert.ok(start.meta.phase<.23)
    const e=addEnemy(s,'wolf',direction*126,0,{speed:0,hp:80,maxHp:80})
    advance(s,()=>m.strike>0,150)
    assert.equal(m.facing,direction)
    assert.equal(e.hp,80-m.damage)
    const hit=render(s).all('fx:imp')[0]
    assert.ok(hit.meta.phase>start.meta.phase)
    assert.ok(distance(hit,m)<12)
    assert.ok(hit.meta.alpha>.95)
    render(s,false)
    for(let i=0;i<18;i++)frame(s)
    assert.equal(m.strike,0)
    assert.equal(e.hp,80-m.damage)
    s.enemies=[]
    const dist=distance(m,s.player)
    for(let i=0;i<24;i++)frame(s)
    assert.ok(distance(m,s.player)<dist,'returning summon')
    m.life=.14
    const end=render(s).all('fx:imp')[0]
    assert.ok(end.meta.phase>hit.meta.phase)
    assert.ok(end.meta.alpha<hit.meta.alpha)
    advance(s,()=>s.minions.length===0,10)
    assert.equal(render(s).all('fx:imp').length,0)
  }
}))

test('no post-mortem damage or stale soul targets during overlapping attack and death',()=>{
  const s=setup('corpse')
  s.soulTimer=Infinity
  const e=addEnemy(s,'wolf',19,0,{hp:1})
  e.attack=.4
  for(let i=0;i<4;i++)s.souls.push({id:s.nextId++,x:e.x,y:e.y,vx:185,vy:0,targetId:e.id,life:1.2,damage:10})
  frame(s)
  assert.equal(s.kills,1)
  assert.equal(s.enemies.length,0)
  assert.equal(s.deaths.length,1)
  for(let i=0;i<60;i++){
    if(s.status==='levelup')applyUpgrade(s,s.upgrades[0].id)
    frame(s)
  }
  assert.equal(s.kills,1)
  assert.equal(s.deaths.length,0)
  assert.equal(s.hp,s.maxHp)
})

test('rendering is deterministic and does not mutate combat or advance RNG',()=>seeded(()=>{
  for(const path of schools){
    const s=setup(path,true)
    s.levels.swordIntent=5
    s.levels.ghostBanner=1
    s.levels.corpseRefining=2
    s.minionTimer=s.bannerTimer=s.soulTimer=0
    s.buffs.haste=5
    for(let i=0;i<5;i++)addEnemy(s,kinds[i],i*48-96,59)
    for(let i=0;i<10;i++)frame(s)
    const before=structuredClone(s)
    const prev=Math.random
    try{
      Math.random=()=>assert.fail('unexpected random in drawGame')
      for(const mode of [true,false,{}]){
        const view=render(s,mode)
        for (const key of ['ground','object','walker','fx:mist','fx:soul','fx:imp','lightning']) {
          assert.deepEqual(view.all(key),render(s,mode).all(key))
        }
      }
    }finally{Math.random=prev}
    assert.deepEqual(s,before)
  }
}))


test('all 5 enemy families use 8 directions and separate movement, wind-up, impact, hurt and death frames',()=>{
  const combinations=new Set()
  for(const kind of kinds){
    for(const [heading,[vx,vy]] of octants.entries()){
      const s=setup('corpse')
      const tag='beast:'+kind
      const e=addEnemy(s,kind,-vx*97,-vy*97,{heading})
      function visibleFrames(){
        const sprites=render(s).all(tag)
        for(const sprite of sprites){
          const {pose,heading:actual}=sprite.meta
          assert.equal(actual,heading)
          assert.ok(Number.isInteger(pose) && pose>=0 && pose<8)
          combinations.add(kind+':'+heading+':'+pose)
        }
        return sprites.map(o=>o.meta.pose)
      }
      const movement=new Set()
      for(const step of [.05,.27,.55,.8]){e.stride=step; for(const pose of visibleFrames())movement.add(pose)}
      assert.deepEqual(movement,new Set([0,1]))
      e.attack=.21
      assert.ok(visibleFrames().includes(2))
      e.attack=.54
      assert.ok(visibleFrames().includes(3))
      e.attack=0
      e.hitX=vx; e.hitY=vy
      e.hitFlash=.14
      assert.ok(visibleFrames().includes(4))
      s.enemies=[]
      s.deaths=[{...e,progress:0}]
      const end=new Set()
      for(let n=0;n<20;n++){
        s.deaths[0].progress=n/20
        for(const pose of visibleFrames())end.add(pose)
        if(n%6===0)render(s,false)
      }
      for(const id of [5,6,7])assert.ok(end.has(id),'missing death frame '+id)
    }
  }
  assert.equal(combinations.size,5*8*8)
})

test('summoned ghosts cannot deal an invisible hit during appearance or disappearance',()=>seeded(()=>{
  const s=setup('corpse')
  s.soulTimer=Infinity
  s.levels.corpseRefining=1
  s.minionTimer=0
  frame(s)
  const m=s.minions[0]
  const e=addEnemy(s,'wolf',m.x-s.player.x+Math.sign(m.x-s.player.x)*17,m.y-s.player.y,{speed:0})
  for(let i=0;i<17;i++)frame(s)
  assert.equal(m.strike,0)
  assert.equal(e.hp,e.maxHp)
  advance(s,()=>m.strike>0,8)
  const loss=e.maxHp-e.hp
  close(loss,m.damage)
  m.life=.6
  m.attackCd=0
  for(let i=0;i<40;i++)frame(s)
  assert.equal(s.minions.length,0)
  assert.equal(e.hp,e.maxHp-loss)
}))

test('player can actively evade locked attacks by flying away without a teleport or charm',()=>{
  for(const kind of kinds){
    for(const [heading,[dx,dy]] of octants.entries()){
      const s=setup('corpse')
      s.soulTimer=Infinity
      const offset=enemyStats[kind][2]+12
      const e=addEnemy(s,kind,-dx*offset,-dy*offset)
      frame(s)
      assert.equal(e.heading,heading)
      assert.ok(e.attack>0 && e.attack<.5)
      swipe(s,heading,51)
      assert.equal(s.hp,s.maxHp)
      assert.ok(distance(e,s.player)>50)
    }
  }
})

test('lightness charm is frame-rate independent at 30, 60, 90 and 120 Hz',()=>{
  for(const fps of [30,60,90,120]){
    const s=setup()
    s.drops=[{id:s.nextId++,kind:'windCharm',life:5,x:CX,y:CY}]
    frame(s,fps)
    setStickEnd(s)
    setStickStart(s,30,100)
    for(let i=1;i<=fps*6;i++){
      motion(s,46,0)
      frame(s,fps)
      if(i%fps===0){
        close(s.buffs.haste,6-i/fps)
        assert.equal(getHudSnapshot(s).hasteLeft,6-i/fps)
      }
    }
    close(s.player.x,CX+108*6*1.45)
    assert.equal(s.buffs.haste,0)
    const x0=s.player.x
    setStickMove(s,s.stick.curX+5,100)
    frame(s,fps)
    close(s.player.x,x0+108/fps)
  }
})

test('off-screen boss and enemy death effects remain anchored in the world and consume no extra hit',()=>{
  const s=setup('corpse')
  s.soulTimer=Infinity
  const e=addEnemy(s,'demon',120,0,{hp:1,speed:0})
  s.souls.push({id:s.nextId++,x:e.x,y:e.y,vx:160,vy:0,targetId:e.id,life:2,damage:10})
  frame(s)
  const before=render(s).all('beast:demon').at(-1)
  assert.ok(before)
  s.player.x+=60
  s.player.y-=42
  const after=render(s).all('beast:demon').at(-1)
  close(after.x,before.x-60)
  close(after.y,before.y+42)
  s.player.x+=1400
  assert.equal(render(s).all('beast:demon').length,0)
  assert.equal(s.kills,1)
  startGame(s,'poison')
  assert.equal(s.deaths.length,0)
})

test('wind charm enables the correct mount or cloud for each school in all directions',()=>{
  for(const path of schools){
    for(const [heading,[dx,dy]] of octants.entries()){
      const s=setup(path)
      const p=s.player
      motion(s,44*dx,44*dy)
      frame(s)
      assert.equal(p.heading,heading)
      const normal=render(s)
      s.buffs.haste=5.2
      const fast=render(s)
      const key=path==='sword'?'blade':path==='poison'?'fx:mist':'fx:rug'
      const sort=view=>view.all(key)
      assert.ok(sort(fast).length>sort(normal).length,'missing '+path+' mount')
      assert.ok(sort(fast).some(mark=>Math.abs(mark.x-CX)<38 && mark.y>CY+9 && mark.y<CY+44))
      assert.equal(fast.all('walker').length,1)
      assert.equal(fast.all('walker')[0].meta.heading,heading)
      render(s,false)
      setStickEnd(s)
      assert.equal(render(s).all(key).length,sort(fast).length)
      s.buffs.haste=.01
      frame(s)
      assert.equal(render(s).all(key).length,sort(normal).length)
    }
  }
})

// Sustained combat. Elevated health and deterministic upgrade choices isolate state
// validity from player skill; no real-time rendering or frame-rate claims follow.
for(const path of schools){
  test(path+' long replay: 7200 frames, upgraded abilities, bounded entity counts and finite coordinates',()=>seeded(()=>{
    const s=setup(path,true)
    s.maxHp=s.hp=1000000
    s.spawnTimer=0
    s.bossTimer=2
    s.dropTimer=1.4
    if(path==='sword'){
      for(let i=0;i<4;i++)applyUpgrade(s,'gengArray')
      s.levels.swordIntent=6
      s.levels.giantSword=4
    }else if(path==='poison'){
      s.levels.viperPoison=4
      s.levels.spiritPattern=4
      s.levels.myriadPoison=4
    }else{
      s.levels.soulFire=4
      s.levels.ghostBanner=4
      s.levels.corpseRefining=4
      s.levels.soulCapture=4
    }
    const visited=new Set()
    let seenDeath=false
    for(let i=0;i<7200;i++){
      if(s.status==='levelup')applyUpgrade(s,s.upgrades[0].id)
      assert.equal(s.status,'playing')
      if(!s.stick.active)setStickStart(s,150,350,3)
      const a=i/42
      motion(s,80*Math.cos(a),80*Math.sin(a))
      if(i%600===0)s.drops.push({x:s.player.x,y:s.player.y,id:s.nextId++,kind:'windCharm',life:10})
      frame(s)
      for(const e of s.enemies)visited.add(e.kind)
      if(s.deaths.length)seenDeath=true
      assert.ok(s.enemies.length<=80 && s.orbs.length<=256 && s.deaths.length<=20)
      assert.ok(s.particles.length<=140 && s.floats.length<=26)
      if(i%24===0){
        for(const group of ['enemies','deaths','particles','orbs','souls','minions','banners','floats','drops']){
          for(const o of s[group]){
            assert.ok(Number.isFinite(o.x) && Number.isFinite(o.y),group+' coordinates')
            for (const [key,value] of Object.entries(o)) {
              if(typeof value==='number')assert.ok(Number.isFinite(value),group+'.'+key)
            }
          }
        }
        const ids=new Set(s.enemies.map(e=>String(e.id)))
        for(const sword of s.swords){
          for(const key of Object.keys(sword.hitTimes)){
            assert.ok(key==='-1' || ids.has(key),'stale sword contact')
          }
        }
        const v=render(s)
        assert.equal(v.all('walker').length,1)
        if(i%120===0)render(s,false)
      }
    }
    assert.equal(visited.size,5)
    assert.ok(seenDeath && s.kills>20)
    close(s.time,120)
  }))
}

test('first refining upgrade summons immediately and preserves the normal next cooldown',()=>{
  const s=setup('corpse')
  s.status='levelup'
  applyUpgrade(s,'corpseRefining')
  frame(s)
  assert.equal(s.minions.length,1)
  assert.ok(s.minionTimer>6)
  for(let i=0;i<120;i++)frame(s)
  assert.equal(s.minions.length,1)
  assert.equal(s.floats.filter(f=>f.text==='炼尸').length,0)
})

test('player damage and enemy impacts use separate labels, with flash anchored on contact',()=>{
  const s=setup('poison')
  const e=addEnemy(s,'wolf',-12,0)
  e.attack=0.495
  e.heading=0
  s.poisonTimer=0
  frame(s)
  const hit=s.floats.find(f=>f.impact)
  const hurt=s.floats.find(f=>f.text.startsWith('-'))
  assert.ok(hit && hurt)
  assert.ok(hurt.x-hit.x>44)
  close(hit.impact.x,e.x)
  close(hit.impact.y,e.y)
})
test('malformed coordinates cannot poison the active joystick or the next gesture',()=>{
  const s=setup('corpse')
  setStickEnd(s)
  setStickStart(s,Number.NaN,210,1)
  setStickStart(s,88,-Infinity,2)
  assert.equal(s.stick.active,false)
  for(const ratio of [0,-2,NaN,Infinity]){
    anchor(s,221.5,434,2,ratio)
    assert.equal(s.stick.scaleY,1)
    motion(s,0,-44)
    frame(s)
    const spot=s.player.y
    setStickMove(s,NaN,10)
    setStickMove(s,130,Infinity)
    frame(s)
    close(s.player.y,spot-1.8)
    close(s.player.x,CX)
    render(s).at('arc:13',221.5,398)
    setStickEnd(s)
    close(s.stick.originX,s.stick.curX)
    close(s.stick.originY,s.stick.curY)
  }
})
for (const path of schools) {
  test(path+' casts, recoils, falls, and clears visual timers on replay',()=>{
    const s=setup(path)
    setStickEnd(s)
    s.soulTimer=0 // Trigger the first cast without waiting through the spawn delay.
    const pose=()=>render(s).all('walker')[0].meta.pose
    const foe=addEnemy(s,'demon',16,0,{hp:1000,maxHp:1000,attack:0.01,heading:4})
    frame(s)
    assert.equal(pose(),4)
    advance(s,()=>s.player.castLeft<=0.15)
    assert.equal(pose(),5)
    foe.attack=0.499
    frame(s)
    assert.equal(pose(),6)
    assert.equal(s.player.castLeft,0)
    s.player.invuln=0
    s.hp=1
    foe.attack=0.499
    frame(s)
    assert.equal(s.status,'gameover')
    assert.equal(pose(),6)
    const time=s.time
    s.player.fallLeft=0.25
    frame(s)
    assert.equal(time,s.time)
    assert.equal(pose(),7)
    startGame(s,path)
    assert.equal(s.player.fallLeft,0)
    assert.equal(s.player.castLeft,0)
    assert.ok(pose()<4)
  })
}

const { flightPose } = await import('../mojuan-xiuxian/src/game/motion.ts')
test('hover keeps the robe gathered, launch and haste extend it, cruise uses the intermediate poses', () => {
  const cycle = (age, moving, fast) => [0,1,2,3,4].map(i => flightPose(age,i*Math.PI/2,moving,fast))
  assert.deepEqual(cycle(0,false,false), [0,0,0,0,0])
  assert.equal(flightPose(.1,0,true,false),1)
  assert.equal(flightPose(.2,0,true,false),2)
  assert.deepEqual(cycle(1,true,false), [1,1,3,3,1])
  assert.deepEqual(cycle(1,true,true), [1,2,3,3,1])
})
test('haste accelerates distance-based flight and pause freezes it', () => {
  const normal = setup(), fast = setup()
  fast.buffs.haste = 4
  for (const s of [normal,fast]) {
    setStickMove(s,90,100)
    frame(s)
  }
  assert.ok(fast.player.walkPhase > normal.player.walkPhase && normal.player.walkPhase > 0)
  const before = [fast.time, fast.player.walkPhase]
  fast.status = 'paused'
  frame(fast)
  assert.deepEqual([fast.time, fast.player.walkPhase], before)
})
test('post example uses immersive rendering and leaves launch URL to the platform', async () => {
  const { readFileSync } = await import('node:fs')
  const file = new URL('../mojuan-xiuxian/feed/feed-card.example.json', import.meta.url)
  const card = JSON.parse(readFileSync(file, 'utf8'))
  assert.deepEqual([card.TemplateType,card.TemplateStyleType,card.CardRenderMode], [5,6,1])
  assert.equal(card.ContentInfoList[0].PageURL,'')
  for (const key of ['BgmConfig','CardBackgroundUrl','RecommendReasonPrefix','RecommendReasonSuffix']) {
    assert.ok(!(key in card))
  }
})
