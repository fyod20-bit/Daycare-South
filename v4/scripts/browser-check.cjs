'use strict'
// Run in CI against the generated site. No external requests or submissions.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const http=require('node:http')
const root=path.join(__dirname,'../../pages-dist')
const types={mjs:'text/javascript',html:'text/html; charset=utf-8',js:'application/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',ttf:'font/ttf',woff2:'font/woff2'}
const server=http.createServer((req,res)=>{
 let name=new URL(req.url,'http://localhost').pathname
 if(name.endsWith('/'))name+='index.html'
 if(name==='/manage'||name==='/info')name+='.html'
 const file=path.join(root,name)
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',types[file.split('.').at(-1)]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
})
async function test(){
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 const base='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch(process.env.LOCAL_CHROME?{executablePath:process.env.LOCAL_CHROME,headless:true}:{channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,locale:'he-IL',serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log('Browser error',e.message.slice(0,180))})
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort())
  page.setDefaultTimeout(12000)
  const find=s=>page.locator(s).first()
  const go=async(p,selector)=>{
   console.log('Checking '+p)
   await page.goto(base+p,{waitUntil:'domcontentloaded'})
   await find(selector).waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Horizontal overflow at '+p)
  }
  await go('/manage#p12180','#name')
  assert.equal(await find('#view').getAttribute('href'),'/care/p12180/')
  await page.fill('#phone','050-0000000')
  await find('#draft button').click()
  assert((await find('#error').textContent()).length>0)
  await page.fill('#phone','03-1234567')
  await page.fill('#label','משרד בדיקה')
  await find('#draft button').click()
  await find('#confirm').check()
  const u=new URL(await find('#publish').getAttribute('href'))
  assert.equal(u.origin,'https://github.com')
  assert.equal(JSON.parse(u.searchParams.get('value')).id,'p12180')
  assert.equal(u.searchParams.get('value'),await find('#json').inputValue())
  await page.fill('#label','שינוי לבדיקה')
  assert(!await find('#publish').isVisible()&&!await find('#publish').getAttribute('href'))
  await page.fill('#query','f11001')
  await find('[data-id="f11001"]').click()
  assert(!await find('#address').isVisible())
  await find('#reset').click()
  await page.selectOption('#filter','phone')
  assert(await page.locator('#list button').count()>0)
  // Exercise the restore workflow using a private in-memory fixture only.
  const idx=JSON.parse(fs.readFileSync(path.join(root,'review-index.json'),'utf8'))
  const t=idx.targets.p12180
  t.version=1;t.history=[{version:1,date:'2026-12-24',restore:null}]
  await page.route('**/review-index.json',route=>route.fulfill({json:idx}),{times:1})
  await page.goto(base+'/manage?restore#p12180')
  await find('#history button').click()
  await find('#confirm').check()
  const restore=JSON.parse(await find('#json').inputValue())
  assert(restore.version===2&&restore.restore===0&&!restore.fields)
  await go('/care/p12180/','.lcAddr')
  const profile=await find('.lcPanel').innerText()
  assert(profile.includes('עזרא הסופר 3')&&profile.includes('09-9738000')&&profile.includes('עירייה'))
  await go('/care/f11001/','.lcDial')
  assert.equal(await page.locator('.lcAddr').count(),0)
  await go('/#category=garden','#framePicker [data-v="garden"][aria-pressed=true]')
  assert(await page.evaluate(()=>visible.length>0&&visible.every(d=>MaonCategories.id(d)==='garden')))
  await find('#framePicker [data-v="daycare"]').click()
  await find('[data-a="only-private"]').click()
  await find('[data-a="only-reported"]').click()
  assert(await page.evaluate(()=>visible.length>0&&visible.every(d=>privateFlag(d)&&!d.supplemental)&&sharedLink([]).includes('report=1')))
  await go('/#daycare=p12180','#modal .lcPanel')
  const content=await find('#modal .lcPanel').innerText()
  assert(content.includes('עזרא הסופר 3')&&content.includes('09-9738000')&&content.includes('עירייה'))
  await go('/info#contact/p12180','#publicCorrection')
  await page.setViewportSize({width:1366,height:900})
  await go('/manage','#stats button')
  await page.fill('#query','אשקלון')
  await find('#list button').click()
  assert((await find('#meta').innerText()).includes('אשקלון'))
  await go('/#daycare=22117','#modal [data-guide="22117"]')
  assert((await find('#modal .mkGuide').innerText()).includes('מחיר לחודש'))
  const checked=await page.evaluate(()=>{
   const ash=centers.filter(d=>d.city==='אשקלון')
   for(const d of ash){
    const node=document.createElement('div')
    node.innerHTML=details(d)
    if(node.querySelector('[data-guide]')?.dataset.guide!==key(d)||!card(d).includes('mkCount'))throw Error('Incomplete card '+key(d))
   }
   return ash.length
  })
  console.log(checked+' Ashkelon cards rendered')
  assert(checked>0)
  await page.setViewportSize({width:320,height:800})
  await go('/care/p86769/','[data-guide="p86769"]')
  await find('.mkGuide summary').click()
  assert(await find('.mkGuide li').isVisible())
  await go('/care/f11032/','[data-guide="f11032"]')
  assert.equal(await page.locator('.mkGuide a[href^="tel:"]').count(),0)
  assert((await find('.mkGuide').innerText()).includes('הנחיות כלליות'))
  const guides=JSON.parse(fs.readFileSync(path.join(root,'guides-data.json'),'utf8'))
  const edit={id:'22117',stamp:guides['22117'].stamp,source:'https://example.org/',checked:'2026-12-01',scope:'branch',fields:{hours:'בדיקת פרסום',phone:'08-5555555',address:'כתובת בדיקה שונה'}}
  await page.route('**/v4/curated',route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{ok:true,updates:[edit]}}))
  await go('/daycares/22117/','.mkGuide.mkEdited')
  assert((await find('.mkGuide').innerText()).includes('בדיקת פרסום'))
  await go('/#daycare=22117','#modal [data-guide="22117"]')
  await page.waitForFunction(()=>document.querySelector('#modal .mkGuide')?.innerText.includes('בדיקת פרסום'))
  assert(await page.evaluate(()=>!item('22117').pos&&item('22117').phone==='08-5555555'&&item('22117').addr==='כתובת בדיקה שונה'))
  assert.equal(await page.locator('#modal .route a[href*="waze"]').count(),0)
  assert.deepEqual(errors,[])
  console.log('Mobile and desktop contact search, draft validation and profile parity passed.')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
