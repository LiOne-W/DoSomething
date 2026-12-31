// Offline Edge, Node 24. Build with node tests/build-local.mjs, then run:
// node tests/measure-motion.cjs [original.html] [current.html]
// FPS changes the simulation step, DIRS chooses headings, e.g. 0,1,2,7,6.
// This measures visible frame changes, not render time or device FPS.
const { readFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
const { chromium } = require(require.resolve('playwright-core', {
  paths: [__dirname, join(dirname(process.execPath),'node_modules/@open-dy/interest-card-cli')]
}))
async function probe({fps, directions}) {
  const {createGameState,startGame,updateGame,PATH_INFO,makeEnemy,setStickStart,setStickMove}=window.game('game/engine')
  const {drawCultivator}=window.game('game/field')
  const {drawFoe}=window.game('game/foes')
  const {loadAtlas}=window.game('game/art')
  let images=[], art
  const atlas=loadAtlas({createImage:()=>{const img = new Image();images.push(img);return img}},a=>art=a)
  const canvas = document.createElement('canvas')
  const dpr=2, length=104*dpr
  canvas.width=canvas.height=length
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.imageSmoothingQuality='high'
  const result={}
  function measure(s,e,label) {
    const diff=[], turns = new Set()
    let prev, castFrames=0
    for(let i=0;i<fps*4+1;i++){
      updateGame(s,1000/fps)
      if(s.status!=='playing') throw Error('Unexpected status '+s.status)
      if(s.player.castLeft>0)castFrames++
      const body=e||s.player
      turns.add(body.heading)
      ctx.setTransform(dpr,0,0,dpr,(52-body.x)*dpr,(52-body.y)*dpr)
      ctx.fillStyle='#ebe7da'
      ctx.fillRect(body.x-52,body.y-52,104,104)
      if(e) drawFoe(ctx,s,e,art)
      else drawCultivator(ctx,s,PATH_INFO[s.path].color,art)
      const pix=ctx.getImageData(0,0,length,length).data
      if(prev) {
        let d=0
        for(let j=0;j<pix.length;j+=4){
          d+=Math.abs(pix[j]-prev[j])+Math.abs(pix[j+1]-prev[j+1])+Math.abs(pix[j+2]-prev[j+2])
        }
        diff.push(d/(255*3*dpr*dpr))
      }
      prev=pix
    }
    if(label.includes('cast')&&!castFrames) throw Error('No cast')
    const peakFrame=diff.indexOf(Math.max(...diff))+1
    diff.sort((a,b)=>a-b)
    const r=x=>Math.round(x*10)/10
    result[label]={mean:r(diff.reduce((a,b)=>a+b,0)/diff.length),p95:r(diff[Math.ceil(diff.length*.95)-1]),peak:r(diff.at(-1)),peakFrame,turns:turns.size,castFrames}
  }
  function setup(path) {
    const s=createGameState()
    startGame(s,path)
    s.spawnTimer=s.dropTimer=s.bossTimer=s.soulTimer=s.poisonTimer=Infinity
    s.drops=[]
    return s
  }
  function foe(s,kind,distance,h) {
    const a=h*Math.PI/4
    const e=makeEnemy(s,kind,s.player.x-distance*Math.cos(a),s.player.y-distance*Math.sin(a))
    e.phase=0
    e.hp=e.maxHp=10000
    s.enemies.push(e)
    s.buffs.shield=100
    return e
  }
  async function select(path) {
    atlas.select(path)
    await Promise.all(images.map(img=>img.decode()))
    await new Promise(r=>setTimeout(r,40))
    if(!art?.walker||!art.beast) throw Error('Texture load failure')
  }
  for(const path of ['sword','poison','corpse']){
    await select(path)
    for(const h of directions) {
      const s=setup(path)
      const a=h*Math.PI/4
      setStickStart(s,50,80,0)
      setStickMove(s,50+40*Math.cos(a),80+40*Math.sin(a))
      measure(s,null,'flight-'+path+'-'+h)
    }
    const melee=setup(path)
    foe(melee,'wolf',21,0)
    melee.soulTimer=melee.poisonTimer=.25
    measure(melee,null,'cast-'+path)
  }
  for(const kind of ['wolf','spider','corpse','wraith','demon']) {
    for(const h of directions){
      const s=setup('corpse')
      measure(s,foe(s,kind,302,h),'chase-'+kind+'-'+h)
      const m=setup('corpse')
      measure(m,foe(m,kind,21,h),'strike-'+kind+'-'+h)
    }
  }
  atlas.release()
  return result
}
async function run(){
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    args:['--disable-background-networking','--disable-component-update','--disable-sync']
  })
  try {
    const files=process.argv.slice(2)
    if(files.length < 2) files.push(join(__dirname,'../本地试玩/墨卷修仙录.html'))
    const stats=[]
    for(const file of files) {
      const page=await browser.newPage({offline:true})
      page.on('pageerror',e=>console.error(e.message.slice(0,200)))
      const source=readFileSync(file,'utf8')
        .replace(/^function makeEnemy\(/m,'exports.makeEnemy=makeEnemy; function makeEnemy(')
        .replace(/^ReactDOM.createRoot\(document.getElementById.+$/m,'window.game=require')
      await page.setContent(source)
      const data=await page.evaluate(probe,{fps:Number(process.env.FPS||60),directions:(process.env.DIRS||'0').split(',').map(Number)})
      stats.push(data)
      await page.close()
    }
    const summary={}
    for(const label of Object.keys(stats[0])){
      const a=stats[0][label],b=stats.at(-1)[label]
      summary[label]=stats.length===1?a:{mean:a.mean+' → '+b.mean,p95:a.p95+' → '+b.p95,peak:a.peak+' → '+b.peak,peakPct:Math.round((b.peak/a.peak-1)*100)}
    }
    console.table(summary)
  } finally { await browser.close() }
}
run().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})
