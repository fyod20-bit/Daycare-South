'use strict'
// Download one country-wide index, always the same four chunks, never a query.
// Packed rows store deltas of house number and lat/lon in 1e-5 degree units.
const nationalAddresses=(()=>{
 let index,request,failedAt=0
 const key=s=>s.normalize('NFKD').replace(/[^א-ת0-9]/g,'').replace(/יי+/g,'י').replace(/וו+/g,'ו')
 const strip=s=>s.replace(/^(?:דרך|רחוב|רח['׳.]?|שדרות|שד['׳.]?|שדר)\s+/,'')
 const streetKey=s=>key(strip(s))
 function parse(chunks){
  const data=new Uint8Array(chunks.reduce((n,c)=>n+c.byteLength,0))
  let offset=0
  for(const chunk of chunks){data.set(new Uint8Array(chunk),offset);offset+=chunk.byteLength}
  if(data[0]!==77||data[1]!==75||data[2]!==65||data[3]!==49)throw Error('address file version')
  offset=8+new DataView(data.buffer).getUint32(4,true)
  const [aliases,rows]=JSON.parse(new TextDecoder().decode(data.subarray(8,offset)))
  const towns=new Map(),lookup=new Map(),all=[]
  for(const [town,x,y,streets] of rows){
   const list=[]
   for(const [name,size] of streets){
    const plain=strip(name)
    const row={town,x,y,name,term:key(plain),reverse:key(plain.split(/\s+/).reverse().join(' ')),start:offset,end:offset+size}
    offset+=size;list.push(row);all.push(row)
   }
   towns.set(town,list);lookup.set(key(town),town)
  }
  if(offset!==data.length)throw Error('incomplete addresses')
  for(const [alias,town] of Object.entries(aliases)){
   if(key(alias)&&towns.has(town)&&!lookup.has(key(alias)))lookup.set(key(alias),town)
  }
  return {data,towns,lookup,all}
 }
 function load(refresh){
  if(request||Date.now()-failedAt<30000)return
  request=Promise.all([0,1,2,3].map(async i=>{
   const r=await fetch('addr-0'+i+'.bin?ui=4.3.0',{credentials:'omit',referrerPolicy:'no-referrer'})
   if(!r.ok)throw Error('address download')
   return r.arrayBuffer()
  })).then(parse).then(result=>{index=result;refresh?.()}).catch(()=>{failedAt=Date.now()}).finally(()=>{request=null})
 }
 function unpack(row){
  const points=Object.create(null)
  let i=row.start,n=0,x=row.x,y=row.y
  function read(){
   let v=0,j=0,b
   do{b=index.data[i++];v|=(b&127)<<j;j+=7}while(b&128)
   return v
  }
  function delta(){const v=read();return (v>>>1)^-(v&1)}
  while(i<row.end){
   n+=read();x+=delta();y+=delta()
   points[n||'']=[x/1e5,y/1e5]
  }
  return points
 }
 function search(q,scope,legacy){
  const {lookup,towns,all}=index
  const parts=q.replace(/[,;]+/g,' ').trim().split(/\s+/)
  const multiple=Array.isArray(scope)
  const selected=multiple?new Set(scope.map(t=>lookup.get(key(t))).filter(Boolean)):null
  const area=multiple?'':lookup.get(key(scope||''))
  let town='',text=parts.join(' ')
  // City before or after street, including multi-word city aliases.
  for(let i=Math.min(6,parts.length-1);i>=1;i--){
   const end=lookup.get(key(parts.slice(-i).join(' ')))
   if(end){town=end;text=parts.slice(0,-i).join(' ');break}
   const start=lookup.get(key(parts.slice(0,i).join(' ')))
   const outside=selected?!selected.has(start):area&&area!==start
   if(start&&outside&&/^\d+$/.test(parts.slice(i).join(' ')))continue
   if(start&&!(start==='שדרות'&&outside&&!q.startsWith('שדרות,'))){
    town=start;text=parts.slice(i).join(' ');break
   }
  }
  town=town||area
  if(!town&&scope&&!selected?.size)return []
  const m=text.match(/(?:^|\s)(\d{1,4})$/)
  const number=m?String(+m[1]):''
  const street=m?text.slice(0,m.index).trim():text
  const term=streetKey(street||town)
  if(!term||(!town&&!number&&!selected)||(!town&&term.length<2))return []
  const matches=[]
  // A qualified address may be an origin outside the selected areas.
  // An unqualified street should match only towns within the chosen union.
  const pool=town?towns.get(town):selected?[...selected].flatMap(t=>towns.get(t)):all
  for(const row of pool){
   const a=row.term,b=row.reverse
   const score=a===term||b===term?0:'ה'+term===a?1:a.startsWith(term)||b.startsWith(term)?2:
     term.length>=2&&(a.includes(term)||b.includes(term))?3:9
   if(score<9)matches.push({row,score})
  }
  matches.sort((a,b)=>a.score-b.score||a.row.name.length-b.row.name.length)
  const found=[],seen=new Set()
  for(const {row,score} of matches.slice(0,60)){
   const id=row.town+' '+row.term
   if(seen.has(id))continue
   seen.add(id)
   const points=unpack(row),south=legacy?.addresses?.[row.town]?.[row.name]
   if(south){
    if(number&&!points[number]&&south[number])points[number]=south[number]
    if(south[''])points['']=south['']
   }
   const hit=resolve(row.name,number,{[row.name]:points})
   hit.town=row.town;hit.name+=', '+row.town
   found.push({hit,rank:score+(number&&!points[number]?0.75:0)})
   if(found.length>=3&&(!number||found.filter(f=>f.hit.type==='מספר בית').length>=3))break
  }
  const best=found.sort((a,b)=>a.rank-b.rank)
  return best.filter(r=>best[0].rank>=1||r.rank<1).slice(0,3).map(r=>r.hit)
 }
 function suggest(q,legacy,scope,refresh){
  if(!/[א-ת]/.test(q)||(!scope&&!/[\d\s,]/.test(q.trim())))return []
  if(index)return search(q,scope,legacy)
  load(refresh)
  if(Array.isArray(scope))return []
  return legacy?suggestions(q,legacy,scope)
   .filter(x=>x.type!=='מרכז היישוב'&&(!scope||x.town===scope||q.includes(x.town)))
   .filter(x=>q.includes(x.town)||x.town===scope||/\d/.test(q)).slice(0,3):[]
 }
 return {suggest}
})()
