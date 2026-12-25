'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {check,prepend} = require('../scripts/changelog.cjs')

const read = name => fs.readFileSync(path.resolve(__dirname, '../..', name),'utf8')
const log = read('CHANGELOG.md')
const app = read('v4/home.html.in')
const current = check(app)
assert.equal(check(app), current)
assert.equal(read('CHANGELOG.md'),log)
assert(read('README.md').includes('](CHANGELOG.md)'))
assert(read('v4/README.md').includes('](../CHANGELOG.md)'))

// Test a release across a numeric boundary and midnight in Israel.
const fixture = '# אתר\n\n## גרסה 4.9.9 · קודם\n\n21.12.2026\n\n- גרסה קודמת\n'
const html = '<meta name="maon-build" content="4.10.0">'
const when = new Date('2026-12-21T22:07:27Z')
assert.throws(() => check(html,fixture), /Missing CHANGELOG/)
const updated = prepend(html,fixture,'חיפוש',['מפה','רשימה'],when)
assert(updated.includes('## גרסה 4.10.0 · חיפוש\n\n22.12.2026\n\n- מפה\n- רשימה\n\n'))
assert(updated.endsWith(fixture.slice(fixture.indexOf('## '))))
assert.equal(check(html,updated),'4.10.0')
assert.throws(() => prepend(html,updated,'שוב',['שוב']),/newer/)
assert.throws(() => prepend(html,fixture,'חיפוש',[]),/single-line/)
assert.throws(() => check(html,updated+updated),/Duplicate/)
assert.throws(() => check(html,updated.replace('22.12.2026','')),/date/)
assert.throws(() => check(html,updated.replace('- מפה\n- רשימה','')),/Describe/)
console.log('Release notes checked for '+current+', including a simulated upgrade and stale, duplicate or missing entries.')
