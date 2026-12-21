'use strict'

// Exercise the inline script without a live token, backend, GitHub runner or user data.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const source = fs.readFileSync(path.join(__dirname, '../.github/workflows/refresh.yml'), 'utf8')
const program = source.split("node <<'JS'\n").at(-1).split('\n          JS')[0]
assert.match(source, /steps.snapshot.outputs.changed == 'true' && steps.snapshot.outputs.count > 0/)
assert.match(source, /if: github.ref == 'refs\/heads\/main' && needs.refresh.result == 'success'/)
const testDay = '2026-12-15'
const rows = Object.fromEntries(Array.from({length:80}, (_, i) => [String(i + 1), [0,3,i ? 1 : null]]))
const fixture = JSON.stringify({v:1,days:{'2026-12-14':{'1':[0,2,null]},[testDay]:rows}})
const sampleToken = 'sample.job.identity'
const env = {
  ACTIONS_ID_TOKEN_REQUEST_URL: 'https://example.invalid/oidc?fixture=1',
  ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'mock-request'
}

async function run(sequence, {elapsed = 0, data = fixture} = {}) {
  let gets = 0, masked = false, now = 0
  const calls = [], messages = [], failures = []
  const mock = {
    Date: {now: () => now},
    process: {env, stdout: {write(line) { masked = line === '::add-mask::' + sampleToken + '\n' }}},
    require: () => ({readFileSync: () => data}),
    URL, AbortSignal, setTimeout(fn, ms) { now += ms; fn() },
    console: {log: text => messages.push(text), error: text => failures.push(text)},
    async fetch(url, options) {
      if (options.method === 'GET') {
        gets++
        if (url.searchParams.get('audience') !== 'maon-karov-dispatch' ||
            options.headers.Authorization !== 'Bearer mock-request') return {ok:false,status:401}
        return {ok:true, json:async() => ({value:sampleToken})}
      }
      calls.push({ url, options, masked })
      now += elapsed
      const item = sequence(calls.length)
      if (typeof item === 'number') return {ok:false,status:item}
      return {ok:true, json:async() => item}
    }
  }
  await vm.runInNewContext(program,mock)
  assert.equal(gets, data === fixture ? 1 : 0)
  assert(![...messages,...failures].join(' ').includes(sampleToken))
  for (const call of calls) {
    assert.equal(call.masked,true)
    assert.equal(call.options.method,'POST')
    assert.equal(call.options.redirect,'error')
    assert.equal(call.options.headers['X-Maon-Job'],sampleToken)
    assert.equal(call.url,'https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v3/dispatch')
    const payload=JSON.parse(call.options.body)
    assert.deepEqual(payload,{day:testDay,centers:{...rows,'1':[0,3,0]}})
  }
  const failed = mock.process.exitCode === 1
  assert.equal(failures.length,failed ? 1 : 0)
  assert.equal(messages.length,failed ? 0 : 1)
  return [calls.length,failed]
}

async function test() {
  const done = {ok:true, more:false}
  const next = {ok:true, more:true}
  assert.deepEqual(await run(() => done),[1,false])
  assert.deepEqual(await run(n => n === 3 ? done : next),[3,false])
  assert.deepEqual(await run(n => n === 100 ? done : next),[100,false])
  assert.deepEqual(await run(() => next),[100,true])
  assert.deepEqual(await run(n => [503,next,429,done][n-1]),[4,false])
  assert.deepEqual(await run(() => 503),[3,true])
  assert.deepEqual(await run(() => 401),[1,true])
  assert.deepEqual(await run(() => ({ok:true})),[1,true])
  assert.deepEqual(await run(() => ({ok:false,more:false})),[1,true])
  assert.deepEqual(await run(() => next,{elapsed:35000}),[6,true])
  assert.deepEqual(await run(() => done,{data:'{"v":1,"days":{"2026-12-15":{"1":[0,2,1]}}}'}),[0,true])
  console.log('OK mocked dispatch, unchanged refresh, batch exhaustion, retries, deadline and invalid responses')
}
test().catch(e => { console.error(e); process.exitCode = 1 })
