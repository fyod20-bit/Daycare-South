'use strict'

// The picker and subscription editor use only the published national list.
// Never derive subscriptions from a local CSV, a shared list or a favorite.
window.AlertControls=(()=>{
 const api=window.VacancyAlerts
 const alternate=location.hostname==='fyod20-bit.github.io'||location.hostname.endsWith('.maon-karov.pages.dev')
 const canonical='https://maon-karov.pages.dev/'
 const state=()=>api?.state()||{supported:false,watches:[],error:'שירות ההתראות לא נטען. נסו לרענן את העמוד.'}
 const report=id=>publicSnapshot.find(d=>key(d)===id)
 const active=(s,id)=>s.watches.filter(w=>w.id===id).map(w=>w.age).sort()
 const eligible=s=>s.supported&&!s.denied&&!s.pendingDelete
 const blocked=s=>!eligible(s)||s.busy
 const call=(action,text,cls='soft',id='',disabled=false,label='')=>
  `<button type="button" data-a="watch-${action}" data-v="${h(id)}" class="${cls}"${label?' aria-label="'+h(label)+'"':''}${disabled?' disabled':''}>${text}</button>`
 const name=d=>`<strong>${h(d.name)}</strong><small>${h(addr(d))} · סמל ${h(key(d))}</small>`
 const explanation='פעם ביום נבדוק אם נוספו מקומות פנויים בקבוצה שבחרתם. אם כן, תקבלו התראה גם כשהאתר סגור. ייתכן עיכוב בדיווח.'
 const availability=(d,i,short=false)=>!d.total[i]?'אין דיווח':d.available[i]===0?'מלא':d.available[i]===1?'מקום פנוי אחד':d.available[i]+(short?' פנויים':' מקומות פנויים')
 function reason(s){
  if(s.busy)return 'מעדכנים את ההתראות…'
  if(s.pendingDelete)return 'הביטול עדיין לא הושלם. עם החזרה לרשת ננסה שוב. אפשר גם לנסות כעת.'
  if(!api)return s.error
  if(s.denied)return 'ההתראות חסומות. אפשרו התראות לאתר בהגדרות הדפדפן והמכשיר וחזרו לכאן.'
  if(!s.supported)return 'הדפדפן הזה אינו תומך בהתראות רקע. ב־iPhone פתחו את האתר ב־Safari, בחרו בשיתוף ואז ״הוספה למסך הבית״ ופתחו את האתר מהסמל החדש. ב־Android נסו לפתוח ישירות ב־Chrome.'
  return s.error||''
 }
 function entryPoint(d){
  const id=key(d),row=report(id)
  if(localFile||!row||row.moe!==d.moe)return `<p class="help">התראות זמינות למעונות במאגר הארצי. ${call('manage','לבחירת מעון','linkbtn')}</p>`
  if(alternate)return link(canonical+'#alert='+id,'התראה כשמתפנה מקום באתר הראשי','soft')
  const s=state(),indices=active(s,id)
  const label=indices.length?(s.enabled?'התראות פעילות':'התראות למעון')+' · '+indices.map(i=>ages[i]).join(', '):'התראה כשמתפנה מקום'
  return `<div id="centerWatch">${call('edit',icon('bell')+'<span>'+label+'</span>'+icon(indices.length?'settings':'left'),'soft watchEntry'+(s.enabled&&indices.length?' isWatching':''),id,s.busy)}</div>`
 }
 function row(id,s){
  const d=report(id)
  const title=d?d.name:'סמל '+id
  const info=d?name(d):`<strong>${h(title)}</strong><small>המעון לא נמצא בדיווח האחרון</small>`
  const counts=active(s,id).map(i=>`<span>${ages[i]}${d?' · '+availability(d,i,true):''}</span>`).join('')
  const edit=d?call('edit','עריכת גיל','linkbtn',id,blocked(s),'עריכת קבוצות גיל במעון '+title):''
  const remove=call('remove','הסרה','linkbtn weak',id,s.busy||s.pendingDelete||!eligible(s)&&s.watches.some(w=>w.id!==id),'הסרת התראות למעון '+title)
  const content=d&&!localFile&&item(id)?.moe===d.moe?call('open',info,'watchName',id):`<div class="watchName">${info}</div>`
  return `<li>${content}<div class="watchCounts">${counts}</div><div class="watchActions">${edit}${remove}</div></li>`
 }
 function panel(){
  if(alternate)return '<div class="box">'+link(canonical+'#alerts','הפעלת התראות באתר הראשי','soft')+'</div>'
  const s=state(),ids=[...new Set(s.watches.map(w=>w.id))]
  const subscribed=new Set([...ids,...(s.regions||[]).map(r=>r[0])]).size
  const on=s.enabled&&subscribed>0&&!s.pendingDelete
  const status=s.pendingDelete?'ממתין לביטול':s.denied?'חסום':!s.supported?'לא זמין':on?'פעיל · '+countLabel(subscribed):s.enrolled?'נדרש עדכון':'כבוי'
  const test=on?call('test','שליחת בדיקה','soft','',s.busy):''
  const cancel=s.enrolled?call(s.pendingDelete?'retry':'cancel',s.pendingDelete?'השלמת הביטול':'ביטול כל ההתראות','linkbtn weak','',s.busy):''
  const choose=eligible(s)?call('choose',icon('plus')+(ids.length?'הוספת מעון':'בחירת מעון וגיל'),'primary','',s.busy):''
  const help=reason(s)||(!on&&s.enrolled?'כדי לחדש את ההתראות, בחרו מעון ואשרו את קבוצות הגיל.':'')
  return `<section id="watchPanel" class="box" aria-labelledby="watchTitle" aria-busy="${!!s.busy}">
   <div class="watchLead">
    <div class="watchIntro"><div class="watchHeading"><h2 id="watchTitle">${icon('bell')}התראות כשמתפנה מקום</h2><span class="watchStatus${on?' isWatching':''}">${h(status)}</span></div>
    <p>${explanation}</p></div><div class="watchActions">${choose}${test}</div>
   </div>
   ${window.Searches?.manage(s)||''}
   ${eligible(s)?window.SavedAlerts?.display()||'':''}
   ${help?`<p class="watchNotice" role="status">${h(help)}</p>`:''}
   ${ids.length?`<ul class="watchList">${ids.map(id=>row(id,s)).join('')}</ul>`:''}
   ${cancel?`<div class="watchFoot">${cancel}</div>`:''}
  </section>`
 }
 function picker(){
  if(blocked(state()))return
  dialog('watchPicker','בחירת מעון להתראות',`<div class="stack">
    <label>חיפוש במאגר הארצי<input type="search" id="watchQuery" autocomplete="off" placeholder="שם מעון, יישוב, רחוב או סמל"></label>
    <small id="watchFound" role="status"></small><div id="watchChoices"></div></div>`)
  const input=$('#watchQuery')
  const selected=new Set(state().watches.map(w=>w.id))
  const rank=d=>isSaved(key(d))?0:prefs.scope===d.city?1:2
  const entries=publicSnapshot.filter(d=>!selected.has(key(d))).sort((a,b)=>rank(a)-rank(b)||abc(titleLabel(a),titleLabel(b)))
     .map(d=>({d,match:[d.city,d.name,d.addr,d.id,d.owner].map(norm).join(' ')}))
  function show(){
   const words=terms(input.value)
   const found=entries.filter(r=>words.every(w=>r.match.includes(w)))
   $('#watchFound').textContent=!found.length?'לא נמצא מעון נוסף. נסו שם אחר או ערכו התראה קיימת.':
    found.length>20?'מוצגים 20 מתוך '+countLabel(found.length)+'. אפשר לצמצם בחיפוש.':countLabel(found.length)
   $('#watchChoices').innerHTML=found.slice(0,20).map(({d})=>call('edit',
    (isSaved(key(d))?icon('heart'):'')+'<span>'+name(d)+'</span>'+icon('left'),'watchPick',key(d))).join('')
  }
  input.oninput=show;show();focusOn(input)
 }
 function manage(){navigate('updates');focusOn($('#watchTitle'))}
 function returnToCard(form){
  const id=form.dataset.card
  if(id&&item(id)&&!localFile){
   openCenter(id)
   mb.scrollTop=Number(form.dataset.scroll)||0
   focusOn($('#centerWatch button'))
  }else closeDialog()
 }
 function edit(id){
  if(alternate)return
  const d=report(id),s=state()
  if(!d||s.pendingDelete)return manage()
  const fromCard=currentModal==='center',y=mb.scrollTop
  const selected=active(s,id)
  const picks=selected.length?selected:[age]
  const choices=ages.map((label,i)=>`<label class="watchGroup"><input type="checkbox" value="${i}" ${picks.includes(i)?'checked':''}>
    <span>${label}</span><small>${availability(d,i)}</small></label>`).join('')
  dialog('watchEdit','התראות לפי קבוצת גיל',`<div class="stack" id="watchEditor" data-id="${h(id)}" data-card="${fromCard?id:''}" data-scroll="${y}">
    <div class="watchName">${name(d)}</div>
    <fieldset><legend>למי לחפש מקום? אפשר לבחור כמה קבוצות</legend>${choices}</fieldset>
    <p class="watchHint">דיווח מ־<bdi>${h(d.date)}</bdi>. ${explanation}</p>
    <small>בהפעלה יישלחו לשירות ההתראות כתובת ההתראות של המכשיר, סמלי המעונות וקבוצות הגיל שסימנתם. המינוי נשמר עד 180 יום מהסנכרון האחרון. ההערות האישיות אינן נשלחות. ${link('info.html#alerts','פרטיות')}</small>
    <p class="watchNotice" id="watchMessage" role="status"></p>
    ${call('save','','primary',id,true)}
    <div class="watchActions">${call('back',fromCard?'חזרה למעון':'חזרה','linkbtn weak')}
      ${selected.length?call('manage','לניהול ההתראות','linkbtn'):''}</div>
    </div>`)
  const form=$('#watchEditor')
  form.dataset.initial=selected.join()
  form.dataset.moe=d.moe
  form.onchange=control
  control()
 }
 function chosen(){
  return $$('#watchEditor input:checked').map(input=>Number(input.value))
 }
 function control(){
  const form=$('#watchEditor')
  if(currentModal!=='watchEdit'||!form)return false
  const id=form.dataset.id,s=state(),before=active(s,id),now=chosen()
  const save=$('[data-a="watch-save"]'),message=$('#watchMessage')
  const stale=before.join()!==form.dataset.initial||report(id)?.moe!==form.dataset.moe
  const tooMany=s.watches.length-before.length+now.length>120
  const removing=!now.length&&before.length>0
  const same=before.join()===now.join()
  const text=stale?'הנתונים השתנו. סגרו את החלון ובחרו שוב.':tooMany?'אפשר לבחור עד 120 קבוצות גיל בסך הכול. הסירו קבוצה אחרת ונסו שוב.':reason(s)
  message.textContent=text;message.hidden=!text
  form.querySelector('fieldset').disabled=stale||blocked(s)
  save.textContent=s.busy?'מעדכנים…':removing?'ביטול ההתראות למעון הזה':!before.length||!s.enabled?'הפעלת התראות':same?'ההתראות פעילות':'שמירת השינויים'
  save.className=removing?'danger':'primary'
  save.disabled=stale||blocked(s)||tooMany||same&&(!now.length||s.enabled&&!s.error)
  return !save.disabled
 }
 function confirmCancel(id=''){
  const s=state(),d=id&&report(id)
  if(s.busy||s.pendingDelete)return
  const prompt=id?'להפסיק את ההתראות עבור '+h(d?titleLabel(d):'סמל '+id)+' בכל קבוצות הגיל?':'לבטל את כל התראות הזמינות במכשיר הזה?'
  dialog('watchCancel','ביטול התראות',`<div class="stack"><p>${prompt} המועדפים וההערות יישארו במכשיר.</p>
    <div class="actionline">${call('confirm','ביטול התראות','danger',id)}${button('close','חזרה','soft')}</div></div>`)
 }
 function redraw(){
  window.SavedAlerts?.settled()
  window.Searches?.settled()
  if(!ready)return
  const restore=rememberFocus()
  if(page==='updates'&&$('#watchPanel'))$('#watchPanel').outerHTML=panel()
  if(currentModal==='center'&&$('#centerWatch')&&item(selectedKey))$('#centerWatch').outerHTML=entryPoint(item(selectedKey))
  control()
  restore?.()
 }
 async function apply(id,indices){
  const s=state()
  if(s.busy)return
  const dialogAtStart=mb.firstElementChild
  const updates=id?s.watches.filter(w=>w.id!==id).concat(indices.map(i=>({id,age:i}))):[]
  // Call from the original click, before awaiting any network or browser work.
  const ok=await (id?api.save(updates):api.clear())
  if(ok){window.SavedAlerts?.manual(id);redraw()}
  if(dialogAtStart===mb.firstElementChild&&modal.open){
   if(currentModal==='watchEdit'&&ok)returnToCard(dialogAtStart)
   else if(currentModal==='watchEdit'){
    // A lost response may have saved the new choices as pending. Keep
    // them visible and retryable without hiding the transport error.
    const latest=state()
    if(latest.pendingDelete)return manage()
    if(active(latest,id).join()===indices.join())dialogAtStart.dataset.initial=indices.join()
    control()
   }
   else if(currentModal==='watchCancel')closeDialog()
  }
  if(ok)toast(indices.length?'ההתראות נשמרו במכשיר הזה':id?'ההתראות למעון בוטלו':'ההתראות במכשיר הזה בוטלו')
  else if(currentModal!=='watchEdit')toast(reason(state())||'העדכון לא הושלם. נסו שוב.')
 }
 const actions={
  'watch-manage':manage,'watch-choose':picker,'watch-edit':edit,'watch-open':id=>openCenter(id),
  'watch-remove':confirmCancel,'watch-cancel':()=>confirmCancel(),
  'watch-back':()=>returnToCard($('#watchEditor')),
  'watch-save':id=>{if(control())apply(id,chosen())},
  'watch-confirm':id=>apply(id,[]),'watch-retry':()=>apply('',[]),
  'watch-test':async()=>{if(await api.test())toast('הבדיקה נשלחה. בדקו את מרכז ההתראות במכשיר.')}
 }
 return {init:()=>api?.init(redraw),entryPoint,panel,actions}
})()
