'use strict'
const csvUrl='https://opendata.hasadna.org.il/dataset/ba3c931d-18ea-4811-a711-a09a865cc104/resource/47648aad-57a6-4f2f-830d-02fa425e954b/download/tamat-facilities.csv'
function readCSV(text){
 const rows=[];let row=[],field='',q=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(q&&text[i+1]==='"'){field+='"';i++}else q=!q
  }else if(!q&&(c===','||c==='\n')){
   row.push(field);field=''
   if(c==='\n'){if(row.length>1)rows.push(row);row=[]}
  }else if(c!=='\r'&&c!=='\uFEFF')field+=c
 }
 if(q)throw Error('Incomplete CSV')
 if(row.length)rows.push([...row,field])
 const fields=rows.shift()
 if(!fields||!fields.includes('available_places_babies')||rows.some(r=>r.length!==fields.length))throw Error('Unknown file')
 return rows.map(r=>Object.fromEntries(r.map((x,i)=>[fields[i],x.trim()])))
}
function stamp(s){
 const m=/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s)
 if(!m)return 0
 const t=Date.UTC(+m[3],+m[2]-1,+m[1]),d=new Date(t)
 return d.getUTCDate()===+m[1]&&d.getUTCMonth()===+m[2]-1?t:0
}
function makeData(text,towns,config){
 const result=[],seen=new Set(),raw=readCSV(text)
 for(const r of raw){
  if(!/^תשפז$/.test(r.school_year.replace(/[^א-ת]/g,''))||r.facility_type!=='מעון')continue
  const id=Number(r.symbol_mol),fix=config.fixed[id]||{},city=fix.city||r.address_city
  if(!Object.hasOwn(towns,city))continue
  if(!Number.isInteger(id)||id<=0||seen.has(id)||!r.name||!stamp(r.last_updated))throw Error('Invalid record')
  seen.add(id)
  const vals=kind=>['babies','toddlers','adults'].map(age=>{
   const v=r[kind+'_places_'+age];if(!/^\d{1,4}$/.test(v))throw Error('Unknown vacancy');return +v
  })
  let pos=fix.pos||[+r.lat_WGS84,+r.long_WGS84],level=fix.level||'exact',addr=fix.addr||r.address.split(',')[0].trim()
  const t=towns[city]
  if(!pos.every(Number.isFinite)||Math.hypot((pos[0]-t[0])*111,(pos[1]-t[1])*94)>(city==='אשקלון'?5.3:city==='נתיבות'||city==='שדרות'?3.5:1.8)){
   pos=t;level='town';if(!fix.addr)addr=''
  }
  if(/מקלט|^\d+$| 0$/.test(addr)){addr='';level='town';pos=t}
  if(!addr)addr='כתובת לא מאומתת'
  result.push({id,moe:r.symbol_moe,city,addr,level,pos,name:r.name,available:vals('available'),total:vals('total'),date:r.last_updated,year:r.school_year,phone:fix.phone||(/^0[0-9]{8,9}$/.test(r.phone_main.replace(/[^0-9]/g,''))?r.phone_main.replace(/[^0-9+-]/g,''):''),owner:r.owner_legal,program:r.daycare_type||'',committee:r.admission_committee==='True'?true:r.admission_committee==='False'?false:null,license:r.license_status,note:fix.note||''})
 }
 if(result.length<75||['אשקלון','שדרות','נתיבות'].some(c=>result.filter(d=>d.city===c).length<12))throw Error('Partial file')
 return [...result,...config.extra.filter(x=>!seen.has(x.id)&&!result.some(d=>!x.id&&d.city===x.city&&((x.moe&&d.moe===x.moe)||(d.name===x.name&&d.addr===x.addr))))]
}
if(typeof module!=='undefined')module.exports={makeData,stamp,csvUrl,readCSV}
