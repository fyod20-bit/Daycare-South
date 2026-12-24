'use strict'
// Shared by map cards and public profiles. Only public, moderated entries
// travel in the index. Management is opened explicitly on the claiming device.
window.Providers=(()=>{
 const base='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/providers'
 const prefix='maon-owner-v1:'
 const h=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
 const btn=(action,label,value='',style='')=>'<button type="button" class="pvBtn '+style+'" data-pv="'+action+'" data-photo="'+h(value)+'">'+h(label)+'</button>'
 const cats=['חצר','כיתת פעילות','פינת משחק','פינת קריאה','חדר מנוחה','כניסה','מרחב מוגן','פינת אוכל']
 const contact=k=>'<a href="/info.html#contact/'+encodeURIComponent(k)+'" target="_blank" rel="noopener noreferrer">פנייה למנהל האתר</a>'
 const roots=()=>[...document.querySelectorAll('[data-provider]')]
 let entries={},state='busy',pending
 const get=k=>entries[k]
 async function api(body,image){
  const res=await fetch(base+(image?'?image='+encodeURIComponent(image):''),{
   ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),
   signal:AbortSignal.timeout(20000),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  if(!res.ok)throw Object.assign(new Error('provider service'),{status:res.status})
  const r=await res.json()
  if(!r?.ok)throw Error('network')
  return r
 }
 async function refresh(){
  if(pending)return pending
  pending=api().then(r=>{entries=r.centers||{};state='ready'}).catch(()=>{state='offline';entries={}}).finally(()=>{
   pending=null
   for(const root of roots())render(root)
   window.dispatchEvent(new CustomEvent('provider-status'))
  })
  return pending
 }
 const verified=k=>Boolean(get(k)?.verified)
 const photos=k=>get(k)?.photos||[]
 const status=()=>state
 function wipe(){
  try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k);return true}catch{return false}
 }
 async function loadImage(img,body){
  try{
   const r=await api(body,body?null:img.dataset.img)
   if(img.isConnected)img.src='data:image/jpeg;base64,'+r.jpeg
  }catch{if(img.isConnected)img.alt='התמונה לא זמינה כרגע'}
 }
 function gallery(k){
  const list=photos(k)
  return list.length?'<p class="pvCount">תמונות מנציג המסגרת · '+list.length+'</p><div class="pvGallery">'+list.map((p,i)=>'<button type="button" data-pv="expand" data-photo="'+i+'" aria-label="הגדלת תמונה · '+h(p.caption)+'"><img data-img="'+h(p.id)+'" loading="lazy" alt="'+h(p.caption)+'"><span>'+h(p.caption)+'</span></button>').join('')+'</div><small>תמונות שפרסם נציג המסגרת באישור מנהל האתר. יש לוודא את המצב הנוכחי בביקור.</small>':''
 }
 function render(root){
  const k=root.dataset.provider,area=root.querySelector('.pvRemote')
  if(!area)return
  const offline=state==='offline'
  area.innerHTML=(verified(k)?'<strong class="pvVerified">✓ נציג המסגרת אומת</strong><small>האימות נוגע לזהות הנציג בלבד.</small>':'')+
   gallery(k)+(offline?'<p>שירות האימות והתמונות אינו זמין כרגע.</p>'+btn('retry','ניסיון נוסף'):'')
  area.querySelectorAll('img').forEach(img=>loadImage(img))
 }
 function mount(root){
  if(!root||root.dataset.mounted)return
  root.dataset.mounted='1'
  root.insertAdjacentHTML('beforeend','<div class="pvRemote"></div><details class="pvOwner" data-nosnippet><summary>מנהלים את המסגרת? אימות בעלות וגלריה</summary><div class="pvManage"></div><div class="pvMsg" role="status" aria-live="polite"></div></details>')
  render(root)
  const box=root.querySelector('.pvOwner')
  box.ontoggle=()=>{if(box.open)manage(root,'status');else{root.querySelector('.pvManage').replaceChildren();root.querySelector('.pvMsg').replaceChildren()}}
 }
 const removeButton=()=>btn('withdraw','ביטול הבקשה או הבעלות ומחיקת התמונות','','pvDanger')
 function initial(k){
  return '<p>בעלי המסגרת או נציגים מורשים יכולים לבקש לנהל תמונות בכרטיס הזה. מנהל האתר יאמת את ההרשאה דרך ערוץ רשמי של המסגרת.</p><p>הגישה נשמרת בדפדפן הזה. השתמשו במכשיר אישי. לא נבקש סיסמה או תעודות.</p><label><input type="checkbox" class="pvConsent"> יש לי הרשאה לייצג את המסגרת ואני מסכים לשמירת הבקשה לפי <a href="/info.html#ownership" target="_blank" rel="noopener">תנאי האימות</a>.</label>'+btn('request','בקשת אימות בעלות','','pvMain')+' '+contact(k)
 }
 function management(k,r){
  if(!r.approved)return '<strong class="pvHeading">בקשת האימות ממתינה לבדיקה</strong><p>פנו למנהל האתר דרך פרטי הקשר העסקיים של המסגרת וציינו את המזהה <bdi>'+h(k)+'</bdi>. מסרו את קוד הבדיקה רק בשיחה חוזרת דרך ערוץ רשמי של הסניף.</p><bdi class="pvCode" dir="ltr">'+h(r.challenge)+'</bdi><p>הבקשה תקפה ל־30 ימים. הקוד לבדו אינו מקנה הרשאה.</p>'+contact(k)+' '+btn('status','בדיקת מצב')+removeButton()
  return '<strong class="pvHeading">הגלריה שלי · '+r.photos.length+' מתוך 6</strong><div class="pvGallery">'+r.photos.map(p=>'<div><img data-private="'+h(p.id)+'" alt="'+h(p.caption)+'"><strong>'+h(p.caption)+'</strong><small>'+(p.approved?'פורסם':'ממתינה לבדיקה')+'</small>'+btn('remove','הסרה',p.id,'pvDanger')+'</div>').join('')+'</div>'+
   (r.photos.length>=6?'':'<label>תמונה של חלל או חצר, ללא אנשים<input class="pvFile" type="file" accept="image/jpeg,image/png,image/webp"></label><img hidden class="pvPreview" alt="תצוגה לפני העלאה"><label>תיאור התמונה<select class="pvCaption">'+cats.map(c=>'<option>'+c+'</option>').join('')+'</select></label><label><input type="checkbox" class="pvConsent"> יש לי זכות לפרסם את התמונה. אין בה אנשים, שמות או מידע מזהה.</label>'+btn('upload','שליחת התמונה לבדיקה','','pvMain'))+btn('status','בדיקת מצב')+removeButton()
 }
 // Canvas encoders may add ICC or EXIF blocks. Keep only image segments
 // before the scan, with no application metadata or comments.
 function cleanCanvasJPEG(url){
  const start='data:image/jpeg;base64,',raw=atob(url.slice(start.length))
  const byte=i=>raw.charCodeAt(i)
  if(byte(0)!==255||byte(1)!==216)throw Error('image')
  let cleaned=raw.slice(0,2)
  for(let i=2;i+3<raw.length;){
   const marker=byte(i+1),len=byte(i+2)*256+byte(i+3),end=i+2+len
   if(byte(i)!==255||len<2||end>raw.length)throw Error('image')
   if(marker===218)return start+btoa(cleaned+raw.slice(i))
   if((marker<224||marker>239)&&marker!==254)cleaned+=raw.slice(i,end)
   i=end
  }
  throw Error('image')
 }
 async function resize(file){
  if(!file||file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('image')
  const bitmap=await createImageBitmap(file)
  try{
   const c=document.createElement('canvas')
   const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height))
   c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale)
   if(Math.min(c.width,c.height)<100)throw Error('image')
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height)
   for(const q of [.85,.72,.58,.43]){const url=c.toDataURL('image/jpeg',q);if(url.startsWith('data:image/jpeg;base64,')&&url.length<=420000)return cleanCanvasJPEG(url)}
   throw Error('image')
  }finally{bitmap.close()}
 }
 async function manage(root,action,id){
  const k=root.dataset.provider,box=root.querySelector('.pvManage'),msg=root.querySelector('.pvMsg')
  if(root.dataset.busy)return
  const done=html=>{
   if(!root.querySelector('.pvOwner').open)return
   const previous=box.contains(document.activeElement)?document.activeElement:null
   box.innerHTML=html
   if(previous){
    const target=Array.from(box.querySelectorAll('[data-pv]')).find(el=>el.dataset.pv===previous.dataset.pv&&el.dataset.photo===previous.dataset.photo)
    ;(target||root.querySelector('summary')).focus({preventScroll:true})
   }
  }
  if(['withdraw','remove'].includes(action)&&!confirm(action==='withdraw'?'לבטל את הבקשה או ההרשאה ולמחוק לצמיתות את כל תמונות המסגרת?':'להסיר את התמונה לצמיתות?'))return
  root.dataset.busy='1'
  msg.textContent='בודקים…'
  try{
   let device=localStorage.getItem(prefix+k)
   if(action==='status'&&!device){done(initial(k));msg.textContent='';return}
   const extra={}
   if(['request','upload'].includes(action)){
    if(!box.querySelector('.pvConsent')?.checked){msg.textContent='יש לסמן את האישור לפני השליחה.';return}
    extra.consent=true
    if(action==='request'&&!device){
     device=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
     localStorage.setItem(prefix+k,device)
    }
    if(action==='upload'){
     extra.caption=box.querySelector('.pvCaption').value
     extra.jpeg=(await resize(box.querySelector('.pvFile').files[0])).split(',')[1]
    }
   }
   if(!device)throw Error('storage')
   const send=(a,fields)=>api({action:a,center:k,device,...fields})
   const result=await send(action,{...extra,id})
   if(action==='withdraw'){
    localStorage.removeItem(prefix+k);done(initial(k));msg.textContent='הבקשה והתמונות הוסרו.';refresh();return
   }
   const data=['upload','remove'].includes(action)?await send('status'):result
   done(management(k,data))
   msg.textContent=action==='upload'?'התמונה נשלחה לבדיקה.':''
   box.querySelectorAll('[data-private]').forEach(img=>loadImage(img,{action:'preview',center:k,device,id:img.dataset.private}))
   if(['remove','status'].includes(action))refresh()
  }catch(e){
   if([404,410].includes(e.status)&&action==='status'){
    if(e.status===404)localStorage.removeItem(prefix+k)
    done(e.status===410?removeButton():initial(k))
    msg.textContent='הבקשה הסתיימה או לא נמצאה. ניתן להגיש בקשה חדשה לאחר ביטול בקשה קודמת.'
   }else{
    msg.textContent=e.message==='image'?'בחרו תמונת JPG, PNG או WebP תקינה עד 12 מ״ב.':e.name==='SecurityError'||e.message==='storage'?'יש לאפשר אחסון בדפדפן האישי.':
     ({409:'כבר קיימת הרשאה, המסגרת השתנתה או שהגלריה מלאה. פנו למנהל האתר.',429:'נסו שוב בעוד כמה דקות.',403:'נדרש אימות נציג לפני ההעלאה.',400:'הפרטים או התמונה לא התקבלו. בדקו ונסו שוב.'})[e.status]||'הפעולה לא הושלמה. בדקו את החיבור ונסו שוב.'
    if(!box.children.length)done(btn('status','ניסיון נוסף')+' '+contact(k))
   }
  }finally{delete root.dataset.busy}
 }
 function expand(root,i){
  const images=photos(root.dataset.provider)
  if(!images[i])return
  const view=document.createElement('dialog')
  view.className='pvViewer';view.setAttribute('aria-label','תמונות המסגרת')
  function show(){
   const p=images[i]
   view.innerHTML='<img alt="'+h(p.caption)+'"><div>'+btn('back','הקודמת')+'<strong aria-live="polite">'+h(p.caption)+' · '+(i+1)+' מתוך '+images.length+'</strong>'+btn('next','הבאה')+btn('close','סגירה')+'</div>'
   view.querySelectorAll('button').forEach(b=>{if(images.length===1&&b.dataset.pv!=='close')b.hidden=true})
   const img=view.querySelector('img');img.dataset.img=p.id;loadImage(img)
  }
  const move=n=>{i=(i+n+images.length)%images.length;show();view.querySelector('[data-pv="'+(n===1?'next':'back')+'"]').focus()}
  view.onclick=e=>{const a=e.target.closest('button')?.dataset.pv;if(a==='close')view.close();if(a==='back'||a==='next')move(a==='next'?1:-1)}
  view.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)&&images.length>1){e.preventDefault();move(e.key==='ArrowLeft'?1:-1)}}
  view.onclose=()=>view.remove()
  document.body.append(view);show();view.showModal()
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-pv]'),root=b?.closest('[data-provider]')
  if(!root)return
  const {pv,photo}=b.dataset
  if(pv==='expand')return expand(root,+photo)
  if(pv==='retry')return refresh()
  manage(root,pv,photo||undefined)
 })
 document.addEventListener('change',async e=>{
  if(!e.target.matches('.pvFile'))return
  const root=e.target.closest('[data-provider]'),img=root.querySelector('.pvPreview'),msg=root.querySelector('.pvMsg')
  try{img.src=await resize(e.target.files[0]);img.hidden=false;msg.textContent=''}
  catch{img.hidden=true;msg.textContent='בחרו תמונה תקינה עד 12 מ״ב, ברוחב ובגובה של לפחות 100 פיקסלים.'}
 })
 window.addEventListener('pagehide',()=>{for(const root of roots()){root.querySelector('.pvOwner').open=false;root.querySelector('.pvManage').replaceChildren()}})
 window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
 window.addEventListener('online',()=>{if(state==='offline')refresh()})
 roots().forEach(mount)
 refresh()
 return {verified,photos,status,mount,refresh,wipe}
})()
