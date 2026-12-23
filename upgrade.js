'use strict'
// This entry is new to 3.1.1. Older workers cache the home page even with a query.
;(()=>{
 const build=document.querySelector('meta[name="maon-build"]').content
 const updating=!!document.getElementById('updating')
 const home=new URL('./',location.href)
 home.hash=location.hash
 let leaving=false,engaged=!!location.hash
 const enter=()=>{
  if(leaving)return
  leaving=true
  home.searchParams.set('ui',build)
  location.replace(home.href)
 }
 if(updating){
  document.getElementById('home').href=home.href
  document.getElementById('retry').href='update.html'+location.hash
 }else{
  if(new URL(location.href).search==='?ui='+build)history.replaceState(history.state,'',home.href)
  // Never interrupt a search, an invite or an unsaved form.
  const interact=()=>{engaged=true}
  for(const event of ['pointerdown','keydown','input','scroll','hashchange']){
   addEventListener(event,interact,{capture:true,once:true,passive:true})
  }
 }
 const sw=navigator.serviceWorker
 if(!sw){if(updating)enter();return}
 const initiallyControlled=!!sw.controller
 if(updating&&!initiallyControlled){enter();return}
 function showRetry(){
  if(!updating||leaving)return
  document.querySelector('progress').hidden=true
  document.getElementById('message').textContent='העדכון עדיין לא הושלם. בדקו שיש חיבור לאינטרנט ונסו שוב. המידע ששמרתם לא נמחק.'
  document.getElementById('retry').hidden=false
 }
 const timer=updating?setTimeout(showRetry,25000):null
 const check=()=>sw.controller?.postMessage('maon:version')
 sw.addEventListener('message',event=>{
  const version=event.data?.build
  if(event.source!==sw.controller||event.data?.type!=='maon:version'||typeof version!=='string')return
  const compared=version.localeCompare(build,'en',{numeric:true})
  if(updating){
   if(compared>=0){clearTimeout(timer);enter()}
   return
  }
  if(compared<=0||!initiallyControlled||leaving)return
  if(!engaged&&!location.hash&&document.visibilityState==='visible'&&!document.querySelector('dialog[open]')){
   leaving=true
   location.reload()
   return
  }
  const notice=document.getElementById('upgradeNotice')
  notice.hidden=false
  notice.querySelector('button').onclick=()=>{notice.hidden=true}
 })
 sw.addEventListener('controllerchange',check)
 // Keep the registration scope, family keys and notification subscription intact.
 sw.register('sw.js?ui='+build,{scope:'./',updateViaCache:'none'}).then(reg=>{
  check()
  if(updating&&!reg.installing&&!reg.waiting)return reg.update()
 }).catch(()=>{check();showRetry()})
 if(!updating)document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible')check()
 })
})()
