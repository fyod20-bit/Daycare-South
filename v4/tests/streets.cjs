'use strict'
// No network or browser dependency. Exercise the same layers and geometry the site uses.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const {join}=require('node:path')
const read=name=>readFileSync(join(__dirname,'..',name),'utf8')
const {provider,tileURL,palette,style}=require('../street-style.js')

assert.equal(provider,'https://tiles.openfreemap.org')
const path='{z}/{x}/{y}.pbf'
const tiles=provider+'/planet/20261220_080001_pt/'+path
for(const url of [provider+'/planet/'+path,tiles])assert.equal(tileURL({tiles:[url]}),url)
for(const metadata of [null,{}, {tiles:[]},{tiles:[false]}])assert.throws(()=>tileURL(metadata))
for(const url of [tiles.replace('https:','http:'),tiles.replace('.org/','.org.example/'),
 tiles.replace('/planet/','/other/'),tiles.replace('/planet/','/planet/../'),tiles+'?query=x',
 tiles.replace('{x}','0'),tiles.replace('.pbf','.png')]){
 assert.throws(()=>tileURL({tiles:[url]}),'Unexpected provider or tile template: '+url)
}

function stop(value,at){
 assert.deepEqual(value.slice(0,3),['interpolate',['linear'],['zoom']])
 const levels=new Map()
 for(let i=3;i<value.length;i+=2){
  const z=value[i],n=value[i+1]
  assert(Number.isFinite(z)&&Number.isFinite(n)&&n>0)
  if(i>3)assert(z>value[i-2]&&n>value[i-1])
  levels.set(z,n)
 }
 assert(levels.has(at),'missing zoom '+at)
 return levels.get(at)
}
for(const dark of [false,true]){
 const name=dark?'liberty':'bright'
 const base=JSON.parse(read(name+'-base.json')),before=JSON.stringify(base)
 const result=style(base,dark,tiles),c=palette(dark)
 assert.equal(JSON.stringify(base),before,'switching theme must not change base geometry')
 assert.equal(result.version,8)
 assert.equal(result.glyphs,provider+'/fonts/{fontstack}/{range}.pbf')
 assert.deepEqual(result.sources,{openmaptiles:{type:'vector',tiles:[tiles],minzoom:0,maxzoom:14}})
 const layers=new Map(result.layers.map(layer=>[layer.id,layer]))
 assert.equal(layers.size,result.layers.length,'duplicate layer ID')
 for(const layer of base){
  const output=layers.get(layer.id)
  assert(output)
  for(const key of ['type','source','source-layer','filter'])assert.deepEqual(output[key],layer[key])
  assert(['background','fill','line'].includes(output.type))
 }
 // Light choice 3 and dark choice 2.
 assert.equal(c.bg,dark?'#141e36':'#edf6f2')
 assert.equal(layers.get('background').paint['background-color'],c.bg)
 for(const [id,color] of [['water',dark?'#071223':'#8ad5e6'],['park',dark?'#164445':'#afe2bb'],['building',dark?'#263957':'#d7e5e2']]){
  const layer=layers.get(id)
  assert.equal(layer['source-layer'],id)
  assert.equal(layer.paint['fill-color'],color)
  assert((layer.minzoom??0)<=14&&(layer.maxzoom??Infinity)>16)
 }
 const minor=layers.get(dark?'road_minor':'highway-minor')
 const major=layers.get(dark?'road_secondary_tertiary':'highway-secondary-tertiary')
 for(const road of [minor,major])assert.equal(road['source-layer'],'transportation')
 assert.equal(minor.paint['line-color'],dark?'#465f82':'#ffffff')
 assert.equal(major.paint['line-color'],dark?'#c88e48':'#ffffff')
 assert.equal(stop(minor.paint['line-width'],14),dark?3.2:4.5)
 assert.equal(stop(major.paint['line-width'],14),dark?8.5:10)
 const symbols=result.layers.filter(l=>l.type==='symbol')
 for(const label of symbols){
  assert.deepEqual(label.layout['text-field'].slice(0,3),['coalesce',['get','name:he'],['get','name']])
  assert.equal(label.paint['text-halo-color'],c.halo)
  assert.notEqual(label.paint['text-color'],c.halo)
 }
 for(const [id,kind,z] of [['city','city',7],['district','neighbourhood',14],['major','primary',11],['street','residential',14],['small','path',16]]){
  const label=layers.get('mk-'+id)
  assert(label.type==='symbol'&&label.minzoom<=z&&z<label.maxzoom)
  assert(label.filter[2].includes(kind))
  if(['city','district'].includes(id))assert.equal(label['source-layer'],'place')
  else{
   assert.equal(label['source-layer'],'transportation_name')
   assert.equal(label.layout['symbol-placement'],'line')
   assert.equal(label.layout['text-rotation-alignment'],'map')
  }
 }
 assert.equal(stop(layers.get('mk-major').layout['text-size'],14),dark?15:16)
 assert.equal(stop(layers.get('mk-street').layout['text-size'],14),13)
 assert(layers.get('mk-street').minzoom>layers.get('mk-major').minzoom)
 assert(layers.get('mk-small').minzoom>layers.get('mk-street').minzoom)
}

