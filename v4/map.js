'use strict'
// Draw only visible tiles. Browser HTTP caching is sufficient for this layer.
// No user strings, facility details or map coordinates go into the referrer.
function drawCity(map,city,onStatusChange){
  const host=map.getContainer()
  const labels=document.createElement('div')
  labels.className='mv-localities'
  labels.setAttribute('aria-hidden','true')
  const pane=map.createPane('localityLabels')
  pane.append(labels)
  const note=document.createElement('div')
  note.className='mv-status'
  note.dir='rtl'
  note.hidden=true
  note.setAttribute('role','status')
  host.parentElement.append(note)
  const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,minZoom:6,noWrap:true,keepBuffer:1,
    updateWhenIdle:true,updateWhenZooming:false,referrerPolicy:'strict-origin-when-cross-origin',
    attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
  })
  let attached=false,failed=false,blocks=[],rows=[],missing=0
  const issues=new Set()
  function updateStatus(){
    const msg=[]
    if(failed)msg.push('מפת הרחובות לא נטענה במלואה')
    if(missing)msg.push(missing===1?'מסגרת אחת ללא מיקום מופיעה רק ברשימה':missing+' מסגרות ללא מיקום מופיעות רק ברשימה')
    const text=msg.join(' · ')
    note.hidden=!text
    if(note.textContent!==text){
      note.textContent=text
      onStatusChange?.()
    }
  }
  // Anchor missing-map labels on a real facility in that town. They are not
  // legal boundaries or town centroids. Avoid an overlap with any control.
  function drawLabels(){
    labels.replaceChildren()
    if(attached&&!failed)return
    const {x:w,y:h}=map.getSize()
    const towns=new Map()
    for(const d of rows){
      const p=map.latLngToContainerPoint(d.pos)
      if(!d.city||p.x<0||p.y<0||p.x>w||p.y>h)continue
      if(!towns.has(d.city))towns.set(d.city,[])
      towns.get(d.city).push(p)
    }
    const reserved=blocks.slice()
    const container=document.createDocumentFragment()
    L.DomUtil.setPosition(labels,map.containerPointToLayerPoint([0,0]))
    for(const [name,points] of [...towns].sort((a,b)=>b[1].length-a[1].length)){
      points.sort((a,b)=>a.y-b.y||a.x-b.x)
      const {x,y}=points[Math.floor(points.length/2)]
      const dx=Math.min(98,name.length*4.8+10),dy=12
      for(const [left,top] of [[0,-34],[0,34],[-dx-32,0],[dx+32,0],[0,0]]){
        const u=x+left,v=y+top
        if(u<dx||u>w-dx||v<dy+48||v>h-dy-80)continue
        if(reserved.some(b=>Math.abs(b.x-u)<b.dx+dx&&Math.abs(b.y-v)<b.dy+dy))continue
        const el=document.createElement('span')
        el.textContent=name
        el.style.cssText='left:'+u+'px;top:'+v+'px;max-width:'+dx*2+'px'
        container.append(el)
        reserved.push({x:u,y:v,dx,dy})
        break
      }
    }
    labels.append(container)
  }
  function failureChanged(){
    const next=issues.size>0
    if(failed===next)return
    failed=next
    updateStatus()
    drawLabels()
  }
  tiles.on('tileerror',e=>{
    issues.add(e.tile)
    e.tile.style.visibility='hidden'
    failureChanged()
  })
  tiles.on('tileunload',e=>{if(issues.delete(e.tile))failureChanged()})
  window.addEventListener('online',()=>{
    if(attached&&failed&&host.clientWidth&&host.clientHeight)tiles.redraw()
  })
  // The first layer is a generalised, local OSM extract. Street tiles
  // are opt-in per page. Never store the viewer's position or tile consent.
  const toggle=document.getElementById('streets')
  const info=document.getElementById('streetInfo')
  const notice=info.textContent
  const local=map.createPane('overview')
  local.style.zIndex='165'
  local.style.pointerEvents='none'
  const credit='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
  L.control.attribution({prefix:false,position:'bottomleft'}).addTo(map).addAttribution(credit)
  fetch('overview.json',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(geo=>{
    const draw=(shape,data,css,weight)=>{
      if(data?.length)shape(data,{pane:'overview',interactive:false,className:css,weight,smoothFactor:1,fillOpacity:1}).addTo(map)
    }
    draw(L.polygon,geo.water,'mk-water',1)
    draw(L.polyline,geo.rivers,'mk-river',1.4)
    draw(L.polyline,geo.roads,'mk-road',1.6)
  }).catch(()=>{if(!attached)info.textContent='כעת מוצגים סמנים בלבד. '+notice})
  function setStreets(enable){
    if(attached===enable)return
    attached=enable
    if(enable)tiles.addTo(map)
    else {tiles.remove();issues.clear();failed=false}
    toggle.textContent=enable?'הסתרת רחובות':'הצגת רחובות'
    toggle.setAttribute('aria-pressed',String(enable))
    info.textContent=enable?'שכבת הרחובות של OpenStreetMap פעילה בלשונית זו.':notice
    updateStatus();drawLabels();onStatusChange?.()
  }
  toggle.disabled=false
  toggle.onclick=()=>setStreets(!attached)
  return {
    hideStreets:()=>setStreets(false),
    paint(occupied,selected,unlocated){
      blocks=occupied;rows=selected;missing=unlocated

      updateStatus()
      drawLabels()
    }
  }
}
