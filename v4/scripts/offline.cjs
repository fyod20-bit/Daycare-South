'use strict'

// Only files assembled for the interactive search may enter the offline cache.
// The manifest is embedded in the existing push worker, so a new report also
// changes the worker. Neither filenames from requests nor local data are used.
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const marker = '/* MAON_OFFLINE */null'
const sha = value => createHash('sha256').update(value).digest('hex')

function setOffline(entries) {
  const script = entries.get('alerts-sw.js').toString()
  const html = entries.get('index.html').toString()
  const ui = html.match(/<meta name="maon-build" content="([\d.]+)">/)?.[1]
  assert(ui && script.includes(marker), 'Missing national offline build markers')
  const files = {'': sha(html)}
  for (const [name, bytes] of entries) {
    if (name.startsWith('manage.') || name === 'review.js' || name === 'alerts-sw.js' || name.startsWith('directory.') || /^center[.-]/.test(name) || name.startsWith('info.')) continue
    if (/^(?:shared\/)?[a-z0-9_-]+\.(?:css|js|woff2|ttf|webp|png|svg|webmanifest)$/i.test(name) ||
        /^(?:addresses|branches|overview|registry|regions|listings|guides-data|sources|snapshot|supplement|timeline|towns|shared\/(?:facts|fixes|notes))\.json$/.test(name) ||
        /^addr-0[0-3]\.bin$/.test(name)) files[name] = sha(bytes)
  }
  for (const [,name] of html.matchAll(/<(?:script|img|link) [^>]*?(?:src|href)="([^"?#]+)(?:[?#][^"]*)?"/g)) {
    if (!/^(?:https?:|\/)/.test(name)) assert(files[name], 'Missing offline app file '+name)
  }
  for (const name of ['app.js','offline.js','overview.json','snapshot.json','timeline.json','addr-03.bin']) {
    assert(files[name], 'Incomplete national offline bundle: '+name)
  }
  const revision = sha(script+JSON.stringify(files))
  entries.set('alerts-sw.js', script.replace(marker, JSON.stringify({ui,revision,files})))
}

module.exports={setOffline}
