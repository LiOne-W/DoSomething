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

const v2 = await import('../mojuan-xiuxian/src/game/engine.ts')
const {loadAtlas} = await import('../mojuan-xiuxian/src/game/art.ts')
const images=[]
let atlas
const textures=loadAtlas({createImage:()=>{const img={};images.push(img);return img}},x=>{atlas=x})
for(const size of [576,1536,2016,1920]){
  const im=images.shift()
  im.width=size;im.height=size===1920?2032:size
  im.onload()
}
assert.equal(atlas.meadow?.width,1536)
assert.equal(atlas.scenery?.width,2016)
const origRandom=Math.random
function scenario(api,school,graphics){
 let seed=33
 Math.random=()=>((seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 let saves=0,calls=0,images=0,max=0
 const gradient={addColorStop(){}}
 const fake=new Proxy({},{
   get(t,p){
      if(p in t)return t[p]
      return t[p]=(...args)=>{
       calls++
       if(p==='drawImage') images++
       if(p==='save')saves++
       if(p==='restore')saves--
       for(const a of args) if(typeof a==='number')assert(Number.isFinite(a))
       return gradient
      }
   }
 })
 let state=v2.createGameState()
 v2.startGame(state,school)
 for(let i=0;i<180;i++){
    v2.updateGame(state,1000/60)
    api.drawGame(fake,state,graphics)
    assert.equal(saves,0)
 }
 const avg = +(calls / 180).toFixed(2)
 const used=images
 calls=images=0
 const dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
 for(let i=180;i<3600;i++) {
    if(state.status==='levelup') v2.applyUpgrade(state,state.upgrades[0].id)
    if(state.status==='gameover')v2.startGame(state,school)
    if(!state.stick.active)v2.setStickStart(state,120,260)
    const [x,y]=dirs[(Math.floor(i/150))%8]
    v2.setStickMove(state,state.stick.originX+x*40,state.stick.originY+y*40)
    v2.updateGame(state,1000/60)
    const before=images
    api.drawGame(fake,state,graphics)
    max=Math.max(max,images-before)
    assert.equal(saves,0)
 }
 Math.random=origRandom
 return {avg, used,moveCalls:+(calls/3420).toFixed(2),moveImages:+(images/3420).toFixed(2),max}
}
for(const school of ['sword','poison','corpse']){
 textures.select(school)
 const img = images.shift()
 img.width=1280
 img.height=800
 img.onload()
 if(school!=='sword'){
   const mist=images.shift();mist.width=768;mist.height=576;mist.onload()
 }
 if(school==='corpse'){
   const ghosts=images.shift();ghosts.width=1152;ghosts.height=912;ghosts.onload()
 }
 if (!atlas.treasure) {
   const treasure=images.shift()
   treasure.width=treasure.height=384
   treasure.onload()
 }
 assert(atlas.treasure)
 const now=scenario(v2,school,atlas)
 assert(now.used>=180)
 console.log({school,now})
}
console.log('ok')
