const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..', fs.existsSync(path.resolve(__dirname,'../dist/feed.js')) ? 'dist' : '.')
const load = file => require(path.join(root, file))
const { readCSV, makeData, stamp } = load('feed.js')
const { towns } = load('towns.json')
const notes = load('notes.json')
const records = process.argv[2] ? makeData(fs.readFileSync(process.argv[2],'utf8'), towns, load('fixes.json')) : load('centers.json')
const ids = new Set()
assert.equal(stamp('31/02/2026'),0)
assert(stamp('15/12/2026') > 0)
assert.throws(() => readCSV('malformed'))
assert.throws(() => makeData('available_places_babies\n4\n', towns, load('fixes.json')))
for (const d of records) {
  assert(d.name && towns[d.city], d.name)
  assert(d.pos.length===2 && d.pos.every(Number.isFinite))
  if (d.id) {assert(!ids.has(d.id), String(d.id)); ids.add(d.id)}
  if (d.available===null) continue
  assert(stamp(d.date))
  assert.equal(d.year.replace(/[^א-ת]/g, ''), 'תשפז')
  assert.equal(d.available.length,3)
  d.available.forEach((v,i)=>assert(Number.isInteger(v) && v>=0 && v<=d.total[i],String(d.id)))
}
for (const s of Object.values(notes.stories).flat()) {
  assert(s.kind && s.txt && s.by)
  assert.equal(new URL(s.url).protocol,'https:')
}
for (const c of ['אשקלון','שדרות','נתיבות']) assert(records.some(d=>d.city===c && d.available))
console.log('OK', records.length, 'records in', new Set(records.map(d=>d.city)).size, 'localities')
