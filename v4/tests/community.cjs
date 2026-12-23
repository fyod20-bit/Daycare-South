'use strict'
// Exercise the public panel and editor with a fake DOM and transport. Never
// read from the network or create reports on the real service.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {runInNewContext}=require('node:vm')
const source=readFileSync(require.resolve('../community.js'),'utf8')
const id='18648',d=Object.freeze({id:18648,moe:'0123',name:'מעון <בדיקה>',available:[0,0,1]})
const endpoint='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/community'
const date='2027-01-01',observed='2026-12-31',approvedAt=Date.parse(date)
const make=(fields,day=observed)=>({center:id,id:'report',fields,observed:day,approvedAt})
const sample={ok:true,reports:[
 make({age:1,availability:'open',price:2600,shelter:'nearby'},'2026-12-22'),
 make({age:1,availability:'full',ratings:{care:5}}),
 make({status:'incorrect',correction:'<svg onload=alert(1)>'}),
 {...make({price:29992}),center:'other'},
 {...make({price:29993}),approvedAt:null}
],ratings:{care:{avg:4.5,count:38,observed}},total:48}
const calls=[],errors=[],nodes={}
const el=k=>nodes[k]??={isConnected:true,validity:{},setAttribute(){},removeAttribute(){},focus(){},after(){},before(){},scrollIntoView(){},closest:el,querySelector:el,querySelectorAll:()=>[]}
const form=el('#communityForm'),box=el('#communityResults'),error=el('#communityError')
const fields=['observed','age','correction','opens','closes','price','status','availability','friday','shelter']
form.elements=fields.map(el)
for(const name of fields)form.elements[name]=el(name)
form.elements.push(el('[type=submit]'))
box.parentElement={dataset:{center:id}}
let server=sample,status=200,values={},serial=0
const app={
 $:el,modal:{open:true},mb:el('body'),ages:['תינוקות','פעוטות','בוגרים'],age:-1,key:d=>String(d.id),
 publicSnapshot:[d],item:k=>k===id?d:null,localFile:false,addr:()=>'',tab:'details',options:()=>'',day:s=>s,
 h:t=>String(t).replaceAll('<','&lt;').replaceAll('>','&gt;'),link:()=>'',button:a=>a,icon:()=>'',
 navigator:{onLine:true},crypto:{randomUUID:()=>String(++serial)},setTimeout,clearTimeout,AbortController,
 Date:class extends Date{constructor(...args){super(...(args.length?args:['2026-12-31T22:20:00Z']))}},
 dialog:(name,title,html)=>{app.currentModal=name;app.html=html},
 MaonMetrics:{error:value=>errors.push(value)},
 FormData:class{get(k){return values[k]??null}},
 fetch:async(url,options)=>{
  calls.push({url,options})
  return {ok:status===200,status,json:async()=>server}
 }
}
app.window=app
runInNewContext(source,app)
const c=app.Community
async function submit(v){
 values={observed:date,...v}
 await form.onsubmit({preventDefault(){}})
}
async function main(){
 assert.match(c.panel(d),/community-write/)
 for(const excluded of [{...d,id:123},{...d,supplemental:true},{...d,moe:'private'}])assert.equal(c.panel(excluded),'')
 app.localFile=true
 assert.equal(c.panel(d),'')
 await c.mount(d)
 c.compose(id)
 assert.equal(app.currentModal,undefined)
 assert.equal(calls.length,0)
 app.localFile=false
 await c.mount(d)
 assert.equal(calls[0].url,endpoint+'?center='+id)
 const html=box.innerHTML
 assert.match(html,/4.5 \/ 5/)
 assert.match(html,/38 דירוגים/)
 assert.match(html,/אין מקום/)
 assert.match(html,/2026-12-22/)
 assert.match(html,/בקרבת המעון/)
 assert(html.indexOf('אין מקום')<html.indexOf('יש מקום'))
 assert.doesNotMatch(html,/2999[23]|29,99[23]|<svg|onload/)
 assert.deepEqual(d.available,[0,0,1])
 server={ok:true,reports:Array.from({length:35},()=>make({status:'closed'})),total:90}
 await c.mount(d)
 assert.match(box.innerHTML,/30 דיווחים אחרונים מתוך 90/)
 assert.equal(box.innerHTML.match(/אושר ב־/g).length,30)
 server={ok:true,reports:[],total:0}
 await c.mount(d)
 assert.match(box.innerHTML,/עדיין אין דיווחים/)
 status=429
 await c.mount(d)
 assert.match(box.innerHTML,/community-retry/)
 status=200
 c.compose(id)
 assert.equal(app.currentModal,'community')
 assert.match(app.html,/2027-01-01/)
 assert.match(app.html,/2026-12-02/)
 assert.match(app.html,/&lt;בדיקה&gt;/)
 assert.doesNotMatch(app.html,/name="(?:phone|email|child|photo|notes|address|name)"/)
 calls.length=0
 const incorrect={status:'incorrect'}
 const invalid=[{}, {age:'0'},{availability:'full'},{availability:'open',age:'5'},
  {availability:'open',age:'1',status:'closed'},{price:'3.50'},{price:'30001'},{opens:'07:30',closes:'07:29'},
  {opens:'09:60'},{friday:'maybe'},{shelter:'yes',observed:'2027-01-02'},{shelter:'no',observed:'2026-12-01'},
  {shelter:'no',observed:'2026-12-32'},{staff:'9'},incorrect,
  ...['test@example.org','050-000 0000','https://example.org','123456789','x'.repeat(201)].map(correction=>({...incorrect,correction}))]
 for(const v of invalid){
  error.hidden=true
  await submit(v)
  assert.equal(error.hidden,false,JSON.stringify(v))
  assert.equal(calls.length,0)
 }
 const valid={availability:'open',age:'0',shelter:'nearby',friday:'alternate',opens:'07:00',closes:'16:00',
  price:'2500',staff:'4',communication:'3',care:'2',cleanliness:'5',observed:'2026-12-02',phone:'private',correction:'unused'}
 app.navigator.onLine=false
 await submit(valid)
 assert.match(error.textContent,/חיבור/)
 assert.equal(calls.length,0)
 app.navigator.onLine=true
 status=503
 await submit(valid)
 assert.match(error.textContent,/שוב/)
 assert.deepEqual(errors,['community'])
 assert.equal(app.currentModal,'community')
 status=200
 server={ok:true,pending:true,id:'report'}
 await submit(valid)
 assert.equal(calls.length,2)
 assert.equal(calls[0].options.body,calls[1].options.body)
 for(const {url,options} of calls){
  assert.equal(url,endpoint)
  assert.equal(options.method,'POST')
  assert.equal(options.referrerPolicy,'no-referrer')
  assert.equal(options.cache,'no-store')
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  assert.deepEqual(JSON.parse(options.body),{center:id,observed:valid.observed,nonce:'1',
   fields:{availability:'open',age:0,opens:'07:00',closes:'16:00',price:2500,shelter:'nearby',friday:'alternate',
    ratings:{staff:4,cleanliness:5,communication:3,care:2}}})
 }
 assert.equal(app.currentModal,'community-sent')
 assert.match(app.html,/ממתין לאישור/)
 // Standalone center page has no map globals or saved profile. Reuse the
 // same mocked endpoint, form and results node to verify both entry points.
 const adapter=readFileSync(require.resolve('../directory/center-community.js'),'utf8')
 const host=el('#centerCommunity'),modal=el('dialog')
 Object.assign(host,{
  dataset:{center:id,name:d.name,address:'<כתובת>'},classList:{add(){}},
  addEventListener(type,fn){this[type]=fn}
 })
 box.parentElement=host
 Object.assign(modal,{
  showModal(){this.open=true},close(){this.open=false;this.onclose()},
  replaceChildren(){this.innerHTML=''}
 })
 const page={
  document:{querySelector:el,createElement:()=>modal,body:{append(){}}},
  location:{pathname:'/daycares/other/'},navigator:app.navigator,Date:app.Date,crypto:app.crypto,
  setTimeout,clearTimeout,AbortController,fetch:app.fetch,FormData:app.FormData
 }
 page.window=page
 calls.length=0
 server=sample
 runInNewContext(source,page)
 runInNewContext(adapter,page)
 assert.equal(calls.length,0)
 page.location.pathname='/daycares/'+id+'/'
 runInNewContext(adapter,page)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(calls.length,1)
 assert.equal(calls[0].url,endpoint+'?center='+id)
 assert.equal(calls[0].options.referrerPolicy,'no-referrer')
 assert.match(host.innerHTML,/<h2 id="communityHeading">/)
 assert.match(box.innerHTML,/4.5 \/ 5/)
 assert.doesNotMatch(box.innerHTML,/2999[23]|29,99[23]|<svg|onload/)
 const click=a=>host.click({target:{closest:()=>({dataset:{a}})}})
 click('community-write')
 assert(modal.open)
 assert.match(modal.innerHTML,/&lt;בדיקה&gt;/)
 assert.match(modal.innerHTML,/&lt;כתובת&gt;/)
 assert.match(modal.innerHTML,/href="\/info#privacy"/)
 server={ok:true,pending:true}
 for(const field of form.elements)field.disabled=false
 await submit({age:'1',availability:'full'})
 assert.equal(calls.length,2)
 assert.equal(calls[1].options.method,'POST')
 assert.deepEqual(JSON.parse(calls[1].options.body),{center:id,observed:date,nonce:'2',fields:{availability:'full',age:1}})
 assert.match(modal.innerHTML,/ממתין לאישור/)
 el('.communitySent [data-community-back]').onclick()
 assert(!modal.open)
 assert.equal(modal.innerHTML,'')
 console.log('Map and standalone reports: eligibility, moderation, escaped rendering, Israel dates, submission, validation and retry tests passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
