'use strict'
function initMapView(city,callbacks){
  const panel=document.getElementById('mapCanvas'),mapNode=panel.querySelector('#map')
  const map=L.map(mapNode,{
    scrollWheelZoom:false,zoomControl:false,zoomSnap:.1,zoomDelta:1,minZoom:6,maxZoom:19,
    zoomAnimation:false,attributionControl:false,maxBounds:[[28.6,32.2],[34.2,37.5]],maxBoundsViscosity:1
  }).setView([31.46,35.05],7)
  const base=drawCity(map,city,requestPaint)
  L.control.zoom({zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map)
  L.control.scale({imperial:false,position:'bottomleft'}).addTo(map)
  const icons={
    fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
    move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
    point:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
    area:'M16 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15 15l6 6',
    group:'M2 10.5 12 2l10 8.5M5 8.5V21h14V8.5M10 21v-7h4v7M16 5.5V3h3v5'
  }
  const icon=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
  function control(tag,cls,html,title){
    const el=document.createElement(tag)
    el.className='mv-'+cls
    if(tag==='button')el.type='button'
    if(title){el.title=title;el.setAttribute('aria-label',title)}
    el.innerHTML=html;panel.append(el)
    return el
  }
  const fitBtn=control('button','fit',icon('fit'),'הצגת כל התוצאות במפה')
  const moveBtn=control('button','move',icon('move')+'<span>הזזה</span>','הזזת המפה באצבע')
  const pointBtn=control('button','point',icon('point'),'בחירת נקודת מוצא במפה')
  const areaBtn=control('button','area',icon('area')+'<span>חיפוש באזור המפה</span>')
  const clearBtn=control('button','clear','×','ביטול סינון לפי אזור המפה')
  const prompt=control('button','prompt','לחצו על נקודת המוצא · ביטול')
  const legend=control('div','legend','')
  const empty=control('div','empty','אין תוצאות במסננים שנבחרו')
  legend.setAttribute('role','note')
  const pins=L.layerGroup().addTo(map),lines=L.layerGroup().addTo(map),rings=L.layerGroup().addTo(map)
  const small=matchMedia('(max-width: 800px), (pointer: coarse)')
  let model={rows:[],missing:0,origin:null,radius:0,area:false,mode:'split',age:-1}
  let fitting=false,picking=false,drag=false,focused=null,areaMoved=false,manualView=false,deferredFit=false,frame=0
  function motion(allow){
    drag=allow&&model.mode!=='map'&&small.matches
    const active=!small.matches||drag||model.mode==='map'
    for(const h of [map.dragging,map.touchZoom])active?h.enable():h.disable()
    if(model.mode==='map')map.scrollWheelZoom.enable()
    else map.scrollWheelZoom.disable()
    mapNode.classList.toggle('mv-scroll',!active)
    moveBtn.hidden=!small.matches||model.mode==='map'
    moveBtn.setAttribute('aria-pressed',String(drag))
    moveBtn.querySelector('span').textContent=drag?'סיום':'הזזה'
    moveBtn.setAttribute('aria-label',drag?'סיום הזזת המפה':'הזזה של המפה באצבע')
  }
  function controls(){
    const active=!!model.area
    panel.classList.toggle('mv-picking',picking)
    panel.classList.toggle('mv-area-filter',active)
    pointBtn.setAttribute('aria-pressed',String(picking))
    prompt.hidden=!picking
    areaBtn.hidden=picking
    clearBtn.hidden=!active||picking
    areaBtn.disabled=active&&!areaMoved
    areaBtn.querySelector('span').textContent=active?(areaMoved?'חיפוש באזור החדש':'האזור הנבחר'):'חיפוש באזור הזה'
    empty.hidden=!!model.rows.length||picking||!!model.missing
    motion(drag)
  }
  const keyboardHelp=document.createElement('span')
  keyboardHelp.className='assistText'
  keyboardHelp.id='pickHelp'
  keyboardHelp.textContent='הזיזו את המפה בעזרת החצים. לחצו Enter לבחירת מרכז המפה או Escape לביטול.'
  panel.append(keyboardHelp)
  function pick(flag=!picking){
    picking=!!flag
    controls()
    if(picking){
      mapNode.setAttribute('aria-describedby',keyboardHelp.id)
      mapNode.focus({preventScroll:true})
    }else mapNode.removeAttribute('aria-describedby')
  }
  mapNode.addEventListener('keydown',e=>{
    if(!picking||e.target!==mapNode||e.key!=='Enter')return
    e.preventDefault()
    const at=map.getCenter()
    choose([at.lat,at.lng])
  })
  function choose(p){pick(false);motion(false);callbacks.setPoint([p[0],p[1]])}
  pointBtn.onclick=()=>pick()
  prompt.onclick=()=>pick(false)
  moveBtn.onclick=()=>motion(!drag)
  areaBtn.onclick=()=>{
    if(model.area&&!areaMoved)return
    areaMoved=false
    const b=map.getBounds()
    callbacks.area([b.getSouth(),b.getWest(),b.getNorth(),b.getEast()])
  }
  clearBtn.onclick=()=>{areaMoved=false;callbacks.area(null)}
  fitBtn.onclick=()=>{pick(false);focused=null;fit();requestPaint()}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&picking){pick(false);pointBtn.focus()}})
  map.on('click',e=>{
    if(picking)choose([e.latlng.lat,e.latlng.lng])
    else if(focused){focused=null;requestPaint()}
  })
  function fit(){
    if(!mapNode.clientWidth||!mapNode.clientHeight){deferredFit=true;return}
    manualView=false;deferredFit=false
    const {rows,origin,radius}=model,coords=rows.map(d=>d.pos)
    if(origin){
      coords.push(origin)
      if(radius){
        const bounds=L.latLng(origin).toBounds(radius*2000)
        coords.push(bounds.getSouthWest(),bounds.getNorthEast())
      }
    }
    if(!coords.length)return
    const {x:w,y:h}=map.getSize(),mx=Math.min(w*.16,65),my=Math.min(h*.21,78)
    fitting=true
    map.fitBounds(coords,{
      paddingTopLeft:[mx,my],paddingBottomRight:[mx,Math.min(my+4,75)],
      maxZoom:rows.every(d=>d.level==='town')?14.5:16.1,animate:false
    })
    fitting=false
  }
  function focus(d){
    if(!d||!d.pos)return
    pick(false)
    focused=d;manualView=true;deferredFit=false
    map.invalidateSize({pan:false})
    map.setView(d.pos,d.level==='town'?14.7:16.6,{animate:false})
    requestPaint()
  }
  function resize(){
    if(!mapNode.clientWidth||!mapNode.clientHeight)return
    map.invalidateSize({pan:false,animate:false})
    motion(drag)
    if(deferredFit||(!model.area&&!manualView))fit()
    else if(focused)map.panTo(focused.pos,{animate:false})
    requestPaint()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(mapNode)
  small.addEventListener('change',()=>motion(false))
  function requestPaint(){
    if(!frame)frame=requestAnimationFrame(paint)
  }
  map.on('moveend',()=>{
    if(model.area){areaMoved=true;controls()}
    requestPaint()
  })
  map.on('dragstart',()=>{manualView=true})
  map.on('zoomstart',()=>{if(!fitting)manualView=true})
  function addPin(point,cls,html,size,title,action,priority=0){
    const marker=L.marker(map.containerPointToLatLng(point),{
      icon:L.divIcon({className:'mv-pin mv-'+cls,html,iconSize:size}),
      zIndexOffset:priority,title,keyboard:!!action,interactive:!!action,autoPanOnFocus:false
    }).addTo(pins)
    const el=marker.getElement()
    el.setAttribute('role',action?'button':'img')
    el.setAttribute('aria-label',title)
    if(action){
      marker.on('click',action)
      // Leaflet's divIcon is a focusable div, so activate it like a native button.
      el.addEventListener('keydown',e=>{
        if(e.key!=='Enter'&&e.key!==' ')return
        e.preventDefault()
        e.stopPropagation()
        if(!e.repeat)action()
      })
    }
  }
  function ringOverlay(home,occupied,w,h){
    const {origin,radius}=model
    if(!origin)return
    const dark=document.body.classList.contains('dark')
    const kmPx=map.latLngToContainerPoint([origin[0]+1/111.2,origin[1]]).distanceTo(home)
    const choices=radius?[.5,1,3,5,10].filter(v=>v<=radius):[.25,.5,1,3,5,10,15]
    if(radius&&!choices.includes(+radius))choices.push(+radius)
    let last=0
    for(const km of choices.sort((a,b)=>a-b)){
      const px=kmPx*km,selected=km===+radius
      if(!selected&&(px-last<58||px>Math.hypot(w,h)))continue
      if(radius&&!selected&&kmPx*radius-px<58)continue
      last=px
      L.circle(origin,{radius:km*1000,color:dark?'#beadff':'#654ebe',weight:selected?2:1.35,opacity:selected ? .85 : .54,
        dashArray:selected?null:'5 6',fill:selected,fillOpacity:.053,interactive:false}).addTo(rings)
      const label=km>=1?km+' ק״מ':Math.round(km*1000)+' מ׳'
      for(let a of [-Math.PI/2,Math.PI/2,-.45,-2.7,0,Math.PI,.5,2.5]){
        const p=home.add([px*Math.cos(a),px*Math.sin(a)])
        if(p.x<34||p.x>w-34||p.y<59||p.y>h-62)continue
        if(occupied.some(b=>Math.abs(p.x-b.x)<b.dx+26&&Math.abs(p.y-b.y)<b.dy+10))continue
        addPin(p,'ring-label',label,[49,20],label,null,-100)
        occupied.push({x:p.x,y:p.y,dx:26,dy:10})
        break
      }
    }
  }
  function makeGroups(z,rows,w,h){
    // Limit DOM work to the viewport. Fixed-size spatial bins keep the
    // assignment linear even with thousands of points at country zoom.
    const groups=[],bins=new Map()
    const sx=z<11?61:z<15?50:42,sy=z<11?46:40
    const items=[]
    for(const d of rows){
      const p=map.latLngToContainerPoint(d.pos)
      if(p.x<0||p.x>w||p.y<0||p.y>h)continue
      items.push({d,p})
    }
    // Sorting the result list should not shuffle clusters.
    items.sort((a,b)=>a.p.y-b.p.y||a.p.x-b.p.x)
    for(const {d,p} of items){
      if(d===focused){groups.push({point:p,ds:[d]});continue}
      const bx=Math.floor(p.x/sx),by=Math.floor(p.y/sy)
      let nearest=null,score=1
      for(let x=bx-1;x<=bx+1;x++)for(let y=by-1;y<=by+1;y++){
        for(const g of bins.get(x+','+y)||[]){
          const distance=((p.x-g.anchor.x)/sx)**2+((p.y-g.anchor.y)/sy)**2
          if(distance<score){nearest=g;score=distance}
        }
      }
      if(nearest){
        const n=nearest.ds.length
        nearest.point=nearest.point.multiplyBy(n).add(p).divideBy(n+1)
        nearest.ds.push(d)
      }else{
        const g={point:p,anchor:p,ds:[d]},key=bx+','+by
        if(!bins.has(key))bins.set(key,[])
        bins.get(key).push(g);groups.push(g)
      }
    }
    return groups.sort((a,b)=>Number(b.ds[0]===focused)-Number(a.ds[0]===focused)||b.ds.length-a.ds.length)
  }
  function paint(){
    frame=0
    if(!mapNode.clientWidth||!mapNode.clientHeight)return
    const {rows,origin,age}=model,{x:w,y:h}=map.getSize(),z=map.getZoom()
    pins.clearLayers();lines.clearLayers();rings.clearLayers()
    const occupied=[],groups=makeGroups(z,rows,w,h)
    const grouped=groups.some(g=>g.ds.length>1)
    const sing=groups.some(g=>g.ds.length===1)
    const home=origin?map.latLngToContainerPoint(origin):null
    const size=w<460?32:36
    if(home){
      addPin(home,'origin',icon('home'),[34,34],'נקודת המוצא',null,1300)
      occupied.push({x:home.x,y:home.y,dx:20,dy:20})
    }
    const legendHtml=(sing?'<span><b>3</b>מקומות פנויים</span><span><b class="mv-full">0</b>מלא</span>':'')+
      (sing&&groups.some(g=>g.ds.length===1&&g.ds[0].free==null)?'<span><b class="mv-unknown">?</b>לא ידוע</span>':'')+
      (age>=0&&groups.some(g=>g.ds.length===1&&g.ds[0].free!=null&&!g.ds[0].total?.[age])?'<span><b class="mv-unknown">–</b>אין כיתה</span>':'')+
      (grouped?'<span><b class="mv-group">'+icon('group')+'</b>מעונות</span>':'')
    legend.hidden=!legendHtml
    if(legend.innerHTML!==legendHtml)legend.innerHTML=legendHtml
    const mapRect=mapNode.getBoundingClientRect()
    const buttons=[fitBtn,pointBtn,moveBtn,areaBtn,clearBtn,prompt,legend,panel.querySelector('.mv-status'),
      mapNode.querySelector('.leaflet-control-zoom'),mapNode.querySelector('.leaflet-control-attribution'),
      mapNode.querySelector('.leaflet-control-scale')]
    for(const btn of buttons){
      if(!btn||btn.hidden)continue
      const r=btn.getBoundingClientRect()
      occupied.push({x:r.left-mapRect.left+r.width/2,y:r.top-mapRect.top+r.height/2,dx:r.width/2+2,dy:r.height/2+2})
    }
    for(const {point,ds} of groups){
      const multiple=ds.length>1,d=ds[0]
      const width=multiple?Math.max(48,31+String(ds.length).length*9):size,height=multiple?34:size
      const dx=width/2+2,dy=height/2+(multiple?2:4)
      const inside=point.x>=0&&point.x<=w&&point.y>=0&&point.y<=h
      let p=point
      if(inside){
        const collision=q=>q.x<dx||q.x>w-dx||q.y<dy||q.y>h-dy-18||
          occupied.some(b=>Math.abs(q.x-b.x)<b.dx+dx&&Math.abs(q.y-b.y)<b.dy+dy)
        if(collision(p)){
          for(let i=0;i<80;i++){
            const angle=i*Math.PI/8,dist=(size+5)*(1+.45*Math.floor(i/16))
            const pos=point.add([Math.cos(angle)*dist,Math.sin(angle)*dist])
            if(!collision(pos)){p=pos;break}
          }
        }
      }
      occupied.push({x:p.x,y:p.y,dx,dy})
      if(p!==point){
        L.polyline([map.containerPointToLatLng(point),map.containerPointToLatLng(p)],
          {color:document.body.classList.contains('dark')?'#d3c8ef':'#635a7f',weight:1.4,opacity:.66,interactive:false}).addTo(lines)
      }
      if(multiple){
        const towns=[...new Set(ds.map(d=>d.city))]
        const cityNames=towns.slice(0,3).join(' · ')+(towns.length>3?' ועוד':'')
        const bounds=L.latLngBounds(ds.map(d=>d.pos))
        const same=bounds.getSouthWest().distanceTo(bounds.getNorthEast())<8
        const showList=same||z>=17.7
        const action=showList?'הצגת המעונות':'התקרבות למעונות'
        addPin(p,'group',icon('group')+'<span>'+ds.length+'</span>',[width,height],ds.length+' מעונות · '+cityNames+' · '+action,()=>{
          if(picking){const at=map.containerPointToLatLng(point);choose([at.lat,at.lng]);return}
          manualView=true;focused=null
          if(showList&&callbacks.group){callbacks.group(ds.slice().sort((a,b)=>a.rank-b.rank));return}
          const level=map.getBoundsZoom(bounds,false,L.point(Math.min(100,w*.28),Math.min(130,h*.39)))
          map.setView(bounds.getCenter(),Math.min(map.getMaxZoom(),Math.max(z+1.4,level)),{animate:false})
        })
      }else{
        const noClass=age>=0&&d.total&&!d.total[age]
        const state=d.free==null||noClass?'unknown':d.free>0?'open':'full'
        const description=d.free==null?'אין נתונים':noClass?'אין כיתה':d.free===0?'מלא':d.free===1?'מקום פנוי אחד':d.free+' מקומות פנויים'
        const title=d.name+' · '+d.city+' · '+description+(d.level==='town'?' · מרכז היישוב':d.level==='near'?' · מיקום משוער':'')
        const markerText=d.free==null?'?':noClass?'–':String(d.free)
        addPin(p,state+(focused===d?' mv-selected':'')+(d.level==='town'||d.level==='near'?' mv-approx':''),markerText,[width,height],title,()=>{
          if(picking){choose(d.pos);return}
          focused=d;requestPaint();callbacks.open(d)
        },focused===d?1000:0)
      }
    }
    ringOverlay(home,occupied,w,h)
    base.paint(occupied,rows,model.missing)
  }
  function update(opts){
    const change=opts.mode!==model.mode
    if(model.area!==opts.area)areaMoved=false
    const rows=opts.rows.filter(d=>Array.isArray(d.pos)&&d.pos.length===2&&d.pos.every(Number.isFinite))
    model={...opts,rows,missing:opts.rows.length-rows.length}
    if(!rows.includes(focused))focused=null
    if(change)drag=false
    controls()
    if(mapNode.clientWidth&&mapNode.clientHeight)map.invalidateSize({pan:false,animate:false})
    if(opts.fit){focused=null;fit()}
    requestPaint()
  }
  function theme(){requestPaint()}
  controls()
  return {update,focus,pick,resize,theme,hideStreets:base.hideStreets}
}
