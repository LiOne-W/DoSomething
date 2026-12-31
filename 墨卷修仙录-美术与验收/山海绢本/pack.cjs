// node pack.cjs  ·  网页预览和兴趣卡共用的绢本图集
const sharp = require('sharp')
process.chdir(__dirname)
const places = ['yushan','taihua','xiaoci','zhange','liubo']
const sheet = (width,height) => sharp({create:{width,height,channels:4,background:'#00000000'}})
const source = (name,width,height) => sharp(name+'.png').resize(width,height,{fit:'fill'})
const output = (s,name) => s.webp({quality:92,alphaQuality:94,effort:5}).toFile('silk-'+name+'.webp')
async function pack() {
  const tiles = await Promise.all([...places,'currents'].map(async(name,i)=>({
    input: await source(name,680,i===5?680:1020).png().toBuffer(),
    left:i%3*680,top:Math.floor(i/3)*1020
  })))
  await output(sheet(2040,2040).composite(tiles),'scrolls')
  await output(source('banks',1152,1152),'banks')
  await output(source('valley',800,1200),'valley')
  await output(source('panel',1200,800),'panel')
  const views = await Promise.all(places.map(async(name,i)=>({
    input:await source(name,300,450).png().toBuffer(), left:300*i, top:0
  })))
  await sheet(1500,450).composite(views).png().toFile('qa.png')
}
pack().catch(err=>{console.error(err);process.exitCode=1})
