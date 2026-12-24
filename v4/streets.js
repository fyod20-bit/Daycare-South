'use strict'
// Leaflet owns gestures, fit, selections, accessible pins and coordinates.
// The non-interactive vector surface tracks its viewport in CSS pixels.
function streetLayer(map,onState){
 const host=map.getContainer()
 let active=null,retryTimer=0
 const visible=()=>!!(host.clientWidth&&host.clientHeight)
 const isDark=()=>document.body.classList.contains('dark')
 const options={credentials:'omit',referrerPolicy:'no-referrer'}
 async function json(url,signal){
  const result=await fetch(url,{...options,signal})
  if(!result.ok)throw Error('Map data unavailable')
  return result.json()
 }
 function state(value){
  host.classList.toggle('mk-ready',value==='ready')
  onState(value)
 }
 function reset(){
  clearTimeout(retryTimer)
  const old=active
  active=null
  if(old){
   clearTimeout(old.timeout)
   old.controller.abort()
   old.surface?.remove()
  }
  state('loading')
 }
 function fail(job){
  if(active!==job)return
  reset()
  state('failed')
  // Do not loop on paint or after switching to the list.
  active={controller:new AbortController(),failed:true}
  retryTimer=setTimeout(retry,60000)
 }
 function retry(){
  if(active?.failed){reset();refresh()}
 }
 function ready(job){
  if(active!==job)return
  clearTimeout(job.timeout)
  state('ready')
 }
 async function canvas(job){
  if(active!==job||job.canvas)return
  job.canvas=true
  clearTimeout(job.timeout)
  job.surface?.remove()
  job.surface=null
  state('loading')
  try{
   await import('./street-canvas.js?ui=5.4.1')
   if(active!==job)return
   if(!visible())return reset()
   job.surface=window.MaonCanvasMap(map,{tiles:job.tiles,dark:isDark(),
    ready:()=>ready(job),failure:()=>queueMicrotask(()=>fail(job))})
  }catch{fail(job)}
 }
 async function vector(job){
  const [lib,day,night]=await Promise.all([
   import('./vendor/maplibre-6.23.1/maplibre-gl.mjs'),
   json('bright-base.json?ui=5.4.1',job.controller.signal),
   json('liberty-base.json?ui=5.4.1',job.controller.signal)
  ])
  if(active!==job||job.canvas)return
  if(!visible())return reset()
  const el=document.createElement('div')
  el.className='mk-vector'
  el.setAttribute('aria-hidden','true')
  el.inert=true
  host.prepend(el)
  let gl,dark=isDark(),width=host.clientWidth,height=host.clientHeight
  const style=()=>StreetStyle.style(dark?night:day,dark,job.tiles)
  function camera(){
   const {lng,lat}=map.getCenter()
   // MapLibre's world at zoom zero is twice the size of Leaflet's.
   return {center:[lng,lat],zoom:map.getZoom()-1}
  }
  function sync(){
   if(!visible())return
   if(width!==host.clientWidth||height!==host.clientHeight){
    width=host.clientWidth;height=host.clientHeight
    gl.resize()
   }
   gl.jumpTo(camera())
  }
  job.surface={
   remove(){map.off('move resize',sync);gl?.remove();el.remove()},
   theme(next){
    if(next===dark)return
    dark=next
    gl.setStyle(style(),{diff:false})
   }
  }
  gl=new lib.Map({container:el,...camera(),style:style(),interactive:false,attributionControl:false,
   trackResize:false,fadeDuration:0,renderWorldCopies:false,pixelRatio:Math.min(2,window.devicePixelRatio||1),
   transformRequest:url=>({url,...options})})
  map.on('move resize',sync)
  const fallback=()=>queueMicrotask(()=>canvas(job))
  gl.on('webglcontextlost',fallback)
  gl.on('error',e=>{
   // A missing font range must not hide usable streets.
   if(e.tile||e.sourceId==='openmaptiles'||!gl.isStyleLoaded())fallback()
  })
  gl.on('load',()=>{if(!job.canvas)ready(job)})
 }
 async function start(job){
  try{
   job.timeout=setTimeout(()=>fail(job),12000)
   const meta=await json(StreetStyle.provider+'/planet',job.controller.signal)
   if(active!==job)return
   clearTimeout(job.timeout)
   job.tiles=StreetStyle.tileURL(meta)
   if(!visible())return reset()
   if(!window.WebGL2RenderingContext)return canvas(job)
   job.timeout=setTimeout(()=>canvas(job),16000)
   await vector(job)
  }catch{
   if(job.tiles)canvas(job)
   else fail(job)
  }
 }
 function refresh(){
  if(!visible())return
  if(active){active.surface?.theme(isDark());return}
  active={controller:new AbortController()}
  start(active)
 }
 window.addEventListener('online',retry)
 return {refresh,reset}
}
