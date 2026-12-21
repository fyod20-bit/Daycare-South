'use strict'
function normalize(s){
 return s.replace(/[׳״"'`.,־\-]/g,' ').replace(/\s+/g,' ').trim().replace(/^(רחוב|רח|שדרות|שד|שדר) /,'').replace(/\s+/g,'').toLowerCase()
}
function resolve(name,number,A){
 const data=A[name],nums=Object.keys(data).filter(x=>/^\d+$/.test(x)&&data[Number(x)]).map(Number).sort((a,b)=>a-b)
 const n=Number(number),label=name+(number?' '+number:'')
 if(number&&data[number])return {name:label,p:data[number],type:'מספר בית',s:''}
 if(!number)return {name:label,p:data['']||data[nums[Math.floor(nums.length/2)]]||Object.values(data)[0],type:'רחוב',s:'מיקום משוער ברחוב. אפשר לדייק בבחירה במפה.'}
 const same=nums.filter(a=>a%2===n%2)
 const order=same.length>=2?same:nums,lo=order.filter(a=>a<n).pop(),hi=order.find(a=>a>n)
 if(lo&&hi&&data[lo]&&data[hi]&&hi-lo<=16&&L.latLng(data[lo]).distanceTo(data[hi])<500){
  return {name:label,p:data[lo].map((x,i)=>x+(data[hi][i]-x)*(n-lo)/(hi-lo)),type:'הערכה',s:'מיקום משוער בין בתים סמוכים. אפשר לדייק בבחירה במפה.'}
 }
 const near=nums.sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))[0]
 if(near&&data[near]&&Math.abs(near-n)<=4)return {name:label,p:data[near],type:'ליד בית '+near,s:'מספר הבית לא נמצא. המרחק מחושב מבית '+near+' ברחוב. אפשר לדייק במפה.'}
 return {name:label,p:resolve(name,'',A).p,type:'לפי רחוב',s:'מספר הבית לא נמצא. המרחק מחושב מנקודה משוערת ברחוב. אפשר לדייק במפה.'}
}
function suggestions(raw,geo,scope){
 const q=raw.trim(),number=q.match(/\d+/)?.[0]||''
 const items=[]
 if(!q)return []
 const towns=Object.keys(geo.towns).sort((a,b)=>b.length-a.length)
 const clean=q.replace(/[,]+/g,' ').replace(/\s+/g,' ').trim()
 let town=towns.find(t=>clean===t||clean.endsWith(' '+t))
 let street=town?clean.slice(0,-town.length).trim():clean
 if(!town){
  town=towns.find(t=>clean.startsWith(t+' ')&&(t!=='שדרות'||q.startsWith(t+',')||scope==='שדרות'))
  if(town)street=clean.slice(town.length).trim()
 }
 if(!town&&clean.startsWith('שדרות ')&&scope!=='אשקלון'&&Object.keys(geo.addresses['שדרות']).some(n=>normalize(n)===normalize(clean.slice(6).replace(/\d+/g,'')))){town='שדרות';street=clean.slice(6)}
 const term=normalize(street.replace(/\d+/g,''))
 const townItem=t=>({town:t,name:t,p:geo.towns[t],type:'מרכז היישוב',s:'מיון ממרכז היישוב. אפשר לדייק בבחירה במפה.'})
 if(town&&!term&&!number)items.push(townItem(town))
 const matches=[]
 if(term){
  for(const t of (town?[town]:towns)){
   const A=geo.addresses[t]||{}
   for(const name of Object.keys(A)){
    const n=normalize(name),reverse=normalize(name.split(' ').reverse().join(' '))
    let score=n===term||reverse===term?0:n==='ה'+term?1:n.startsWith(term)||reverse.startsWith(term)?2:n.includes(term)||reverse.includes(term)?3:10
    if(score===10)continue
    matches.push({t,A,name,score:score+(t===scope?-1.6:0)+(number&&!A[name][number]?0.4:0)})
   }
  }
  matches.sort((a,b)=>a.score-b.score||a.name.length-b.name.length)
  const seen=new Set()
  if(!town&&!number&&!matches.some(m=>m.score<=0))for(const t of towns.filter(t=>normalize(t).startsWith(term)).slice(0,2))items.push(townItem(t))
  for(const m of matches){
   const key=m.t+normalize(m.name);if(seen.has(key))continue;seen.add(key)
   const it=resolve(m.name,number,m.A);it.town=m.t;it.name+=', '+m.t;items.push(it)
   if(items.length===7)break
  }
 }
 return items
}
