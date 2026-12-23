'use strict'

// Usage from the repository root: node v4/scripts/build.cjs <local.csv> [--check]
// The input includes personal fields. Keep it outside the published repository.
const fs = require('node:fs')
const path = require('node:path')
const { makeData } = require('../feed.js')
const { validateVacancySnapshot } = require('../changes.js')

const args = process.argv.slice(2), check = args.includes('--check')
const [source] = args.filter(a => a !== '--check')
if (!source || args.length !== (check ? 2 : 1)) throw Error('Supply a local CSV path and optionally --check')
const output = path.resolve(__dirname, '..', 'snapshot.json')
const before = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output, 'utf8')) : []
const rows = makeData(fs.readFileSync(source, 'utf8'), require('../towns.json'), require('../../fixes.json'))
validateVacancySnapshot(before, rows)
const json = JSON.stringify(rows) + '\n'
if (check) {
  if (!before.length || JSON.stringify(before) !== JSON.stringify(rows)) throw Error('Snapshot differs from input')
} else {
  const tmp = output + '.' + process.pid + '.tmp'
  try {
    fs.writeFileSync(tmp, json, {flag:'wx'})
    fs.renameSync(tmp, output)
  } finally {
    fs.rmSync(tmp, {force:true})
  }
}
console.log({
  records:rows.length,
  cities:new Set(rows.map(d => d.city)).size,
  withVacancies:rows.filter(d => d.available.some(Boolean)).length,
  places:rows.flatMap(d => d.available).reduce((a,b) => a+b,0),
  positions:Object.fromEntries(['exact','near','town','unknown'].map(level => [level, rows.filter(d => d.level === level).length])),
  sourceDates:[...new Set(rows.map(d => d.date))]
})
