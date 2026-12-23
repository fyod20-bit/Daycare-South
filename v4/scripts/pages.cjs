'use strict'

// Cloudflare Pages (Git integration): main, no preset, repo root,
// build command "node v4/scripts/pages.cjs", output directory "pages-dist".
// The two GitHub Pages editions continue to use their original paths.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {validateVacancySnapshot} = require('../changes.js')
const v4 = path.resolve(__dirname,'..')
const root = path.dirname(v4)
const read = file => fs.readFileSync(path.join(v4,file),'utf8')
const shared = [
 'icon.svg','icon-192.png','lookout.webp','animals.webp','coast.svg','landscape.svg',
 'Heebo.ttf','rubik-hebrew-wght-normal.woff2','rubik-latin-wght-normal.woff2',
 'OFL.txt','Rubik-OFL.txt','leaflet-LICENSE.txt',
 'style.css','garden.css','v3.css','profile.css','leaflet.css',
 'leaflet.js','icons.js','address.js','age.js',
 'facts.json','fixes.json','notes.json'
]
const own = ['registry.json','branches.json','national-address.js','addr-00.bin','addr-01.bin','addr-02.bin','addr-03.bin','addresses.json','overview.json','info.js','map.js','mapview.js','mapview.css','v4.css','changes.js','feed.js','snapshot.json','towns.json']
const html = read('index.html')
 .replaceAll('"../','"shared/')
 .replace(/https:\/\/github\.com\/[^"]+\/v4\/PLACES\.md/g,'places.txt')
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
 ['_redirects','/v4 / 302\n/v4/ / 302\n'],
 ['_headers','/*\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=()\n  Content-Security-Policy: default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; font-src \'self\'; connect-src \'self\' https://opendata.hasadna.org.il https://storage.googleapis.com; img-src \'self\' data: https://tile.openstreetmap.org; frame-ancestors \'none\'; base-uri \'none\'; object-src \'none\'; form-action \'self\'\n' ]
])
for(const f of shared)entries.set('shared/'+f,fs.readFileSync(path.join(root,f)))
for(const f of own)entries.set(f,fs.readFileSync(path.join(v4,f)))
for(const [,url] of (html+info).matchAll(/(?:src|href)="([^"?#]+)(?:[?#][^"]*)?"/g)){
 if(!/^(https:\/\/|mailto:|\.\/$)/.test(url))assert(entries.has(url),'Unpublished resource '+url)
}
for(const [name,data] of entries)if(name.endsWith('.json'))JSON.parse(data)
const rows = validateVacancySnapshot([],JSON.parse(entries.get('snapshot.json')))
// Emit only a clean set of public files, never the checkout or raw CSV.
const output = path.join(root,'pages-dist')
if(fs.existsSync(output)) {
 for(const file of fs.readdirSync(output,{recursive:true})){
  if(file.split(path.sep).join('/')==='shared/towns.json'){
   // Remove only a previous build's matching V4.0 address cache.
   assert(fs.readFileSync(path.join(output,file)).equals(fs.readFileSync(path.join(root,'towns.json'))))
   fs.unlinkSync(path.join(output,file))
   continue
  }
  if(file!=='shared' && !entries.has(file.split(path.sep).join('/')))throw Error('Unexpected file in pages-dist: '+file)
 }
}
fs.mkdirSync(path.join(output,'shared'),{recursive:true})
for(const [name,data] of entries)fs.writeFileSync(path.join(output,name),data)
console.log('National site ready at / with '+rows.length+' records in '+entries.size+' files.')

