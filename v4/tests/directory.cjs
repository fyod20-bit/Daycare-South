'use strict'

// Run after node v4/scripts/pages.cjs. Inspect the actual deployable files
// offline, without loading the app, executing JavaScript or fetching sources.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {buildDirectory} = require('../scripts/directory-data.cjs')
const guides = require('../scripts/guides.json')
const rows = require('../snapshot.json')
const timeline = require('../timeline.json')
const Timeline = require('../timeline.js')
const TrendView = require('../trend-view.js')
const contact = require('../contact.js')
const original = new Map(rows.map(row=>[row.id,row]))
let lines=0, mobiles=0, noPhone=0, directions=0, websites=0
assert.equal(contact.type({id:100185,phone:'076-800-9023'}),'')
assert.equal(contact.type({id:1,phone:'05-555-5555'}),'')
assert.equal(contact.type({id:1,phone:'05x55555555'}),'')
assert.equal(contact.resolve([{id:1,moe:'1',owner:'A'}],{center:'1',moe:'1',owner:'B'}),undefined)
const origin = 'https://maon-karov.pages.dev'
const dist = path.resolve(__dirname,'../../pages-dist')
const read = file => fs.readFileSync(path.join(dist,file),'utf8')
const fileFor = url => url === '/info' ? 'info.html' : url.slice(1)+'index.html'
const additional = [...JSON.parse(read('listings.json')),...JSON.parse(read('supplement.json'))]
const {centers,cities,networks,reportingCities} = buildDirectory(rows,additional)
assert(cities.some(c => !c.rows.length))
const extraTown = 'יישוב בדיקה'
const sample = {id:'p-test',city:extraTown,moe:'extra-1',alsoMoe:['extra-2']}
const repeated = buildDirectory(rows,[
  sample, {...sample,id:'duplicate',moe:'extra-2'}, {...sample,moe:'extra-3'},
  {id:rows[0].id,city:extraTown}, {id:'other',moe:rows.find(r=>r.moe).moe,city:extraTown}
])
const aggregate = repeated.cities.find(c => c.name===extraTown)
assert.equal(aggregate.frameCount,1)
assert.deepEqual(aggregate.rows,[])
const ashkelon = cities.find(c => c.slug==='ashkelon')
assert(ashkelon.frameCount > ashkelon.rows.length)
const ashkelonHTML = read('cities/ashkelon/index.html')
assert(ashkelonHTML.includes(ashkelon.frameCount+' מסגרות במאגר · '+ashkelon.rows.length+' מעונות עם דיווח זמינות'))
assert(!read('index.html').includes('href="info.html#'))
for(const legacy of ['/v4','/v4/','/v4/index.html'])assert(read('_redirects').split('\n').includes(legacy+' / 301'))
const sections = {daycares:centers,cities,networks,guides}
const expected = new Map([['/',null],['/info',null]])
for (const [section,items] of Object.entries(sections)) {
  expected.set('/'+section+'/',null)
  for (const item of items) expected.set('/'+section+'/'+(item.slug || item.id)+'/',item)
}
assert.equal(reportingCities,new Set(rows.map(r=>r.city)).size)
assert(cities.length >= reportingCities)
const owners = new Map()
for (const r of rows) if (r.owner) owners.set(r.owner,1+(owners.get(r.owner)||0))
assert.equal(networks.length,[...owners.values()].filter(n=>n>1).length)
assert.equal(expected.size,6+rows.length+cities.length+networks.length+guides.length)
assert(guides.length >= 15)
assert(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'))
assert.deepEqual(JSON.parse(read('timeline.json')),timeline)
assert(read('index.html').includes('google-site-verification'))
assert(read('_headers').includes('https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/'))
assert.equal(JSON.parse(read('manifest.webmanifest')).scope,'./')
for(const asset of ['alerts.js','alerts-sw.js','alerts-ui.js','alerts-ui.css','timeline.js','trend-view.js','trend-view.css'])assert(read(asset).length>0)
const locations = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1])
assert.equal(locations.length,expected.size,'Sitemap count')
assert.deepEqual(new Set(locations),new Set([...expected.keys()].map(url=>origin+url)))
assert.match(read('404.html'),/<meta name="robots" content="noindex"/)

