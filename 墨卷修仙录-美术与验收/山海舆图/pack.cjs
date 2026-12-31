// node pack.cjs · 四张九宫格按行号装入六列图集，四周留插值边。
const sharp = require('sharp')
process.chdir(__dirname)
const CELL = 336
const SIZE = 6 * CELL
const pages = ['town','ranges','woods','banks']
const sheet = () => sharp({create:{width:SIZE,height:SIZE,channels:4,background:'#00000000'}})
async function pack() {
  const cells = []
  for (const name of pages) {
    const src = sharp(name+'.png')
    const {width,height} = await src.metadata()
    const unit = width / 3
    if (height !== width || !Number.isInteger(unit)) throw Error('grid '+name)
    for (let i=0;i<9;i++) {
      const k = cells.length
      const input = await src.clone().extract({left:i%3*unit,top:Math.floor(i/3)*unit,width:unit,height:unit})
        .resize(CELL-4,CELL-4).png().toBuffer()
      cells.push({input,left:k%6*CELL+2,top:Math.floor(k/6)*CELL+2})
    }
  }
  await sheet().composite(cells).webp({quality:89,alphaQuality:92,effort:5}).toFile('map-landmarks.webp')
  await sharp('paper.png').resize(1536,1536).webp({quality:87,effort:5}).toFile('map-paper.webp')
  await sharp('map-landmarks.webp').flatten({background:'#deddd6'}).resize(852).png().toFile('atlas.png')
}
pack().catch(err=>{console.error(err);process.exitCode=1})
