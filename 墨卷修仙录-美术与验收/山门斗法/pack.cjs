// Run with Node and sharp, from this directory. Original atlas PNGs are immutable.
const sharp = require('sharp')
const fs = require('node:fs')
const heroes = ['sword','poison','corpse']
const enemies = ['wolf','spider','jiangshi','wraith','demon']
const clamp = x => Math.min(1, Math.max(0,x))
const cutoffs = {wolf: 178}
async function frames(name,cols,side) {
  const {data,info:{width:w,height:h}} = await sharp('brush-'+name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const threshold = cutoffs[name] ?? 31
  // Clear the translucent paper residue outside each silhouette before resampling.
  for(let i=0;i<data.length;i+=4){
    let a=data[i+3]
    if(threshold>100){
      const ink=255-Math.min(data[i],data[i+1],data[i+2])
      a=255*clamp((a-threshold+Math.min(ink,100)*.25)/(254-threshold))
    }else a=255*clamp((a-threshold)/(255-threshold))
    data[i+3]=Math.round(a)
  }
  // Find quiet gutters near the expected cell boundaries.
  function splits(len,n,score) {
    return Array.from({length:n+1},(_,i)=>{
      if(!i||i===n)return i?len:0
      const mid=Math.round(len*i/n)
      let best=Infinity,at=mid
      for(let j=mid-Math.floor(len/n*.18);j<=mid+len/n*.18;j++){
        const cost=score(j)+Math.abs(j-mid)*.35
        if(cost<best){best=cost;at=j}
      }
      return at
    })
  }
  const rowScore=new Float32Array(h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)rowScore[y]+=data[4*(y*w+x)+3]/255
  const rows=splits(h,5,y=>rowScore[y])
  const result=[]
  for(let r=0;r<5;r++){
    const top=rows[r],bottom=rows[r+1]
    const cuts=splits(w,cols,x=>{
      let cost=0
      for(let y=top;y<bottom;y++)cost+=data[(y*w+x)*4+3]/255
      return cost
    })
    for(let c=0;c<cols;c++){
      const left=cuts[c],right=cuts[c+1]
      let x0=right,x1=left,y0=bottom,y1=top
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(data[(y*w+x)*4+3]>140){
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
      }
      if(x1-x0<30||y1-y0<30)throw Error(name+' missing cell '+r+','+c)
      // Exclude stray isolated ink flecks at cell boundaries from the bounding box.
      const counts=new Int32Array(w)
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)if(data[(y*w+x)*4+3]>128)counts[x]++
      while(x0<x1 && counts[x0]<4)x0++
      while(x1>x0 && counts[x1]<4)x1--
      const width=x1-x0+1,height=y1-y0+1
      const dying=cols===6?c===5:name.endsWith('action')&&c===3
      const scale=Math.min(side*.955/width,side*.94/height,side*(dying?.91:1.01)/Math.min(w/cols,h/5))
      const tw=Math.round(width*scale),th=Math.round(height*scale)
      const input=await sharp(data,{raw:{width:w,height:h,channels:4}})
        .extract({left:x0,top:y0,width,height}).resize(tw,th,{fit:'fill'}).png().toBuffer()
      let dx=(side-tw)/2
      if(cols===4&&!dying){
        let sum=0,mass=0
        for(let y=y0+height*.07|0;y<y0+height*.23;y++)for(let x=x0;x<=x1;x++){
          const i=(y*w+x)*4
          const weight=data[i+3]*(315-data[i+1])
          mass+=weight
          sum+=(x-x0)*weight
        }
        const aim=side*([.5,.55,.60,.56,.5][r])
        if(mass)dx=Math.max(2,Math.min(side-tw-2,aim-sum/mass*scale))
      }
      result.push({input,left:Math.round(dx),top:Math.round((side-th)*(dying?.88:.5))})
    }
  }
  return result
}
async function pack(name,cells,n,side){
  const width=n*side,height=cells.length/n*side
  const sheet=sharp({create:{width,height,channels:4,background:'#00000000'}})
    .composite(cells.map(({input,left,top},i)=>({input,left:left+i%n*side,top:top+Math.floor(i/n)*side})))
  const file='summit-'+name+'.webp'
  // Bake ink under the silhouette at atlas resolution, so a crowd still costs one
  // draw per actor. Leave 1px clear gutters and never sample a neighboring tile.
  const raw={width,height,channels:4}
  const pixels=await sheet.raw().toBuffer()
  const output=Buffer.from(pixels)
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    if(x%side===0||x%side===side-1||y%side===0||y%side===side-1)continue
    const i=(y*width+x)*4
    const a=pixels[i+3]/255
    const edge=Math.max(pixels[i-1],pixels[i+7],pixels[i-width*4+3],pixels[i+width*4+3])/255
    const ink=edge*(1-a)*(side===160?.90:.68)
    const alpha=a+ink
    if(!alpha)continue
    const gray=(pixels[i]*3+pixels[i+1]*6+pixels[i+2])/10
    for(let c=0;c<3;c++){
      const pigment=gray+(pixels[i+c]-gray)*(side===160?1.12:1.04)
      const tone=Math.max(0,Math.min(255,(pigment-150)*1.04+150))
      output[i+c]=Math.round((tone*a+(22+c*4)*ink)/alpha)
    }
    output[i+3]=Math.round(255*alpha)
  }
  await sharp(output,{raw}).webp({quality:88,alphaQuality:94,effort:5}).toFile(file)
  await sharp(file).flatten({background:'#ebe7da'}).resize(n*72).png().toFile('qa-'+name+'.png')
  console.log(file,width,height,fs.statSync(file).size)
}
// First-frame fallback: use the same characters while the action sheets decode.
// Preserve the ninth sword tile and the existing 192px coordinates.
async function fallback(){
  const parts=[]
  for(let i=0;i<9;i++){
    const hero=i<3, blade=i===8
    const src=blade?'../游戏素材/atlas.webp':'summit-'+(hero?heroes[i]:'beasts')+'.webp'
    const side=blade?192:hero?160:128, n=blade?3:hero?8:15
    const index=blade?8:hero?0:(i-3)*30
    const input=await sharp(src).extract({left:index%n*side,top:Math.floor(index/n)*side,width:side,height:side})
      .resize(192,192).png().toBuffer()
    parts.push({input,left:i%3*192,top:Math.floor(i/3)*192})
  }
  await sharp({create:{width:576,height:576,channels:4,background:'#00000000'}})
    .composite(parts).webp({quality:92,alphaQuality:98}).toFile('summit-base.webp')
}
async function main(){
  for(const name of heroes){
    const fly=await frames(name,4,160),act=await frames(name+'-action',4,160)
    const cells=[]
    for(let i=0;i<20;i+=4)cells.push(...fly.slice(i,i+4),...act.slice(i,i+4))
    await pack(name,cells,8,160)
  }
  const cells=[]
  for(const name of enemies)cells.push(...await frames(name,6,128))
  await pack('beasts',cells,15,128)
  await fallback()
}
main().catch(err=>{console.error(err);process.exitCode=1})
