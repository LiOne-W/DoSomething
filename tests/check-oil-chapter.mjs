import test from 'node:test'
import assert from 'node:assert/strict'
import controller from './oil-player.cjs'
import {registerHooks} from 'node:module'
import {existsSync} from 'node:fs'
registerHooks({resolve(specifier,context,next){
  if(specifier.startsWith('.') && context.parentURL){
    const url=new URL(specifier+'.ts',context.parentURL)
    if(existsSync(url))return next(url.href,context)
  }
  return next(specifier,context)
}})
const {createGameState,startGame,startOil,chooseOil,retryOil,updateGame,setStickStart,setStickMove,setStickEnd,applyUpgrade,getHudSnapshot}=await import('../mojuan-xiuxian/src/game/engine.ts')
const {OIL_BELLS}=await import('../mojuan-xiuxian/src/game/oil-boss.ts')
const paths=['sword','poison','corpse']
const auto=controller({setStickStart,setStickMove,setStickEnd},OIL_BELLS)
function build(s){
  const preferred={sword:['gengArray','sunder','insight'],poison:['viperPoison','spread','ward'],corpse:['ghostBanner','cross','breath']}
  applyUpgrade(s,preferred[s.path][s.level-2])
}
function seedRun(seed){
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}

function play(path,seed,run){
  const previous=Math.random
  try{
    seedRun(seed)
    const s=createGameState()
    startOil(s,path)
    return run(s)
  }finally{Math.random=previous}
}
function advance(s,fps,until,steer=auto){
  let frames=0
  while(!until(s) && frames++<220*fps){
    if(s.status==='levelup'){
      const before=s.time
      assert.equal(s.upgrades.length,3)
      assert.equal(new Set(s.upgrades.map(u=>u.id)).size,3)
      assert.ok(s.upgrades.every(u=>u.path===s.path || u.path==='common'))
      assert.equal(s.stick.active,false)
      updateGame(s,100)
      assert.equal(s.time,before)
      build(s)
    }
    if(s.status!=='playing')break
    steer(s)
    updateGame(s,1000/fps)
    if(Math.hypot(s.player.x-180,s.player.y-360)>156.001)assert.fail('escaped pit')
  }
  assert.ok(until(s),[s.path,s.time,s.status,s.oil.stage,s.oil.death].join(' '))
}

for(const path of paths)for(const fps of [30,60,120]){
  test(path+' full chapter, both endings at '+fps+' Hz',()=>{
    const times=[]
    for(let seed=1;seed<=10;seed++)play(path,seed,s=>{
      advance(s,fps,s=>s.oil.stage==='boss')
      assert.ok(s.oil.wick)
      assert.equal(s.level,4)
      assert.equal(s.oil.baskets,3)
      assert.equal(s.oil.boss.phase,'intro')
      const start=s.time,count=s.oil.skillCount
      assert.equal(s.oil.checkpoint,'boss')
      advance(s,fps,s=>s.status==='choice')
      assert.ok(s.oil.skillCount>count)
      assert.equal(s.oil.boss,null)
      assert.equal(s.stick.active,false)
      const seconds=s.time-start
      times.push(seconds)
      const when=s.time
      updateGame(s,1000)
      assert.equal(s.time,when)
      const fork=structuredClone(s)
      chooseOil(s,'pass')
      assert.equal(s.status,'ending')
      assert.equal(s.oil.baskets,0)
      assert.equal(s.oil.ending,'pass')
      chooseOil(fork,'save')
      chooseOil(fork,'pass')
      assert.equal(fork.oil.checkpoint,'guard')
      advance(fork,fps,s=>s.status==='ending')
      assert.ok(fork.time-when>=17.99)
      assert.equal(fork.oil.guardWave,3)
      assert.equal(fork.oil.ending,'save')
      assert.equal(fork.oil.baskets,2)
      assert.equal(fork.oil.guard,18)
      startGame(fork,path)
      assert.equal(getHudSnapshot(fork).oil,null)
      assert.deepEqual(fork.landscape,{current:0,previous:0,since:0})
      assert.equal(fork.bossTimer,42)
      assert.equal(fork.level,1)
    })
    times.sort((a,b)=>a-b)
    const median=(times[4]+times[5])/2
    console.log(path,fps,'median boss seconds',median.toFixed(1))
    assert.ok(median>=40 && median<=65)
  })
}
test('小次山的精英、流波夔的品阶与体型、任务和山景一致',()=>play('sword',1,s=>{
  assert.deepEqual(s.landscape,{current:2,previous:2,since:0})
  advance(s,60,s=>s.enemies.length>0)
  const normal=s.enemies[0]
  assert.equal(normal.rank,'common')
  advance(s,60,s=>s.oil.boss?.demo)
  assert.equal(s.landscape.current,2,'精英演示不应切入流波山')
  const elite=s.enemies[0]
  assert.equal(elite.rank,'elite')
  assert.ok(elite.radius>normal.radius)
  advance(s,60,s=>s.enemies.some(e=>e.kind==='corpse'))
  const ape=s.enemies.find(e=>e.kind==='corpse')
  assert.equal(s.landscape.current,2)
  assert.equal(ape.rank,'elite')
  assert.ok(ape.radius>normal.radius)
  advance(s,60,s=>s.oil.stage==='boss')
  const boss=s.enemies[0]
  assert.equal(boss.rank,'boss')
  assert.equal(s.landscape.previous,2)
  assert.equal(s.landscape.current,4)
  assert.ok(boss.radius>elite.radius)
  assert.equal(getHudSnapshot(s).oil.task,'击败流波夔')
  advance(s,60,s=>!!s.oil.boss?.thunder)
  const hud=getHudSnapshot(s).oil
  assert.equal(hud.danger,true)
  assert.match(hud.hint,/雷圈/)
  s.hp=0
  s.status='gameover'
  retryOil(s)
  assert.equal(s.oil.boss.thunder,null)
  assert.equal(s.enemies[0].rank,'boss')
  assert.equal(s.landscape.current,4)
}))

