'use strict'
function initMapView(city,callbacks){
  const panel=document.getElementById('mapCanvas'),mapNode=panel.querySelector('#map')
  const map=L.map(mapNode,{
    scrollWheelZoom:true,zoomControl:false,zoomSnap:.1,zoomDelta:1,minZoom:6,maxZoom:19,
    zoomAnimation:false,attributionControl:false,maxBounds:[[28.6,32.2],[34.2,37.5]],maxBoundsViscosity:1
  }).setView([31.46,35.05],7)
  const base=drawCity(map,city,requestPaint)
  L.control.zoom({zoomInTitle:'התקרבות',zoomOutTitle:'התרחקות'}).addTo(map)
  L.control.scale({imperial:false,position:'bottomleft'}).addTo(map)
  const icons={
    daycare:'M3 21V8h18v13H3ZM6 8V3h12v5M9 21v-6h6v6M7 11h1m8 0h1',
    family:'M2 11 12 3l10 8M5 10v11h14V10M12 18l-3-3c-2-3 1-5 3-3 2-2 5 0 3 3Z',
    garden:'M12 21V11C11 4 5 4 3 4c0 6 3 9 9 9m0 3c0-6 3-10 9-10 0 7-4 10-9 10M6 21h12',
    nursery:'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M5 10a2 2 0 1 0 0 4m14-4a2 2 0 1 1 0 4M9 11h.1m5.8 0h.1M10 15q2 2 4 0M11 5q-1-4 3-3',
    unknown:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.1',
    mixed:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    fit:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
    move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
    point:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
    work:'M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm5 0V4h6v3M3 12q9 4 18 0M12 13v3',
    saved:'M5 3h13a1 1 0 0 1 1 1v17l-7-4-7 4V3zM14 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm-1 2 2.5 2.5',
    star:'M12 2l2.7 6.8 7.3.7-5.6 4.8 1.7 7.2-6.1-4-6.1 4 1.7-7.2L2 9.5l7.3-.7Z',
    area:'M16 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15 15l6 6',
    group:'M2 10.5 12 2l10 8.5M5 8.5V21h14V8.5M10 21v-7h4v7M16 5.5V3h3v5'
  }
  const icon=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
  const categories=globalThis.MaonCategories
  const category=d=>categories?.id(d)||'unknown'
  const journey=()=>globalThis.MaonJourney?.geometry?.()
  const escape=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const precisionLabel=d=>d.level==='town'?'מרכז היישוב בלבד':d.level==='near'?'מיקום משוער':d.level==='exact'?'ברמת כתובת':'דיוק לא ידוע'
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
  const searches=control('button','searches',icon('saved')+'<span>חיפושים</span>','חיפושים שמורים ואחרונים')
  searches.setAttribute('aria-haspopup','dialog')
  searches.onclick=()=>callbacks.searches?.()
  const areaBtn=control('button','area',icon('area')+'<span>חיפוש באזור המפה</span>')
  const clearBtn=control('button','clear','×','ביטול סינון לפי אזור המפה')
  const prompt=control('button','prompt','לחצו על נקודת המוצא · ביטול')
  const legend=control('div','legend','')
  const empty=control('div','empty','אין תוצאות במסננים שנבחרו')
  const preview=control('section','preview','')
  preview.hidden=true
  preview.setAttribute('aria-label','תקציר המסגרת')
  preview.setAttribute('aria-live','polite')
  function closePreview(returnFocus=false){
    preview.hidden=true;preview.innerHTML=''
    panel.classList.toggle('mv-previewing',false)
    if(returnFocus)mapNode.focus({preventScroll:true})
  }
  function quick(d,description,keyboard){
    if(!categories){callbacks.open(d);return}
    const address=d.level==='exact'&&d.addr?d.addr+' · ':''
    preview.innerHTML='<button type="button" aria-label="סגירת תקציר" class="mv-dismiss">×</button>'+
      '<div><strong>'+escape(d.name)+'</strong><span>'+escape(categories.label(d))+' · '+escape(address+d.city)+'</span>'+
      '<span>'+precisionLabel(d)+' · '+escape(description)+'</span></div>'+
      '<button type="button" class="mv-fullcard">לפרטים</button>'
    preview.hidden=false
    panel.classList.toggle('mv-previewing',true)
    const open=preview.querySelector('.mv-fullcard')
    open.onclick=()=>{closePreview(true);callbacks.open(d)}
    preview.querySelector('.mv-dismiss').onclick=()=>{closePreview(true);focused=null;requestPaint()}
    if(keyboard)open.focus({preventScroll:true})
  }
  legend.setAttribute('role','group')
  legend.setAttribute('aria-label','מקרא המפה והתמקדות במיקומים אישיים')
  let legendMarkup=''
  const pins=L.layerGroup().addTo(map),lines=L.layerGroup().addTo(map),rings=L.layerGroup().addTo(map)
  const small=matchMedia('(max-width: 800px), (pointer: coarse)')
  let model={rows:[],missing:0,origin:null,radius:0,area:false,mode:'split',age:-1}
  let fitting=false,picking=false,drag=false,focused=null,areaMoved=false,manualView=false,deferredFit=false,frame=0
  function motion(allow){
    drag=allow&&model.mode!=='map'&&small.matches
    const active=!small.matches||drag||model.mode==='map'
    for(const h of [map.dragging,map.touchZoom])active?h.enable():h.disable()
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
    searches.hidden=picking||!model.hasSaved||!callbacks.searches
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
    closePreview()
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
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return
    if(picking){pick(false);pointBtn.focus()}
    else if(!preview.hidden){closePreview(true);focused=null;requestPaint()}
  })
  map.on('click',e=>{
    if(picking)choose([e.latlng.lat,e.latlng.lng])
    else if(focused){closePreview();focused=null;requestPaint()}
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
    const trip=journey()
    if(trip)coords.push(...trip.line)
    if(!coords.length)return
    const {x:w,y:h}=map.getSize(),mx=Math.min(w*.16,65),my=Math.min(h*.21,78)
    fitting=true
    map.fitBounds(coords,{
      paddingTopLeft:[mx,my],paddingBottomRight:[mx,Math.min(h*.33,model.home||model.work||model.radius?115:75)],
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
  map.on('dragstart',()=>{closePreview();manualView=true})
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
      marker.on('click',()=>action(false))
      // Leaflet's divIcon is a focusable div, so activate it like a native button.
      el.addEventListener('keydown',e=>{
        if(e.key!=='Enter'&&e.key!==' ')return
        e.preventDefault()
        e.stopPropagation()
        if(!e.repeat)action(true)
      })
    }
  }
  function ringOverlay(center,occupied,w,h){
    const {origin,radius}=model
    if(!origin)return
    const dark=document.body.classList.contains('dark')
    // Use projected points before rounding pixels, even at country zoom.
    const kmPx=map.project([origin[0]+1/111.2,origin[1]]).distanceTo(map.project(origin))
    const choices=radius?[+radius]:[.25,.5,1,3,5,10,15]
    let last=0
    for(const km of choices.sort((a,b)=>a-b)){
      const px=kmPx*km,selected=km===+radius
      if(!selected&&(px-last<58||px>Math.hypot(w,h)))continue
      last=px
      L.circle(origin,{radius:km*1000,className:selected?'mv-active-radius':'mv-distance-ring',
        color:dark?'#beadff':'#654ebe',weight:selected?2.5:1.35,opacity:selected ? .9 : .54,
        dashArray:selected?null:'5 6',fill:selected,fillOpacity:.075,interactive:false}).addTo(rings)
      const label=km>=1?km+' ק״מ':Math.round(km*1000)+' מ׳'
      for(let a of [-Math.PI/2,Math.PI/2,-.45,-2.7,0,Math.PI,.5,2.5]){
        const p=center.add([px*Math.cos(a),px*Math.sin(a)])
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
    const sx=z<11?65:z<15?58:54,sy=z<11?46:42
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
  // Saved points are rendered locally. They never appear in map URLs,
  // labels or DOM data attributes, and do not enlarge the results viewport.
  const pointOK=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
  const placeNames={home:'הבית',work:'העבודה',origin:'נקודת המוצא'}
  function personalPlaces(){
    const places=[]
    let matched=false
    for(const kind of ['home','work']){
      const coord=model[kind]
      if(!pointOK(coord))continue
      const start=!!model.origin&&!matched&&L.latLng(coord).distanceTo(model.origin)<1
      if(start)matched=true
      const approx=!!model[kind+'Approx']
      const name=placeNames[kind]+(approx?' · מיקום משוער':'')+(start?' · נקודת המוצא':'')
      places.push({kind,coord,start,approx,name})
    }
    if(model.origin&&!matched)places.push({kind:'origin',coord:model.origin,start:true,name:placeNames.origin})
    return places
  }
  legend.addEventListener('click',e=>{
    const kind=e.target.closest('[data-mv-place]')?.dataset.mvPlace
    const place=kind&&personalPlaces().find(p=>p.kind===kind)
    if(!place)return
    pick(false);focused=null;manualView=true;deferredFit=false
    map.setView(place.coord,Math.max(map.getZoom(),14.5),{animate:false})
    requestPaint()
  })
  const star='<b class="mv-star" aria-hidden="true">'+icon('star')+'</b>'
  function placeLegend({kind,name,approx,start}){
    const shape=kind==='origin'?'point':kind
    return '<button type="button" data-mv-place="'+kind+'" title="התמקדות במפה · '+name+'" aria-label="התמקדות במפה · '+name+'">'+
      '<b class="mv-'+kind+(start?' mv-start':'')+'">'+icon(shape)+'</b>'+(approx?'≈ ':'')+(kind==='origin'?'מוצא':placeNames[kind])+'</button>'
  }
  function paint(){
    frame=0
    if(!mapNode.clientWidth||!mapNode.clientHeight)return
    const {rows,origin,age}=model,{x:w,y:h}=map.getSize(),z=map.getZoom()
    pins.clearLayers();lines.clearLayers();rings.clearLayers()
    const trip=journey()
    if(trip){
      L.polyline(trip.line,{color:'#fff',opacity:.92,weight:7,interactive:false}).addTo(lines)
      L.polyline(trip.line,{color:'#5e3db5',weight:4,opacity:.92,dashArray:trip.local?'8 8':null,interactive:false}).addTo(lines)
    }
    const occupied=[],groups=makeGroups(z,rows,w,h)
    const grouped=groups.some(g=>g.ds.length>1)
    const atTown=d=>d.level==='town'
    const hasTown=groups.some(g=>g.ds.some(atTown))
    const hasNear=groups.some(g=>g.ds.some(d=>d.level==='near'))
    const familyOnly=grouped&&groups.every(g=>g.ds.every(d=>d.kind==='family'))
    const singles=groups.filter(g=>g.ds.length===1).map(g=>g.ds[0])
    const noClass=d=>age>=0&&d.total&&!d.total[age]
    const places=personalPlaces()
    const center=origin?map.latLngToContainerPoint(origin):null
    const fresh=d=>d.free>0&&(age<0||d.total?.[age])&&
      (model.opened?.has(String(d.id))||model.opened?.has(d.id))
    const size=w<460?32:36
    const radiusLabel=origin&&model.radius?'<span><b class="mv-radius"></b>עד '+Number(model.radius)+' ק״מ</span>':''
    const legendHtml=(singles.some(d=>d.free>0&&!noClass(d))?'<span><b>3</b>מקומות פנויים</span>':'')+
      (singles.some(d=>d.free===0&&!noClass(d))?'<span><b class="mv-full">0</b>מלא</span>':'')+
      (singles.some(d=>d.free==null)?'<span><b class="mv-unknown">?</b>לא ידוע</span>':'')+
      (singles.some(d=>d.free!=null&&noClass(d))?'<span><b class="mv-unknown">–</b>אין כיתה</span>':'')+
      (grouped?'<span><b class="mv-group">'+icon('group')+'</b>'+(familyOnly?'משפחתונים':'מסגרות')+'</span>':'')+
      (hasNear?'<span><b class="mv-near-key" aria-hidden="true"></b>משוער</span>':'')+
      (hasTown?'<span><b class="mv-town-key" aria-hidden="true">≈</b>מרכז יישוב</span>':'')+
      (groups.some(g=>g.ds.some(fresh))?'<span>'+star+'התפנה מקום לפי הדיווח</span>':'')+
      (places.length?'<div class="mv-places">'+radiusLabel+places.map(placeLegend).join('')+'</div>':'')
    legend.hidden=!legendHtml
    if(legendMarkup!==legendHtml){
      const keep=legend.contains(document.activeElement)&&document.activeElement.dataset.mvPlace
      legend.innerHTML=legendMarkup=legendHtml
      if(keep)legend.querySelector('[data-mv-place="'+keep+'"]')?.focus({preventScroll:true})
    }
    const mapRect=mapNode.getBoundingClientRect()
    const buttons=[preview,fitBtn,pointBtn,moveBtn,searches,areaBtn,clearBtn,prompt,legend,panel.querySelector('.mv-status'),
      mapNode.querySelector('.leaflet-control-zoom'),mapNode.querySelector('.leaflet-control-attribution'),
      mapNode.querySelector('.leaflet-control-scale')]
    for(const btn of buttons){
      if(!btn||btn.hidden)continue
      const r=btn.getBoundingClientRect()
      occupied.push({x:r.left-mapRect.left+r.width/2,y:r.top-mapRect.top+r.height/2,dx:r.width/2+2,dy:r.height/2+2})
    }
    const inView=point=>point.x>=0&&point.x<=w&&point.y>=0&&point.y<=h
    function placePin(point,dx,dy){
      let p=point
      if(inView(point)){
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
      return p
    }
    for(const {coord,kind,name,approx,start} of places.sort((a,b)=>Number(b.start)-Number(a.start))){
      const point=map.latLngToContainerPoint(coord)
      if(!inView(point))continue
      const p=placePin(point,21,21)
      addPin(p,kind+(start?' mv-start':'')+(approx?' mv-approx':''),icon(kind==='origin'?'point':kind),[34,34],name,null,1300)
    }
    for(const {point,ds} of groups){
      const multiple=ds.length>1,d=ds[0]
      const newly=ds.filter(fresh).length
      const badge=newly?star:'',highlight=newly?' mv-fresh':''
      const townCount=ds.filter(atTown).length
      const nearCount=ds.filter(r=>r.level==='near').length
      const exactCount=ds.filter(r=>r.level==='exact').length
      const locationClass=(townCount?' mv-town':'')+(nearCount?' mv-near':'')+
        (townCount+nearCount===ds.length?' mv-approx':(townCount||nearCount)?' mv-mixed-precision':'')
      const ids=categories?[...new Set(ds.map(category))]:[]
      const kind=ids.length>1?'mixed':ids[0]
      const typeClass=kind?' mv-type-'+kind:''
      const width=multiple?Math.max(48,31+String(ds.length).length*9):(categories?size+12:size),height=multiple?34:size
      const extra=newly||townCount?5:0
      const p=placePin(point,width/2+2+extra,height/2+(multiple?2:4)+extra)
      if(multiple){
        const towns=[...new Set(ds.map(d=>d.city))]
        const cityNames=towns.slice(0,3).join(' · ')+(towns.length>3?' ועוד':'')
        const bounds=L.latLngBounds(ds.map(d=>d.pos))
        const same=bounds.getSouthWest().distanceTo(bounds.getNorthEast())<8
        const showList=same||z>=17.7
        const label=ds.every(d=>d.kind==='family')?'משפחתונים':ds.some(d=>d.kind)?'מסגרות':'מעונות'
        const action=showList?'הצגת הרשימה':'התקרבות במפה'
        const precision=(!townCount?'':townCount!==ds.length?' · '+townCount+' במרכז היישוב בלבד':
          towns.length===1?' · מרכז היישוב בלבד':' · מרכזי יישובים בלבד')+
          (nearCount?' · '+nearCount+' במיקום משוער':'')+(exactCount?' · '+exactCount+' ברמת כתובת':'')
        const types=ids.length?' · '+ids.map(id=>categories.titles[id]).join(', '):''
        const note=newly?(newly===1?' · התפנה מקום במעון אחד':' · התפנה מקום ב־'+newly+' מעונות'):''
        addPin(p,'group'+highlight+locationClass+typeClass,icon(kind||'group')+'<span>'+ds.length+'</span>'+badge,[width,height],ds.length+' '+label+' · '+cityNames+types+precision+note+' · '+action,()=>{
          if(picking)return
          closePreview()
          manualView=true;focused=null
          if(showList&&callbacks.group){callbacks.group(ds.slice().sort((a,b)=>a.rank-b.rank));return}
          const level=map.getBoundsZoom(bounds,false,L.point(Math.min(100,w*.28),Math.min(130,h*.39)))
          map.setView(bounds.getCenter(),Math.min(map.getMaxZoom(),Math.max(z+1.4,level)),{animate:false})
        })
      }else{
        const state=d.free==null||noClass(d)?'unknown':d.free>0?'open':'full'
        const description=d.free==null?'אין נתונים':noClass(d)?'אין כיתה':d.free===0?'מלא':d.free===1?'מקום פנוי אחד':d.free+' מקומות פנויים'
        const title=d.name+' · '+d.city+(categories?' · '+categories.label(d):'')+' · '+description+(newly?' · התפנה מקום':'')+' · '+precisionLabel(d)+(categories?' · תקציר המסגרת':'')
        const markerText=d.free==null?'?':noClass(d)?'–':String(d.free)
        const content=categories?icon(kind)+'<span>'+markerText+'</span>':markerText
        addPin(p,state+highlight+locationClass+typeClass+(focused===d?' mv-selected':''),content+badge,[width,height],title,keyboard=>{
          if(picking){
            if(d.level==='exact'&&d.kind!=='family'&&kind!=='family')choose(d.pos)
            return
          }
          if(focused===d&&!preview.hidden){closePreview(true);callbacks.open(d);return}
          focused=d;quick(d,description,keyboard);requestPaint()
        },focused===d?1000:0)
      }
    }
    ringOverlay(center,occupied,w,h)
    base.paint(occupied,rows,model.missing)
  }
  function update(opts){
    const change=opts.mode!==model.mode
    if(model.area!==opts.area)areaMoved=false
    const rows=opts.rows.filter(d=>Array.isArray(d.pos)&&d.pos.length===2&&d.pos.every(Number.isFinite))
    model={...opts,rows,missing:opts.rows.length-rows.length}
    if(model.mode==='list'||opts.fit||!rows.includes(focused))closePreview()
    if(model.mode==='list'){
      // A privacy reset can take place while the map has no dimensions.
      pins.clearLayers();lines.clearLayers();rings.clearLayers()
      legend.innerHTML=legendMarkup=''
      legend.hidden=true
    }
    if(!rows.includes(focused))focused=null
    if(change)drag=false
    controls()
    if(mapNode.clientWidth&&mapNode.clientHeight)map.invalidateSize({pan:false,animate:false})
    if(opts.fit){focused=null;fit()}
    requestPaint()
  }
  function theme(){base.theme?.();requestPaint()}
  controls()
  return {update,focus,pick,resize,theme,reset:base.reset}
}
