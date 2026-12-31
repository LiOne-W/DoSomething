// Playback of the atlas cells. Multi-page GIF, independent of the game simulation.
const sharp=require('sharp')
async function main(){
  const width=600,height=320
  const sheets=await Promise.all(['sword','poison','corpse','beasts'].map(k=>sharp('summit-'+k+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true})))
  const frames=[],delay=[]
  for(let f=0;f<47;f++){
    const heading=f<32?[2,1,0,7,6,5,4,3][Math.floor(f/4)]:1
    const row=[2,1,0,1,2,3,4,3][heading]
    const parts=[]
    for(let id=0;id<8;id++){
      const hero=id<3,side=hero?160:128
      const seq=hero?[0,1,4,4,5,5,0,1,6,6,0,6,7,7,7]:[0,1,2,2,3,3,0,1,4,4,0,4,5,5,5]
      const pose=f<32?f%(hero?4:2):seq[f-32]
      const index=hero?row*8+pose:(id-3)*30+row*6+pose
      const n=hero?8:15
      const {data,info:{width:w,height:h}}=sheets[hero?id:3]
      const tile=sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left:index%n*side,top:Math.floor(index/n)*side,width:side,height:side})
      const input=await tile.flop(heading>=3&&heading<=5).resize(hero?154:116).png().toBuffer()
      parts.push({input,top:hero?5:184,left:hero?23+200*id:2+120*(id-3)})
    }
    frames.push(await sharp({create:{width,height,channels:4,background:'#f3efe4'}}).composite(parts).raw().toBuffer())
    delay.push(f===46?620:120)
  }
  await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,channels:4,pageHeight:height}}).gif({loop:0,delay,effort:4,keepDuplicateFrames:true}).toFile('八向斗法.gif')
  const info=await sharp('八向斗法.gif',{animated:true}).metadata()
  if(info.pages!==frames.length)throw Error('Missing frames: '+info.pages)
}
main().catch(e=>{console.error(e);process.exitCode=1})
