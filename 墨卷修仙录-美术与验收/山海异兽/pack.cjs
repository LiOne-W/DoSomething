// node pack.cjs (sharp). Input order matches BEASTS. All gutters and walk anchors
// are baked here so monsters still need just one draw in their steady pose.
const sharp = require('sharp')
process.chdir(__dirname)
const names = ['jiao','feiyi','zhuyan','bifang','hound','basilisk','ape','crane','kui']
const portraits = [6,6,0,0,6,6,3,0,6]
const clamp = (x,a,b)=>Math.max(a,Math.min(b,x))

// Find the least-ink row/column at each boundary. Adjacent silhouettes are
// independent; e.g. a raised wing need not end at the same y as the next one.
async function split(name){
  const {data,info:{width:w,height:h}} = await sharp(name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  if(w!==6*229 || h!==5*229)throw Error(name+' needs six poses and five bearings')
  function cut(n,lo,hi,vertical){
    if(n===0 || n===(vertical?6:5))return n*229
    let at=n*229,cost=Infinity
    for(let x=n*229-41;x<=n*229+41;x++){
      let total=Math.abs(x-n*229)*.055
      for(let y=lo;y<hi;y++){
        const i=vertical?x+y*w:y+x*w
        total+=data[i*4+3]/255
      }
      if(total<cost){cost=total;at=x}
    }
    return at
  }
  return Array.from({length:30},(_,i)=>{
    const r=Math.floor(i/6),c=i%6
    const x0=cut(c,229*r+15,229*(r+1)-15,true),x1=cut(c+1,229*r+15,229*(r+1)-15,true)
    const y0=cut(r,x0+3,x1-3,false),y1=cut(r+1,x0+3,x1-3,false)
    const width=x1-x0,height=y1-y0
    const count=width*height,queue=new Int32Array(count),labels=new Int32Array(count)
    const alpha=p=>data[((Math.floor(p/width)+y0)*w+p%width+x0)*4+3]
    let largest=0,best=0,id=0
    let end=0
    const visit=p=>{
      if(!labels[p] && alpha(p)>30){labels[p]=id;queue[end++]=p}
    }
    for(let p=0;p<count;p++){
      if(labels[p] || alpha(p)<=30)continue
      ++id;end=0;visit(p)
      for(let j=0;j<end;j++){
        const q=queue[j]
        if(q%width)visit(q-1)
        if(q%width<width-1)visit(q+1)
        if(q>=width)visit(q-width)
        if(q<count-width)visit(q+width)
      }
      if(end>largest){largest=end;best=id}
    }
    if(largest<4000)throw Error(name+' incomplete '+i)
    let l=width,t=height,b=0,rt=0,mass=0,sx=0,sy=0
    for(let p=0;p<count;p++)if(labels[p]===best){
      const x=p%width,y=Math.floor(p/width),a=alpha(p)
      l=Math.min(x,l);t=Math.min(y,t);rt=Math.max(rt,x);b=Math.max(b,y)
      sx+=a*x;sy+=a*y;mass+=a
    }
    const raw={width:rt-l+1,height:b-t+1,channels:4}
    const input=Buffer.alloc(raw.width*raw.height*4)
    for(let y=t;y<=b;y++)for(let x=l;x<=rt;x++){
      if(labels[y*width+x]!==best)continue
      const src=((y+y0)*w+x+x0)*4
      data.copy(input,((y-t)*raw.width+x-l)*4,src,src+4)
    }
    return {raw,input,mx:sx/mass-l,my:sy/mass-t}
  })
}

async function fit(cel,side,walk,fallen=false){
  const {raw,input,mx,my}=cel
  const size=Math.max(raw.width,raw.height)
  const scale=(side-6)/(walk?Math.max(size,walk.span):size)
  const width=Math.round(raw.width*scale),height=Math.round(raw.height*scale)
  const shift=(n,mid,aim)=>Math.round(clamp(walk?side*aim-mid*scale:(side-n)/2,2,side-n-2))
  return {
    input:await sharp(input,{raw}).resize(width,height,{fit:'fill'}).png().toBuffer(),
    left:shift(width,mx,walk?.x),
    top:fallen?Math.round((side-height)*.85):shift(height,my,walk?.y)
  }
}
async function save(name,width,height,parts,quality){
  const out='shanhai-'+name+'.webp'
  const info=await sharp({create:{width,height,channels:4,background:'#00000000'}})
    .composite(parts).webp({quality,alphaQuality:98,effort:5,smartSubsample:true}).toFile(out)
  console.log(out,width,height,info.size)
}
async function build(){
  const parts=[],book=[],base=[],review=[]
  const pair='feiyi-portraits.png'
  const {width,height}=await sharp(pair).metadata()
  const half=Math.floor(width/2)
  for(const i of [0,1,2,8]){
    const left=i%3*192,top=Math.floor(i/3)*192
    const input=await sharp('../山门斗法/summit-base.webp')
      .extract({left,top,width:192,height:192}).png().toBuffer()
    base.push({input,left,top})
  }
  for(const [index,name] of names.entries()){
    const frames=await split(name)
    const side=index<4?96:index<8?128:144
    const cols=index<4?20:index<8?15:10
    const y=index<4?0:index<8?576:1600
    // The codex has room to show Feiyi's six feet and four wings separately.
    const portrait=index%4===1 ? {
      input:await sharp(pair).extract({left:index===1?0:half,top:0,width:half,height})
        .resize(346,346,{fit:'contain',background:'#00000000'}).png().toBuffer(),
      left:3,top:3
    } : await fit(frames[portraits[index]],352)
    book.push({input:portrait.input,left:index%3*352+portrait.left,top:Math.floor(index/3)*352+portrait.top})
    if(index<4||index===8){
      const slot=index===8?7:index+3,cel=await fit(frames[0],192)
      base.push({input:cel.input,left:slot%3*192+cel.left,top:Math.floor(slot/3)*192+cel.top})
    }
    let walk
    for(let j=0;j<30;j++){
      if(j%6===0){
        const pair=frames.slice(j,j+2)
        const span=Math.max(...pair.flatMap(f=>[f.raw.width,f.raw.height]))
        const anchor=(mid,dim)=>.5+pair.reduce((a,f)=>a+f[mid]-f.raw[dim]/2,0)/(2*span)
        walk={span,x:anchor('mx','width'),y:anchor('my','height')}
      }
      const cel=await fit(frames[j],side,j%6<2?walk:null,j%6===5)
      const pos=index%4*30+j
      parts.push({input:cel.input,left:pos%cols*side+cel.left,top:y+Math.floor(pos/cols)*side+cel.top})
      const unit=72/side
      const {width}=await sharp(cel.input).metadata()
      const input=await sharp(cel.input).resize(Math.round(width*unit)).png().toBuffer()
      review.push({input,left:(index%3*6+j%6)*72+Math.round(unit*cel.left),top:(Math.floor(index/3)*5+Math.floor(j/6))*72+Math.round(unit*cel.top)})
    }
  }
  await save('portraits',1056,1056,book,94)
  await save('base',576,576,base,95)
  await save('beasts',1920,2032,parts,89)
  await sharp({create:{width:1296,height:1080,channels:3,background:'#e7e4da'}})
    .composite(review).png().toFile('qa-beasts.png')
}
build().catch(e=>{console.error(e);process.exitCode=1})
