'use strict'
// One deliberate click per route. No background geocoding, matrix requests or persistent route cache.
;(function(root){
 const allowed=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=29&&p[0]<=33.6&&p[1]>=34&&p[1]<=36.1
 const eligible=d=>!!d&&d.level==='exact'&&allowed(d.pos)&&d.kind!=='family'&&
   (!d.kind||!!root.MaonCategories&&root.MaonCategories.id(d)!=='family')&&!d.addressConflict&&!d.caution&&!d.note&&!callbacks?.caution?.(d)
 const rad=Math.PI/180
 const meters=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos((a[0]+b[0])*rad/2))*111195
 // Local tangent plane in metres. Distance is to the closest point on a
 // segment (including its endpoints), never interpreted as a vehicle detour.
 function distanceToPath(p,line){
  const x=111195*Math.cos(p[0]*rad),y=111195
  let best=Infinity
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],ax=(a[1]-p[1])*x,ay=(a[0]-p[0])*y
   const dx=(b[1]-a[1])*x,dy=(b[0]-a[0])*y
   const t=Math.min(1,Math.max(0,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)))
   best=Math.min(best,(ax+t*dx)**2+(ay+t*dy)**2)
  }
  return Math.sqrt(best)
 }
 const lengthLabel=m=>m<995?Math.round(m)+' מ׳':(m/1000).toFixed(1)+' ק״מ'
 const minutes=s=>Math.max(1,Math.round(s/60))+' דק׳'
 const modeLabel=mode=>mode==='foot'?'הליכה':'נסיעה'
 function url(points,mode){
  if(!['foot','car'].includes(mode)||points.length!==2||!points.every(allowed)||meters(...points)<15)throw Error('Invalid route')
  // FOSSGIS uses separate routing graphs and the OSRM v1 driving token on each endpoint.
  return 'https://routing.openstreetmap.de/routed-'+mode+'/route/v1/driving/'+points.map(([y,x])=>x.toFixed(5)+','+y.toFixed(5)).join(';')+
   '?overview=simplified&geometries=geojson&steps=false&alternatives=false&generate_hints=false'
 }
 function parse(data,points,mode){
  const r=data?.routes?.[0],path=r?.geometry?.coordinates
  if(data?.code!=='Ok'||r?.geometry?.type!=='LineString'||!Array.isArray(path)||path.length<2||path.length>12000||
     !Number.isFinite(r.duration)||r.duration<=0||!Number.isFinite(r.distance)||r.distance<=0)throw Error('Missing route')
  const line=path.map(p=>[p[1],p[0]])
  if(!line.every(allowed)||meters(line[0],points[0])>200||meters(line[line.length-1],points[1])>200)throw Error('Unmatched endpoints')
  return {line,distance:r.distance,seconds:r.duration,mode}
 }
 const local=(points,mode)=>{
  const distance=meters(...points)
  return {line:points,distance,seconds:distance*3.6/(mode==='foot'?4.8:30),mode,local:true}
 }
 const names={home:'הבית',work:'העבודה',origin:'נקודת המוצא',anchor:'המוצא הזמני'}
 const attr='<small class="jr-attribution"><a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener noreferrer">OSRM · FOSSGIS</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">תיקון המפה</a></small>'
 const privacy='<p class="jr-privacy">בחישוב לפי דרכים, שתי נקודות המסלול יישלחו לשירות החיצוני FOSSGIS. הבקשה נשמרת ביומן השרת ועשויה לחשוף מיקום אישי. אומדן בקו אווירי מחושב במכשיר בלבד.</p>'
 const modeOptions='<option value="car">נסיעה ברכב</option><option value="foot">הליכה ברגל</option>'
 const btn=(id,text,cls='soft')=>'<button type="button" class="'+cls+'" data-jr="'+id+'">'+text+'</button>'
 const send=btn('send','אני מאשר/ת לשלוח את שתי הנקודות לחישוב הזה','soft')
 const select=(key,title,html)=>'<label>'+title+'<select data-jr-field="'+key+'">'+html+'</select></label>'
 const selectMode=select('mode','דרך הגעה',modeOptions)
 const icon='<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><circle cx="5" cy="18" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9"/></svg>'
 let host,callbacks,active=null,anchor=null,fingerprint='',currentPlace=null,mode='car',band=500,from='',to='',busy=false,last=-Infinity,pending=null
 const field=(node,key)=>node.querySelector('[data-jr-field="'+key+'"]')
 const pointList=()=>{
  const raw=callbacks?.points?.()||{},out={}
  for(const k of ['home','work','origin']){
   if(!allowed(raw[k])||raw[k+'Approx']||Object.values(out).some(p=>meters(p,raw[k])<1))continue
   if(k==='origin'&&['home','work'].some(j=>raw[j+'Approx']&&allowed(raw[j])&&meters(raw[j],raw[k])<1))continue
   out[k]=raw[k].slice()
  }
  if(anchor)out.anchor=anchor.slice()
  return out
 }
 const options=list=>Object.keys(list).map(k=>'<option value="'+k+'">'+names[k]+'</option>').join('')
 const result=trip=>modeLabel(trip.mode)+' · '+lengthLabel(trip.distance)+' · כ־'+minutes(trip.seconds)+
  (trip.local?' בקו אווירי, לפי '+(trip.mode==='foot'?'4.8':'30')+' קמ״ש. בפועל הדרך עשויה להיות ארוכה יותר.':' לפי דרכים, ללא נתוני עומס בזמן אמת.')
 const status=node=>node.querySelector('[data-jr-status]')
 const say=(node,msg)=>{const el=status(node);if(el)el.textContent=msg}
 const action=(node,k)=>node.querySelector('[data-jr="'+k+'"]')
 const pair=(list,a,b)=>list[a]&&list[b]&&meters(list[a],list[b])>=15
 function defaults(list){
  const keys=Object.keys(list)
  if(!list[from])from=list.anchor?'anchor':keys[0]
  if(!pair(list,from,to))to=keys.find(k=>pair(list,from,k))
 }
 function render(open=false,message=''){
  if(!host)return
  const list=pointList(),ready=Object.keys(list).length>0
  defaults(list)
  const ok=!!pair(list,from,to)
  const controls='<div class="jr-actions">'+btn('profile','הגדרת בית ועבודה')+
    btn('pick',ready?'בחירת נקודה אחרת במפה':'בחירת נקודה במפה')+
    (list.origin&&!anchor?btn('pin','שמירת המוצא למסלול הזה'):'')+
    (anchor?btn('unpin','שחרור המוצא הזמני'):'')+'</div>'
  const caption=active?'עד '+lengthLabel(band)+' מה'+(active.local?'קו האווירי':'מסלול')+' · '+names[active.a]+' ← '+names[active.b]:'לאורך הדרך'
  host.innerHTML='<div class="jr-wrap"><details class="jr-main"'+(open?' open':'')+'><summary title="חיפוש לאורך הדרך">'+icon+'<span>'+caption+'</span></summary><div class="jr-body">'+
   (ok?'<div class="jr-grid">'+select('from','יציאה',options(list))+select('to','יעד',options(list))+selectMode+
    select('band','מרחק מהדרך',[200,500,1000,2000,5000].map(m=>'<option value="'+m+'">עד '+lengthLabel(m)+'</option>').join(''))+'</div>'+
    '<p>רק מסגרות שמיקומן ידוע ברמת כתובת. המרחק מהדרך נמדד בקו אווירי ואינו זמן הסטייה.</p>'+
    privacy+'<div class="jr-actions">'+btn('local','סינון מקומי לפי קו אווירי','primary')+send+'</div>':
    '<p>בחרו שתי נקודות מדויקות במרחק של 15 מ׳ לפחות. אפשר להגדיר בית ועבודה בהעדפות, או לבחור מוצא במפה, לשמור אותו למסלול ולבחור נקודה שנייה. נקודות משוערות לא יישלחו.</p>')+
   '<p role="status" data-jr-status></p>'+controls+(ok?attr:'')+'</div></details>'+
   (active?btn('clear','ביטול מסלול'):'')+'</div>'+(active?'<div class="jr-result" role="status">'+(active.failed?'שירות הדרכים לא זמין. מוצג אומדן מקומי בלבד. ':'')+result(active)+(active.local?'':attr)+'</div>':'')
  if(ok){
   for(const [key,val] of Object.entries({from,to,mode,band}))field(host,key).value=val
  }
  say(host,message)
 }
 function update(open=false){
  const expanded=!!host?.querySelector('details')?.open
  render(open||expanded)
  callbacks?.changed?.()
 }
 function cancel(){
  pending?.abort();pending=null;busy=false
 }
 function clear(notify=true){
  cancel()
  active=anchor=currentPlace=null;from=to='';mode='car';band=500
  fingerprint=JSON.stringify(pointList())
  render()
  if(notify)callbacks?.changed?.()
 }
 function sync(){
  if(!host)return
  const list=pointList(),sig=JSON.stringify(list)
  if(sig===fingerprint)return
  const open=host.querySelector('details')?.open
  cancel()
  if(active&&(!pair(list,active.a,active.b)||meters(list[active.a],active.ends[0])>1||meters(list[active.b],active.ends[1])>1))active=null
  fingerprint=sig
  render(open)
 }
 function init(config){
  callbacks=config;host=document.getElementById('journey')
  if(!host)return
  fingerprint=JSON.stringify(pointList())
  render()
  document.addEventListener('click',clicked)
  document.addEventListener('change',changed)
 }
 const gap=d=>{
  if(!active||!eligible(d))return Infinity
  if(!active.gaps.has(d))active.gaps.set(d,distanceToPath(d.pos,active.line))
  return active.gaps.get(d)
 }
 const matches=d=>!active||gap(d)<=band
 const summary=d=>active&&Number.isFinite(gap(d))?'<span class="jr-distance">'+lengthLabel(gap(d))+(active.local?' מהקו האווירי':' מהמסלול בקו אווירי')+'</span>':''
 const geometry=()=>active&&{line:active.line,local:!!active.local}
 function panel(d){
  if(!host||!eligible(d))return ''
  currentPlace=d
  const list=pointList(),keys=Object.keys(list)
  const link='https://www.google.com/maps/dir/?api=1&amp;destination='+encodeURIComponent(d.pos.join(','))
  const maps='<a class="soft" rel="noopener noreferrer" target="_blank" href="'+link+'">פתיחת היעד במפות Google</a>'
  const distances=keys.map(k=>{
   const m=meters(list[k],d.pos)
   return '<div><strong>'+names[k]+'</strong><span>'+lengthLabel(m)+' · כ־'+minutes(m*.75)+' הליכה · כ־'+minutes(m*.12)+' נסיעה</span></div>'
  }).join('')
  return '<details class="jr-place" data-jr-id="'+encodeURIComponent(String(d.id||d.name))+'"><summary>'+icon+'זמן הליכה ונסיעה</summary><div class="jr-body">'+
    (keys.length?'<div class="jr-distances">'+distances+'</div><p>אומדן מקומי בקו אווירי לפי 4.8 קמ״ש בהליכה ו־30 קמ״ש בנסיעה. הדרך בפועל עשויה להיות ארוכה יותר.</p>'+
     '<div class="jr-grid">'+select('from','יציאה',options(list))+selectMode+'</div>'+privacy+
     '<div class="jr-actions">'+send+maps+'</div><p role="status" data-jr-status></p>'+attr:
     '<p>להערכת זמן הגעה הגדירו נקודת מוצא מדויקת במפה או בית ועבודה בהעדפות החיפוש.</p><div class="jr-actions">'+maps+'</div>')+'</div></details>'
 }
 function apply(points,m,a,b,trip){
  active={...trip,ends:points,a,b,mode:m,gaps:new WeakMap()}
  from=a;to=b;mode=m
  render(false)
  callbacks.changed()
  action(host,'clear')?.focus({preventScroll:true})
 }
 function changed(e){
  const el=e.target,container=el.closest?.('.jr-main,.jr-place')
  if(!container||!el.dataset.jrField)return
  cancel()
  action(container,'send').disabled=false
  if(container.matches('.jr-place')){say(container,'');return}
  const k=el.dataset.jrField,list=pointList()
  if(k==='band'){
   band=Number(el.value)
   if(active)update(true)
   return
  }
  if(k==='from')from=el.value
  if(k==='to')to=el.value
  if(k==='mode')mode=el.value
  if(!pair(list,from,to)){
   const other=k==='from'?'to':'from',next=Object.keys(list).find(j=>pair(list,el.value,j))
   if(next){
    field(host,other).value=next
    if(other==='to')to=next;else from=next
   }
  }
  say(container,active?'לחצו על חישוב כדי להחליף את המסלול הפעיל.':'')
 }
 async function clicked(e){
  const button=e.target.closest?.('[data-jr]')
  if(!button||button.disabled||!callbacks)return
  const k=button.dataset.jr
  if(k==='clear')return clear()
  if(k==='profile'||k==='pick')return callbacks[k]?.()
  const list=pointList()
  if(k==='pin'||k==='unpin'){
   cancel();active=null;anchor=k==='pin'&&list.origin?list.origin.slice():null
   from=anchor?'anchor':'';to=''
   fingerprint=JSON.stringify(pointList());update(true);return
  }
  const box=button.closest('.jr-main,.jr-place')
  if(!box)return
  const card=box.matches('.jr-place')
  const a=field(box,'from').value,b=card?null:field(box,'to').value,m=field(box,'mode').value
  if(card&&(!eligible(currentPlace)||encodeURIComponent(String(currentPlace.id||currentPlace.name))!==box.dataset.jrId))return
  const points=[list[a],card?currentPlace.pos.slice():list[b]]
  if(!points.every(allowed)||meters(...points)<15){say(box,'בחרו שתי נקודות מדויקות במרחק של 15 מ׳ לפחות.');return}
  if(k==='local'&&!card){cancel();apply(points,m,a,b,local(points,m));return}
  if(k!=='send')return
  if(busy||Date.now()-last<1100){say(box,'המתינו רגע לסיום הבקשה הקודמת ונסו שוב.');return}
  busy=true;last=Date.now();button.disabled=true
  const controller=new AbortController()
  pending=controller
  const timer=setTimeout(()=>controller.abort(),12000)
  say(box,'מחשבים מסלול לפי דרכים…')
  let trip
  try{
   const res=await fetch(url(points,m),{credentials:'omit',cache:'no-store',referrerPolicy:'origin',redirect:'error',signal:controller.signal})
   if(!res.ok)throw Error('Unavailable')
   trip=parse(await res.json(),points,m)
  }catch{
   trip={...local(points,m),failed:true}
  }finally{
   clearTimeout(timer)
   button.disabled=false
  }
  if(pending!==controller)return
  pending=null;busy=false
  if(!box.isConnected)return
  if(card)say(box,(trip.failed?'שירות הדרכים לא זמין. מוצג אומדן מקומי בלבד. ':'')+result(trip))
  else apply(points,m,a,b,trip)
 }
 const api={init,sync,clear,matches,summary,geometry,panel}
 if(typeof module!=='undefined'&&module.exports)module.exports={...api,allowed,eligible,meters,distanceToPath,parse,local,url}
 else root.MaonJourney=api
})(globalThis)
