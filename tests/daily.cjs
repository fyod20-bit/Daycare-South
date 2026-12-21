'use strict'
const assert=require('node:assert/strict')
const {checkDue,needsDailyCheck}=require('../changes.js')
const time=Date.parse
const winter=time('2026-12-21T21:59:58Z')
const summer=time('2027-07-03T20:59:58Z')
for(const t of [winter,summer]){
 assert.equal(needsDailyCheck(0,t),true)
 assert.equal(needsDailyCheck(t,t+1000),false)
 assert.equal(checkDue(t,false,t+2000),true)
 assert.equal(checkDue(t,true,t+2000),true)
 assert.equal(checkDue(t,false,t+24*60*60*1000),true)
}
const morning=time('2027-01-13T08:30:00Z')
assert.equal(checkDue(morning,false,morning+8*3600000),false)
assert.equal(checkDue(morning,true,morning+4*3600000-1),false)
assert.equal(checkDue(morning,true,morning+4*3600000),true)
assert.equal(needsDailyCheck(time('2027-03-25T23:55:00Z'),time('2027-03-26T01:05:00Z')),false)
assert.equal(needsDailyCheck(time('2027-10-30T22:05:00Z'),time('2027-10-30T23:05:00Z')),false)
console.log('OK daily checks at Jerusalem midnight, seasonal time changes and optional extra checks')
