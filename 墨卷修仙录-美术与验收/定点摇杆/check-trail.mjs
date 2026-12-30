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
const { drawSwordOrbit, getSwordLength, getSwordRadius } = await import('../../mojuan-xiuxian/src/game/new-effects.ts')
const { createGameState, startGame } = await import('../../mojuan-xiuxian/src/game/engine.ts')
const tau = Math.PI*2
for(const count of [1,2,3,4,5,6,7]) for(const hot of [false,true]) test(count+' swords, burst='+hot,()=>{
  for(const giant of [0,6]) for(const level of [0,1,6]) for(const hit of [false,true]){
    const state=createGameState()
    startGame(state,'sword')
    state.time=2
    state.buffs.swordBurst=hot?1:0
    state.levels.giantSword=giant
    state.levels.swordIntent=level
    state.swords=Array.from({length:count},(_,i)=>({angle:i*tau/count+.7,hitTimes:hit?{'-1':2}:{}}))
    const saved=[], colors=[], spans=[]
    let bolts=0, blades=0
    const c=new Proxy({
      globalAlpha:1,
      save(){saved.push(this.globalAlpha)},
      restore(){this.globalAlpha=saved.pop()},
      arc(x,y,r,a,b){
        assert(r>0)
        if(!x&&!y&&b-a<tau) {
          assert(this.globalAlpha>0&&this.globalAlpha<=.48)
          spans.push(Math.abs(b-a))
        }
      },
      fill(){if(blades===0){assert(this.globalAlpha>0&&this.globalAlpha<=.48);colors.push(this.fillStyle)}},
      stroke(){if(this.strokeStyle==='#fff966'){assert.equal(this.globalAlpha,1);bolts++}}
    },{get:(obj,k)=>obj[k]??(()=>{})})
    drawSwordOrbit(c,state,(ctx,x,y,len,angle)=>{
      assert.equal(ctx.globalAlpha,1)
      assert.equal(angle,state.swords[blades++].angle)
      assert.equal(len,getSwordLength(state))
      assert.equal(x,state.player.x+getSwordRadius(state)*Math.cos(angle))
      assert.equal(y,state.player.y+getSwordRadius(state)*Math.sin(angle))
    })
    assert.equal(Math.max(...spans),Math.min(1.42,tau/count*.64))
    assert(colors.includes(hot?'#993e1b':'#0b494e'))
    assert.equal(c.globalAlpha,1)
    assert.equal(saved.length,0)
    assert.equal(blades,count)
    assert.equal(bolts,level>0?count:0)
  }
})
