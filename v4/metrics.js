'use strict'

// Optional counters for the public site. No queues, URL inspection or automatic
// click/error tracking. Call town and center only with a chosen directory item.
;(function () {
 if(window.MaonMetrics)return
 const key='maon-national-27:metrics49'
 const endpoint='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/metrics'
 const kinds=new Set(['load','refresh','map','history','push','community'])
 const recent=new Map()
 let counted=false,revoked=false

 function blocked(){
  return location.origin!=='https://maon-karov.pages.dev' ||
   navigator.globalPrivacyControl===true ||
   [navigator.doNotTrack,window.doNotTrack,navigator.msDoNotTrack].some(v=>v==='1'||v===1||v==='yes')
 }
 function consent(){
  if(revoked||blocked())return null
  try{
   const state=JSON.parse(localStorage.getItem(key))
   if(state?.allow===true)return state
  }catch{}
  return null
 }
 function enabled(){return Boolean(consent())}
 function wipe(){
  recent.clear()
  revoked=true
  try{
   localStorage.removeItem(key)
   return localStorage.getItem(key)===null
  }catch{return false}
 }
 function set(value){
  if(value!==true){wipe();return false}
  if(blocked())return false
  if(!enabled()){
   try{localStorage.setItem(key,JSON.stringify({allow:true}))}catch{return false}
   revoked=false
  }
  page()
  return enabled()
 }
 function visitor(state){
  const month=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit'}).format(Date.now())
  if(state.month===month&&typeof state.visitor==='string'&&/^[0-9a-f]{32}$/.test(state.visitor))return state.visitor
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  const id=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
  localStorage.setItem(key,JSON.stringify({allow:true,month,visitor:id}))
  return id
 }
 function post(event){
  try{
   fetch(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(event),
    credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',keepalive:true
   }).catch(()=>{})
  }catch{}
 }
 function record(event){
  if(navigator.onLine===false||!enabled())return
  const id=JSON.stringify(event),now=Date.now()
  if(now-recent.get(id)<300000)return
  recent.set(id,now)
  post(event)
 }
 function town(city){
  if(typeof city==='string'&&/^[א-ת][א-ת '"()־״׳-]{0,59}$/u.test(city))record({type:'town',city})
 }
 function center(id){
  if((typeof id==='string'||Number.isSafeInteger(id))&&/^[1-9]\d{0,8}$/.test(id))record({type:'center',center:String(id)})
 }
 function error(kind){
  if(kinds.has(kind))record({type:'error',kind})
 }
 function page(){
  if(counted||document.hidden||navigator.onLine===false)return
  const state=consent()
  if(!state)return
  try{
   const id=visitor(state)
   counted=true
   post({type:'page',visitor:id})
   center(document.querySelector('meta[name="maon-center"]')?.content)
   town(document.querySelector('meta[name="maon-city"]')?.content)
  }catch{}
 }
 window.MaonMetrics=Object.freeze({enabled,blocked,set,page,town,center,error,wipe})
 window.addEventListener('online',page)
 document.addEventListener('visibilitychange',page)
 page()
})()
