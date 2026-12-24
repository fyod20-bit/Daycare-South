'use strict'
// node v4/tests/listings.cjs for source checks. Add --dist after pages.cjs
// to check every deployable profile and exercise contact handling offline.
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const contact=require('../contact.js')
const {validPoint}=require('../feed.js')
const reports=require('../snapshot.json')
const {towns}=require('../towns.json')
const extras=require('../listings/sources.json')
const rawBook=require('../listings/contacts.json')
const reach=require('../listing-contact.js')
const directory=path.resolve(__dirname,'../listings')
const dist=path.resolve(__dirname,'../../pages-dist')
const read=file=>fs.readFileSync(path.join(dist,file),'utf8')
const built=process.argv.includes('--dist')
const official=new Map(reports.map(d=>[String(d.id),d]))
const rows=fs.readdirSync(directory).filter(f=>/^(education|families)-\d+\.json$/.test(f))
  .sort().flatMap(f=>require(path.join(directory,f)))
const byId=new Map(rows.map(d=>[d.id,d]))
const mobile=/(?<![\d.])(?:05\d|\+972[- ]?5\d)[- ]?\d{3}[- ]?\d{4}(?!\d)/
const decode=s=>s.replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
const attrs=html=>new Set([...html.matchAll(/<a\b[^>]*?\bhref="([^"]+)"/g)].map(m=>decode(m[1])))
function checkURL(raw,id){
  const u=new URL(raw)
  assert(u.protocol==='https:'&&!u.username&&!u.password,'Unsafe external link at '+id)
  assert(!mobile.test(decodeURIComponent(raw))&&!/[\r\n]/.test(decodeURIComponent(raw)),'Private details at '+id)
  for(const key of u.searchParams.keys())assert(!/^(?:key|token|secret|email|phone|origin|from|notes?|password)$/i.test(key),'Sensitive URL parameter at '+id)
  return u
}
assert.equal(rows.length,byId.size,'Duplicate listing key')
for(const kind of ['family','private','other'])assert(rows.some(d=>d.kind===kind),'Missing category '+kind)
const {publish,validate}=require('../scripts/public-listing.cjs')
const places=new Map(), educationCodes=new Set()
for(const r of rows){
  const id=r.id
  validate(r)
  assert.equal(contact.route(r),null)
  assert(!r.phone&&!r.addr&&!r.manager&&!r.email)
  assert(!mobile.test(JSON.stringify(r)))
  if(towns[r.city])assert.deepEqual(r.pos,towns[r.city],id)
  if(places.has(r.city))assert.deepEqual(r.pos,places.get(r.city),id)
  places.set(r.city,r.pos)
  assert(r.city&&r.name&&r.source&&r.date&&!official.has(id),id)
  assert(['family','private','other'].includes(r.kind),id)
  for(const field of ['available','total','free','manager','manager_name','email','caregiver','notes','key'])
    assert(!Object.hasOwn(r,field),'Unexpected '+field+' on '+id)
  for(const u of [r.source,r.contactUrl,r.website,r.brandSource,r.hoursSource,r.gallery?.url])if(u)checkURL(u,id)
  assert(r.level==='unknown'?r.pos===null:validPoint(r.pos),id)
  if(r.kind==='family'){
    assert(/^f\d+$/.test(id)&&id==='f'+r.symbol,id)
    // Display labels are derived from a public operator, never from a person's name.
    assert.equal(r.name,'משפחתון '+r.owner+' · סמל '+r.symbol,id)
    assert(!/\d|@/.test(r.addr||'')&&!mobile.test(JSON.stringify(r)),id)
    assert(!r.phone&&!r.website&&!r.moe&&r.owner,id)
    assert(r.level===(r.pos?'town':'unknown')&&!contact.route(r),id)
  }else{
    assert(/^p\d+$/.test(id)&&id==='p'+r.moe,id)
    for(const code of [r.moe,...(r.alsoMoe||[])]){
      assert(/^\d+$/.test(code)&&!educationCodes.has(String(code)),'Repeated education code on '+id)
      educationCodes.add(String(code))
    }
    if(r.kind==='private')assert(r.brand&&r.brandSource,'Missing private ownership evidence on '+id)
    if(r.hours)assert(r.hoursSource,id)
    if(r.phone)assert(contact.type(r),'Unvalidated contact on '+id)
  }
}
for(const entry of [rows.find(d=>d.moe),rows.find(d=>d.symbol)]){
  for(const bad of [{phone:'00'},{addr:'fake'},{level:'exact'},{email:'test'}]){
    assert.throws(()=>validate({...entry,...bad}))
    assert.deepEqual(publish({...entry,...bad},entry.pos),entry)
  }
}
for(const [id,g] of Object.entries(extras.galleries)){
  checkURL(g.url,id)
  assert(g.label&&g.moe&&g.owner,id)
}
for(const [id,evidence] of Object.entries(extras.owners))checkURL(evidence.brandSource,id)

const checkBook=require('../scripts/check-contacts.cjs')
checkBook(rawBook,rows)
const codes=new Set(reports.map(r=>String(r.moe)))
const active=rows.filter(d=>!d.moe||![d.moe,...(d.alsoMoe||[])].some(code=>codes.has(String(code))))
const {sources,catalog}=require('../scripts/review.cjs').prepare(rows,active,reports)
const {contacts:book,municipal}=sources
checkBook(book,rows)
const branch=rows.find(d=>book.branches[d.id]?.address)
const family=rows.find(d=>book.offices[d.owner]&&d.kind==='family')
assert(reach.lookup(branch,book)&&reach.lookup(family,book))
for(const change of [{city:'other'},{name:'other'},{moe:'1'},{owner:'other'},{website:'https://example.invalid/'}]){
  assert.equal(reach.lookup({...branch,...change},book),null)
}
assert.equal(reach.lookup({...family,contactUrl:'https://example.invalid/'},book),null)
assert.equal(reach.route(family,book.branches[branch.id]),null)
for(const change of [{phone:'050-0000000'},{address:'x'},{url:'javascript:void(0)'},{lat:0}]){
  const bad=structuredClone(book)
  Object.assign(bad.offices[family.owner],change)
  assert.throws(()=>checkBook(bad,rows))
}
function provider(html,id){
  assert(html.includes('data-provider="'+id+'"'),'Missing representative controls on '+id)
  assert(html.includes('src="/providers.js')&&html.includes('href="/providers.css'),id)
  assert(!mobile.test(html),'Exposed mobile number on '+id)
}
function checkDist(){
  const served=JSON.parse(read('listings.json'))
  assert(Array.isArray(served))
  const published=new Map(served.map(d=>[d.id,d]))
  const reportedCodes=new Set(reports.map(r=>String(r.moe)))
  const replaced=d=>d.moe&&[d.moe,...(d.alsoMoe||[])].some(code=>reportedCodes.has(String(code)))
  const providers=JSON.parse(read('provider-ids.json'))
  assert.equal(Object.keys(providers).length,served.length+reports.length)
  for(const r of [...served,...reports]){
    const stamp=createHash('sha256').update(JSON.stringify([r.id,r.moe,r.name,r.city,r.owner])).digest('hex').slice(0,32)
    assert.deepEqual(providers[r.id],[stamp,r.name,r.city],'Representative index mismatch at '+r.id)
  }
  assert.deepEqual(JSON.parse(read('sources.json')),{...extras,...sources})
  assert.deepEqual(JSON.parse(read('review-index.json')),catalog)
  assert.equal(served.length,published.size)
  for(const d of served){
    assert(byId.has(d.id),'Unrecognized record '+d.id)
    assert.deepEqual(Object.keys(d).sort(),Object.keys(byId.get(d.id)).sort(),d.id)
    // Keep private field values out of logs if a regression occurs.
    assert(Object.keys(d).every(k=>JSON.stringify(d[k])===JSON.stringify(byId.get(d.id)[k])),'Published fields differ on '+d.id)
    assert(!replaced(d),'An official report must take priority over '+d.id)
  }
  for(const d of rows)if(!published.has(d.id)){
    assert(replaced(d),'Dropped listing '+d.id)
  }
  assert(!read('sitemap.xml').includes('/care/'),'Additional profiles must stay out of the sitemap')
  assert.deepEqual(new Set(fs.readdirSync(path.join(dist,'care'))),new Set(published.keys()),'Stale profile directory')
  const version=read('index.html').match(/<meta name="maon-build" content="([\d.]+)">/)[1]
  for(const r of served){
    const id=r.id, html=read('care/'+id+'/index.html'), links=attrs(html)
    provider(html,id)
    assert(html.includes('<meta name="maon-build" content="'+version+'">'),id)
    assert(html.includes('href="https://maon-karov.pages.dev/care/'+id+'/"'),id)
    assert(/name="robots" content="noindex,\s*follow"/.test(html),id)
    assert(html.includes('src="/care.js')&&html.includes('src="/contact.js'),id)
    assert(html.includes('אין דיווח רשמי')&&!html.includes('#alert=')&&!html.includes('class="stats'),id)
    assert(links.has('/#daycare='+id)&&links.has('/#daycare='+id+'&tab=track')&&links.has('/info#contact/'+id),id)
    assert(decode(html.match(/<h1>(.*?)<\/h1>/s)[1])===r.name,id)
    const plain=decode(html.replace(/<[^>]+>/g,' '))
    for(const data of [r.city,r.date,r.owner,r.moe,r.license,r.brand,r.hours,r.ages,r.gallery?.label])
      if(data)assert(plain.includes(data),'Missing public field on '+id)
    for(const url of [r.source,r.contactUrl,r.website,r.brandSource,r.hoursSource,r.gallery?.url])
      if(url)assert(links.has(url),'Missing source on '+id)
    const rec=reach.lookup(r,book),family=r.kind==='family'
    const code=family?r.symbol:r.moe,city=family?null:municipal[r.city]
    assert(html.includes('data-copy-code="'+code+'"')&&html.includes('src="/listing-contact.js'),id)
    assert(links.has(reach.search(r))&&new URL(reach.search(r)).searchParams.get('q').includes(r.city),id)
    assert(html.includes(reach.panel(r,rec,city)),id)
    assert(links.has('https://wa.me/972732458356')===family,id)
    assert(reach.quick(r,rec,city).includes(reach.search(r)),id)
    for(const u of links)if(u.startsWith('https:'))checkURL(u,id)
    if(rec)assert(links.has(rec.url),id)
    const route=reach.route(r,rec)
    const nav=[...links].filter(u=>/^https:\/\/(?:www\.)?(?:waze\.com|google\.com\/maps)/.test(u))
    if(family||!rec?.address)assert.equal(nav.length,0,'Unexpected directions on '+id)
    else {
      assert.equal(nav.length,2)
      assert(links.has(route.waze)&&links.has(route.maps)&&plain.includes(rec.address),id)
      assert(!route.waze.includes('navigate=yes')&&!route.waze.includes('ll='),id)
      const target=rec.address+', '+r.city
      assert.equal(new URL(route.waze).searchParams.get('q'),target)
      assert.equal(new URL(route.maps).searchParams.get('query'),target)
    }
    const tel=[...links].filter(u=>u.startsWith('tel:'))
    const type=contact.type(r)
    if(city)assert(links.has(city.url)&&plain.includes(city.webLabel),id)
    if(rec?.officeHours)assert(plain.includes(rec.officeHours),id)
    const expected=[rec?.phone,city?.phone,family?'073-2458356':!rec?.phone?'073-3983960':null].filter(Boolean)
    assert.deepEqual(tel,[...new Set(expected.map(n=>'tel:'+n.replace(/\D/g,'')))],id)
    if(rec?.phone)assert(plain.includes(rec.label)&&plain.includes(rec.phone),id)
    if(type==='mobile')assert(html.includes('id="callCenter" hidden')&&html.includes('id="copyNumber"'),id)
    if(r.kind==='family')assert(!html.includes('id="callCenter"')&&!html.includes('id="copyNumber"'),id)
  }
  for(const [id,r] of official){
    const html=read('daycares/'+id+'/index.html')
    provider(html,id)
    const g=extras.galleries[id]
    if(g&&g.moe===r.moe&&g.owner===r.owner)assert(attrs(html).has(g.url),'Missing operator gallery '+id)
  }
}

// Exercise the deployed script with a minimal DOM. No external traffic or browser storage.
async function checkContact(sample,changed){
  const mobile=contact.type(sample)==='mobile', bdi={textContent:mobile?'':sample.phone}
  const cells={
    contactCenter:{dataset:{center:sample.id,moe:sample.moe,owner:sample.owner||'',city:sample.city},querySelector:()=>({textContent:sample.name})},
    callCenter:{hidden:mobile,querySelector:()=>bdi},copyNumber:{hidden:true},
    phoneStatus:{replaceChildren(...children){this.children=children}}
  }
  let requests=0,copied=''
  const document={getElementById:id=>cells[id],createElement:()=>({})}
  const fetch=async(url,opts)=>{
    assert.equal(url,'/listings.json')
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.referrerPolicy,'no-referrer')
    requests++
    return {ok:true,json:async()=>[{...sample,...changed}]}
  }
  const navigator={clipboard:{writeText:async text=>{copied=text}}}
  vm.runInNewContext(read('care.js'),{document,MaonContact:contact,navigator,fetch})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(requests,Number(mobile))
  assert.equal(cells.callCenter.hidden,Boolean(changed))
  assert.equal(cells.copyNumber.hidden,Boolean(changed))
  if(changed){
    assert(!cells.callCenter.href&&!bdi.textContent&&!cells.copyNumber.onclick)
    return
  }
  const digits=sample.phone.replace(/\D/g,'')
  assert(cells.callCenter.href==='tel:'+digits&&bdi.textContent===sample.phone)
  await cells.copyNumber.onclick()
  assert(copied===digits)
}
async function run(){
  if(built){
    checkDist()
    // Use synthetic inputs to test the contact component without publishing phone data.
    const sample=rows.find(d=>d.moe&&d.owner)
    const withOwner={...sample,phone:'0500000000'}
    await checkContact(withOwner)
    await checkContact({...withOwner,owner:undefined})
    await checkContact({...sample,phone:'020000000'})
    for(const changed of [{id:'p0'},{owner:'changed'},{moe:'0'},{city:'changed'},{name:'changed'},{kind:'family'},{phone:'123'}])
      await checkContact(withOwner,changed)
  }
  console.log('Verified '+rows.length+' additional listings'+(built?', all public profiles and phone controls.':'.'))
}
run().catch(error=>{console.error(error);process.exitCode=1})