const html=read('home.html.in')
assert(!/הצגת רחובות|הסתרת רחובות|id=["']streets["']/.test(html),'street layer should not require a toggle')
const scripts=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"'?]+)/g)].map(m=>m[1])
for(const file of ['street-style.js','streets.js','map.js','mapview.js']){
 assert(scripts.includes(file)&&scripts.indexOf(file)<scripts.indexOf('app.js'),'load before app.js: '+file)
}

// Run the real map and street loader. Only the viewport, timers and network
// are simulated. Stop before importing WebGL by returning invalid metadata.
const requests=[],events={}
const element=()=>({style:{},classList:{toggle(){},contains:()=>false},setAttribute(){},append(){},replaceChildren(){}})
let status
const host={...element(),parentElement:{append:el=>{status=el}},clientWidth:0,clientHeight:0}
const map={getContainer:()=>host,createPane:element,getSize:()=>({x:600,y:400}),containerPointToLayerPoint:p=>p}
const env={
 document:{body:element(),createElement:element,createDocumentFragment:element},
 window:{addEventListener:(event,fn)=>{events[event]=fn}},
 L:{control:{attribution:()=>({addTo(){return this},addAttribution(){}})},DomUtil:{setPosition(){}}},
 AbortController,setTimeout:()=>1,clearTimeout(){},
 fetch(url,options){
  if(url==='overview.json')return Promise.resolve({ok:true,json:()=>({})})
  return new Promise(resolve=>requests.push({url,options,resolve}))
 }
}
for(const name of ['street-style.js','streets.js','map.js'])runInNewContext(read(name),env)
async function verify(){
 const base=env.drawCity(map,null,()=>{})
 base.paint([],[],0)
 assert.equal(requests.length,0,'do not fetch streets for a hidden map')
 host.clientWidth=600;host.clientHeight=400
 base.paint([],[],0)
 assert.equal(requests.length,1,'streets should load on first visible paint without a click')
 const {url,options}=requests[0]
 assert.equal(url,provider+'/planet')
 assert.equal(options.credentials,'omit')
 assert.equal(options.referrerPolicy,'no-referrer')
 base.paint([],[],0)
 base.theme()
 assert.equal(requests.length,1,'repeated paints should reuse the layer')
 base.reset()
 assert(options.signal.aborted,'reset should cancel a pending map load')
 base.paint([],[],0)
 assert.equal(requests.length,2)
 requests[1].resolve({ok:true,json:()=>({tiles:['https://example.invalid/'+path]})})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(status.hidden,false)
 assert.match(status.textContent,/מפת בסיס/)
 base.paint([],[],0)
 assert.equal(requests.length,2,'an invalid response must not start a retry loop')
 events.online()
 assert.equal(requests.length,3,'a restored connection should trigger a retry')
 assert(status.hidden)
 base.reset()
 console.log('Street palettes, geometry, zoom, Hebrew labels, provider, automatic activation and fallback passed.')
}
verify().catch(err=>{console.error(err);process.exitCode=1})