test('checkpoints restore a distinct run, keep options, do not charge another basket',()=>play('sword',1,s=>{
  const lose=()=>{
    s.status='gameover'
    s.hp=0
    s.oil.hitStop=false
    retryOil(s)
    assert.equal(s.status,'playing')
    assert.equal(s.oil.hitStop,false)
    assert.ok(s.hp>0)
    assert.equal(s.stick.active,false)
  }
  lose()
  assert.equal(s.time,0)
  assert.equal(s.landscape.current,2)
  advance(s,60,s=>s.oil.stage==='boss')
  const full=s.enemies[0].hp
  for(let i=0;i<2;i++){
    s.enemies[0].hp=2
    lose()
    assert.equal(s.enemies[0].hp,full)
    assert.equal(s.oil.baskets,3)
    assert.equal(s.levels.sunder,1)
  }
  advance(s,60,s=>s.status==='choice')
  assert.equal(s.landscape.current,2)
  chooseOil(s,'save')
  for(let i=0;i<2;i++){
    advance(s,60,s=>s.oil.guard>=1)
    const snap=s.oil.snapshot
    lose()
    assert.equal(s.landscape.current,2)
    assert.equal(s.oil.baskets,2)
    assert.equal(s.oil.guard,0)
    assert.equal(s.oil.defeated,0)
    assert.equal(s.oil.snapshot,snap)
    assert.ok(s.hp>=50)
  }
  s.player.y=490
  for(let i=0;i<45;i++)updateGame(s,1000/60)
  assert.equal(s.oil.guard,0)
  assert.equal(s.oil.guardWave,1)
  assert.equal(s.enemies.length,2)
  advance(s,60,s=>s.status==='ending')
}))
test('cannot idle to victory, repeat or import a foreign upgrade, or move a paused boss',()=>play('sword',9,s=>{
  advance(s,60,s=>s.status==='levelup')
  applyUpgrade(s,'soulFire')
  assert.equal(s.status,'levelup')
  applyUpgrade(s,'giantSword')
  applyUpgrade(s,'giantSword')
  assert.equal(s.levels.giantSword,1)
  advance(s,60,s=>s.oil.boss?.phase==='lock')
  setStickEnd(s)
  s.status='paused'
  const before=JSON.stringify(s)
  for(let i=0;i<40;i++)updateGame(s,20)
  assert.equal(JSON.stringify(s),before)
  play('poison',1,idle=>advance(idle,60,s=>s.status==='gameover',()=>{}))
}))
test('all chapter choices are actionable and only one can be taken per level',()=>{
  for(const path of paths)for(let idx=0;idx<3;idx++)play(path,idx+1,s=>{
    for(let level=2;level<=4;level++){
      advance(s,30,s=>s.status==='levelup')
      const opt=s.upgrades[idx]
      assert.ok(opt.detail && opt.tile>=0 && opt.tile<16)
      applyUpgrade(s,opt.id)
      assert.equal(s.levels[opt.id],1)
      assert.equal(getHudSnapshot(s).learned.length,level-1)
    }
  })
})
test('boss entrance does not cancel a held joystick, but checkpoint restores with no finger',()=>play('sword',2,s=>{
  advance(s,60,s=>s.time>=69.8)
  setStickEnd(s)
  setStickStart(s,50,400,17)
  setStickMove(s,95,400)
  advance(s,60,s=>s.oil.stage==='boss',()=>{})
  assert.equal(s.stick.touchId,17)
  const x=s.player.x
  updateGame(s,33)
  assert.ok(s.player.x>x)
  s.hp=0
  s.status='gameover'
  retryOil(s)
  assert.equal(s.stick.active,false)
  assert.equal(s.stick.touchId,null)
  assert.equal(s.player.walking,false)
}))
test('poison entry cannot be lost to the boss introduction',()=>play('poison',1,s=>{
  advance(s,60,s=>s.oil.stage==='boss')
  setStickEnd(s)
  const boss=s.enemies[0]
  while(s.oil.boss.phase==='intro'){
    assert.ok(!boss.enteredMist)
    assert.equal(boss.hp,boss.maxHp)
    updateGame(s,1000/60)
  }
  assert.ok(boss.enteredMist)
  assert.ok(boss.hp<boss.maxHp)
}))
test('first chapter cannot prime its upgrade deck or special moves in endless mode',()=>{
  const s=createGameState()
  startOil(s,'corpse')
  startGame(s,'poison')
  applyUpgrade(s,'sunder')
  assert.equal(s.levels.sunder,0)
  assert.equal(s.oil,null)
  assert.equal(s.bossTimer,42)
  chooseOil(s,'save')
  assert.equal(s.status,'playing')
})
