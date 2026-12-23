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
 'facts.json','fixes.json','notes.json','towns.json'
]
const own = ['map.js','mapview.js','mapview.css','v4.css','changes.js','feed.js','snapshot.json','towns.json']
const html = read('index.html')
 .replaceAll('"../','"shared/')
 .replace(/https:\/\/github\.com\/[^"]+\/v4\/PLACES\.md/g,'places.txt')
const app = read('app.js')
 .replace(/<br><a href="\.\.\/">[^<]*<\/a>/,'')
 .replace(/ · \$\{link\('https:\/\/github\.com\/[^']+','קוד המקור'\)\}/,'')
 .replaceAll("'../","'shared/")
// Keep the national and regional locality databases distinct.
assert(app.includes("'shared/towns'") && app.includes("'towns'"))
assert(!/github\.(io|com)|\.\.\//i.test(html + app),'Unresolved source link or path')
const entries = new Map([
 ['index.html',html],['app.js',app],['places.txt',read('PLACES.md')],
 ['_redirects','/v4 / 302\n/v4/ / 302\n'],
 ['_headers','/*\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Content-Type-Options: nosniff\n']
])
for(const f of shared)entries.set('shared/'+f,fs.readFileSync(path.join(root,f)))
for(const f of own)entries.set(f,fs.readFileSync(path.join(v4,f)))
for(const [,url] of html.matchAll(/(?:src|href)="([^"?#]+)(?:[?#][^"]*)?"/g)){
 if(!url.startsWith('https://'))assert(entries.has(url),'Unpublished resource '+url)
}
for(const [name,data] of entries)if(name.endsWith('.json'))JSON.parse(data)
const rows = validateVacancySnapshot([],JSON.parse(entries.get('snapshot.json')))
// Emit only a clean set of public files, never the checkout or raw CSV.
const output = path.join(root,'pages-dist')
if(fs.existsSync(output)) {
 for(const file of fs.readdirSync(output,{recursive:true})){
  if(file!=='shared' && !entries.has(file.split(path.sep).join('/')))throw Error('Unexpected file in pages-dist: '+file)
 }
}
fs.mkdirSync(path.join(output,'shared'),{recursive:true})
for(const [name,data] of entries)fs.writeFileSync(path.join(output,name),data)
console.log('National site ready at / with '+rows.length+' records in '+entries.size+' files.')

