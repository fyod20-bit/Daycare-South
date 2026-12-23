'use strict'
// Exercise the real map controls and layers offline with a deterministic
// viewport. No street tiles, package installs or device location needed.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')

const controls=new Map(),frames=[]
const element=()=>({
  classList:{toggle(){},contains(){return false}},
  setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
  addEventListener(k,fn){this[k]=fn},contains(){return false},
  getBoundingClientRect(){return {left:0,top:0,width:0,height:0}},
  querySelector(s){return s==='span'?{}:null}
})
const host={...element(),clientWidth:800,clientHeight:600,focus(){}}
const panel={...element(),querySelector:s=>s==='#map'?host:null,append:n=>controls.set(n.className,n)}
const document={body:element(),createElement:element,getElementById:()=>panel,addEventListener(){}}
const point=(x,y)=>({
  x,y,add(v){return point(x+(v.x??v[0]),y+(v.y??v[1]))},
  multiplyBy:n=>point(n*x,n*y),divideBy:n=>point(x/n,y/n),
  distanceTo:v=>Math.hypot(x-v.x,y-v.y)
})
const project=([lat,lng])=>point(400+(lng-35)*10000,300-(lat-31)*10000)
const gesture={enable(){},disable(){}}
const viewport={
  setView(p){this.center=p;return this},on(){},invalidateSize(){},
  getSize:()=>point(800,600),getZoom:()=>15,
  latLngToContainerPoint:project,containerPointToLatLng:p=>p,project,
  dragging:gesture,touchZoom:gesture
}
const attach={addTo(){}}
function layer(options){
  const node=element()
  return {options,addTo(g){g.add(this);return this},getElement:()=>node,on(k,fn){this[k]=fn;return this}}
}
const layers=new Set()
const L={
  map:(host,opts)=>{assert.equal(opts.scrollWheelZoom,true);return viewport},
  control:{zoom:()=>attach,scale:()=>attach},divIcon:opts=>opts,
  layerGroup:()=>({addTo(){return this},children:new Set(),
    add(child){this.children.add(child);layers.add(child)},
    clearLayers(){for(const c of this.children)layers.delete(c);this.children.clear()}}),
  latLng:p=>({distanceTo:q=>project(p).distanceTo(project(q))}),
  latLngBounds:ps=>({getSouthWest:()=>project(ps[0]),getNorthEast:()=>project(ps.at(-1))}),
  circle:(p,opts)=>layer(opts),polyline:()=>layer({}),marker:(p,opts)=>layer(opts)
}
const env={document,L,drawCity:()=>({paint(){}}),matchMedia:()=>({matches:false,addEventListener(){}}),
  ResizeObserver:class {observe(){}},requestAnimationFrame:fn=>frames.push(fn)}
runInNewContext(readFileSync(require.resolve('../mapview.js'),'utf8'),env)
let switches=0,openedGroup,openedCenter
const view=env.initMapView(null,{searches:()=>switches++,group:ds=>{openedGroup=ds},open:d=>{openedCenter=d}})
function draw(state){
  view.update(state)
  while(frames.length)frames.shift()()
}
const markers=cls=>[...layers].filter(m=>m.options.icon?.className.split(' ').includes('mv-'+cls))
const home=[31.00017,35.00011],work=[31.0123,35.0112]
const center=(id,x,free,total=8)=>({id,pos:[31.02,35+x],free,total:[total],name:'מעון '+id,city:'עיר'})
const rows=[center(1,-.03,1),center(2,-.02,0),center(3,-.01,null),center(4,0,1,0),
            center(5,.01,2),center(6,.01,1),center(7,.02,4)]
const state={rows,origin:home,home,work,workApprox:true,radius:3,age:0,mode:'map',hasSaved:true,
             opened:new Set(['1','2','3','4','5'])}
draw(state)
assert.equal(markers('origin').length,0,'same start and home should have one marker')
assert.equal(markers('home').length,1)
assert.equal(markers('start')[0],markers('home')[0])
assert.match(markers('work')[0].getElement()['aria-label'],/משוער/)
assert.deepEqual([...layers].filter(m=>m.options.radius).map(m=>m.options.radius),[3000])
const labels=markers('fresh').map(m=>m.getElement()['aria-label'])
assert.equal(labels.length,2,'only one open single and one cluster get badges')
assert(labels.some(s=>s.includes('מעון 1')&&s.includes('התפנה מקום')))
assert(labels.some(s=>s.includes('2 מעונות')&&s.includes('התפנה מקום במעון אחד')))
const legend=controls.get('mv-legend'),shortcut=controls.get('mv-searches')
assert.equal(shortcut.hidden,false)
view.pick(true)
assert.equal(shortcut.hidden,true)
view.pick(false)
assert.equal(shortcut.hidden,false)
shortcut.onclick()
assert.equal(switches,1)
for(const coord of [...home,...work])assert(!legend.innerHTML.includes(String(coord)))
legend.click({target:{closest:()=>({dataset:{mvPlace:'work'}})}})
assert.deepEqual(viewport.center,work)

draw({...state,origin:[30.99,34.99],radius:0,opened:new Set(),hasSaved:false})
assert.equal(markers('origin').length,1)
assert.equal(markers('fresh').length,0)
assert.equal(shortcut.hidden,true)
assert(![...layers].some(m=>m.options.className==='mv-active-radius'))

// Hundreds of family-care listings can share one locality point. Open a
// sorted list directly, even with one more listing that has no coordinates.
const families=Array.from({length:506},(_,i)=>({
  ...center('f'+i,0,null),kind:'family',level:'town',rank:506-i,total:null
}))
const familyView={age:0,mode:'map',rows:[...families,{...families[0],id:'missing',pos:null}]}
draw(familyView)
assert.equal(markers('group').length,1)
const cluster=markers('group')[0]
assert.equal(markers('town')[0],cluster)
assert.equal(markers('approx')[0],cluster)
assert.match(cluster.getElement()['aria-label'],/506 משפחתונים.*מרכז היישוב בלבד.*הצגת הרשימה/)
assert.match(legend.innerHTML,/מרכז יישוב/)
cluster.click()
assert.equal(openedGroup.length,families.length)
assert(openedGroup.every((d,i)=>d===families.at(-i-1)))

draw({...familyView,rows:[families[0]]})
const single=markers('town')[0]
assert.equal(markers('unknown')[0],single)
assert.equal(single.options.icon.html,'?')
assert.match(single.getElement()['aria-label'],/אין נתונים.*מרכז היישוב/)
single.getElement().keydown({key:'Enter',preventDefault(){},stopPropagation(){}})
assert.equal(openedCenter,families[0])
draw({...familyView,rows:[families[1],center(8,0,2)]})
assert.equal(markers('approx').length,0)
assert.match(markers('town')[0].getElement()['aria-label'],/2 מסגרות.*1 במרכז היישוב בלבד/)
draw({...familyView,rows:[center(8,0,2)]})
assert.equal(markers('town').length,0)
assert(!legend.innerHTML.includes('מרכז יישוב'))
host.clientWidth=0
draw({rows:[],origin:null,mode:'list'})
assert.equal(layers.size,0,'private locations must be removable even if the map is hidden')
assert.equal(legend.hidden,true)
assert.equal(legend.innerHTML,'')
console.log('Map radius, private places, saved search switch, vacancy badges, family clusters and hidden map reset passed.')
