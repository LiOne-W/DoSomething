import assert from 'node:assert/strict'
import {test} from 'node:test'
import {existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
registerHooks({
  resolve(name, ctx, next) {
    if (name.startsWith('.') && ctx.parentURL) {
      const url=new URL(name+'.ts',ctx.parentURL)
      if (existsSync(url)) return next(url.href, ctx)
    }
    return next(name,ctx)
  }
})
const {ATLAS,loadAtlas}=await import('../../mojuan-xiuxian/src/game/art.ts')
const {getSwordLength,getSwordRadius,drawSwordOrbit}=await import('../../mojuan-xiuxian/src/game/new-effects.ts')
const {createGameState,startGame}=await import('../../mojuan-xiuxian/src/game/engine.ts')
const images=[]
let art
const atlas=loadAtlas({createImage(){const image={width:576,height:576};images.push(image);return image}},a=>art=a)
images.find(image=>image.src===ATLAS).onload()
const near=(a,b)=>assert(Math.abs(a-b)<1e-6, a+' != '+b)
const edge='#102f32'
for(const loaded of [true,false]) test(loaded?'atlas ink edge':'unloaded fallback ink edge', ()=>{
  for(let step=0; step<8; ++step) for(let level=0; level<7; ++level){
    const state=createGameState()
    startGame(state,'sword')
    state.levels.giantSword=level
    state.levels.swordIntent=6
    state.swords[0].angle=step*Math.PI/4
    const a=state.swords[0].angle, len=getSwordLength(state), r=getSwordRadius(state)
    const saved=[], events=[]
    const ctx=new Proxy({
      globalAlpha:1, angle:0, sx:1, sy:1, tx:0, ty:0,
      save(){saved.push({...this})},
      restore(){const top=saved.pop(); assert(top); Object.assign(this,top)},
      translate(x,y){this.tx+=x;this.ty+=y},
      scale(x,y){this.sx*=x;this.sy*=y},
      rotate(a){this.angle+=a},
      beginPath(){this.points=[]},
      moveTo(x,y){this.points.push([x,y])},
      lineTo(x,y){this.points.push([x,y])},
      stroke(){
        if(this.strokeStyle==='#fff966'){events.push('lightning');return}
        if(this.strokeStyle!==edge)return
        events.push('edge')
        near(this.tx,state.player.x+Math.cos(a)*r)
        near(this.ty,state.player.y+Math.sin(a)*r)
        near(this.angle,a+(loaded?Math.PI/2:0))
        near(this.lineWidth*this.sx,1.8)
        near(this.lineWidth*this.sy,1.8)
        assert.equal(this.lineJoin,'round')
        assert.equal(this.globalAlpha,1)
        assert.equal(this.points.length,loaded?5:3)
        if(loaded){
          const u=len*1.12/192
          near(this.points[2][1],-85*u)
          near(this.points[1][0],-5*1.75*u)
          near(this.points[3][0], 5*1.75*u)
        }
      },
      drawImage(img,...args){
        assert.equal(img.src, ATLAS)
        assert.deepEqual(args.slice(0,4),[384,384,192,192])
        near(this.sx,1.75);near(this.sy,1)
        near(args[6],len*1.12); near(args[7],len*1.12)
        events.push('texture')
      }
    }, {get:(obj,key)=>obj[key]??(()=>{})})
    drawSwordOrbit(ctx,state,loaded?art.blade:undefined)
    assert.equal(saved.length,0)
    assert.deepEqual(events,loaded?['edge','texture','lightning']:['edge','lightning'])
  }
})
atlas.release()
