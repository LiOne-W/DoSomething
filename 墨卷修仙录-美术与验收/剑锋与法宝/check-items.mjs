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
const { loadAtlas, manualTile, MANUALS }=await import('../../mojuan-xiuxian/src/game/art.ts')
const { drawLoot }=await import('../../mojuan-xiuxian/src/game/new-effects.ts')
const { createGameState, startGame, getHudSnapshot, DROP_INFO }=await import('../../mojuan-xiuxian/src/game/engine.ts')
const loot = ['elixir','foundationPill','corePill','talisman','windCharm','spiritStone','swordStone','poisonSac','soulCrystal']
const skills = ['giantSword','gengArray','swordIntent',null,'viperPoison','spiritPattern','myriadPoison',null,'corpseRefining','ghostBanner','soulFire','soulCapture','elephantArmor','dayan','windRiding','spiritSense']
test('All 14 techniques point at the right item, including pause and end-of-run summaries',()=>{
  const s=createGameState()
  startGame(s,'sword')
  const ids=Object.keys(manualTile)
  assert.equal(ids.length,14)
  for(const id of ids){
    assert(id in s.levels)
    s.levels[id]=2
    assert.equal(manualTile[id],skills.indexOf(id))
  }
  assert.match(MANUALS,/\.webp$/)
  for(const status of ['paused','gameover']){
    s.status=status
    const {learned}=getHudSnapshot(s)
    assert.equal(learned.length,14)
    const cells=new Set()
    for(const {option,level} of learned){
      assert.equal(level,2)
      assert.equal(skills[manualTile[option.id]],option.id)
      assert.equal(option.path,['sword','poison','corpse','common'][Math.floor(manualTile[option.id]/4)])
      assert.ok(option.title&&option.icon)
      cells.add(manualTile[option.id])
    }
    assert.equal(cells.size,14)
  }
})
test('Drop atlas is deferred until play, rejects bad dimensions, reused after selection and detached on release',()=>{
 const images=[]
 let art={}
 const res=loadAtlas({createImage(){ const img={}; images.push(img);return img }},a=>{art=a})
 assert.equal(images.length,4)
 res.select('sword')
 const first=images.at(-1)
 Object.assign(first,{width:384,height:380})
 first.onload()
 assert.equal(art.treasure,undefined)
 res.select('poison')
 assert.equal(first.onload,null)
 const second=images.at(-1)
 assert.equal(first.src,second.src)
 Object.assign(second,{width:384,height:384})
 second.onload()
 assert.equal(art.treasure,second)
 res.select('corpse')
 assert.equal(art.treasure,second)
 assert.equal(images.filter(i=>i.src===first.src).length,2)
 res.release()
 for(const i of images) assert.equal(i.onload,null)
})
for(const [i,kind] of loot.entries()) test('treasure sprite, fallback, lifetime and culling: '+kind,()=>{
 const state=createGameState()
 startGame(state,'sword')
 assert.deepEqual(Object.keys(DROP_INFO).sort(),loot.slice().sort())
 const x=state.player.x+85,y=state.player.y+60
 state.drops=[{id:1,kind,x,y,life:16},{id:2,kind,x:x+500,y,life:10}]
 const calls=[],stack=[],sheet={}
 const c=new Proxy({globalAlpha:1,
   save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
   drawImage(...args){calls.push({args,opacity:this.globalAlpha})}
 },{get:(t,p)=>t[p]??(()=>{})})
 const before=JSON.stringify(state.drops)
 drawLoot(c,state,180,360)
 assert.equal(calls.length,0)
 assert.equal(stack.length,0)
 drawLoot(c,state,180,360,sheet)
 assert.equal(calls.length,1)
 assert.equal(calls[0].opacity,1)
 const [image,sx,sy,w,h,dx,dy,dw,dh]=calls[0].args
 assert.equal(image,sheet)
 assert.deepEqual([sx,sy,w,h],[i%3*128,Math.floor(i/3)*128,128,128])
 assert.equal(dx,-dw/2); assert.equal(dy,-dh/2)
 assert.equal(dw,dh);assert(dw>=22&&dw<=32)
 assert.equal(before,JSON.stringify(state.drops))
 state.drops[0].life=1
 drawLoot(c,state,180,360,sheet)
 assert.equal(calls.length,2)
 assert(calls[1].opacity<1&&calls[1].opacity>.3)
 assert.equal(c.globalAlpha,1)
 assert.equal(stack.length,0)
})

