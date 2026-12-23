'use strict'

// One contact policy for directories, map cards and live data refreshes.
// Keep mobile contacts out of generated HTML, JSON-LD and search snippets.
;(function(root) {
  function type(d) {
    const raw=String(d.phone||'')
    if (!/^[0-9 -]+$/.test(raw)) return ''
    const digits=raw.replace(/[ -]/g,'')
    if (String(d.id)==='100185' && digits==='0768009023') return ''
    if (/^05\d{8}$/.test(digits)) return 'mobile'
    return /^(?:0[23489]|07\d)\d{7}$/.test(digits) ? 'line' : ''
  }
  function route(d,caution) {
    if(!d.pos || !['near','exact'].includes(d.level) ||
       (d.addr==='כתובת לא מאומתת' && d.level!=='exact') ||
       (d.id!==100185 && caution))return null
    const known=d.addr&&d.addr!=='כתובת לא מאומתת'
    const query=encodeURIComponent((known?d.addr:'מעון '+d.name)+', '+d.city)
    return {
      waze:'https://www.waze.com/ul?'+(d.level==='exact'?'ll='+d.pos.join(',')+'&navigate=yes':'q='+query),
      maps:'https://www.google.com/maps/search/?api=1&query='+query
    }
  }
  function resolve(rows,{center,moe,owner}) {
    return rows.find(d=>String(d.id)===center && d.moe===moe && (d.owner||'')===owner)
  }
  const api={type,route,resolve}
  if(typeof module!=='undefined')module.exports=api
  else root.MaonContact=api
})(globalThis)
