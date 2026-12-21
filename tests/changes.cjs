'use strict'

const assert = require('node:assert/strict')
const { vacancyChanges, validateVacancySnapshot } = require('../changes.js')
const { parseRefresh } = require('../scripts/refresh.cjs')
const records = require('../centers.json')
const a = { id: 19, name: 'א', city: 'שדרות', available: [1, 0, 2] }
const b = { id: 7, name: 'ב', city: 'אשקלון', available: [0, 0, 0] }
const c = { id: null, name: 'ג', city: 'נתיבות', available: null }
const d = { ...a, available: [0, 1, 2] }
const diff = vacancyChanges([a, b], [d, c])
assert.deepStrictEqual(diff, [
  { key: '19', kind: 'changed', name: 'א', city: 'שדרות', before: [1, 0, 2], after: [0, 1, 2] },
  { key: 'ג', kind: 'new', name: 'ג', city: 'נתיבות', before: null, after: null },
  { key: '7', kind: 'removed', name: 'ב', city: 'אשקלון', before: [0, 0, 0], after: null }
])
assert.deepStrictEqual(vacancyChanges([a, b, c], [c, { ...b, date: '05/02/2027' }, a]), [])
assert.equal(vacancyChanges([a], [{ ...a, available: null }])[0].kind, 'changed')
assert.equal(vacancyChanges([{ ...a, available: null }], [a])[0].kind, 'changed')
diff[0].before[0] = 900
diff[0].after[0] = 900
assert.equal(a.available[0], 1)
assert.equal(d.available[0], 0)
assert.equal(validateVacancySnapshot(records, records), records)
assert.throws(() => validateVacancySnapshot(records, records.slice(0, -20)), /Partial/)
assert.throws(() => validateVacancySnapshot(records, [...records, records[0]]), /duplicate/)
const replaceOne = patch => records.map((d, i) => i ? d : { ...d, ...patch })
for (const patch of [
  {date:'31/02/2027'}, {year:'תשפ״ח'}, {available:[1,-1,0]}, {available:[1,1]},
  {available:[1,2,3], total:[0,2,3]}, {total:[null,1,5]}
]) assert.throws(() => validateVacancySnapshot(records, replaceOne(patch)))
assert.throws(() => validateVacancySnapshot(records, replaceOne({ date:'03/05/2025' })), /old/)
assert.throws(() => parseRefresh('broken CSV'))
assert.throws(() => parseRefresh('school_year,facility_type,available_places_babies\nתשפ״ח,מעון,10\n'), /Partial/)
console.log('OK: vacancy changes, date checks, incomplete files and invalid counts')
