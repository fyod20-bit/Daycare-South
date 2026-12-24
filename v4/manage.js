'use strict'
;(()=>{
 const $=id=>document.getElementById(id)
 const R=MaonReview, repo='https://github.com/fyod20-bit/Daycare-South'
 const labels={phone:'טלפון',label:'מענה',url:'מקור',webLabel:'כותרת',officeHours:'שעות מענה',address:'כתובת',reference:'מקור נוסף'}
 const kinds={family:'סמל משרד העבודה',official:'עם דיווח זמינות',other:'משרד החינוך · בעלות לא מסווגת',private:'משרד החינוך · הפעלה פרטית'}
 for(const [id,title] of Object.entries(MaonCategories.titles))$('category').add(new Option(title,id))
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())
 const tidy=t=>t.toLowerCase().replace(/["'״׳־.,-]/g,' ').replace(/\s+/g,' ').trim()
 const make=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n}
 function button(text,fn){const el=make('button',text);el.type='button';el.onclick=fn;return el}
 const nf=n=>n.toLocaleString('he-IL')
 let rows=[],targets,selected,current,limit=30,candidate=null
 function invalidate(){
  candidate=null;$('confirm').checked=false;$('error').textContent=''
  $('preview').hidden=$('handoff').hidden=true
  $('publish').removeAttribute('href');$('json').value='';$('copied').textContent=''
 }
 function show(r,focus){
  selected=r;current=targets[r.target];invalidate()
  $('editor').hidden=false;$('badge').textContent=r.categoryLabel+' · '+r.id
  $('view').href=(r.kind==='official'?'/daycares/':'/care/')+r.id+'/'
  $('name').textContent=r.name
  $('meta').textContent=r.city+' · '+kinds[r.kind]+' · סמל '+r.code+' · '+(current.checked?'נבדק ב־'+current.checked:'אין תאריך אימות לתיקון')
  $('notice').textContent=current.family?'זהו משרד משותף. שינוי יחול על כל '+nf(current.count)+' המשפחתונים של המפעיל. מותר לעדכן רק פרטי משרד ציבורי.':
   r.kind==='official'?'פרטים אלה יופיעו כתוספת למידע הרשמי. תיקון של מידע ממשלתי קיים דורש בדיקה מול המקור.':
   'התיקון יחול רק על הכרטיס הזה. יש להבחין בין טלפון הסניף למוקד הרשת.'+(r.municipal?' בכרטיס יש גם מקור עירוני.':'')
  $('draft').hidden=!!current.locked
  if(current.locked)$('notice').textContent='פרטי הזיהוי השתנו. יש לבדוק את התיקונים במאגר לפני שממשיכים בעריכה.'
  $('webRow').hidden=current.family;$('addressRow').hidden=current.blockRoute
  for(const k of R.keys)$(k).value=current.fields[k]||''
  $('date').max=today;$('date').value=today
  const hist=$('history');hist.replaceChildren()
  if(!current.version)hist.append(make('p','מוצגים פרטי הבסיס. אין תיקונים קודמים.'))
  else for(const h of [{version:0},...current.history].reverse()){
   const n=make('div',h.version?'גרסה '+h.version+' · '+h.date+(h.restore!=null?' · שחזור '+h.restore:''):'נתוני הבסיס')
   n.className='row'
   if(h.version===current.version)n.append(make('b','פעילה'))
   else if(!current.locked)n.append(button('הכנת שחזור',()=>preview(h.version)))
   hist.append(n)
  }
  for(const el of $('list').children)el.setAttribute('aria-pressed',String(el.dataset.id===r.id))
  if(focus){history.replaceState(null,'','#'+r.id);$('name').focus({preventScroll:true});$('editor').scrollIntoView({block:'start'})}
 }
 function render(reset=true){
  if(reset)limit=30
  const words=tidy($('query').value).split(' '),kind=$('kind').value,category=$('category').value,filter=$('filter').value
  const matched=rows.filter(r=>(!category||r.category===category)&&(!kind||r.kind===kind)&&(!filter||r.flags[filter])&&words.every(w=>r.search.includes(w)))
  $('found').textContent=nf(matched.length)+' תוצאות'
  const list=$('list');list.replaceChildren()
  if(!matched.length)list.append(make('p','אין התאמות. נסו לחפש רק לפי סמל.'))
  for(const r of matched.slice(0,limit)){
   const el=button(r.name,()=>show(r,true));el.dataset.id=r.id;el.setAttribute('aria-pressed',String(r===selected))
   const missing=[r.flags.phone&&'טלפון',r.flags.url&&'קישור',r.flags.address&&'כתובת'].filter(Boolean)
   el.append(make('small',r.city+' · '+r.categoryLabel+' · '+r.id+(missing.length?' · חסר '+missing.join(', '):'')))
   list.append(el)
  }
  $('more').hidden=matched.length<=limit
  for(const el of $('stats').children)el.setAttribute('aria-pressed',String(el.dataset.filter===filter))
 }
 function reset(filter=''){$('query').value=$('kind').value=$('category').value='';$('filter').value=filter;render();$('list').scrollTop=0}
 function preview(restore){
  invalidate()
  const rec={id:current.target,stamp:current.stamp,version:current.version+1,date:today}
  const changes=$('diff');changes.replaceChildren()
  if(restore!=null){
   rec.restore=restore
   changes.append(make('p','שחזור '+(restore?'לגרסה '+restore:'לנתוני הבסיס')+' יירשם כתיקון חדש.'))
   if(restore){
    const a=make('a','בדיקת הגרסה ב־GitHub ↗')
    a.href=repo+'/blob/main/v4/approved/'+R.filename({id:current.target,version:restore});a.target='_blank';a.rel='noreferrer';changes.append(a)
   }
  }else{
   rec.date=$('date').value
   rec.fields=R.values(Object.fromEntries(R.keys.map(k=>[k,$(k).value.trim()])))
   for(const k of R.keys){
    if(rec.fields[k]===current.fields[k])continue
    const n=make('div','');n.append(make('strong',labels[k]),make('bdi',current.fields[k]||'חסר'),make('bdi','← '+(rec.fields[k]||'הסרה')))
    changes.append(n)
   }
   if(!changes.childElementCount)changes.append(make('p','אימות חוזר של הפרטים הקיימים'))
   changes.append(make('p','תאריך בדיקה · '+rec.date))
  }
  try{R.validate(rec,current)}catch(e){$('error').textContent=e.message;return}
  candidate=rec;$('preview').hidden=false;$('title').focus()
 }
 $('draft').oninput=invalidate
 $('draft').onsubmit=e=>{e.preventDefault();preview()}
 $('confirm').onchange=()=>{
  $('handoff').hidden=true;$('publish').removeAttribute('href')
  if(!candidate||!$('confirm').checked)return
  const value=JSON.stringify(candidate,null,2)+'\n',file=R.filename(candidate)
  $('filename').textContent=file;$('json').value=value
  const u=new URL(repo+'/new/main/v4/approved')
  u.searchParams.set('filename',file);u.searchParams.set('value',value)
  $('publish').href=u.href;$('handoff').hidden=false
  $('publish').textContent='מעבר לאישור ב־GitHub ↗'
 }
 $('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('json').value);$('copied').textContent='התוכן הועתק'}
  catch{$('json').select();$('copied').textContent='התוכן סומן. בחרו בהעתקה.'}
 }
 $('more').onclick=()=>{limit+=30;render(false)}
 $('query').oninput=()=>{render();$('list').scrollTop=0}
 $('filter').onchange=$('kind').onchange=$('category').onchange=()=>{render();$('list').scrollTop=0}
 $('reset').onclick=()=>reset()
 async function start(){
  const res=await fetch('/review-index.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error()
  const data=await res.json();targets=data.targets
  rows=data.index.map(r=>{
   const t=targets[r.target],v=t.fields
   const flags={phone:!r.phone&&!v.phone,url:!v.url&&!r.website,address:!t.family&&!v.address&&!r.address,
    municipal:r.municipal,changed:t.version>0,stale:!!t.checked&&Date.parse(today)-Date.parse(t.checked.split('.').reverse().join('-'))>180*86400000}
   const listing={...r,kind:r.kind==='official'?undefined:r.kind}
   const category=MaonCategories.id(listing),categoryLabel=MaonCategories.label(listing)
   return {...r,category,categoryLabel,flags,search:tidy([r.id,r.name,r.city,r.code,categoryLabel,MaonCategories.titles[category]].join(' '))}
  })
  for(const [f,label] of [['','כל הכרטיסים'],['phone','בלי טלפון'],['url','בלי קישור מפעיל'],['address','בלי כתובת עסקית']]){
   const btn=button(label,()=>reset(f));btn.dataset.filter=f;btn.prepend(make('b',nf(f?rows.filter(r=>r.flags[f]).length:rows.length)));$('stats').append(btn)
  }
  $('load').textContent=data.skipped.length?'תיקונים שדורשים אימות מחדש עקב שינוי מזהה או מפעיל · '+data.skipped.join(', '):''
  $('find').hidden=false
  const first=rows.find(r=>r.id===location.hash.slice(1))||rows.find(r=>r.flags.phone&&r.flags.url)||rows[0]
  if(location.hash.slice(1)===first.id)$('query').value=first.id
  show(first,false);render()
 }
 start().catch(()=>{$('load').textContent='לא הצלחנו לטעון את הרשימה. בדקו את החיבור ורעננו את הדף.'})
})()