// These are the exact entity escapes and double-quoted attributes emitted by
// the static templates. Only anchor hrefs count toward crawlability.
const entities = {'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}
const decode = str => str.replace(/&(?:amp|lt|gt|quot|#39);/g,s=>entities[s])
const titles = new Map(), descriptions = new Map(), reached = new Set(['/'])
const info = read('info.html')
const readVersion = read('index.html').match(/name="maon-build" content="([^"]+)"/)[1]
const resources = new Set()
function resource(dest,url) {
  if (resources.has(dest)) return
  assert(fs.statSync(path.join(dist,dest),{throwIfNoEntry:false})?.isFile(),'Missing resource '+dest+' at '+url)
  resources.add(dest)
}
function unique(map,value,url) {
  const normalized = value.trim().replace(/\s+/g,' ')
  assert(normalized && !map.has(normalized),'Empty or duplicate metadata at '+url+' and '+map.get(normalized))
  map.set(normalized,url)
}
function links(html,url) {
  const hrefs = new Set()
  for (const [,tag,raw] of html.matchAll(/<(a|link|script|img)\s[^>]*?(?:href|src)="([^"]+)"/g)) {
    const href = decode(raw)
    const u = new URL(href,origin+url)
    if (tag==='a') hrefs.add(href)
    if (u.origin!==origin) {
      assert(['https:','tel:','mailto:'].includes(u.protocol) && !u.username && !u.password,'Unsafe link at '+url)
      continue
    }
    const dest = u.pathname==='/info.html' ? '/info' : u.pathname
    if (!expected.has(dest)) {
      resource(dest,url)
      continue
    }
    if (tag==='a') reached.add(dest)
    if (u.hash && dest!=='/') {
      const id = u.hash.slice(1).replace(/^contact\/\d+$/,'contact')
      const target = dest===url ? html : dest==='/info' ? info : read(fileFor(dest))
      assert(target.includes('id="'+id+'"'),'Unresolved fragment '+href+' at '+url)
    }
  }
  return hrefs
}

function checkGraph(html,url,hrefs) {
  function single(pattern,raw=false) {
    const values = [...html.matchAll(pattern)]
    assert.equal(values.length,1,url+' needs exactly one '+pattern)
    return raw ? values[0][1] : decode(values[0][1])
  }
  assert(!/<meta name="robots"[^>]*noindex/i.test(html),'Blocked page '+url)
  const title = single(/<title>([^<]+)<\/title>/g)
  const description = single(/<meta name="description" content="([^"]+)"/g)
  unique(titles,title,url)
  unique(descriptions,description,url)
  assert.equal(single(/<link rel="canonical" href="([^"]+)"/g),origin+url)
  assert.equal(single(/<meta property="og:url" content="([^"]+)"/g),origin+url)
  assert.equal(single(/<meta property="og:title" content="([^"]+)"/g),title)
  assert.equal(single(/<meta property="og:description" content="([^"]+)"/g),description)
  const image = new URL(single(/<meta property="og:image" content="([^"]+)"/g))
  assert.equal(image.origin,origin)
  resource(image.pathname,url)
  const graph = JSON.parse(single(/<script type="application\/ld\+json">([^<]+)<\/script>/g,true))
  assert.equal(graph['@context'],'https://schema.org')
  const page = graph['@graph'].find(node=>['WebPage','CollectionPage'].includes(node['@type']))
  assert(page && page.url===origin+url && page.name===title && page.description===description,'Mismatched schema at '+url)
  if (url==='/' || url==='/info') return
  const trail = graph['@graph'].find(node=>node['@type']==='BreadcrumbList')
  assert(trail && trail['@id']===page.breadcrumb['@id'],'Missing breadcrumb '+url)
  const crumbs = trail.itemListElement
  assert.equal(crumbs[0].item,origin+'/')
  assert.equal(crumbs.at(-1).item,origin+url)
  crumbs.forEach((c,i)=>{
    assert(c.position===i+1 && c.name && c['@type']==='ListItem')
    if (i<crumbs.length-1) assert(hrefs.has(c.item.slice(origin.length)),'Missing parent at '+url)
  })
  return page.mainEntity
}

