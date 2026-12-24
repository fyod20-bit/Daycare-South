'use strict'
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const guide=require('../guide.js')
const stamp='a'.repeat(32)
const record={id:'example',stamp,base:['category'],family:true}
const accepted={id:record.id,stamp,source:'https://example.org',checked:'2026-12-01',scope:'branch',fields:{age:'מגיל שנה',address:'לא לתצוגה',phone:'08-1234567'}}
const state={example:record}
guide.merge(state,[{...accepted,stamp:'b'.repeat(32)}])
assert(!record.edit)
guide.merge(state,[{...accepted,source:'javascript:bad'}])
assert(!record.edit)
guide.merge(state,[accepted])
const preview=guide.panel(record)
assert(preview.includes('מגיל שנה')&&preview.includes('01.12.2026')&&!preview.includes('לא לתצוגה')&&!preview.includes('tel:'))
assert(!guide.details(record).missing.includes('phone'))
assert(!guide.details(record).missing.includes('address'))
assert(guide.details(record).missing.includes('price'))
assert(!guide.safe('https://user@example.org/'))
assert(!guide.safe('data:text/html,abc'))
assert(guide.safe('https://example.org/עמוד'))
const groups=require('../listings/ashkelon.json')
for(const g of groups){
 assert(guide.safe(g.source)&&Object.hasOwn(guide.scopes,g.scope))
 assert(g.members.length&&Object.keys(g.fields).length)
 for(const [id]of g.members)if(id.startsWith('f'))assert(!g.fields.phone&&!g.fields.address)
}
if(process.argv.includes('--dist')){
 const dist=path.resolve(__dirname,'../../pages-dist')
 const read=p=>fs.readFileSync(path.join(dist,p),'utf8')
 const index=JSON.parse(read('guides-index.json')),data=JSON.parse(read('guides-data.json'))
 const local=index.filter(r=>r.city==='אשקלון')
 assert.equal(index.length,Object.keys(data).length)
 const pilot=process.argv.includes('--pilot')
 const withSources=local.filter(r=>data[r.id].items)
 if(pilot){
  assert.equal(local.length,165)
  assert.equal(local.filter(r=>r.category==='unknown').length,36)
  assert.equal(withSources.length,82)
  assert.deepEqual(local.filter(r=>data[r.id].duplicate).map(r=>r.id).sort(),['66472','8700'])
 }
 for(const r of index){
  const g=data[r.id],html=guide.panel(g)
  assert.equal(g.stamp,r.stamp)
  assert(html.includes('מידע זמין')&&html.includes('הצעת תיקון'),r.id)
  assert.deepEqual(guide.details(g).missing,r.missing)
  for(const b of g.items||[])assert(html.includes(b.checked)&&html.includes(b.source.replaceAll('&','&#38;')),r.id)
  if(g.family)assert(!html.includes('tel:')&&!r.missing.includes('address'))
  if(!g.legacy){
   const page=read(new URL(r.url).pathname.slice(1)+'index.html')
   assert(page.includes(html)&&page.includes('/guide.js?')&&page.includes('/guide.css?'),r.id)
  }
 }
 console.log(index.length+' cards, '+local.length+' in Ashkelon, '+withSources.length+' with additional sources')
}
console.log('Guide validation and isolation passed')
