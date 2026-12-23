'use strict'

// Approved reports are a separate source. Never merge them into the vacancy
// snapshot, search results, saved profile or notification subscriptions.
window.Community=(()=>{
 const endpoint='https://ashkelon-daycare-2026-27.carefulflounder2.chatgpt.site/v4/community'
 const dimensions={staff:'צוות',cleanliness:'ניקיון',communication:'תקשורת עם ההורים',care:'יחס אישי'}
 const choices={
  availability:{open:'יש מקום',full:'אין מקום'},
  shelter:{yes:'במעון',nearby:'בקרבת המעון',no:'אין'},
  friday:{yes:'כן',no:'לא',alternate:'לסירוגין'},
  status:{closed:'המעון סגור',incorrect:'יש פרט שגוי'}
 }
 const label={shelter:'מרחב מוגן',friday:'פעילות בימי שישי',opens:'שעת פתיחה',closes:'שעת סגירה',price:'מחיר חודשי',status:'מצב המעון'}
 const clock=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s)
 const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
 function dates(){
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jerusalem'})
  return {today,min:new Date(Date.parse(today)-30*86400000).toISOString().slice(0,10)}
 }
 // Both the map and the standalone page use exactly the same validation,
 // transport and rendering. Each view controls its own navigation and eligibility.
 function create({$,h,key,ages,options,day,button,icon,link,addr,age,item,eligible,dialog,backFor,active,standalone=false}){
 const when=s=>`<time datetime="${h(s)}" dir="ltr">${h(day(s))}</time>`
 const rating=n=>Number.isInteger(n)&&n>=1&&n<=5
 const safeCorrection=s=>typeof s==='string'&&s.trim()&&s.length<=200&&!/[@<>]|https?:|www\.|[\p{L}\d-]+\.[\p{L}]{2,}|(?:\p{Nd}[\s().+\p{Pd}]*){7}|[\u202a-\u202e\u2066-\u2069]/iu.test(s)
 function facts(f){
  const rows=[]
  if(Object.hasOwn(choices.availability,f.availability)&&Number.isInteger(f.age)&&ages[f.age]){
   rows.push(['age'+f.age,ages[f.age],choices.availability[f.availability]])
  }
  for(const name of ['opens','closes'])if(clock(f[name]))rows.push([name,label[name],f[name]])
  if(Number.isInteger(f.price)&&f.price>0&&f.price<=30000)rows.push(['price',label.price,f.price.toLocaleString('he-IL')+' ₪'])
  for(const name of ['friday','shelter']){
   if(Object.hasOwn(choices[name],f[name]))rows.push([name,label[name],choices[name][f[name]]])
  }
  if(f.status==='closed')rows.push(['status',label.status,choices.status.closed])
  if(f.status==='incorrect'&&safeCorrection(f.correction))rows.push(['correction','תיקון מוצע',f.correction])
  return rows
 }
 function render(data,id){
  if(!Array.isArray(data.reports))throw Error('reports')
  const list=data.reports.filter(r=>r&&String(r.center)===id&&validDate(r.observed)&&r.fields&&Number.isFinite(r.approvedAt)&&r.approvedAt>0&&r.approvedAt<8640000000000000)
   .sort((a,b)=>b.observed.localeCompare(a.observed)||b.approvedAt-a.approvedAt).slice(0,30)
  if(!list.length){
   if(data.total!==0)throw Error('no matching reports')
   return '<p>עדיין אין דיווחים שפורסמו על המעון. ביקרתם או ביררתם פרטים לאחרונה? אפשר לעזור להורים אחרים.</p>'
  }
  const latest=new Map()
  const history=list.map(r=>{
   const rows=facts(r.fields)
   for(const [k,title,value] of rows)if(!latest.has(k))latest.set(k,{title,value,date:r.observed})
   const scores=Object.entries(dimensions).filter(([k])=>rating(r.fields.ratings?.[k]))
    .map(([k,t])=>`${t} <bdi>${r.fields.ratings[k]}/5</bdi>`)
   return `<li><strong>נכון ל־${when(r.observed)}</strong> <small>· אושר ב־<bdi>${h(day(r.approvedAt))}</bdi></small>
    ${rows.map(([,title,v])=>`<div>${title} · <bdi>${h(v)}</bdi></div>`).join('')}
    ${scores.length?'<div>'+scores.join(' · ')+'</div>':''}</li>`
  }).join('')
  const scores=Object.entries(dimensions).map(([k,t])=>{
   const r=data.ratings?.[k]
   const value=Number.isFinite(r?.avg)&&r.avg>=1&&r.avg<=5&&Number.isInteger(r.count)&&r.count>0
   return `<div><span>${t}</span>${value?`<strong dir="ltr">${r.avg.toFixed(1)} / 5</strong>
    <small>${r.count===1?'דירוג אחד':r.count+' דירוגים'}${validDate(r.observed)?' · אחרון ב־'+when(r.observed):''}</small>`:'<small>טרם דורג</small>'}</div>`
  }).join('')
  const number=Number.isInteger(data.total)&&data.total>=list.length?data.total:list.length
  const sub=standalone?'h3':'h4'
  return `${latest.size?`<${sub}>העדכון האחרון לכל פרט בדיווחים האחרונים</${sub}>
   <ul class="communityFacts">${[...latest.values()].map(v=>`<li><span>${v.title} · <bdi>${h(v.value)}</bdi></span>${when(v.date)}</li>`).join('')}</ul>`:''}
   <${sub}>דירוגי הורים · ממוצע מכל הדיווחים שאושרו</${sub}>
   <div class="communityScores">${scores}</div>
   <details><summary>${number>list.length?`${list.length} דיווחים אחרונים מתוך ${number}`:number===1?'לדיווח המלא':`לכל ${number} הדיווחים`}</summary>
    <ol>${history}</ol></details>`
 }
 function panel(d){
  if(!eligible(d))return ''
  const tag=standalone?'h2':'h3'
  const body=`<div class="communityHeader"><${tag} id="communityHeading">${icon('family')}דיווחי הורים</${tag}>
    ${button('community-write',icon('plus')+'הוספת דיווח','primary',key(d))}</div>
   <p>מידע מהקהילה, בנפרד מנתוני משרד העבודה. מומלץ לאמת את הפרטים מול המעון. הדיווחים אינם מפעילים התראות.</p>
   <div id="communityResults" role="status">טוענים דיווחים…</div>`
  return standalone?body:`<section class="communityPanel" aria-labelledby="communityHeading" data-center="${h(key(d))}">${body}</section>`
 }
 async function request(url,payload){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000)
  try{
   const r=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal,
    ...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})})
   if(!r.ok)throw Object.assign(Error('request'),{status:r.status})
   const data=await r.json()
   if(data?.ok!==true||payload&&data.pending!==true)throw Error('response')
   return data
  }catch(e){
   if(!e.status||e.status>=500)window.MaonMetrics?.error('community')
   throw e
  }finally{clearTimeout(timer)}
 }
 function explain(e,sending){
  if(navigator.onLine===false)return 'אין חיבור לרשת. נסו שוב אחרי החיבור.'
  if(e.status===429)return 'התקבלו בקשות רבות בזמן קצר. נסו שוב מאוחר יותר.'
  if(e.status===400)return 'אחד הפרטים לא התקבל. בדקו את הנתונים וודאו שאין פרטים מזהים או קישורים.'
  if(e.status===404)return 'המעון לא נמצא במאגר הדיווחים. נסו לרענן את האתר.'
  return sending?'לא התקבל אישור לשליחה. הפרטים עדיין כאן ואפשר לנסות שוב.':'לא הצלחנו לטעון דיווחים כעת.'
 }
 async function mount(d){
  const box=$('#communityResults'),id=key(d)
  if(!box||box.parentElement.dataset.center!==id||!eligible(d))return
  box.setAttribute('aria-busy','true')
  box.textContent='טוענים דיווחים…'
  try{
   if(navigator.onLine===false)throw Error('offline')
   const data=await request(endpoint+'?center='+encodeURIComponent(id))
   if(box.isConnected&&eligible(d))box.innerHTML=render(data,id)
  }catch(e){
   if(box.isConnected)box.innerHTML=`<p>${explain(e,false)} ${button('community-retry','ניסיון נוסף','linkbtn',id)}</p>`
  }finally{box.removeAttribute('aria-busy')}
 }
 function select(name,title,values,selected=''){
  return `<label>${title}<select name="${name}">${options([['','ללא דיווח'],...Object.entries(values)],selected)}</select></label>`
 }
 function editor(d){
  const {today,min}=dates()
  const scales=Object.entries(dimensions).map(([k,title])=>`<fieldset><legend>${title}</legend><div class="communityScale">
   ${[1,2,3,4,5].map(n=>`<label><input type="radio" name="${k}" value="${n}"><span>${n}</span></label>`).join('')}
   <button type="button" data-reset-score="${k}" aria-label="ניקוי הדירוג עבור ${title}">ניקוי</button></div></fieldset>`).join('')
  return `<form method="dialog" id="communityForm" autocomplete="off" novalidate>
   <div class="communityIntro"><strong>${h(d.name)}</strong><small>${h(addr(d))} · סמל ${h(key(d))}</small></div>
   <p>מה גיליתם בביקור או בשיחה עם המעון? מספיק למלא פרט אחד. הדיווח יפורסם רק אחרי בדיקה.</p>
   <label>מתי בדקתם? <small>עד 30 ימים אחורה</small><input type="date" name="observed" min="${min}" max="${today}" value="${today}" required></label>
   <details open><summary>מקום פנוי לפי גיל</summary><div class="communityPair">
    ${select('availability','זמינות',choices.availability)}
    ${select('age','קבוצת גיל',ages,age)}</div></details>
   <details><summary>שעות, מחיר ומרחב מוגן</summary><div class="communityPair">
    <label>שעת פתיחה<input dir="ltr" type="time" name="opens"></label>
    <label>שעת סגירה<input dir="ltr" type="time" name="closes"></label>
    ${select('friday',label.friday,choices.friday)}
    ${select('shelter',label.shelter,choices.shelter)}
    <label>מחיר חודשי בשקלים<input name="price" type="number" inputmode="numeric" min="1" max="30000" step="1" placeholder="סכום שלם"></label></div></details>
   <details><summary>דירוג החוויה במעון</summary><p>דרגו רק מה שחוויתם בעצמכם. 1 הוא הדירוג הנמוך ביותר ו־5 הגבוה ביותר.</p>${scales}</details>
   <details><summary>מעון סגור או פרט שגוי</summary>
    ${select('status','מה צריך לעדכן?',choices.status)}
    <label hidden id="communityCorrection">מה התיקון המוצע?
     <small>עד 200 תווים. רק עובדות על המעון, ללא שמות, פרטים מזהים, קישורים או טענות אישיות.</small>
     <textarea rows="3" maxlength="200" name="correction" disabled></textarea></label></details>
   <p>המידע מיועד לפרסום לציבור. אין לציין פרטים אישיים עליכם, על ילדים או על הצוות. ${link('info.html#privacy','פרטיות')}</p>
   <div id="communityError" hidden tabindex="-1" role="alert"></div>
   <div class="communityActions"><button type="submit" class="primary">שליחה לבדיקה</button>
    <button type="button" class="soft" data-community-back>ביטול</button></div></form>`
 }
 function collect(form){
  const values=new FormData(form),fields={},ratings={}
  const observed=values.get('observed'),{min,today}=dates()
  const fail=(name,message)=>{throw {field:name,message}}
  if(!validDate(observed)||observed<min||observed>today)fail('observed','בחרו את היום או תאריך מתוך 30 הימים האחרונים.')
  for(const name of Object.keys(choices)){
   const v=values.get(name)
   if(!v)continue
   if(!Object.hasOwn(choices[name],v))fail(name,'יש לבחור ערך מהרשימה.')
   fields[name]=v
  }
  if(fields.availability){
   if(!/^[012]$/.test(values.get('age')))fail('age','כדי לדווח על מקום פנוי או תפוס, בחרו קבוצת גיל.')
   fields.age=Number(values.get('age'))
   if(fields.availability==='open'&&fields.status==='closed')fail('status','סימנתם גם שהמעון סגור וגם שיש מקום. בדקו מה נכון.')
  }
  if(fields.status==='incorrect'){
   const correction=(values.get('correction')||'').trim()
   if(!safeCorrection(correction))fail('correction','יש לכתוב תיקון עובדתי קצר, עד 200 תווים, ללא פרטים אישיים או קישורים.')
   fields.correction=correction
  }
  for(const name of ['opens','closes']){
   if(form.elements[name].validity.badInput||values.get(name)&&!clock(values.get(name)))fail(name,'השלימו שעה ודקות.')
   if(values.get(name))fields[name]=values.get(name)
  }
  if(fields.opens&&fields.closes&&fields.opens>=fields.closes)fail('closes','שעת הסגירה צריכה להיות מאוחרת משעת הפתיחה.')
  const price=values.get('price')
  if(form.elements.price.validity.badInput||price&&(!/^\d+$/.test(price)||+price<1||+price>30000))fail('price','הזינו מחיר חודשי שלם בין 1 ל־30,000 שקלים.')
  if(price)fields.price=Number(price)
  for(const k of Object.keys(dimensions))if(rating(+values.get(k)))ratings[k]=+values.get(k)
  if(Object.keys(ratings).length)fields.ratings=ratings
  if(!Object.keys(fields).length)fail('','בחרו לפחות פרט אחד לדיווח, למשל זמינות, שעת פתיחה או דירוג.')
  return {observed,fields}
 }
 function compose(id){
  const d=item(id)
  if(!eligible(d))return
  const back=backFor(id)
  dialog('community','הוספת דיווח הורים',editor(d))
  const form=$('#communityForm'),error=$('#communityError'),submit=form.querySelector('[type=submit]')
  let last='',nonce=''
  const actions=form.querySelector('.communityActions')
  const showError=(message,field)=>{
   if(!field)actions.before(error)
   error.textContent=message;error.hidden=false
   if(field){
    const el=form.elements[field],group=el.closest('details')
    if(group)group.open=true
    el.closest('label').after(error)
    el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby','communityError')
    el.focus()
    el.scrollIntoView({block:'center'})
   }else error.focus()
  }
  form.querySelector('[data-community-back]').onclick=back
  form.querySelectorAll('[data-reset-score]').forEach(b=>b.onclick=()=>{
   form.querySelectorAll('input[name="'+b.dataset.resetScore+'"]').forEach(r=>r.checked=false)
  })
  form.onchange=()=>{
   const e=form.elements,correct=e.status.value==='incorrect'
   $('#communityCorrection').hidden=e.correction.disabled=!correct
   e.correction.required=correct
   e.age.required=!!e.availability.value
  }
  form.oninput=()=>{
   error.hidden=true
   form.querySelectorAll('[aria-invalid]').forEach(el=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby')})
  }
  form.onsubmit=async event=>{
   event.preventDefault()
   if(submit.disabled)return
   if(!eligible(d))return showError('הדיווח זמין רק למעון מהמאגר הארצי. חזרו לכרטיס המעון ונסו שוב.')
   if(navigator.onLine===false)return showError(explain({},true))
   let payload
   try{payload=collect(form)}catch(e){return showError(e.field===undefined?'בדקו את הפרטים ונסו שוב.':e.message,e.field)}
   if(!window.crypto?.randomUUID)return showError('כדי לשלוח דיווח יש לפתוח את האתר בחיבור מאובטח ובדפדפן עדכני.')
   const signature=JSON.stringify(payload)
   if(signature!==last){last=signature;nonce=window.crypto.randomUUID()}
   error.hidden=true
   const controls=Array.from(form.elements).filter(el=>!el.disabled)
   controls.forEach(el=>el.disabled=true)
   submit.textContent='שולחים לבדיקה…'
   try{
    await request(endpoint,{center:id,...payload,nonce})
    if(!form.isConnected||!active())return
    dialog('community-sent','הדיווח נשלח לבדיקה',`<div class="communitySent">
     ${icon('check')}<strong>תודה שעזרתם להורים נוספים!</strong>
     <p>הדיווח על ${h(d.name)} ממתין לאישור. הוא יופיע בכרטיס המעון רק אחרי בדיקה ואינו משנה את הנתונים הרשמיים.</p>
     <button type="button" class="primary" data-community-back>חזרה למעון</button></div>`)
    $('.communitySent [data-community-back]').onclick=back
   }catch(e){
    if(!form.isConnected||!active())return
    controls.forEach(el=>el.disabled=false)
    submit.textContent='שליחה לבדיקה'
    showError(explain(e,true))
   }
  }
 }
 function retry(id){const d=item(id);if(d)mount(d)}
 return {panel,mount,compose,retry}
 }
 // app.js loads after this module. Resolve map state only when a card opens.
 const mapAction=action=>(...args)=>create({
  $,h,key,ages,options,day,button,icon,link,addr,age,item,dialog,
  eligible:d=>!!d&&!localFile&&!d.supplemental&&publicSnapshot.some(v=>key(v)===key(d)&&v.moe===d.moe),
  active:()=>modal.open&&currentModal==='community',
  backFor(id){
   const section=tab==='evidence'?'evidence':'details'
   return ()=>{
    openCenter(id,section)
    mb.querySelector('[data-a="community-write"]')?.focus()
   }
  }
 })[action](...args)
 const compose=mapAction('compose')
 return {create,panel:mapAction('panel'),mount:mapAction('mount'),compose,
  actions:{'community-write':compose,'community-retry':mapAction('retry')}}
})()