// Iterate a growing Set to discover each page from the actual HTML of its
// parents. Sitemap entries and JSON-LD alone cannot satisfy this test.
for (const url of reached) {
  const html = read(fileFor(url))
  assert(!/(?<![\d.])(?:05\d|\+972[- ]?5\d)[- ]?\d{3}[- ]?\d{4}(?!\d)/.test(html),'Mobile number in '+url)
  const hrefs = links(html,url)
  const entity = checkGraph(html,url,hrefs)
  const item = expected.get(url)
  if (!item) continue
  if (item.id) {
    const d=original.get(item.id)
    const identity=html.match(/id="contactCenter" data-center="(\d+)" data-moe="([^"]*)" data-owner="([^"]*)" data-mobile="(true|false)"/)
    assert(identity,'Missing identity at '+url)
    const [,center,moe,owner,mobile]=identity.map(decode)
    assert.equal(contact.resolve(rows,{center,moe,owner}),d,'Wrong contact at '+url)
    const kind=contact.type(d)
    assert.equal(mobile==='true',kind==='mobile')
    assert.equal(html.includes('id="callCenter"'),!!kind)
    assert.equal(html.includes('id="copyNumber"'),!!kind)
    assert.equal(html.includes('class="no-number"'),!kind)
    if(kind==='line'){
      lines++
      assert(hrefs.has('tel:'+d.phone.replace(/\D/g,'')),url)
    }else if(kind==='mobile'){
      mobiles++
      assert(!html.includes(d.phone)&&html.includes('data-nosnippet')&&!entity.telephone,url)
    }else noPhone++
    if(item.route){
      directions++
      assert(hrefs.has(item.route.waze)&&hrefs.has(item.route.maps),url)
    }else{
      // A directory article may cite Waze as its source. Only the contact
      // section offers actual routing to the branch.
      const directionsHtml=html.match(/class="actions directions">([\s\S]*?)<\/div>/)?.[1]||''
      assert(!/www\.waze\.com|www\.google\.com\/maps/.test(directionsHtml),url)
    }
    if(item.website){
      websites++
      assert(hrefs.has(item.website)&&html.indexOf('branchSite')<html.indexOf('id="availability"'),url)
    }
    assert.equal(html.includes('id="addressConflict"'),item.addressConflict)
    for(const id of ['availability','practical','aboutCenter','evidence','centerCommunity']){
      assert(html.includes('id="'+id+'"')&&hrefs.has('#'+id),url+' '+id)
    }
    for(const src of ['center.js','contact.js','center-community.js','center-personal.js']){
      assert(html.includes('src="/'+src+'?v='+readVersion+'"'),url+' '+src)
    }
    assert(hrefs.has('/#daycare='+item.id+'&tab=track'))
    assert(html.includes('data-center-match="'))
    assert(html.includes(TrendView.panel(Timeline.points(timeline,item))),'Stale chart '+url)
    assert(html.includes('/#updates'),'Missing changes link '+url)
    assert(html.includes('href="/#alert='+item.id+'"'),'Missing direct alert link '+url)
    assert.equal(entity['@type'],'ChildCare')
    assert.equal(entity.identifier,String(item.id))
    assert.equal(entity.name,item.name)
    assert.equal(entity.url,origin+url)
    assert.equal(entity.telephone || '',item.phone)
    assert.equal(entity.address.streetAddress || '',item.pos ? item.addr : '')
    assert(hrefs.has('/#daycare='+item.id) && hrefs.has('/cities/'+item.citySlug+'/'))
    if (item.networkSlug) assert(hrefs.has('/networks/'+item.networkSlug+'/'))
  } else if (item.rows) {
    const key = url.startsWith('/cities/') ? 'town' : 'owner'
    assert([...hrefs].some(href=>href.startsWith('/#') && new URLSearchParams(href.slice(2)).get(key)===item.name),
      'Missing map filter at '+url)
    if (!item.rows.length) {
      assert(!entity && !html.includes('/care/') && !html.includes('/#daycare=') && html.includes('אין דיווח זמינות ליישוב'),url)
      continue
    }
    assert.equal(entity['@type'],'ItemList')
    assert.equal(entity.numberOfItems,item.rows.length)
    const entries = new Set(entity.itemListElement.map(e=>e.url))
    for (const row of item.rows) {
      const dest = '/daycares/'+row.id+'/'
      assert(entries.has(origin+dest) && hrefs.has(dest),'Missing '+dest+' at '+url)
    }
  } else {
    assert.equal(entity['@type'],'Article')
    assert.equal(entity.headline,item.title)
    assert.equal(entity.mainEntityOfPage,origin+url)
    assert(item.sources.length && item.related.length)
    for (const s of item.sources) assert(hrefs.has(s.url),'Missing source at '+url)
    for (const slug of item.related) assert(hrefs.has('/guides/'+slug+'/'),'Missing related guide at '+url)
  }
}
for (const url of expected.keys()) assert(reached.has(url),'Unreachable page '+url)
console.log('Verified links, metadata, public fields and structured data across '+reached.size+' pages.')

assert.equal(lines+mobiles+noPhone,rows.length)
assert.equal(lines+mobiles,JSON.parse(read('quality.json')).coverage.withPhone)
console.log({lines,mobiles,noPhone,directions,websites})
