'use strict'

// Network-free check. The driver receives only synthetic credentials, URLs,
// clocks and request handlers. It never reads the runner's identity.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {dispatch, payload} = require('../scripts/dispatch.cjs')
const {merge} = require('../scripts/refresh.cjs')
const rows = require('../snapshot.json')
const timeline = require('../timeline.json')

const workflow = fs.readFileSync(path.join(__dirname, '../../.github/workflows/national-availability.yml'), 'utf8')
const job = workflow.split('\n  dispatch:\n')[1]
assert.match(job, /needs: refresh/)
assert.match(job, /needs\.refresh\.result == 'success'/)
assert.match(job, /contents: read\s+id-token: write/)
assert.match(job, /needs\.refresh\.outputs\.revision/)
assert.match(job, /persist-credentials: false/)

const production = payload(rows, timeline)
assert.equal(Object.keys(production.centers).length, rows.length)
assert.deepEqual(Object.keys(production), ['checkedAt','centers'])
assert.equal(production.checkedAt, timeline.checkedAt)
for (const r of rows) {
  const expected = r.available.map((n,i) => r.total[i] ? n : null)
  assert.deepEqual(production.centers[r.id], [r.moe, ...expected])
}
const sample = {...rows[0], total:[5,0,7], available:[0,0,4], private:'OMIT_ME'}
const fixture = [sample, ...rows.slice(1)]
const report = merge(null, fixture, timeline.checkedAt)
assert.deepEqual(payload(fixture, report).centers[sample.id], [sample.moe,0,null,4])
assert(!JSON.stringify(payload(fixture, report)).includes('OMIT_ME'))
assert.throws(() => payload([sample], report))
assert.throws(() => payload([{...sample,available:[1,0,4]}, ...fixture.slice(1)], report), /out of sync/)

const data = {checkedAt:report.checkedAt,centers:{'18001':['51021',null,0,4]}}
const env = {
  ACTIONS_ID_TOKEN_REQUEST_URL: 'https://example.invalid/identity?fixture=1',
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'mock-credential'
}
const done = {ok:true, more:false}, more = {ok:true, more:true}
async function run(sequence, {elapsed = 0, identity = n => ({value:'mock.jwt.'+n})} = {}) {
  let time = 0, calls = 0, gets = 0, error = ''
  const masks = [], requests = [], output = []
  try {
    await dispatch(data, {
      env, now: () => time, sleep: async ms => { time += ms },
      mask: secret => masks.push(secret), log: text => output.push(text),
      async fetch(url, options) {
        requests.push({url, options, mask:masks.at(-1), gets})
        const get = options.method === 'GET'
        const response = get ? identity(++gets) : sequence(++calls)
        if (!get) time += elapsed
        if (response === 'network') throw Error('mock-credential mock.jwt.'+gets)
        if (typeof response === 'number') return {ok:false,status:response}
        return {ok:true, json: async () => response}
      }
    })
  } catch (err) { error = err.message }
  assert.doesNotMatch([error,...output].join(' '), /mock-credential|mock\.jwt/)
  const submitted = new Set()
  for (const {url,options,mask,gets} of requests) {
    assert.equal(options.redirect,'error')
    assert.ok(options.signal instanceof AbortSignal)
    if (options.method === 'GET') {
      assert.equal(url.origin,'https://example.invalid')
      assert.equal(url.searchParams.get('audience'),'maon-karov-national')
      assert.equal(url.searchParams.get('fixture'),'1')
      assert.equal(options.headers.Authorization,'Bearer mock-credential')
    } else {
      assert.equal(url,'https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/dispatch')
      assert.equal(options.method,'POST')
      assert.deepEqual(JSON.parse(options.body),data)
      assert.equal(mask, 'mock.jwt.'+gets)
      assert(!submitted.has(mask))
      submitted.add(mask)
      assert.deepEqual(options.headers, {'Content-Type':'application/json','X-Maon-Job':mask})
    }
  }
  return {calls, gets, error, output}
}

async function test() {
  const single = await run(() => done)
  assert.equal(single.error,'')
  assert.equal(single.calls,1)
  const retries = await run(n => [503,'network',more,429,done][n-1])
  assert.equal(retries.error,'')
  assert.equal(retries.calls,5)
  assert.equal(retries.gets,5)
  const identityRetry = await run(() => done, {identity:n => n < 3 ? 503 : {value:'mock.jwt.'+n}})
  assert.equal(identityRetry.error,'')
  assert.equal(identityRetry.gets,3)
  const failures = await run(n => [{...more,failed:3},more,{...done,failed:2}][n-1])
  assert.equal(failures.calls,3)
  assert.equal(failures.error,'Delivery failures')
  assert.match(failures.output[0],/Failed deliveries: 5$/)
  assert.equal((await run(() => 403)).calls,1)
  assert.equal((await run(() => done,{identity:() => 401})).calls,0)
  assert.equal((await run(() => 502)).error,'Dispatch retries exhausted')
  assert.equal((await run(() => more,{elapsed:45000})).error,'Dispatch deadline exceeded')
  assert.equal((await run(() => more)).error,'Dispatch batch limit exceeded')
  for (const invalid of [{ok:true}, {...done,failed:-1}, {...done,failed:'3'}, {...done,ok:false}]) {
    assert.equal((await run(() => invalid)).error,'Invalid dispatch result')
  }
  console.log('Verified national counts, job identity, payload privacy, retry limits and batched delivery.')
}

test().catch(err => { console.error(err); process.exitCode = 1 })
