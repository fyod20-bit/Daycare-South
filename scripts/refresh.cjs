'use strict'

// From the repository root run "node scripts/refresh.cjs --check" for a dry run.
// No user preferences, locations, notes, or visit history enter the public feed.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { csvUrl, makeData, stamp } = require('../feed.js')
const { vacancyChanges, validateVacancySnapshot } = require('../changes.js')
const { towns } = require('../towns.json')
const config = require('../fixes.json')
const current = require('../centers.json')
const archive = require('../history.json')
const { extend } = require('../trends.js')

function parseRefresh(csv, previous = current) {
  if (csv.includes('\uFFFD')) throw Error('Corrupted CSV')
  const next = validateVacancySnapshot(previous, makeData(csv, towns, config))
  if (next.some(d => d.date && stamp(d.date) > Date.now() + 86400000)) throw Error('Future feed')
  return { next, changes: vacancyChanges(previous, next) }
}

function run() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length && args[0] !== '--check')) throw Error('Use --check or no arguments')
  const csv = execFileSync('curl', [
    '--fail', '--silent', '--show-error', '--location', '--max-redirs', '5', '--proto', '=https',
    '--proto-redir', '=https', '--max-time', '45', '--retry', '2', '--max-filesize', '12000000',
    '-H', 'Cache-Control: no-cache', csvUrl
  ], { encoding: 'utf8', maxBuffer: 12000000 })
  const { next, changes } = parseRefresh(csv)
  const json = JSON.stringify(next)
  const updated = extend(extend(archive, current), next)
  const history = JSON.stringify(updated)
  const changed = json !== JSON.stringify(current) || history !== JSON.stringify(archive)
  console.log(next.length, 'records.', changes.length, 'vacancy or listing changes.')
  if (args[0] === '--check') return
  if (changed) {
    // Keep the same Git commit for the published baseline and its history.
    const files = [
      [require.resolve('../centers.json'), json],
      [require.resolve('../history.json'), history + '\n']
    ]
    const staged = []
    try {
      for (const [dest, content] of files) {
        const temp = dest + '.' + process.pid + '.tmp'
        fs.writeFileSync(temp, content, { flag: 'wx' })
        staged.push([temp, dest])
      }
      for (const [temp, dest] of staged) fs.renameSync(temp, dest)
    } finally {
      for (const [temp] of staged) fs.rmSync(temp, { force: true })
    }
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'changed=' + changed + '\ncount=' + changes.length + '\n')
  }
}
if (require.main === module) run()
module.exports = { parseRefresh }
