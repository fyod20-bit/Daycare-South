'use strict'

// Compare the sources used by the map with their directory projections.
// Pass --dist after building Pages to check the final, assembled HTML too.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {renderPractical,renderEvidence,registryRows} = require('../scripts/center-facts.cjs')
const {centers} = require('../scripts/directory-data.cjs').buildDirectory()
const notes = require('../../notes.json')
const facts = require('../../facts.json')
const branches = require('../branches.json')
const registry = require('../registry.json')
const decode = value => value.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&#39;',"'")
  .replaceAll('&quot;','"').replaceAll('&amp;','&')
let articles = 0, channels = 0, locations = 0
for (const r of centers) {
  const practical = renderPractical(r), evidence = renderEvidence(r)
  const rows = registryRows(r)
  const html = practical+evidence+rows.flat().join('')
  const text = decode(html.replace(/<[^>]+>/g,''))
  const urls = new Set(Array.from(html.matchAll(/href="([^"]+)"/g),m=>decode(m[1])))
  const has = url => assert(urls.has(new URL(url).href),'Missing source for '+r.id+' · '+url)
  if (process.argv.includes('--dist')) {
    const built = fs.readFileSync(path.resolve(__dirname,'../../pages-dist/daycares/'+r.id+'/index.html'),'utf8')
    for (const fragment of [practical,evidence,...rows.map(pair=>pair[1])]) assert(built.includes(fragment),'Missing data at '+r.id)
  }
  assert(!/(?<![\d.])(?:05\d|\+972[- ]?5\d)[- ]?\d{3}[- ]?\d{4}(?!\d)/.test(html))
  assert.equal(evidence.match(/<details class="searchweb">.*?<\/details>/s)[0].match(/href=/g).length,9)
  const row = branches.centers[r.id]
  const extra = row && row.owner === r.owner && row.moe === r.moe ? row : {}
  for (const type of ['hours','shelter','ratio']) {
    const value = extra[type] || facts[r.id]?.[type]
    if (!value) continue
    assert(text.includes(value.text),type+' missing at '+r.id)
    if (value.scope==='network') assert(practical.includes('מידע כללי של הרשת'))
    if (value.url !== r.website) has(value.url)
  }
  const stories = notes.stories[r.id] || []
  const additions = (extra.stories||[]).filter(s=>!stories.some(t=>t.url===s.url&&t.kind===s.kind))
  const all = [...stories,...additions,...(branches.policies[r.owner]||[])]
  assert.equal((html.match(/<article /g)||[]).length,all.length)
  for (const s of all) {
    has(s.url)
    for (const part of [s.txt,s.by,s.date,s.kind]) if (part) assert(text.includes(part),'Missing story detail at '+r.id)
    articles++
  }
  for (const url of [...(notes.refs[r.id]||[]),extra.directory,extra.listing?.[1]]) if (url) has(url)
  const seen = new Set()
  for (const n of [...notes.networks,...branches.networks]) {
    if (seen.has(n.name) || !n.ids.includes(String(r.id))) continue
    seen.add(n.name)
    const network = notes.networks.find(x=>x.name===n.name) || n
    has(network.url)
    Object.values(network.social).forEach(has)
    channels++
  }
  const reg = registry.entries[r.id]
  if (reg && reg.moe === r.moe) {
    if (reg.symbolDate && reg.symbolDate!==reg.opened) assert(text.includes(reg.symbolDate.split('-').reverse().join('.')))
    if (r.corrected) {
      for (const [,url] of reg.sources) has(url)
      locations++
    }
  }
}

const mock = {...centers[0],id:0,owner:'',moe:'',name:'<img onerror="test">',city:'<script>',
  hours:{text:'<script>',url:'javascript:test',by:'Source'}}
const unsafe = renderEvidence(mock)+renderPractical(mock)
assert(!/<img|<script|javascript:/.test(unsafe))
assert(unsafe.includes('&lt;script&gt;'))
console.log('Verified '+centers.length+' centers, '+articles+' source articles, '+channels+' network profiles and '+locations+' location references.')
