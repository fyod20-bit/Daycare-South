'use strict'
// Adapted OpenFreeMap styles. Attribution and original licenses in map-credits.txt.
;(function(root){
 const coast={bg:'#edf6f2',land:'#edf4f3',water:'#8ad5e6',green:'#afe2bb',wood:'#8ed1ab',sand:'#ffe9c0',
  school:'#d3e8de',building:'#d7e5e2',minor:'#ffffff',casing:'#abcbd0',major:'#ffffff',trunk:'#fafef4',
  text:'#15435b',sub:'#32535e',halo:'#f6fffc',area:'#0d685d'}
 const night={bg:'#141e36',land:'#1a2845',water:'#071223',green:'#164445',wood:'#185052',sand:'#423c43',
  school:'#29334e',building:'#263957',minor:'#465f82',casing:'#13213d',major:'#c88e48',trunk:'#f4b454',
  text:'#fff3ce',sub:'#e4ebfa',halo:'#0c162d',area:'#cedbfd'}
 const palette=dark=>dark?night:coast
 const provider='https://tiles.openfreemap.org'
 function tileURL(metadata){
  const url=metadata?.tiles?.[0]
  if(typeof url!=='string'||!/^https:\/\/tiles\.openfreemap\.org\/planet\/(?:[a-zA-Z0-9_-]+\/)?\{z\}\/\{x\}\/\{y\}\.pbf$/.test(url))throw Error('Unexpected vector tile source')
  return url
 }
 const scale=(...values)=>['interpolate',['linear'],['zoom'],...values]
 function style(base,dark,tiles){
  const c=palette(dark)
  const layers=base.map(l=>{
   const id=l.id,sl=l['source-layer'],p={...l.paint}
   if(l.type==='background')p['background-color']=c.bg
   else if(l.type==='fill'){
    const role=/wood|forest|cemetery/.test(id)?'wood':/park|grass|garden|pitch|track/.test(id)?'green':
     /sand|beach/.test(id)?'sand':/water/.test(id)?'water':/building/.test(id)?'building':
     /hospital|industrial|school|commercial/.test(id)?'school':/pier/.test(id)?'minor':'land'
    p['fill-color']=c[role]
    p['fill-opacity']=1
   }else if(l.type==='line'&&sl==='transportation'){
    const major=/major|secondary|tertiary|primary|motorway|trunk/.test(id)
    const casing=/casing|subtle/.test(id),trail=/service|track|pedestrian|path/.test(id)
    const trunk=/primary|trunk|motorway/.test(id)
    p['line-color']=casing?c.casing:major?(trunk?c.trunk:c.major):c.minor
    p['line-opacity']=trail?.45:1
    if(major||!trail){
     const width=(major?(dark?8.5:10):(dark?3.2:4.5))+(casing?(major?2.6:1.3):0)
     // Match the selected samples at vector zoom 14. Thin regional roads
     // and grow city streets as the user approaches individual buildings.
     p['line-width']=scale(5,width*.055,8,width*.13,11,width*.35,14,width,16,width*1.6,18,width*2.75)
    }
   }else if(l.type==='line')p['line-color']=/water/.test(id)?c.water:c.wood
   return {...l,paint:p}
  })
  function label(id,layer,classes,min,max,size,color,weight='Bold'){
   const layout={
    'text-field':['coalesce',['get','name:he'],['get','name'],['get','name:nonlatin'],['get','name:en'],''],
    'text-size':size,'text-font':['Noto Sans '+weight],'text-padding':5,'text-max-width':11
   }
   if(layer==='transportation_name')Object.assign(layout,{'symbol-placement':'line','text-rotation-alignment':'map','symbol-spacing':310,'text-max-angle':36})
   layers.push({id:'mk-'+id,type:'symbol',source:'openmaptiles','source-layer':layer,minzoom:min,maxzoom:max,
    filter:['match',['get','class'],classes,true,false],layout,
    paint:{'text-color':color,'text-halo-color':c.halo,'text-halo-width':1.6,'text-halo-blur':.3}})
  }
  label('city','place',['city'],4,13.4,scale(5,13,9,16,13,21),c.text)
  label('town','place',['town'],7,14,scale(7,12,11,15,14,18),c.text)
  label('village','place',['village','hamlet'],9,16,scale(9,11,13,14,15,16),c.area)
  label('district','place',['suburb','neighbourhood','quarter'],11.5,17,scale(11,13,14,18,16,21),c.area)
  label('major','transportation_name',['primary','trunk','secondary','tertiary','motorway'],10.5,22,scale(10,11,14,dark?15:16,17,19),c.text)
  label('street','transportation_name',['minor','residential','unclassified'],13,22,scale(13,12,14,13,17,16),c.sub,'Regular')
  label('small','transportation_name',['service','path','pedestrian','living_street'],15.5,22,13,c.sub,'Regular')
  return {version:8,glyphs:provider+'/fonts/{fontstack}/{range}.pbf',
   sources:{openmaptiles:{type:'vector',tiles:[tiles],minzoom:0,maxzoom:14}},layers}
 }
 const api={provider,style,tileURL,palette}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.StreetStyle=api
})(globalThis)
