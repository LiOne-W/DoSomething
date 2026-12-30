const sharp=require('sharp')
async function main(){
  const png=name=>sharp('cloud-'+name+'.png')
  await png('front').resize(1080).jpeg({quality:92}).toFile('cloud-front.jpg')
  await png('faces').resize(960).webp({quality:93}).toFile('cloud-faces.webp')
  await png('panel').resize(800).webp({quality:88}).toFile('cloud-panel.webp')
  await png('ground').webp({quality:87}).toFile('cloud-ground.webp')
  const cells=[]
  for(let i=0;i<9;i++){
    const row=Math.floor(i/3),col=i%3
    const top=[0,408,826][row],width=416,height=[402,414,425][row]
    const input=await png('props').extract({left:col*418+1,top,width,height})
      .resize(378,378,{fit:'contain',background:'#00000000'}).png().toBuffer()
    cells.push({input,left:col*384+3,top:row*384+3})
  }
  await sharp({create:{width:1152,height:1152,channels:4,background:'#00000000'}})
    .composite(cells).webp({quality:90}).toFile('cloud-props.webp')
}
main().catch(e=>{console.error(e);process.exitCode=1})
