// Run with node tests/family.cjs. Two browser contexts and one in-memory CAS service.
const assert=require('node:assert/strict')
const crypto=require('node:crypto').webcrypto
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const source=fs.readFileSync(path.join(__dirname,fs.existsSync(path.join(__dirname,'../dist/family.js'))?'../dist/family.js':'../family.js'),'utf8')
const home='https://example.org/maon/',api='https://example.org/api'
const center={id:12,name:'גן יפה',city:'אשקלון'}
let server=null,offline=false,auth='',conflicts=0
const wire=[]
async function fetch(url,opt){
 if(offline)throw Error()
 const body=opt.body&&JSON.parse(opt.body),key=opt.headers['X-Maon-Key']
 assert.equal(String(url),api+'/room')
 assert.equal(opt.credentials,'omit')
 assert.equal(opt.referrerPolicy,'no-referrer')
 assert.match(key,/^[\w-]{43}$/)
 wire.push(JSON.stringify([String(url),opt]))
 const failure=status=>({ok:false,status})
 if(opt.method==='POST'){
  auth=key;server={version:1,blob:body.blob}
 }else if(!server||auth!==key)return failure(404)
 else if(body&&body.version!==server.version){conflicts++;return failure(409)}
 else if(opt.method==='PUT')server={version:server.version+1,blob:body.blob}
 else if(opt.method==='DELETE')server=null
 const result=opt.method==='GET'?server:{version:server?.version}
 return {ok:true,json:()=>result}
}
function device(data=new Map()){
 const handlers={},events=[],location=new URL(home),history={replaceState(a,b,url){location.href=url}}
 const localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
 const document={addEventListener:(event,fn)=>handlers[event]=fn,querySelector:()=>null,querySelectorAll:()=>[]}
 const window={addEventListener(){},crypto}
 vm.runInNewContext(source,{window,document,history,location,fetch,localStorage,crypto,URL,TextEncoder,TextDecoder,btoa,atob,AbortController,icon:()=>'',navigator:{},queueMicrotask,setInterval(){},setTimeout,clearTimeout})
 const board=window.FamilyBoard
 board.init({api,getCenters:()=>[center],local:()=>({star:true,notes:'do not share'}),notice:t=>events.push(t),home,changed(){},calendar:()=>home})
 const pick=()=>board.panel().match(/data-fam-pick="([^"]+)"/)?.[1]
 const target=(dataset,id)=>({dataset,closest(selector){
  if(selector==='[data-family]')return this
  if(id&&selector==='[data-fam-pick]')return {dataset:{famPick:id}}
 }})
 const click=(family,id,score)=>handlers.click({target:target({family,score},id)})
 const input=(famField,value,id)=>handlers.input({target:{...target({famField},id),value}})
 return {board,click,input,pick,data,events,location}
}
async function test(){
 const a=device(),b=device()
 a.input('name','נועה')
 await a.click('start')
 assert.ok(a.board.connected(),a.events.join())
 const hash=a.board.panel().match(/#family=[\w-]+/)[0]
 assert.notEqual(auth,hash.slice(8))
 a.input('selected','12')
 await a.click('add')
 const id=a.pick()
 assert.ok(id)
 b.location.hash=hash;b.board.receive(hash)
 assert.equal(b.location.hash,'')
 assert.equal(b.board.connected(),false)
 assert.equal(wire.length,2)
 b.input('name','נועה')
 await b.click('start')
 assert.equal(b.board.connected(),false)
 assert.match(b.board.panel(),/הכינוי הזה כבר בשימוש/)
 b.input('name','דוד')
 await b.click('start')
 assert.equal(b.pick(),id)
 await a.click('rate',id,5)
 await b.click('rate',id,4)
 assert.equal(conflicts,2)
 assert.match(b.board.panel(),/בחירה משותפת/)
 b.click('log',id);b.input('text','<script>secret</script>',id)
 await b.click('call',id)
 await a.click('refresh')
 a.click('log',id)
 assert.match(a.board.panel(),/דוד · שיחה/)
 assert.match(a.board.panel(),/&lt;script&gt;secret/)
 assert.doesNotMatch(a.board.panel(),/do not share|<script>/)
 a.click('visit',id);a.input('date','2027-01-01',id);a.input('time','15:30',id)
 await a.click('date',id)
 await b.click('refresh')
 assert.match(b.board.panel(),/01\.01\.2027 15:30/)
 assert.match(b.board.panel(),/הוספה ליומן/)
 a.click('visit',id)
 b.click('visit',id)
 a.input('date','2027-01-02',id)
 b.input('date','2027-01-03',id)
 await a.click('date',id)
 await b.click('date',id)
 assert.match(b.board.panel(),/עודכנו במכשיר אחר/)
 assert.match(b.board.panel(),/02\.01\.2027 15:30/)
 assert.doesNotMatch(b.board.panel(),/03\.01\.2027 15:30/)
 assert.doesNotMatch(wire.join(),/secret|do not share|נועה|דוד|2027-01-01/)
 assert.ok(!wire.join().includes(hash.slice(8)))
 offline=true
 const c=device(a.data)
 await c.click('refresh')
 assert.match(c.board.panel(),/02\.01\.2027 15:30/)
 offline=false
 const old=server
 server={version:old.version+1,blob:old.blob}
 await c.click('refresh')
 assert.match(c.board.panel(),/לא ניתן לפתוח/)
 server=old
 await b.click('remove',id);await b.click('remove-yes',id)
 assert.equal(b.pick(),undefined)
 await b.click('delete');await b.click('delete-yes')
 assert.equal(server,null)
 assert.equal(b.board.connected(),false)
 await a.click('refresh')
 assert.match(a.board.panel(),/הלוח לא נמצא/)
 a.board.clear()
 assert.equal(a.data.size,0)
 console.log('Family board passed: explicit join, encryption, conflict merges, ratings, call, visit, offline cache and deletion')
}
test().catch(e=>{console.error(e);process.exitCode=1})
