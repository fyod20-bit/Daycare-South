'use strict'

// Runs only after the published snapshot and timeline were verified. Browser
// subscriptions never enter the repository or runner. The service owns them.
const {validateVacancySnapshot} = require('../changes.js')
const {checkPair} = require('./refresh.cjs')
const Timeline = require('../timeline.js')
const endpoint = 'https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/dispatch'

function payload(rows, timeline) {
  validateVacancySnapshot([], rows)
  checkPair(rows, timeline)
  const centers = {}
  for (const row of rows) {
    // A missing class stays null. Zero means a reported class is full.
    centers[row.id] = [row.moe, ...Timeline.fromRow(row).slots]
  }
  return {checkedAt: timeline.checkedAt, centers}
}

async function dispatch(data, {env, fetch, mask, log, now, sleep}) {
  const issuer = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL)
  const credential = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
  if (issuer.protocol !== 'https:' || issuer.username || issuer.password || !credential) throw Error('Missing job identity')
  issuer.searchParams.set('audience', 'maon-karov-national')
  const body = JSON.stringify(data)
  const deadline = now() + 480000

  function timeout(ms) {
    const left = deadline - now()
    if (left <= 0) throw Error('Dispatch deadline exceeded')
    return AbortSignal.timeout(Math.min(left, ms))
  }

  async function request(url, options) {
    let response
    try {
      response = await fetch(url, {...options, redirect:'error'})
      if (response.ok) return await response.json()
    } catch {
      // Neither network errors nor response bodies are safe to print.
      return null
    }
    if ([408, 429].includes(response.status) || response.status >= 500) return null
    throw Error('Service rejected request')
  }

  async function batch() {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await sleep(1000 * 2 ** attempt)
      // Get a fresh identity on every POST. The service deduplicates retry
      // requests within the same run, including a lost response.
      const identity = await request(issuer, {
        method: 'GET', headers: {Authorization:'Bearer ' + credential}, signal: timeout(15000)
      })
      if (!identity) continue
      const token = identity.value
      if (typeof token !== 'string' || !/^[A-Za-z0-9._-]+$/.test(token)) throw Error('Missing identity token')
      mask(token)
      const result = await request(endpoint, {
        method: 'POST', body, signal: timeout(45000),
        headers: {'Content-Type':'application/json', 'X-Maon-Job':token}
      })
      if (!result) continue
      const {ok, more, failed = 0} = result
      if (ok !== true || typeof more !== 'boolean' || !Number.isSafeInteger(failed) || failed < 0) {
        throw Error('Invalid dispatch result')
      }
      return {more, failed}
    }
    throw Error('Dispatch retries exhausted')
  }

  let failures = 0
  for (let count = 1; count <= 500; count++) {
    const {more, failed} = await batch()
    failures += failed
    if (!more) {
      log('National notification check completed. Failed deliveries: ' + failures)
      if (failures) throw Error('Delivery failures')
      return
    }
  }
  throw Error('Dispatch batch limit exceeded')
}

if (require.main === module) {
  async function main() {
    const data = payload(require('../snapshot.json'), require('../timeline.json'))
    await dispatch(data, {
      env: process.env, fetch, now: Date.now, log: console.log,
      mask: value => process.stdout.write('::add-mask::' + value + '\n'),
      sleep: ms => new Promise(resolve => setTimeout(resolve, ms))
    })
  }
  main().catch(() => {
    console.error('National notification check failed. Inspect the service and workflow settings.')
    process.exitCode = 1
  })
}

module.exports = {payload, dispatch}
