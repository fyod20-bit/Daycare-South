'use strict'

// Cloudflare Pages (Git integration): main, no preset, repo root,
// build command "node v4/scripts/pages.cjs", output directory "pages-dist".
// The legacy GitHub Pages entry point handles local data transfer separately.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {validateVacancySnapshot} = require('../changes.js')
const v4 = path.resolve(__dirname,'..')
const root = path.dirname(v4)
const read = file => fs.readFileSync(path.join(v4,file),'utf8')
const shared = [
 'icon.svg','icon-192.png','icon-512.png','coast.svg','landscape.svg',
 'Heebo.ttf','rubik-hebrew-wght-normal.woff2','rubik-latin-wght-normal.woff2',
 'OFL.txt','Rubik-OFL.txt','leaflet-LICENSE.txt',
 'style.css','garden.css','v3.css','profile.css','leaflet.css',
 'leaflet.js','icons.js','address.js','age.js',
 'facts.json','fixes.json','notes.json',
 'profile.js','match.js','family.js','family.css'
]
const own = ['registry.json','branches.json','national-address.js','addr-00.bin','addr-01.bin','addr-02.bin','addr-03.bin','addresses.json','overview.json','info.js','map.js','mapview.js','mapview.css','v4.css','changes.js','feed.js','snapshot.json','towns.json']
own.push('timeline.js','timeline.json','trend-view.js','trend-view.css')
own.push('alerts.js','alerts-sw.js','alerts-ui.js','alerts-ui.css','manifest.webmanifest')
own.push('watch-saved.js','supplement.json','transfer.js','transfer.css','unified-match.js','unified.css','offline.js','areas.css','areas.js','regions.json')
own.push('searches.js','searches.css','insights.js','insights.css','comfort.js','comfort.css')
own.push('review.js','manage.js','manage.css','manage.html')
own.push('registered.js','categories.js','providers.js','providers.css','listing-contact.js','listing-ui.js')
own.push('guide.css','guide.js','journey.js','journey.css')
own.push('contact.js','community.js','community.css','metrics.js')
own.push('street-style.js','streets.js','bright-base.json','liberty-base.json','map-credits.txt','street-canvas.js','street-canvas-LICENSE.txt')
for(const name of ['maplibre-gl.mjs','maplibre-gl-worker.mjs','LICENSE.txt'])own.push('vendor/maplibre-6.23.1/'+name)
const html = read('home.html.in')
 .replaceAll('"../','"shared/')
 .replace(/https:\/\/github\.com\/[^"]+\/v4\/PLACES\.md/g,'places.txt')
require('./changelog.cjs').check(html)
const info=read('info.html').replace('https://github.com/fyod20-bit/Daycare-South/blob/main/v4/PLACES.md','places.txt').replaceAll('"../','"shared/')
 .replace(/ בגרסה המתארחת ב־GitHub Pages [^<]*<a [^>]+>[^<]*<\/a>\./,'')
const infoCss=read('info.css').replaceAll('"../','"shared/')
const app = read('app.js')
 .replace(/<br><a href="\.\.\/">[^<]*<\/a>/,'')
 .replace(/ · \$\{link\('https:\/\/github\.com\/[^']+','קוד המקור'\)\}/,'')
 .replaceAll("'../","'shared/")
// V4.1 has its own open address data, with no regional lookup fallback.
assert(app.includes("'addresses'") && app.includes("'towns'"))
assert(!/github\.(io|com)|\.\.\//i.test(html + info + app + infoCss),'Unresolved source link or path')
const entries = new Map([
 ['info.html',info],['info.css',infoCss],
 ['index.html',html],['app.js',app],['places.txt',read('PLACES.md')],
 ['_redirects','/v4 / 301\n/v4/ / 301\n/v4/index.html / 301\n'],
 ['_headers','/*\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; font-src \'self\'; connect-src \'self\' https://routing.openstreetmap.de https://tiles.openfreemap.org https://opendata.hasadna.org.il https://storage.googleapis.com https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/; worker-src \'self\'; img-src \'self\' data:; frame-ancestors \'none\'; base-uri \'none\'; object-src \'none\'; form-action \'self\'\n' ]
])
for(const f of shared)entries.set('shared/'+f,fs.readFileSync(path.join(root,f)))
entries.set('shared/lookout.webp',fs.readFileSync(path.join(v4,'directory/bear.webp')))
entries.set('shared/animals.webp',fs.readFileSync(path.join(v4,'directory/friends.webp')))
for(const file of ['directory.css','directory.js','center.css','center.js','center-community.js','center-personal.js','care.js']) entries.set(file,read('directory/'+file))
for(const f of own)entries.set(f,fs.readFileSync(path.join(v4,f)))
const rows = validateVacancySnapshot([],JSON.parse(entries.get('snapshot.json')))
const archive = JSON.parse(entries.get('timeline.json'))
require('./refresh.cjs').checkPair(rows,archive)
entries.set('quality.json',JSON.stringify(require('./quality.cjs')()))
const files=fs.readdirSync(path.join(v4,'listings')).filter(f=>/^(families|education)-[0-9]+\.json$/.test(f)).sort()
const officialIds=new Set(rows.map(d=>String(d.moe)))
const additionalRows=files.flatMap(f=>JSON.parse(read('listings/'+f)))
const listings=additionalRows.filter(d=>!d.moe||![d.moe,...(d.alsoMoe||[])].some(code=>officialIds.has(String(code))))
for(const d of listings)require('./public-listing.cjs').validate(d)
entries.set('listings.json',JSON.stringify(listings))
const {sources,catalog}=require('./review.cjs').prepare(additionalRows,listings,rows)
entries.set('sources.json',JSON.stringify({...JSON.parse(read('listings/sources.json')),...sources}))
entries.set('review-index.json',JSON.stringify(catalog))
const guides=require('./guide.cjs').compile([...rows,...listings,...JSON.parse(read('supplement.json'))],sources,catalog)
entries.set('guides-data.json',JSON.stringify(guides.data))
entries.set('guides-index.json',JSON.stringify(guides.index))
if(catalog.skipped.length)console.warn('Stale contact revisions pending review: '+catalog.skipped.length)
for(const [,url] of (html+info).matchAll(/(?:src|href)="([^"?#]+)(?:[?#][^"]*)?"/g)){
 if(!/^(https:\/\/|mailto:|\.\/$)/.test(url))assert(entries.has(url==='/info'?'info.html':url),'Unpublished resource '+url)
}
for(const [name,data] of entries)if(name.endsWith('.json'))JSON.parse(data)
require('./directory.cjs').addDirectory(entries,rows,archive,listings,JSON.parse(entries.get('sources.json')))
const digest=d=>require('node:crypto').createHash('sha256').update(JSON.stringify([d.id,d.moe,d.name,d.city,d.owner])).digest('hex').slice(0,32)
entries.set('provider-ids.json',JSON.stringify(Object.fromEntries([...rows,...listings].map(d=>[String(d.id),[digest(d),d.name,d.city]]))))
require('./additional.cjs')(entries,listings,html.match(/name="maon-build" content="([^"]+)"/)[1],sources.contacts,sources.municipal)
require('./offline.cjs').setOffline(entries)
entries.set('_headers',entries.get('_headers')+'\n/alerts-sw.js\n  Cache-Control: no-cache, must-revalidate\n  X-Robots-Tag: noindex\n')
entries.set('_headers',entries.get('_headers')+'\n/manage\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n/review-index.json\n  Cache-Control: no-store\n')
// Do not surface raw public data downloads as standalone search results.
entries.set('_headers',entries.get('_headers')+'\n'+[...entries.keys()].filter(k=>/\.(json|bin|txt)$/.test(k)&&k!=='robots.txt').map(k=>'/'+k+'\n  X-Robots-Tag: noindex\n').join(''))
// Emit only a clean set of public files, never the checkout or raw CSV.
const output = path.join(root,'pages-dist')
const dirs = new Set()
for(const name of entries.keys()){
 const parts = name.split('/')
 parts.pop()
 while(parts.length){dirs.add(parts.join('/'));parts.pop()}
}
if(fs.existsSync(output)) {
 assert(!fs.lstatSync(output).isSymbolicLink())

 for(const file of fs.readdirSync(output,{recursive:true})){
  const relative = file.split(path.sep).join('/')
  const target = path.join(output,file)
  const stat = fs.lstatSync(target)
  assert(!stat.isSymbolicLink())
  if(stat.isDirectory() && dirs.has(relative))continue
  if(stat.isFile() && entries.has(relative))continue
  // Retire the 5.8.0 stylesheet only when it matches the generated copy.
  if(relative==='design.css' && stat.isFile()){
   const hash = require('node:crypto').createHash('sha256').update(fs.readFileSync(target)).digest('hex')
   assert.equal(hash,'89b39c24a200c1ce6617516c2f817285e171ac9283a7a11f021cef3f0b900792')
   fs.unlinkSync(target)
   continue
  }
  if(relative==='shared/towns.json'){
   // Remove only a previous build's matching V4.0 address cache.
   assert(fs.readFileSync(path.join(output,file)).equals(fs.readFileSync(path.join(root,'towns.json'))))
   fs.unlinkSync(path.join(output,file))
   continue
  }
  // A removed center or changed city must not survive an incremental build.
  if(/^(daycares|cities|networks|guides|care)\/[a-z0-9-]+(?:\/index\.html)?$/.test(relative)){
   if(stat.isDirectory())continue
   if(stat.isFile() && fs.readFileSync(target,'utf8').includes('<meta name="maon-build"')){
    fs.unlinkSync(target)
    continue
   }
  }
  throw Error('Unexpected file in pages-dist: '+file)
 }
}
for(const dir of dirs)fs.mkdirSync(path.join(output,dir),{recursive:true})
for(const [name,data] of entries)fs.writeFileSync(path.join(output,name),data)
console.log('National site ready at / with '+rows.length+' availability records, '+listings.length+' additional profiles, '+JSON.parse(entries.get('supplement.json')).length+' legacy cards in '+entries.size+' files.')

