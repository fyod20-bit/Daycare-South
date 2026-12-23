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
  // Ocean, built-up areas, parks, sand, open land, streams, lakes and buildings.
  const lightFills=['#b5dfef','#f4eade','#f0e6e3','#e4edd8','#ffedc2','#bfdfbf','#9dcde0','#a8d8ec','#edccb5']
  const nightFills=['#192d50','#323049','#302f47','#263d42','#52403c','#2c514a','#2e5172','#284660','#554761']
  // Work in tile pixels here so the wavelets stay delicate at street level.
  function waves(ctx,path,r,x,y){
    ctx.save()
    ctx.clip(path)
    ctx.setTransform(r,0,0,r,0,0)
    ctx.strokeStyle=dark?'#96d0ef3d':'#fffffbb5'
    ctx.lineWidth=1.6
    ctx.beginPath()
    for(let i=0;i<4;i++){
      const n=Math.abs(Math.imul(x+i*7,239)+Math.imul(y-i*13,641))
      const u=21+(n%191),v=18+64*i+(n%29)
      ctx.moveTo(u,v)
      for(let j=0;j<3;j++)ctx.quadraticCurveTo(u+j*8+4,v+5,u+(j+1)*8,v)
      if(n%3===1)ctx.moveTo(u+5,v+8),ctx.quadraticCurveTo(u+9,v+12,u+13,v+8)
    }
    ctx.stroke();ctx.restore()
  }
  const Base=L.GridLayer.extend({
    createTile({x,y,z}){
      const c=document.createElement('canvas'),r=2,s=2**(z-base),size=256/s
      c.width=c.height=256*r
      const ctx=c.getContext('2d'),fills=dark?nightFills:lightFills
      ctx.fillStyle=dark?'#26273d':'#faf5e9'
      ctx.fillRect(0,0,c.width,c.height)
      const ox=x*size-offset.x,oy=y*size-offset.y
      ctx.setTransform(r*s,0,0,r*s,-ox*r*s,-oy*r*s)
      ctx.lineCap=ctx.lineJoin='round'
      for(let k=0;k<15;k++){
        if((k===11&&z<12)||(k===8&&z<16)||(k===10&&z<15))continue
        const arr=pathsAt(layers[k],ox,oy,size)
        if(!arr.length)continue
        function line(col,w){ctx.lineWidth=w/s;ctx.strokeStyle=col;for(const t of arr)ctx.stroke(t.p)}
        if(k===0){
          line(dark?'#45485a':'#ffe5ac',8)
          ctx.fillStyle=fills[k]
          for(const t of arr){
            ctx.fill(t.p)
            waves(ctx,t.p,r,x,y)
          }
          line(dark?'#5ba0c066':'#fffdf4c9',1.7)
        }
        else if(k===6)line(fills[k],Math.max(1,s*6))
        else if(k<9){ctx.fillStyle=fills[k];for(const t of arr)ctx.fill(t.p)}
        else if(k===9){
          line(dark?'#686481':'#c8c0c1',2);ctx.setLineDash([5/s,6/s])
          line(dark?'#37344e':'#fffdf8',1.2);ctx.setLineDash([])
        }else{
          const w=Math.max([.85,1.4,2.6,3.7,5][k-10]*Math.pow(1.33,z-14),[.6,1.1,2,2.8,3.8][k-10])
          if(k>=12||z>=16)line(dark?'#302d4e':k>=13?'#ecc48e':'#e4dcd2',w+1.25)
          line(k>=13?(dark?'#a47d65':'#ffe0a7'):(dark?'#494964':'#fffefa'),w)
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
      const major=t.k===9&&t.z===9
      const a=t.a*Math.PI/180,fs=major?(size.x<450?15:17):t.k===8?18:t.k>5?Math.max(13,Math.min(16,z)):z>16?13:12
      ctx.font=(major?815:t.k>=6?660:500)+' '+fs+'px Heebo,Arial'
      const w=ctx.measureText(t.n).width+10,dx=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*fs)/2,dy=(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*fs)/2+3
      const offsets=major?[[0,0],[0,-33],[0,33],[0,-52],[0,52],[dx+25,0],[-dx-25,0],[dx+21,-32],[-dx-21,-32],[dx+21,32],[-dx-21,32]]:t.k===9?[[0,0],[0,30],[0,-30],[0,49],[0,-49]]:[[0,0]]
      for(const [sx,sy] of offsets){
        const lx=x+sx,ly=y+sy
        if(lx<dx-3||lx>size.x-dx+3||ly<dy||ly>size.y-dy||rects.some(r=>Math.abs(lx-r.x)<dx+r.dx&&Math.abs(ly-r.y)<dy+r.dy))continue
        rects.push({x:lx,y:ly,dx,dy})
        ctx.save();ctx.translate(lx,ly);ctx.rotate(a)
        ctx.strokeStyle=dark?'#25213eed':t.k===8?'#d3f1ff':'#fffdf7f5';ctx.lineWidth=major?4:3
        ctx.strokeText(t.n,0,0)
        ctx.fillStyle=dark?(t.k>=7?'#fff1cf':'#dedcf7'):major?'#2d2746':t.k===8?'#397996':t.k===7?'#42715b':t.k===9?'#4b4564':'#646071'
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
