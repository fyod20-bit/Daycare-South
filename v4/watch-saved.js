'use strict'
// A favorite is local unless the device owner explicitly enables this feature.
// Remember which pairs belong to this rule so independently selected pairs win.
window.SavedAlerts=(()=>{
 const api=window.VacancyAlerts
 const tag=w=>w.id+'/'+w.age
 const saved=()=>publicSnapshot.filter(d=>isSaved(key(d)))
 const valid=rule=>rule&&Array.isArray(rule.ages)&&rule.ages.length&&rule.ages.every(a=>[0,1,2].includes(a))&&Array.isArray(rule.added)&&Array.isArray(rule.exclude)
 const rule=()=>valid(prefs.followSaved)?prefs.followSaved:null
 function plan(watches,previous,selected,ids){
  const linked=new Set(previous?.added||[]),exclude=previous?.exclude||[]
  const list=watches.filter(w=>!linked.has(tag(w)))
  const manual=new Set(list.map(tag)),added=[]
  for(const id of new Set(ids))if(!exclude.includes(id))for(const age of new Set(selected)){
   const w={id,age}
   if(!manual.has(tag(w))){list.push(w);added.push(tag(w))}
  }
  return {watches:list,rule:{ages:selected,added,exclude}}
 }
 let inFlight=false,delayed=false,message=''
 const same=(a,b)=>a.map(tag).sort().join(',')===b.map(tag).sort().join(',')
 function display(){
  if(!api||localFile)return ''
  const n=saved().length,s=api.state(),current=rule()
  if(!n&&!current)return ''
  const detail=current?'מעקב אוטומטי אחרי המועדפים · '+current.ages.map(i=>ages[i]).join(', '):
    'בחירת קבוצות גיל לכל המועדפים עם דיווח ארצי ('+n+')'
  return `<div class="watchBulk"><small>${h(detail)}</small>${button('bulk-open',icon('heart')+(current?'ניהול מעקב':'התראות למועדפים'),'soft')}</div>
    ${message?'<p class="watchNotice" role="status">'+h(message)+'</p>':''}`
 }
 function open(){
  const s=api.state(),current=rule(),list=saved()
  if(!list.length&&!current)return toast('סמנו לב למעון עם נתוני זמינות כדי להתחיל.')
  if(!s.supported||s.denied||localFile||s.pendingDelete)return navigate('updates')
  const choices=current?.ages||[age<0?0:age]
  dialog('bulk','התראות למועדפים',`<div class="stack" id="bulkForm">
   <p>בחרו גיל אחד או יותר לכל המעונות שמסומנים בלב ושיש להם דיווח ארצי. התראות שבחרתם בנפרד יישמרו.</p>
   <fieldset><legend>קבוצות גיל</legend>${ages.map((label,i)=>`<label class="check"><input class="bulkAge" type="checkbox" value="${i}" ${choices.includes(i)?'checked':''}>${label}</label>`).join('')}</fieldset>
   <details><summary>המועדפים עם דיווח ארצי (${list.length})</summary><ul class="bulkSet">${list.map(d=>'<li>'+h(d.name)+' · '+h(d.city)+'</li>').join('')}</ul></details>
   <label class="check"><input id="bulkAuto" type="checkbox" ${current?'checked':''}>לעדכן התראות גם כשאוסיף או אסיר לב בעתיד</label>
   <small>בהפעלה נשלחים לשירות סמלי המעונות שנבחרו, קבוצות הגיל וכתובת ההתראות של המכשיר. המינוי נשמר עד 180 יום מהסנכרון האחרון. הבדיקה יומית. עריכה ידנית של מעון תוציא אותו מהעדכון האוטומטי. הסרת המועדף האחרון תפסיק את המעקב אם אין התראות נפרדות. ${link('info.html#alerts','פרטיות')}</small>
   <p role="status" id="bulkStatus"></p>${button('bulk-save',current?'עדכון המעקב לכל המועדפים':'הפעלת התראות למועדפים','primary')}
   ${current?button('bulk-stop','ביטול המעקב האוטומטי וההתראות שנוספו דרכו','danger'):''}</div>`)
  $('#bulkForm').dataset.signature=JSON.stringify([s.watches,epoch,list.map(key)])
 }
 function storeRule(next){
  if(next)prefs.followSaved=next
  else delete prefs.followSaved
  return persistProfile()
 }
 async function save(stop){
  const form=$('#bulkForm'),s=api.state(),list=saved()
  if(!form||inFlight||s.busy)return
  if(syncPersonal()||form.dataset.signature!==JSON.stringify([s.watches,epoch,list.map(key)]))return open()
  const selected=stop?[]:$$('.bulkAge:checked').map(x=>+x.value)
  const status=$('#bulkStatus'),auto=!stop&&$('#bulkAuto').checked
  if(!selected.length&&!stop){status.textContent='בחרו לפחות קבוצת גיל אחת.';return}
  const previous=rule()
  const result=plan(s.watches,previous?{...previous,exclude:[]}:null,selected,list.map(key))
  if(result.watches.length>120){status.textContent='אפשר לבחור עד 120 צמדים של מעון וגיל. הקטינו את הבחירה.';return}
  const generation=epoch
  inFlight=true;status.textContent='מעדכנים את המינוי…'
  const ok=await api.save(result.watches)
  inFlight=false
  if(generation!==epoch)return
  if(!ok){status.textContent=api.state().error||'לא הצלחנו לעדכן כרגע. נסו שוב.';return}
  const persisted=storeRule(auto&&result.watches.length?result.rule:null)
  message=persisted?'':'העדכון נשמר בשרת. לא הצלחנו לשמור את כלל המעקב במכשיר.'
  if(form.isConnected&&currentModal==='bulk')navigate('updates')
  toast(message||(stop?'המעקב האוטומטי אחר המועדפים הופסק':'ההתראות למועדפים נשמרו'))
 }
 function manual(id){
  const current=rule()
  if(!current)return
  message=''
  if(!id||!api.state().watches.length){storeRule(null);return}
  current.exclude=[...new Set([...current.exclude,id])]
  current.added=current.added.filter(k=>!k.startsWith(id+'/'))
  storeRule(current)
 }
 let timer
 function queue(){
  if(!rule())return
  clearTimeout(timer)
  timer=setTimeout(sync,350)
 }
 async function sync(){
  const previous=rule()
  if(!previous||!api||!ready||localFile||!navigator.onLine||!publicSnapshot.length)return
  if(inFlight||api.state().busy){delayed=true;return}
  const s=api.state()
  if(!s.enabled||s.pendingDelete)return
  const generation=epoch
  const next=plan(s.watches,previous,previous.ages,saved().map(key))
  if(same(s.watches,next.watches))return
  if(next.watches.length>120)message='מגבלת 120 קבוצות הושגה. ערכו את המעקב כדי לחדש את הסנכרון.'
  else{
   inFlight=true
   const ok=await api.save(next.watches)
   inFlight=false
   if(generation!==epoch)return
   if(ok){
    storeRule(next.watches.length?next.rule:null)
    message=''
   }else message='המועדפים השתנו אבל ההתראות טרם עודכנו. נסו שוב במסך ההתראות.'
  }
  if(message)toast(message)
  if(page==='updates'&&!modal.open)drawOther()
  if(delayed){delayed=false;queue()}
 }
 function settled(){if(delayed&&!api.state().busy&&!inFlight){delayed=false;queue()}}
 window.addEventListener('online',queue)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue()})
 return {plan,display,queue,manual,settled,actions:{'bulk-open':open,'bulk-save':()=>save(false),'bulk-stop':()=>save(true)}}
})()
