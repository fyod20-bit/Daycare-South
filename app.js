'use strict'
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const paths={
 share:'M8 11l8-5M8 13l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
 sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 refresh:'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
 book:'M4 4h16v13H9l-5 4zM8 9h8M8 13h5',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v6M12 7v.3',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 cross:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 list:'M4 5h.1M9 5h12M4 12h.1M9 12h12M4 19h.1M9 19h12',
 map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',
 phone:'M6 3H4C2 3 2 5 3 9c2 6 6 10 12 12 4 1 6 1 6-1v-4l-5-2-2 2c-3-1-5-3-6-6l2-2-2-5Z',
 home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9'
}
const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
$$('i').forEach(e=>e.innerHTML=icon(e.dataset.icon))
$('#about').onclick=()=>$('#info').showModal();$('#info .close').onclick=()=>$('#info').close()
const ages=['תינוקות','פעוטות','בוגרים'], mobile=()=>matchMedia('(max-width:760px)').matches;
const map=L.map('map',{scrollWheelZoom:false,zoomControl:false,zoomSnap:.1,zoomDelta:1,minZoom:9,maxZoom:18,zoomAnimation:false,attributionControl:false,maxBounds:[[31.29,34.19],[31.91,35.02]],maxBoundsViscosity:1}).setView([31.526,34.594],14);
L.control.attribution({prefix:false,position:'bottomleft'}).addTo(map)
L.control.zoom({zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map)
L.control.scale({imperial:false,position:'bottomleft'}).addTo(map)
const pins=L.layerGroup().addTo(map),lines=L.layerGroup().addTo(map)
let scope='שדרות',geo={towns:{},addresses:{}},notes={stories:{},refs:{}},config,checked=0,base=[]
const stories=d=>notes.stories[d.id||d.name]||[]
function matches(d){
 const filter=$('#source').value
 return (!scope||d.city===scope)&&(!filter||stories(d).some(x=>filter==='story'||x.kind===(filter==='media'?'כתבה':'חוות דעת')))
}
let centers=[],visible=[],A={},age=-1,origin=null,selected=null,picking=false,home=null,items=[],idx=-1
const query=$('#query'),opts=$('#options'),rows=$('#rows'),details=$('#details')
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function format(d){return d<1000?Math.round(d)+' מ׳':(d/1000).toFixed(2)+' ק״מ'}
function chooseAge(i){
 age=i;$$('#ages button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i+1));render()
}
function listing(d,detail=false){
 const avail=d.available;
 const title='<span class="num">'+d.rank+'</span>'+safe(d.name)
 const label=d.state==='unknown'?'לא ידוע':d.free===0?(age>=0&&!d.total[age]?'אין כיתה':'מלא'):d.free===1?'מקום פנוי':d.free+' פנויים'
 const top='<div class="top">'+(detail?'<h3 class="name">'+title+'</h3>':'<button class="name" aria-label="הצגה במפה של '+safe(d.name)+' '+(d.id||'')+'">'+title+'</button>')+'<span class="badge">'+label+'</span></div>'
 const meta='<div class="meta">'+safe(d.city)+(d.addr==='כתובת לא מאומתת'?'':' · '+safe(d.addr))+(d.id?'<span>· סמל '+d.id+'</span>':'')+(origin?'<b>'+(d.level==='town'||d.level==='near'?'≈ ':'')+format(d.distance)+'</b>':'')+'</div>'
 const stats=avail?'<div class="counts">'+ages.map((a,i)=>'<span class="'+(age===i?'chosen':'')+'">'+a+' <b class="'+(avail[i]?'':'zero')+'">'+(d.total[i]?avail[i]:'–')+'</b></span>').join('')+'</div>':'<div class="note">אין נתוני זמינות לתשפ״ז</div>'
 const phone=d.phone?'<a class="tel" aria-label="חיוג אל '+safe(d.name)+'" href="tel:'+d.phone.replaceAll('-','')+'" title="'+d.phone+'">'+icon('phone')+'</a>':''
 const url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent((d.addr==='כתובת לא מאומתת'?'מעון '+d.name:d.addr)+', '+d.city)
 const links='<div class="links">'+(d.phone?'<a href="tel:'+d.phone.replaceAll('-','')+'">'+icon('phone')+'<bdi>'+d.phone+'</bdi></a>':'')+'<a rel="noopener" href="'+url+'" target="_blank">'+icon('map')+' ניווט</a></div>'
 const kinds=[...new Set(stories(d).map(x=>x.kind))]
 const hint=d.level==='town'?'מיקום לפי מרכז היישוב':d.level==='near'?'מיקום משוער':''
 const rev='<div class="revline"><button type="button" class="review">'+icon('book')+(kinds.length?kinds.slice(0,2).join(' · '):'ביקורות ומקורות')+' ‹</button><small>'+hint+'</small></div>'
 return top+meta+'<div class="rowfooter">'+stats+(detail?'':phone)+'</div>'+(d.note?'<div class="extra">'+safe(d.note)+'</div>':'')+rev+(detail?((d.owner?'<div class="owner">'+safe(d.owner)+'</div>':'')+links):'')
}
function calc(){
 visible=centers.map(d=>{
  d.free=d.available?(age<0?d.available.reduce((a,b)=>a+b,0):d.available[age]):null
  d.state=d.free===null?'unknown':d.free>0?'open':'full'
  d.distance=origin?map.distance(origin,d.pos):0
  return d
 }).filter(d=>matches(d)&&(!$('#vacant').checked||d.free>0))
 visible.sort((a,b)=>origin?a.distance-b.distance||a.name.localeCompare(b.name,'he'):Number(!a.available)-Number(!b.available)||a.name.localeCompare(b.name,'he'))
 visible.forEach((d,i)=>d.rank=i+1)
}
function mark(){
 if(!map.getSize().x)return
 pins.clearLayers();lines.clearLayers()
 const small=mobile(),size=small?(map.getSize().y<335?25:28):33,taken=[]
 const w=map.getSize().x,h=map.getSize().y
 const blocked=p=>{
  if(!small)return false
  const q=map.layerPointToContainerPoint(p)
  return q.x<16||q.x>w-16||q.y<16||q.y>h-17||(q.x>w-235&&q.y>h-62)||(q.x<64&&q.y<95)||(q.x>w-180&&q.y<59)
 }
 if(home)home.remove()
 home=null
 if(origin){
  taken.push(map.latLngToLayerPoint(origin))
  home=L.marker(origin,{title:'נקודת מוצא',icon:L.divIcon({className:'origin',html:icon('home'),iconSize:[32,32]}),zIndexOffset:1200,interactive:false}).addTo(map)
 }
 const z=map.getZoom()
 const grouped=!scope&&z<13.4&&!selected
 $('#legend').classList.toggle('grouped',grouped)
 if(grouped){
  const clusters=[]
  for(const d of visible){
   const ll=geo.towns[d.city],p=map.latLngToLayerPoint(ll)
   let g=clusters.find(o=>o.p.distanceTo(p)<36)
   if(!g){g={ll,p,cities:new Set(),ds:[]};clusters.push(g)}
   g.cities.add(d.city);g.ds.push(d)
  }
  for(const g of clusters){
   const names=[...g.cities],title=names.join(' · ')+' — '+g.ds.length+' מעונות'
   let p=g.p
   if(origin&&taken[0].distanceTo(p)<35){
    for(let i=0;i<12;i++){let a=i*Math.PI/6,pp=p.add([37*Math.cos(a),37*Math.sin(a)])
     if(taken[0].distanceTo(pp)>34&&clusters.every(h=>h===g||h.p.distanceTo(pp)>34)){p=pp;break}
    }
    if(p===g.p)p=p.add([35,0])
   }
   const m=L.marker(map.layerPointToLatLng(p),{title,icon:L.divIcon({className:'marker cluster',html:String(g.ds.length),iconSize:[34,34]})}).addTo(pins)
   m.getElement().setAttribute('aria-label',title)
   m.on('click',()=>picking?fromMap(g.ll):g.ds.length===1?select(g.ds[0],true):names.length===1?changeTown(names[0]):map.setView(g.ll,z+1.6))
  }
  return
 }
 for(const d of visible){
  const orig=map.latLngToLayerPoint(d.pos)
  let p=orig
  const q=map.layerPointToContainerPoint(orig)
  const inView=q.x>12&&q.y>12&&q.x<w-12&&q.y<h-12&&map.getZoom()<15.5
  for(let n=0;n<160&&((inView&&blocked(p))||taken.some(t=>p.distanceTo(t)<size+2));n++){
   const a=(n%12)*Math.PI/6+(.65*d.rank),r=(size+3)*(1+Math.floor(n/12)*.53)
   p=orig.add([r*Math.cos(a),r*Math.sin(a)])
  }
  taken.push(p)
  const ll=map.layerPointToLatLng(p)
  if(p!==orig)L.polyline([d.pos,ll],{color:'#37536c',opacity:.6,weight:1.3,interactive:false}).addTo(lines)
  const marker=L.marker(ll,{title:d.name+' • '+d.addr,icon:L.divIcon({className:'marker '+d.state+(selected===d?' active':''),html:String(d.rank),iconSize:[size,size]}),zIndexOffset:selected===d?1000:0}).addTo(pins)
  marker.getElement().setAttribute('aria-label',d.name+' '+d.addr+' '+(d.free===null?'ללא נתונים':d.free+' מקומות פנויים'))
  marker.on('click',()=>picking?fromMap(d.pos):select(d,true))
 }

}
function fit(){
 if(!map.getSize().x||!centers.length)return
 if(!visible.length){if(scope)map.setView(geo.towns[scope],14);return}
 const coord=visible.map(d=>d.pos);if(origin)coord.push(origin)
 const sm=mobile()
 map.fitBounds(coord,{paddingTopLeft:sm?[43,62]:[85,76],paddingBottomRight:sm?[43,68]:[85,86],maxZoom:visible.every(d=>d.level==='town')?14:16.2,animate:false})
}
function deselect(){
 selected=null;details.hidden=true;$('.selected')?.classList.remove('selected');mark()
}
function select(d,scroll=false){
 if(mobile())setMove(false)
 pick(false);selected=d;details.className=d.state;details.innerHTML='<button class="close" aria-label="סגירה">×</button>'+listing(d,true);details.hidden=false;
 $('#details .close').onclick=deselect;$('#details .review').onclick=()=>report(d);details.scrollTop=0
 $('.selected')?.classList.remove('selected')
 const row=rows.children[d.rank-1];row.classList.add('selected')
 if(mobile())jumpTo('map')
 else if(scroll)row.scrollIntoView({block:'nearest'})
 map.invalidateSize({pan:false})
 let z=Math.max(map.getZoom(),16),w=map.getSize().x,h=map.getSize().y
 const dest=map.project(d.pos,z).add([w>700?-65:0,Math.max(0,Math.min(h/2-45,details.offsetHeight/2+(mobile()?-12:12)))])
 map.setView(map.unproject(dest,z),z,{animate:false});mark()
}
function render(){
 if(mobile())setMove(false)
 selected=null;details.hidden=true;calc()
 $('#count').textContent=visible.length===1?'מעון אחד':visible.length+' מעונות'
 $('#jumpCount').textContent=visible.length
 $('#order').textContent=origin?'לפי מרחק אווירי':'לפי שם המעון'
 rows.innerHTML=visible.length?'':'<p class="empty">אין תוצאות לסינון הזה. אפשר לשנות את היישוב, קבוצת הגיל או סוג המידע.</p>'
 for(const d of visible){
  let el=document.createElement('article');el.className='row '+d.state;el.innerHTML=listing(d)
  el.onclick=e=>{if(e.target.closest('.review'))report(d);else if(!e.target.closest('a'))select(d)}
  rows.append(el)
 }
 map.invalidateSize({pan:false});fit();mark()
}
function setMove(active){
 const allow=active||!mobile()
 for(const handler of [map.dragging,map.touchZoom])allow?handler.enable():handler.disable()
 map.getContainer().classList.toggle('page-scroll',!allow)
 $('#move').setAttribute('aria-pressed',active)
 $('#move span').textContent=active?'סיום':'הזזה'
}
function jumpTo(area){
 if(area!=='map'){setMove(false);pick(false)}
 const target=area==='map'?$('#panel'):area==='list'?($('.selected')||$('.results')):null
 if(target)target.scrollIntoView({block:'start',behavior:'instant'})
 else window.scrollTo({top:0,behavior:'instant'})
}
$('#toFilters').onclick=$('#topFilters').onclick=()=>jumpTo('filters')
$('#toMap').onclick=()=>jumpTo('map')
$('#toList').onclick=()=>jumpTo('list')
$('#move').onclick=()=>setMove($('#move').getAttribute('aria-pressed')!=='true')
setMove(false)
matchMedia('(max-width:760px)').addEventListener('change',()=>setMove(false))
new ResizeObserver(()=>document.documentElement.style.setProperty('--header',$('header').offsetHeight+'px')).observe($('header'))
function currentView(){
 if(!mobile())return
 const edge=$('#jump').offsetHeight+14
 const section=$('.results').getBoundingClientRect().top<=edge?'toList':$('#panel').getBoundingClientRect().top<=edge?'toMap':'toFilters'
 for(const el of $$('#jump button'))el.setAttribute('aria-current',el.id===section?'location':'false')
}
window.addEventListener('scroll',currentView,{passive:true})
currentView()
const shareURL=new URL('./',location.href).href
$('#share').onclick=()=>{
 $('#shareURL').value=shareURL
 $('#copyResult').textContent=''
 $('#send').hidden=!navigator.share
 $('#sharing').showModal()
}
$('#sharing .close').onclick=()=>$('#sharing').close()
$('#shareURL').onclick=e=>e.target.select()
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(shareURL);$('#copyResult').textContent='הקישור הועתק'}
 catch{$('#shareURL').select();$('#copyResult').textContent='יש להעתיק את הקישור המסומן.'}
}
$('#send').onclick=async()=>{
 try{await navigator.share({title:document.title,text:'מעונות יום באשקלון, בשדרות ובסביבה לשנת תשפ״ז',url:shareURL})}
 catch(e){if(e.name!=='AbortError')$('#copyResult').textContent='אפשר להשתמש בהעתקת הקישור.'}
}
function pick(b){
 picking=b;$('#point').setAttribute('aria-pressed',b);$('#map').classList.toggle('pick',b);$('#prompt').hidden=!b
 if(b){deselect();opts.hidden=true}
}
function fromMap(p){setOrigin(p,'נקודה במפה','')}
function feedback(s){$('#feedback').textContent=s;$('#feedback').hidden=!s}
function setOrigin(p,n,s){
 origin=p;query.value=n;$('#clear').hidden=!n;opts.hidden=true;feedback(s);query.blur();pick(false);render()
}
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
 if(lo&&hi&&data[lo]&&data[hi]&&hi-lo<=16&&map.distance(data[lo],data[hi])<500){
  return {name:label,p:data[lo].map((x,i)=>x+(data[hi][i]-x)*(n-lo)/(hi-lo)),type:'הערכה',s:'מיקום משוער בין בתים סמוכים. אפשר לדייק בבחירה במפה.'}
 }
 const near=nums.sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))[0]
 if(near&&data[near]&&Math.abs(near-n)<=4)return {name:label,p:data[near],type:'ליד בית '+near,s:'מספר הבית לא נמצא. המרחק מחושב מבית '+near+' ברחוב. אפשר לדייק במפה.'}
 return {name:label,p:resolve(name,'',A).p,type:'לפי רחוב',s:'מספר הבית לא נמצא. המרחק מחושב מנקודה משוערת ברחוב. אפשר לדייק במפה.'}
}
function suggest(){
 const q=query.value.trim(),number=q.match(/\d+/)?.[0]||''
 idx=-1;items=[];opts.innerHTML='';opts.hidden=true;$('#clear').hidden=!q&&!origin
 if(!q)return
 const towns=Object.keys(geo.towns).sort((a,b)=>b.length-a.length)
 const clean=q.replace(/[,]+/g,' ').replace(/\s+/g,' ').trim()
 let town=towns.find(t=>clean===t||clean.endsWith(' '+t))
 let street=town?clean.slice(0,-town.length).trim():clean
 if(!town){
  town=towns.find(t=>clean.startsWith(t+' ')&&(t!=='שדרות'||q.startsWith(t+',')||scope==='שדרות'))
  if(town)street=clean.slice(town.length).trim()
 }
 const term=normalize(street.replace(/\d+/g,''))
 const townItem=t=>({name:t,p:geo.towns[t],type:'מרכז היישוב',s:'מיון ממרכז היישוב. אפשר לדייק בבחירה במפה.'})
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
   const it=resolve(m.name,number,m.A);it.name+=', '+m.t;items.push(it)
   if(items.length===7)break
  }
 }
 for(const it of items){
  const el=document.createElement('button');el.type='button';el.innerHTML='<span>'+safe(it.name)+'</span><small>'+safe(it.type)+'</small>'
  el.onclick=()=>apply(it);opts.append(el);
 }
 opts.hidden=!items.length
}
function apply(it){
 if(!it){feedback('הכתובת לא נמצאה. נסו שם רחוב אחר או בחרו נקודה במפה.');return}
 setOrigin(it.p,it.name,it.s)
}
query.oninput=()=>{feedback('');if(origin&&query.value){origin=null;render()}if(!query.value&&origin){setOrigin(null,'','');query.focus();return}suggest()}
query.onfocus=()=>{if(query.value==='נקודה במפה')query.select();else suggest()}
query.onkeydown=e=>{
 if(e.key==='Escape'){opts.hidden=true;return}
 if(!['ArrowUp','ArrowDown'].includes(e.key)||!items.length)return
 e.preventDefault();idx=(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
 ;[...opts.children].forEach((el,i)=>el.classList.toggle('on',i===idx));opts.children[idx].scrollIntoView({block:'nearest'})
}
$('#address').onsubmit=e=>{e.preventDefault();if(query.value==='נקודה במפה'&&origin){fit();return}if(idx<0)suggest();apply(items[Math.max(0,idx)])}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#address'))opts.hidden=true})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){pick(false);deselect()}})
$('#clear').onclick=()=>{setOrigin(null,'','');query.focus()}
$('#reset').onclick=()=>{scope='';syncTown();$('#source').value='';$('#vacant').checked=false;age=-1;$('#ages').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i===0));setOrigin(null,'','')}
$('#vacant').onchange=render;$$('#ages button').forEach((b,i)=>b.onclick=()=>chooseAge(i-1))
$('#fit').onclick=()=>{pick(false);deselect();map.invalidateSize({pan:false});fit()}
$('#point').onclick=()=>pick(!picking);$('#prompt button').onclick=()=>pick(false)
map.on('click',e=>{if(picking)fromMap([e.latlng.lat,e.latlng.lng]);else if(selected)deselect()})
map.on('zoomend',mark)
new ResizeObserver(()=>{map.invalidateSize({pan:false});if(!selected)fit()}).observe($('#panel'))
function syncTown(){
 const el=$('#town'),others=scope&&!['שדרות','אשקלון'].includes(scope)
 $$('#townbar button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.city===scope))
 el.value=others?scope:'';el.classList.toggle('chosen',!!others)
 query.placeholder=scope?'רחוב ומספר ב'+scope:'רחוב, מספר ויישוב'
}
function changeTown(t){
 scope=t;syncTown();pick(false);opts.hidden=true;render()
}
function townList(){
 const el=$('#town');el.length=1
 const ts=[...new Set(centers.map(d=>d.city))].sort((a,b)=>a.localeCompare(b,'he'))
 for(const t of ts)if(!['שדרות','אשקלון'].includes(t))el.add(new Option(t+' ('+centers.filter(d=>d.city===t).length+')',t))
 if(!ts.includes(scope))scope=''
 syncTown()
}
$('#town').onchange=e=>changeTown(e.target.value)
$$('#townbar button').forEach(b=>b.onclick=()=>changeTown(b.dataset.city))
$('#source').onchange=render
function link(url,label){
 return '<a href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">'+safe(label)+'</a>'
}
function report(d){
 const dialog=$('#reports'),key=d.id||d.name,story=stories(d),refs=notes.refs[key]||[]
 const q=encodeURIComponent((d.name.startsWith('מעון')?'':'מעון ')+d.name+(d.name.includes(d.city)?'':' '+d.city))
 const extras=refs.map(u=>link(u,u.includes('baderechlagan')?'בדרך לגן':u.includes('edudata')?'מפתח החינוך':u.includes('edugo')?'eduGO':'Israel.com'))
 const year=notes.years[key]
 const labels=[d.city,d.addr,d.id?'סמל '+d.id:'',d.moe?'סמל מוסד '+d.moe:''].filter(Boolean)
 const meta=[d.owner,d.license,d.date].filter(Boolean)
 const summary=story.map(s=>'<section class="story"><div><strong>'+safe(s.kind)+'</strong><small>'+safe(s.date||'ללא תאריך פרסום')+'</small></div><p>'+safe(s.txt)+'</p>'+link(s.url,s.by+' ↗')+'</section>').join('')
 $('#reportBody').innerHTML='<h2 id="reportTitle">'+safe(d.name)+'</h2><div class="sub">'+safe(labels.join(' · '))+'</div><p class="org">'+safe(meta.join(' · '))+'</p>'+
 (year?'<div class="history">שנת פתיחה לפי '+link(year[1],'eduGO')+' · <b>'+safe(year[0])+'</b></div>':'')+
 (d.available?'<div class="inventory">'+ages.map((a,i)=>'<div>'+a+'<b>'+(d.total[i]?d.available[i]+' מתוך '+d.total[i]:'אין כיתה')+'</b></div>').join('')+'</div><small>מקומות פנויים מתוך סך המקומות המדווחים</small>':'')+
 '<h3>ביקורות, כתבות ומידע נוסף</h3>'+summary+
 (!story.some(s=>s.kind==='חוות דעת')?'<p class="muted">לא נמצאה חוות דעת עצמאית שאפשר לשייך בביטחון למעון הזה. אין בכך עדות לאיכות הטיפול.</p>':'')+
 (extras.length?'<h3>פרטי המסגרת במאגרים</h3><div class="ref">'+extras.join('')+'</div>':'')+
 '<h3>חיפוש עדכני לפי שם ויישוב</h3><div class="ref">'+link('https://www.google.com/maps/search/?api=1&query='+q,'Google Maps')+link('https://www.google.com/search?tbm=nws&q='+q,'חדשות')+link('https://www.google.com/search?q=site%3Afacebook.com+'+q,'פוסטים בפייסבוק')+link('https://www.google.com/search?q='+q+'+ביקורות','חוות דעת')+'</div>'+
 '<p class="muted">המידע נבדק ב־21.12.2026. פרסומי רשת עשויים להתייחס לכמה סניפים. בחיפוש חיצוני חשוב לוודא שהכתובת והסמל תואמים.</p>'
 dialog.showModal();dialog.scrollTop=0
}
$('#reports .close').onclick=()=>$('#reports').close()
for(const dlg of $$('dialog'))dlg.onclick=e=>{if(e.target===dlg&&(e.clientX<dlg.getBoundingClientRect().left||e.clientX>dlg.getBoundingClientRect().right||e.clientY<dlg.getBoundingClientRect().top||e.clientY>dlg.getBoundingClientRect().bottom))dlg.close()}
const cacheKey='south-daycare-2027-v3',refresh=$('#refresh')
const latest=a=>Math.max(...a.map(d=>stamp(d.date)))
const displayDate=a=>new Date(latest(a)).toISOString().slice(0,10).split('-').reverse().join('.')
function dates(){
 $('#asof').textContent=$('#vdate').textContent=displayDate(centers)
 $('#checked').textContent=checked?'בדיקה אחרונה במכשיר זה ב־'+new Date(checked).toLocaleString('he-IL'):'עדיין לא בוצעה בדיקה ידנית במכשיר זה.'
}
function statusText(msg,error=false){
 $('#status').hidden=false;$('#status').classList.toggle('error',error);$('#status span').textContent=msg
}
$('#more').onclick=()=>$('#info').showModal()
$('#hide').onclick=()=>$('#status').hidden=true
$('#download').href=csvUrl
$('#import').onclick=()=>$('#csv').click()
function update(data,local=false){
 if(latest(data)<latest(centers))throw Error('old')
 const newer=latest(data)>latest(centers)
 const diff=data.filter(d=>{let old=centers.find(o=>d.id===o.id&&d.city===o.city&&d.name===o.name);return !old||String(old.available)!==String(d.available)}).length
 const same=!diff&&data.length===centers.length
 centers=data;checked=Date.now();dates();townList();render()
 let saved=true
 try{localStorage.setItem(cacheKey,JSON.stringify({checked,centers}))}catch{saved=false}
 statusText((local?'הקובץ נטען. ':'הבדיקה הושלמה. ')+(same&&!newer?'אין נתוני זמינות חדשים. ':'הנתונים עודכנו. ')+'תאריך המקור '+displayDate(data)+(saved?'':' · השינויים זמינים עד סגירת הדף.'))
}
async function fetchData(file){
 if(refresh.disabled)return
 refresh.disabled=true;refresh.classList.add('busy');statusText(file?'בודק את הקובץ…':'בודק אם פורסמו נתונים חדשים…')
 try{
  const response=file||await fetch(csvUrl,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(23000)})
  if(!file&&!response.ok)throw Error('network')
  const data=makeData(await response.text(),geo.towns,config)
  update(data,!!file)
 }catch(err){
  statusText((err.message==='old'?'הקובץ ישן יותר. ':file?'הקובץ אינו תקין או אינו מתאים לתשפ״ז. ':'לא ניתן לקרוא את המאגר כרגע. אפשר לנסות שוב או לטעון קובץ דרך ״פרטים״. ')+'מוצגים נתוני '+displayDate(centers),true)
 }finally{refresh.disabled=false;refresh.classList.remove('busy')}
}
refresh.onclick=()=>fetchData()
$('#csv').onchange=e=>{const f=e.target.files[0];if(f){$('#info').close();fetchData(f)}e.target.value=''}
const asset=n=>fetch(n+'.json').then(r=>r.json())
const cityReady=asset('city')
Promise.all(['centers','towns','notes','fixes'].map(asset)).then(async ([data,t,n,c])=>{
 base=data;geo=t;notes=n;config=c;centers=data
 try{
  const cache=JSON.parse(localStorage.getItem(cacheKey))
  if(cache&&cache.centers?.length>=75&&latest(cache.centers)>=latest(data)){centers=cache.centers;checked=cache.checked}
 }catch{}
 dates();townList();render();refresh.disabled=false
 const city=await cityReady;drawCity(map,city);$('#loading').hidden=true
}).catch(err=>{console.error(err);$('#loading').hidden=true;feedback('טעינת המפה לא הושלמה. יש לרענן את הדף.')})
