'use strict'

const assert = require('node:assert/strict')
const trends = require('../trends.js')
const records = require('../centers.json')
const archive = require('../history.json')

// Check that the release includes each actual source observation and no private data.
assert.equal(trends.validArchive(archive), true)
assert.deepEqual(trends.extend(archive, records), archive)
assert.equal(Object.keys(archive.days).length > 0, true)
for (const day of Object.values(archive.days)) {
  for (const [id, counts] of Object.entries(day)) {
    assert.match(id, /^\d+$/)
    assert.equal(counts.length, 3)
  }
}

// Synthetic fixtures are only used here. Dates are deliberately irregular.
const start = { v: 1, days: {} }
const summer = {id: 2, year:'תשפ״ז', available:[0,2,0], total:[20,15,0], date:'01/09/2026', notes:'private'}
const extra = {id: null, name: 'demo', available: null}
const h1 = trends.extend(start, [summer, extra])
assert.deepEqual(h1, {v:1, days:{'2026-09-01':{'2':[0,2,null]}}})
assert.deepEqual(start, { v: 1, days: {} })
assert.deepEqual(trends.extend(h1, [summer]), h1)
const corrected = { ...summer, available: [2,3,0] }
const h2 = trends.extend(h1, [corrected])
assert.deepEqual(h2.days['2026-09-01']['2'], [2,3,null])
assert.equal(Object.keys(h2.days).length, 1)
const recent = {...summer, available:[3,1,0], date:'8.9.2026'}
const other = {...summer, id:8, date:'08/09/2026'}
const h3 = trends.extend(h2, [other, recent])
assert.deepEqual(Object.keys(h3.days), ['2026-09-01','2026-09-08'])
assert.deepEqual(trends.summarize(h3, [2,8]).map(r => r.totals), [[2,3,null],[3,3,null]])
assert.deepEqual(trends.summarize(h3, [2,2]).map(r => r.totals), [[2,3,null],[3,1,null]])
assert.equal(trends.summarize(h3, [8]).length, 1)
assert.equal(trends.validArchive({v:1,days:{'2026-09-31':{'2':[0,0,0]}}}), false)
assert.equal(trends.validArchive({v:1,days:{'2026-09-01':{'<danger>':[0,0,0]}}}), false)
assert.throws(() => trends.extend({bad:true}, [summer]), /archive/)
assert.throws(() => trends.extend(h1, [summer, summer]), /Duplicate/)
for (const malformed of [
  {date:'31/09/2026'}, {available:[-1,1,0]}, {available:[0,2,1]}, {year:'תשפ״ו'},
  {available:[2,2]}, {id:null}, {id:-1}, {total:[1,1,null]}
]) assert.throws(() => trends.extend(h1, [{...summer, ...malformed}]), /Invalid/)

let long = start
for(let day=1;day<=100;day++){
  const d = new Date(Date.UTC(2026,8,day))
  long = trends.extend(long, [{...summer, date:d.toISOString().slice(0,10).split('-').reverse().join('/')}])
}
assert.equal(Object.keys(long.days).length, 90)
assert.equal(Object.keys(long.days)[0], '2026-09-11')

assert.equal(trends.hydrate(h1),true)
assert.equal(trends.hydrate({}),false)
assert.equal(trends.card(extra, 0),'')
assert.match(trends.card(summer, 0), /01.09.2026/)
assert.doesNotMatch(trends.card(summer, 0), /tr-bars|private/)
assert.equal(trends.observe([recent, other]), true)
assert.match(trends.card(recent, 0), /tr-bars/)
assert.match(trends.card(recent, 0), /08.09.2026/)
assert.match(trends.overview([recent, other], 0, ['2']), /במועדפים/)
assert.match(trends.overview([recent, other], 0, []), /הרכב הכיתות השתנה/)
assert.doesNotMatch(trends.overview([recent,other], 0, ['2']), /הרכב הכיתות השתנה/)
assert.match(trends.overview([recent, extra], 0, ['demo']), /אין דיווחי/)
trends.clear()
assert.doesNotMatch(trends.card(summer,0), /tr-bars/)
assert.match(trends.card(summer,0), /01.09.2026/)

// Current gains are by age. A decrease in one class must not hide a gain
// in another, and a newly reported class has no baseline to compare with.
const now = Date.parse('2026-09-08T09:00:00Z')
const delta = { n:1, from:'2026-09-01', to:'2026-09-08' }
assert.equal(trends.increase(summer, -1, now), null)
assert.equal(trends.hydrate(h3), true)
assert.deepEqual(trends.increase(recent, -1, now), delta)
assert.deepEqual(trends.increase(recent, 0, now), delta)
assert.deepEqual(trends.increase(recent, 1, now), {...delta,n:0})
assert.equal(trends.increase(recent, 2, now), null)
assert.equal(trends.increase(other, -1, now), null)
assert.equal(trends.increase({...recent,available:null}, -1, now), null)
assert.equal(trends.increase(summer, -1, now), null)
assert.equal(trends.increase({...recent,available:[0,1,0]}, -1, now), null)
assert.equal(trends.increase(recent, -1, Date.parse('2026-09-07T20:00:00Z')), null)
assert.deepEqual(trends.increase(recent, -1, Date.parse('2026-09-14T20:59:59Z')), delta)
assert.equal(trends.increase(recent, -1, Date.parse('2026-09-14T21:00:00Z')), null)
const next = {...recent, available:[5,3,7], total:[20,15,10], date:'09/09/2026'}
assert.equal(trends.observe([next]), true)
const later = Date.parse('2026-09-10T09:00:00Z')
assert.deepEqual(trends.increase(next, -1, later), {n:4,from:'2026-09-08',to:'2026-09-09'})
assert.equal(trends.increase(next, 2, later), null)
const closed = {...next, available:[0,0,0], total:[0,0,0], date:'10/09/2026'}
assert.equal(trends.observe([closed]), true)
assert.equal(trends.increase(closed, -1, later), null)
console.log('OK vacancy history, current gains, same-date corrections, age cohorts, retention and rendering')
