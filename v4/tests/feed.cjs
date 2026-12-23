'use strict'
// Run offline with node v4/tests/feed.cjs. Optionally supply the local source
// CSV as an argument to check every symbol and all vacancy counts end to end.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const rows = require('../snapshot.json')
const geo = require('../towns.json')
const fixes = require('../../fixes.json')
const {makeData, readCSV, stamp, validPoint} = require('../feed.js')
const {validateVacancySnapshot: validate, vacancyChanges, checkDue} = require('../changes.js')

assert.equal(validate([], rows),rows)
assert.equal(validate(rows, rows),rows)
assert.equal(rows.length,new Set(rows.map(d => d.id)).size)
assert.ok(rows.every(d => d.level === 'unknown' ? d.pos === null : validPoint(d.pos)))
assert.ok(!rows.some(d => /מקלט/.test(d.addr) || 'manager_name' in d))
assert.ok(rows.some(d => d.available.every(n => !n)))
assert.ok(rows.some(d => d.available.some(Boolean)))
assert.equal(stamp('31/02/2026'),0)
assert.equal(stamp('15.12.2026'),Date.UTC(2026,11,15))
assert.equal(checkDue(Date.parse('2026-12-22T21:59:00Z'),false,Date.parse('2026-12-22T22:01:00Z')),true)
assert.equal(checkDue(Date.parse('2026-07-22T21:59:00Z'),false,Date.parse('2026-07-22T22:01:00Z')),false)
assert.equal(checkDue(Date.parse('2026-07-22T21:59:00Z'),true,Date.parse('2026-07-23T01:59:00Z')),true)
assert.deepEqual(vacancyChanges(rows,rows),[])
const edit = patch => [{...rows[0], ...patch}, ...rows.slice(1)]
for (const patch of [{id:rows[1].id}, {id:0}, {available:null}, {available:[0,0,-1]},
  {total:[0,1]}, {total:[0,0,0],available:[0,0,1]}, {year:'תשפ״ו'}, {pos:[0,0]},
  {level:'exact',pos:null}, {level:'unknown',pos:[31,34.5]}, {date:'32/12/2026'}, {date:'01/01/2099'}]) {
  assert.throws(() => validate(rows, edit(patch)))
}
assert.throws(() => validate(rows,rows.slice(0,100)))
assert.throws(() => validate(rows,rows.slice(100)))
assert.throws(() => validate(rows,edit({date:'01/01/2026'})),/old/)
const changes = vacancyChanges(rows.slice(0,2),[{...rows[0],available:[100,200,300]},rows[2]])
assert.deepEqual(changes.map(c => c.kind),['changed','new','removed'])

// Generate a privacy-safe artificial CSV and exercise CSV, map and alias logic
// even when the original source is unavailable. Include escaped quotes and BOM.
const base = {
  symbol_mol:'900000', name:'בדיקה "א", ב', school_year:'תשפ״ז', facility_type:'מעון',
  manager_name:'PRIVATE_FIELD', owner_legal:'בדיקה', symbol_moe:'', phone_main:'123',
  address_city:'תל אביב', address:'שביל לדוגמה 10, תל אביב-יפו, ישראל', no_address:'False',
  lat_WGS84:'32.08', long_WGS84:'34.78', last_updated:'15/12/2026',
  total_places_babies:10,total_places_toddlers:10,total_places_adults:10,
  available_places_babies:1,available_places_toddlers:0,available_places_adults:2,
  daycare_type:'',admission_committee:'False',license_status:''
}
const keys = Object.keys(base)
const encode = record => keys.map(k => '"' + String(record[k]).replace(/"/g,'""') + '"').join(',')
const header = '\uFEFF' + keys.join(',') + '\r\n'
const fixture = header + [
  base,
  {...base,symbol_mol:900001,address:'מקלט 42 | תל אביב'},
  {...base,symbol_mol:900002,address_city:'יישוב חדש',no_address:'True'},
  {...base,symbol_mol:900003,lat_WGS84:31},
  {...base,symbol_mol:900004,facility_type:'משפחתון'},
  {...base,symbol_mol:900005,school_year:'תשפ״ו'},
  ...rows.map((d,i) => ({...base,symbol_mol:i+1,address_city:d.city,no_address:'True'}))
].map(encode).join('\r\n')
const simulated = makeData(fixture,geo,{extra:[{id:999999}]})
assert.equal(simulated.length, rows.length + 4)
assert.equal(simulated[0].city,'תל אביב-יפו')
assert.equal(simulated[0].name,base.name)
assert.equal(simulated[0].phone,'')
assert.equal(simulated[0].level,'exact')
assert.equal(simulated[1].level,'town')
assert.deepEqual(simulated[1].pos,geo.towns['תל אביב-יפו'])
assert.ok(!simulated[1].addr.includes('מקלט'))
assert.equal(simulated[2].level,'unknown')
assert.equal(simulated[2].pos,null)
assert.equal(simulated[3].level,'town')
assert.ok(!JSON.stringify(simulated).includes('PRIVATE_FIELD'))
for (const patch of [{available_places_babies:11},{available_places_babies:'1.5'},
  {available_places_babies:''},{total_places_toddlers:-1},{symbol_mol:'0'},
  {last_updated:'31/11/2026'},{last_updated:'01/01/2099'}]) {
  assert.throws(() => makeData(header + encode({...base,...patch}),geo),/Invalid|exceed/)
}
assert.throws(() => makeData(header+encode(base)+'\n'+encode(base),geo),/duplicate/)
assert.throws(() => makeData(header+encode(base),geo),/Partial/)
assert.throws(() => readCSV(header+'""x,'),/Unknown/)
assert.throws(() => readCSV(header+'"incomplete'),/Incomplete/)

// Verify browser globals separately from CommonJS exports.
const browser = vm.createContext({fixture,geo})
for (const script of ['feed.js','changes.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',script),'utf8'),browser)
}
assert.equal(vm.runInContext('validateVacancySnapshot([],makeData(fixture,geo)).length',browser),simulated.length)

if (process.argv[2]) {
  const text = fs.readFileSync(process.argv[2],'utf8')
  const source = readCSV(text).filter(r => r.facility_type === 'מעון' && r.school_year.replace(/[^א-ת]/g,'') === 'תשפז')
  assert.deepEqual(makeData(text,geo,fixes),rows)
  assert.deepEqual(rows.map(d => d.id), source.map(r => +r.symbol_mol))
  for (const [i,row] of source.entries()) {
    for (const kind of ['available','total']) {
      assert.deepEqual(rows[i][kind], ['babies','toddlers','adults'].map(a => +row[kind+'_places_'+a]))
    }
    if (row.address.includes('מקלט')) assert.ok(['unknown','town'].includes(rows[i].level))
  }
}
console.log('National daycare feed passed all checks ('+rows.length+' records).')
