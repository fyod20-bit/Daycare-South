'use strict'

// Only the explicit "add" command writes. The Pages build and the daily
// vacancy job use the same read-only check, with no Git history or network.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const logPath = path.resolve(__dirname, '../../CHANGELOG.md')
const israel = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric'
})

function versionOf(html) {
  const version = html.match(/<meta name="maon-build" content="(\d+\.\d+\.\d+)">/)?.[1]
  assert(version, 'Missing maon-build version in v4/home.html.in')
  return version
}

function check(html, log = fs.readFileSync(logPath, 'utf8')) {
  const version = versionOf(html)
  const sections = log.split(/^## /m).slice(1)
  const latest = sections[0] || ''
  const versions = sections.map(s => s.match(/^גרסה (\d+(?:\.\d+){0,2}) · \S/)?.[1]).filter(Boolean)
  assert(latest.startsWith('גרסה '+version+' · ') && versions[0] === version,
    'Missing CHANGELOG.md entry for '+version+'. Run node v4/scripts/changelog.cjs add "title" "change"')
  assert.equal(new Set(versions).size, versions.length, 'Duplicate version in CHANGELOG.md')
  assert(/^\d{2}\.\d{2}\.\d{4}(?:\s|$)/m.test(latest), 'Missing release date in CHANGELOG.md')
  assert(/^- \S/m.test(latest), 'Describe at least one change in CHANGELOG.md')
  return version
}

function prepend(html, log, title, changes, now = new Date()) {
  const version = versionOf(html)
  const pos = log.search(/^## גרסה /m)
  const previous = log.match(/^## גרסה ([\d.]+) · /m)?.[1]
  assert(previous && version.localeCompare(previous,'en',{numeric:true}) > 0,
    'The new release must be newer than '+previous)
  assert(changes.length && [title,...changes].every(s => s && s.trim() && !/[\r\n]/.test(s)),
    'Supply a title and at least one single-line change')
  const heading = '## גרסה '+version+' · '+title.trim()
  const date = israel.format(now).replaceAll('/','.')
  const entry = [heading, date, changes.map(s => '- '+s.trim()).join('\n')].join('\n\n')
  const updated = log.slice(0,pos) + entry + '\n\n' + log.slice(pos)
  check(html,updated)
  return updated
}

if (require.main === module) {
  const [action='check',title,...changes] = process.argv.slice(2)
  const html = fs.readFileSync(path.resolve(__dirname, '../home.html.in'), 'utf8')
  if (action === 'add') {
    const updated = prepend(html, fs.readFileSync(logPath, 'utf8'), title, changes)
    fs.writeFileSync(logPath, updated)
  } else assert.equal(action, 'check', 'Expected check or add')
  console.log('CHANGELOG.md matches version '+check(html))
}

module.exports = {check, prepend}
