// Local vector map. The base tile grid and labels reuse projected geometry at every zoom.
function drawCity(map,city){
  const base=18, crs=L.CRS.EPSG3857
  const offset=crs.latLngToPoint(L.latLng(31.6,34.5),base)
  const xy=(x,y)=>crs.latLngToPoint(L.latLng(31.6+y/1e5,34.5+x/1e5),base).subtract(offset)
  const layers=Array.from({length:15},()=>({all:[],large:[],bins:new Map()}))
  const bin=x=>Math.floor(x/4096)
  for(const a of city.paths){
    const p=new Path2D()
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
    for(let j=1;j<a.length;j+=2){
      const {x,y}=xy(a[j],a[j+1])
      if(j===1)p.moveTo(x,y)
      else p.lineTo(x,y)
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    const layer=layers[a[0]], item={p,x0,y0,x1,y1}
    layer.all.push(item)
    if((bin(x1)-bin(x0)+1)*(bin(y1)-bin(y0)+1)>24){layer.large.push(item);continue}
    for(let i=bin(x0);i<=bin(x1);i++)for(let j=bin(y0);j<=bin(y1);j++){
      const key=i*10000+j
      if(!layer.bins.has(key))layer.bins.set(key,[])
      layer.bins.get(key).push(item)
    }
  }
  function pathsAt(layer,x,y,size){
    const left=x-80,top=y-80,right=x+size+80,bottom=y+size+80
    let items=layer.all
    if(size<=16384){
      const subset=new Set(layer.large)
      for(let i=bin(left);i<=bin(right);i++)for(let j=bin(top);j<=bin(bottom);j++){
        const batch=layer.bins.get(i*10000+j)
        if(batch)for(const item of batch)subset.add(item)
      }
      items=Array.from(subset)
    }
    return items.filter(t=>t.x1>left&&t.x0<right&&t.y1>top&&t.y0<bottom)
  }
  let dark=document.body.classList.contains('dark')
  const lightFills=['#addbec','#e7e9e7','#e7e8e5','#e2edda','#fff1cb','#c0e3c7','#addbec','#addbec','#d5d9d7']
  const nightFills=['#112e47','#213745','#213746','#193d39','#494535','#1d4a40','#133049','#133049','#2b4252']
  const Base=L.GridLayer.extend({
    createTile({x,y,z}){
      const c=document.createElement('canvas'),r=2,s=2**(z-base),size=256/s
      c.width=c.height=256*r
      const ctx=c.getContext('2d'),fills=dark?nightFills:lightFills
      ctx.fillStyle=dark?'#192f39':'#f1f2eb'
      ctx.fillRect(0,0,c.width,c.height)
      const ox=x*size-offset.x,oy=y*size-offset.y
      ctx.setTransform(r*s,0,0,r*s,-ox*r*s,-oy*r*s)
      ctx.lineCap=ctx.lineJoin='round'
      for(let k=0;k<15;k++){
        if((k===11&&z<12)||(k===8&&z<16)||(k===10&&z<15))continue
        const arr=pathsAt(layers[k],ox,oy,size)
        if(!arr.length)continue
        function line(col,w){ctx.lineWidth=w/s;ctx.strokeStyle=col;for(const t of arr)ctx.stroke(t.p)}
        if(k===6)line(fills[k],Math.max(1,s*6))
        else if(k<9){ctx.fillStyle=fills[k];for(const t of arr)ctx.fill(t.p)}
        else if(k===9){
          line(dark?'#4c6173':'#c4c6cc',2);ctx.setLineDash([5/s,6/s])
          line(dark?'#213748':'#ffffff',1.2);ctx.setLineDash([])
        }else{
          const w=Math.max([.85,1.4,2.6,3.7,5][k-10]*Math.pow(1.33,z-14),[.6,1.1,2,2.8,3.8][k-10])
          if(k>=12||z>=16)line(dark?'#213343':k>=13?'#dacdaf':'#d9dcd7',w+1.3)
          line(k>=13?(dark?'#927f5b':'#ffe3a9'):(dark?'#395469':'#fff'),w)
        }
      }
      return c
    }
  })
  const grid=new Base({keepBuffer:1,noWrap:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map)
  const labels=city.labels.map(([n,x,y,z,a,k])=>({n,p:xy(x,y).add(offset),z,a,k})).sort((t,u)=>t.z-u.z||u.k-t.k)
  const pane=map.createPane('streetnames');pane.style.zIndex=350;pane.style.pointerEvents='none'
  const c=document.createElement('canvas')
  pane.appendChild(c);c.className='leaflet-zoom-hide'
  let blocks=[]
  function show(){
    const size=map.getSize(),z=map.getZoom(),s=2**(z-base),off=map.getPixelBounds().min
    if(!size.x||!size.y)return
    L.DomUtil.setPosition(c,map.containerPointToLayerPoint([0,0]))
    if(c.width!==size.x*2||c.height!==size.y*2){
      c.width=size.x*2;c.height=size.y*2;c.style.width=size.x+'px';c.style.height=size.y+'px'
    }
    const ctx=c.getContext('2d')
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,size.x,size.y)
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.direction='rtl'
    const rects=blocks.slice()
    for(const t of labels){
      if(t.z>z+.35)break
      if((t.k===9&&z>15)||(t.k===6&&z>=17))continue
      const {x,y}=t.p.multiplyBy(s).subtract(off)
      if(x<0||y<0||x>size.x||y>size.y)continue
      const a=t.a*Math.PI/180,fs=t.k===8?18:t.k>5?Math.max(13,Math.min(17,z)):z>16?13:12
      ctx.font=(t.k>=6?650:500)+' '+fs+'px Heebo,Arial'
      const w=ctx.measureText(t.n).width+10,dx=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*fs)/2,dy=(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*fs)/2+3
      const offsets=t.k===9?[0,30,-30,49,-49]:[0]
      for(const nudge of offsets){
        const ly=y+nudge
        if(ly<4||ly>size.y-4||rects.some(r=>Math.abs(x-r.x)<dx+r.dx&&Math.abs(ly-r.y)<dy+r.dy))continue
        rects.push({x,y:ly,dx,dy})
        ctx.save();ctx.translate(x,ly);ctx.rotate(a)
        ctx.strokeStyle=dark?'#172b39ea':t.k===8?'#c5e7f6':'#ffffffed';ctx.lineWidth=3
        ctx.strokeText(t.n,0,0)
        ctx.fillStyle=dark?(t.k>=7?'#acdace':'#c0d0df'):t.k===8?'#4489a6':t.k===7?'#397768':t.k===9?'#294967':'#536674'
        ctx.fillText(t.n,0,0);ctx.restore()
        break
      }
    }
  }
  document.fonts.ready.then(show)
  return {
    paint(rects){blocks=rects;show()},
    theme(){const next=document.body.classList.contains('dark');if(next!==dark){dark=next;grid.redraw();show()}}
  }
}
