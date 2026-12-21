const assert = require('node:assert/strict')
const {ageForDOB} = require('../age.js')
const evaluate = iso => ageForDOB(iso, '2026-12-21')
for (const [iso, age] of [
  ['', -1], [null, -1], ['invalid', -1], ['2026-02-29', -1], ['2025-06-31', -1],
  ['2023-12-31', -1], ['2024-01-01', 2], ['2024-02-29', 2], ['2024-08-31', 2],
  ['2024-09-01', 1], ['2025-05-31', 1], ['2025-06-01', 0], ['2026-09-01', 0],
  ['2026-12-21', 0], ['2026-12-22', -1], ['2027-01-01', -1]
]){
  const r = evaluate(iso)
  assert.equal(r.age, age, String(iso))
  assert.equal(typeof r.message, 'string')
  assert.match(r.source, /^https:\/\//)
}
assert.match(evaluate('2026-11-30').message, /28\.2\.2027/)
assert.match(evaluate('2026-09-22').message, /לתכנון בלבד/)
assert.doesNotMatch(evaluate('2026-09-21').message, /לתכנון בלבד/)
assert.equal(ageForDOB('2027-05-08','2027-06-20').age,0)
assert.equal(ageForDOB('2027-05-09','2027-06-20').age,-1)
assert.equal(ageForDOB('2027-06-01','2027-06-20').age,-1)
assert.equal(ageForDOB('2024-09-02').age,1)
console.log('OK birth date suggestions for 2026–27')
