// Validate encoded WebP cells, including gutters, to catch missing and duplicate poses.
const sharp = require('sharp')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')

async function validate(name,cols,rows,size) {
  const { data,info } = await sharp('summit-'+name+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  assert.equal(info.width,cols*size)
  assert.equal(info.height,rows*size)
  const seen = new Set()
  let min = 1, max = 0, edges = 0
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    let n=0
    const hash=createHash('sha256')
    for(let y=0;y<size;y++){
      const start=((j*size+y)*info.width+i*size)*4
      hash.update(data.subarray(start,start+size*4))
      for(let x=0;x<size;x++){
        const a=data[start+x*4+3]
        if(a>127)n++
        if((!y||!x||x===size-1||y===size-1)&&a>127)edges++
      }
    }
    const coverage=n/(size*size)
    assert(coverage>0.035 && coverage<0.9, name+' cell '+i+','+j)
    min=Math.min(min,coverage);max=Math.max(max,coverage)
    seen.add(hash.digest('hex'))
  }
  assert.equal(seen.size,cols*rows)
  assert.equal(edges,0)
  console.log(name,seen.size,'cells. Min/max opaque fraction',min.toFixed(2),max.toFixed(2))
}
async function main(){
  for (const key of ['sword','poison','corpse']) await validate(key,8,5,160)
  await validate('beasts',15,10,128)
  await validate('base',3,3,192)
}
main().catch(err=>{console.error(err);process.exitCode=1})
