// Optional visual regression reference. No changes are made to the playable HTML.
// Freeze five landscapes, pan east across Jade Mountain, then check the silhouettes and attacks.
const { chromium } = require('playwright')
const { join } = require('node:path')
const { readFileSync } = require('node:fs')
const assert = require('node:assert/strict')

function controlled() {
  const engine = require('game/engine')
  const { BEASTS } = require('game/bestiary')
  const { createWildState, updateWild } = require('game/wild-attacks')
  const draw = engine.drawGame
  let state
  engine.updateGame = s => { state = s }
  engine.drawGame = (c,s,a) => {
    draw(c,s,a)
    if (a?.beast && a?.walker && a?.meadow && a?.scenery && s.status === 'playing') {
      window.texturesReady ??= [a.meadow.width,a.meadow.height,a.scenery.width,a.scenery.height]
      window.drawnView = [s.landscape.current, s.player.x, s.player.y]
    }
  }
  window.silk = (current, dx = 0) => {
    state.time = 2 // Keep the entry inscription visible, with weather frozen for comparisons.
    state.landscape = {current, previous:current, since:0}
    state.player.x = 180 + dx
    state.player.y = 360
    state.player.moved = true
    state.orbs = []; state.drops = []; state.enemies = []; state.wild = createWildState()
    window.drawnView = null
  }
  window.scene = index => {
    const s = state, p = s.player
    window.silk(index === null ? 0 : index - 4)
    const poses = [[-120,-23,0],[-57,70,7],[105,-60,3],[119,38,5],[-110,166,7],[-104,-155,1],[107,166,5],[102,-156,3],[0,-102,2]]
    s.enemies = BEASTS.flatMap((b,id) => {
      if (index !== null && id!==index) return []
      let [x,y,heading] = poses[id]
      if (index!==null) { x = id===6?-54:-82; y = id===6?-24:-54; heading = 1 }
      return [{id:id+1,kind:b.kind,rank:b.rank,x:p.x+x,y:p.y+y,heading,
        hp:50,maxHp:100,radius:id===8?22:id>=4?17:12,scale:2,damage:8,speed:42,
        stride:0,phase:0,hitFlash:0,hitX:0,hitY:0,attack:0,poisonTime:0}]
    })
    if (index!==null) {
      updateWild(s,1/60,()=>{})
      updateWild(s,.51,()=>{})
      return s.wild.cast?.move
    }
  }
}
async function run(){
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args:['--disable-background-networking','--disable-component-update','--disable-sync'],
  })
  try {
    const src=readFileSync(join(__dirname,'../本地试玩/墨卷修仙录.html'),'utf8')
    const marker='ReactDOM.createRoot(document.getElementById'
    const page=await browser.newPage({offline:true,viewport:{width:375,height:812},hasTouch:true,deviceScaleFactor:2})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.setContent(src.replace(marker,()=> '('+controlled.toString()+')();\n'+marker))
    assert.match(await page.locator('.oil-entry:first-child').textContent(),/入卷 · 小次山/)
    await page.locator('.oil-entry:last-child').tap()
    const textures=await page.waitForFunction(()=>window.texturesReady,undefined,{timeout:6000})
    assert.deepEqual(await textures.jsonValue(),[1536,1536,2016,2016])
    async function capture(name,id,dx=0){
      await page.evaluate(([n,x])=>window.silk(n,x),[id,dx])
      await page.waitForFunction(([n,x])=>window.drawnView?.[0]===n &&
        window.drawnView[1]===180+x && window.drawnView[2]===360,[id,dx],{timeout:3000})
      await page.locator('.touch-tip').waitFor({state:'hidden',timeout:3000})
      return page.locator('#game').screenshot({path:join(__dirname,'.tmp','375-'+name+'.png'),scale:'device'})
    }
    const views=[]
    for (let i=0;i<5;i++){
      const shot=await capture('silk'+i,i)
      assert.ok(views.every(prev=>!prev.equals(shot)),'duplicate landscape '+i)
      views.push(shot)
    }
    const pans=[]
    for (const [i,dx] of [0,120,240].entries()){
      const shot=await capture('pan'+i,0,dx)
      assert.ok(pans.every(prev=>!prev.equals(shot)),'unchanged landscape after panning '+dx)
      pans.push(shot)
    }
    for (const id of [null,4,5,6,7,8]){
      const name=await page.evaluate(i=>window.scene(i),id)
      if(id!==null)assert.equal(name,['wolf','spider','corpse','wraith','demon'][id-4])
      await page.waitForTimeout(220)
      await page.locator('#game').screenshot({path:join(__dirname,'.tmp','formation-'+(name||'all')+'.png'),scale:id===null?'device':'css'})
      if(id===null){
        await page.locator('.pause-hit').tap()
        await page.locator('.beast-link').tap()
        assert.match(await page.locator('.beast-name').textContent(),/流波夔/)
        assert.match(await page.locator('.beast-detail').last().textContent(),/^无尽.*\n小次山/)
        await page.locator('.beast-close').tap()
        await page.locator('.primary').tap()
      }
    }
    assert.deepEqual(errors,[])
    console.log('five landscapes, three camera positions, nine silhouettes, five live casts and pause targeting OK')
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
