'use strict'
// Exercise the actual upload preparation without a DOM, account or network.
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const assert=require('node:assert/strict')
const source=readFileSync(require.resolve('../providers.js'),'utf8')
const functions=source.slice(source.indexOf('function cleanCanvasJPEG('),source.indexOf('async function manage('))
const prefix='data:image/jpeg;base64,'
const url=s=>prefix+btoa(s)
const marker=(tag,body)=>String.fromCharCode(255,tag,(body.length+2)>>8,(body.length+2)&255)+body
const start='\xff\xd8', frame=marker(0xc0,'\x08\x00\x80\x00\x80')
const scan=marker(0xda,'\x01\x01\x00\x00\x3f\x00')+'\x84\xff\x00\xe2\x04\xff\xd9'
const metadata=marker(0xe0,'JFIF\0')+marker(0xe1,'Exif\0\0')+
 // Chromium adds APP2 with a 472-byte length, including the length bytes.
 marker(0xe2,'ICC_PROFILE\0'.padEnd(470,'x'))+marker(0xef,'other')
const encoded=url(start+metadata+frame+marker(0xfe,'comment')+scan)
const expected=url(start+frame+scan)
let bitmap,closed=0,encodes=0
const canvas={
 getContext:()=>({fillRect(){},drawImage(){}}),
 toDataURL(type,quality){
  encodes++
  assert.equal(type,'image/jpeg')
  return quality>.8?prefix+'x'.repeat(420001):encoded
 }
}
const {cleanCanvasJPEG,resize}=runInNewContext(functions+'\n;({cleanCanvasJPEG,resize})',{
 atob,btoa,document:{createElement:()=>canvas},
 createImageBitmap:async()=>({...bitmap,close(){closed++}})
})
assert.equal(cleanCanvasJPEG(encoded),expected)
assert.equal(cleanCanvasJPEG(expected),expected)
for(const invalid of ['',start,start+'\xff\xe1\x00\x01',start+'\xff\xe2\x02\x00abc',start+frame]){
 assert.throws(()=>cleanCanvasJPEG(url(invalid)),/image/)
}
async function test(){
 const file={type:'image/png',size:1024}
 bitmap={width:1800,height:1200}
 assert.equal(await resize(file),expected)
 assert.deepEqual([canvas.width,canvas.height,encodes,closed],[1200,800,2,1])
 bitmap={width:100,height:140}
 assert.equal(await resize({...file,type:'image/webp'}),expected)
 assert.deepEqual([canvas.width,canvas.height],[100,140])
 bitmap={width:99,height:150}
 await assert.rejects(resize(file),/image/)
 await assert.rejects(resize({...file,type:'image/svg+xml'}),/image/)
 await assert.rejects(resize({...file,size:12*1024*1024+1}),/image/)
 assert.equal(closed,3)
 console.log('Verified gallery upload size limits, downscaling and removal of ICC, EXIF and comments.')
}
test().catch(error=>{console.error(error);process.exitCode=1})
