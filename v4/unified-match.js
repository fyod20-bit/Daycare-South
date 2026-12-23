'use strict'

// National search preferences. Keep the explicit, local opt-ins for profile
// locations and recent address suggestions independent of one another.
;(function(root){
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'})
 const today=(now=Date.now())=>calendar.format(now)
 const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=29&&p[0]<34&&p[1]>=34&&p[1]<37
 const label=x=>typeof x==='string'?x.slice(0,160):''
 const clock=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)?x:''
 function portable(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return null
  const settings={
   age:[0,1,2].includes(p.age)?p.age:-1,
   entry:typeof p.entry==='string'&&/^202[67]-\d\d-\d\d$/.test(p.entry)&&p.entry>='2026-09-01'&&p.entry<'2027-09-01'&&
    Number.isFinite(Date.parse(p.entry))&&new Date(p.entry).toISOString().slice(0,10)===p.entry?p.entry:'',
   start:clock(p.start),end:clock(p.end),
   orientation:['religious','secular','mixed'].includes(p.orientation)?p.orientation:'any',
   persistLocation:p.persistLocation===true&&(point(p.home)||point(p.work))
  }
  for(const k of ['availability','shelter','recentOpen','reviews'])settings[k]=p[k]===true
  for(const k of ['radius','workRadius'])settings[k]=[0,1,2,3,5,10,15,20,30,50].includes(p[k])?p[k]:3
  if(settings.persistLocation){
   for(const k of ['home','work']){
    if(!point(p[k]))continue
    settings[k]=p[k].slice()
    settings[k+'Label']=label(p[k+'Label'])
    settings[k+'Approx']=p[k+'Approx']===true
   }
  }else settings.refill=!!(point(p.home)||point(p.work)||p.refill===true)
  return settings
 }
 function recent(list){
  return (Array.isArray(list)?list:[]).filter(a=>point(a?.p)&&label(a.name))
   .slice(0,5).map(({name,p,s})=>({name:label(name),p:p.slice(),s:label(s)}))
 }
 function remember(list,item){
  return recent([item,...recent(list).filter(x=>x.name!==item.name)])
 }
 // A positive gain is the sum of the additions within comparable classes.
 // Do not interpret newly reported classes as openings or old gaps as recent.
 function gain(points,age=-1,day=today()){
  if(!points||points.length<2||![-1,0,1,2].includes(age))return null
  const a=points.at(-2),b=points.at(-1)
  if(a.date>=b.date||b.date>day||Date.parse(day)-Date.parse(a.date)>=14*86400000)return null
  let n=null
  for(let i=0;i<3;i++){
   if(age!==-1&&age!==i)continue
   if(!Number.isInteger(a.slots[i])||!Number.isInteger(b.slots[i]))continue
   n=(n??0)+Math.max(0,b.slots[i]-a.slots[i])
  }
  return n===null?null:{n,from:a.date,to:b.date}
 }
 const api={portable,recent,remember,gain,today}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.UnifiedMatch=api
})(typeof window!=='undefined'?window:globalThis)
