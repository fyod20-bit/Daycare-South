function drawCity(map,city){
 const base=18,origin=L.CRS.EPSG3857.latLngToPoint(L.latLng(31.6,34.5),base);
 const xy=(x,y)=>L.CRS.EPSG3857.latLngToPoint(L.latLng(31.6+y/1e5,34.5+x/1e5),base).subtract(origin);
 const layers=Array.from({length:15},()=>[]);
 for(let a of city.paths){
  const p=new Path2D();let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(let j=1;j<a.length;j+=2){const {x,y}=xy(a[j],a[j+1]);if(j==1)p.moveTo(x,y);else p.lineTo(x,y);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  layers[a[0]].push({p,x0,y0,x1,y1})
 }
 const fills=['#a8daef','#e6e6e6','#e8e7e3','#e0ebd7','#fff3ce','#bfdfbf','#a8daef','#a8daef','#d6d7d5'];
 const Base=L.GridLayer.extend({createTile({x,y,z}){
  const c=document.createElement('canvas'),r=2,s=2**(z-base),size=256/s;
  c.width=c.height=256*r;let ctx=c.getContext('2d');ctx.fillStyle='#f1f1ea';ctx.fillRect(0,0,c.width,c.height)
  const ox=x*size-origin.x,oy=y*size-origin.y;ctx.setTransform(r*s,0,0,r*s,-ox*r*s,-oy*r*s);ctx.lineCap=ctx.lineJoin='round';
  for(let k=0;k<15;k++){
   if((k===11&&z<12)||(k==8&&z<16)||(k===10&&z<15))continue;
   const arr=layers[k].filter(t=>t.x1>ox-65&&t.x0<ox+size+65&&t.y1>oy-65&&t.y0<oy+size+65)
   function line(col,w){ctx.lineWidth=w/s;ctx.strokeStyle=col;for(let t of arr)ctx.stroke(t.p)}
   if(k===6)line(fills[k],Math.max(1,s*6));
   else if(k<9){ctx.fillStyle=fills[k];for(let t of arr)ctx.fill(t.p)}
   else if(k==9){line('#c4c6cc',2);ctx.setLineDash([5/s,6/s]);line('#ffffff',1.2);ctx.setLineDash([])}
   else{const w=Math.max([.85,1.4,2.6,3.7,5][k-10]*Math.pow(1.33,z-14),[.6,1.1,2,2.8,3.8][k-10]);if(k>=12||z>=16)line(k>=13?'#d8c9ad':'#d5d7d4',w+1.3);line(k>=13?'#ffe4ac':'#fff',w)}
  }
  return c
 }});
 new Base({keepBuffer:1,noWrap:true,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
 const labels=city.labels.map(([n,x,y,z,a,k])=>({n,p:xy(x,y).add(origin),z,a,k}))
 const pane=map.createPane('streetnames');pane.style.zIndex=350;pane.style.pointerEvents='none';
 const c=document.createElement('canvas');pane.appendChild(c);c.className='leaflet-zoom-hide';
 function show(){
  const size=map.getSize(),z=map.getZoom(),s=2**(z-base),off=map.getPixelBounds().min;
  L.DomUtil.setPosition(c,map.containerPointToLayerPoint([0,0]));c.width=size.x*2;c.height=size.y*2;c.style.width=size.x+'px';c.style.height=size.y+'px';
  const ctx=c.getContext('2d');ctx.scale(2,2);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.direction='rtl';
  const rects=[];
  for(const t of labels){
   if((t.k===9&&z>15)||z+.35<t.z||(t.k==6&&z>=17))continue;
   const {x,y}=t.p.multiplyBy(s).subtract(off);if(x<0||y<0||x>size.x||y>size.y)continue;
   const ly=y+(t.k===9&&z<13.4?27:0),a=t.a*Math.PI/180,fs=t.k===8?18:t.k>5?Math.max(13,Math.min(17,z)):z>16?13:12;
   ctx.font=(t.k>=6?650:500)+' '+fs+'px Heebo,Arial';
   const w=ctx.measureText(t.n).width+12,dx=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*fs)/2,dy=(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*fs)/2+4;
   if(rects.some(r=>Math.abs(x-r.x)<dx+r.dx&&Math.abs(ly-r.y)<dy+r.dy))continue
   rects.push({x,y:ly,dx,dy});ctx.save();ctx.translate(x,ly);ctx.rotate(a);ctx.strokeStyle=t.k===8?'#c5e7f6':'#ffffffed';ctx.lineWidth=3;ctx.strokeText(t.n,0,0);ctx.fillStyle=t.k===8?'#4489a6':t.k===7?'#397768':t.k===6?'#52657a':'#536674';ctx.fillText(t.n,0,0);ctx.restore()
  }
 }
 map.on('moveend resize',show);document.fonts.ready.then(show);show()
}
